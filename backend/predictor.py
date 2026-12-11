import math
from datetime import datetime, timezone
from typing import Any, Dict, List
import sqlite3

from scoring import URGENCY_SCORES, parse_iso_utc


RESOURCE_MAPPING = {
    "Drinking Water": {
        "primary_categories": ["Drinking water shortage"],
        "secondary_categories": ["Medical emergency", "Shelter required"],
        "unit_name": "Liters / Day",
        "units_per_person": 15,
        "staging_advice": "mobile water tankers, purification tablets, and 20L jerrycans",
    },
    "Food Supplies": {
        "primary_categories": ["Food shortage"],
        "secondary_categories": ["Shelter required", "Rescue required"],
        "unit_name": "Meal Rations",
        "units_per_person": 3,
        "staging_advice": "ready-to-eat ration packs, infant nutrition kits, and dry staples",
    },
    "Medical & Trauma": {
        "primary_categories": ["Medical emergency"],
        "secondary_categories": ["Rescue required", "Missing persons"],
        "unit_name": "Trauma / Med Kits",
        "units_per_person": 1,
        "staging_advice": "trauma kits, ORS/IV fluids, antibiotics, and mobile EMT triage units",
    },
    "Emergency Shelter": {
        "primary_categories": ["Shelter required"],
        "secondary_categories": ["Road blockage", "Rescue required", "Food shortage"],
        "unit_name": "Shelter Cots / Tarps",
        "units_per_person": 1,
        "staging_advice": "weatherproof family tents, folding cots, solar lanterns, and blankets",
    },
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def generate_predictive_insights(conn: sqlite3.Connection) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    reports = [dict(row) for row in conn.execute("SELECT * FROM reports").fetchall()]
    history = [dict(row) for row in conn.execute("SELECT * FROM historical_telemetry").fetchall()]

    # Group historical zones as spatial anchors
    zones_map: Dict[str, Dict[str, Any]] = {}
    for h in history:
        zname = h["zone_name"]
        if zname not in zones_map:
            zones_map[zname] = {
                "zone_name": zname,
                "latitude": h["latitude"],
                "longitude": h["longitude"],
                "hist_reports": 0,
                "hist_people": 0,
                "hist_urgency_weighted": 0.0,
                "recent_hist_reports": 0,
                "older_hist_reports": 0,
                "hist_categories": {},
            }
        zm = zones_map[zname]
        zm["hist_reports"] += h["report_count"]
        zm["hist_people"] += h["people_affected"]
        zm["hist_urgency_weighted"] += h["avg_urgency_score"] * h["report_count"]
        if h["hours_ago"] <= 12:
            zm["recent_hist_reports"] += h["report_count"]
        else:
            zm["older_hist_reports"] += h["report_count"]
        cat = h["category"]
        zm["hist_categories"][cat] = zm["hist_categories"].get(cat, 0) + h["report_count"]

    # Map live reports to nearest spatial zone (or create dynamic hotspot if far away)
    live_by_zone: Dict[str, List[Dict[str, Any]]] = {z: [] for z in zones_map}
    for r in reports:
        best_zone = None
        best_dist = 9999.0
        for zname, zm in zones_map.items():
            d = haversine_km(r["latitude"], r["longitude"], zm["latitude"], zm["longitude"])
            if d < best_dist:
                best_dist = d
                best_zone = zname
        if best_zone and best_dist <= 8.0:
            live_by_zone[best_zone].append(r)
        else:
            dyn_name = r["location_name"] or f"Dynamic Sector ({r['latitude']:.3f}, {r['longitude']:.3f})"
            if dyn_name not in zones_map:
                zones_map[dyn_name] = {
                    "zone_name": dyn_name,
                    "latitude": r["latitude"],
                    "longitude": r["longitude"],
                    "hist_reports": 2,
                    "hist_people": 20,
                    "hist_urgency_weighted": 110.0,
                    "recent_hist_reports": 1,
                    "older_hist_reports": 1,
                    "hist_categories": {r["category"]: 1},
                }
                live_by_zone[dyn_name] = []
            live_by_zone[dyn_name].append(r)

    # 1. Predicted High-Risk Areas
    predicted_zones: List[Dict[str, Any]] = []
    for zname, zm in zones_map.items():
        z_reports = live_by_zone.get(zname, [])
        recent_live = []
        unresolved_live = []
        total_live_people = 0
        urgency_sum = 0.0
        cat_counts: Dict[str, int] = dict(zm["hist_categories"])

        for r in z_reports:
            total_live_people += r["people_affected"]
            u_val = URGENCY_SCORES.get(r["urgency"], 25.0)
            urgency_sum += u_val
            cat_counts[r["category"]] = cat_counts.get(r["category"], 0) + 1
            if r["assignment_status"] != "Resolved":
                unresolved_live.append(r)
            try:
                age_h = (now - parse_iso_utc(r["original_timestamp"])).total_seconds() / 3600.0
                if age_h <= 8.0:
                    recent_live.append(r)
            except Exception:
                pass

        live_count = len(z_reports)
        avg_live_urgency = (urgency_sum / live_count) if live_count > 0 else 45.0
        hist_avg_urgency = (
            zm["hist_urgency_weighted"] / zm["hist_reports"] if zm["hist_reports"] > 0 else 45.0
        )
        urgency_delta = avg_live_urgency - hist_avg_urgency

        baseline_rate = max(1.0, zm["older_hist_reports"] / 2.0)
        recent_rate = zm["recent_hist_reports"] + len(recent_live) * 1.4
        velocity_surge_pct = round(max(8.0, min(145.0, ((recent_rate - baseline_rate) / baseline_rate) * 55.0 + len(unresolved_live) * 8.0)))

        unresolved_ratio = (len(unresolved_live) / max(1, live_count)) if live_count > 0 else 0.4
        people_factor = min(100.0, (total_live_people + zm["hist_people"] * 0.25) * 0.65)
        risk_score = round(
            min(
                98,
                max(
                    28,
                    0.42 * avg_live_urgency
                    + 0.25 * min(100.0, velocity_surge_pct)
                    + 0.20 * people_factor
                    + 0.13 * (unresolved_ratio * 100.0),
                ),
            )
        )

        # Confidence scales with number of historical + live observations
        sample_size = zm["hist_reports"] + live_count * 2
        confidence = min(94, max(62, round(58 + 36 * (1 - math.exp(-sample_size / 14.0)))))

        dominant_cat = max(cat_counts.items(), key=lambda x: x[1])[0] if cat_counts else "Flood Impact"
        if risk_score >= 76:
            risk_level = "CRITICAL"
        elif risk_score >= 58:
            risk_level = "HIGH"
        else:
            risk_level = "ELEVATED"

        reasons: List[str] = []
        if len(recent_live) > 0:
            reasons.append(
                f"{len(recent_live)} new emergency report(s) in the last 8h accelerating sector velocity (+{velocity_surge_pct}% forecast surge)."
            )
        else:
            reasons.append(
                f"Historical 24h pattern shows recurring {dominant_cat.lower()} cluster (+{velocity_surge_pct}% projected uptick)."
            )
        if urgency_delta >= 5:
            reasons.append(
                f"Mean incident urgency escalated from {round(hist_avg_urgency)} to {round(avg_live_urgency)}/100."
            )
        if len(unresolved_live) > 0:
            reasons.append(
                f"{len(unresolved_live)} unresolved active incident(s) affecting {total_live_people} people in this corridor."
            )
        else:
            reasons.append(f"Historical baseline recorded {zm['hist_people']} impacted residents in prior flood cycles.")

        predicted_zones.append(
            {
                "zone_id": f"PRED-ZONE-{len(predicted_zones) + 1:02d}",
                "zone_name": zname,
                "latitude": round(zm["latitude"], 5),
                "longitude": round(zm["longitude"], 5),
                "radius_meters": 1100 if risk_level == "CRITICAL" else 900,
                "risk_score": risk_score,
                "risk_level": risk_level,
                "confidence": confidence,
                "predicted_surge_pct": velocity_surge_pct,
                "dominant_threat": dominant_cat,
                "active_reports_in_zone": live_count,
                "unresolved_reports_in_zone": len(unresolved_live),
                "people_at_risk_estimate": total_live_people + round(total_live_people * (velocity_surge_pct / 100.0)) + 25,
                "reasons": reasons,
                "is_prediction": True,
                "badge": "PREDICTED RISK ZONE",
            }
        )

    predicted_zones.sort(key=lambda z: z["risk_score"], reverse=True)

    # 2. Resource Demand Predictions (Food, Water, Medical, Shelter)
    resource_forecasts: List[Dict[str, Any]] = []
    recommendations: List[Dict[str, Any]] = []

    for resource_name, cfg in RESOURCE_MAPPING.items():
        primary_people = 0
        secondary_people = 0
        primary_count = 0
        unresolved_primary = 0
        critical_high_count = 0

        for r in reports:
            if r["assignment_status"] == "Resolved":
                continue
            if r["category"] in cfg["primary_categories"]:
                primary_people += r["people_affected"]
                primary_count += 1
                unresolved_primary += 1
                if r["urgency"] in ("Critical", "High"):
                    critical_high_count += 1
            elif r["category"] in cfg["secondary_categories"]:
                secondary_people += r["people_affected"]

        hist_people_res = sum(
            h["people_affected"]
            for h in history
            if h["category"] in cfg["primary_categories"] or h["category"] in cfg["secondary_categories"]
        )
        recent_hist_res = sum(
            h["people_affected"]
            for h in history
            if h["hours_ago"] <= 12 and h["category"] in cfg["primary_categories"]
        )

        effective_current_people = primary_people + round(secondary_people * 0.45)
        current_demand = max(20, effective_current_people * cfg["units_per_person"])

        # Growth multiplier based on recent pressure & unresolved critical/high reports
        pressure_index = (
            0.22
            + min(0.55, primary_count * 0.09)
            + min(0.35, critical_high_count * 0.11)
            + min(0.25, (recent_hist_res / max(1, hist_people_res)) * 0.45)
        )
        predicted_increase_pct = round(pressure_index * 100)
        predicted_24h_demand = round(current_demand * (1.0 + pressure_index))

        sample_weight = primary_count * 3 + (hist_people_res / 30.0)
        confidence = min(93, max(64, round(60 + 33 * (1 - math.exp(-sample_weight / 8.0)))))

        if predicted_increase_pct >= 55:
            trend = "Surging"
        elif predicted_increase_pct >= 32:
            trend = "Rising"
        else:
            trend = "Moderate Growth"

        reasons = [
            f"{primary_count} active primary report(s) ({primary_people} people) + {secondary_people} secondary-impact residents.",
            f"{critical_high_count} High/Critical unresolved incident(s) driving rapid consumption.",
            f"Historical telemetry indicates +{round((recent_hist_res / max(1, hist_people_res)) * 100)}% late-cycle escalation pattern.",
        ]

        top_zone = predicted_zones[0]["zone_name"] if predicted_zones else "Primary Operations Sector"
        recommended_buffer = round(predicted_24h_demand * 1.15)

        resource_forecasts.append(
            {
                "resource": resource_name,
                "unit_name": cfg["unit_name"],
                "current_demand": current_demand,
                "predicted_24h_demand": predicted_24h_demand,
                "predicted_increase_pct": predicted_increase_pct,
                "trend": trend,
                "confidence": confidence,
                "active_incidents": primary_count,
                "people_impacted": effective_current_people,
                "reasons": reasons,
                "is_prediction": True,
            }
        )

        recommendations.append(
            {
                "id": f"REC-{resource_name[:3].upper()}",
                "resource": resource_name,
                "priority": "URGENT" if predicted_increase_pct >= 55 else "HIGH",
                "confidence": confidence,
                "target_zone": top_zone,
                "recommended_quantity": f"{recommended_buffer:,} {cfg['unit_name']}",
                "action": f"Pre-position {recommended_buffer:,} {cfg['unit_name']} ({cfg['staging_advice']}) near {top_zone} within 4 hours.",
                "rationale": reasons[0],
                "is_prediction": True,
            }
        )

    resource_forecasts.sort(key=lambda x: x["predicted_increase_pct"], reverse=True)
    recommendations.sort(key=lambda x: x["confidence"], reverse=True)

    return {
        "generated_at": now.isoformat(),
        "disclaimer": "Predictive analytics combine SQLite confirmed incident telemetry with simulated historical disaster patterns. Predictions are forecasts and do not represent confirmed field reports.",
        "model_summary": {
            "confirmed_reports_analyzed": len(reports),
            "historical_snapshots_analyzed": len(history),
            "prediction_horizon": "Next 6–24 Hours",
            "methodology": "Spatial-Temporal Velocity & Demand Correlation Model",
        },
        "predicted_high_risk_zones": predicted_zones,
        "resource_demand_forecasts": resource_forecasts,
        "preparation_recommendations": recommendations,
    }

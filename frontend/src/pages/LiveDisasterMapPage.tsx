import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Layers,
  MapPin,
  Sparkles,
  WifiOff,
  Users,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { PriorityClassification, SAMPLE_COORDINATE_PRESETS } from '../types';
import { PredictionBadge } from '../components/StatusBadges';

const PRIORITY_COLORS: Record<PriorityClassification, string> = {
  CRITICAL: '#DC2626',
  HIGH: '#F59E0B',
  MEDIUM: '#2563EB',
  LOW: '#16A34A',
};

export const LiveDisasterMapPage: React.FC = () => {
  const {
    reports,
    predictions,
    volunteers,
    setSelectedReport,
    effectivelyOffline,
  } = useResqnet();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [showConfirmed, setShowConfirmed] = useState(true);
  const [showPredictedZones, setShowPredictedZones] = useState(true);
  const [showVolunteers, setShowVolunteers] = useState(true);
  const [assignmentFilter, setAssignmentFilter] = useState<'All' | 'Unassigned' | 'Assigned'>('All');

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [13.02, 80.24],
      zoom: 11,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    // 1. Predicted High-Risk Areas (drawn first under confirmed markers, clearly dashed indigo!)
    if (showPredictedZones && predictions?.predicted_high_risk_zones) {
      for (const zone of predictions.predicted_high_risk_zones) {
        const zoneColor =
          zone.risk_level === 'CRITICAL'
            ? '#7C3AED'
            : zone.risk_level === 'HIGH'
            ? '#6366F1'
            : '#8B5CF6';

        const circle = L.circle([zone.latitude, zone.longitude], {
          radius: zone.radius_meters,
          color: zoneColor,
          weight: 2.5,
          dashArray: '8, 6',
          fillColor: zoneColor,
          fillOpacity: 0.16,
        });

        const reasonsHtml = zone.reasons
          .map((rs) => `<li style="margin-bottom:3px;">• ${rs}</li>`)
          .join('');

        circle.bindPopup(`
          <div style="padding:12px; max-width:290px; font-family:Inter,sans-serif;">
            <div style="display:inline-block; background:#EEF2FF; color:#4338CA; border:1px solid #C7D2FE; padding:2px 8px; border-radius:999px; font-size:10px; font-weight:700; margin-bottom:6px;">
              PREDICTED RISK ZONE • ${zone.confidence}% CONFIDENCE
            </div>
            <div style="font-weight:700; font-size:14px; color:#1E1B4B;">${zone.zone_name}</div>
            <div style="font-size:12px; color:#475569; margin-top:4px;">
              Risk Score: <strong>${zone.risk_score}/100 (${zone.risk_level})</strong> • Forecast Surge: <strong>+${zone.predicted_surge_pct}%</strong>
            </div>
            <div style="font-size:11px; color:#334155; margin-top:6px;">
              Dominant Threat: <strong>${zone.dominant_threat}</strong>
            </div>
            <ul style="font-size:11px; color:#475569; margin:8px 0 0 0; padding:0; list-style:none;">
              ${reasonsHtml}
            </ul>
          </div>
        `);

        circle.addTo(group);
      }
    }

    // 2. Confirmed Emergency Reports
    if (showConfirmed) {
      const filteredReports = reports.filter((r) => {
        if (assignmentFilter === 'Unassigned') return r.assignment_status === 'Unassigned';
        if (assignmentFilter === 'Assigned') return r.assignment_status !== 'Unassigned';
        return true;
      });

      for (const r of filteredReports) {
        const color = PRIORITY_COLORS[r.priority_classification] || '#2563EB';
        const isUnassigned = r.assignment_status === 'Unassigned';

        const marker = L.circleMarker([r.latitude, r.longitude], {
          radius: r.priority_classification === 'CRITICAL' ? 11 : 8,
          fillColor: color,
          color: isUnassigned ? '#101B2D' : '#FFFFFF',
          weight: isUnassigned ? 3 : 2,
          opacity: 1,
          fillOpacity: r.assignment_status === 'Resolved' ? 0.45 : 0.92,
        });

        const popupEl = document.createElement('div');
        popupEl.style.padding = '12px';
        popupEl.style.fontFamily = 'Inter, sans-serif';
        popupEl.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
            <span style="font-family:monospace; font-weight:700; font-size:12px; color:#2563EB;">${r.id}</span>
            <span style="background:${color}; color:#fff; padding:2px 7px; border-radius:999px; font-size:10px; font-weight:700;">
              ${r.priority_classification} (${r.priority_score})
            </span>
          </div>
          <div style="font-weight:700; font-size:14px; color:#0F172A;">${r.category}</div>
          <div style="font-size:12px; color:#475569; margin-top:2px;">${r.location_name || 'Manual GPS'}</div>
          <div style="font-size:12px; color:#334155; margin-top:6px;">
            <strong>${r.people_affected}</strong> people affected • Status: <strong>${r.assignment_status}</strong>
          </div>
          <p style="font-size:11px; color:#64748B; margin:6px 0 8px 0;">${r.description.slice(0, 120)}${r.description.length > 120 ? '...' : ''}</p>
        `;

        const btn = document.createElement('button');
        btn.textContent = 'Inspect & Assign Volunteer →';
        btn.style.cssText =
          'width:100%; background:#2563EB; color:#fff; border:none; border-radius:6px; padding:6px 10px; font-size:12px; font-weight:600; cursor:pointer;';
        btn.onclick = () => setSelectedReport(r);
        popupEl.appendChild(btn);

        marker.bindPopup(popupEl);
        marker.addTo(group);
      }
    }

    // 3. Active Volunteer Teams
    if (showVolunteers) {
      for (const v of volunteers) {
        const icon = L.divIcon({
          className: 'resqnet-vol-marker',
          html: `<div style="width:22px;height:22px;border-radius:6px;background:#101B2D;border:2px solid #fff;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.3);">V</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const m = L.marker([v.latitude, v.longitude], { icon });
        m.bindPopup(`
          <div style="padding:10px; font-family:Inter,sans-serif;">
            <div style="font-size:10px; font-weight:700; color:#2563EB; text-transform:uppercase;">Volunteer Team (${v.status})</div>
            <div style="font-weight:700; font-size:13px; color:#0F172A; margin-top:2px;">${v.name}</div>
            <div style="font-size:11px; color:#475569; margin-top:2px;">${v.specialization} • Zone: ${v.zone}</div>
            <div style="font-size:11px; color:#334155; margin-top:4px;">Active Assignments: <strong>${v.active_assignments}</strong></div>
          </div>
        `);
        m.addTo(group);
      }
    }
  }, [
    reports,
    predictions,
    volunteers,
    showConfirmed,
    showPredictedZones,
    showVolunteers,
    assignmentFilter,
    setSelectedReport,
  ]);

  const jumpToSector = (lat: number, lng: number) => {
    mapRef.current?.setView([lat, lng], 13, { animate: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#101B2D]">
            Live Disaster Map & Predicted Risk Zones
          </h2>
          <p className="text-sm text-slate-600">
            Interactive OpenStreetMap view distinguishing confirmed reports from predictive risk
            forecasts.
          </p>
        </div>

        {/* Layer Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={showConfirmed}
              onChange={(e) => setShowConfirmed(e.target.checked)}
            />
            <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
            Confirmed Reports ({reports.length})
          </label>

          <label className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-900 cursor-pointer">
            <input
              type="checkbox"
              checked={showPredictedZones}
              onChange={(e) => setShowPredictedZones(e.target.checked)}
            />
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            Predicted Risk Zones ({predictions?.predicted_high_risk_zones.length || 0})
          </label>

          <label className="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={showVolunteers}
              onChange={(e) => setShowVolunteers(e.target.checked)}
            />
            <Users className="w-3.5 h-3.5 text-[#101B2D]" />
            Volunteer Teams
          </label>

          <select
            value={assignmentFilter}
            onChange={(e) => setAssignmentFilter(e.target.value as typeof assignmentFilter)}
            className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            <option value="All">All Statuses</option>
            <option value="Unassigned">Unassigned Only</option>
            <option value="Assigned">Assigned / Active</option>
          </select>
        </div>
      </div>

      {effectivelyOffline && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 text-xs text-amber-800 flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            Offline mode active: external OpenStreetMap tiles may not load if device has no internet,
            while cached markers and risk overlays remain interactive.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Map Canvas */}
        <div className="xl:col-span-9 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div ref={mapContainerRef} className="w-full h-[540px] z-10" />

          {/* Map Legend */}
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-bold text-slate-700 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5" /> Legend:
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#DC2626] inline-block" /> Critical
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#F59E0B] inline-block" /> High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#2563EB] inline-block" /> Medium
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#16A34A] inline-block" /> Low
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-[#101B2D] bg-slate-200 inline-block" />{' '}
                Dark Ring = Unassigned
              </span>
              <span className="inline-flex items-center gap-1.5 text-indigo-800 font-semibold">
                <span className="w-3.5 h-3.5 rounded-full border-2 border-dashed border-indigo-600 bg-indigo-200 inline-block" />{' '}
                Dashed Circle = Predicted High-Risk Area
              </span>
            </div>
          </div>
        </div>

        {/* Right Side: Sector Quick-Jump + Predicted Risk Zones */}
        <div className="xl:col-span-3 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">
              Sample Sector Coordinates
            </h3>
            <div className="space-y-1.5">
              {SAMPLE_COORDINATE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => jumpToSector(p.lat, p.lng)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs transition-colors"
                >
                  <p className="font-semibold text-slate-900">{p.label}</p>
                  <p className="font-mono text-[10px] text-slate-500">
                    {p.lat.toFixed(4)}, {p.lng.toFixed(4)}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border-2 border-indigo-200 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-950">
                Predicted Risk Areas
              </h3>
              <PredictionBadge label="FORECAST" />
            </div>
            <div className="space-y-2 max-h-[260px] overflow-y-auto">
              {(predictions?.predicted_high_risk_zones || []).map((z) => (
                <button
                  key={z.zone_id}
                  onClick={() => jumpToSector(z.latitude, z.longitude)}
                  className="w-full text-left p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100 hover:bg-indigo-100/60 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-indigo-950">{z.zone_name}</span>
                    <span className="font-bold text-indigo-700">{z.risk_score}/100</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    +{z.predicted_surge_pct}% surge • {z.confidence}% confidence
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

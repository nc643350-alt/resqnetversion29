import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Sparkles, TrendingUp, BarChart3, ShieldAlert } from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { PredictionBadge } from '../components/StatusBadges';

export const AnalyticsPage: React.FC = () => {
  const { analytics, predictions } = useResqnet();

  const forecastChartData = (predictions?.resource_demand_forecasts || []).map((f) => ({
    resource: f.resource.replace(' & Trauma', '').replace(' Supplies', ''),
    current: f.current_demand,
    predicted: f.predicted_24h_demand,
    increasePct: f.predicted_increase_pct,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#101B2D]">
          Disaster Analytics & Predictive Demand Intelligence
        </h2>
        <p className="text-sm text-slate-600">
          Confirmed incident metrics (Recharts) paired with historical-pattern surge forecasting.
        </p>
      </div>

      {/* Confirmed Incident Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Emergency Requests by Category */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#101B2D]">
                Emergency Requests by Category
              </h3>
              <p className="text-xs text-slate-500">Confirmed incidents across sectors</p>
            </div>
            <BarChart3 className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics?.by_category || []}
                layout="vertical"
                margin={{ left: 20, right: 20, top: 5, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis
                  dataKey="category"
                  type="category"
                  width={135}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Reports" fill="#2563EB" radius={[0, 4, 4, 0]} />
                <Bar dataKey="critical" name="Critical" fill="#DC2626" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Critical vs Non-Critical Requests */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#101B2D]">
                Priority Distribution (Critical vs Non-Critical)
              </h3>
              <p className="text-xs text-slate-500">Automated urgency + impact + age scoring</p>
            </div>
            <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics?.priority_distribution || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={85}
                  paddingAngle={3}
                  label={({ name, value }) => `${name.split(' ')[0]}: ${value}`}
                >
                  {(analytics?.priority_distribution || []).map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Reports Received Over Time (Original Creation Timestamp) */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#101B2D]">
              Reports Received Over Time (Chronological)
            </h3>
            <p className="text-xs text-slate-500">
              Ordered by original field creation timestamp (even when synced out-of-order)
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.timeline || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="reports"
                  name="Total Reports"
                  stroke="#2563EB"
                  fill="#DBEAFE"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="critical"
                  name="High/Critical"
                  stroke="#DC2626"
                  fill="#FEE2E2"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Resolved vs Unresolved & Assignment Status */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#101B2D]">
              Resolved vs Unresolved Breakdown
            </h3>
            <p className="text-xs text-slate-500">Response pipeline status across all incidents</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.resolution_breakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Incidents" radius={[6, 6, 0, 0]}>
                  {(analytics?.resolution_breakdown || []).map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Assignment Performance */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#101B2D]">
              Volunteer Assignment Performance
            </h3>
            <p className="text-xs text-slate-500">Active vs resolved cases per response unit</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.assignment_performance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="volunteer" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="active" name="Active Tasks" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#16A34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6. Number of People Affected by Category */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#101B2D]">
              People Affected by Emergency Category
            </h3>
            <p className="text-xs text-slate-500">
              Total impacted population: {analytics?.total_people_affected || 0} people
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.by_category || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" tick={{ fontSize: 9 }} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="people_affected"
                  name="People Affected"
                  fill="#101B2D"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* PREDICTIVE ANALYTICS & DEMAND FORECASTING SECTION */}
      <section className="bg-white rounded-2xl border-2 border-indigo-200 shadow-sm overflow-hidden">
        <div className="bg-indigo-50 border-b border-indigo-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-indigo-950">
                  Predictive Resource Demand & High-Risk Zone Forecasting
                </h3>
                <PredictionBadge label="PREDICTED FORECAST • SIMULATED + LIVE PATTERNS" />
              </div>
              <p className="text-xs text-indigo-800 mt-0.5">
                {predictions?.disclaimer}
              </p>
            </div>
          </div>
          <div className="text-xs text-indigo-900 font-semibold shrink-0">
            Horizon: {predictions?.model_summary.prediction_horizon || 'Next 6–24 Hours'}
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Resource Demand Forecast Chart + Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-indigo-50/30 rounded-xl border border-indigo-100 p-4">
              <h4 className="text-sm font-bold text-indigo-950 mb-1 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                Current vs. Predicted 24h Resource Demand
              </h4>
              <p className="text-xs text-slate-600 mb-3">
                Forecasted demand surge across Food, Drinking Water, Medical, and Shelter
              </p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={forecastChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E0E7FF" />
                    <XAxis dataKey="resource" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="current"
                      name="Current Demand Units"
                      fill="#94A3B8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="predicted"
                      name="Predicted 24h Demand"
                      fill="#4F46E5"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <h4 className="text-sm font-bold text-indigo-950">
                Resource Preparation Recommendations
              </h4>
              {(predictions?.preparation_recommendations || []).map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-xl border border-indigo-200 bg-white space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-indigo-950">
                      {rec.resource} — {rec.recommended_quantity}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                        {rec.confidence}% Confidence
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                        {rec.priority}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700">{rec.action}</p>
                  <p className="text-[11px] text-slate-500">Signal: {rec.rationale}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Predicted High-Risk Areas Detail Cards */}
          <div>
            <h4 className="text-sm font-bold text-indigo-950 mb-3">
              Predicted High-Risk Geographic Sectors (Confidence & Analytical Reasons)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {(predictions?.predicted_high_risk_zones || []).map((z) => (
                <div
                  key={z.zone_id}
                  className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <PredictionBadge label={z.badge} />
                    <span className="text-xs font-bold text-indigo-800">
                      {z.confidence}% Confidence
                    </span>
                  </div>
                  <div>
                    <h5 className="text-sm font-bold text-slate-900">{z.zone_name}</h5>
                    <p className="text-xs text-indigo-900 font-semibold mt-0.5">
                      Risk Score: {z.risk_score}/100 ({z.risk_level}) • Surge: +
                      {z.predicted_surge_pct}%
                    </p>
                  </div>
                  <p className="text-xs text-slate-600">
                    Primary Threat: <strong>{z.dominant_threat}</strong> • Est. at-risk:{' '}
                    {z.people_at_risk_estimate}
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-700 bg-white rounded-lg p-2.5 border border-indigo-100">
                    {z.reasons.map((rs, idx) => (
                      <li key={idx}>• {rs}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

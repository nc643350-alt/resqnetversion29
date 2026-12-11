import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import {
  AssignmentBadge,
  PredictionBadge,
  PriorityBadge,
  formatRelativeTime,
} from '../components/StatusBadges';

export const MainDashboardPage: React.FC = () => {
  const {
    reports,
    summary,
    predictions,
    pendingCount,
    failedCount,
    setActivePage,
    setSelectedReport,
    refreshAll,
    isLoadingData,
  } = useResqnet();

  const awaitingSync = pendingCount + failedCount;
  const totalReports = summary?.total_reports ?? reports.length;
  const criticalCount =
    summary?.critical_emergencies ??
    reports.filter((r) => r.priority_classification === 'CRITICAL').length;
  const assignedCount =
    summary?.assigned_count ??
    reports.filter((r) => r.assignment_status === 'Assigned' || r.assignment_status === 'In Progress')
      .length;
  const unassignedCount =
    summary?.unassigned_count ??
    reports.filter((r) => r.assignment_status === 'Unassigned').length;
  const resolvedCount =
    summary?.resolved_count ??
    reports.filter((r) => r.assignment_status === 'Resolved').length;

  const stats = [
    {
      label: 'Total Reports Received',
      value: totalReports,
      sub: 'Confirmed in SQLite DB',
      icon: <FileText className="w-5 h-5 text-[#2563EB]" />,
      accent: 'border-l-4 border-[#2563EB]',
    },
    {
      label: 'Critical Emergencies',
      value: criticalCount,
      sub: `${summary?.critical_unresolved_count ?? 0} unresolved right now`,
      icon: <AlertOctagon className="w-5 h-5 text-[#DC2626]" />,
      accent: 'border-l-4 border-[#DC2626]',
    },
    {
      label: 'Awaiting Synchronization',
      value: awaitingSync,
      sub: `${pendingCount} Pending • ${failedCount} Failed (IndexedDB)`,
      icon: <RefreshCw className="w-5 h-5 text-[#F59E0B]" />,
      accent: 'border-l-4 border-[#F59E0B]',
      onClick: () => setActivePage('sync-queue'),
    },
    {
      label: 'Unassigned Requests',
      value: unassignedCount,
      sub: `${summary?.old_unassigned_count ?? 0} open > 4 hours`,
      icon: <UserX className="w-5 h-5 text-[#DC2626]" />,
      accent: 'border-l-4 border-red-400',
      onClick: () => setActivePage('assignments'),
    },
    {
      label: 'Assigned / In Progress',
      value: assignedCount,
      sub: 'Active field dispatch',
      icon: <UserCheck className="w-5 h-5 text-[#2563EB]" />,
      accent: 'border-l-4 border-blue-400',
    },
    {
      label: 'Resolved Emergencies',
      value: resolvedCount,
      sub: `${summary?.total_people_affected ?? 0} active impacted people`,
      icon: <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />,
      accent: 'border-l-4 border-[#16A34A]',
    },
  ];

  const attentionItems = summary?.attention_required || [];

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#101B2D]">
            Emergency Operations Overview
          </h2>
          <p className="text-sm text-slate-600">
            Real-time triage prioritized by urgency, impacted population, and incident age.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActivePage('submit-report')}
            className="px-3.5 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold shadow-sm"
          >
            + New Emergency Report
          </button>
          <button
            onClick={() => setActivePage('map')}
            className="px-3.5 py-2 rounded-lg bg-[#101B2D] hover:bg-slate-800 text-white text-xs font-semibold"
          >
            Open Live Map
          </button>
          <button
            onClick={() => refreshAll()}
            disabled={isLoadingData}
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            onClick={s.onClick}
            className={`bg-white rounded-xl p-4 shadow-sm border border-slate-200 ${s.accent} ${
              s.onClick ? 'cursor-pointer hover:shadow-md transition-shadow' : ''
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {s.label}
                </p>
                <p className="text-2xl font-extrabold text-[#101B2D] mt-1">{s.value}</p>
                <p className="text-xs text-slate-500 mt-1">{s.sub}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                {s.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Attention Required + Top Priority Confirmed Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Attention Required Section */}
        <section className="xl:col-span-7 bg-white rounded-xl shadow-sm border border-red-200 overflow-hidden">
          <div className="bg-red-50 border-b border-red-200 px-5 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-[#DC2626]" />
              <div>
                <h3 className="text-sm font-bold text-[#991B1B]">
                  Attention Required — Immediate Triage
                </h3>
                <p className="text-xs text-red-700">
                  Unassigned, critical unresolved, stale (3h+ unupdated), or aging pending incidents.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#DC2626] text-white text-xs font-bold">
              {attentionItems.length} Alerts
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[430px] overflow-y-auto">
            {attentionItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                All critical incidents are actively assigned and up to date.
              </div>
            ) : (
              attentionItems.map(({ report, attention_reasons }) => (
                <div
                  key={report.id}
                  onClick={() => setSelectedReport(report)}
                  className="p-4 hover:bg-red-50/40 cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {report.id}
                      </span>
                      <PriorityBadge
                        classification={report.priority_classification}
                        score={report.priority_score}
                      />
                      <AssignmentBadge status={report.assignment_status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {report.category} — {report.location_name || 'Field Coordinates'}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {attention_reasons.map((reason) => (
                        <span
                          key={reason}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100/80 text-[#DC2626] text-[11px] font-semibold"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <Users className="w-3.5 h-3.5" />
                      {report.people_affected} affected
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(report.original_timestamp)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Prioritized Confirmed Reports */}
        <section className="xl:col-span-5 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#101B2D]">
                Top Prioritized Confirmed Reports
              </h3>
              <p className="text-xs text-slate-500">
                Sorted by calculated Priority Score (0–100)
              </p>
            </div>
            <button
              onClick={() => setActivePage('reports')}
              className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1 max-h-[430px] overflow-y-auto">
            {reports.slice(0, 7).map((r) => (
              <div
                key={r.id}
                onClick={() => setSelectedReport(r)}
                className="p-3.5 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#2563EB]">{r.id}</span>
                  <PriorityBadge
                    classification={r.priority_classification}
                    score={r.priority_score}
                  />
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1">{r.category}</p>
                <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{r.description}</p>
                <div className="flex items-center justify-between mt-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {r.location_name || `${r.latitude.toFixed(3)}, ${r.longitude.toFixed(3)}`}
                  </span>
                  <AssignmentBadge status={r.assignment_status} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Predictive Demand & Risk Intelligence Panel (Clearly distinguished from Confirmed Reports) */}
      <section className="bg-white rounded-xl shadow-sm border-2 border-indigo-200 overflow-hidden">
        <div className="bg-indigo-50/80 border-b border-indigo-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-indigo-950">
                  Predictive Resource Demand & Risk Forecast
                </h3>
                <PredictionBadge label="FORECAST • NOT CONFIRMED REPORTS" />
              </div>
              <p className="text-xs text-indigo-800 mt-0.5">
                {predictions?.disclaimer ||
                  'Analyzes historical telemetry and incoming confirmed reports to forecast 6–24h surges.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setActivePage('analytics')}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Full Forecast & Charts
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Predicted Demand Surges (Food, Water, Medical, Shelter) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(predictions?.resource_demand_forecasts || []).map((rf) => (
              <div
                key={rf.resource}
                className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{rf.resource}</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">
                      +{rf.predicted_increase_pct}% 24h
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-xl font-extrabold text-indigo-950">
                      {rf.predicted_24h_demand.toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-500">{rf.unit_name}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Current baseline: {rf.current_demand.toLocaleString()} • Confidence:{' '}
                    <strong>{rf.confidence}%</strong>
                  </p>
                </div>
                <p className="text-[11px] text-indigo-900 bg-white/80 rounded p-2 mt-2.5 border border-indigo-100">
                  {rf.reasons[0]}
                </p>
              </div>
            ))}
          </div>

          {/* Preparation Recommendations + Top Predicted Risk Zones */}
          <div className="lg:col-span-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900">
              Recommended Resource Preparation
            </h4>
            <div className="space-y-2.5">
              {(predictions?.preparation_recommendations || []).slice(0, 3).map((rec) => (
                <div
                  key={rec.id}
                  className="p-3 rounded-lg border border-indigo-200 bg-white text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-950">{rec.resource}</span>
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px]">
                      {rec.confidence}% Confidence
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{rec.action}</p>
                </div>
              ))}
            </div>
            <button
              onClick={() => setActivePage('map')}
              className="w-full py-2 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-semibold"
            >
              Inspect Predicted High-Risk Zones on Map →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Phone,
  UserCheck,
  Users,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { AssignmentStatus } from '../types';
import {
  AssignmentBadge,
  PriorityBadge,
  formatRelativeTime,
} from '../components/StatusBadges';

export const VolunteerAssignmentPage: React.FC = () => {
  const {
    reports,
    volunteers,
    updateReportAssignment,
    setSelectedReport,
    effectivelyOffline,
  } = useResqnet();

  const [selectedVolByReport, setSelectedVolByReport] = useState<Record<string, string>>({});
  const [filterMode, setFilterMode] = useState<'active' | 'unassigned' | 'all'>('active');

  const displayReports = reports.filter((r) => {
    if (filterMode === 'unassigned') return r.assignment_status === 'Unassigned';
    if (filterMode === 'active') return r.assignment_status !== 'Resolved';
    return true;
  });

  const handleQuickAssign = async (reportId: string) => {
    const volId = selectedVolByReport[reportId];
    const vol = volunteers.find((v) => v.id === volId);
    if (!vol) return;
    await updateReportAssignment(reportId, {
      assigned_volunteer_id: vol.id,
      assigned_volunteer: vol.name,
      assignment_status: 'Assigned',
      client_updated_at: new Date().toISOString(),
    });
  };

  const handleStatusChange = async (reportId: string, nextStatus: AssignmentStatus) => {
    await updateReportAssignment(reportId, {
      assignment_status: nextStatus,
      client_updated_at: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#101B2D]">
            Volunteer Dispatch & Assignment Hub
          </h2>
          <p className="text-sm text-slate-600">
            Assign field teams to priority requests, monitor workloads, and mark incidents resolved.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-lg">
          {(
            [
              { id: 'active', label: 'Active Queue' },
              { id: 'unassigned', label: 'Unassigned Only' },
              { id: 'all', label: 'All Reports' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setFilterMode(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                filterMode === t.id
                  ? 'bg-[#101B2D] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Priority Assignment Queue */}
        <div className="xl:col-span-8 space-y-3">
          {displayReports.map((r) => (
            <div
              key={r.id}
              className={`bg-white rounded-xl border p-4 shadow-sm space-y-3 ${
                r.assignment_status === 'Unassigned' && r.priority_classification === 'CRITICAL'
                  ? 'border-red-300 ring-1 ring-red-100'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => setSelectedReport(r)}
                    className="font-mono text-xs font-bold text-[#2563EB] hover:underline"
                  >
                    {r.id}
                  </button>
                  <PriorityBadge
                    classification={r.priority_classification}
                    score={r.priority_score}
                  />
                  <AssignmentBadge status={r.assignment_status} />
                  {r.is_stale && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-semibold">
                      <AlertTriangle className="w-3 h-3" /> Stale (3h+ unupdated)
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  Created {formatRelativeTime(r.original_timestamp)} •{' '}
                  <strong>{r.people_affected}</strong> people
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {r.category} — {r.location_name || 'Manual GPS'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">{r.description}</p>
              </div>

              {/* Assignment Controls */}
              <div className="pt-2 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap flex-1">
                  <select
                    value={selectedVolByReport[r.id] ?? r.assigned_volunteer_id ?? ''}
                    onChange={(e) =>
                      setSelectedVolByReport((prev) => ({
                        ...prev,
                        [r.id]: e.target.value,
                      }))
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white min-w-[220px]"
                  >
                    <option value="">Select volunteer / response unit...</option>
                    {volunteers.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.specialization})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleQuickAssign(r.id)}
                    disabled={
                      effectivelyOffline ||
                      !(selectedVolByReport[r.id] ?? r.assigned_volunteer_id)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Assign
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {r.assignment_status !== 'In Progress' && r.assignment_status !== 'Resolved' && (
                    <button
                      onClick={() => handleStatusChange(r.id, 'In Progress')}
                      disabled={effectivelyOffline}
                      className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-semibold disabled:opacity-50"
                    >
                      Mark In Progress
                    </button>
                  )}
                  {r.assignment_status !== 'Resolved' && (
                    <button
                      onClick={() => handleStatusChange(r.id, 'Resolved')}
                      disabled={effectivelyOffline}
                      className="px-2.5 py-1.5 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Right: Field Volunteers Roster */}
        <div className="xl:col-span-4 space-y-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#101B2D] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#2563EB]" />
                Field Volunteer Units ({volunteers.length})
              </h3>
            </div>
            <div className="space-y-2.5">
              {volunteers.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{v.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        v.status === 'Available'
                          ? 'bg-emerald-100 text-[#16A34A]'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#2563EB] font-medium">{v.specialization}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {v.zone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {v.phone}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Active tasks: <strong>{v.active_assignments}</strong>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

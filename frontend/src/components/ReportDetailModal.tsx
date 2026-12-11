import React, { useEffect, useState } from 'react';
import {
  Clock,
  MapPin,
  ShieldAlert,
  UserCheck,
  Users,
  X,
  AlertCircle,
  CheckCircle2,
  History,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { AssignmentStatus } from '../types';
import {
  AssignmentBadge,
  PriorityBadge,
  UrgencyBadge,
  formatDateTime,
} from './StatusBadges';

export const ReportDetailModal: React.FC = () => {
  const {
    selectedReport,
    setSelectedReport,
    volunteers,
    updateReportAssignment,
    session,
    effectivelyOffline,
  } = useResqnet();

  const [status, setStatus] = useState<AssignmentStatus>('Unassigned');
  const [volId, setVolId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (selectedReport) {
      setStatus(selectedReport.assignment_status);
      setVolId(selectedReport.assigned_volunteer_id || '');
      setNotes(selectedReport.coordinator_notes || '');
    }
  }, [selectedReport]);

  if (!selectedReport) return null;

  const canManage = session?.role === 'Coordinator' || session?.role === 'Administrator';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const vol = volunteers.find((v) => v.id === volId);
    await updateReportAssignment(selectedReport.id, {
      assignment_status: status,
      assigned_volunteer_id: vol ? vol.id : null,
      assigned_volunteer: vol ? vol.name : null,
      coordinator_notes: notes,
      client_updated_at: new Date().toISOString(),
    });
    setSaving(false);
  };

  const handleTestStaleUpdate = async () => {
    // Sends a deliberately older client_updated_at to demonstrate out-of-order protection
    const olderDate = new Date(
      new Date(selectedReport.last_updated_timestamp).getTime() - 3600 * 1000
    ).toISOString();
    await updateReportAssignment(selectedReport.id, {
      coordinator_notes: 'Simulated stale offline update (should be rejected by server)',
      client_updated_at: olderDate,
    });
  };

  const b = selectedReport.priority_breakdown;

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-[#101B2D] text-white px-6 py-4 flex items-center justify-between z-10">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-sm font-bold text-blue-300">
                {selectedReport.id}
              </span>
              <PriorityBadge
                classification={selectedReport.priority_classification}
                score={selectedReport.priority_score}
              />
              <UrgencyBadge urgency={selectedReport.urgency} />
              {selectedReport.is_out_of_order && (
                <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-400/40 text-[11px] font-semibold">
                  Out-of-Order Sync (+{selectedReport.arrival_delay_minutes}m delay)
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold mt-1">{selectedReport.category}</h3>
          </div>
          <button
            onClick={() => setSelectedReport(null)}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Situation Description */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Situation Report
            </p>
            <p className="text-sm text-slate-800 leading-relaxed">{selectedReport.description}</p>
            {selectedReport.image_data && (
              <div className="mt-3">
                <p className="text-xs font-medium text-slate-500 mb-1.5">Attached Field Photo</p>
                <img
                  src={selectedReport.image_data}
                  alt="Field evidence"
                  className="max-h-56 rounded-lg border border-slate-200 object-cover"
                />
              </div>
            )}
          </div>

          {/* Key Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200">
              <MapPin className="w-4 h-4 text-[#2563EB] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Location & Coordinates</p>
                <p className="font-medium text-slate-900">
                  {selectedReport.location_name || 'Manual GPS Coordinates'}
                </p>
                <p className="font-mono text-xs text-slate-500">
                  {selectedReport.latitude.toFixed(4)}, {selectedReport.longitude.toFixed(4)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200">
              <Users className="w-4 h-4 text-[#DC2626] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Impact & Reporter</p>
                <p className="font-medium text-slate-900">
                  {selectedReport.people_affected} People Affected
                </p>
                <p className="text-xs text-slate-600">
                  Reported by {selectedReport.reporter_name}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200">
              <Clock className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Original Creation Time</p>
                <p className="font-medium text-slate-900">
                  {formatDateTime(selectedReport.original_timestamp)}
                </p>
                <p className="text-xs text-slate-500">
                  Server received: {formatDateTime(selectedReport.server_received_timestamp)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200">
              <UserCheck className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Current Response Status</p>
                <div className="mt-0.5 flex items-center gap-2">
                  <AssignmentBadge status={selectedReport.assignment_status} />
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Updated: {formatDateTime(selectedReport.last_updated_timestamp)}
                </p>
              </div>
            </div>
          </div>

          {/* Intelligent Priority Breakdown */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#2563EB]" />
                <h4 className="text-sm font-bold text-slate-900">
                  Intelligent Priority Score Breakdown
                </h4>
              </div>
              <span className="text-sm font-bold font-mono text-slate-900">
                {b.final_score} / 100 ({b.classification})
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">Urgency Severity (68% weight)</span>
                  <span className="font-semibold">{b.urgency_score} / 100</span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626]"
                    style={{ width: `${b.urgency_score}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">
                    People Affected Normalized (20% weight • {selectedReport.people_affected} people)
                  </span>
                  <span className="font-semibold">{b.people_score} / 100</span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#F59E0B]"
                    style={{ width: `${b.people_score}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">
                    Unresolved Report Age Factor (12% weight • {b.age_hours}h open)
                  </span>
                  <span className="font-semibold">{b.age_score} / 100</span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#2563EB]"
                    style={{ width: `${b.age_score}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Idempotency Key */}
          <div className="text-xs text-slate-500 flex items-center justify-between bg-slate-50 px-3 py-2 rounded border border-slate-200">
            <span>Idempotency Key:</span>
            <code className="font-mono text-slate-700">{selectedReport.idempotency_key}</code>
          </div>

          {/* Coordinator Assignment Controls */}
          {canManage ? (
            <form onSubmit={handleSave} className="border-t border-slate-200 pt-4 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900">
                  Coordinator Assignment & Progress
                </h4>
                <button
                  type="button"
                  onClick={handleTestStaleUpdate}
                  disabled={effectivelyOffline}
                  className="text-xs text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2.5 py-1 rounded-md font-medium inline-flex items-center gap-1 disabled:opacity-50"
                  title="Sends a client update with an older timestamp to verify server rejects stale overwrites"
                >
                  <History className="w-3.5 h-3.5" />
                  Test Stale Update Protection
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assign Volunteer / Unit
                  </label>
                  <select
                    value={volId}
                    onChange={(e) => setVolId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    <option value="">-- Unassigned --</option>
                    {volunteers.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.specialization})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assignment Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    <option value="Unassigned">Unassigned</option>
                    <option value="Assigned">Assigned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Coordinator Dispatch Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add dispatch instructions, resource allocation notes, or resolution confirmation..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              {effectivelyOffline && (
                <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 p-2.5 rounded-lg">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Network is currently offline. Switch simulator online to push assignment updates.</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving || effectivelyOffline}
                  className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? 'Updating...' : 'Save Assignment'}
                </button>
              </div>
            </form>
          ) : (
            <div className="border-t border-slate-200 pt-4 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Coordinator Notes: {selectedReport.coordinator_notes || 'No dispatch notes yet.'}
              </p>
              <button
                onClick={() => setSelectedReport(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

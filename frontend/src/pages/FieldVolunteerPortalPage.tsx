import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FilePlus2,
  MapPin,
  RefreshCw,
  Shield,
  Users,
  WifiOff,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import {
  AssignmentBadge,
  PriorityBadge,
  SyncStatusBadge,
  formatDateTime,
} from '../components/StatusBadges';

export const FieldVolunteerPortalPage: React.FC = () => {
  const {
    session,
    queue,
    reports,
    pendingCount,
    failedCount,
    lastSyncTime,
    effectivelyOffline,
    isSyncing,
    syncNow,
    setActivePage,
    setSelectedReport,
  } = useResqnet();

  const unsentCount = pendingCount + failedCount;

  // Combine local queue items + synced reports matching this volunteer (or show all recent field submissions for demo clarity)
  const localIds = new Set(queue.map((q) => q.id));
  const syncedByVolunteer = reports.filter(
    (r) =>
      localIds.has(r.id) ||
      (session?.name &&
        r.reporter_name.toLowerCase().includes(session.name.split(' ').slice(-1)[0].toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Mobile-First SOS Banner */}
      <div className="bg-[#101B2D] text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-300 uppercase tracking-wider">
            <Shield className="w-4 h-4" />
            Field Volunteer Terminal
          </div>
          <h2 className="text-xl font-bold">{session?.name || 'Field Volunteer'}</h2>
          <p className="text-xs text-slate-300">
            Sector: {session?.sector || 'Disaster Zone'} • Works 100% Offline via IndexedDB
          </p>
        </div>

        <button
          onClick={() => setActivePage('submit-report')}
          className="px-5 py-3.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg transition-colors"
        >
          <FilePlus2 className="w-5 h-5" />
          Submit Emergency Report
        </button>
      </div>

      {/* Sync & Connectivity Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          {effectivelyOffline ? (
            <div className="p-2.5 rounded-lg bg-red-100 text-[#DC2626]">
              <WifiOff className="w-5 h-5" />
            </div>
          ) : (
            <div className="p-2.5 rounded-lg bg-emerald-100 text-[#16A34A]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          )}
          <div>
            <p className="text-sm font-bold text-slate-900">
              {effectivelyOffline
                ? 'Offline Storage Mode Active'
                : 'Connected to RESQNET Sync Hub'}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {unsentCount} report(s) waiting in local IndexedDB queue • Last sync:{' '}
              {lastSyncTime ? formatDateTime(lastSyncTime) : 'Not synced yet'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActivePage('sync-queue')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            Inspect Sync Queue ({queue.length})
          </button>
          <button
            onClick={() => syncNow()}
            disabled={isSyncing || effectivelyOffline || unsentCount === 0}
            className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            Sync Now
          </button>
        </div>
      </div>

      {/* Local Field Queue (Pending / Sent / Failed) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#101B2D]">
              Reports Submitted From This Device (IndexedDB)
            </h3>
            <p className="text-xs text-slate-500">
              Never discarded on network failure — persists across reloads and offline periods.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600">{queue.length} Total</span>
        </div>

        {queue.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm text-slate-600 font-medium">
              No local reports submitted from this device yet.
            </p>
            <p className="text-xs text-slate-500">
              Try switching the Network Simulator to OFFLINE and submitting a report to test offline
              persistence.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {queue.map((q) => {
              const serverMatch = reports.find((r) => r.id === q.id);
              return (
                <div key={q.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2563EB]">{q.id}</span>
                      <SyncStatusBadge status={q.sync_status} />
                      {serverMatch && (
                        <AssignmentBadge status={serverMatch.assignment_status} />
                      )}
                    </div>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(q.original_timestamp)}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {q.category} ({q.urgency})
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{q.description}</p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {q.people_affected} affected
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {q.location_name || `${q.latitude.toFixed(4)}, ${q.longitude.toFixed(4)}`}
                        </span>
                      </div>
                    </div>
                    {serverMatch && (
                      <button
                        onClick={() => setSelectedReport(serverMatch)}
                        className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        Track Status
                      </button>
                    )}
                  </div>

                  {serverMatch?.assigned_volunteer && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-xs text-emerald-800">
                      Handled by <strong>{serverMatch.assigned_volunteer}</strong> •{' '}
                      {serverMatch.coordinator_notes || `Status: ${serverMatch.assignment_status}`}
                    </div>
                  )}

                  {q.last_error && q.sync_status !== 'Sent' && (
                    <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 text-xs text-[#DC2626] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{q.last_error}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Coordinator Status Feed for Field Visibility */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-[#101B2D]">
            Active Sector Incidents & Coordinator Handling Status
          </h3>
          <p className="text-xs text-slate-500">
            Volunteers can verify whether submitted requests are Unassigned, Assigned, In Progress,
            or Resolved.
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {(syncedByVolunteer.length > 0 ? syncedByVolunteer : reports.slice(0, 6)).map((r) => (
            <div
              key={r.id}
              onClick={() => setSelectedReport(r)}
              className="p-4 hover:bg-slate-50 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-slate-700">{r.id}</span>
                  <PriorityBadge
                    classification={r.priority_classification}
                    score={r.priority_score}
                  />
                  <AssignmentBadge status={r.assignment_status} />
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1">
                  {r.category} — {r.location_name}
                </p>
                {r.assigned_volunteer && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    Assigned to: <strong>{r.assigned_volunteer}</strong>
                  </p>
                )}
              </div>
              <span className="text-xs text-slate-500">{formatDateTime(r.original_timestamp)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

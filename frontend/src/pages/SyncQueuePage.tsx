import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CopyCheck,
  RefreshCw,
  ShieldCheck,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { QueueSyncStatus } from '../types';
import { SyncStatusBadge, formatDateTime } from '../components/StatusBadges';

export const SyncQueuePage: React.FC = () => {
  const {
    queue,
    pendingCount,
    sentCount,
    failedCount,
    lastSyncTime,
    isSyncing,
    autoSyncEnabled,
    setAutoSyncEnabled,
    effectivelyOffline,
    syncNow,
    simulateDuplicateResend,
    syncEvents,
    setActivePage,
  } = useResqnet();

  const [filter, setFilter] = useState<'All' | QueueSyncStatus>('All');

  const filtered =
    filter === 'All' ? queue : queue.filter((item) => item.sync_status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#101B2D]">
            Offline Synchronization Queue (IndexedDB)
          </h2>
          <p className="text-sm text-slate-600">
            Track Pending, Sent, and Failed reports with idempotency keys & automatic retry.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 px-3 py-2 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={autoSyncEnabled}
              onChange={(e) => setAutoSyncEnabled(e.target.checked)}
              className="rounded text-[#2563EB]"
            />
            Auto-Retry on Reconnect
          </label>
          <button
            onClick={() => syncNow()}
            disabled={isSyncing || effectivelyOffline || pendingCount + failedCount === 0}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Synchronizing...' : 'Sync All Pending Now'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-[#F59E0B] shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 uppercase">Pending Reports</p>
            <Clock className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <p className="text-2xl font-extrabold text-[#101B2D] mt-1">{pendingCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Waiting for network connectivity</p>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-[#16A34A] shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 uppercase">Sent & Verified</p>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-extrabold text-[#101B2D] mt-1">{sentCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Persisted in backend SQLite</p>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-[#DC2626] shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 uppercase">Failed Attempts</p>
            <XCircle className="w-4 h-4 text-[#DC2626]" />
          </div>
          <p className="text-2xl font-extrabold text-[#101B2D] mt-1">{failedCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Retained safely for retry</p>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-[#2563EB] shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 uppercase">Last Sync Time</p>
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
          </div>
          <p className="text-sm font-bold text-[#101B2D] mt-2">
            {lastSyncTime ? formatDateTime(lastSyncTime) : 'No sync completed yet'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {effectivelyOffline ? 'Currently Offline' : 'Link Ready'}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['All', 'Pending', 'Sent', 'Failed'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === tab
                    ? 'bg-[#101B2D] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            onClick={() => setActivePage('submit-report')}
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            + Submit Another Field Report
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              No reports in &ldquo;{filter}&rdquo; queue state.
            </p>
            <p className="text-xs text-slate-500">
              Switch Network Simulator to OFFLINE and submit reports on the Submit Emergency Report
              page to watch the queue populate!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#2563EB]">
                      {item.id}
                    </span>
                    <SyncStatusBadge status={item.sync_status} />
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                      {item.urgency} • {item.people_affected} people
                    </span>
                    {item.duplicate_ignored && (
                      <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-[11px] font-semibold">
                        Deduplicated
                      </span>
                    )}
                    {item.is_out_of_order && (
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[11px] font-semibold">
                        Out-of-Order Preserved
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-bold text-slate-900">
                    {item.category} — {item.location_name || 'Manual GPS'}
                  </p>
                  <p className="text-xs text-slate-600">{item.description}</p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
                    <span>
                      Original: <strong>{formatDateTime(item.original_timestamp)}</strong>
                    </span>
                    {item.server_received_timestamp && (
                      <span>
                        Server Received:{' '}
                        <strong>{formatDateTime(item.server_received_timestamp)}</strong>
                      </span>
                    )}
                    <span>Attempts: {item.attempts}</span>
                    <span className="font-mono">
                      Idempotency: {item.idempotency_key.slice(0, 14)}...
                    </span>
                  </div>

                  {item.last_error && item.sync_status !== 'Sent' && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-[#DC2626] bg-red-50 border border-red-200 px-2.5 py-1 rounded-md mt-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.last_error}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.sync_status !== 'Sent' ? (
                    <button
                      onClick={() => syncNow([item.id])}
                      disabled={isSyncing || effectivelyOffline}
                      className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {effectivelyOffline ? (
                        <>
                          <WifiOff className="w-3.5 h-3.5" />
                          Offline
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          Retry Sync
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      onClick={() => simulateDuplicateResend(item.id)}
                      disabled={effectivelyOffline}
                      className="px-3 py-2 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                      title="Re-send the exact same idempotency_key to verify duplicate detection"
                    >
                      <CopyCheck className="w-3.5 h-3.5" />
                      Test Duplicate Resend
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Backend Synchronization & Deduplication Audit Log */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-[#101B2D]">
            Backend Sync, Deduplication & Out-of-Order Audit Log
          </h3>
          <p className="text-xs text-slate-500">
            Live server-side verification events recorded in SQLite.
          </p>
        </div>
        <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
          {syncEvents.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No synchronization audit events logged yet. Submit or re-send reports to inspect live
              idempotency and chronological ordering events.
            </div>
          ) : (
            syncEvents.map((ev) => (
              <div
                key={ev.id}
                className="px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      ev.event_type === 'DUPLICATE_IGNORED'
                        ? 'bg-purple-100 text-purple-800'
                        : ev.event_type === 'STALE_UPDATE_REJECTED'
                        ? 'bg-red-100 text-[#DC2626]'
                        : ev.event_type === 'SYNC_OUT_OF_ORDER'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-[#16A34A]'
                    }`}
                  >
                    {ev.event_type}
                  </span>
                  <span className="font-mono font-semibold text-slate-700">{ev.report_id}</span>
                  <span className="text-slate-600">{ev.detail}</span>
                </div>
                <span className="text-slate-400 shrink-0">{formatDateTime(ev.created_at)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

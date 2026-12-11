import React from 'react';
import {
  AssignmentStatus,
  PriorityClassification,
  QueueSyncStatus,
  UrgencyLevel,
} from '../types';

export function PriorityBadge({
  classification,
  score,
}: {
  classification: PriorityClassification;
  score?: number;
}) {
  const styles: Record<PriorityClassification, string> = {
    CRITICAL: 'bg-red-100 text-[#DC2626] border-red-300',
    HIGH: 'bg-amber-100 text-amber-800 border-amber-300',
    MEDIUM: 'bg-blue-100 text-[#2563EB] border-blue-300',
    LOW: 'bg-emerald-100 text-[#16A34A] border-emerald-300',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[classification]}`}
    >
      {classification === 'CRITICAL' && (
        <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-pulse" />
      )}
      {classification}
      {typeof score === 'number' && <span className="font-mono font-bold">({score})</span>}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel | string }) {
  const styles: Record<string, string> = {
    Critical: 'bg-[#DC2626] text-white',
    High: 'bg-[#F59E0B] text-white',
    Medium: 'bg-[#2563EB] text-white',
    Low: 'bg-slate-500 text-white',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide ${
        styles[urgency] || 'bg-slate-500 text-white'
      }`}
    >
      {urgency}
    </span>
  );
}

export function AssignmentBadge({ status }: { status: AssignmentStatus | string }) {
  const styles: Record<string, string> = {
    Unassigned: 'bg-red-50 text-[#DC2626] border-red-200',
    Assigned: 'bg-amber-50 text-amber-700 border-amber-200',
    'In Progress': 'bg-blue-50 text-[#2563EB] border-blue-200',
    Resolved: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
        styles[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {status}
    </span>
  );
}

export function SyncStatusBadge({ status }: { status: QueueSyncStatus }) {
  const styles: Record<QueueSyncStatus, string> = {
    Pending: 'bg-amber-100 text-amber-800 border-amber-300',
    Sent: 'bg-emerald-100 text-[#16A34A] border-emerald-300',
    Failed: 'bg-red-100 text-[#DC2626] border-red-300',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function PredictionBadge({ label = 'PREDICTED FORECAST' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-indigo-100 text-indigo-700 border border-indigo-300">
      <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
      {label}
    </span>
  );
}

export function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.round(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

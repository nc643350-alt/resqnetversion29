import {
  AnalyticsData,
  DashboardSummary,
  LocalQueuedReport,
  NetworkConfig,
  NetworkLogEntry,
  PredictionsResponse,
  Report,
  SyncEventLog,
  Volunteer,
} from '../types';
import { runWithNetworkSimulation } from './networkSimulator';

const RAW_API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  ''
).trim();
const API_BASE = RAW_API_BASE.replace(/\/+$/, '');

export function getApiBaseUrl(): string {
  return API_BASE || '(same-origin / proxy)';
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data?.detail) detail = data.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export interface SyncBatchResponse {
  synced_at: string;
  total_received: number;
  created_count: number;
  duplicate_count: number;
  results: Array<{
    id: string;
    idempotency_key: string;
    status: 'created' | 'duplicate_ignored';
    duplicate_ignored: boolean;
    is_out_of_order: boolean;
    report: Report;
    message: string;
  }>;
}

export function createApiClient(
  getConfig: () => NetworkConfig,
  onLog: (entry: NetworkLogEntry) => void
) {
  const sim = <T>(method: string, endpoint: string, fn: () => Promise<T>) =>
    runWithNetworkSimulation(getConfig(), method, endpoint, fn, onLog);

  return {
    getHealth: () =>
      sim('GET', '/api/health', () =>
        fetchJson<{ status: string; server_time: string; total_reports: number }>('/api/health')
      ),

    getReports: (params?: Record<string, string>) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : '';
      return sim('GET', `/api/reports${qs}`, () => fetchJson<Report[]>(`/api/reports${qs}`));
    },

    getSummary: () =>
      sim('GET', '/api/dashboard/summary', () =>
        fetchJson<DashboardSummary>('/api/dashboard/summary')
      ),

    getVolunteers: () =>
      sim('GET', '/api/volunteers', () => fetchJson<Volunteer[]>('/api/volunteers')),

    getAnalytics: () =>
      sim('GET', '/api/analytics', () => fetchJson<AnalyticsData>('/api/analytics')),

    getPredictions: () =>
      sim('GET', '/api/predictions', () => fetchJson<PredictionsResponse>('/api/predictions')),

    getSyncEvents: () =>
      sim('GET', '/api/sync-events', () => fetchJson<SyncEventLog[]>('/api/sync-events')),

    syncReports: (reports: LocalQueuedReport[]) =>
      sim('POST', '/api/reports/sync', () =>
        fetchJson<SyncBatchResponse>('/api/reports/sync', {
          method: 'POST',
          body: JSON.stringify({
            reports: reports.map((r) => ({
              id: r.id,
              idempotency_key: r.idempotency_key,
              reporter_name: r.reporter_name,
              reporter_role: r.reporter_role,
              category: r.category,
              description: r.description,
              people_affected: r.people_affected,
              urgency: r.urgency,
              latitude: r.latitude,
              longitude: r.longitude,
              location_name: r.location_name,
              image_data: r.image_data || null,
              original_timestamp: r.original_timestamp,
            })),
          }),
        })
      ),

    updateReport: (
      reportId: string,
      payload: {
        assignment_status?: string;
        assigned_volunteer?: string | null;
        assigned_volunteer_id?: string | null;
        coordinator_notes?: string;
        urgency?: string;
        client_updated_at?: string;
      }
    ) =>
      sim('PATCH', `/api/reports/${reportId}`, () =>
        fetchJson<Report>(`/api/reports/${reportId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      ),

    resetDemoData: () =>
      sim('POST', '/api/demo/reset', () =>
        fetchJson<{ status: string; reports_seeded: number }>('/api/demo/reset', {
          method: 'POST',
        })
      ),
  };
}

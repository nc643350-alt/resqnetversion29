import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AnalyticsData,
  DashboardSummary,
  EmergencyCategory,
  LocalQueuedReport,
  NetworkConfig,
  NetworkLogEntry,
  NetworkMode,
  PageId,
  PredictionsResponse,
  Report,
  SyncEventLog,
  UrgencyLevel,
  UserRole,
  UserSession,
  Volunteer,
} from '../types';
import {
  cacheServerReports,
  clearQueuedReports,
  getAllQueuedReports,
  getCachedServerReports,
  getMeta,
  saveQueuedReport,
  setMeta,
} from '../lib/idb';
import { createApiClient } from '../lib/api';
import {
  isEffectivelyOffline,
  NETWORK_PRESETS,
  SimulatedNetworkError,
} from '../lib/networkSimulator';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  detail?: string;
}

export interface NewReportInput {
  reporter_name: string;
  category: EmergencyCategory;
  description: string;
  people_affected: number;
  urgency: UrgencyLevel;
  latitude: number;
  longitude: number;
  location_name: string;
  image_data?: string | null;
  original_timestamp?: string;
}

interface ResqnetContextValue {
  session: UserSession | null;
  loginAs: (role: UserRole, customName?: string) => void;
  logout: () => void;
  activePage: PageId;
  setActivePage: (page: PageId) => void;

  networkConfig: NetworkConfig;
  setNetworkMode: (mode: NetworkMode) => void;
  updateNetworkConfig: (partial: Partial<NetworkConfig>) => void;
  effectivelyOffline: boolean;
  networkLogs: NetworkLogEntry[];
  clearNetworkLogs: () => void;

  queue: LocalQueuedReport[];
  pendingCount: number;
  failedCount: number;
  sentCount: number;
  lastSyncTime: string | null;
  isSyncing: boolean;
  autoSyncEnabled: boolean;
  setAutoSyncEnabled: (enabled: boolean) => void;
  autoSyncIntervalSec: number;
  setAutoSyncIntervalSec: (sec: number) => void;

  reports: Report[];
  summary: DashboardSummary | null;
  volunteers: Volunteer[];
  analytics: AnalyticsData | null;
  predictions: PredictionsResponse | null;
  syncEvents: SyncEventLog[];
  isLoadingData: boolean;
  usingOfflineCache: boolean;
  selectedReport: Report | null;
  setSelectedReport: (report: Report | null) => void;

  refreshAll: () => Promise<void>;
  submitReport: (input: NewReportInput) => Promise<LocalQueuedReport>;
  syncNow: (targetIds?: string[]) => Promise<{ created: number; duplicates: number; failed: number }>;
  simulateDuplicateResend: (id: string) => Promise<void>;
  updateReportAssignment: (
    reportId: string,
    payload: {
      assignment_status?: string;
      assigned_volunteer?: string | null;
      assigned_volunteer_id?: string | null;
      coordinator_notes?: string;
      urgency?: string;
      client_updated_at?: string;
    }
  ) => Promise<Report | null>;
  resetDemoDatabase: () => Promise<void>;
  clearLocalQueue: () => Promise<void>;

  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const ResqnetContext = createContext<ResqnetContextValue | null>(null);

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const DEFAULT_ROLE_PROFILES: Record<UserRole, UserSession> = {
  Administrator: {
    name: 'Director A. Rao',
    role: 'Administrator',
    badgeId: 'ADM-001',
    sector: 'Central EOC Command',
  },
  Coordinator: {
    name: 'Coordinator M. Priya',
    role: 'Coordinator',
    badgeId: 'CRD-014',
    sector: 'Coastal Flood Operations',
  },
  'Field Volunteer': {
    name: 'Volunteer J. Thomas',
    role: 'Field Volunteer',
    badgeId: 'VOL-108',
    sector: 'Velachery Lowlands',
  },
};

export const ResqnetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem('resqnet_session');
      if (saved) return JSON.parse(saved) as UserSession;
    } catch {
      // ignore
    }
    return DEFAULT_ROLE_PROFILES.Coordinator;
  });

  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [networkConfig, setNetworkConfig] = useState<NetworkConfig>(() => {
    try {
      const saved = localStorage.getItem('resqnet_network_config');
      if (saved) return JSON.parse(saved) as NetworkConfig;
    } catch {
      // ignore
    }
    return NETWORK_PRESETS.online;
  });
  const [networkLogs, setNetworkLogs] = useState<NetworkLogEntry[]>([]);
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [queue, setQueue] = useState<LocalQueuedReport[]>([]);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [autoSyncIntervalSec, setAutoSyncIntervalSec] = useState(10);

  const [reports, setReports] = useState<Report[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [predictions, setPredictions] = useState<PredictionsResponse | null>(null);
  const [syncEvents, setSyncEvents] = useState<SyncEventLog[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const configRef = useRef(networkConfig);
  configRef.current = networkConfig;
  const syncingRef = useRef(false);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addNetworkLog = useCallback((entry: NetworkLogEntry) => {
    setNetworkLogs((prev) => [entry, ...prev].slice(0, 60));
  }, []);

  const api = useMemo(
    () => createApiClient(() => configRef.current, addNetworkLog),
    [addNetworkLog]
  );

  const effectivelyOffline =
    networkConfig.mode === 'offline' || !browserOnline;

  const loadLocalState = useCallback(async () => {
    const [q, cached, lastSync, cachedSum, cachedVols, cachedAna, cachedPred] = await Promise.all([
      getAllQueuedReports(),
      getCachedServerReports(),
      getMeta<string>('last_sync_time'),
      getMeta<DashboardSummary>('cached_summary'),
      getMeta<Volunteer[]>('cached_volunteers'),
      getMeta<AnalyticsData>('cached_analytics'),
      getMeta<PredictionsResponse>('cached_predictions'),
    ]);
    setQueue(q);
    if (cached.length > 0) setReports((prev) => (prev.length === 0 ? cached : prev));
    if (cachedSum) setSummary((prev) => prev || cachedSum);
    if (cachedVols) setVolunteers((prev) => (prev.length === 0 ? cachedVols : prev));
    if (cachedAna) setAnalytics((prev) => prev || cachedAna);
    if (cachedPred) setPredictions((prev) => prev || cachedPred);
    if (lastSync) setLastSyncTime(lastSync);
  }, []);

  const refreshAll = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const [repRes, sumRes, volRes, anaRes, predRes, evRes] = await Promise.all([
        api.getReports(),
        api.getSummary(),
        api.getVolunteers(),
        api.getAnalytics(),
        api.getPredictions(),
        api.getSyncEvents(),
      ]);
      setReports(repRes);
      setSummary(sumRes);
      setVolunteers(volRes);
      setAnalytics(anaRes);
      setPredictions(predRes);
      setSyncEvents(evRes);
      setUsingOfflineCache(false);
      await Promise.all([
        cacheServerReports(repRes),
        setMeta('cached_summary', sumRes),
        setMeta('cached_volunteers', volRes),
        setMeta('cached_analytics', anaRes),
        setMeta('cached_predictions', predRes),
      ]);
    } catch {
      const cached = await getCachedServerReports();
      if (cached.length > 0) {
        setReports(cached);
      }
      setUsingOfflineCache(true);
    } finally {
      setIsLoadingData(false);
    }
  }, [api]);

  const syncNow = useCallback(
    async (targetIds?: string[]) => {
      if (syncingRef.current) {
        return { created: 0, duplicates: 0, failed: 0 };
      }
      const currentQueue = await getAllQueuedReports();
      const targets = currentQueue.filter((item) =>
        targetIds ? targetIds.includes(item.id) : item.sync_status !== 'Sent'
      );

      if (targets.length === 0) {
        return { created: 0, duplicates: 0, failed: 0 };
      }

      if (isEffectivelyOffline(configRef.current)) {
        return { created: 0, duplicates: 0, failed: targets.length };
      }

      syncingRef.current = true;
      setIsSyncing(true);
      let created = 0;
      let duplicates = 0;
      let failed = 0;

      try {
        // Attempt batch sync
        const response = await api.syncReports(targets);
        const nowIso = response.synced_at || new Date().toISOString();

        for (const res of response.results) {
          const orig = targets.find(
            (t) => t.idempotency_key === res.idempotency_key || t.id === res.id
          );
          if (orig) {
            const updated: LocalQueuedReport = {
              ...orig,
              sync_status: 'Sent',
              attempts: orig.attempts + 1,
              last_attempt_at: nowIso,
              last_error: undefined,
              server_received_timestamp: res.report.server_received_timestamp,
              duplicate_ignored: res.duplicate_ignored,
              is_out_of_order: res.is_out_of_order,
            };
            await saveQueuedReport(updated);
            if (res.duplicate_ignored) {
              duplicates += 1;
              addNetworkLog({
                id: `DEDUP-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                timestamp: nowIso,
                method: 'POST',
                endpoint: '/api/reports/sync',
                mode: configRef.current.mode,
                latencyMs: 0,
                outcome: 'DEDUPLICATED',
                detail: `Idempotency key ${res.idempotency_key} prevented duplicate record for ${res.id}.`,
              });
            } else {
              created += 1;
            }
          }
        }

        await setMeta('last_sync_time', nowIso);
        setLastSyncTime(nowIso);
        setQueue(await getAllQueuedReports());

        if (created > 0 || duplicates > 0) {
          pushToast({
            type: 'success',
            title: `Synchronized ${created} report(s)`,
            detail:
              duplicates > 0
                ? `${duplicates} duplicate submission(s) safely ignored via idempotency keys.`
                : 'All synced reports are now live on the Coordinator Dashboard.',
          });
          await refreshAll();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Synchronization failed';
        const nowIso = new Date().toISOString();
        for (const item of targets) {
          const updated: LocalQueuedReport = {
            ...item,
            sync_status: isEffectivelyOffline(configRef.current) ? 'Pending' : 'Failed',
            attempts: item.attempts + 1,
            last_attempt_at: nowIso,
            last_error: msg,
          };
          await saveQueuedReport(updated);
          failed += 1;
        }
        setQueue(await getAllQueuedReports());
        if (!(err instanceof SimulatedNetworkError && err.outcome === 'DROPPED_OFFLINE')) {
          pushToast({
            type: 'error',
            title: 'Sync interrupted',
            detail: `${msg}. Reports remain safely stored in IndexedDB for retry.`,
          });
        }
      } finally {
        syncingRef.current = false;
        setIsSyncing(false);
      }

      return { created, duplicates, failed };
    },
    [addNetworkLog, api, pushToast, refreshAll]
  );

  // Initial load & Service Worker registration
  useEffect(() => {
    loadLocalState().then(() => {
      refreshAll();
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'TRIGGER_RESQNET_SYNC') {
          syncNow();
        }
      });
    }

    const onOnline = () => {
      setBrowserOnline(true);
      pushToast({
        type: 'info',
        title: 'Browser connectivity restored',
        detail: 'Triggering automatic background synchronization...',
      });
      syncNow();
    };
    const onOffline = () => {
      setBrowserOnline(false);
      pushToast({
        type: 'warning',
        title: 'Offline mode active',
        detail: 'Reports will be safely stored in IndexedDB until connectivity returns.',
      });
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-sync when simulator transitions back to online/weak/unstable or on interval
  const prevModeRef = useRef<NetworkMode>(networkConfig.mode);
  useEffect(() => {
    const prevMode = prevModeRef.current;
    prevModeRef.current = networkConfig.mode;

    if (prevMode === 'offline' && networkConfig.mode !== 'offline') {
      pushToast({
        type: 'info',
        title: `Network switched to ${networkConfig.mode.toUpperCase()}`,
        detail: 'Checking IndexedDB queue for pending offline reports...',
      });
      setTimeout(() => {
        syncNow();
        refreshAll();
      }, 250);
    }
  }, [networkConfig.mode, pushToast, refreshAll, syncNow]);

  useEffect(() => {
    if (!autoSyncEnabled) return;
    const timer = setInterval(() => {
      if (!isEffectivelyOffline(configRef.current)) {
        const hasUnsent = queue.some((q) => q.sync_status !== 'Sent');
        if (hasUnsent) {
          syncNow();
        }
      }
    }, autoSyncIntervalSec * 1000);
    return () => clearInterval(timer);
  }, [autoSyncEnabled, autoSyncIntervalSec, queue, syncNow]);

  const setNetworkMode = useCallback((mode: NetworkMode) => {
    const next = { ...NETWORK_PRESETS[mode] };
    setNetworkConfig(next);
    try {
      localStorage.setItem('resqnet_network_config', JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const updateNetworkConfig = useCallback((partial: Partial<NetworkConfig>) => {
    setNetworkConfig((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem('resqnet_network_config', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const submitReport = useCallback(
    async (input: NewReportInput): Promise<LocalQueuedReport> => {
      const id = `RQN-${new Date().getFullYear()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`;
      const idempotency_key = generateIdempotencyKey();
      const origTs = input.original_timestamp || new Date().toISOString();

      const item: LocalQueuedReport = {
        id,
        idempotency_key,
        reporter_name: input.reporter_name.trim(),
        reporter_role: session?.role || 'Field Volunteer',
        category: input.category,
        description: input.description.trim(),
        people_affected: Number(input.people_affected),
        urgency: input.urgency,
        latitude: Number(input.latitude),
        longitude: Number(input.longitude),
        location_name: input.location_name.trim(),
        image_data: input.image_data || null,
        original_timestamp: origTs,
        sync_status: 'Pending',
        attempts: 0,
      };

      // Step 1: Always persist locally in IndexedDB first! Never lose a report.
      await saveQueuedReport(item);
      setQueue(await getAllQueuedReports());

      // Step 2: If offline, stay Pending cleanly
      if (isEffectivelyOffline(configRef.current)) {
        pushToast({
          type: 'warning',
          title: 'Saved offline in IndexedDB',
          detail: `Report ${id} queued as PENDING. It will auto-sync when connectivity returns.`,
        });
        return item;
      }

      // Step 3: Attempt immediate sync
      await syncNow([id]);
      const updatedQueue = await getAllQueuedReports();
      return updatedQueue.find((q) => q.id === id) || item;
    },
    [pushToast, session?.role, syncNow]
  );

  const simulateDuplicateResend = useCallback(
    async (id: string) => {
      const target = queue.find((q) => q.id === id);
      if (!target) return;
      if (isEffectivelyOffline(configRef.current)) {
        pushToast({
          type: 'warning',
          title: 'Switch network online to test duplicate detection',
          detail: 'Duplicate detection runs on the backend via idempotency keys.',
        });
        return;
      }
      try {
        const res = await api.syncReports([target]);
        const itemRes = res.results[0];
        if (itemRes?.duplicate_ignored) {
          pushToast({
            type: 'info',
            title: 'Duplicate safely prevented!',
            detail: `Backend detected existing idempotency key (${target.idempotency_key.slice(
              0,
              12
            )}...) and preserved the original record.`,
          });
          await refreshAll();
        }
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Duplicate test request failed',
          detail: err instanceof Error ? err.message : 'Network error',
        });
      }
    },
    [api, pushToast, queue, refreshAll]
  );

  const updateReportAssignment = useCallback(
    async (
      reportId: string,
      payload: {
        assignment_status?: string;
        assigned_volunteer?: string | null;
        assigned_volunteer_id?: string | null;
        coordinator_notes?: string;
        urgency?: string;
        client_updated_at?: string;
      }
    ) => {
      try {
        const updated = await api.updateReport(reportId, payload);
        pushToast({
          type: 'success',
          title: `Report ${reportId} updated`,
          detail: `Status: ${updated.assignment_status}${
            updated.assigned_volunteer ? ` • ${updated.assigned_volunteer}` : ''
          }`,
        });
        await refreshAll();
        if (selectedReport?.id === reportId) {
          setSelectedReport(updated);
        }
        return updated;
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Update failed',
          detail: err instanceof Error ? err.message : 'Could not update report',
        });
        return null;
      }
    },
    [api, pushToast, refreshAll, selectedReport?.id]
  );

  const resetDemoDatabase = useCallback(async () => {
    try {
      const res = await api.resetDemoData();
      await clearQueuedReports();
      setQueue([]);
      pushToast({
        type: 'success',
        title: 'Demo database reset',
        detail: `Re-seeded ${res.reports_seeded} realistic disaster reports and cleared local queue.`,
      });
      await refreshAll();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Could not reset demo database',
        detail: err instanceof Error ? err.message : 'Network offline',
      });
    }
  }, [api, pushToast, refreshAll]);

  const clearLocalQueue = useCallback(async () => {
    await clearQueuedReports();
    setQueue([]);
    pushToast({
      type: 'info',
      title: 'Local IndexedDB queue cleared',
    });
  }, [pushToast]);

  const loginAs = useCallback(
    (role: UserRole, customName?: string) => {
      const base = DEFAULT_ROLE_PROFILES[role];
      const nextSession: UserSession = {
        ...base,
        name: customName?.trim() ? customName.trim() : base.name,
      };
      setSession(nextSession);
      localStorage.setItem('resqnet_session', JSON.stringify(nextSession));
      if (role === 'Field Volunteer') {
        setActivePage('volunteer-portal');
      } else {
        setActivePage('dashboard');
      }
      pushToast({
        type: 'success',
        title: `Signed in as ${nextSession.role}`,
        detail: nextSession.name,
      });
    },
    [pushToast]
  );

  const logout = useCallback(() => {
    setSession(null);
    localStorage.removeItem('resqnet_session');
    setActivePage('login');
  }, []);

  const pendingCount = useMemo(
    () => queue.filter((q) => q.sync_status === 'Pending').length,
    [queue]
  );
  const failedCount = useMemo(
    () => queue.filter((q) => q.sync_status === 'Failed').length,
    [queue]
  );
  const sentCount = useMemo(
    () => queue.filter((q) => q.sync_status === 'Sent').length,
    [queue]
  );

  return (
    <ResqnetContext.Provider
      value={{
        session,
        loginAs,
        logout,
        activePage,
        setActivePage,
        networkConfig,
        setNetworkMode,
        updateNetworkConfig,
        effectivelyOffline,
        networkLogs,
        clearNetworkLogs: () => setNetworkLogs([]),
        queue,
        pendingCount,
        failedCount,
        sentCount,
        lastSyncTime,
        isSyncing,
        autoSyncEnabled,
        setAutoSyncEnabled,
        autoSyncIntervalSec,
        setAutoSyncIntervalSec,
        reports,
        summary,
        volunteers,
        analytics,
        predictions,
        syncEvents,
        isLoadingData,
        usingOfflineCache,
        selectedReport,
        setSelectedReport,
        refreshAll,
        submitReport,
        syncNow,
        simulateDuplicateResend,
        updateReportAssignment,
        resetDemoDatabase,
        clearLocalQueue,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </ResqnetContext.Provider>
  );
};

export function useResqnet() {
  const ctx = useContext(ResqnetContext);
  if (!ctx) throw new Error('useResqnet must be used inside ResqnetProvider');
  return ctx;
}

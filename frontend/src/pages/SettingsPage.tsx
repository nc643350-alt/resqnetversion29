import React, { useState } from 'react';
import {
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { getApiBaseUrl } from '../lib/api';

export const SettingsPage: React.FC = () => {
  const {
    autoSyncEnabled,
    setAutoSyncEnabled,
    autoSyncIntervalSec,
    setAutoSyncIntervalSec,
    queue,
    reports,
    resetDemoDatabase,
    clearLocalQueue,
    effectivelyOffline,
  } = useResqnet();

  const [resetting, setResetting] = useState(false);

  const handleResetDemo = async () => {
    setResetting(true);
    await resetDemoDatabase();
    setResetting(false);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(reports, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resqnet-reports-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#101B2D]">
          System Settings & Offline Diagnostics
        </h2>
        <p className="text-sm text-slate-600">
          Configure synchronization intervals, inspect priority scoring rules, and manage demo
          data.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Sync Configuration */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-[#101B2D] flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#2563EB]" />
            Background Synchronization Policy
          </h3>

          <label className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-slate-900">Automatic Background Retry</p>
              <p className="text-[11px] text-slate-500">
                Automatically flush IndexedDB queue when connectivity returns
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoSyncEnabled}
              onChange={(e) => setAutoSyncEnabled(e.target.checked)}
              className="h-4 w-4"
            />
          </label>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span>Auto-Retry Polling Interval</span>
              <span className="font-mono">{autoSyncIntervalSec}s</span>
            </div>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={autoSyncIntervalSec}
              onChange={(e) => setAutoSyncIntervalSec(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
            <div className="flex justify-between">
              <span>Service Worker Status:</span>
              <span className="font-semibold text-[#16A34A]">
                {swSupported ? 'Registered & Caching Shell' : 'Not Supported'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>IndexedDB Local Queue Items:</span>
              <span className="font-semibold text-slate-900">{queue.length}</span>
            </div>
            <div className="flex justify-between">
              <span>Cached Confirmed Reports:</span>
              <span className="font-semibold text-slate-900">{reports.length}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Backend API Target:</span>
              <span className="font-mono font-semibold text-slate-800 truncate">
                {getApiBaseUrl()}
              </span>
            </div>
          </div>
        </div>

        {/* Intelligent Priority Scoring Reference */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#101B2D] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#2563EB]" />
            Intelligent Priority Scoring Engine
          </h3>
          <p className="text-xs text-slate-600">
            Every incoming report is dynamically scored between <strong>0–100</strong> on the
            backend:
          </p>
          <ul className="text-xs text-slate-700 space-y-1.5 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <li>
              <strong>• Urgency (68%):</strong> Critical = 100, High = 75, Medium = 50, Low = 25
            </li>
            <li>
              <strong>• People Affected (20%):</strong> Log-normalized 0–100 scale
            </li>
            <li>
              <strong>• Unresolved Age (12%):</strong> Increases gradually up to 24h for open
              cases
            </li>
          </ul>
          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2 rounded bg-red-50 text-[#DC2626] font-bold">
              80–100: CRITICAL
            </div>
            <div className="p-2 rounded bg-amber-50 text-amber-800 font-bold">
              60–79: HIGH
            </div>
            <div className="p-2 rounded bg-blue-50 text-[#2563EB] font-bold">
              35–59: MEDIUM
            </div>
            <div className="p-2 rounded bg-emerald-50 text-[#16A34A] font-bold">
              0–34: LOW
            </div>
          </div>
        </div>
      </div>

      {/* Data & Demo Controls */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-[#101B2D] flex items-center gap-2">
          <Database className="w-4 h-4 text-[#2563EB]" />
          Demo Data & Storage Management
        </h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleExportJson}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Export Confirmed Reports (JSON)
          </button>

          <button
            onClick={clearLocalQueue}
            className="px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900 inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            Clear Local IndexedDB Queue
          </button>

          <button
            onClick={handleResetDemo}
            disabled={resetting || effectivelyOffline}
            className="px-4 py-2 rounded-lg bg-[#101B2D] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RotateCcw className={`w-4 h-4 ${resetting ? 'animate-spin' : ''}`} />
            {resetting ? 'Resetting...' : 'Reset & Reseed 24 Demo Reports'}
          </button>
        </div>
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
          All demonstration records use fictional volunteer names and synthetic telemetry — no real
          personal information is stored.
        </p>
      </div>
    </div>
  );
};

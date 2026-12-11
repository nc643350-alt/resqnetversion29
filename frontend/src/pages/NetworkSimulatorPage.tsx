import React from 'react';
import {
  Activity,
  CheckCircle2,
  Radio,
  SignalHigh,
  SignalLow,
  Trash2,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { NetworkMode } from '../types';
import { formatDateTime } from '../components/StatusBadges';

export const NetworkSimulatorPage: React.FC = () => {
  const {
    networkConfig,
    setNetworkMode,
    updateNetworkConfig,
    networkLogs,
    clearNetworkLogs,
    pendingCount,
    failedCount,
    sentCount,
    setActivePage,
  } = useResqnet();

  const modes: Array<{
    mode: NetworkMode;
    title: string;
    desc: string;
    badge: string;
    icon: React.ReactNode;
    activeStyle: string;
  }> = [
    {
      mode: 'online',
      title: 'Online (Nominal Link)',
      desc: 'Low latency (25–90ms), 0% packet loss. Immediate synchronization.',
      badge: '0% Loss',
      icon: <Wifi className="w-5 h-5 text-[#16A34A]" />,
      activeStyle: 'border-[#16A34A] bg-emerald-50/70 ring-2 ring-emerald-200',
    },
    {
      mode: 'offline',
      title: 'Offline (Complete Blackout)',
      desc: '100% requests blocked. Field reports save locally to IndexedDB as Pending.',
      badge: 'Offline',
      icon: <WifiOff className="w-5 h-5 text-[#DC2626]" />,
      activeStyle: 'border-[#DC2626] bg-red-50/70 ring-2 ring-red-200',
    },
    {
      mode: 'weak',
      title: 'Weak Network (2G / Edge)',
      desc: 'High latency (1.1–2.6s), 25% packet loss, 15% request failures.',
      badge: 'High Latency',
      icon: <SignalLow className="w-5 h-5 text-[#F59E0B]" />,
      activeStyle: 'border-[#F59E0B] bg-amber-50/70 ring-2 ring-amber-200',
    },
    {
      mode: 'unstable',
      title: 'Unstable Network (Intermittent)',
      desc: 'Erratic jitter (0.35–2.2s), 35% packet loss, 45% transient failure rate.',
      badge: 'Flaky Link',
      icon: <SignalHigh className="w-5 h-5 text-purple-600" />,
      activeStyle: 'border-purple-600 bg-purple-50/70 ring-2 ring-purple-200',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#101B2D]">
            Network Connectivity Simulator (Judge Control Panel)
          </h2>
          <p className="text-sm text-slate-600">
            Simulate disaster-zone connectivity degradation and observe offline storage &
            automatic recovery.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-800">
            Pending: {pendingCount}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-red-100 text-[#DC2626]">
            Failed: {failedCount}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-[#16A34A]">
            Sent: {sentCount}
          </span>
        </div>
      </div>

      {/* Mode Selection Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {modes.map((m) => {
          const isActive = networkConfig.mode === m.mode;
          return (
            <button
              key={m.mode}
              onClick={() => setNetworkMode(m.mode)}
              className={`text-left rounded-xl p-4 border-2 transition-all bg-white shadow-sm ${
                isActive ? m.activeStyle : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="p-2 rounded-lg bg-slate-100">{m.icon}</div>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                  {m.badge}
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900">{m.title}</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{m.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Fine-Grained Simulation Sliders & Hackathon Walkthrough */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#101B2D]">
              Fine-Tune Network Degradation Parameters
            </h3>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span>Max Simulated Latency</span>
                <span className="font-mono">{networkConfig.maxLatencyMs} ms</span>
              </div>
              <input
                type="range"
                min={0}
                max={5000}
                step={100}
                disabled={networkConfig.mode === 'offline'}
                value={networkConfig.maxLatencyMs}
                onChange={(e) =>
                  updateNetworkConfig({
                    maxLatencyMs: Number(e.target.value),
                    minLatencyMs: Math.min(networkConfig.minLatencyMs, Number(e.target.value)),
                  })
                }
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span>Random Packet Loss (%)</span>
                <span className="font-mono">{networkConfig.packetLossPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={networkConfig.mode === 'offline'}
                value={networkConfig.packetLossPct}
                onChange={(e) =>
                  updateNetworkConfig({ packetLossPct: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span>Transient Request Failure Rate (%)</span>
                <span className="font-mono">{networkConfig.failureRatePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={networkConfig.mode === 'offline'}
                value={networkConfig.failureRatePct}
                onChange={(e) =>
                  updateNetworkConfig({ failureRatePct: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>
          </div>

          {/* Hackathon Guided Demo */}
          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              Hackathon Live Demo Script (Steps 1–12)
            </h4>
            <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside">
              <li>
                Click <strong>Offline (Complete Blackout)</strong> above.
              </li>
              <li>
                Go to{' '}
                <button
                  onClick={() => setActivePage('submit-report')}
                  className="text-[#2563EB] font-semibold underline"
                >
                  Submit Emergency Report
                </button>{' '}
                and submit the 3 quick-fill reports (Medical 15, Water 50, Rescue 8).
              </li>
              <li>
                Open{' '}
                <button
                  onClick={() => setActivePage('sync-queue')}
                  className="text-[#2563EB] font-semibold underline"
                >
                  Offline Sync Queue
                </button>{' '}
                to verify all 3 show <strong>PENDING</strong> in IndexedDB.
              </li>
              <li>
                Switch Simulator back to <strong>Online</strong> — watch automatic sync turn them{' '}
                <strong>SENT</strong> & update Dashboard priority scores!
              </li>
              <li>
                Click <strong>Test Duplicate Resend</strong> on a Sent item to demonstrate
                idempotency protection.
              </li>
            </ol>
          </div>
        </div>

        {/* Live Simulated Network Event Stream */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-[#101B2D]">
                Simulated Network Telemetry Log
              </h3>
            </div>
            <button
              onClick={clearNetworkLogs}
              className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Log
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1 max-h-[420px] overflow-y-auto">
            {networkLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Change network modes or trigger API/sync actions to observe simulated delays,
                packet drops, deduplication, and recoveries here.
              </div>
            ) : (
              networkLogs.map((log) => {
                const badgeColor =
                  log.outcome === 'DELIVERED'
                    ? 'bg-emerald-100 text-[#16A34A]'
                    : log.outcome === 'DEDUPLICATED'
                    ? 'bg-purple-100 text-purple-800'
                    : log.outcome === 'DROPPED_OFFLINE'
                    ? 'bg-red-100 text-[#DC2626]'
                    : 'bg-amber-100 text-amber-800';
                return (
                  <div
                    key={log.id}
                    className="px-4 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${badgeColor}`}>
                          {log.outcome}
                        </span>
                        <span className="font-mono font-semibold text-slate-800">
                          {log.method} {log.endpoint}
                        </span>
                        <span className="text-[10px] uppercase text-slate-400">
                          [{log.mode}]
                        </span>
                      </div>
                      <p className="text-slate-600 truncate">{log.detail}</p>
                    </div>
                    <div className="text-[11px] text-slate-400 shrink-0 font-mono">
                      {log.latencyMs}ms • {formatDateTime(log.timestamp)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Resilience Assurance Banner */}
      <div className="bg-[#101B2D] text-white rounded-xl p-4 flex items-center gap-3 text-xs">
        <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
        <span>
          <strong>Zero Data Loss Guarantee:</strong> Even at 100% packet loss or offline blackout,
          field reports are written synchronously to IndexedDB before any network call is attempted.
        </span>
      </div>
    </div>
  );
};

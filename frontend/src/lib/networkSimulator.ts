import { NetworkConfig, NetworkLogEntry, NetworkMode } from '../types';

export const NETWORK_PRESETS: Record<NetworkMode, NetworkConfig> = {
  online: {
    mode: 'online',
    minLatencyMs: 25,
    maxLatencyMs: 90,
    packetLossPct: 0,
    failureRatePct: 0,
  },
  offline: {
    mode: 'offline',
    minLatencyMs: 0,
    maxLatencyMs: 0,
    packetLossPct: 100,
    failureRatePct: 100,
  },
  weak: {
    mode: 'weak',
    minLatencyMs: 1100,
    maxLatencyMs: 2600,
    packetLossPct: 25,
    failureRatePct: 15,
  },
  unstable: {
    mode: 'unstable',
    minLatencyMs: 350,
    maxLatencyMs: 2200,
    packetLossPct: 35,
    failureRatePct: 45,
  },
};

export class SimulatedNetworkError extends Error {
  outcome: NetworkLogEntry['outcome'];
  constructor(message: string, outcome: NetworkLogEntry['outcome']) {
    super(message);
    this.name = 'SimulatedNetworkError';
    this.outcome = outcome;
  }
}

export function isEffectivelyOffline(config: NetworkConfig): boolean {
  return config.mode === 'offline' || (typeof navigator !== 'undefined' && !navigator.onLine);
}

export async function runWithNetworkSimulation<T>(
  config: NetworkConfig,
  method: string,
  endpoint: string,
  exec: () => Promise<T>,
  onLog: (entry: NetworkLogEntry) => void
): Promise<T> {
  const start = performance.now();
  const makeId = () => `NET-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (isEffectivelyOffline(config)) {
    const reason =
      config.mode === 'offline'
        ? 'Network Simulator is set to OFFLINE.'
        : 'Browser reports no internet connectivity (navigator.onLine = false).';
    onLog({
      id: makeId(),
      timestamp: new Date().toISOString(),
      method,
      endpoint,
      mode: config.mode,
      latencyMs: 0,
      outcome: 'DROPPED_OFFLINE',
      detail: reason,
    });
    throw new SimulatedNetworkError(reason, 'DROPPED_OFFLINE');
  }

  // Simulated latency
  const minL = Math.max(0, config.minLatencyMs);
  const maxL = Math.max(minL, config.maxLatencyMs);
  const delay = Math.round(minL + Math.random() * (maxL - minL));
  if (delay > 0) {
    await new Promise((r) => setTimeout(r, delay));
  }

  // Simulated packet loss
  if (Math.random() * 100 < config.packetLossPct) {
    const elapsed = Math.round(performance.now() - start);
    const msg = `Simulated packet loss (${config.packetLossPct}% threshold) in ${config.mode.toUpperCase()} mode.`;
    onLog({
      id: makeId(),
      timestamp: new Date().toISOString(),
      method,
      endpoint,
      mode: config.mode,
      latencyMs: elapsed,
      outcome: 'PACKET_LOSS',
      detail: msg,
    });
    throw new SimulatedNetworkError(msg, 'PACKET_LOSS');
  }

  // Simulated HTTP/gateway failure
  if (Math.random() * 100 < config.failureRatePct) {
    const elapsed = Math.round(performance.now() - start);
    const msg = `Simulated transient server/radio link timeout in ${config.mode.toUpperCase()} mode.`;
    onLog({
      id: makeId(),
      timestamp: new Date().toISOString(),
      method,
      endpoint,
      mode: config.mode,
      latencyMs: elapsed,
      outcome: 'FAILED_REQUEST',
      detail: msg,
    });
    throw new SimulatedNetworkError(msg, 'FAILED_REQUEST');
  }

  const result = await exec();
  const elapsed = Math.round(performance.now() - start);
  onLog({
    id: makeId(),
    timestamp: new Date().toISOString(),
    method,
    endpoint,
    mode: config.mode,
    latencyMs: elapsed,
    outcome: 'DELIVERED',
    detail: `Completed in ${elapsed}ms`,
  });
  return result;
}

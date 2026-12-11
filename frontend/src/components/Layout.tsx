import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Radio,
  RefreshCw,
  Settings,
  Shield,
  Users,
  Wifi,
  WifiOff,
  AlertTriangle,
  X,
  Signal,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { NetworkMode, PageId } from '../types';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  badgeColor?: string;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    session,
    logout,
    activePage,
    setActivePage,
    networkConfig,
    setNetworkMode,
    effectivelyOffline,
    pendingCount,
    failedCount,
    isSyncing,
    syncNow,
    usingOfflineCache,
  } = useResqnet();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unsentCount = pendingCount + failedCount;

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Main Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'volunteer-portal',
      label: 'Field Volunteer Portal',
      icon: <Shield className="w-4 h-4" />,
    },
    {
      id: 'submit-report',
      label: 'Submit Emergency Report',
      icon: <FilePlus2 className="w-4 h-4" />,
    },
    {
      id: 'sync-queue',
      label: 'Offline Sync Queue',
      icon: <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />,
      badge: unsentCount > 0 ? unsentCount : undefined,
      badgeColor: failedCount > 0 ? 'bg-[#DC2626] text-white' : 'bg-[#F59E0B] text-white',
    },
    {
      id: 'reports',
      label: 'Emergency Reports',
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: 'map',
      label: 'Live Disaster Map',
      icon: <MapIcon className="w-4 h-4" />,
    },
    {
      id: 'assignments',
      label: 'Volunteer Assignment',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'analytics',
      label: 'Analytics & Forecasts',
      icon: <BarChart3 className="w-4 h-4" />,
    },
    {
      id: 'network-simulator',
      label: 'Network Simulator',
      icon: <Radio className="w-4 h-4" />,
      badge: networkConfig.mode.toUpperCase(),
      badgeColor:
        networkConfig.mode === 'online'
          ? 'bg-emerald-500/20 text-emerald-300'
          : networkConfig.mode === 'offline'
          ? 'bg-red-500/20 text-red-300'
          : 'bg-amber-500/20 text-amber-300',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  const handleNav = (id: PageId) => {
    setActivePage(id);
    setMobileMenuOpen(false);
  };

  const modePill = (mode: NetworkMode, label: string) => {
    const active = networkConfig.mode === mode;
    const activeColors: Record<NetworkMode, string> = {
      online: 'bg-[#16A34A] text-white border-[#16A34A]',
      offline: 'bg-[#DC2626] text-white border-[#DC2626]',
      weak: 'bg-[#F59E0B] text-white border-[#F59E0B]',
      unstable: 'bg-purple-600 text-white border-purple-600',
    };
    return (
      <button
        key={mode}
        onClick={() => setNetworkMode(mode)}
        className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
          active
            ? activeColors[mode]
            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F1F5F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#101B2D] text-slate-200 z-30 border-r border-slate-800">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center shadow-sm">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-white tracking-tight text-base leading-none">
              RESQNET
            </h1>
            <p className="text-[11px] text-slate-400 mt-1">Disaster Response Hub</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      item.badgeColor || 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-4 border-t border-slate-800 bg-[#0B1321]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {session?.name || 'Guest User'}
              </p>
              <p className="text-[11px] text-blue-300 truncate">
                {session?.role} • {session?.badgeId}
              </p>
            </div>
            <button
              onClick={logout}
              title="Switch Role / Login Page"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#101B2D] text-slate-200 flex flex-col h-full z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center">
                  <Activity className="w-4 h-4 text-white" />
                </div>
                <span className="font-bold text-white">RESQNET</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                    activePage === item.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-white">{session?.name}</p>
                <p className="text-[11px] text-blue-300">{session?.role}</p>
              </div>
              <button
                onClick={logout}
                className="text-xs px-2.5 py-1.5 rounded bg-white/10 text-white"
              >
                Switch Role
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Control Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#101B2D] leading-tight">
                  {navItems.find((n) => n.id === activePage)?.label || 'RESQNET'}
                </h2>
                <p className="text-xs text-slate-500 hidden sm:block">
                  Low-Connectivity Field Reporting & Emergency Coordination
                </p>
              </div>
            </div>

            {/* Persistent Network Simulator Quick Bar & Sync Status */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="hidden md:flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-500 px-1.5 flex items-center gap-1">
                  <Signal className="w-3.5 h-3.5" />
                  Sim:
                </span>
                {modePill('online', 'Online')}
                {modePill('offline', 'Offline')}
                {modePill('weak', 'Weak')}
                {modePill('unstable', 'Unstable')}
              </div>

              <button
                onClick={() => setActivePage('sync-queue')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  unsentCount > 0
                    ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Queue: {unsentCount} Pending</span>
              </button>

              {unsentCount > 0 && !effectivelyOffline && (
                <button
                  onClick={() => syncNow()}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white disabled:opacity-50"
                >
                  Sync Now
                </button>
              )}

              <button
                onClick={logout}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                <span>{session?.role}</span>
              </button>
            </div>
          </div>

          {/* Persistent Offline / Cache Warning Strip */}
          {effectivelyOffline && (
            <div className="mt-2.5 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-[#DC2626]">
              <div className="flex items-center gap-2 font-semibold">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>
                  OFFLINE MODE ACTIVE — New field reports are saved locally in IndexedDB and will
                  auto-synchronize when connectivity returns.
                </span>
              </div>
              <button
                onClick={() => setNetworkMode('online')}
                className="shrink-0 px-2.5 py-1 rounded bg-[#16A34A] text-white font-semibold hover:bg-emerald-700"
              >
                Restore Online
              </button>
            </div>
          )}

          {!effectivelyOffline && networkConfig.mode !== 'online' && (
            <div className="mt-2.5 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-amber-800">
              <div className="flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#F59E0B]" />
                <span>
                  Simulated <strong>{networkConfig.mode.toUpperCase()}</strong> network active (
                  {networkConfig.minLatencyMs}–{networkConfig.maxLatencyMs}ms latency,{' '}
                  {networkConfig.packetLossPct}% packet loss, {networkConfig.failureRatePct}% failure
                  rate).
                </span>
              </div>
              <button
                onClick={() => setNetworkMode('online')}
                className="shrink-0 px-2.5 py-1 rounded bg-white border border-amber-300 font-semibold hover:bg-amber-100"
              >
                Set Online
              </button>
            </div>
          )}

          {usingOfflineCache && !effectivelyOffline && (
            <div className="mt-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs text-blue-800">
              <Wifi className="w-4 h-4" />
              <span>Displaying cached coordinator snapshot while reconnecting to backend...</span>
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};

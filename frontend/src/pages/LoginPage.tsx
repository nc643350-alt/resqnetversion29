import React, { useState } from 'react';
import { Activity, Shield, ShieldCheck, UserCheck, ArrowRight, WifiOff } from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import { UserRole } from '../types';

export const LoginPage: React.FC = () => {
  const { loginAs } = useResqnet();
  const [selectedRole, setSelectedRole] = useState<UserRole>('Coordinator');
  const [customName, setCustomName] = useState('');

  const roles: Array<{
    role: UserRole;
    title: string;
    subtitle: string;
    capabilities: string[];
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      role: 'Field Volunteer',
      title: 'Field Volunteer',
      subtitle: 'Mobile-first offline reporting & field tracking',
      capabilities: [
        'Submit emergency reports offline via IndexedDB',
        'Inspect local Pending / Sent / Failed sync queue',
        'Track coordinator assignment & resolution status',
      ],
      icon: <Shield className="w-6 h-6 text-[#2563EB]" />,
      accent: 'border-blue-200 hover:border-[#2563EB]',
    },
    {
      role: 'Coordinator',
      title: 'Disaster Coordinator',
      subtitle: 'Emergency Operations Center (EOC) dispatch & triage',
      capabilities: [
        'Triage intelligent priority scores (0–100)',
        'Assign volunteers & resolve urgent incidents',
        'Monitor live disaster map & predictive demand surges',
      ],
      icon: <UserCheck className="w-6 h-6 text-[#16A34A]" />,
      accent: 'border-emerald-200 hover:border-[#16A34A]',
    },
    {
      role: 'Administrator',
      title: 'System Administrator',
      subtitle: 'Full EOC oversight, network simulation & data controls',
      capabilities: [
        'Full access to all Coordinator & Volunteer modules',
        'Configure network simulator & sync policies',
        'Reset demo dataset & export incident telemetry',
      ],
      icon: <ShieldCheck className="w-6 h-6 text-purple-600" />,
      accent: 'border-purple-200 hover:border-purple-600',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginAs(selectedRole, customName);
  };

  return (
    <div className="min-h-screen bg-[#101B2D] flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="bg-[#0B1321] text-white px-8 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#2563EB] flex items-center justify-center shadow-lg">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">RESQNET</h1>
              <p className="text-xs text-slate-300">
                Low-Connectivity Field Reporting & Disaster Response Hub
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-xs text-blue-200">
            <WifiOff className="w-3.5 h-3.5" />
            Offline-First • IndexedDB + Service Worker
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Select Operational Role</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Choose a role-based workspace to launch or demonstrate RESQNET.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {roles.map((r) => {
              const active = selectedRole === r.role;
              return (
                <button
                  type="button"
                  key={r.role}
                  onClick={() => setSelectedRole(r.role)}
                  className={`text-left rounded-xl p-4 border-2 transition-all ${
                    active
                      ? 'border-[#2563EB] bg-blue-50/50 ring-2 ring-blue-100'
                      : `bg-white ${r.accent}`
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="p-2 rounded-lg bg-slate-100">{r.icon}</div>
                    {active && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#2563EB] text-white">
                        Selected
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{r.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{r.subtitle}</p>
                  <ul className="mt-3 space-y-1.5">
                    {r.capabilities.map((c) => (
                      <li key={c} className="text-xs text-slate-600 flex items-start gap-1.5">
                        <span className="text-[#2563EB] font-bold">•</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end pt-2">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Operator / Volunteer Name (Optional)
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={`Default profile for ${selectedRole}`}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <span>Enter {selectedRole} Hub</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

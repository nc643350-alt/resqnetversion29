import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Filter,
  Search,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';
import {
  AssignmentStatus,
  EMERGENCY_CATEGORIES,
  PriorityClassification,
} from '../types';
import {
  AssignmentBadge,
  PriorityBadge,
  UrgencyBadge,
  formatDateTime,
} from '../components/StatusBadges';

export const EmergencyReportsPage: React.FC = () => {
  const { reports, setSelectedReport } = useResqnet();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityClassification>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AssignmentStatus>('All');
  const [locationFilter, setLocationFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [sortBy, setSortBy] = useState<
    'priority' | 'original_desc' | 'original_asc' | 'people' | 'updated'
  >('priority');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const locQ = locationFilter.trim().toLowerCase();

    const list = reports.filter((r) => {
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (priorityFilter !== 'All' && r.priority_classification !== priorityFilter) return false;
      if (statusFilter !== 'All' && r.assignment_status !== statusFilter) return false;
      if (locQ && !r.location_name.toLowerCase().includes(locQ)) return false;
      if (dateFilter) {
        const repDate = new Date(r.original_timestamp).toISOString().slice(0, 10);
        if (repDate !== dateFilter) return false;
      }
      if (q) {
        const matches =
          r.id.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.location_name.toLowerCase().includes(q) ||
          r.reporter_name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'priority') {
      sorted.sort((a, b) => {
        if (a.assignment_status === 'Resolved' && b.assignment_status !== 'Resolved') return 1;
        if (a.assignment_status !== 'Resolved' && b.assignment_status === 'Resolved') return -1;
        return b.priority_score - a.priority_score;
      });
    } else if (sortBy === 'original_desc') {
      sorted.sort((a, b) => b.original_timestamp.localeCompare(a.original_timestamp));
    } else if (sortBy === 'original_asc') {
      sorted.sort((a, b) => a.original_timestamp.localeCompare(b.original_timestamp));
    } else if (sortBy === 'people') {
      sorted.sort((a, b) => b.people_affected - a.people_affected);
    } else if (sortBy === 'updated') {
      sorted.sort((a, b) => b.last_updated_timestamp.localeCompare(a.last_updated_timestamp));
    }
    return sorted;
  }, [
    reports,
    search,
    categoryFilter,
    priorityFilter,
    statusFilter,
    locationFilter,
    dateFilter,
    sortBy,
  ]);

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setPriorityFilter('All');
    setStatusFilter('All');
    setLocationFilter('');
    setDateFilter('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#101B2D]">
            Emergency Reports Registry
          </h2>
          <p className="text-sm text-slate-600">
            Showing {filtered.length} of {reports.length} confirmed reports • Click any row to
            inspect score breakdown & assign volunteers.
          </p>
        </div>
        <button
          onClick={clearFilters}
          className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          Reset Filters
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
          <Filter className="w-3.5 h-3.5 text-[#2563EB]" />
          Search & Filters
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, description, reporter..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="All">All Categories</option>
            {EMERGENCY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'All' | PriorityClassification)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="All">All Priorities</option>
            <option value="CRITICAL">CRITICAL (80–100)</option>
            <option value="HIGH">HIGH (60–79)</option>
            <option value="MEDIUM">MEDIUM (35–59)</option>
            <option value="LOW">LOW (0–34)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | AssignmentStatus)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="All">All Statuses</option>
            <option value="Unassigned">Unassigned</option>
            <option value="Assigned">Assigned</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <div className="relative flex items-center">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs bg-white font-semibold"
            >
              <option value="priority">Sort: Priority Score</option>
              <option value="original_desc">Sort: Created (Newest)</option>
              <option value="original_asc">Sort: Created (Oldest)</option>
              <option value="people">Sort: People Affected</option>
              <option value="updated">Sort: Last Updated</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="Filter by location sector (e.g., Velachery, Ennore, Kotturpuram)..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 shrink-0">Original Date:</span>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs flex-1"
            />
          </div>
        </div>
      </div>

      {/* Reports Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Report ID</th>
                <th className="py-3 px-4">Emergency Category</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4 text-center">Affected</th>
                <th className="py-3 px-4">Urgency</th>
                <th className="py-3 px-4">Priority Score</th>
                <th className="py-3 px-4">Original Timestamp</th>
                <th className="py-3 px-4">Assignment Status</th>
                <th className="py-3 px-4">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    No emergency reports match your active filters.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedReport(r)}
                    className={`hover:bg-blue-50/50 cursor-pointer transition-colors ${
                      r.is_stale ? 'bg-amber-50/30' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-bold text-[#2563EB] whitespace-nowrap">
                      <div>{r.id}</div>
                      {r.is_out_of_order && (
                        <span className="text-[10px] font-sans font-semibold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded">
                          Delayed Sync
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{r.category}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1 max-w-[200px]">
                        {r.description}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800 max-w-[170px] truncate">
                        {r.location_name || 'Manual GPS'}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400">
                        {r.latitude.toFixed(3)}, {r.longitude.toFixed(3)}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-900">
                      {r.people_affected}
                    </td>
                    <td className="py-3 px-4">
                      <UrgencyBadge urgency={r.urgency} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <PriorityBadge
                        classification={r.priority_classification}
                        score={r.priority_score}
                      />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                      {formatDateTime(r.original_timestamp)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <AssignmentBadge status={r.assignment_status} />
                      {r.assigned_volunteer && (
                        <p className="text-[10px] text-slate-500 mt-0.5 truncate max-w-[130px]">
                          {r.assigned_volunteer}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                      <div className="flex items-center gap-1">
                        {r.is_stale && (
                          <span title="Not updated in 3+ hours">
                            <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" />
                          </span>
                        )}
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{formatDateTime(r.last_updated_timestamp)}</span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

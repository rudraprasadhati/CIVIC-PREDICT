import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Filter, ChevronLeft, ChevronRight, ArrowUpDown } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import RiskBadge from '../../components/RiskBadge';
import StatusBadge from '../../components/StatusBadge';
import SLACountdown from '../../components/SLACountdown';
import { formatDateIN } from '../../utils/formatters';
import { LoadingState, EmptyState, ErrorBanner } from '../../components/StateViews';

export default function GrievanceListView({
  title,
  subtitle,
  defaultAssignedToMe = false,
  showDepartmentFilter = false,
}) {
  const { user } = useAuth();
  const [meta, setMeta] = useState({ categories: [], statuses: [], wards: [], departments: [] });
  const [grievances, setGrievances] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    category: '',
    status: '',
    riskCategory: '',
    ward: '',
    department: '',
    assignedToMe: defaultAssignedToMe,
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
  });

  useEffect(() => {
    api
      .get('/public/metadata')
      .then((res) => setMeta(res.data))
      .catch(() => {});
  }, []);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.category) params.set('category', filters.category);
      if (filters.status) params.set('status', filters.status);
      if (filters.riskCategory) params.set('riskCategory', filters.riskCategory);
      if (filters.ward) params.set('ward', filters.ward);
      if (filters.department) params.set('department', filters.department);
      if (filters.assignedToMe) params.set('assignedToMe', 'true');
      params.set('sortBy', filters.sortBy);
      params.set('sortOrder', filters.sortOrder);
      params.set('page', String(filters.page));
      params.set('limit', '12');

      const { data } = await api.get(`/grievances?${params.toString()}`);
      setGrievances(data.grievances || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Failed to load grievances.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const updateFilter = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch, page: 1 }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D]">{title}</h2>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        {user?.role === 'citizen' && (
          <Link
            to="/citizen/submit"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#F28C28] hover:bg-[#DE7A1A] text-white text-xs font-semibold"
          >
            + New Grievance
          </Link>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter({ search: e.target.value })}
              placeholder="Search Ticket ID, landmark, ward..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#F28C28]/40"
            />
          </div>

          <select
            value={filters.category}
            onChange={(e) => updateFilter({ category: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">All Categories</option>
            {meta.categories?.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => updateFilter({ status: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            {meta.statuses?.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
            <option value="Breached">SLA Breached</option>
          </select>

          <select
            value={filters.riskCategory}
            onChange={(e) => updateFilter({ riskCategory: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">All Risk Levels</option>
            <option value="Critical">Critical (75–100)</option>
            <option value="High">High (50–74)</option>
            <option value="Medium">Medium (30–49)</option>
            <option value="Low">Low (0–29)</option>
          </select>

          {showDepartmentFilter ? (
            <select
              value={filters.department}
              onChange={(e) => updateFilter({ department: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="">All Departments</option>
              {meta.departments?.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={filters.ward}
              onChange={(e) => updateFilter({ ward: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="">All Wards</option>
              {meta.wards?.map((w) => (
                <option key={w.ward} value={w.ward}>
                  {w.ward}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
              <Filter className="w-3.5 h-3.5" />
              {pagination.total} matching records
            </span>
            {user?.role === 'officer' && (
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#172B4D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.assignedToMe}
                  onChange={(e) => updateFilter({ assignedToMe: e.target.checked })}
                  className="rounded border-slate-300 text-[#F28C28]"
                />
                Assigned to me only
              </label>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={`${filters.sortBy}:${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(':');
                updateFilter({ sortBy, sortOrder });
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="riskScore:desc">Highest Risk First</option>
              <option value="slaDeadline:asc">Urgent SLA Deadline</option>
              <option value="createdAt:asc">Oldest First</option>
            </select>
          </div>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={fetchList} />

      {loading ? (
        <LoadingState />
      ) : grievances.length === 0 ? (
        <EmptyState
          title="No grievances match your filters"
          description="Adjust search terms or clear filters to inspect other tickets."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8F7F2] text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Ticket ID</th>
                  <th className="px-4 py-3">Issue &amp; Ward</th>
                  <th className="px-4 py-3">Department / Officer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">SLA Countdown</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grievances.map((g) => (
                  <tr key={g._id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                      <Link
                        to={`/grievances/${g._id}`}
                        className="text-[#172B4D] hover:text-[#F28C28] underline"
                      >
                        {g.ticketId}
                      </Link>
                      <div className="text-[11px] font-sans text-slate-500 mt-0.5">
                        Severity: {g.severity}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="font-medium text-[#172B4D] truncate">{g.title || g.category}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {g.category} · {g.location}
                      </div>
                      <div className="text-[11px] text-slate-400">{g.ward}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-slate-700">
                        {g.department?.name || 'Unassigned'}
                      </div>
                      <div className="text-slate-500">
                        {g.assignedOfficer?.name || 'Awaiting officer'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={g.status} slaBreached={g.slaBreached} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <SLACountdown
                        slaDeadline={g.slaDeadline}
                        status={g.status}
                        slaBreached={g.slaBreached}
                      />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <RiskBadge category={g.riskCategory} score={g.riskScore} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateIN(g.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 disabled:opacity-40 hover:bg-slate-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 disabled:opacity-40 hover:bg-slate-50"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

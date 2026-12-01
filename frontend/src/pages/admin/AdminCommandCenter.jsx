import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertOctagon,
  Flame,
  Timer,
  RefreshCw,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../../api/client';
import RiskBadge from '../../components/RiskBadge';
import StatusBadge from '../../components/StatusBadge';
import SLACountdown from '../../components/SLACountdown';
import { formatDateIN, formatNumberIN } from '../../utils/formatters';
import { LoadingState, ErrorBanner, DisclaimerBanner } from '../../components/StateViews';

const RISK_COLORS = {
  Low: '#16845B',
  Medium: '#D97706',
  High: '#F28C28',
  Critical: '#DC2626',
};

export default function AdminCommandCenter() {
  const [meta, setMeta] = useState({ departments: [], wards: [], categories: [] });
  const [filters, setFilters] = useState({ department: '', ward: '', category: '', days: '30' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/public/metadata')
      .then((res) => setMeta(res.data))
      .catch(() => {});
  }, []);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.department) params.set('department', filters.department);
      if (filters.ward) params.set('ward', filters.ward);
      if (filters.category) params.set('category', filters.category);
      if (filters.days) params.set('days', filters.days);
      const res = await api.get(`/admin/command-center?${params.toString()}`);
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load Command Center metrics.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const panels = data?.panels || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#172B4D]">
            Bhubaneswar Smart City Command Center
          </h2>
          <p className="text-sm text-slate-500">
            Live municipal grievance intelligence, predictive SLA breach watch, and department
            performance.
          </p>
        </div>

        <button
          type="button"
          onClick={loadStats}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#172B4D] hover:bg-[#243B61] text-white text-xs font-semibold self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Telemetry
        </button>
      </div>

      <DisclaimerBanner compact />

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={filters.department}
          onChange={(e) => setFilters({ ...filters, department: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="">All Departments</option>
          {meta.departments?.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={filters.ward}
          onChange={(e) => setFilters({ ...filters, ward: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="">All Bhubaneswar Wards</option>
          {meta.wards?.map((w) => (
            <option key={w.ward} value={w.ward}>
              {w.ward}
            </option>
          ))}
        </select>

        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="">All Categories</option>
          {meta.categories?.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={filters.days}
          onChange={(e) => setFilters({ ...filters, days: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="7">Last 7 Days</option>
          <option value="14">Last 14 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="">All Time</option>
        </select>
      </div>

      <ErrorBanner message={error} onRetry={loadStats} />

      {loading || !data ? (
        <LoadingState label="Aggregating MongoDB command telemetry..." />
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {[
              {
                label: 'Total Complaints',
                value: formatNumberIN(kpis.totalComplaints),
                icon: ClipboardList,
                accent: 'text-[#172B4D]',
              },
              {
                label: 'Pending Active',
                value: formatNumberIN(kpis.pendingComplaints),
                icon: Clock,
                accent: 'text-[#168C91]',
              },
              {
                label: 'Resolved',
                value: formatNumberIN(kpis.resolvedComplaints),
                icon: CheckCircle2,
                accent: 'text-[#16845B]',
              },
              {
                label: 'SLA Breach Rate',
                value: `${kpis.breachRate ?? 0}%`,
                icon: AlertOctagon,
                accent: 'text-red-600',
              },
              {
                label: 'High-Risk Active',
                value: formatNumberIN(kpis.highRiskComplaints),
                icon: Flame,
                accent: 'text-[#F28C28]',
              },
              {
                label: 'Avg Resolution',
                value: `${kpis.avgResolutionHours ?? 0}h`,
                icon: Timer,
                accent: 'text-[#172B4D]',
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
                    <span>{kpi.label}</span>
                    <Icon className={`w-4 h-4 ${kpi.accent}`} />
                  </div>
                  <div className={`text-2xl font-bold font-mono mt-2 ${kpi.accent}`}>
                    {kpi.value}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Charts Row 1 */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-[#172B4D] mb-4">
                Complaint Volume &amp; Resolution Trends (IST)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.volumeOverTime || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="submitted"
                      name="Submitted"
                      stroke="#172B4D"
                      fill="#172B4D"
                      fillOpacity={0.14}
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      name="Resolved"
                      stroke="#16845B"
                      fill="#16845B"
                      fillOpacity={0.2}
                    />
                    <Area
                      type="monotone"
                      dataKey="breached"
                      name="Breached"
                      stroke="#DC2626"
                      fill="#DC2626"
                      fillOpacity={0.15}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-[#172B4D] mb-4">
                Active Risk Category Distribution
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.riskDistribution || []}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={3}
                    >
                      {(charts.riskDistribution || []).map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={RISK_COLORS[entry.name] || '#64748B'}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-[#172B4D] mb-4">
                Department-Wise Complaints &amp; SLA Compliance (%)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.departmentBreakdown || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="total" name="Total" fill="#172B4D" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#16845B" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="slaCompliance"
                      name="SLA Compliance %"
                      fill="#168C91"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-[#172B4D] mb-4">
                Complaint Category Distribution
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={charts.categoryDistribution || []}
                    layout="vertical"
                    margin={{ left: 30 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="name" type="category" width={145} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Grievances" fill="#F28C28" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Operational Panels */}
          <div className="grid lg:grid-cols-12 gap-5">
            {/* Critical Complaints */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#172B4D]">
                  Critical Complaints Requiring Intervention
                </h3>
                <Link
                  to="/admin/predictions"
                  className="text-xs font-semibold text-[#F28C28] hover:underline"
                >
                  Predictive Queue →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F7F2] text-slate-600 uppercase font-semibold">
                    <tr>
                      <th className="px-4 py-2.5">Ticket</th>
                      <th className="px-4 py-2.5">Category / Ward</th>
                      <th className="px-4 py-2.5">SLA</th>
                      <th className="px-4 py-2.5">Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(panels.criticalComplaints || []).map((g) => (
                      <tr key={g._id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold">
                          <Link
                            to={`/grievances/${g._id}`}
                            className="text-[#172B4D] hover:text-[#F28C28] underline"
                          >
                            {g.ticketId}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#172B4D]">{g.category}</div>
                          <div className="text-slate-500">{g.ward}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <SLACountdown
                            slaDeadline={g.slaDeadline}
                            status={g.status}
                            slaBreached={g.slaBreached}
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <RiskBadge category={g.riskCategory} score={g.riskScore} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Escalations */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#172B4D] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-red-600" />
                  Recent Escalations
                </h3>
                <Link
                  to="/admin/escalations"
                  className="text-xs font-semibold text-[#F28C28] hover:underline"
                >
                  Manage All →
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {(panels.recentEscalations || []).map((esc) => (
                  <div key={esc._id} className="px-5 py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#172B4D]">{esc.level}</span>
                      <span className="font-mono font-semibold text-red-600">
                        {esc.ticketId}
                      </span>
                    </div>
                    <p className="text-slate-600 line-clamp-2">{esc.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Department Workload + Top Recurring Locations + Recently Submitted */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-[#172B4D] mb-3">
                Department Workload Comparison
              </h3>
              <div className="space-y-3">
                {(charts.departmentBreakdown || []).map((d) => (
                  <div key={d.departmentId} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#172B4D]">
                        {d.name} ({d.code})
                      </span>
                      <span className="font-mono text-slate-600">
                        {d.active}/{d.capacity} active ({d.utilization}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          d.utilization >= 90
                            ? 'bg-red-500'
                            : d.utilization >= 70
                            ? 'bg-[#F28C28]'
                            : 'bg-[#168C91]'
                        }`}
                        style={{ width: `${Math.min(100, d.utilization)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#172B4D] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#168C91]" />
                  Top Recurring Complaint Locations
                </h3>
                <Link to="/admin/map" className="text-xs font-semibold text-[#F28C28] hover:underline">
                  Open GIS Map →
                </Link>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {(panels.topRecurringLocations || []).map((loc, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#172B4D]">
                        {loc.location} · {loc.ward}
                      </div>
                      <div className="text-slate-500">{loc.category}</div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-bold text-[#172B4D]">{loc.count} tickets</div>
                      <div className="text-[11px] text-slate-500">Avg risk: {loc.avgRisk}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recently Submitted Complaints */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#172B4D]">Recently Submitted Complaints</h3>
              <Link
                to="/admin/grievances"
                className="text-xs font-semibold text-[#F28C28] hover:underline"
              >
                All Grievances →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F7F2] text-slate-600 uppercase font-semibold">
                  <tr>
                    <th className="px-4 py-2.5">Ticket</th>
                    <th className="px-4 py-2.5">Citizen</th>
                    <th className="px-4 py-2.5">Category &amp; Ward</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Risk</th>
                    <th className="px-4 py-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(panels.recentComplaints || []).map((g) => (
                    <tr key={g._id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-bold">
                        <Link
                          to={`/grievances/${g._id}`}
                          className="text-[#172B4D] hover:text-[#F28C28] underline"
                        >
                          {g.ticketId}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{g.citizen?.name || 'Citizen'}</td>
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-[#172B4D]">{g.category}</span> ·{' '}
                        {g.ward}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={g.status} slaBreached={g.slaBreached} />
                      </td>
                      <td className="px-4 py-2.5">
                        <RiskBadge category={g.riskCategory} score={g.riskScore} />
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">{formatDateIN(g.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}


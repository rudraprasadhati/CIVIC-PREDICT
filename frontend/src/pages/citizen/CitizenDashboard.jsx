import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import RiskBadge from '../../components/RiskBadge';
import StatusBadge from '../../components/StatusBadge';
import SLACountdown from '../../components/SLACountdown';
import { formatDateIN, formatNumberIN } from '../../utils/formatters';
import { LoadingState, EmptyState, ErrorBanner, DisclaimerBanner } from '../../components/StateViews';

export default function CitizenDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/grievances/citizen/dashboard');
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load citizen dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingState label="Loading your civic grievance dashboard..." />;

  const stats = data?.stats || {};
  const recent = data?.recentGrievances || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#172B4D]">
            Welcome, {user?.name}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {user?.ward} · Track your municipal grievances and real-time SLA commitments.
          </p>
        </div>
        <Link
          to="/citizen/submit"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F28C28] hover:bg-[#DE7A1A] text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <FilePlus2 className="w-4 h-4" />
          Submit New Complaint
        </Link>
      </div>

      <DisclaimerBanner compact />
      <ErrorBanner message={error} onRetry={loadDashboard} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Total Lodged</span>
            <ClipboardList className="w-4 h-4 text-[#172B4D]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#172B4D] mt-2">
            {formatNumberIN(stats.total)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Active / Pending</span>
            <Clock className="w-4 h-4 text-[#168C91]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#168C91] mt-2">
            {formatNumberIN((stats.openCount || 0) + (stats.inProgressCount || 0))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-[#16845B]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#16845B] mt-2">
            {formatNumberIN(stats.resolvedCount)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>SLA Breached</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold font-mono text-red-600 mt-2">
            {formatNumberIN(stats.breachedCount)}
          </div>
        </div>
      </div>

      {/* Recent Grievances */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#172B4D]">Recent Grievances</h3>
          <Link
            to="/citizen/complaints"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#F28C28] hover:underline"
          >
            View All Complaints
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No grievances submitted yet"
              description="Submit your first civic complaint and track its automated department routing and SLA."
              action={
                <Link
                  to="/citizen/submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F28C28] text-white text-xs font-semibold"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Submit Complaint
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8F7F2] text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-5 py-3">Ticket ID</th>
                  <th className="px-5 py-3">Category &amp; Location</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">SLA Countdown</th>
                  <th className="px-5 py-3">Risk Watch</th>
                  <th className="px-5 py-3">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((g) => (
                  <tr key={g._id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold">
                      <Link
                        to={`/grievances/${g._id}`}
                        className="text-[#172B4D] hover:text-[#F28C28] underline"
                      >
                        {g.ticketId}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#172B4D]">{g.category}</div>
                      <div className="text-xs text-slate-500">
                        {g.location} · {g.ward}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={g.status} slaBreached={g.slaBreached} />
                    </td>
                    <td className="px-5 py-3.5">
                      <SLACountdown
                        slaDeadline={g.slaDeadline}
                        status={g.status}
                        slaBreached={g.slaBreached}
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <RiskBadge category={g.riskCategory} score={g.riskScore} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {formatDateIN(g.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}


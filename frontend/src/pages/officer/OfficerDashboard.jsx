import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Clock,
  ArrowRight,
} from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import RiskBadge from '../../components/RiskBadge';
import StatusBadge from '../../components/StatusBadge';
import SLACountdown from '../../components/SLACountdown';
import { formatNumberIN } from '../../utils/formatters';
import { LoadingState, ErrorBanner, DisclaimerBanner } from '../../components/StateViews';

export default function OfficerDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/officer/dashboard');
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load officer dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) return <LoadingState label="Loading officer command desk..." />;

  const stats = data?.stats || {};
  const urgentTickets = data?.urgentTickets || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#172B4D]">
            {data?.department?.name || 'Department Desk'}
          </h2>
          <p className="text-sm text-slate-500">
            Officer: {user?.name} ({user?.designation || 'Municipal Officer'})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/officer/risk"
            className="px-3.5 py-2 rounded-lg bg-[#F28C28] hover:bg-[#DE7A1A] text-white text-xs font-semibold"
          >
            Inspect At-Risk Queue
          </Link>
          <Link
            to="/officer/complaints"
            className="px-3.5 py-2 rounded-lg bg-[#172B4D] hover:bg-[#243B61] text-white text-xs font-semibold"
          >
            Department Queue
          </Link>
        </div>
      </div>

      <DisclaimerBanner compact />
      <ErrorBanner message={error} onRetry={loadData} />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Dept Active</span>
            <ClipboardList className="w-4 h-4 text-[#172B4D]" />
          </div>
          <div className="text-2xl font-bold font-mono mt-2">
            {formatNumberIN(stats.deptActiveTotal)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>My Assigned</span>
            <Clock className="w-4 h-4 text-[#168C91]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#168C91] mt-2">
            {formatNumberIN(stats.myAssignedCount)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>High / Critical Risk</span>
            <AlertTriangle className="w-4 h-4 text-[#F28C28]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#F28C28] mt-2">
            {formatNumberIN(stats.highRiskCount)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Active Escalations</span>
            <ShieldAlert className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold font-mono text-red-600 mt-2">
            {formatNumberIN(stats.activeEscalationsCount)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Dept Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-[#16845B]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#16845B] mt-2">
            {formatNumberIN(stats.resolvedCount)}
          </div>
        </div>
      </div>

      {/* Priority Queue */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#172B4D]">
            Priority SLA &amp; Breach Risk Queue
          </h3>
          <Link
            to="/officer/complaints"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#F28C28] hover:underline"
          >
            All Department Tickets <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8F7F2] text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Ticket ID</th>
                <th className="px-4 py-3">Issue &amp; Ward</th>
                <th className="px-4 py-3">Officer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SLA Countdown</th>
                <th className="px-4 py-3">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {urgentTickets.map((g) => (
                <tr key={g._id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    <Link
                      to={`/grievances/${g._id}`}
                      className="text-[#172B4D] hover:text-[#F28C28] underline"
                    >
                      {g.ticketId}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#172B4D]">{g.title || g.category}</div>
                    <div className="text-xs text-slate-500">
                      {g.location} · {g.ward}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {g.assignedOfficer?.name || 'Unassigned'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={g.status} slaBreached={g.slaBreached} />
                  </td>
                  <td className="px-4 py-3">
                    <SLACountdown
                      slaDeadline={g.slaDeadline}
                      status={g.status}
                      slaBreached={g.slaBreached}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <RiskBadge category={g.riskCategory} score={g.riskScore} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { BrainCircuit, RefreshCw } from 'lucide-react';
import api from '../../api/client';
import RiskBadge from '../../components/RiskBadge';
import StatusBadge from '../../components/StatusBadge';
import SLACountdown from '../../components/SLACountdown';
import { formatDateTimeIN } from '../../utils/formatters';
import { LoadingState, ErrorBanner, DisclaimerBanner } from '../../components/StateViews';

export default function PredictiveIntelligence() {
  const [data, setData] = useState(null);
  const [riskFilter, setRiskFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = riskFilter ? `?riskCategory=${encodeURIComponent(riskFilter)}` : '';
      const res = await api.get(`/admin/predictions${q}`);
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load predictive intelligence.');
    } finally {
      setLoading(false);
    }
  }, [riskFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRecalculate = async (grievanceId) => {
    setBusyId(grievanceId);
    try {
      await api.post(`/admin/predictions/${grievanceId}/recalculate`);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <LoadingState label="Loading heuristic breach predictions..." />;

  const weights = data?.modelInfo?.weights || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-[#168C91]" />
            Predictive SLA Intelligence
          </h2>
          <p className="text-sm text-slate-500">
            Explainable 6-factor heuristic risk estimator identifying probable SLA breaches ahead of
            deadline.
          </p>
        </div>

        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white self-start"
        >
          <option value="">All Active Risk Tiers</option>
          <option value="Critical">Critical (75–100)</option>
          <option value="High">High (50–74)</option>
          <option value="Medium">Medium (30–49)</option>
          <option value="Low">Low (0–29)</option>
        </select>
      </div>

      <DisclaimerBanner />
      <ErrorBanner message={error} onRetry={loadData} />

      {/* Active Weights Summary */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-[#172B4D]">
            Active Model: {data?.modelInfo?.label}
          </h3>
          <Link to="/admin/sla" className="text-xs font-semibold text-[#F28C28] hover:underline">
            Configure Weights &amp; Thresholds →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {[
            ['Remaining SLA', weights.remainingSlaWeight ?? 25],
            ['Category History', weights.historicalCategoryWeight ?? 20],
            ['Dept Workload', weights.departmentWorkloadWeight ?? 20],
            ['Dept Breach Rate', weights.historicalBreachRateWeight ?? 15],
            ['Severity', weights.severityWeight ?? 10],
            ['Repeat Signals', weights.repeatIndicatorWeight ?? 10],
          ].map(([label, w]) => (
            <div key={label} className="bg-[#F8F7F2] rounded-lg p-3 border border-slate-200">
              <div className="text-slate-500">{label}</div>
              <div className="text-lg font-bold font-mono text-[#172B4D] mt-0.5">{w}%</div>
            </div>
          ))}
        </div>
      </div>

      {/* Scored Active Grievances */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-[#172B4D]">
            Prioritized SLA Breach Risk Queue ({data?.atRiskGrievances?.length || 0})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {(data?.atRiskGrievances || []).map((g) => (
            <div key={g._id} className="p-4 sm:p-5 space-y-2.5 hover:bg-slate-50/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Link
                    to={`/grievances/${g._id}`}
                    className="font-mono text-xs font-bold text-[#172B4D] underline hover:text-[#F28C28]"
                  >
                    {g.ticketId}
                  </Link>
                  <span className="text-xs font-semibold text-slate-700">{g.category}</span>
                  <span className="text-xs text-slate-500">· {g.ward}</span>
                  <StatusBadge status={g.status} slaBreached={g.slaBreached} />
                </div>

                <div className="flex items-center gap-2.5">
                  <SLACountdown
                    slaDeadline={g.slaDeadline}
                    status={g.status}
                    slaBreached={g.slaBreached}
                  />
                  <RiskBadge category={g.riskCategory} score={g.riskScore} />
                  <button
                    type="button"
                    disabled={busyId === g._id}
                    onClick={() => handleRecalculate(g._id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-white"
                  >
                    <RefreshCw className={`w-3 h-3 ${busyId === g._id ? 'animate-spin' : ''}`} />
                    Recalc
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-600">{g.riskSummary?.explanation}</p>
              <div className="text-xs text-[#168C91] font-medium">
                Intervention: {g.riskSummary?.recommendedIntervention}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Prediction Snapshots */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-[#172B4D]">Recent Prediction Audit Log</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F7F2] text-slate-600 uppercase font-semibold">
              <tr>
                <th className="px-4 py-2.5">Ticket</th>
                <th className="px-4 py-2.5">Score</th>
                <th className="px-4 py-2.5">Trigger</th>
                <th className="px-4 py-2.5">Calculated At (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.recentPredictions || []).map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-[#172B4D]">
                    {p.ticketId}
                  </td>
                  <td className="px-4 py-2.5">
                    <RiskBadge category={p.riskCategory} score={p.riskScore} />
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">{p.triggerEvent}</td>
                  <td className="px-4 py-2.5 text-slate-500">{formatDateTimeIN(p.calculatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


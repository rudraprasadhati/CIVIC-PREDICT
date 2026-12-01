import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Play, CheckCircle2 } from 'lucide-react';
import api from '../../api/client';
import { formatDateTimeIN } from '../../utils/formatters';
import { LoadingState, EmptyState, ErrorBanner } from '../../components/StateViews';

export default function EscalationManagement() {
  const [escalations, setEscalations] = useState([]);
  const [filters, setFilters] = useState({ status: '', triggerRule: '', activeOnly: 'true' });
  const [loading, setLoading] = useState(true);
  const [sweeping, setSweeping] = useState(false);
  const [sweepMsg, setSweepMsg] = useState('');
  const [error, setError] = useState('');
  const [editState, setEditState] = useState({});

  const loadEscalations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.triggerRule) params.set('triggerRule', filters.triggerRule);
      if (filters.activeOnly) params.set('activeOnly', filters.activeOnly);
      const { data } = await api.get(`/admin/escalations?${params.toString()}`);
      setEscalations(data.escalations || []);
    } catch (err) {
      setError(err.message || 'Failed to load escalations.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadEscalations();
  }, [loadEscalations]);

  const handleRunSweep = async () => {
    setSweeping(true);
    setSweepMsg('');
    setError('');
    try {
      const { data } = await api.post('/admin/escalations/run-sweep');
      setSweepMsg(data.message);
      await loadEscalations();
    } catch (err) {
      setError(err.message);
    } finally {
      setSweeping(false);
    }
  };

  const handleUpdateEscalation = async (id, currentStatus) => {
    const state = editState[id] || {};
    try {
      await api.patch(`/admin/escalations/${id}`, {
        status: state.status || currentStatus,
        remark: state.remark || '',
      });
      setEditState((prev) => ({ ...prev, [id]: { ...prev[id], remark: '' } }));
      await loadEscalations();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            Proactive Escalation Management
          </h2>
          <p className="text-sm text-slate-500">
            Idempotent rule-driven escalations across risk thresholds, SLA breaches, and repeat
            clusters.
          </p>
        </div>

        <button
          type="button"
          disabled={sweeping}
          onClick={handleRunSweep}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F28C28] hover:bg-[#DE7A1A] disabled:opacity-60 text-white text-xs font-semibold self-start"
        >
          <Play className="w-3.5 h-3.5" />
          {sweeping ? 'Running Sweep...' : 'Run SLA & Risk Sweep'}
        </button>
      </div>

      {sweepMsg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16845B] text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {sweepMsg}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm grid sm:grid-cols-3 gap-3">
        <select
          value={filters.activeOnly}
          onChange={(e) => setFilters({ ...filters, activeOnly: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
        >
          <option value="true">Active Escalations Only</option>
          <option value="">All (Including Resolved/Closed)</option>
        </select>

        <select
          value={filters.triggerRule}
          onChange={(e) => setFilters({ ...filters, triggerRule: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
        >
          <option value="">All Trigger Rules</option>
          <option value="SLA_BREACHED">SLA Breached</option>
          <option value="URGENT_90">Risk &gt;= 90 (Urgent Intervention)</option>
          <option value="HIGH_RISK_75">Risk &gt;= 75 (Supervisor Review)</option>
          <option value="AT_RISK_50">Risk &gt;= 50 (At-Risk Monitoring)</option>
          <option value="REPEAT_COMPLAINT">Repeat Complaint Investigation</option>
          <option value="MANUAL_ADMIN">Manual Admin Escalation</option>
        </select>

        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
        >
          <option value="">All Statuses</option>
          <option value="Open">Open</option>
          <option value="Acknowledged">Acknowledged</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
          <option value="Closed">Closed</option>
        </select>
      </div>

      <ErrorBanner message={error} onRetry={loadEscalations} />

      {loading ? (
        <LoadingState />
      ) : escalations.length === 0 ? (
        <EmptyState
          title="No escalations match filters"
          description="Try showing all escalations or adjusting the trigger rule filter."
        />
      ) : (
        <div className="space-y-3">
          {escalations.map((esc) => {
            const local = editState[esc._id] || {};
            return (
              <div
                key={esc._id}
                className={`bg-white rounded-xl border p-4 shadow-sm space-y-2.5 ${
                  esc.isActive ? 'border-red-200' : 'border-slate-200 opacity-85'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-red-50 text-red-700 border border-red-200">
                      {esc.level}
                    </span>
                    {esc.grievance?._id && (
                      <Link
                        to={`/grievances/${esc.grievance._id}`}
                        className="font-mono text-xs font-bold text-[#172B4D] underline hover:text-[#F28C28]"
                      >
                        {esc.ticketId}
                      </Link>
                    )}
                    <span className="text-xs text-slate-500">
                      {esc.department?.name || 'General'} · Risk at Trigger:{' '}
                      <strong>{esc.riskScoreAtTrigger}</strong>
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      esc.isActive
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-[#16845B]'
                    }`}
                  >
                    {esc.status}
                  </span>
                </div>

                <p className="text-sm text-slate-700">{esc.reason}</p>
                <div className="text-[11px] font-mono text-slate-400">
                  Rule: {esc.triggerRule} · Created: {formatDateTimeIN(esc.createdAt)}
                </div>

                {esc.remarks?.length > 0 && (
                  <div className="bg-[#F8F7F2] rounded-lg p-2.5 space-y-1 text-xs">
                    {esc.remarks.slice(-3).map((r, i) => (
                      <div key={i} className="text-slate-600">
                        <strong className="text-[#172B4D]">{r.addedByName}:</strong> {r.text}
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <select
                    value={local.status || esc.status}
                    onChange={(e) =>
                      setEditState((p) => ({
                        ...p,
                        [esc._id]: { ...p[esc._id], status: e.target.value },
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="Open">Open</option>
                    <option value="Acknowledged">Acknowledged</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Closed">Closed</option>
                  </select>
                  <input
                    type="text"
                    value={local.remark || ''}
                    onChange={(e) =>
                      setEditState((p) => ({
                        ...p,
                        [esc._id]: { ...p[esc._id], remark: e.target.value },
                      }))
                    }
                    placeholder="Add administrative directive or closure note..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdateEscalation(esc._id, esc.status)}
                    className="px-4 py-1.5 rounded-lg bg-[#172B4D] hover:bg-[#243B61] text-white text-xs font-semibold"
                  >
                    Save Update
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


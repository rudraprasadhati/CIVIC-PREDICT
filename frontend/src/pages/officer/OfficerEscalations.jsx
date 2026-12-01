import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, MessageSquarePlus } from 'lucide-react';
import api from '../../api/client';
import RiskBadge from '../../components/RiskBadge';
import { formatDateTimeIN } from '../../utils/formatters';
import { LoadingState, EmptyState, ErrorBanner } from '../../components/StateViews';

export default function OfficerEscalations() {
  const [escalations, setEscalations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [remarkInputs, setRemarkInputs] = useState({});
  const [statusInputs, setStatusInputs] = useState({});

  const loadEscalations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/officer/escalations');
      setEscalations(data.escalations || []);
    } catch (err) {
      setError(err.message || 'Failed to load department escalations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEscalations();
  }, [loadEscalations]);

  const handleUpdate = async (escId) => {
    try {
      await api.patch(`/officer/escalations/${escId}`, {
        status: statusInputs[escId],
        remark: remarkInputs[escId] || '',
      });
      setRemarkInputs((prev) => ({ ...prev, [escId]: '' }));
      await loadEscalations();
    } catch (err) {
      setError(err.message || 'Failed to update escalation.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-red-600" />
          Department Escalation Queue
        </h2>
        <p className="text-sm text-slate-500">
          Acknowledge automated or admin escalations, record action remarks, and resolve triggers.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadEscalations} />

      {loading ? (
        <LoadingState />
      ) : escalations.length === 0 ? (
        <EmptyState
          title="No department escalations"
          description="There are currently no escalations assigned to your department."
        />
      ) : (
        <div className="space-y-4">
          {escalations.map((esc) => (
            <div
              key={esc._id}
              className={`bg-white rounded-xl border p-5 shadow-sm space-y-3 ${
                esc.isActive ? 'border-red-200' : 'border-slate-200 opacity-85'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-xs font-bold">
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
                  <RiskBadge
                    category={esc.grievance?.riskCategory || 'High'}
                    score={esc.riskScoreAtTrigger}
                  />
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                    esc.isActive ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-[#16845B]'
                  }`}
                >
                  {esc.status}
                </span>
              </div>

              <p className="text-sm text-slate-700">{esc.reason}</p>
              <div className="text-xs text-slate-400 font-mono">
                Trigger: {esc.triggerRule} · Created: {formatDateTimeIN(esc.createdAt)}
              </div>

              {esc.remarks?.length > 0 && (
                <div className="bg-[#F8F7F2] rounded-lg p-3 space-y-1.5 text-xs">
                  {esc.remarks.map((r, i) => (
                    <div key={i} className="text-slate-600">
                      <span className="font-semibold text-[#172B4D]">{r.addedByName}:</span> {r.text}
                    </div>
                  ))}
                </div>
              )}

              {esc.isActive && (
                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <select
                    value={statusInputs[esc._id] || esc.status}
                    onChange={(e) =>
                      setStatusInputs((p) => ({ ...p, [esc._id]: e.target.value }))
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="Open">Open</option>
                    <option value="Acknowledged">Acknowledged</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                  <input
                    type="text"
                    value={remarkInputs[esc._id] || ''}
                    onChange={(e) =>
                      setRemarkInputs((p) => ({ ...p, [esc._id]: e.target.value }))
                    }
                    placeholder="Add action remark..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdate(esc._id)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#172B4D] hover:bg-[#243B61] text-white text-xs font-semibold"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    Update
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


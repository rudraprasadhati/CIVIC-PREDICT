import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import api from '../../api/client';
import RiskBadge from '../../components/RiskBadge';
import StatusBadge from '../../components/StatusBadge';
import SLACountdown from '../../components/SLACountdown';
import { LoadingState, EmptyState, ErrorBanner, DisclaimerBanner } from '../../components/StateViews';

export default function RiskMonitoring() {
  const [grievances, setGrievances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRisk = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/officer/risk-monitoring');
      setGrievances(data.grievances || []);
    } catch (err) {
      setError(err.message || 'Failed to load risk monitoring queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRisk();
  }, [loadRisk]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-[#F28C28]" />
          Predictive SLA Risk Monitoring
        </h2>
        <p className="text-sm text-slate-500">
          Department grievances ordered by heuristic breach probability score and approaching SLA
          deadlines.
        </p>
      </div>

      <DisclaimerBanner compact />
      <ErrorBanner message={error} onRetry={loadRisk} />

      {loading ? (
        <LoadingState label="Loading at-risk tickets..." />
      ) : grievances.length === 0 ? (
        <EmptyState
          title="No elevated-risk grievances"
          description="All active tickets in your department are currently low risk."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {grievances.map((g) => (
            <div
              key={g._id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to={`/grievances/${g._id}`}
                    className="font-mono text-xs font-bold text-[#172B4D] hover:text-[#F28C28] underline"
                  >
                    {g.ticketId}
                  </Link>
                  <RiskBadge category={g.riskCategory} score={g.riskScore} />
                </div>
                <h3 className="text-sm font-bold text-[#172B4D]">{g.title || g.category}</h3>
                <div className="text-xs text-slate-500">
                  {g.location} · {g.ward}
                </div>
                <p className="text-xs text-slate-600 bg-[#F8F7F2] p-2.5 rounded-lg border border-slate-100">
                  {g.riskSummary?.recommendedIntervention ||
                    g.latestPrediction?.recommendedIntervention}
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <StatusBadge status={g.status} slaBreached={g.slaBreached} />
                <SLACountdown
                  slaDeadline={g.slaDeadline}
                  status={g.status}
                  slaBreached={g.slaBreached}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


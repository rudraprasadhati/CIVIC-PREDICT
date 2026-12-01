import React, { useEffect, useState, useCallback } from 'react';
import { Sliders, Save, CheckCircle2 } from 'lucide-react';
import api from '../../api/client';
import { LoadingState, ErrorBanner } from '../../components/StateViews';

export default function SLAConfiguration() {
  const [categoryConfigs, setCategoryConfigs] = useState([]);
  const [weights, setWeights] = useState({
    remainingSlaWeight: 25,
    historicalCategoryWeight: 20,
    departmentWorkloadWeight: 20,
    historicalBreachRateWeight: 15,
    severityWeight: 10,
    repeatIndicatorWeight: 10,
  });
  const [thresholds, setThresholds] = useState({
    mediumRisk: 30,
    atRiskMonitoring: 50,
    supervisorEscalation: 75,
    urgentAdminIntervention: 90,
    repeatComplaintThreshold: 2,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/sla-configs');
      setCategoryConfigs(data.categoryConfigs || []);
      if (data.globalPolicy?.predictionWeights) {
        setWeights(data.globalPolicy.predictionWeights);
      }
      if (data.globalPolicy?.escalationThresholds) {
        setThresholds(data.globalPolicy.escalationThresholds);
      }
    } catch (err) {
      setError(err.message || 'Failed to load SLA configurations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  const handleSaveGlobal = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setError('');
    try {
      const { data } = await api.patch('/admin/sla-configs/global', {
        predictionWeights: weights,
        escalationThresholds: thresholds,
      });
      setMsg(
        `${data.message} (${data.sweep?.scanned || 0} active tickets rescored).`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategory = async (catCfg) => {
    setSaving(true);
    setMsg('');
    setError('');
    try {
      await api.patch(`/admin/sla-configs/category/${catCfg._id}`, {
        defaultSlaHours: catCfg.defaultSlaHours,
        historicalAvgResolutionHours: catCfg.historicalAvgResolutionHours,
        severityMultipliers: catCfg.severityMultipliers,
      });
      setMsg(`Saved SLA rule for "${catCfg.category}".`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateCatField = (id, field, val) => {
    setCategoryConfigs((prev) =>
      prev.map((c) => (c._id === id ? { ...c, [field]: Number(val) } : c))
    );
  };

  const weightTotal =
    Number(weights.remainingSlaWeight) +
    Number(weights.historicalCategoryWeight) +
    Number(weights.departmentWorkloadWeight) +
    Number(weights.historicalBreachRateWeight) +
    Number(weights.severityWeight) +
    Number(weights.repeatIndicatorWeight);

  if (loading) return <LoadingState label="Loading SLA rules & prediction weights..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
          <Sliders className="w-5 h-5 text-[#F28C28]" />
          SLA Rules &amp; Predictive Threshold Configuration
        </h2>
        <p className="text-sm text-slate-500">
          Adjust category SLA windows, severity multipliers, heuristic factor weights, and automated
          escalation cutoffs.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadConfigs} />
      {msg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16845B] text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {msg}
        </div>
      )}

      {/* Global Weights & Thresholds */}
      <form
        onSubmit={handleSaveGlobal}
        className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#172B4D]">
            Heuristic Risk Factor Weights (Total: {weightTotal}%, auto-normalized)
          </h3>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#172B4D] hover:bg-[#243B61] text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            Save &amp; Rescore Active Tickets
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {[
            ['remainingSlaWeight', 'Remaining SLA Time Weight (%)'],
            ['historicalCategoryWeight', 'Historical Category Resolution (%)'],
            ['departmentWorkloadWeight', 'Department Workload (%)'],
            ['historicalBreachRateWeight', 'Dept Historical Breach Rate (%)'],
            ['severityWeight', 'Complaint Severity (%)'],
            ['repeatIndicatorWeight', 'Repeat Complaint Indicators (%)'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block font-semibold text-slate-600 mb-1">{label}</label>
              <input
                type="number"
                min={0}
                max={100}
                value={weights[key]}
                onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-100">
          <h4 className="text-xs font-bold uppercase text-slate-600 mb-3">
            Proactive Escalation Thresholds
          </h4>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            {[
              ['mediumRisk', 'Medium Risk Cutoff'],
              ['atRiskMonitoring', 'At-Risk Monitoring (>='],
              ['supervisorEscalation', 'Supervisor Alert (>='],
              ['urgentAdminIntervention', 'Urgent Admin (>='],
              ['repeatComplaintThreshold', 'Repeat Cluster Count'],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block font-semibold text-slate-600 mb-1">{label}</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={thresholds[key]}
                  onChange={(e) =>
                    setThresholds({ ...thresholds, [key]: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
            ))}
          </div>
        </div>
      </form>

      {/* Category SLA Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-[#172B4D]">Category SLA Rules</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F7F2] text-slate-600 uppercase font-semibold">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Base SLA (hrs)</th>
                <th className="px-4 py-3">Hist. Avg (hrs)</th>
                <th className="px-4 py-3">Critical Mult.</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categoryConfigs.map((cfg) => (
                <tr key={cfg._id}>
                  <td className="px-4 py-3 font-semibold text-[#172B4D]">{cfg.category}</td>
                  <td className="px-4 py-3 text-slate-600">{cfg.department?.name || '—'}</td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={1}
                      value={cfg.defaultSlaHours}
                      onChange={(e) => updateCatField(cfg._id, 'defaultSlaHours', e.target.value)}
                      className="w-20 px-2 py-1 rounded border border-slate-300 font-mono"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={1}
                      value={cfg.historicalAvgResolutionHours}
                      onChange={(e) =>
                        updateCatField(cfg._id, 'historicalAvgResolutionHours', e.target.value)
                      }
                      className="w-20 px-2 py-1 rounded border border-slate-300 font-mono"
                    />
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600">
                    ×{cfg.severityMultipliers?.Critical ?? 0.4} (
                    {Math.max(4, Math.round(cfg.defaultSlaHours * (cfg.severityMultipliers?.Critical ?? 0.4)))}h)
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveCategory(cfg)}
                      className="px-3 py-1 rounded bg-[#F28C28] hover:bg-[#DE7A1A] text-white font-semibold"
                    >
                      Save
                    </button>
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


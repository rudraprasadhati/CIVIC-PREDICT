import React, { useEffect, useState, useCallback } from 'react';
import { BarChart3, Download, Star } from 'lucide-react';
import api from '../../api/client';
import { formatDateIN } from '../../utils/formatters';
import { LoadingState, ErrorBanner, DisclaimerBanner } from '../../components/StateViews';

export default function AnalyticsReports() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/analytics/reports');
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load analytics reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExportCsv = () => {
    if (!data?.slaByCategory?.length) return;
    const headers = ['Category', 'Total', 'Resolved', 'SLA Breached', 'Avg Risk Score'];
    const rows = data.slaByCategory.map((r) => [
      `"${r._id}"`,
      r.total,
      r.resolved,
      r.breached,
      Math.round(r.avgRisk || 0),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civicpredict-sla-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingState label="Generating municipal SLA & feedback reports..." />;

  const fb = data?.feedbackStats || {};
  const satisfactionPct =
    fb.totalResponses > 0 ? Math.round((fb.satisfiedCount / fb.totalResponses) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#168C91]" />
            Analytics &amp; Municipal Performance Reports
          </h2>
          <p className="text-sm text-slate-500">
            Category SLA compliance metrics and citizen resolution satisfaction scores.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#172B4D] hover:bg-[#243B61] text-white text-xs font-semibold self-start"
        >
          <Download className="w-4 h-4" />
          Export Category SLA CSV
        </button>
      </div>

      <DisclaimerBanner compact />
      <ErrorBanner message={error} onRetry={loadReports} />

      {/* Citizen Feedback KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">Feedback Responses</div>
          <div className="text-2xl font-bold font-mono text-[#172B4D] mt-1">
            {fb.totalResponses || 0}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">Avg Overall Rating</div>
          <div className="text-2xl font-bold font-mono text-[#F28C28] mt-1 flex items-center gap-1">
            {(fb.avgRating || 0).toFixed(1)}/5
            <Star className="w-4 h-4 fill-[#F28C28] text-[#F28C28]" />
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">Timeliness Score</div>
          <div className="text-2xl font-bold font-mono text-[#168C91] mt-1">
            {(fb.avgTimeliness || 0).toFixed(1)}/5
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">Satisfaction Rate</div>
          <div className="text-2xl font-bold font-mono text-[#16845B] mt-1">
            {satisfactionPct}%
          </div>
        </div>
      </div>

      {/* Category SLA Performance Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-[#172B4D]">Category-Wise SLA Compliance</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F7F2] text-slate-600 uppercase font-semibold">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Resolved</th>
                <th className="px-4 py-3">Breached</th>
                <th className="px-4 py-3">SLA Compliance</th>
                <th className="px-4 py-3">Avg Risk Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.slaByCategory || []).map((row) => {
                const compliance =
                  row.total > 0
                    ? (((row.total - row.breached) / row.total) * 100).toFixed(1)
                    : '100.0';
                return (
                  <tr key={row._id}>
                    <td className="px-4 py-3 font-semibold text-[#172B4D]">{row._id}</td>
                    <td className="px-4 py-3 font-mono">{row.total}</td>
                    <td className="px-4 py-3 font-mono text-[#16845B]">{row.resolved}</td>
                    <td className="px-4 py-3 font-mono text-red-600">{row.breached}</td>
                    <td className="px-4 py-3 font-mono font-bold">{compliance}%</td>
                    <td className="px-4 py-3 font-mono">{Math.round(row.avgRisk || 0)}/100</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Citizen Feedback */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-[#172B4D]">Recent Citizen Resolution Feedback</h3>
        </div>
        <div className="divide-y divide-slate-100">
          {(data?.recentFeedback || []).map((item) => (
            <div key={item._id} className="px-5 py-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#172B4D]">
                  {item.grievance?.ticketId} · {item.grievance?.category} ({item.grievance?.ward})
                </span>
                <span className="font-mono font-bold text-[#F28C28]">{item.rating}/5 ★</span>
              </div>
              <p className="text-slate-600">{item.comment || 'No written comment.'}</p>
              <div className="text-[11px] text-slate-400">
                By {item.citizen?.name || 'Citizen'} · {formatDateIN(item.createdAt)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


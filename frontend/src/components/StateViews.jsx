import React from 'react';
import { AlertCircle, Inbox, Info } from 'lucide-react';

export function LoadingState({ label = 'Loading municipal records...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-slate-500">
      <div className="w-8 h-8 border-2 border-[#172B4D] border-t-[#F28C28] rounded-full animate-spin mb-3" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({
  title = 'No records found',
  description = 'Try adjusting your search or filter criteria.',
  action = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center bg-white rounded-xl border border-slate-200">
      <div className="w-11 h-11 rounded-full bg-[#F8F7F2] flex items-center justify-center text-slate-400 mb-3">
        <Inbox className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-semibold text-[#172B4D]">{title}</h3>
      <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-semibold underline hover:text-red-950 shrink-0"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function DisclaimerBanner({ compact = false }) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border border-[#168C91]/25 bg-[#E6F4F5]/70 text-[#172B4D] ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-xs'
      }`}
    >
      <Info className="w-4 h-4 text-[#168C91] shrink-0 mt-0.5" />
      <p>
        <span className="font-semibold">Simulation &amp; Heuristic Notice:</span> Grievance records,
        Bhubaneswar ward coordinates, and historical benchmarks are synthetic demonstration data (not
        live BMC GIS/portal feeds). Breach scores come from an explainable heuristic estimator, not
        a statistically validated ML probability model.
      </p>
    </div>
  );
}


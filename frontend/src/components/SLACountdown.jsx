import React from 'react';
import { Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { getSlaCountdown } from '../utils/formatters';

export default function SLACountdown({ slaDeadline, status, slaBreached }) {
  const info = getSlaCountdown(slaDeadline, status, slaBreached);

  if (status === 'Resolved') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-medium ${
          slaBreached ? 'text-amber-700' : 'text-[#16845B]'
        }`}
      >
        <CheckCircle2 className="w-3.5 h-3.5" />
        {info.text}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold font-mono ${
        info.isBreached
          ? 'text-red-700'
          : info.isUrgent
          ? 'text-[#F28C28]'
          : 'text-slate-600'
      }`}
    >
      {info.isBreached ? (
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Clock className="w-3.5 h-3.5 shrink-0" />
      )}
      {info.text}
    </span>
  );
}


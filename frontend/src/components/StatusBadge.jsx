import React from 'react';
import { STATUS_STYLES } from '../utils/formatters';

export default function StatusBadge({ status = 'Open', slaBreached = false }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.Open;
  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${style}`}
      >
        {status}
      </span>
      {slaBreached && status !== 'Resolved' && (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-600 text-white">
          SLA Breached
        </span>
      )}
    </span>
  );
}


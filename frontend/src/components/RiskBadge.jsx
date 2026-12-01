import React from 'react';
import { RISK_STYLES } from '../utils/formatters';

export default function RiskBadge({ category = 'Low', score = null, showScore = true }) {
  const style = RISK_STYLES[category] || RISK_STYLES.Low;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style.bg} ${style.text} ${style.border}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      <span>{category}</span>
      {showScore && score !== null && score !== undefined && (
        <span className="font-mono opacity-90">({score})</span>
      )}
    </span>
  );
}


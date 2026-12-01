import React from 'react';

export default function BrandLogo({ dark = false, showTagline = false, size = 'md' }) {
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const titleSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="9"
          fill={dark ? '#243B61' : '#172B4D'}
        />
        <path
          d="M11 26V17.5L20 11L29 17.5V26"
          stroke="#F8F7F2"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15 26V21H25V26"
          stroke="#168C91"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="15.5" r="2.6" fill="#F28C28" />
        <path
          d="M9 28.5H31"
          stroke="#F28C28"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <div className="leading-tight">
        <div
          className={`font-display font-bold tracking-tight ${titleSize} ${
            dark ? 'text-white' : 'text-[#172B4D]'
          }`}
        >
          Civic<span className="text-[#F28C28]">Predict</span>
        </div>
        {showTagline && (
          <div
            className={`text-[11px] font-medium tracking-wide ${
              dark ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Predict. Prevent. Resolve.
          </div>
        )}
      </div>
    </div>
  );
}


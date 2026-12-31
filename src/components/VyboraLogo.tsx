import React from 'react';

interface VyboraLogoProps {
  size?: number;
  showWordmark?: boolean;
  showTagline?: boolean;
}

export const VyboraLogo: React.FC<VyboraLogoProps> = ({
  size = 36,
  showWordmark = true,
  showTagline = false,
}) => {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className="relative flex items-center justify-center rounded-xl border border-violet-500/30 bg-[#0d0818] shadow-[0_0_24px_rgba(139,92,246,0.28)]"
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 64 64" className="w-[74%] h-[74%]" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="vyb-grad" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="55%" stopColor="#7c3aed" />
              <stop offset="100%" stopColor="#c084fc" />
            </linearGradient>
          </defs>
          <path
            d="M14 16L32 48L50 16"
            stroke="url(#vyb-grad)"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M23 16L32 33L41 16"
            stroke="#ede9fe"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.92"
          />
          <circle cx="32" cy="52" r="2.2" fill="#c084fc" />
        </svg>
      </div>
      {(showWordmark || showTagline) && (
        <div className="flex flex-col leading-none">
          {showWordmark && (
            <span
              className="font-bold tracking-[0.14em] text-white"
              style={{ fontFamily: 'var(--font-display)', fontSize: Math.max(15, size * 0.44) }}
            >
              VYBORA
            </span>
          )}
          {showTagline && (
            <span className="mt-1 text-[11px] font-medium tracking-[0.08em] text-violet-300/80">
              Feel Every Beat.
            </span>
          )}
        </div>
      )}
    </div>
  );
};

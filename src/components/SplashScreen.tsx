import React from 'react';
import { VyboraLogo } from '@/components/VyboraLogo';

export const SplashScreen: React.FC = () => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050508] overflow-hidden">
      <div className="pointer-events-none absolute -top-24 h-80 w-80 rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-24 h-80 w-80 rounded-full bg-fuchsia-600/15 blur-[120px]" />

      <div className="relative flex flex-col items-center gap-6 animate-vyb-fade">
        <VyboraLogo size={76} showWordmark={false} />
        <div className="text-center">
          <h1
            className="text-4xl font-bold tracking-[0.22em] text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            VYBORA
          </h1>
          <p className="mt-2 text-sm font-medium tracking-[0.16em] text-violet-300/85 uppercase">
            Feel Every Beat.
          </p>
        </div>

        <div className="mt-3 flex items-end gap-1.5 h-6" aria-label="Loading">
          {[0, 0.14, 0.28, 0.42, 0.22].map((delay, idx) => (
            <span
              key={idx}
              className="vyb-eq-bar w-1 rounded-full bg-gradient-to-t from-violet-600 to-fuchsia-300"
              style={{ height: '100%', animationDelay: `${delay}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

import React from 'react';

export function HudIconBadge({ children, size = 'md' }) {
  const dims =
    size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : 'w-8 h-8 rounded-xl';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden border border-white/15 bg-white/[0.04] backdrop-blur-md ${dims}`}
      style={{
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.14), inset 0 -1px 0 rgba(56, 189, 248, 0.08), 0 4px 16px rgba(0, 0, 0, 0.28)',
      }}
      aria-hidden="true"
    >
      {/* Subtle Iron-Man HUD corner micro-ticks */}
      <span className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 border-t border-l border-cyan-300/35 rounded-tl-[2px]" />
      <span className="pointer-events-none absolute bottom-1 right-1 w-1.5 h-1.5 border-b border-r border-purple-300/35 rounded-br-[2px]" />
      <span className="relative z-10 flex items-center justify-center">
        {children}
      </span>
    </span>
  );
}

export function LifeScoreIcon({ className = 'w-7 h-7' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dash-life-grad" x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#c084fc" />
          <stop offset="55%" stopColor="#f472b6" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
      </defs>
      <path
        d="M19.5 12.572 12 20l-7.5-7.428A5 5 0 1 1 12 6.006a5 5 0 1 1 7.5 6.566Z"
        stroke="url(#dash-life-grad)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 12h2.7l1.55-2.85 2.15 5.45 1.85-3.45 1.15 1.65h3.6"
        stroke="url(#dash-life-grad)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WorldIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dash-world-grad" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="8.5"
        stroke="url(#dash-world-grad)"
        strokeWidth="1.75"
      />
      <ellipse
        cx="12"
        cy="12"
        rx="3.8"
        ry="8.5"
        stroke="url(#dash-world-grad)"
        strokeWidth="1.6"
      />
      <path
        d="M3.8 12h16.4M5.2 8.2h13.6M5.2 15.8h13.6"
        stroke="url(#dash-world-grad)"
        strokeOpacity="0.82"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function KarmaActionIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dash-karma-grad" x1="2" y1="6" x2="22" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      {/* Trailing pattern / action ripples */}
      <path
        d="M3.5 8.5 6.5 12l-3 3.5"
        stroke="url(#dash-karma-grad)"
        strokeOpacity="0.45"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 7.5 11.2 12l-3.7 4.5"
        stroke="url(#dash-karma-grad)"
        strokeOpacity="0.72"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Forward action arrow */}
      <path
        d="M11 12h9.5m0 0-4.2-4.2M20.5 12l-4.2 4.2"
        stroke="url(#dash-karma-grad)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrendIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dash-trend-grad" x1="3" y1="5" x2="21" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a855f7" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
      </defs>
      <path
        d="M3.5 18.5h17"
        stroke="url(#dash-trend-grad)"
        strokeOpacity="0.38"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="m4 15 4.8-4.8 3.6 3.2L20 6"
        stroke="url(#dash-trend-grad)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.8 6H20v4.2"
        stroke="url(#dash-trend-grad)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

import React from 'react';

export default function BrandMark({ size, animateOnEntry = true, continuous = false }) {
  const animClass = continuous
    ? ' brand-mark-continuous'
    : animateOnEntry
      ? ' brand-mark-entry'
      : '';

  return (
    <span
      className={`navbar-energy-mark${animClass}`}
      style={size ? { width: size, height: size } : undefined}
      role="img"
      aria-label="Kaal Quant energy logo"
    >
      <span className="navbar-halo-plane" aria-hidden="true">
        <span className="navbar-halo-ring" />
      </span>
      <svg className="navbar-energy-bolt" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M 39 10 L 14 37 L 31 37 L 24 62 L 52 30 L 35 30 Z" fill="currentColor" />
      </svg>
    </span>
  );
}

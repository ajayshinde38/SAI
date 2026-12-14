import React from 'react';
import BrandMark from './BrandMark';

export default function KaalQuantLogo({ size = 148, compact = false }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 6 : 8,
        textAlign: 'center',
      }}
    >
      <BrandMark size={size} continuous />
      <span
        style={{
          fontFamily: 'Poppins, Inter, system-ui, sans-serif',
          fontSize: compact ? 'clamp(22px, 3.8vw, 28px)' : 'clamp(28px, 4.5vw, 36px)',
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          background: 'linear-gradient(135deg, #ffffff 0%, #bae6fd 55%, #c4b5fd 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          filter: 'drop-shadow(0 0 12px rgba(125, 211, 252, 0.28))',
          lineHeight: 1.05,
        }}
      >
        Kaal Quant
      </span>
    </div>
  );
}

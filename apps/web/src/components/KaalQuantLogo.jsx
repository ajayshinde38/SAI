import React from 'react';
import BrandMark from './BrandMark';

export default function KaalQuantLogo({ size = 56, compact = false }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: compact ? 8 : 12,
        textAlign: 'center',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: compact ? 14 : 18,
        }}
      >
        <BrandMark size={size} continuous />
        <span
          style={{
            fontFamily: 'Poppins, Inter, system-ui, sans-serif',
            fontSize: compact ? 'clamp(24px, 4.5vw, 32px)' : 'clamp(28px, 5vw, 42px)',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            background: 'linear-gradient(135deg, #ffffff 0%, #bae6fd 55%, #c4b5fd 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1.1,
            whiteSpace: 'nowrap',
          }}
        >
          Kaal Quant
        </span>
      </div>
      <p
        style={{
          margin: 0,
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: compact ? 12 : 14,
          fontWeight: 500,
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color: 'rgba(186, 230, 253, 0.78)',
        }}
      >
        Consciousness Computing via Spiritual AI
      </p>
    </div>
  );
}

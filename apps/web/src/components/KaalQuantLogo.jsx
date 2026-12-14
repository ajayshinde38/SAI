import React from 'react';
import BrandMark from './BrandMark';

export default function KaalQuantLogo({ size = 148, compact = false, subtitle }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 6 : 8,
        textAlign: 'center',
      }}
    >
      <BrandMark size={size} continuous />
      <div
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <span
          style={{
            fontFamily: 'Poppins, Inter, system-ui, sans-serif',
            fontSize: compact ? 'clamp(22px, 3.8vw, 28px)' : 'clamp(28px, 4.5vw, 36px)',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#ffffff',
            filter: 'drop-shadow(0 0 10px rgba(255, 255, 255, 0.22))',
            lineHeight: 1.05,
            whiteSpace: 'nowrap',
          }}
        >
          Kaal Quant
        </span>
        {subtitle && (
          <p
            style={{
              margin: 0,
              width: 0,
              minWidth: '100%',
              textAlign: 'center',
              fontFamily: 'Inter, system-ui, sans-serif',
              fontSize: 10.5,
              fontWeight: 500,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              lineHeight: 1.35,
              color: 'rgba(186, 230, 253, 0.65)',
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

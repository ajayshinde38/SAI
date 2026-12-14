import React from 'react';
import BrandMark from './BrandMark';

export default function KaalQuantLogo({ size = 188, compact = false, subtitle }) {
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
            fontSize: compact ? 'clamp(22px, 3.8vw, 28px)' : 'clamp(36px, 6.2vw, 54px)',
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
              textAlign: 'center',
              fontFamily: 'Inter, system-ui, sans-serif',
              fontSize: 'clamp(9.5px, 1.4vw, 11.5px)',
              fontWeight: 500,
              letterSpacing: '0.13em',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              lineHeight: 1.35,
              color: 'rgba(186, 230, 253, 0.72)',
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

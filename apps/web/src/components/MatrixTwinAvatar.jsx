import React, { useState } from 'react';

const getFilterClass = (filterMode) => {
  switch (filterMode) {
    case 'dramatic':
      return 'filter-bw-dramatic';
    case 'ethereal':
      return 'filter-bw-ethereal';
    case 'mystic':
      return 'filter-bw-mystic';
    default:
      return 'grayscale';
  }
};

export default function MatrixTwinAvatar({
  avatarUrl,
  alt,
  filterMode,
  auraIntensity = 85,
  sizeClass = 'w-20 h-20 rounded-2xl',
  compact = false,
}) {
  const [failedUrl, setFailedUrl] = useState(null);
  const hasPhoto = Boolean(avatarUrl && avatarUrl !== failedUrl && avatarUrl !== '/icons/twin-icon.png');
  return (
    <div
      className={`relative ${sizeClass} overflow-hidden border bg-black flex-shrink-0`}
      style={{
        borderColor: 'rgba(0, 255, 65, 0.72)',
        boxShadow: compact ? '0 0 5px rgba(0, 255, 65, 0.3)' :
          '0 0 22px rgba(0, 255, 65, 0.35), inset 0 0 16px rgba(0, 255, 65, 0.3)',
      }}
    >
      {hasPhoto ? (
        <>
          <img
            src={avatarUrl}
            alt={alt}
            onError={() => setFailedUrl(avatarUrl)}
            className={`w-full h-full object-cover ${getFilterClass(filterMode)}`}
            style={{
              filter:
                'grayscale(100%) contrast(1.42) brightness(0.96) sepia(1) hue-rotate(72deg) saturate(1.9)',
            }}
          />

          {/* Matrix film scanlines & green phosphor vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(0, 255, 65, 0.14) 0px, rgba(0, 255, 65, 0.14) 1px, transparent 1px, transparent 3px)',
              boxShadow: 'inset 0 0 18px rgba(0, 12, 4, 0.85)',
            }}
          />

          {/* Subtle falling Matrix digital rain */}
          {!compact && <div
            className="matrix-rain-layer absolute inset-0 pointer-events-none overflow-hidden"
            style={{
              opacity: 0.28,
              mixBlendMode: 'screen',
              fontFamily: 'monospace',
              fontSize: '7px',
              lineHeight: '8px',
              color: '#00ff41',
              letterSpacing: '3px',
              animation: 'matrix-rain-fall 5s linear infinite',
              userSelect: 'none',
            }}
            aria-hidden="true"
          >
            <div>0 1 ｱ 9 ｳ 0 1 ｶ 7</div>
            <div>1 0 ｷ 4 ｴ 1 0 ｵ 2</div>
            <div>9 ｲ 0 1 ｱ 8 ｳ 0 1</div>
            <div>0 1 ｵ 3 ｶ 0 1 ｷ 5</div>
            <div>1 ｳ 0 1 9 ｲ 0 1 ｱ</div>
            <div>7 0 ｴ 1 0 ｷ 4 1 0</div>
            <div>0 1 ｱ 9 ｳ 0 1 ｶ 7</div>
            <div>1 0 ｷ 4 ｴ 1 0 ｵ 2</div>
            <div>9 ｲ 0 1 ｱ 8 ｳ 0 1</div>
            <div>0 1 ｵ 3 ｶ 0 1 ｷ 5</div>
          </div>}
        </>
      ) : (
        <img src="/icons/twin-icon.png" alt={alt || 'Digital Twin'} className="w-full h-full object-contain" />
      )}
      <div
        className={`absolute inset-0 border-2 border-emerald-400/60 pointer-events-none ${sizeClass.includes('rounded-full') ? 'rounded-full' : 'rounded-2xl'
          }`}
        style={{ opacity: auraIntensity / 100 }}
      />
    </div>
  );
}


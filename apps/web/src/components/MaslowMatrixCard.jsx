import React, { useState } from 'react';
import { MASLOW_LEVEL_DEFINITIONS, maslowFactorKey } from '@sai/shared';

export default function MaslowMatrixCard({ maslow8, maslowFactors }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const levels = [...MASLOW_LEVEL_DEFINITIONS].reverse();
  const selected = levels.find((level) => level.key === selectedKey);
  return (
    <div className="w-full rounded-2xl bg-black/30 border border-white/10 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-sm font-bold text-white">Eight levels of human needs</h2>
        <span className="text-[10px] text-white/50">Tap a level for factor scores</span>
      </div>
      <div className="flex flex-col gap-1">
        {levels.map((level, index) => {
          const metric = maslow8?.[level.key];
          const hasEvidence = metric?.confidence > 10;
          const isSelected = selectedKey === level.key;
          const topHalf = index / 8 * 50;
          const bottomHalf = (index + 1) / 8 * 50;
          return (
            <React.Fragment key={level.key}>
              {index === 4 && <p className="text-[9px] text-white/45 uppercase tracking-widest text-right border-t border-white/15 pt-2 mt-1">Deficiency needs</p>}
              {index === 0 && <p className="text-[9px] text-white/45 uppercase tracking-widest text-right mb-1">Growth needs</p>}
              <button type="button" aria-expanded={isSelected}
                aria-label={`${level.label}: ${hasEvidence ? `${metric.score}%` : 'not enough evidence'}, inspect factors`}
                onClick={() => setSelectedKey(isSelected ? null : level.key)}
                className="grid grid-cols-[23%_1fr] gap-3 text-left cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-cyan-300 hover:bg-white/5 transition-colors"
                style={{ backgroundColor: isSelected ? `${level.color}12` : undefined }}>
                <div className="self-stretch min-h-16" style={{
                  background: level.color,
                  clipPath: `polygon(${50 - topHalf}% 0, ${50 + topHalf}% 0, ${50 + bottomHalf}% 100%, ${50 - bottomHalf}% 100%)`,
                  opacity: isSelected ? 1 : 0.75,
                }} />
                <div className="py-2 pr-2 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold" style={{ color: level.color }}>{level.label}</span>
                    <span className="text-sm font-bold text-white tabular-nums shrink-0">{hasEvidence ? `${metric.score}%` : '—'}</span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-white/65 leading-relaxed mt-1">{level.factors.join(' · ')}</p>
                  <div className="h-1 rounded-full bg-white/10 mt-2 overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: hasEvidence ? `${metric.score}%` : '0%', backgroundColor: level.color }} />
                  </div>
                  <p className="text-[9px] text-white/40 mt-1">{hasEvidence ? `${metric.confidence}% confidence` : 'Not enough evidence yet'}</p>
                </div>
              </button>
            </React.Fragment>
          );
        })}
      </div>
      {selected && (
        <div className="mt-4 rounded-xl bg-white/5 border border-white/10 p-3" aria-live="polite">
          <h3 className="text-sm text-white font-bold mb-2">{selected.label} · Factor scores</h3>
          {!maslowFactors && <p className="text-xs text-white/55 mb-3">Run Instant AI Analysis to add factor scores to this earlier reading.</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {selected.factors.map((label) => {
              const metric = maslowFactors?.[selected.key]?.[maslowFactorKey(label)];
              return (
                <div key={label} className="flex items-center justify-between gap-2 bg-black/25 rounded-lg p-2 text-xs">
                  <span className="text-white/80">{label}</span>
                  <span className="text-cyan-200 tabular-nums">{metric?.confidence > 10 ? `${metric.score}% · ${metric.confidence}% conf` : 'Not discussed'}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <p className="text-[10px] text-white/40 mt-4">Scores reflect needs discussed in your conversation. Unmentioned factors stay unknown; the levels are not a fixed ladder.</p>
    </div>
  );
}

import React from 'react';
import { MASLOW_LEVEL_DEFINITIONS, maslowFactorKey } from '@sai/shared';
import { summarizeMaslowDominance } from '../utils/maslowSummary';

export default function MaslowMatrixCard({ maslow8, maslowFactors }) {
  const summary = summarizeMaslowDominance(maslow8, maslowFactors);
  const need = summary.mostConfidentNeed;
  const definition = MASLOW_LEVEL_DEFINITIONS.find((level) => level.key === need?.key);
  const factors = definition?.factors.filter((label) => {
    const metric = maslowFactors?.[need.key]?.[maslowFactorKey(label)];
    return metric && Number.isFinite(metric.score) && Number.isFinite(metric.confidence) && metric.confidence > 10;
  }) ?? [];

  return (
    <div className="w-full rounded-2xl bg-black/30 border border-white/10 p-4" aria-live="polite">
      <h2 className="text-xs font-bold text-white mb-3">Maslow’s hierarchy of needs</h2>
      <div className="grid grid-cols-[36%_1fr] gap-3 mb-4">
        <svg viewBox="0 0 240 320" className="w-full h-80 overflow-visible" preserveAspectRatio="none" role="img" aria-label={`Eight-level Maslow triangle${need ? `, ${need.label} highlighted` : ', no need highlighted'}`}>
          {[...MASLOW_LEVEL_DEFINITIONS].reverse().map((level, index) => {
            const top = index * 40;
            const bottom = (index + 1) * 40;
            const active = need?.key === level.key;
            return <polygon key={level.key} data-need={level.key} data-highlighted={active}
              points={`${120 - top * .375},${top} ${120 + top * .375},${top} ${120 + bottom * .375},${bottom} ${120 - bottom * .375},${bottom}`}
              fill={level.color} fillOpacity={active ? 1 : 0.62}
              stroke={active ? '#fff' : '#0d0a21'} strokeWidth={active ? 2 : 1}
              style={active ? { filter: `drop-shadow(0 0 6px ${level.color}88)` } : undefined}>
              <title>{`${level.label}${active ? ' · Best-supported need' : ' · Framework level'}`}</title>
            </polygon>;
          })}
        </svg>
        <div className="flex flex-col h-80">
          {[...MASLOW_LEVEL_DEFINITIONS].reverse().map((level, index) => {
            const active = need?.key === level.key;
            return <div key={level.key} className="h-10 flex flex-col justify-center px-2 rounded-lg min-w-0"
              style={{ backgroundColor: active ? `${level.color}20` : undefined, borderTop: index === 4 ? '1px solid #ffffff20' : undefined }}>
              <span className="text-[10px] sm:text-xs font-bold truncate" style={{ color: active ? level.color : '#ffffffdc' }}>{level.label}</span>
              {(active || index === 0 || index === 4) && <span className="text-[9px] text-white/70">{active ? '● Best-supported need · ' : ''}{index < 4 ? 'Growth needs' : 'Deficiency needs'}</span>}
            </div>;
          })}
        </div>
      </div>
      {need ? (
        <div className="rounded-xl border p-4" style={{ borderColor: `${need.color}55`, backgroundColor: `${need.color}12` }}>
          <p className="text-[10px] uppercase tracking-wider font-semibold text-white/60 mb-2">
            {summary.dominantDomain === 'growth' ? 'Growth needs' : 'Deficiency needs'}
          </p>
          <div className="flex justify-between items-start gap-3">
            <h3 className="text-lg font-bold" style={{ color: need.color }}>{need.label}</h3>
            <span className="text-xs text-white/80 shrink-0">{need.confidence <= 10 ? 'Limited evidence · ' : ''}{Math.round(need.confidence)}% confidence</span>
          </div>
          <div className="mt-4 flex justify-between text-xs text-white/70">
            <span>Estimate from {factors.length ? 'discussed factors' : 'conversation'}</span>
            <span>{Math.round(need.score)} / 100</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${need.score}%`, backgroundColor: need.color }} />
          </div>
          {factors.length > 0 && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <h4 className="text-xs text-white/70 mb-2">Factors discussed</h4>
              <p className="text-[11px] text-white/50 mb-2">{factors.length} of {definition.factors.length} factors discussed. Other factors remain unknown; limited coverage keeps overall confidence low.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {factors.map((label) => {
                  const metric = maslowFactors[need.key][maslowFactorKey(label)];
                  return <div key={label} className="flex justify-between gap-2 text-[11px] bg-black/20 rounded-lg p-2">
                    <span className="text-white/80">{label}</span>
                    <span className="text-white/60">{Math.round(metric.score)}/100 · {Math.round(metric.confidence)}% conf</span>
                  </div>;
                })}
              </div>
            </div>
          )}
          <p className="text-[10px] text-white/50 mt-4">
            Selected by confidence in the conversational evidence, not by the highest satisfaction score.
          </p>
        </div>
      ) : (
        <p className="text-xs text-white/60">Not enough conversational evidence to highlight a need yet. Continue chatting and run Instant Analysis.</p>
      )}
      <p className="text-[10px] text-white/40 mt-3">
        All eight levels show the framework. Only the best-supported need is highlighted; other levels have no implied score. This is a conversation estimate.
      </p>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { HudIconBadge, TrendIcon } from './DashboardIcons';

function formatReadingDate(iso, withTime = false) {
  const date = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (!Number.isFinite(date.getTime())) return iso;
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', ...(withTime && iso.length > 10 ? { hour: '2-digit', minute: '2-digit' } : {}) });
}

export default function TelemetryTrendCard({ range, onRangeChange, points = [], loading, error, onRetry }) {
  const [selected, setSelected] = useState(null);
  const chart = useMemo(() => {
    const readings = points.filter((point) => Number.isFinite(point.lifeScore) && Number.isFinite(point.energy) && Number.isFinite(Date.parse(point.date)))
      .slice().sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    const times = readings.map((point) => Date.parse(point.date));
    const span = times.length ? times[times.length - 1] - times[0] : 0;
    const y = (value) => 125 - Math.max(0, Math.min(100, value)) * 1.1;
    const coords = readings.map((point, index) => ({
      ...point, x: span ? 32 + (times[index] - times[0]) / span * 288 : 176,
      lifeY: y(point.lifeScore), energyY: y(point.energy),
    }));
    const path = (key) => coords.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point[key]}`).join(' ');
    return { coords, y, lifePath: path('lifeY'), energyPath: path('energyY') };
  }, [points]);
  const reading = chart.coords[Math.min(selected ?? chart.coords.length - 1, chart.coords.length - 1)];
  return (
    <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-5 sm:p-6 rounded-3xl border border-white/10 shadow-xl flex flex-col gap-3">
      <div className="flex items-center justify-between flex-wrap gap-2 border-b border-white/10 pb-2">
        <h3 className="text-xs font-extrabold text-white uppercase tracking-widest flex items-center gap-2.5">
          <HudIconBadge>
            <TrendIcon className="w-5 h-5" />
          </HudIconBadge>
          <span>Trend</span>
        </h3>
        <div className="flex bg-black/40 p-0.5 rounded-full border border-white/10">
          {[{ value: '7d', label: 'Weekly (7 days)' }, { value: '30d', label: 'Monthly (30 days)' }, { value: '90d', label: 'Quarterly (90 days)' }].map(({ value, label }) => <button key={value} type="button" aria-pressed={range === value} onClick={() => { setSelected(null); onRangeChange(value); }}
            className={`px-2.5 py-1 text-[10px] font-bold rounded-full cursor-pointer ${range === value ? 'bg-purple-600 text-white' : 'text-white/60 hover:text-white'}`}>{label}</button>)}
        </div>
      </div>
      {loading ? <div className="h-40 rounded-xl bg-white/5 animate-pulse" /> : !reading && error ? (
        <div className="text-xs text-amber-200 py-4">Could not load your trend. <button className="underline cursor-pointer" onClick={onRetry}>Try again</button></div>
      ) : !reading ? <p className="text-xs text-white/55 py-5 text-center">No readings in this period. Analyze a conversation to start your trend.</p> : <>
        <div className="flex items-baseline justify-between gap-3 text-xs">
          <span className="text-white/60">{formatReadingDate(reading.date, true)}</span>
          <span className="text-white/40">{chart.coords.length} {chart.coords.length === 1 ? 'reading' : 'readings'}</span>
        </div>
        <div className="grid grid-cols-2 gap-3" aria-live="polite">
          <div className="rounded-xl bg-amber-400/5 border border-amber-400/15 p-3"><p className="text-[10px] text-amber-200">Life Score</p><p className="text-xl font-bold text-amber-300 tabular-nums">{reading.lifeScore}<span className="text-xs text-white/35"> / 100</span></p></div>
          <div className="rounded-xl bg-sky-400/5 border border-sky-400/15 p-3"><p className="text-[10px] text-sky-200">Energy</p><p className="text-xl font-bold text-sky-300 tabular-nums">{reading.energy}<span className="text-xs text-white/35"> / 100</span></p></div>
        </div>
        <svg viewBox="0 0 340 145" className="w-full" aria-label="Life Score and Energy analysis history">
          {[0, 50, 100].map((value) => <g key={value}><line x1={32} x2={320} y1={chart.y(value)} y2={chart.y(value)} stroke="white" strokeOpacity={0.08} strokeDasharray="3 4" /><text x={23} y={chart.y(value) + 3} textAnchor="end" fontSize={9} fill="#ffffff65">{value}</text></g>)}
          {chart.coords.length > 1 && <><path d={chart.energyPath} fill="none" stroke="#38bdf8" strokeWidth={2} /><path d={chart.lifePath} fill="none" stroke="#fbbf24" strokeWidth={2} /></>}
          {chart.coords.map((point, index) => <g key={`${point.date}-${index}`} role="button" tabIndex={0} aria-label={`${formatReadingDate(point.date, true)}: Life Score ${point.lifeScore}, Energy ${point.energy}`}
            onMouseEnter={() => setSelected(index)} onFocus={() => setSelected(index)} onClick={() => setSelected(index)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(index); } }} className="cursor-pointer outline-none focus-visible:[&>circle]:stroke-white">
            <title>{formatReadingDate(point.date, true)} · Life Score {point.lifeScore} · Energy {point.energy}</title>
            <circle cx={point.x} cy={point.energyY} r={4} fill="#38bdf8" stroke="#0d0a21" strokeWidth={1.5} />
            <circle cx={point.x} cy={point.lifeY} r={4} fill="#fbbf24" stroke="#0d0a21" strokeWidth={1.5} />
            <rect x={point.x - 8} y={10} width={16} height={120} fill="transparent" />
          </g>)}
        </svg>
        <div className="flex justify-between text-[10px] text-white/45"><span>{formatReadingDate(chart.coords[0].date, true)}</span>{chart.coords.length > 1 && <span>{formatReadingDate(chart.coords[chart.coords.length - 1].date, true)}</span>}</div>
        <p className="text-[11px] text-white/55">{chart.coords.length === 1 ? 'Your first reading. The next analysis will add a point so you can see change.' : 'Each point is a completed analysis, including updates made on the same day. Tap a point to inspect it.'}</p>
      </>}
    </div>
  );
}

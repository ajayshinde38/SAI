import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CHAKRA_DEFINITIONS, CHAKRA_IDS } from '@sai/shared';
import soulMatrixImg from '../assets/soulmatrix.png';
import AuroraBackground from '../components/AuroraBackground';
import { ApiClientError, apiClient } from '../lib/api';

const MASLOW_LEVELS = [
  {
    key: 'physiological',
    label: 'Physiological',
    shortLabel: 'Physiological',
    subKeys: [{ key: 'physiological', label: 'Physiological' }],
  },
  {
    key: 'safety_order',
    label: 'Safety & Order',
    shortLabel: 'Safety & Order',
    subKeys: [{ key: 'safety', label: 'Safety' }],
  },
  {
    key: 'belonging',
    label: 'Belonging',
    shortLabel: 'Belonging',
    subKeys: [{ key: 'belonging_love', label: 'Belonging & Love' }],
  },
  {
    key: 'self_esteem',
    label: 'Self-Esteem',
    shortLabel: 'Self-Esteem',
    subKeys: [{ key: 'esteem', label: 'Esteem' }],
  },
  {
    key: 'actualization',
    label: 'Actualization',
    shortLabel: 'Actualization',
    subKeys: [
      { key: 'cognitive', label: 'Cognitive' },
      { key: 'aesthetic', label: 'Aesthetic' },
      { key: 'self_actualization', label: 'Self-Actualization' },
      { key: 'transcendence', label: 'Transcendence' },
    ],
  },
];

const CHAKRA_NODE_LAYOUT = [
  { key: 'crown', cyPercent: 21 },
  { key: 'third_eye', cyPercent: 29 },
  { key: 'throat', cyPercent: 37 },
  { key: 'heart', cyPercent: 47 },
  { key: 'solar_plexus', cyPercent: 57 },
  { key: 'sacral', cyPercent: 66 },
  { key: 'root', cyPercent: 74 },
];

const WORLD_METRICS = [
  { key: 'business', label: 'Business', color: '#f87171' },
  { key: 'family', label: 'Family', color: '#fde047' },
  { key: 'friend', label: 'Friend', color: '#4ade80' },
];

function pickRecommendedChakra(snapshot) {
  if (!snapshot?.chakras) return 'heart';
  const weak = snapshot.chakras.weakChakras;
  if (Array.isArray(weak) && weak.length > 0) {
    return weak[0];
  }
  const confident = CHAKRA_IDS.map((id) => ({
    id,
    score: snapshot.chakras[id]?.score ?? 50,
    confidence: snapshot.chakras[id]?.confidence ?? 0,
  })).filter((c) => c.confidence >= 40);

  if (confident.length > 0) {
    confident.sort((a, b) => a.score - b.score);
    return confident[0].id;
  }
  return 'heart';
}

function formatAsOf(iso) {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return null;
  }
}

function MaslowPyramidCard({ maslow5, maslow8 }) {
  const [selectedKey, setSelectedKey] = useState(null);

  const rows = useMemo(() => {
    return MASLOW_LEVELS.map((item) => {
      const metric = maslow5?.[item.key];
      const value = metric ? Math.max(0, Math.min(100, metric.score)) : 0;
      const confidence = metric ? metric.confidence : 0;
      return { ...item, value, confidence };
    });
  }, [maslow5]);

  const selectedRow = rows.find((r) => r.key === selectedKey) ?? null;

  return (
    <div className="flex flex-col items-center w-full pt-4 gap-3">
      <div
        className="relative w-full rounded-2xl p-4 sm:p-5 flex flex-col items-center justify-between"
        style={{
          background: 'linear-gradient(160deg, rgba(16,10,36,0.95) 0%, rgba(10,6,26,0.98) 100%)',
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.4)',
          backdropFilter: 'blur(16px)',
        }}
      >
        <div className="relative w-full aspect-[1.75/1] -mt-5">
          <svg
            viewBox="0 0 200 150"
            className="w-full h-full overflow-visible"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Consciousness Awareness Pyramid"
          >
            <defs>
              <linearGradient id="aesthetic-bar-fill" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#9333ea" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#c084fc" stopOpacity="0.9" />
              </linearGradient>
            </defs>
            <polygon
              points="100,4 178,138 22,138"
              fill="rgba(18, 12, 40, 0.4)"
              stroke="rgba(167, 139, 250, 0.35)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <line
              x1="100"
              y1="4"
              x2="100"
              y2="138"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="0.8"
              strokeDasharray="2 3"
            />
            {rows.map((row, idx) => {
              const y = 115 - idx * 24;
              const halfW = 68 * (1 - idx * 0.17);
              const x = 100 - halfW;
              const fullW = halfW * 2;
              const fillW = (row.value / 100) * fullW;
              const isSelected = selectedKey === row.key;

              return (
                <g
                  key={row.key}
                  role="button"
                  tabIndex={0}
                  aria-label={`${row.label}: ${row.value}%`}
                  onClick={() => setSelectedKey((prev) => (prev === row.key ? null : row.key))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedKey((prev) => (prev === row.key ? null : row.key));
                    }
                  }}
                  className="cursor-pointer outline-none"
                >
                  <rect
                    x={x}
                    y={y}
                    width={fullW}
                    height={16}
                    rx={3}
                    fill="rgba(255, 255, 255, 0.05)"
                    stroke={isSelected ? 'rgba(34, 211, 238, 0.85)' : 'rgba(255, 255, 255, 0.08)'}
                    strokeWidth={isSelected ? '1.1' : '0.6'}
                  />
                  <motion.rect
                    x={x}
                    y={y}
                    width={fillW}
                    height={16}
                    rx={3}
                    fill="url(#aesthetic-bar-fill)"
                    initial={{ width: 0 }}
                    animate={{ width: fillW }}
                    transition={{ duration: 0.7, delay: (4 - idx) * 0.08, ease: 'easeOut' }}
                  />
                  <text
                    x={100}
                    y={y + 11}
                    textAnchor="middle"
                    fontSize={fullW < 60 ? '7.5' : '8.5'}
                    fontWeight="600"
                    fill="rgba(240, 245, 255, 0.92)"
                    fontFamily="Inter, sans-serif"
                    style={{ pointerEvents: 'none' }}
                  >
                    {row.shortLabel} · {row.value}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <p className="text-[11px] text-white/55 mt-1">Tap a pyramid level to inspect details</p>
      </div>

      {selectedRow && (
        <div className="w-full rounded-2xl bg-black/45 border border-purple-400/25 p-4 text-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">{selectedRow.label}</span>
            <span className="text-purple-300 font-mono">
              {selectedRow.value}% · conf {selectedRow.confidence}%
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {selectedRow.subKeys.map((sub) => {
              const m = maslow8?.[sub.key];
              return (
                <div
                  key={sub.key}
                  className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/5 border border-white/5"
                >
                  <span className="text-white/80">{sub.label}</span>
                  <span className="font-mono text-cyan-300">
                    {m ? `${m.score}% (c:${m.confidence}%)` : '--'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function UniversalEnergyCard({ chakras, onHealChakra }) {
  const [selectedChakraId, setSelectedChakraId] = useState(null);
  const weakSet = useMemo(() => new Set(chakras?.weakChakras ?? []), [chakras?.weakChakras]);

  const selectedDef = selectedChakraId ? CHAKRA_DEFINITIONS[selectedChakraId] : null;
  const selectedMetric = selectedChakraId ? chakras?.[selectedChakraId] : null;

  return (
    <div className="flex flex-col items-center w-full gap-3">
      <div
        className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-card shadow-2xl flex flex-col items-center justify-center group"
        style={{
          background: 'linear-gradient(160deg, #070314 0%, #15082e 100%)',
          boxShadow: '0 0 35px rgba(139,92,246,0.15)',
        }}
      >
        <div className="relative w-full aspect-[4/3] overflow-hidden flex items-center justify-center">
          <img
            src={soulMatrixImg}
            alt="Soul Matrix Energy Figure"
            className="w-full h-full object-contain object-center transition-transform duration-700 ease-out group-hover:scale-105"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at center, transparent 40%, rgba(7,3,20,0.65) 100%)',
            }}
          />
          <svg
            viewBox="0 0 200 150"
            className="absolute inset-0 w-full h-full pointer-events-none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Universal Energy Chakra Nodes"
          >
            <defs>
              <filter id="chakra-node-glow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {CHAKRA_NODE_LAYOUT.map((node) => {
              const def = CHAKRA_DEFINITIONS[node.key];
              const metric = chakras?.[node.key];
              const score = metric?.score ?? 50;
              const isWeak = weakSet.has(node.key);
              const isSelected = selectedChakraId === node.key;
              const ratio = Math.max(0, Math.min(100, Number(score) || 0)) / 100;
              const radius = Number(3.5 + ratio * 2) || 3.5;
              const cy = Number((node.cyPercent / 100) * 150) || 50;
              const opacity = Number(0.55 + ratio * 0.45) || 0.55;

              return (
                <g
                  key={node.key}
                  role="button"
                  tabIndex={0}
                  aria-label={`${def.name}: ${score}%${isWeak ? ' (focus)' : ''}`}
                  onClick={() =>
                    setSelectedChakraId((prev) => (prev === node.key ? null : node.key))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedChakraId((prev) => (prev === node.key ? null : node.key));
                    }
                  }}
                  className="pointer-events-auto cursor-pointer outline-none"
                >
                  <motion.circle
                    cx={100}
                    cy={cy}
                    r={String(radius + (isWeak ? 4.5 : 3))}
                    fill="transparent"
                    stroke={isWeak ? '#f43f5e' : def.glowColor}
                    strokeWidth={isWeak ? 1.8 : 1.1}
                    strokeOpacity={isWeak ? 0.85 : opacity * 0.55}
                    animate={{
                      r: [
                        String(radius + 2),
                        String(radius + (isWeak ? 8.5 : 5.5)),
                        String(radius + 2),
                      ],
                      strokeOpacity: isWeak
                        ? [0.45, 0.95, 0.45]
                        : [opacity * 0.3, opacity * 0.75, opacity * 0.3],
                    }}
                    transition={{
                      duration: isWeak ? 1.4 : 2.3 + (1 - ratio) * 0.7,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                  {isSelected && (
                    <circle
                      cx={100}
                      cy={cy}
                      r={radius + 6.5}
                      fill="transparent"
                      stroke="#ffffff"
                      strokeWidth={1.1}
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle
                    cx={100}
                    cy={cy}
                    r={radius}
                    fill={def.glowColor}
                    fillOpacity={opacity}
                    filter="url(#chakra-node-glow)"
                  />
                  <circle cx={100} cy={cy} r={10} fill="transparent" />
                </g>
              );
            })}
          </svg>
        </div>

        <p className="py-3 text-center text-xs font-semibold tracking-[0.3em] text-cyan-400/90 uppercase border-t border-white/5 w-full bg-black/40 backdrop-blur-md">
          UNIVERSAL ENERGY
        </p>
      </div>

      {selectedDef && (
        <div className="w-full rounded-2xl bg-black/50 border border-white/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: selectedDef.glowColor }}
              />
              <span className="font-bold text-white text-sm">
                {selectedDef.name} ({selectedDef.sanskrit})
              </span>
              {weakSet.has(selectedDef.id) && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30 text-[10px] font-semibold">
                  Focus area
                </span>
              )}
            </div>
            <p className="text-white/70">Theme: {selectedDef.themes.join(', ')}</p>
            <p className="text-cyan-300 font-mono">
              Score: {selectedMetric?.score ?? 50}% · Confidence: {selectedMetric?.confidence ?? 0}%
            </p>
          </div>
          <button
            type="button"
            onClick={() => onHealChakra(selectedDef.id)}
            className="px-4 py-2 rounded-xl bg-purple-600/80 hover:bg-purple-500 text-white font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            Heal this chakra →
          </button>
        </div>
      )}
    </div>
  );
}

function MyWorldBars({ world }) {
  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <h3 className="text-xs font-extrabold text-white uppercase tracking-widest font-['Poppins'] flex items-center gap-2">
          <span>🌐</span> My World
        </h3>
        <span className="text-[10px] text-cyan-300 font-mono">Reflective Telemetry</span>
      </div>

      <div className="flex flex-col gap-3">
        {WORLD_METRICS.map((item) => {
          const metric = world?.[item.key];
          const val = metric ? Math.max(0, Math.min(100, metric.score)) : 0;
          const conf = metric?.confidence ?? 0;

          return (
            <div key={item.key} className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300 font-medium">{item.label}</span>
                <span className="font-bold font-mono" style={{ color: item.color }}>
                  {metric ? `${val}%` : '--'}{' '}
                  {metric && <span className="text-[10px] text-white/45">({conf}% conf)</span>}
                </span>
              </div>
              <div className="relative flex items-center h-2.5 bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: item.color,
                    boxShadow: `0 0 12px ${item.color}a0`,
                  }}
                  initial={{ width: 0 }}
                  animate={{ width: `${val}%` }}
                  transition={{ duration: 0.7 }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function KarmaRatingsCard({ karma, growth }) {
  const metrics = [
    { label: 'Truth (T)', metric: karma?.truth, color: '#38bdf8' },
    { label: 'Consciousness (C)', metric: karma?.consciousness, color: '#c084fc' },
    { label: 'Energy (E)', metric: karma?.energy, color: '#4ade80' },
  ];

  const growthItems = [
    { label: 'Collective Intel.', val: growth?.collectiveIntelligence?.score },
    { label: 'Global Awareness', val: growth?.globalConsciousness?.score },
    { label: 'Balanced Thinking', val: growth?.balancedThinking?.score },
  ];

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <h3 className="text-xs font-extrabold text-white uppercase tracking-widest font-['Poppins'] flex items-center gap-2">
          <span>✨</span> Platform Karma Rating
        </h3>
        <span className="text-[10px] text-purple-300 font-mono">Computed Metrics</span>
      </div>

      <div className="flex flex-col gap-3">
        {metrics.map((m, idx) => {
          const val = m.metric ? Math.max(0, Math.min(100, m.metric.score)) : 0;
          const conf = m.metric?.confidence ?? 0;
          return (
            <div key={m.label} className="flex flex-col gap-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300 font-medium">{m.label}</span>
                <span className="font-bold font-mono" style={{ color: m.color }}>
                  {m.metric ? `${val}%` : '--'}{' '}
                  {m.metric && <span className="text-[10px] text-white/45">({conf}% conf)</span>}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: m.color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${val}%` }}
                  transition={{ duration: 0.8, delay: idx * 0.1 }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {growth && (
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
          {growthItems.map((g) => (
            <div
              key={g.label}
              className="rounded-xl bg-white/5 border border-white/5 px-2.5 py-2 text-center"
            >
              <div className="text-[10px] text-white/55 truncate">{g.label}</div>
              <div className="text-xs font-mono font-bold text-white/90 mt-0.5">
                {typeof g.val === 'number' ? `${g.val}%` : '--'}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TelemetryTrendCard({ range, onRangeChange, points, loading }) {
  const pathData = useMemo(() => {
    if (!points || points.length === 0) return null;
    const width = 260;
    const height = 74;
    const padX = 8;
    const padY = 8;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const toCoords = (selector) =>
      points.map((pt, idx) => {
        const x =
          points.length === 1 ? width / 2 : padX + (idx / (points.length - 1)) * innerW;
        const val = Math.max(0, Math.min(100, selector(pt)));
        const y = padY + innerH - (val / 100) * innerH;
        return { x, y, val, date: pt.date };
      });

    const lifePts = toCoords((p) => p.lifeScore);
    const energyPts = toCoords((p) => p.energy);
    const toPath = (coords) =>
      coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

    return {
      width,
      height,
      lifePts,
      lifePath: toPath(lifePts),
      energyPath: toPath(energyPts),
    };
  }, [points]);

  return (
    <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 rounded-3xl border border-white/10 shadow-xl flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <h3 className="text-xs font-extrabold text-white uppercase tracking-widest font-['Poppins'] flex items-center gap-2">
          <span>📈</span> Trend
        </h3>
        <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-full border border-white/10">
          {(['7d', '30d', '90d']).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRangeChange(r)}
              className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase cursor-pointer transition-colors ${
                range === r ? 'bg-purple-600 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-20 rounded-xl bg-white/5 animate-pulse" />
      ) : !pathData ? (
        <p className="text-xs text-white/55 py-4 text-center">
          No trend snapshots yet in this window.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <svg
            viewBox={`0 0 ${pathData.width} ${pathData.height}`}
            className="w-full h-20 overflow-visible"
            aria-label="Life Score and Energy trend chart"
          >
            <line
              x1="8"
              y1="37"
              x2="252"
              y2="37"
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="3 3"
            />
            {points.length > 1 && (
              <>
                <path
                  d={pathData.energyPath}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                  strokeOpacity="0.7"
                />
                <path d={pathData.lifePath} fill="none" stroke="#fbbf24" strokeWidth="2.2" />
              </>
            )}
            {pathData.lifePts.map((pt) => (
              <circle key={pt.date} cx={pt.x} cy={pt.y} r="3" fill="#fbbf24" />
            ))}
          </svg>
          <div className="flex items-center justify-between text-[10px] text-white/55">
            <span>{points[0]?.date}</span>
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-amber-400 inline-block" /> Life Score
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-sky-400 inline-block" /> Energy
              </span>
            </span>
            <span>{points[points.length - 1]?.date}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SoulMatrixPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [historyRange, setHistoryRange] = useState('30d');
  const [actionNotice, setActionNotice] = useState(null);
  const [analyzingTrigger, setAnalyzingTrigger] = useState(false);
  const [pollExpired, setPollExpired] = useState(false);
  const pollStartedAtRef = useRef(null);

  const activeTab = searchParams.get('view') === 'maslow' ? 'maslow' : 'chakra';
  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    next.set('view', tab);
    setSearchParams(next, { replace: true });
  };

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => apiClient.getMe(),
    staleTime: 60_000,
  });

  const latestQuery = useQuery({
    queryKey: ['telemetry', 'latest'],
    queryFn: () => apiClient.getTelemetryLatest(),
  });

  const historyQuery = useQuery({
    queryKey: ['telemetry', 'history', historyRange],
    queryFn: () => apiClient.getTelemetryHistory(historyRange),
  });

  const statusQuery = useQuery({
    queryKey: ['telemetry', 'status'],
    queryFn: () => apiClient.getTelemetryStatus(),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      const isPending = status === 'queued' || status === 'running';
      if (!isPending) {
        pollStartedAtRef.current = null;
        return false;
      }
      if (!pollStartedAtRef.current) {
        pollStartedAtRef.current = Date.now();
      }
      if (Date.now() - pollStartedAtRef.current >= 60_000) {
        return false;
      }
      return 3_000;
    },
  });

  const jobStatus = statusQuery.data?.status ?? 'idle';
  const isAnalyzing = jobStatus === 'queued' || jobStatus === 'running';
  const isDelayed = Boolean(statusQuery.data?.delayed) || jobStatus === 'failed';

  const prevJobStatusRef = useRef(jobStatus);
  useEffect(() => {
    const prev = prevJobStatusRef.current;
    prevJobStatusRef.current = jobStatus;
    if ((prev === 'queued' || prev === 'running') && jobStatus === 'done') {
      setPollExpired(false);
      void queryClient.invalidateQueries({ queryKey: ['telemetry', 'latest'] });
      void queryClient.invalidateQueries({ queryKey: ['telemetry', 'history'] });
    }
  }, [jobStatus, queryClient]);

  useEffect(() => {
    if (!isAnalyzing) {
      setPollExpired(false);
      return;
    }
    const timer = setTimeout(() => {
      setPollExpired(true);
    }, 60_000);
    return () => clearTimeout(timer);
  }, [isAnalyzing]);

  const handleInstantAnalyze = async () => {
    setActionNotice(null);
    setAnalyzingTrigger(true);
    try {
      const res = await apiClient.triggerInstantAnalysis();
      if (res.status === 'insufficient_data') {
        setActionNotice({
          tone: 'info',
          text: 'Chat for at least 3 turns in a session first so SAI has enough reflection to analyze.',
        });
      } else {
        pollStartedAtRef.current = Date.now();
        setPollExpired(false);
        setActionNotice({
          tone: 'info',
          text: 'Telemetry analysis queued — updating your Life Dashboard shortly.',
        });
        await queryClient.invalidateQueries({ queryKey: ['telemetry', 'status'] });
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'CONSENT_REQUIRED') {
        setActionNotice({
          tone: 'warn',
          text: 'Enable Chat Analysis consent in Settings to run AI telemetry.',
          linkTo: '/settings',
          linkLabel: 'Open Settings',
        });
      } else if (err instanceof ApiClientError && err.status === 429) {
        setActionNotice({
          tone: 'warn',
          text: err.message || 'Analysis rate limit reached. Please try again later.',
        });
      } else {
        setActionNotice({
          tone: 'warn',
          text: err instanceof Error ? err.message : 'Unable to start instant analysis right now.',
        });
      }
    } finally {
      setAnalyzingTrigger(false);
    }
  };

  const userName = meQuery.data?.profile?.displayName || 'Seeker';
  const snapshot = latestQuery.data?.snapshot ?? null;
  const recommendedChakra = useMemo(() => pickRecommendedChakra(snapshot), [snapshot]);

  const statusPill = (() => {
    if (isAnalyzing && !pollExpired) {
      return { dot: 'bg-cyan-400 animate-pulse', text: 'Analyzing…', color: 'text-cyan-300' };
    }
    if (isDelayed || pollExpired || latestQuery.isError) {
      return { dot: 'bg-amber-400', text: 'Analysis delayed', color: 'text-amber-300' };
    }
    if (snapshot) {
      const formatted = formatAsOf(snapshot.asOf);
      return {
        dot: 'bg-emerald-400 animate-pulse',
        text: formatted ? `Synchronized · ${formatted}` : 'Synchronized',
        color: 'text-emerald-300',
      };
    }
    return { dot: 'bg-slate-400', text: 'Awaiting chat', color: 'text-slate-300' };
  })();

  return (
    <AuroraBackground>
      <div className="relative min-h-screen text-white font-sans overflow-x-hidden pt-6 pb-12">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 lg:p-8 rounded-3xl border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.6),0_0_30px_rgba(147,51,234,0.15)]">
                <header className="w-full flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white transition-colors border border-white/10 cursor-pointer"
                      >
                        ←
                      </button>
                      <div>
                        <h1 className="text-xl font-bold text-white tracking-tight font-['Poppins']">
                          Life on Dashboard
                        </h1>
                        <p className="text-xs text-white/90 font-medium">
                          Namaste, <span className="text-white font-bold">{userName}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full backdrop-blur-md">
                      <span className={`w-2 h-2 rounded-full ${statusPill.dot}`} />
                      <span className={`text-xs font-semibold ${statusPill.color}`}>
                        {statusPill.text}
                      </span>
                    </div>
                  </div>

                  {(isDelayed || latestQuery.isError) && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3.5 py-2 text-xs text-amber-200">
                      Analysis delayed — showing your last available snapshot.
                    </div>
                  )}

                  {actionNotice && (
                    <div
                      className={`rounded-xl px-3.5 py-2 text-xs flex items-center justify-between gap-2 ${
                        actionNotice.tone === 'warn'
                          ? 'bg-amber-500/10 border border-amber-400/25 text-amber-200'
                          : 'bg-cyan-500/10 border border-cyan-400/25 text-cyan-200'
                      }`}
                    >
                      <span>{actionNotice.text}</span>
                      {actionNotice.linkTo && (
                        <Link
                          to={actionNotice.linkTo}
                          className="underline font-semibold whitespace-nowrap"
                        >
                          {actionNotice.linkLabel}
                        </Link>
                      )}
                    </div>
                  )}

                  <div className="flex bg-black/40 p-1 rounded-full border border-white/10 max-w-xs mx-auto w-full">
                    <button
                      type="button"
                      onClick={() => setActiveTab('chakra')}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer ${
                        activeTab === 'chakra'
                          ? 'bg-purple-600 text-white shadow-lg'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      Universal Energy
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('maslow')}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer ${
                        activeTab === 'maslow'
                          ? 'bg-purple-600 text-white shadow-lg'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      Maslow Matrix
                    </button>
                  </div>

                  {latestQuery.isLoading ? (
                    <div className="w-full aspect-[4/3] rounded-2xl bg-white/5 animate-pulse border border-white/10" />
                  ) : !snapshot ? (
                    <div className="w-full rounded-2xl bg-black/45 border border-white/10 p-6 sm:p-8 flex flex-col items-center text-center gap-4">
                      <div className="text-3xl">✨</div>
                      <h2 className="text-base font-bold text-white font-['Poppins']">
                        Your Life Dashboard is ready
                      </h2>
                      <p className="text-xs sm:text-sm text-white/75 max-w-md">
                        Chat a little, then end a session to see your first insights.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate('/chat')}
                        className="px-5 py-2.5 rounded-full bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        Start Reflecting with SAI →
                      </button>
                    </div>
                  ) : (
                    <div className="w-full">
                      {activeTab === 'chakra' ? (
                        <UniversalEnergyCard
                          chakras={snapshot.chakras}
                          onHealChakra={(chakraId) => navigate(`/healing?chakra=${chakraId}`)}
                        />
                      ) : (
                        <MaslowPyramidCard
                          maslow5={snapshot.maslow5}
                          maslow8={snapshot.maslow8}
                        />
                      )}
                    </div>
                  )}
                </header>

                <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    type="button"
                    onClick={() => navigate(`/healing?chakra=${recommendedChakra}`)}
                    className="flex-1 py-4 px-6 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white font-extrabold text-sm sm:text-base tracking-wider uppercase shadow-[0_0_25px_rgba(168,85,247,0.4)] transition-all transform hover:scale-[1.02] cursor-pointer flex items-center justify-center gap-2 border border-white/20 font-['Poppins']"
                  >
                    <span>✨ HEAL MY CHAKRA →</span>
                  </button>
                  <button
                    type="button"
                    disabled={analyzingTrigger || (isAnalyzing && !pollExpired)}
                    onClick={() => void handleInstantAnalyze()}
                    className="flex-1 py-4 px-6 rounded-2xl bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-500 hover:from-cyan-500 hover:to-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-sm sm:text-base tracking-wider uppercase shadow-[0_0_25px_rgba(20,184,166,0.4)] transition-all transform hover:scale-[1.02] cursor-pointer flex items-center justify-center gap-2 border border-white/20 font-['Poppins']"
                  >
                    <span>
                      {analyzingTrigger || (isAnalyzing && !pollExpired)
                        ? '⏳ ANALYZING…'
                        : '⚡ INSTANT AI ANALYSIS'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-6">
              {latestQuery.isLoading ? (
                <>
                  <div className="h-24 rounded-3xl bg-[#0D0A21]/80 border border-white/10 animate-pulse" />
                  <div className="h-44 rounded-3xl bg-[#0D0A21]/80 border border-white/10 animate-pulse" />
                  <div className="h-44 rounded-3xl bg-[#0D0A21]/80 border border-white/10 animate-pulse" />
                </>
              ) : (
                <>
                  <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 rounded-3xl border border-white/10 shadow-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 p-0.5 shadow-lg flex items-center justify-center">
                        <div className="w-full h-full bg-[#06060C] rounded-[14px] flex items-center justify-center font-bold text-lg">
                          ✨
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base font-extrabold text-white tracking-tight font-['Poppins']">
                            Current Life Score
                          </h2>
                          {snapshot?.earlyEstimate && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 text-[10px] font-semibold">
                              Early estimate
                            </span>
                          )}
                        </div>
                        {snapshot && (
                          <p className="text-[11px] text-white/55 mt-0.5">
                            Confidence {snapshot.overallConfidence}% · {snapshot.sessionsAnalyzed}{' '}
                            {snapshot.sessionsAnalyzed === 1 ? 'session' : 'sessions'}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1 shrink-0">
                      <span className="text-2xl font-extrabold text-amber-300 font-mono">
                        {snapshot ? snapshot.lifeScore : '--'}
                      </span>
                      <span className="text-sm font-semibold text-gray-400 font-sans">/ 100</span>
                    </div>
                  </div>

                  <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 rounded-3xl border border-white/10 shadow-xl">
                    <MyWorldBars world={snapshot?.world} />
                  </div>

                  <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 rounded-3xl border border-white/10 shadow-xl">
                    <KarmaRatingsCard karma={snapshot?.karma} growth={snapshot?.growth} />
                  </div>

                  <TelemetryTrendCard
                    range={historyRange}
                    onRangeChange={setHistoryRange}
                    points={historyQuery.data?.points ?? []}
                    loading={historyQuery.isLoading}
                  />
                </>
              )}
            </div>
          </div>

          <footer className="mt-8 px-4 py-3 rounded-2xl bg-black/35 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/60">
            <span>
              Reflective framework: scores summarize patterns from your SAI chats and are not a
              medical or clinical diagnosis.
            </span>
            <Link
              to="/methodology"
              className="text-cyan-300 hover:text-cyan-200 underline underline-offset-4 whitespace-nowrap font-medium"
            >
              Methodology &amp; Formulas →
            </Link>
          </footer>
        </div>
      </div>
    </AuroraBackground>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CHAKRA_DEFINITIONS, hasWorldProblemEvidence, INITIAL_WORLD_PROBLEM_SCORE } from '@sai/shared';
import soulMatrixImg from '../assets/soulmatrix.png';
import AuroraBackground from '../components/AuroraBackground';
import { KarmaActionIcon, LifeScoreIcon } from '../components/DashboardIcons';
import MaslowMatrixCard from '../components/MaslowMatrixCard';
import TelemetryTrendCard from '../components/TelemetryTrendCard';
import { ApiClientError, apiClient } from '../lib/api';
import { pickEarlyFocusChakra } from '../utils/healingPreselect';

const BASELINE_METRIC = { score: 50, confidence: 5 };
const BASELINE_SNAPSHOT = {
  lifeScore: 24,
  earlyEstimate: true,
  overallConfidence: 5,
  sessionsAnalyzed: 0,
  asOf: null,
  chakras: {
    root: BASELINE_METRIC,
    sacral: BASELINE_METRIC,
    solar_plexus: BASELINE_METRIC,
    heart: BASELINE_METRIC,
    throat: BASELINE_METRIC,
    third_eye: BASELINE_METRIC,
    crown: BASELINE_METRIC,
  },
  maslow: {
    physiological: BASELINE_METRIC,
    safety: BASELINE_METRIC,
    belonging: BASELINE_METRIC,
    esteem: BASELINE_METRIC,
    selfActualization: BASELINE_METRIC,
  },
  maslow8: {
    physiological: BASELINE_METRIC,
    safety: BASELINE_METRIC,
    belonging_love: BASELINE_METRIC,
    esteem: BASELINE_METRIC,
    cognitive: { score: 54, confidence: 11 },
    aesthetic: BASELINE_METRIC,
    self_actualization: BASELINE_METRIC,
    transcendence: BASELINE_METRIC,
  },
  world: {
    business: { score: 5, confidence: 5 },
    family: { score: 5, confidence: 5 },
    friend: { score: 5, confidence: 5 },
  },
  growth: {
    collective_intelligence_index: BASELINE_METRIC,
    global_consciousness_score: BASELINE_METRIC,
    balanced_thinking_ratio: BASELINE_METRIC,
  },
  karma: {
    truth: BASELINE_METRIC,
    consciousness: BASELINE_METRIC,
    energy: { score: 25, confidence: 5 },
  },
  psychology: {
    primaryThemes: ['self-inquiry'],
    secondaryThemes: [],
    blockages: ['early mental noise & self-reflection'],
    confidence: 5,
  },
};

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

export function UniversalEnergyCard({ chakras, focusChakraId, psychology, overallConfidence, onHealChakra }) {
  const [selectedChakraId, setSelectedChakraId] = useState(null);
  const focusDef = focusChakraId ? CHAKRA_DEFINITIONS[focusChakraId] : null;
  const focusMetric = focusChakraId ? chakras?.[focusChakraId] : null;
  const blockText =
    psychology?.blockages?.[0] ||
    psychology?.primaryThemes?.[0] ||
    'Early mental noise & self-reflection';
  const blockConf = psychology?.confidence ?? overallConfidence ?? 5;
  const chakraConf = focusMetric?.confidence ?? overallConfidence ?? 5;
  const isLowConf = Math.min(blockConf, chakraConf) < 40;

  const selectedDef = selectedChakraId ? CHAKRA_DEFINITIONS[selectedChakraId] : null;
  const selectedMetric = selectedChakraId ? chakras?.[selectedChakraId] : null;

  return (
    <div className="flex flex-col items-center w-full gap-2.5">
      <div
        className="relative w-full max-w-[min(600px,46dvh*1.33)] mx-auto overflow-hidden rounded-2xl border border-white/10 bg-card shadow-2xl flex flex-col items-center justify-center group"
        style={{
          background: 'linear-gradient(160deg, #070314 0%, #15082e 100%)',
          boxShadow: '0 0 35px rgba(139,92,246,0.15)',
        }}
      >
        <div className="relative w-full aspect-[4/3] overflow-hidden flex items-center justify-center">
          <img
            src={soulMatrixImg}
            alt="Soul Matrix Energy Figure"
            className="w-full h-full object-contain object-center"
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
              const isFocus = focusChakraId === node.key;
              const isSelected = selectedChakraId === node.key;
              const ratio = Math.max(0, Math.min(100, Number(score) || 0)) / 100;
              const radius = Number(3.5 + ratio * 2) || 3.5;
              const cy = Number((node.cyPercent / 100) * 150) || 50;
              const opacity = Number(0.55 + ratio * 0.45) || 0.55;

              return (
                <g
                  key={node.key}
                  role={isFocus ? 'link' : 'button'}
                  tabIndex={0}
                  aria-label={isFocus ? `Open ${def.name} healing, recommended focus, score ${score}%` : `${def.name}: ${score}%`}
                  onClick={() => isFocus
                    ? onHealChakra(node.key)
                    : setSelectedChakraId((prev) => (prev === node.key ? null : node.key))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (isFocus) onHealChakra(node.key);
                      else setSelectedChakraId((prev) => (prev === node.key ? null : node.key));
                    }
                  }}
                  className="pointer-events-auto cursor-pointer focus-visible:[&>.chakra-focus-ring]:stroke-white focus-visible:[&>.chakra-focus-ring]:stroke-[2] outline-none"
                >
                  <motion.circle
                    className="chakra-focus-ring"
                    cx={100}
                    cy={cy}
                    r={String(radius + (isFocus ? 5 : 2))}
                    fill="transparent"
                    stroke={isFocus ? '#fef3c7' : def.glowColor}
                    strokeWidth={isFocus ? 1.5 : 0.6}
                    strokeOpacity={isFocus ? 0.95 : opacity * 0.3}
                    animate={isFocus ? {
                      r: [
                        String(radius + 2),
                        String(radius + 8),
                        String(radius + 2),
                      ],
                      strokeOpacity: [0.45, 1, 0.45],
                    } : { r: radius + 2, strokeOpacity: opacity * 0.3 }}
                    transition={{
                      duration: isFocus ? 1.8 : 0.3,
                      repeat: isFocus ? Infinity : 0,
                      ease: 'easeInOut',
                    }}
                  />
                  {isFocus && (
                    <g aria-hidden="true">
                      <line x1={111} y1={cy} x2={122} y2={cy} stroke="#fef3c7" strokeWidth={0.5} />
                      <rect x={122} y={cy - 5.5} width={63} height={11} rx={5.5} fill="#160e25" stroke="#fef3c7" strokeWidth={0.4} />
                      <text x={153.5} y={cy + 1.2} textAnchor="middle" fill="#fef3c7" fontSize={3.4} fontWeight="700">
                        {def.name.replace(' Chakra', '')} · HEAL →
                      </text>
                    </g>
                  )}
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

        <p className="py-2 text-center text-[11px] font-semibold tracking-[0.28em] text-cyan-400/90 uppercase border-t border-white/5 w-full bg-black/40 backdrop-blur-md">
          {focusDef ? 'Tap the glowing chakra to begin' : 'UNIVERSAL ENERGY'}
        </p>
      </div>

      {focusDef && (
        <div className="w-full max-w-[min(600px,46dvh*1.33)] rounded-2xl bg-white/[0.03] border border-white/10 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: focusDef.glowColor }}
              />
              <span className="font-semibold text-white">
                {focusDef.name} ({focusMetric?.score ?? 50}%)
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-400/25">
                {isLowConf ? `Lowest confidence · ${Math.min(chakraConf, blockConf)}%` : `${chakraConf}% confidence`}
              </span>
            </div>
            <p className="text-[11px] text-white/70 truncate">
              <span className="text-purple-300 font-medium">Psychological block:</span>{' '}
              <span className="capitalize">{blockText}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onHealChakra(focusChakraId)}
            className="shrink-0 px-3 py-1.5 rounded-full bg-purple-600/80 hover:bg-purple-500 text-white text-[11px] font-bold tracking-wide cursor-pointer transition-colors"
          >
            Heal {focusDef.name.replace(' Chakra', '')} →
          </button>
        </div>
      )}

      {selectedDef && (
        <div className="w-full rounded-2xl bg-black/50 border border-white/15 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: selectedDef.glowColor }}
              />
              <span className="font-bold text-white text-sm">
                {selectedDef.name} ({selectedDef.sanskrit})
              </span>
              {focusChakraId === selectedDef.id && (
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

      {focusDef ? (
        <button
          type="button"
          onClick={() => onHealChakra(focusDef.id)}
          className="w-full rounded-2xl border border-amber-200/35 bg-amber-100/5 p-3 text-left flex items-center gap-3 cursor-pointer hover:bg-amber-100/10 focus-visible:outline-2 focus-visible:outline-amber-200 transition-colors"
        >
          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: focusDef.glowColor, boxShadow: `0 0 18px ${focusDef.glowColor}` }} />
          <span className="flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-widest text-amber-200">Recommended focus</span>
            <span className="block font-bold text-white text-sm mt-0.5">{focusDef.name}</span>
            <span className="block text-xs text-white/60 mt-0.5">{focusMetric.score}% score · {focusMetric.confidence}% confidence · Based on your conversation</span>
          </span>
          <span className="text-sm font-semibold text-amber-100">Heal →</span>
        </button>
      ) : (
        <p className="text-xs text-white/60 text-center">No clear chakra focus yet. Keep reflecting with SAI to build a clearer picture.</p>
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
        <span className="text-[10px] text-cyan-300 font-mono">Problems · lower is better</span>
      </div>

      <div className="flex flex-col gap-3">
        {WORLD_METRICS.map((item) => {
          const metric = world?.[item.key];
          const assessed = metric && hasWorldProblemEvidence(metric);
          const val = assessed ? Math.max(0, Math.min(100, metric.score)) : INITIAL_WORLD_PROBLEM_SCORE;
          const conf = metric?.confidence ?? 0;
          const problemColor = item.color;

          return (
            <div key={item.key} className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300 font-medium">{item.label}</span>
                <span className="font-bold font-mono" style={{ color: problemColor }}>
                  {assessed ? `${val}%` : `≈${val}%`}{' '}
                  {assessed && <span className="text-[10px] text-white/45">({conf}% conf)</span>}
                </span>
              </div>
              {assessed && <details className="text-[10px] text-white/50"><summary className="cursor-pointer">Your words supporting this rating</summary>
                {metric.evidence.map((quote, index) => <p key={index} className="mt-1 border-l border-white/20 pl-2">“{quote}”</p>)}
              </details>}
              <div className="relative flex items-center h-2.5 bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${problemColor}99, ${problemColor})`,
                    boxShadow: `0 0 12px ${problemColor}a0`,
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
      <p className="text-[10px] text-white/50">≈ Initial baseline, refined by chat evidence. Colors identify each area. Early indicators stay below 30/100 for the first 10 supported readings; Life Score uses the same values.</p>
    </div>
  );
}

function KarmaRatingsCard({ karma }) {
  const metrics = [
    { label: 'Truth (T)', metric: karma?.truth, color: '#38bdf8' },
    { label: 'Consciousness (C)', metric: karma?.consciousness, color: '#c084fc' },
    { label: 'Energy (E)', metric: karma?.energy, color: '#4ade80' },
  ];

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <h3 className="text-xs font-extrabold text-white uppercase tracking-widest font-['Poppins'] flex items-center gap-2">
          <KarmaActionIcon className="w-4 h-4 shrink-0" />
          <span>Platform Karma Rating</span>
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

      <div className="pt-2 border-t border-white/10">
        <p className="text-xs font-mono font-semibold text-cyan-200">E = T × C</p>
        <p className="text-[10px] text-white/50 mt-1">T and C are weighted scores. Energy % = T × C ÷ 100, using unrounded 0–100 scores.</p>
      </div>
    </div>
  );
}

export default function SoulMatrixPage() {
  useEffect(() => {
    document.title = 'Life on Dashboard — Kaal Quant';
    return () => {
      document.title = 'Kaal Quant — Consciousness Computing via Spiritual AI';
    };
  }, []);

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
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const historyQuery = useQuery({
    queryKey: ['telemetry', 'history', historyRange],
    queryFn: () => apiClient.getTelemetryHistory(historyRange),
    refetchOnMount: 'always',
  });

  const statusQuery = useQuery({
    queryKey: ['telemetry', 'status'],
    queryFn: () => apiClient.getTelemetryStatus(),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      const isPending = status === 'queued' || status === 'running';
      if (!isPending) {
        pollStartedAtRef.current = null;
        return 5_000;
      }
      if (!pollStartedAtRef.current) {
        pollStartedAtRef.current = Date.now();
      }
      return 3_000;
    },
  });

  const jobStatus = statusQuery.data?.status ?? 'idle';
  const isAnalyzing = jobStatus === 'queued' || jobStatus === 'running';
  const isDelayed = Boolean(statusQuery.data?.delayed) || jobStatus === 'failed';

  const completedJobRef = useRef(null);
  useEffect(() => {
    const completion = `${statusQuery.data?.jobId}:${statusQuery.data?.updatedAt}`;
    if (jobStatus === 'done' && completedJobRef.current !== completion) {
      completedJobRef.current = completion;
      setPollExpired(false);
      void queryClient.invalidateQueries({ queryKey: ['telemetry', 'latest'] });
      void queryClient.invalidateQueries({ queryKey: ['telemetry', 'history'] });
    }
  }, [jobStatus, statusQuery.data?.jobId, statusQuery.data?.updatedAt, queryClient]);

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

  const autoTriggeredRef = useRef(false);
  useEffect(() => {
    if (
      autoTriggeredRef.current ||
      latestQuery.isLoading ||
      latestQuery.data ||
      isAnalyzing ||
      jobStatus === 'done'
    ) {
      return;
    }
    autoTriggeredRef.current = true;
    apiClient
      .triggerInstantAnalysis()
      .then((res) => {
        if (res.status === 'queued') {
          pollStartedAtRef.current = Date.now();
          void queryClient.invalidateQueries({ queryKey: ['telemetry', 'status'] });
        }
      })
      .catch(() => { });
  }, [latestQuery.isLoading, latestQuery.data, isAnalyzing, jobStatus, queryClient]);

  const handleInstantAnalyze = async () => {
    setActionNotice(null);
    setAnalyzingTrigger(true);
    try {
      const res = await apiClient.triggerInstantAnalysis();
      if (res.status === 'insufficient_data') {
        setActionNotice({
          tone: 'info',
          text: 'Send at least 1 message in a chat session first so SAI has reflection to analyze.',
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

  const rawSnapshot = latestQuery.data?.snapshot ?? null;
  const snapshot = rawSnapshot ?? BASELINE_SNAPSHOT;
  const recommendedChakra = useMemo(() => pickEarlyFocusChakra(snapshot), [snapshot]);

  const statusPill = (() => {
    if (isAnalyzing && !pollExpired) {
      return { dot: 'bg-cyan-400 animate-pulse', text: 'Analyzing…', color: 'text-cyan-300' };
    }
    if (isDelayed || pollExpired || latestQuery.isError) {
      return { dot: 'bg-amber-400', text: 'Analysis delayed', color: 'text-amber-300' };
    }
    if (rawSnapshot) {
      const formatted = formatAsOf(rawSnapshot.asOf);
      return {
        dot: 'bg-emerald-400 animate-pulse',
        text: formatted ? `Synchronized · ${formatted}` : 'Synchronized',
        color: 'text-emerald-300',
      };
    }
    return { dot: 'bg-amber-400/80', text: 'Initial baseline (5% conf)', color: 'text-amber-200' };
  })();

  return (
    <AuroraBackground>
      <div
        className="relative min-h-screen md:h-[100dvh] md:overflow-hidden text-white font-sans overflow-x-hidden flex flex-col"
        style={{ paddingTop: 'clamp(74px, 9dvh, 82px)', paddingBottom: 10 }}
      >
        <div className="w-full max-w-none flex-1 min-h-0 flex flex-col justify-between px-4 sm:px-6 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6 items-start flex-1 min-h-0">
            <div className="md:col-span-7 flex flex-col gap-3 h-full min-h-0">
              <div className="bg-[#0D0A21]/75 backdrop-blur-2xl p-4 lg:p-5 rounded-3xl border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.6),0_0_30px_rgba(147,51,234,0.15)] flex flex-col justify-between h-full min-h-0 overflow-hidden">
                <header className="w-full flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto scrollbar-thin pr-0.5">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <h1 className="text-lg xl:text-xl font-bold text-white tracking-tight font-['Poppins'] whitespace-nowrap">
                      Life on Dashboard
                    </h1>

                    <div className="flex bg-black/40 p-1 rounded-full border border-white/10 w-[230px] shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTab('chakra')}
                        className={`flex-1 py-1 text-[11px] font-bold rounded-full transition-all cursor-pointer whitespace-nowrap ${activeTab === 'chakra'
                          ? 'bg-purple-600 text-white shadow-lg'
                          : 'text-gray-400 hover:text-white'
                          }`}
                      >
                        Universal Energy
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('maslow')}
                        className={`flex-1 py-1 text-[11px] font-bold rounded-full transition-all cursor-pointer whitespace-nowrap ${activeTab === 'maslow'
                          ? 'bg-purple-600 text-white shadow-lg'
                          : 'text-gray-400 hover:text-white'
                          }`}
                      >
                        Maslow Matrix
                      </button>
                    </div>

                    <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full backdrop-blur-md whitespace-nowrap">
                      <span className={`w-2 h-2 rounded-full ${statusPill.dot}`} />
                      <span className={`text-[11px] font-semibold ${statusPill.color}`}>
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
                      className={`rounded-xl px-3.5 py-2 text-xs flex items-center justify-between gap-2 ${actionNotice.tone === 'warn'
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

                  {latestQuery.isLoading ? (
                    <div className="w-full aspect-[4/3] rounded-2xl bg-white/5 animate-pulse border border-white/10" />
                  ) : !snapshot ? (
                    <div className="w-full rounded-2xl bg-black/45 border border-white/10 p-6 sm:p-8 flex flex-col items-center text-center gap-4">
                      <div className="text-3xl">✨</div>
                      <h2 className="text-base font-bold text-white font-['Poppins']">
                        Your Life Dashboard is ready
                      </h2>
                      <p className="text-xs sm:text-sm text-white/75 max-w-md">
                        Share at least 3 messages in one conversation. With Chat Analysis enabled in Settings, your scores update automatically as you reflect.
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
                          focusChakraId={recommendedChakra}
                          psychology={snapshot.psychology}
                          overallConfidence={snapshot.overallConfidence}
                          onHealChakra={(chakraId) => navigate(`/healing?chakra=${chakraId}`)}
                        />
                      ) : (
                        <MaslowMatrixCard
                          maslow8={snapshot.maslow8}
                          maslow={snapshot.maslow}
                          chakras={snapshot.chakras}
                          world={snapshot.world}
                          growth={snapshot.growth}
                          karma={snapshot.karma}
                          maslowFactors={snapshot.maslowFactors}
                        />
                      )}
                    </div>
                  )}
                </header>
              </div>
            </div>

            <div className="md:col-span-5 flex flex-col gap-3 md:h-full md:overflow-y-auto scrollbar-thin pr-1">
              {latestQuery.isLoading ? (
                <>
                  <div className="h-20 rounded-3xl bg-[#0D0A21]/80 border border-white/10 animate-pulse" />
                  <div className="h-36 rounded-3xl bg-[#0D0A21]/80 border border-white/10 animate-pulse" />
                  <div className="h-36 rounded-3xl bg-[#0D0A21]/80 border border-white/10 animate-pulse" />
                </>
              ) : (
                <>
                  <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-4 rounded-3xl border border-white/10 shadow-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 p-0.5 shadow-lg flex items-center justify-center">
                        <div className="w-full h-full bg-[#06060C] rounded-[14px] flex items-center justify-center">
                          <LifeScoreIcon className="w-6 h-6" />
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
                            {' · AI reflection estimates, not clinical measurements'}
                          </p>
                        )}
                        <p className="text-[10px] text-white/45 mt-1">Energy × (1 − evidence-weighted problem load) · T and C factor into Energy</p>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1 shrink-0">
                      <span className="text-2xl font-extrabold text-amber-300 font-mono">
                        {snapshot ? snapshot.lifeScore : '--'}
                      </span>
                      <span className="text-sm font-semibold text-gray-400 font-sans">/ 100</span>
                    </div>
                  </div>

                  <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-4 rounded-3xl border border-white/10 shadow-xl">
                    <MyWorldBars world={snapshot?.world} />
                  </div>

                  <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-4 rounded-3xl border border-white/10 shadow-xl">
                    <KarmaRatingsCard karma={snapshot?.karma} />
                  </div>

                  <TelemetryTrendCard
                    range={historyRange}
                    onRangeChange={setHistoryRange}
                    points={
                      (historyQuery.data?.points?.length ?? 0) > 0
                        ? historyQuery.data.points
                        : [
                          {
                            date: snapshot.asOf ?? new Date().toISOString(),
                            lifeScore: snapshot.lifeScore,
                            energy: snapshot.karma.energy.score,
                            truth: snapshot.karma.truth.score,
                            consciousness: snapshot.karma.consciousness.score,
                            confidence: snapshot.overallConfidence,
                          },
                        ]
                    }
                    error={historyQuery.isError}
                    onRetry={() => void historyQuery.refetch()}
                    loading={historyQuery.isLoading}
                  />
                </>
              )}
            </div>
          </div>

          <footer className="mt-2 px-4 py-2 rounded-2xl bg-black/35 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/60 shrink-0">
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

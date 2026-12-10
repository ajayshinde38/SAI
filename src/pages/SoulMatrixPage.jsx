import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import soulMatrixImg from '../assets/soulmatrix.png';
import AuroraBackground from '../components/AuroraBackground';
import { getUserData } from '../services/storageService';
import { getBackendUrl } from '../utils/env';

const MASLOW_LEVELS = [
  { key: 'physiological', label: 'Physiological', shortLabel: 'Physiological' },
  { key: 'safety', label: 'Safety', shortLabel: 'Safety & Order' },
  { key: 'love_belonging', label: 'Love & Belonging', shortLabel: 'Belonging' },
  { key: 'esteem', label: 'Esteem', shortLabel: 'Self-Esteem' },
  { key: 'self_actualization', label: 'Self-Actualization', shortLabel: 'Actualization' },
];

const CHAKRA_NODES = [
  { key: 'crown', label: 'Crown', color: '#d946ef', glowColor: 'rgba(217,70,239,0.85)', cyPercent: 21 },
  { key: 'third_eye', label: 'Third Eye', color: '#6366f1', glowColor: 'rgba(99,102,241,0.85)', cyPercent: 29 },
  { key: 'throat', label: 'Throat', color: '#06b6d4', glowColor: 'rgba(6,182,212,0.85)', cyPercent: 37 },
  { key: 'heart', label: 'Heart', color: '#22c55e', glowColor: 'rgba(34,197,94,0.85)', cyPercent: 47 },
  { key: 'solar_plexus', label: 'Solar Plexus', color: '#eab308', glowColor: 'rgba(234,179,8,0.85)', cyPercent: 57 },
  { key: 'sacral', label: 'Sacral', color: '#f97316', glowColor: 'rgba(249,115,22,0.85)', cyPercent: 66 },
  { key: 'root', label: 'Root', color: '#ef4444', glowColor: 'rgba(239,68,68,0.85)', cyPercent: 74 },
];

const WORLD_SLIDERS = [
  { key: 'business', label: 'Business', id: 'slider-business', color: '#f87171' },
  { key: 'family', label: 'Family', id: 'slider-family', color: '#fde047' },
  { key: 'friend', label: 'Friend', id: 'slider-friend', color: '#4ade80' },
];

const INITIAL_MATRIX_DATA = {
  user_id: 'new_user',
  user_name: 'Archer',
  karma_rating: 74,
  collective_intelligence: 78,
  global_consciousness: 75,
  balanced_thinking: 82,
  maslow_levels: {
    physiological: 78,
    safety: 72,
    belonging_love: 68,
    love_belonging: 68,
    esteem: 65,
    cognitive: 82,
    aesthetic: 74,
    self_actualization: 75,
    transcendence: 70,
  },
  chakras: {
    root: 75,
    sacral: 70,
    solar_plexus: 62,
    heart: 78,
    throat: 60,
    third_eye: 85,
    crown: 72,
  },
  my_world_sliders: {
    business: 72,
    family: 78,
    friend: 68,
  },
  burnout_flag: false,
};

function MaslowPyramidCard({ levels }) {
  const rows = useMemo(() => {
    const resolveScore = (key) => {
      if (!levels) return 70;
      if (Array.isArray(levels)) {
        const match = levels.find(
          (item) =>
            item.id === key ||
            item.key === key ||
            item.name?.toLowerCase().replace(/[\s&]+/g, '_') === key ||
            (key === 'love_belonging' &&
              (item.id === 'belonging_love' || item.key === 'belonging_love'))
        );
        if (match) {
          if (typeof match.score === 'number') return match.score;
          if (typeof match.value === 'number') return match.value;
          if (typeof match === 'number') return match;
        }
      }
      if (typeof levels === 'object') {
        const val =
          levels[key] ??
          (key === 'love_belonging' ? levels.belonging_love ?? levels.love_belonging : undefined);
        if (typeof val === 'number') return val;
        if (typeof val?.score === 'number') return val.score;
        if (typeof val?.value === 'number') return val.value;
      }
      const defaults = {
        physiological: 78,
        safety: 72,
        love_belonging: 68,
        esteem: 65,
        self_actualization: 85,
      };
      return defaults[key] ?? 70;
    };

    return MASLOW_LEVELS.map((item) => ({
      ...item,
      value: Math.max(0, Math.min(100, resolveScore(item.key))),
    }));
  }, [levels]);

  return (
    <div className="flex flex-col items-center w-full pt-4">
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

              return (
                <g key={row.key} aria-label={`${row.label}: ${row.value}%`}>
                  <rect
                    x={x}
                    y={y}
                    width={fullW}
                    height={16}
                    rx={3}
                    fill="rgba(255, 255, 255, 0.05)"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="0.6"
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
                    transition={{ duration: 0.8, delay: (4 - idx) * 0.1, ease: 'easeOut' }}
                  />
                  <text
                    x={100}
                    y={y + 11}
                    textAnchor="middle"
                    fontSize={fullW < 60 ? '7.5' : '8.5'}
                    fontWeight="600"
                    fill="rgba(240, 245, 255, 0.9)"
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
      </div>
    </div>
  );
}

function UniversalEnergyCard({ chakras }) {
  const resolveChakraScore = (node) => {
    if (!chakras) return 0;
    if (typeof chakras[node.key] === 'number') return chakras[node.key];
    if (typeof chakras[node.key]?.score === 'number') return chakras[node.key].score;
    if (Array.isArray(chakras)) {
      const match = chakras.find(
        (c) => c.id === node.key || c.name?.toLowerCase().replace(/\s+/g, '_') === node.key
      );
      if (match && typeof match.score === 'number') return match.score;
    }
    return 0;
  };

  return (
    <div className="flex flex-col items-center w-full">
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
            aria-label="Universal Energy – Chakra Node Overlays"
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
            {CHAKRA_NODES.map((node) => {
              const score = resolveChakraScore(node);
              const ratio = Math.max(0, Math.min(100, Number(score) || 0)) / 100;
              const radius = Number(3.5 + ratio * 2) || 3.5;
              const cy = Number((node.cyPercent / 100) * 150) || 50;
              const opacity = Number(0.6 + ratio * 0.4) || 0.6;

              return (
                <g key={node.key} aria-label={`${node.label}: ${score}%`}>
                  <motion.circle
                    cx={100}
                    cy={cy}
                    r={String(radius + 3)}
                    fill="transparent"
                    stroke={node.color}
                    strokeWidth={1.2}
                    strokeOpacity={opacity * 0.5}
                    animate={{
                      r: [String(radius + 2), String(radius + 6), String(radius + 2)],
                      strokeOpacity: [opacity * 0.3, opacity * 0.8, opacity * 0.3],
                    }}
                    transition={{
                      duration: 2.2 + (1 - ratio) * 0.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                  <circle
                    cx={100}
                    cy={cy}
                    r={radius}
                    fill={node.color}
                    fillOpacity={opacity}
                    filter="url(#chakra-node-glow)"
                    style={{ boxShadow: `0 0 12px ${node.glowColor}` }}
                  />
                </g>
              );
            })}
          </svg>
        </div>
        <p className="py-3 text-center text-xs font-semibold tracking-[0.3em] text-cyan-400/90 uppercase border-t border-white/5 w-full bg-black/40 backdrop-blur-md">
          UNIVERSAL ENERGY
        </p>
      </div>
    </div>
  );
}

function DashboardHeaderCard({ userName = 'Neha', maslowLevels, chakras, onBack }) {
  const [activeTab, setActiveTab] = useState('chakra');

  return (
    <header className="w-full flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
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
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-300">Synchronized</span>
        </div>
      </div>

      <div className="flex bg-black/40 p-1 rounded-full border border-white/10 max-w-xs mx-auto">
        <button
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

      <div className="w-full">
        {activeTab === 'chakra' ? (
          <UniversalEnergyCard chakras={chakras} />
        ) : (
          <MaslowPyramidCard levels={maslowLevels} />
        )}
      </div>
    </header>
  );
}

function MyWorldSliders({ initialValues }) {
  const [values, setValues] = useState({
    business: initialValues?.business ?? 0,
    family: initialValues?.family ?? 0,
    friend: initialValues?.friend ?? 0,
  });

  useEffect(() => {
    if (initialValues) {
      setValues({
        business: initialValues.business ?? 0,
        family: initialValues.family ?? 0,
        friend: initialValues.friend ?? 0,
      });
    }
  }, [initialValues?.business, initialValues?.family, initialValues?.friend]);

  const handleChange = (key, val) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <h3 className="text-xs font-extrabold text-white uppercase tracking-widest font-['Poppins'] flex items-center gap-2">
          <span>🌐</span> My World
        </h3>
        <span className="text-[10px] text-cyan-300 font-mono">Live Telemetry</span>
      </div>

      <div className="flex flex-col gap-3">
        {WORLD_SLIDERS.map((slider) => {
          const val = values[slider.key];
          return (
            <div key={slider.key} className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300 font-medium">{slider.label}</span>
                <span className="font-bold font-mono" style={{ color: slider.color }}>
                  {val}%
                </span>
              </div>
              <div className="relative flex items-center h-4">
                <div className="absolute inset-x-0 h-2 bg-white/10 rounded-full pointer-events-none" />
                <div
                  className="absolute left-0 h-2 rounded-full pointer-events-none transition-all duration-150"
                  style={{
                    width: `${val}%`,
                    backgroundColor: slider.color,
                    boxShadow: `0 0 12px ${slider.color}a0`,
                  }}
                />
                <input
                  id={slider.id}
                  type="range"
                  min="0"
                  max="100"
                  value={val}
                  onChange={(e) => handleChange(slider.key, parseInt(e.target.value, 10))}
                  className="w-full h-2 bg-transparent appearance-none cursor-pointer accent-cyan-300 relative z-10"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function KarmaRatingsCard({
  collectiveIntelligence = 0,
  globalConsciousness = 0,
  balancedThinking = 0,
}) {
  const metrics = [
    { label: 'Truth', val: collectiveIntelligence, color: '#38bdf8' },
    { label: 'Conciousness', val: globalConsciousness, color: '#c084fc' },
    { label: 'Energy', val: balancedThinking, color: '#4ade80' },
  ];

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <h3 className="text-xs font-extrabold text-white uppercase tracking-widest font-['Poppins'] flex items-center gap-2">
          <span>✨</span> Platform Karma Rating
        </h3>
        <span className="text-[10px] text-purple-300 font-mono">Real-time Metrics</span>
      </div>
      <div className="flex flex-col gap-3">
        {metrics.map((m, idx) => (
          <div key={idx} className="flex flex-col gap-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-gray-300 font-medium">{m.label}</span>
              <span className="font-bold font-mono" style={{ color: m.color }}>
                {m.val}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ background: m.color }}
                initial={{ width: 0 }}
                animate={{ width: `${m.val}%` }}
                transition={{ duration: 0.8, delay: idx * 0.1 }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SoulMatrixPage() {
  const navigate = useNavigate();
  const [matrix, setMatrix] = useState(INITIAL_MATRIX_DATA);
  const [userName, setUserName] = useState(INITIAL_MATRIX_DATA.user_name);

  useEffect(() => {
    (async () => {
      const user = await getUserData();
      if (user) {
        const displayName =
          user.firstName ||
          user.fullName ||
          (user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : null);
        if (displayName) setUserName(displayName);
      }

      try {
        let rawTelemetry = window.localStorage.getItem('@telemetry_analysis_result');
        if (typeof window !== 'undefined' && window.location.search) {
          const qp = new URLSearchParams(window.location.search).get('telemetry');
          if (qp) {
            try {
              const parsedQp = JSON.parse(qp);
              window.localStorage.setItem('@telemetry_analysis_result', JSON.stringify(parsedQp));
              rawTelemetry = JSON.stringify(parsedQp);
            } catch {
              // ignore
            }
          }
        }

        if (!rawTelemetry) {
          try {
            const backend = getBackendUrl();
            const res = await fetch(
              `${backend}/api/v1/chat/sai/telemetry${
                user?.email ? `?email=${encodeURIComponent(user.email)}` : ''
              }`
            );
            const json = await res.json();
            if (json && json.telemetry) {
              rawTelemetry = JSON.stringify(json.telemetry);
              window.localStorage.setItem('@telemetry_analysis_result', rawTelemetry);
            }
          } catch {
            // ignore offline backend
          }
        }

        if (rawTelemetry) {
          const telemetry = JSON.parse(rawTelemetry);
          setMatrix((prev) => {
            const next = { ...prev };
            if (telemetry.energy?.score) next.karma_rating = telemetry.energy.score;

            if (telemetry.world_balance) {
              next.my_world_sliders = {
                business: telemetry.world_balance.business?.score || prev.my_world_sliders.business,
                family: telemetry.world_balance.family?.score || prev.my_world_sliders.family,
                friend: telemetry.world_balance.friend?.score || prev.my_world_sliders.friend,
              };
            }

            if (telemetry.growth_consciousness || telemetry.consciousness) {
              const gc = telemetry.growth_consciousness || {};
              const readScore = (v) => (typeof v === 'number' ? v : v?.score ?? undefined);

              const ci =
                readScore(gc.collective_intelligence_index) ??
                readScore(gc.collective_intelligence) ??
                telemetry.consciousness?.Ci?.score;
              if (ci !== undefined) next.collective_intelligence = ci;

              const gcs =
                readScore(gc.global_consciousness_score) ??
                readScore(gc.global_consciousness) ??
                telemetry.consciousness?.C?.score;
              if (gcs !== undefined) next.global_consciousness = gcs;

              const bt =
                readScore(gc.balanced_thinking_ratio) ??
                readScore(gc.balanced_thinking) ??
                telemetry.truth?.T?.score;
              if (bt !== undefined) next.balanced_thinking = bt;
            }

            if (telemetry.chakras) {
              const weakList = telemetry.chakras.weak_chakras || [];
              const prevChakras = prev.chakras || {};
              if (Array.isArray(prevChakras)) {
                next.chakras = prevChakras.map((c) => {
                  const key = c.id || c.name?.toLowerCase().replace(/\s+/g, '_');
                  return {
                    ...c,
                    is_weak: weakList.includes(key) || weakList.includes(c.id),
                    score: telemetry.chakras[key]?.score ?? c.score ?? 0,
                  };
                });
              } else {
                const updated = {};
                ['root', 'sacral', 'solar_plexus', 'heart', 'throat', 'third_eye', 'crown'].forEach(
                  (key) => {
                    updated[key] = telemetry.chakras[key]?.score ?? 0;
                  }
                );
                next.chakras = updated;
                next.weak_chakras = weakList;
              }
            }

            if (telemetry.maslow) {
              const prevMaslow = prev.maslow_levels || {};
              if (Array.isArray(prevMaslow)) {
                next.maslow_levels = prevMaslow.map((m) => {
                  const key = m.id || m.name?.toLowerCase().replace(/\s+/g, '_');
                  const score =
                    telemetry.maslow[key]?.score ??
                    (key === 'love_belonging' ? telemetry.maslow.belonging_love?.score : undefined) ??
                    m.score ??
                    0;
                  return { ...m, score };
                });
              } else {
                const updatedMaslow = {};
                [
                  'physiological',
                  'safety',
                  'belonging_love',
                  'esteem',
                  'cognitive',
                  'aesthetic',
                  'self_actualization',
                  'transcendence',
                ].forEach((key) => {
                  updatedMaslow[key] = telemetry.maslow[key]?.score ?? 0;
                });
                updatedMaslow.love_belonging =
                  telemetry.maslow.belonging_love?.score ??
                  telemetry.maslow.love_belonging?.score ??
                  0;
                next.maslow_levels = updatedMaslow;
              }
            }

            return next;
          });
        }
      } catch (err) {
        console.warn('Telemetry load notice:', err);
      }
    })();
  }, []);

  const handleInstantAnalyze = async () => {
    try {
      const backend = getBackendUrl();
      const user = await getUserData();
      const email = user?.email || '';
      const res = await fetch(`${backend}/api/v1/chat/sai/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (json && json.telemetry) {
        window.localStorage.setItem('@telemetry_analysis_result', JSON.stringify(json.telemetry));
        window.location.reload();
      }
    } catch (err) {
      console.error('Instant AI Analysis error:', err);
    }
  };

  return (
    <AuroraBackground>
      <div className="relative min-h-screen text-white font-sans overflow-x-hidden pt-6 pb-12">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 lg:p-8 rounded-3xl border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.6),0_0_30px_rgba(147,51,234,0.15)]">
                <DashboardHeaderCard
                  userName={userName}
                  maslowLevels={matrix.maslow_levels}
                  chakras={matrix.chakras}
                  onBack={() => navigate(-1)}
                />
                <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    onClick={() => navigate('/healing')}
                    className="flex-1 py-4 px-6 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white font-extrabold text-sm sm:text-base tracking-wider uppercase shadow-[0_0_25px_rgba(168,85,247,0.4)] transition-all transform hover:scale-[1.02] cursor-pointer flex items-center justify-center gap-2 border border-white/20 font-['Poppins']"
                  >
                    <span>✨ HEAL MY CHAKRA →</span>
                  </button>
                  <button
                    onClick={handleInstantAnalyze}
                    className="flex-1 py-4 px-6 rounded-2xl bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-500 hover:from-cyan-500 hover:to-emerald-400 text-white font-extrabold text-sm sm:text-base tracking-wider uppercase shadow-[0_0_25px_rgba(20,184,166,0.4)] transition-all transform hover:scale-[1.02] cursor-pointer flex items-center justify-center gap-2 border border-white/20 font-['Poppins']"
                  >
                    <span>⚡ INSTANT AI ANALYSIS</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 rounded-3xl border border-white/10 shadow-xl flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 p-0.5 shadow-lg flex items-center justify-center">
                    <div className="w-full h-full bg-[#06060C] rounded-[14px] flex items-center justify-center font-bold text-lg">
                      ✨
                    </div>
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-white tracking-tight font-['Poppins']">
                      Current Life Score
                    </h2>
                  </div>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-amber-300 font-mono">
                    {matrix.karma_rating}
                  </span>
                  <span className="text-sm font-semibold text-gray-400 font-sans">/ 100</span>
                </div>
              </div>

              <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 rounded-3xl border border-white/10 shadow-xl">
                <MyWorldSliders
                  initialValues={matrix.my_world_sliders}
                  userId={matrix.user_id}
                />
              </div>

              <div className="bg-[#0D0A21]/80 backdrop-blur-2xl p-6 rounded-3xl border border-white/10 shadow-xl">
                <KarmaRatingsCard
                  collectiveIntelligence={matrix.collective_intelligence}
                  globalConsciousness={matrix.global_consciousness}
                  balancedThinking={matrix.balanced_thinking || 0}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </AuroraBackground>
  );
}

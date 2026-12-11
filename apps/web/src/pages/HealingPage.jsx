import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import HealingBackdrop from '../components/HealingBackdrop';
import { useAppAuth } from '../context/AuthWrapper';
import {
  CHAKRAS,
  CHAKRA_BG_GRADIENTS,
  CHAKRA_GLOW_COLORS,
  CHAKRA_RADIAL_BACKGROUNDS,
  getChakraById,
  toApiChakraId,
} from '../data/chakras';
import { apiClient } from '../lib/api';
import {
  getVisualizerLevels,
  playCompletionChime,
  playSolfeggioTone,
  setSolfeggioVolume,
  stopSolfeggioTone,
} from '../services/audioService';
import { pickRecommendedChakra } from '../utils/healingPreselect';

const TIMER_PRESETS_MIN = [5, 10, 15];

function formatCountdown(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function SacredMandala({ color, isPlaying }) {
  const strokeColor = color || '#00FF66';
  return (
    <div
      className="absolute inset-0 flex items-center justify-center pointer-events-none z-0"
      style={{ opacity: 0.9 }}
    >
      <div
        className="absolute w-[320px] h-[320px] md:w-[420px] md:h-[420px] rounded-full pointer-events-none transition-all duration-700"
        style={{
          background: `radial-gradient(circle, ${strokeColor}33 0%, ${strokeColor}12 55%, transparent 75%)`,
          boxShadow: `0 0 45px ${strokeColor}25`,
        }}
      />
      <motion.svg
        className="w-[340px] h-[340px] md:w-[440px] md:h-[440px] overflow-visible pointer-events-none"
        viewBox="0 0 400 400"
        fill="none"
        style={{ transform: 'scaleY(0.94)', willChange: 'transform' }}
        animate={isPlaying ? { rotate: 360 } : { rotate: 0 }}
        transition={
          isPlaying
            ? { duration: 36, repeat: Infinity, ease: 'linear' }
            : { duration: 0.5 }
        }
      >
        <g className="mandala-outer" style={{ transformOrigin: '200px 200px' }}>
          <circle
            cx="200"
            cy="200"
            r="190"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeDasharray="6 4"
          />
          <circle cx="200" cy="200" r="175" stroke={strokeColor} strokeWidth="1.2" />
          {Array.from({ length: 16 }).map((_, idx) => (
            <g key={`outer-${idx}`} transform={`rotate(${idx * 22.5} 200 200)`}>
              <path
                d="M200 10 C215 40 215 60 200 80 C185 60 185 40 200 10 Z"
                stroke={strokeColor}
                strokeWidth="1.2"
              />
              <circle cx="200" cy="22" r="3" fill={strokeColor} />
            </g>
          ))}
          <polygon
            points="200,25 351,112 351,287 200,375 49,287 49,112"
            stroke={strokeColor}
            strokeWidth="1.2"
          />
          <polygon
            points="200,375 351,287 351,112 200,25 49,112 49,287"
            stroke={strokeColor}
            strokeWidth="1.2"
          />
        </g>

        <g className="mandala-inner" style={{ transformOrigin: '200px 200px' }}>
          <circle cx="200" cy="200" r="130" stroke={strokeColor} strokeWidth="1.8" />
          <circle
            cx="200"
            cy="200"
            r="90"
            stroke={strokeColor}
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
          {Array.from({ length: 8 }).map((_, idx) => (
            <g key={`inner-${idx}`} transform={`rotate(${idx * 45} 200 200)`}>
              <ellipse
                cx="200"
                cy="135"
                rx="20"
                ry="45"
                stroke={strokeColor}
                strokeWidth="1.2"
              />
            </g>
          ))}
          <polygon points="200,70 312,265 88,265" stroke={strokeColor} strokeWidth="1.8" />
          <polygon points="200,330 312,135 88,135" stroke={strokeColor} strokeWidth="1.8" />
          <circle cx="200" cy="200" r="6" fill={strokeColor} />
          <circle cx="200" cy="200" r="24" stroke={strokeColor} strokeWidth="1.2" />
        </g>
      </motion.svg>
    </div>
  );
}

function ChakraCenterDisplay({ chakra, isPlaying }) {
  const imagePath = chakra?.imagePath || '/chakras/heart_chakra_green-removebg-preview.png';
  const color = chakra?.color || '#00FF66';

  return (
    <div className="relative w-full flex flex-col items-center justify-center pt-3 pb-6 px-4 overflow-hidden bg-transparent">
      <div className="relative z-10 mb-4 flex flex-col items-center gap-1">
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/20 backdrop-blur-xl border border-white/25 shadow-lg">
          <span className="text-amber-300">⚡</span>
          <span
            className="text-[11px] font-black tracking-widest text-amber-300 uppercase"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            Solfeggio • Reflective Practice
          </span>
        </div>
        <span
          className="text-[11px] text-white/90 font-medium drop-shadow-sm"
          style={{ fontFamily: "'Poppins', sans-serif" }}
        >
          Relaxation and reflection practice
        </span>
      </div>

      <div className="relative z-10 my-3 flex items-center justify-center min-h-[230px] w-full bg-transparent">
        <SacredMandala color={color} isPlaying={isPlaying} />
        <div
          className="relative flex items-center justify-center p-0 z-10"
          style={{ background: 'transparent' }}
        >
          <img
            src={imagePath}
            alt={chakra?.name}
            className="w-52 h-52 md:w-60 md:h-60 object-contain"
            style={{
              filter: 'drop-shadow(0 0 16px rgba(255, 255, 255, 0.35))',
              WebkitMaskImage: 'radial-gradient(circle at center, black 70%, transparent 98%)',
              maskImage: 'radial-gradient(circle at center, black 70%, transparent 98%)',
              background: 'transparent',
            }}
          />
        </div>
      </div>

      <div className="relative z-10 mt-3 px-3.5 py-1 rounded-full bg-black/20 backdrop-blur-md border border-white/20 shadow-md">
        <span
          className="text-[10px] uppercase font-bold tracking-widest text-white"
          style={{ fontFamily: "'Poppins', sans-serif" }}
        >
          Mantra:{' '}
          <span className="text-amber-300 font-extrabold" style={{ fontFamily: "'Poppins', sans-serif" }}>
            {chakra?.mantra}
          </span>{' '}
          • Element:{' '}
          <span style={{ fontFamily: "'Poppins', sans-serif" }}>{chakra?.element}</span>
        </span>
      </div>
    </div>
  );
}

function AudioVisualsCard({
  chakra,
  isPlaying,
  onTogglePlay,
  volume,
  onVolumeChange,
  durationMin,
  onDurationChange,
  remainingSec,
  pauseOnHidden,
  onTogglePauseOnHidden,
  stats,
}) {
  const [bars, setBars] = useState(() => Array.from({ length: 12 }, () => 25));

  useEffect(() => {
    if (!isPlaying) {
      setBars(Array.from({ length: 12 }, () => 25));
      return undefined;
    }
    let rafId = null;
    const start = performance.now();
    const tick = (now) => {
      const phase = (now - start) / 1000;
      setBars(getVisualizerLevels(12, phase));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying]);

  return (
    <div className="w-full relative rounded-3xl overflow-hidden p-5 transition-all backdrop-blur-2xl border shadow-2xl bg-black/20 border-white/30 flex flex-col gap-4">
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-white" />
          <span
            className="text-xs font-extrabold uppercase tracking-widest text-white"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            Experience Audio Visuals
          </span>
        </div>
        <button
          type="button"
          onClick={onTogglePlay}
          className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-black/30 hover:bg-black/50 border border-white/30 text-white transition-all shadow-md cursor-pointer"
          style={{ fontFamily: "'Poppins', sans-serif" }}
        >
          {isPlaying ? '🔊 PLAYING SOUND' : '🔇 TAP TO HEAR'}
        </button>
      </div>

      <div className="relative z-10 grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-black/20 border border-white/20 text-center">
          <span className="text-2xl mb-1">🎧</span>
          <span
            className="text-xs font-extrabold text-white"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            Best with Headphones
          </span>
          <span
            className="text-[10px] text-amber-300 font-bold mt-0.5"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            {chakra?.frequency}
          </span>
        </div>
        <div className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-black/20 border border-white/20 text-center">
          <span className="text-2xl mb-1">⏱️</span>
          <span
            className="text-xs font-extrabold text-white font-mono"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            {formatCountdown(remainingSec)}
          </span>
          <span
            className="text-[10px] text-slate-100 mt-0.5"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            {durationMin} min session
          </span>
        </div>
      </div>

      {/* Timer presets & Volume */}
      <div className="relative z-10 bg-black/30 rounded-2xl p-3.5 border border-white/20 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] font-bold text-white/90">Session Timer</span>
          <div className="flex items-center gap-1.5">
            {TIMER_PRESETS_MIN.map((m) => (
              <button
                key={m}
                type="button"
                disabled={isPlaying}
                onClick={() => onDurationChange(m)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  durationMin === m
                    ? 'bg-white text-black'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold text-white/90 shrink-0">
            Volume {Math.round(volume * 100)}%
          </span>
          <input
            aria-label="Tone volume"
            type="range"
            min="0.05"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            className="w-full accent-white cursor-pointer"
          />
        </div>

        <label className="flex items-center justify-between text-[11px] text-white/80 cursor-pointer">
          <span>Pause automatically when tab is hidden</span>
          <input
            type="checkbox"
            checked={pauseOnHidden}
            onChange={(e) => onTogglePauseOnHidden(e.target.checked)}
            className="accent-emerald-400"
          />
        </label>
      </div>

      {/* Live AnalyserNode Visualizer */}
      <div className="relative z-10 bg-black/30 rounded-2xl p-3 border border-white/20">
        <div className="flex items-center justify-between mb-1.5">
          <span
            className="text-[11px] font-bold text-white"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            Solfeggio Pure Sine Resonance
          </span>
          <span
            className="text-[11px] font-mono text-amber-300 font-bold"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          >
            {chakra?.frequency}
          </span>
        </div>
        <div className="h-10 flex items-end justify-between gap-1 pt-1">
          {bars.map((val, idx) => (
            <div
              key={idx}
              className="flex-1 rounded-full transition-all duration-75"
              style={{
                height: `${val}%`,
                backgroundColor: '#FFFFFF',
                boxShadow: isPlaying ? '0 0 8px #FFFFFF' : 'none',
                opacity: isPlaying ? 0.95 : 0.45,
              }}
            />
          ))}
        </div>
      </div>

      {/* Your practice strip */}
      {stats && (
        <div className="relative z-10 rounded-2xl bg-black/35 border border-white/15 px-4 py-3 flex items-center justify-between text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-white/60 font-bold">
              Your Practice
            </div>
            <div className="text-white/90 font-semibold mt-0.5">
              {stats.streakDays}d streak · {stats.totalMinutes} min · {stats.completedSessions}{' '}
              completed
            </div>
          </div>
          <span className="text-[10px] text-amber-300 font-mono">
            {stats.minutesByChakra?.[toApiChakraId(chakra?.id)] ?? 0}m here
          </span>
        </div>
      )}
    </div>
  );
}

function HealingWorkspace({ currentChakra = 'heart', onChakraChange }) {
  const { isSignedIn } = useAppAuth();
  const queryClient = useQueryClient();

  const [selectedId, setSelectedId] = useState(() => getChakraById(currentChakra).id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [volume, setVolume] = useState(0.65);
  const [durationMin, setDurationMin] = useState(5);
  const [remainingSec, setRemainingSec] = useState(5 * 60);
  const [pauseOnHidden, setPauseOnHidden] = useState(true);
  const [statusNote, setStatusNote] = useState('');

  const activeServerSessionIdRef = useRef(null);
  const sessionStartMsRef = useRef(null);

  useEffect(() => {
    if (currentChakra) {
      setSelectedId(getChakraById(currentChakra).id);
    }
  }, [currentChakra]);

  const statsQuery = useQuery({
    queryKey: ['healing', 'stats'],
    queryFn: () => apiClient.getHealingStats(),
    enabled: Boolean(isSignedIn),
    staleTime: 30_000,
  });

  const chakra = getChakraById(selectedId);
  const glowColor = CHAKRA_GLOW_COLORS[selectedId] || chakra?.color || '#00FF66';
  const radialBg = CHAKRA_RADIAL_BACKGROUNDS[selectedId] || CHAKRA_RADIAL_BACKGROUNDS.heart;
  const twGrad = CHAKRA_BG_GRADIENTS[selectedId] || CHAKRA_BG_GRADIENTS.heart;

  const finalizeActiveSession = useCallback(
    async (completed) => {
      stopSolfeggioTone();
      setIsPlaying(false);

      const sessionId = activeServerSessionIdRef.current;
      const startMs = sessionStartMsRef.current;
      activeServerSessionIdRef.current = null;
      sessionStartMsRef.current = null;

      if (sessionId && isSignedIn) {
        const elapsed = startMs ? Math.max(0, Math.round((Date.now() - startMs) / 1000)) : 0;
        try {
          const res = await apiClient.endHealingSession(sessionId, {
            durationSeconds: elapsed,
            completed,
          });
          if (completed && res.completedActionId) {
            setStatusNote('Session complete — your open practice step was also checked off.');
          } else if (completed) {
            setStatusNote('Practice complete. Notice how your body feels before moving on.');
          }
          await queryClient.invalidateQueries({ queryKey: ['healing', 'stats'] });
        } catch {
          // non-blocking telemetry failure
        }
      } else if (completed) {
        setStatusNote('Practice complete. Notice how your body feels before moving on.');
      }
    },
    [isSignedIn, queryClient]
  );

  // Stop & disconnect cleanly on unmount
  useEffect(() => {
    return () => {
      stopSolfeggioTone();
      const sid = activeServerSessionIdRef.current;
      if (sid && isSignedIn) {
        const elapsed = sessionStartMsRef.current
          ? Math.max(0, Math.round((Date.now() - sessionStartMsRef.current) / 1000))
          : 0;
        void apiClient.endHealingSession(sid, { durationSeconds: elapsed, completed: false }).catch(() => {});
      }
    };
  }, [isSignedIn]);

  // Countdown tick while playing
  useEffect(() => {
    if (!isPlaying) return undefined;
    const interval = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          playCompletionChime();
          void finalizeActiveSession(true);
          return durationMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, durationMin, finalizeActiveSession]);

  // Tab visibility auto-pause
  useEffect(() => {
    if (!isPlaying || !pauseOnHidden) return undefined;
    const onVisibilityChange = () => {
      if (document.hidden) {
        void finalizeActiveSession(false);
        setStatusNote('Paused automatically while tab was hidden.');
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isPlaying, pauseOnHidden, finalizeActiveSession]);

  const handleSelectChakra = (id) => {
    setSelectedId(id);
    setDropdownOpen(false);
    if (onChakraChange) onChakraChange(toApiChakraId(id));
    if (isPlaying) {
      playSolfeggioTone(getChakraById(id).frequencyNumber || 639, volume);
    }
  };

  const handleToggleHealing = async () => {
    setStatusNote('');
    if (isPlaying) {
      await finalizeActiveSession(false);
      setRemainingSec(durationMin * 60);
      return;
    }

    const started = playSolfeggioTone(chakra.frequencyNumber || 639, volume);
    if (!started) {
      setStatusNote('Web Audio is unavailable in this browser.');
      return;
    }

    setRemainingSec(durationMin * 60);
    sessionStartMsRef.current = Date.now();
    setIsPlaying(true);

    if (isSignedIn) {
      try {
        const res = await apiClient.startHealingSession({
          chakra: toApiChakraId(chakra.id),
          frequencyHz: chakra.frequencyNumber || 639,
        });
        activeServerSessionIdRef.current = res.session.id;
      } catch {
        // non-blocking
      }
    }
  };

  const handleVolumeChange = (nextVol) => {
    setVolume(nextVol);
    setSolfeggioVolume(nextVol);
  };

  const handleDurationChange = (mins) => {
    setDurationMin(mins);
    setRemainingSec(mins * 60);
  };

  return (
    <div
      className={`w-full relative text-white font-sans select-none transition-all duration-1000 p-6 rounded-3xl bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] ${twGrad}`}
      style={{
        background: radialBg,
        boxShadow: isPlaying ? `inset 0 0 60px ${glowColor}88, 0 0 80px ${glowColor}33` : 'none',
      }}
    >
      <div className="w-full flex items-center justify-between backdrop-blur-md bg-black/40 border border-white/20 p-3 px-5 rounded-2xl mb-8 shadow-xl relative z-[100] gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md">
          <span
            className="w-2.5 h-2.5 rounded-full shadow-[0_0_8px_currentColor] animate-pulse"
            style={{ backgroundColor: glowColor }}
          />
          <span className="text-xs font-extrabold tracking-widest text-white uppercase font-['Poppins']">
            ✦ SOLFEGGIO PRACTICE
          </span>
        </div>

        <div className="relative z-[100]">
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 px-5 py-2 rounded-full bg-black/50 hover:bg-black/70 border border-white/30 backdrop-blur-md shadow-lg text-xs font-extrabold text-white cursor-pointer font-['Poppins']"
          >
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/50 shadow-[0_0_10px_currentColor]"
              style={{ backgroundColor: glowColor }}
            />
            <span>{chakra.name}</span>
            <span className="text-[10px] text-white/90">▼</span>
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-12 w-64 p-2.5 rounded-2xl bg-black/95 backdrop-blur-2xl border border-white/30 shadow-[0_10px_40px_rgba(0,0,0,0.8)] z-[100] space-y-1">
              <div className="px-3 py-1.5 text-[10px] uppercase font-extrabold text-slate-300 border-b border-white/15 mb-1 font-['Poppins']">
                Select Energy Center
              </div>
              <div className="max-h-[220px] overflow-y-auto pointer-events-auto scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent space-y-1 pr-1">
                {CHAKRAS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectChakra(c.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      c.id === chakra.id
                        ? 'bg-white/30 text-white font-bold'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full border border-white/40 shadow-[0_0_8px_currentColor]"
                        style={{ backgroundColor: CHAKRA_GLOW_COLORS[c.id] || c.color }}
                      />
                      <span className="font-['Poppins']">{c.name}</span>
                    </div>
                    <span className="text-[10px] text-slate-300 font-mono font-bold">
                      {c.frequency}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div className="flex flex-col items-center text-center space-y-6">
          <ChakraCenterDisplay chakra={{ ...chakra, color: glowColor }} isPlaying={isPlaying} />

          <section className="space-y-2 max-w-md">
            <div className="text-xs font-extrabold tracking-widest text-purple-300 uppercase font-['Poppins']">
              <span>Relaxation &amp; Reflection Sound Practice</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight text-white drop-shadow-md font-['Poppins']">
              {chakra.name}
            </h1>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300 font-['Poppins']">
              {chakra.sanskrit} • {chakra.frequency} Solfeggio Resonance
            </p>
            <p className="text-sm text-gray-200 leading-relaxed pt-2 font-medium font-['Poppins']">
              {chakra.description}
            </p>
          </section>

          {statusNote && (
            <div className="w-full max-w-md rounded-xl bg-black/45 border border-white/20 px-4 py-2 text-xs text-cyan-200">
              {statusNote}
            </div>
          )}

          <div className="w-full max-w-md flex flex-col gap-3 items-center">
            <div className="w-full relative">
              <button
                type="button"
                onClick={() => void handleToggleHealing()}
                className={`relative w-full py-4 px-6 rounded-full flex items-center justify-center gap-3 text-white font-black text-base tracking-wide shadow-2xl transition-all duration-300 border backdrop-blur-xl cursor-pointer ${
                  isPlaying
                    ? 'bg-red-950/70 hover:bg-red-900/80 border-red-500/80 text-red-100 shadow-[0_0_30px_rgba(239,68,68,0.5)]'
                    : 'bg-black/25 hover:bg-black/45 border-white/40 shadow-[0_0_20px_rgba(255,255,255,0.15)]'
                }`}
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                <span className="text-xl">{isPlaying ? '⏹' : '▶'}</span>
                <span
                  className="uppercase tracking-wider"
                  style={{ fontFamily: "'Poppins', sans-serif" }}
                >
                  {isPlaying ? 'Stop Healing' : 'Begin Healing'}
                </span>
              </button>
            </div>
            <p className="text-[11px] text-white/60 leading-relaxed text-center">
              Drawing on research such as Lightening the Mind (Scientific Reports, 2024), Optimal
              Sound-Color Matching (Complementary Therapies in Medicine, 2026), and NIMHANS&apos;s
              Nada Yoga research (2023), we bring the best of spirituality via technology,
              personalised for you, every moment.
            </p>
          </div>
        </div>

        <div className="flex flex-col space-y-6">
          <AudioVisualsCard
            chakra={{ ...chakra, color: glowColor }}
            isPlaying={isPlaying}
            onTogglePlay={() => void handleToggleHealing()}
            volume={volume}
            onVolumeChange={handleVolumeChange}
            durationMin={durationMin}
            onDurationChange={handleDurationChange}
            remainingSec={remainingSec}
            pauseOnHidden={pauseOnHidden}
            onTogglePauseOnHidden={setPauseOnHidden}
            stats={statsQuery.data}
          />
        </div>
      </div>
    </div>
  );
}

export default function HealingPage() {
  const { isSignedIn } = useAppAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryChakra = searchParams.get('chakra');
  const [chakra, setChakra] = useState(queryChakra || 'heart');
  const manualSelectionRef = useRef(Boolean(queryChakra));

  const latestQuery = useQuery({
    queryKey: ['telemetry', 'latest'],
    queryFn: () => apiClient.getTelemetryLatest(),
    enabled: Boolean(isSignedIn) && !queryChakra,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (queryChakra) {
      manualSelectionRef.current = true;
      setChakra(queryChakra);
      return;
    }
    if (!manualSelectionRef.current && latestQuery.data?.snapshot) {
      setChakra(pickRecommendedChakra(latestQuery.data.snapshot));
    }
  }, [queryChakra, latestQuery.data]);

  const handleChakraChange = (nextApiChakraId) => {
    manualSelectionRef.current = true;
    setChakra(nextApiChakraId);
    const next = new URLSearchParams(searchParams);
    next.set('chakra', nextApiChakraId);
    setSearchParams(next, { replace: true });
  };

  return (
    <HealingBackdrop showFooter={false}>
      <HealingWorkspace currentChakra={chakra} onChakraChange={handleChakraChange} />
    </HealingBackdrop>
  );
}

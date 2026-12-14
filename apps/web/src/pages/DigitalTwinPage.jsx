import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  ArrowRight,
  CircleCheck,
  Image as ImageIcon,
  Pencil,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import MatrixTwinAvatar from '../components/MatrixTwinAvatar';
import { useAppAuth } from '../context/AuthWrapper';
import { ApiClientError, apiClient } from '../lib/api';
import { playHapticTone } from '../services/audioService';
import { formatDigitalTwinName } from '../utils/userDisplay';
import { useProfilePhoto } from '../hooks/useProfilePhoto';


function ParticleGridCanvas({ intensity = 1 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    let rafId;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resize();
    window.addEventListener('resize', resize);

    const count = Math.floor(65 * intensity);
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() * 2 + 0.5,
      speedX: (Math.random() - 0.5) * 0.4,
      speedY: (Math.random() - 0.5) * 0.4 - 0.1,
      alpha: Math.random() * 0.7 + 0.1,
      pulseSpeed: Math.random() * 0.02 + 0.005,
      pulseAngle: Math.random() * Math.PI * 2,
    }));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const bgGrad = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        50,
        canvas.width / 2,
        canvas.height / 2,
        Math.max(canvas.width, canvas.height) / 1.2
      );
      bgGrad.addColorStop(0, 'rgba(15, 15, 20, 0.4)');
      bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0.95)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.lineWidth = 1;
      const step = 80;
      for (let x = 0; x < canvas.width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.speedX;
        p.y += p.speedY;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        p.pulseAngle += p.pulseSpeed;

        const alpha = p.alpha + Math.sin(p.pulseAngle) * 0.25;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0.05, Math.min(1, alpha))})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    render();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    />
  );
}

function FrameContainer({ children }) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center px-2">
      {/* Lanyard clip accent */}
      <div className="w-10 h-3 rounded-t-lg bg-gradient-to-b from-emerald-400/40 to-white/10 border border-b-0 border-emerald-400/40 flex items-center justify-center">
        <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#00ff41]" />
      </div>

      <div
        className="relative w-full max-w-[390px] max-h-[calc(100dvh-116px)] rounded-[28px] border border-emerald-400/35 bg-gradient-to-b from-[#090d14] via-[#04060a] to-[#070b12] shadow-[0_0_60px_rgba(0,255,65,0.12),0_25px_50px_-12px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden ring-1 ring-white/15 select-none"
      >
        {/* ID Card lanyard punch slot & security header */}
        <div className="px-5 pt-3 pb-2.5 border-b border-white/10 bg-white/[0.03] flex flex-col items-center gap-2 shrink-0">
          <div className="w-14 h-2 rounded-full bg-black border border-white/25 shadow-inner" />
        </div>

        <div className="w-full flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col scrollbar-thin relative">
          {children}
        </div>
      </div>
    </div>
  );
}

function TwinSetupStep({
  twinName,
  avatarUrl,
  onUploadAvatar,
  uploadingAvatar,
  filterMode,
  setFilterMode,
  overlayPattern,
  setOverlayPattern,
  auraIntensity,
  setAuraIntensity,
  onUnlock,
  savingTwin,
  errorNotice,
  playHaptic,
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      playHaptic();
      void onUploadAvatar(file);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.4 }}
      className="w-full max-w-md mx-auto flex flex-col justify-start text-left px-3 py-2 space-y-3.5"
    >
      <div className="text-center space-y-2 pt-1">
        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full border border-white/20 bg-white/5 backdrop-blur-md">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
          <span className="text-[10px] tracking-widest uppercase font-semibold text-white/90">
            KAAL QUANT PROTOCOL
          </span>
        </div>
        <div className="flex justify-center my-2 cursor-pointer" onClick={playHaptic}>
          <img
            src="/logo_in_white.svg"
            alt="Kaal Quant Logo"
            className="h-11 w-auto max-w-[160px] object-contain px-3.5 py-1.5 transition-transform hover:scale-105"
            onError={(e) => {
              e.target.src = '/logo.png';
              e.target.className = 'h-8 w-auto object-contain';
            }}
          />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
          Reflective Twin
        </h1>
        <p className="text-xs sm:text-sm text-spiritual-200 font-normal max-w-sm mx-auto leading-relaxed">
          Customize your monochrome mirror card for{' '}
          <span className="font-bold text-white">{twinName || 'Your Twin'}</span>.
        </p>
      </div>

      {errorNotice && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-[11px] text-rose-200">
          {errorNotice}
        </div>
      )}

      <div className="glass-panel p-3 rounded-xl border border-white/15 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[11px] font-semibold text-white">Avatar Portrait</h3>
            <p className="text-[10px] text-spiritual-400 font-light">
              JPEG/PNG/WebP · max 2 MB · private storage
            </p>
          </div>
          <button
            type="button"
            disabled={uploadingAvatar}
            onClick={() => {
              playHaptic();
              fileInputRef.current?.click();
            }}
            className="py-1.5 px-2.5 rounded-lg bg-white text-black font-semibold text-[10px] flex items-center space-x-1 hover:bg-spiritual-100 transition-all cursor-pointer shadow disabled:opacity-60"
          >
            <Upload className="w-3 h-3" />
            <span>{uploadingAvatar ? 'Uploading…' : 'Upload Photo'}</span>
          </button>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center space-x-3 pt-0.5">
          <div className="relative flex-shrink-0">
            <MatrixTwinAvatar
              avatarUrl={avatarUrl}
              alt="Digital Twin Avatar"
              filterMode={filterMode}
              auraIntensity={auraIntensity}
              sizeClass="w-16 h-16 rounded-full"
            />
            <svg
              className="absolute inset-0 w-full h-full text-emerald-300/45 z-20 pointer-events-none"
              viewBox="0 0 100 100"
            >
              {overlayPattern === 'halo' && (
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.75"
                  strokeDasharray="3 3"
                />
              )}
              {overlayPattern === 'grid' && (
                <polygon
                  points="50,4 96,50 50,96 4,50"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.75"
                />
              )}
              {overlayPattern === 'matrix' && (
                <>
                  <polygon
                    points="50,6 90,85 10,85"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.75"
                  />
                  <polygon
                    points="50,94 90,15 10,15"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.75"
                  />
                </>
              )}
            </svg>
          </div>

          <div className="flex-1 space-y-1.5">
            <div>
              <span className="text-[9px] text-spiritual-400 uppercase tracking-wider block mb-0.5">
                B&amp;W Filter:
              </span>
              <div className="flex space-x-1">
                {[
                  { id: 'dramatic', label: 'Dramatic' },
                  { id: 'ethereal', label: 'Ethereal' },
                  { id: 'mystic', label: 'Noir' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playHaptic();
                      setFilterMode(opt.id);
                    }}
                    className={`flex-1 py-0.5 px-1 rounded text-[9px] font-medium border transition-all cursor-pointer ${filterMode === opt.id
                      ? 'bg-white text-black border-white font-bold'
                      : 'border-white/10 text-spiritual-300 hover:text-white'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[9px] text-spiritual-400 uppercase tracking-wider block mb-0.5">
                Sacred Ring:
              </span>
              <div className="flex space-x-1">
                {[
                  { id: 'halo', label: 'Halo' },
                  { id: 'grid', label: 'Grid' },
                  { id: 'matrix', label: 'Matrix' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playHaptic();
                      setOverlayPattern(opt.id);
                    }}
                    className={`flex-1 py-0.5 px-1 rounded text-[9px] font-medium border transition-all cursor-pointer ${overlayPattern === opt.id
                      ? 'bg-white text-black border-white font-bold'
                      : 'border-white/10 text-spiritual-300 hover:text-white'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-0.5 pt-0.5">
          <div className="flex justify-between text-[9px] text-spiritual-400">
            <span>Ring Glow Intensity</span>
            <span className="text-white font-semibold">{auraIntensity}%</span>
          </div>
          <input
            type="range"
            min="20"
            max="100"
            value={auraIntensity}
            onChange={(e) => setAuraIntensity(Number(e.target.value))}
            className="w-full accent-white bg-spiritual-800 rounded-lg cursor-pointer h-1"
          />
        </div>
      </div>

      <motion.button
        type="button"
        disabled={savingTwin || !twinName.trim()}
        whileHover={{ scale: 1.01, boxShadow: '0 0 20px rgba(255,255,255,0.3)' }}
        whileTap={{ scale: 0.99 }}
        onClick={() => {
          playHaptic();
          void onUnlock();
        }}
        className="w-full py-3 px-4 rounded-xl bg-white text-black font-bold text-xs tracking-wider uppercase shadow-[0_0_20px_rgba(255,255,255,0.25)] flex items-center justify-center space-x-2 group cursor-pointer hover:bg-spiritual-100 transition-colors mt-1 disabled:opacity-60"
      >
        <span>{savingTwin ? 'Saving Twin…' : 'Synthesize & View Soul Card'}</span>
        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
      </motion.button>
    </motion.div>
  );
}

function SoulMatrixCardStep({
  twinName,
  avatarUrl,
  filterMode,
  auraIntensity,
  soulCard,
  onUploadAvatar,
  uploadingAvatar,
  playHaptic,
}) {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useTransform(mouseY, [-100, 100], [10, -10]);
  const rotateY = useTransform(mouseX, [-100, 100], [-10, 10]);

  useEffect(() => {
    if (!soulCard?.unlocked) return;
    try {
      confetti({
        particleCount: 40,
        spread: 55,
        origin: { y: 0.6 },
        colors: ['#ffffff', '#a1a1aa', '#c084fc', '#38bdf8'],
      });
    } catch {
      // ignore confetti errors
    }
  }, [soulCard?.unlocked]);

  const displayName = (twinName && twinName.trim()) || 'Digital Twin';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'DT';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-xl mx-auto h-full flex flex-col justify-between text-left px-4 py-3 space-y-2"
    >
      <div className="text-center space-y-1">
        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full border border-white/30 bg-white/10 text-[11px] font-medium text-white uppercase">
          <img
            src="/icons/twin-icon.png"
            alt="Digital Twin"
            className="w-5 h-5 rounded-full object-cover"
          />
          <span>{soulCard?.unlocked ? 'MY DIGITAL TWIN' : 'DIGITAL TWIN'}</span>
        </div>
      </div>

      <div
        className="my-2 flex-1 flex items-center justify-center perspective-1000"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          mouseX.set(e.clientX - (rect.left + rect.width / 2));
          mouseY.set(e.clientY - (rect.top + rect.height / 2));
        }}
        onMouseLeave={() => {
          mouseX.set(0);
          mouseY.set(0);
        }}
      >
        <motion.div
          style={{ rotateX, rotateY }}
          whileHover={{ scale: 1.02 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          className="relative w-full max-w-[340px] rounded-3xl p-6 border border-emerald-400/35 bg-gradient-to-b from-spiritual-850 via-black to-spiritual-950 shadow-[0_0_50px_rgba(0,255,65,0.12)] overflow-hidden flex flex-col items-center text-center"
        >
          <div className="w-full flex items-center justify-center border-b border-white/10 pb-3 mb-6">
            <span className="text-[10px] sm:text-xs font-bold tracking-widest text-white whitespace-nowrap uppercase">
              Get More Mental Space and Time
            </span>
          </div>

          <div className="relative">
            <MatrixTwinAvatar
              avatarUrl={avatarUrl}
              alt={displayName}
              filterMode={filterMode}
              auraIntensity={auraIntensity}
              sizeClass="w-[min(192px,24dvh)] h-[min(192px,24dvh)] rounded-2xl"
              initials={initials}
            />
            <input
              type="file"
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  playHaptic();
                  void onUploadAvatar(file);
                }
              }}
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => {
                playHaptic();
                fileInputRef.current?.click();
              }}
              aria-label="Edit photo"
              title="Edit photo"
              className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-black/85 border border-emerald-400/60 text-emerald-300 hover:text-white hover:border-emerald-300 shadow-[0_0_12px_rgba(0,255,65,0.45)] flex items-center justify-center cursor-pointer transition-all hover:scale-110 disabled:opacity-50"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-5 space-y-1">
            <div className="text-[10px] text-emerald-300/80 uppercase tracking-widest font-semibold">
              my Digital Twin's Name
            </div>
            <div className="text-2xl font-extrabold text-white tracking-wide">
              {displayName}
            </div>
          </div>
        </motion.div>
      </div>

      <div className="pt-1">
        <button
          type="button"
          onClick={() => {
            playHaptic();
            navigate('/twin-chat');
          }}
          className="w-full py-3.5 px-4 rounded-xl bg-black/95 border border-emerald-400/55 hover:border-emerald-300 hover:bg-emerald-950/40 text-emerald-300 hover:text-white font-bold text-xs tracking-[0.2em] uppercase shadow-[0_0_22px_rgba(0,255,65,0.22),inset_0_1px_0_rgba(255,255,255,0.12)] flex items-center justify-center space-x-2 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <span>Let&apos;s Start</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}

export default function DigitalTwinPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: authUser, profile: authProfile, refreshProfile } = useAppAuth();

  const twinName = formatDigitalTwinName(authProfile, authUser);

  useEffect(() => {
    try {
      window.localStorage?.setItem(`sai_twin_edit_visited_${authUser?.id || 'anon'}`, '1');
    } catch {
      // ignore storage errors
    }
  }, [authUser?.id]);

  const [step, setStep] = useState(1);
  const { avatarUrl, uploadPhoto, uploading: uploadingAvatar } = useProfilePhoto();
  const [filterMode, setFilterMode] = useState('dramatic');
  const [overlayPattern, setOverlayPattern] = useState('halo');
  const [auraIntensity, setAuraIntensity] = useState(85);
  const [errorNotice, setErrorNotice] = useState('');

  const twinQuery = useQuery({
    queryKey: ['twin'],
    queryFn: () => apiClient.getTwin(),
    retry: (count, err) => {
      if (err instanceof ApiClientError && err.status === 404) return false;
      return count < 1;
    },
  });

  useEffect(() => {
    const serverTwin = twinQuery.data?.profile;
    if (serverTwin) {

      setFilterMode(serverTwin.filter || 'dramatic');
      setAuraIntensity(serverTwin.auraIntensity ?? 85);
      setStep(2);
    }
  }, [twinQuery.data]);

  const grantConsentMutation = useMutation({
    mutationFn: () => apiClient.recordConsent({ kind: 'twin', version: 'v1', granted: true }),
    onSuccess: async () => {
      await refreshProfile();
      await queryClient.invalidateQueries({ queryKey: ['twin'] });
    },
  });

  const saveTwinMutation = useMutation({
    mutationFn: () =>
      apiClient.upsertTwin({
        twinName: twinName.trim(),
        filter: filterMode,
        auraIntensity,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['twin'] });
      setStep(2);
    },
    onError: (err) => {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to save Digital Twin profile.');
    },
  });

  const handleUploadAvatar = async (file) => {
    setErrorNotice('');
    try { await uploadPhoto(file); }
    catch (err) { setErrorNotice(err instanceof Error ? err.message : 'Photo upload failed.'); }
  };

  const playHaptic = () => playHapticTone();

  const featureDisabled =
    twinQuery.error instanceof ApiClientError && twinQuery.error.status === 404;

  const isConsented = Boolean(twinQuery.data?.consented);

  return (
    <AuroraBackground>
      <div
        className="relative h-screen w-full text-white font-sans overflow-hidden flex flex-col items-center justify-center px-4"
        style={{ height: '100dvh', paddingTop: 76, paddingBottom: 12 }}
      >
        <ParticleGridCanvas intensity={1.1} />
        <main className="relative z-10 w-full h-full max-w-md mx-auto flex flex-col items-center justify-center min-h-0">
          {featureDisabled ? (
            <div className="glass-panel p-6 rounded-2xl border border-white/15 bg-black/70 text-center space-y-4">
              <h1 className="text-lg font-bold text-white">Digital Twin Disabled</h1>
              <p className="text-xs text-white/75">
                Digital Twin mode is currently turned off in environment configuration.
              </p>
              <button
                type="button"
                onClick={() => navigate('/chat')}
                className="px-5 py-2.5 rounded-full bg-white text-black text-xs font-bold cursor-pointer"
              >
                Open SAI Chat
              </button>
            </div>
          ) : twinQuery.isLoading ? (
            <div className="w-[380px] h-[680px] rounded-[44px] bg-white/5 border border-white/10 animate-pulse" />
          ) : !isConsented ? (
            <FrameContainer currentStep={1} setCurrentStep={() => { }}>
              <div className="px-6 py-10 flex flex-col items-center text-center space-y-5 my-auto">
                <div className="w-12 h-12 rounded-full bg-purple-600/25 border border-purple-400/40 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-purple-300" />
                </div>
                <h1 className="text-xl font-bold text-white">Activate Digital Twin</h1>
                <p className="text-xs text-white/75 leading-relaxed">
                  Your Digital Twin acts as a calm, reflective mirror of your best-aligned self,
                  drawing strictly on memories, insights, and Soul Card telemetry you have chosen to
                  share. It never predicts the future or replaces human/clinical support.
                </p>
                <div className="w-full space-y-2.5 pt-2">
                  <button
                    type="button"
                    disabled={grantConsentMutation.isPending}
                    onClick={() => grantConsentMutation.mutate()}
                    className="w-full py-3 rounded-xl bg-white text-black font-bold text-xs uppercase cursor-pointer"
                  >
                    {grantConsentMutation.isPending ? 'Enabling…' : 'Enable Digital Twin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/chat')}
                    className="w-full py-2.5 rounded-xl border border-white/15 text-white/70 text-xs cursor-pointer"
                  >
                    Not Now
                  </button>
                </div>
              </div>
            </FrameContainer>
          ) : (
            <FrameContainer currentStep={step} setCurrentStep={setStep}>
              <AnimatePresence mode="wait">
                {step === 1 && (
                  <TwinSetupStep
                    key="step1"
                    twinName={twinName}
                    avatarUrl={avatarUrl}
                    onUploadAvatar={handleUploadAvatar}
                    uploadingAvatar={uploadingAvatar}
                    filterMode={filterMode}
                    setFilterMode={setFilterMode}
                    overlayPattern={overlayPattern}
                    setOverlayPattern={setOverlayPattern}
                    auraIntensity={auraIntensity}
                    setAuraIntensity={setAuraIntensity}
                    onUnlock={() => saveTwinMutation.mutate()}
                    savingTwin={saveTwinMutation.isPending}
                    errorNotice={errorNotice}
                    playHaptic={playHaptic}
                  />
                )}

                {step === 2 && (
                  <SoulMatrixCardStep
                    key="step2"
                    twinName={twinName}
                    avatarUrl={avatarUrl}
                    filterMode={filterMode}
                    auraIntensity={auraIntensity}
                    soulCard={twinQuery.data?.soulCard}
                    onUploadAvatar={handleUploadAvatar}
                    uploadingAvatar={uploadingAvatar}
                    playHaptic={playHaptic}
                  />
                )}
              </AnimatePresence>
            </FrameContainer>
          )}
        </main>
      </div>
    </AuroraBackground>
  );
}

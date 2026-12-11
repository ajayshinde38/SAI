import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Battery,
  CircleCheck,
  Cpu,
  Image as ImageIcon,
  RefreshCw,
  Share2,
  ShieldCheck,
  Signal,
  Sparkles,
  Upload,
  Wifi,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import { useAppAuth } from '../context/AuthWrapper';
import { ApiClientError, apiClient } from '../lib/api';
import { playHapticTone } from '../services/audioService';
import { shareSoulCardImage } from '../utils/soulCardShare';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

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

function FrameContainer({ children, currentStep, setCurrentStep }) {
  const [timeLabel, setTimeLabel] = useState('');
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTimeLabel(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    update();
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="w-full min-h-[calc(100vh-65px)] flex flex-col items-center justify-center py-4 px-2">
      <div className="relative w-full max-w-[380px] h-[750px] rounded-[44px] border-[8px] border-spiritual-800 bg-black shadow-[0_0_50px_rgba(255,255,255,0.08),0_25px_50px_-12px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden ring-1 ring-white/20 select-none">
        <div className="absolute top-0 inset-x-0 h-10 bg-black z-50 flex items-center justify-between px-6 pt-1">
          <span className="text-[11px] font-semibold text-white font-mono tracking-tight">
            {timeLabel}
          </span>
          <div className="w-20 h-4 bg-spiritual-900 rounded-full border border-white/10 flex items-center justify-end px-2 space-x-1">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/80 animate-pulse" />
            <div className="w-1 h-1 rounded-full bg-white/40" />
          </div>
          <div className="flex items-center space-x-1 text-white/80">
            <Signal className="w-3 h-3" />
            <Wifi className="w-3 h-3" />
            <Battery className="w-3.5 h-3.5 fill-white" />
          </div>
        </div>
        <div className="w-full h-full pt-10 pb-6 overflow-y-auto overflow-x-hidden flex flex-col scrollbar-thin relative">
          {children}
        </div>
        <div className="absolute bottom-1.5 inset-x-0 flex justify-center pointer-events-none z-50">
          <div className="w-28 h-1 bg-white/40 rounded-full" />
        </div>
      </div>

      <div className="mt-3 flex items-center space-x-2 text-xs text-spiritual-400">
        <span>View {currentStep} of 2</span>
        <span>•</span>
        <button
          type="button"
          onClick={() => setCurrentStep(1)}
          disabled={currentStep === 1}
          className="hover:text-white disabled:opacity-30 underline cursor-pointer"
        >
          Setup View
        </button>
        <span>/</span>
        <button
          type="button"
          onClick={() => setCurrentStep(2)}
          disabled={currentStep === 2}
          className="hover:text-white disabled:opacity-30 underline cursor-pointer"
        >
          Soul Card View
        </button>
      </div>
    </div>
  );
}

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

async function cropAndPrepareAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

        const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, 0.88);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ mimeType, base64, previewUrl: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function TwinSetupStep({
  twinName,
  setTwinName,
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

      <div className="glass-panel p-3.5 rounded-xl border border-white/20 bg-black/60 backdrop-blur-xl shadow-lg space-y-1.5">
        <label
          htmlFor="twin-name-input"
          className="text-[10px] uppercase tracking-wider font-semibold text-spiritual-400 block"
        >
          Digital Twin Name
        </label>
        <input
          id="twin-name-input"
          type="text"
          maxLength={80}
          value={twinName}
          onChange={(e) => setTwinName(e.target.value)}
          className="w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-sm font-bold text-white outline-none focus:border-purple-400"
          placeholder="Seeker 2.0"
        />
      </div>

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
          <div className="relative w-16 h-16 rounded-full border-2 border-white/40 flex items-center justify-center bg-black flex-shrink-0 group overflow-hidden shadow-[0_0_15px_rgba(255,255,255,0.15)]">
            <div
              className="absolute inset-0 border border-white/40 rounded-full pointer-events-none z-20"
              style={{ opacity: auraIntensity / 100 }}
            />
            <svg
              className="absolute inset-0 w-full h-full text-white/40 z-20 pointer-events-none"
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
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Digital Twin Avatar"
                className={`w-full h-full object-cover ${getFilterClass(filterMode)}`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-1">
                <ImageIcon className="w-5 h-5 text-spiritual-500 mb-0.5" />
                <span className="text-[8px] text-spiritual-400">No Photo</span>
              </div>
            )}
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
                    className={`flex-1 py-0.5 px-1 rounded text-[9px] font-medium border transition-all cursor-pointer ${
                      filterMode === opt.id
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
                    className={`flex-1 py-0.5 px-1 rounded text-[9px] font-medium border transition-all cursor-pointer ${
                      overlayPattern === opt.id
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
            <span>Aura Glow Intensity</span>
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
  onReset,
  playHaptic,
}) {
  const navigate = useNavigate();
  const [shareLabel, setShareLabel] = useState('Share Soul Card');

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

  const handleShare = async () => {
    playHaptic();
    const res = await shareSoulCardImage({
      twinName: displayName,
      archetype: soulCard?.archetype || null,
      intuitiveAlignment: soulCard?.intuitiveAlignment ?? null,
      neuralFocus: soulCard?.neuralFocus ?? null,
    });
    setShareLabel(res === 'shared' ? 'Shared Card!' : 'Card Saved (PNG)');
    setTimeout(() => setShareLabel('Share Soul Card'), 2600);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-xl mx-auto flex flex-col justify-between text-left px-4 py-4 min-h-[580px] space-y-4"
    >
      <div className="text-center space-y-1">
        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full border border-white/30 bg-white/10 text-[11px] font-medium text-white uppercase">
          <CircleCheck className="w-3.5 h-3.5 text-white" />
          <span>{soulCard?.unlocked ? 'SOUL CARD ACTIVE' : 'TWIN READY'}</span>
        </div>
        <h2 className="text-xl font-bold text-white tracking-wide">Your Soul Matrix Card</h2>
      </div>

      <div
        className="my-2 flex justify-center perspective-1000"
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
          className="relative w-full max-w-[340px] rounded-3xl p-5 border border-white/30 bg-gradient-to-b from-spiritual-850 via-black to-spiritual-950 shadow-[0_0_50px_rgba(255,255,255,0.12)] overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
            <div className="flex items-center space-x-2">
              <img src="/logo.png" alt="Kaal Quant" className="w-6 h-auto" />
              <span className="text-xs font-bold tracking-widest text-white uppercase">
                KAAL QUANT
              </span>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded border border-white/20 text-spiritual-300">
              {soulCard?.unlocked ? `LIFE ${soulCard.lifeScore}/100` : 'LOCKED'}
            </span>
          </div>

          <div className="flex items-center space-x-4 mb-4">
            <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-white/40 bg-black flex-shrink-0 shadow-lg">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className={`w-full h-full object-cover ${getFilterClass(filterMode)}`}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xl font-bold text-white">
                  {initials}
                </div>
              )}
              <div
                className="absolute inset-0 border-2 border-white/40 rounded-2xl pointer-events-none"
                style={{ opacity: auraIntensity / 100 }}
              />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-spiritual-400 uppercase tracking-wider">
                Digital Twin:
              </div>
              <div className="text-lg font-bold text-white tracking-wide truncate max-w-[180px]">
                {displayName}
              </div>
              <div className="text-[11px] text-cyan-300 flex items-center space-x-1 mt-0.5 truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {soulCard?.archetype || soulCard?.topChakra || 'Reflective Mirror'}
                </span>
              </div>
            </div>
          </div>

          {!soulCard?.unlocked ? (
            <div className="border-t border-b border-white/10 py-4 my-2 text-center space-y-2.5">
              <p className="text-xs text-white/80">
                Chat with SAI first to unlock your Soul Card metrics.
              </p>
              <button
                type="button"
                onClick={() => navigate('/chat')}
                className="px-4 py-1.5 rounded-full bg-purple-600/80 hover:bg-purple-500 text-white text-[11px] font-bold cursor-pointer"
              >
                Open SAI Chat →
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 border-t border-b border-white/10 py-3 my-2 text-[11px]">
              <div>
                <div className="flex justify-between text-spiritual-300 mb-1">
                  <span>Intuitive Alignment</span>
                  <span className="text-white font-bold">{soulCard.intuitiveAlignment}%</span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-400 rounded-full transition-all"
                    style={{ width: `${soulCard.intuitiveAlignment}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-spiritual-300 mb-1">
                  <span>Neural Focus</span>
                  <span className="text-white font-bold">{soulCard.neuralFocus}%</span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 rounded-full transition-all"
                    style={{ width: `${soulCard.neuralFocus}%` }}
                  />
                </div>
              </div>
              {soulCard.tagline && (
                <p className="text-[11px] text-white/80 italic pt-1 leading-snug">
                  &ldquo;{soulCard.tagline}&rdquo;
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <Link
              to="/methodology"
              className="text-[10px] text-cyan-300/80 hover:text-cyan-200 underline underline-offset-2"
            >
              Methodology
            </Link>
            <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
          </div>
        </motion.div>
      </div>

      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={() => {
            playHaptic();
            navigate('/twin-chat');
          }}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white font-bold text-xs tracking-wider uppercase shadow-[0_0_25px_rgba(168,85,247,0.4)] flex items-center justify-center space-x-2 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <span>Chat With Digital Twin</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <div className="flex space-x-2">
          <button
            type="button"
            disabled={!soulCard?.unlocked}
            onClick={() => void handleShare()}
            className="flex-1 py-3 px-4 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-md"
          >
            <Share2 className="w-4 h-4" />
            <span>{shareLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHaptic();
              navigate('/soul-matrix');
            }}
            className="py-3 px-4 rounded-xl border border-white/30 bg-spiritual-900 text-white text-xs flex items-center justify-center space-x-1 hover:border-white cursor-pointer"
            title="Open Life Dashboard"
          >
            <Cpu className="w-4 h-4" />
            <span className="hidden sm:inline">Workspace</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            playHaptic();
            onReset();
          }}
          className="w-full py-2.5 px-4 rounded-xl border border-white/10 text-spiritual-400 hover:text-white text-xs flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Edit Twin Name &amp; Photo</span>
        </button>
      </div>
    </motion.div>
  );
}

export default function DigitalTwinPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile: authProfile, refreshProfile } = useAppAuth();

  const [step, setStep] = useState(1);
  const [twinName, setTwinName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [filterMode, setFilterMode] = useState('dramatic');
  const [overlayPattern, setOverlayPattern] = useState('halo');
  const [auraIntensity, setAuraIntensity] = useState(85);
  const [errorNotice, setErrorNotice] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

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
    const defaultName = `${(authProfile?.displayName || 'Seeker').split(' ')[0]} 2.0`;
    if (serverTwin) {
      setTwinName(serverTwin.twinName);
      setAvatarUrl(serverTwin.avatarUrl);
      setFilterMode(serverTwin.filter || 'dramatic');
      setAuraIntensity(serverTwin.auraIntensity ?? 85);
      setStep(2);
    } else if (!twinName) {
      setTwinName(defaultName);
    }
  }, [twinQuery.data, authProfile?.displayName, twinName]);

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
    if (!ALLOWED_TYPES.has(file.type)) {
      setErrorNotice('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES * 2) {
      setErrorNotice('Original file is too large; choose an image under 4 MB.');
      return;
    }
    setUploadingAvatar(true);
    try {
      const prepared = await cropAndPrepareAvatar(file);
      const uploaded = await apiClient.uploadTwinAvatar({
        mimeType: prepared.mimeType,
        base64: prepared.base64,
      });
      setAvatarUrl(uploaded.avatarUrl || prepared.previewUrl);
      await queryClient.invalidateQueries({ queryKey: ['twin'] });
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Avatar upload failed.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const playHaptic = () => playHapticTone();

  const featureDisabled =
    twinQuery.error instanceof ApiClientError && twinQuery.error.status === 404;

  const isConsented = Boolean(twinQuery.data?.consented);

  return (
    <AuroraBackground>
      <div className="relative min-h-screen w-full text-white font-sans overflow-x-hidden flex flex-col items-center justify-center py-6 px-4">
        <ParticleGridCanvas intensity={1.1} />
        <main className="relative z-10 w-full max-w-md mx-auto my-auto flex flex-col items-center justify-center">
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
            <FrameContainer currentStep={1} setCurrentStep={() => {}}>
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
                    setTwinName={setTwinName}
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
                    onReset={() => {
                      playHaptic();
                      setStep(1);
                    }}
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

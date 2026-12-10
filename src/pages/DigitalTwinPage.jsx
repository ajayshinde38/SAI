import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  Activity,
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
import { useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import { playHapticTone } from '../services/audioService';
import { getUserData } from '../services/storageService';

const TWIN_STORAGE_KEY = '@spiritual_digital_twin_profile';

function ParticleGridCanvas({ intensity = 1 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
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

      for (let i = 0; i < particles.length; i++) {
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

        for (let j = i + 1; j < particles.length; j++) {
          const other = particles[j];
          const dx = p.x - other.x;
          const dy = p.y - other.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 110) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(other.x, other.y);
            const lineAlpha = (1 - dist / 110) * 0.08 * alpha;
            ctx.strokeStyle = `rgba(255, 255, 255, ${lineAlpha})`;
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0 opacity-80"
    />
  );
}

function FrameContainer({ isMobileFrame, children, currentStep, setCurrentStep }) {
  const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (!isMobileFrame) {
    return (
      <div className="w-full min-h-[calc(100vh-65px)] flex flex-col items-center justify-start py-6 px-4">
        <div className="w-full max-w-lg mx-auto">{children}</div>
      </div>
    );
  }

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
          onClick={() => setCurrentStep(1)}
          disabled={currentStep === 1}
          className="hover:text-white disabled:opacity-30 underline cursor-pointer"
        >
          Setup View
        </button>
        <span>/</span>
        <button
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
      return 'grayscale(100%)';
  }
};

function TwinSetupStep({
  twinName,
  avatarImage,
  setAvatarImage,
  filterMode,
  setFilterMode,
  overlayPattern,
  setOverlayPattern,
  auraIntensity,
  setAuraIntensity,
  onUnlock,
  playHaptic,
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      playHaptic();
      const reader = new FileReader();
      reader.onload = (ev) => {
        setAvatarImage(ev.target.result);
      };
      reader.readAsDataURL(file);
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
            NEXT ARCHER PROTOCOL
          </span>
        </div>
        <div className="flex justify-center my-2 cursor-pointer" onClick={playHaptic}>
          <img
            src="/logo_in_white.svg"
            alt="Next Archer Logo"
            className="h-11 w-auto max-w-[160px] object-contain px-3.5 py-1.5 transition-transform hover:scale-105"
            onError={(e) => {
              e.target.src = '/logo.png';
              e.target.className = 'h-8 w-auto object-contain filter invert contrast-200';
            }}
          />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
          Congratulations!
        </h1>
        <h2 className="text-base sm:text-lg font-bold text-white/90 tracking-wide mt-1">
          You Have Unlocked Your Digital Twin
        </h2>
        <p className="text-xs sm:text-sm text-spiritual-200 font-normal max-w-sm mx-auto leading-relaxed mt-1.5">
          Upload a gallery photo to synthesize your monochrome soul card for{' '}
          <span className="font-bold text-white">{twinName || 'Archer_2.0'}</span>.
        </p>
      </div>

      <div className="glass-panel p-3.5 rounded-xl border border-white/20 bg-black/60 backdrop-blur-xl shadow-lg relative overflow-hidden">
        <div className="relative z-10">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-spiritual-400 block mb-0.5">
            Synthesized Digital Twin Name
          </span>
          <span className="text-lg font-extrabold text-white tracking-wide font-sans">
            {twinName || 'Archer_2.0'}
          </span>
        </div>
      </div>

      <div className="glass-panel p-3 rounded-xl border border-white/15 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[11px] font-semibold text-white">Add Pic From User Gallery</h3>
            <p className="text-[10px] text-spiritual-400 font-light">
              Upload photo &amp; select effects
            </p>
          </div>
          <button
            onClick={() => {
              playHaptic();
              fileInputRef.current?.click();
            }}
            className="py-1.5 px-2.5 rounded-lg bg-white text-black font-semibold text-[10px] flex items-center space-x-1 hover:bg-spiritual-100 transition-all cursor-pointer shadow"
          >
            <Upload className="w-3 h-3" />
            <span>Upload Photo</span>
          </button>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center space-x-3 pt-0.5">
          <div className="relative w-16 h-16 rounded-full border-2 border-white/40 flex items-center justify-center bg-black flex-shrink-0 group overflow-hidden shadow-[0_0_15px_rgba(255,255,255,0.15)]">
            <div
              className="absolute inset-0 border border-white/40 rounded-full animate-pulse-slow pointer-events-none z-20"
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
            {avatarImage ? (
              <img
                src={avatarImage}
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
                    onClick={() => {
                      playHaptic();
                      setFilterMode(opt.id);
                    }}
                    className={`flex-1 py-0.5 px-1 rounded text-[9px] font-medium border transition-all ${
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
                    onClick={() => {
                      playHaptic();
                      setOverlayPattern(opt.id);
                    }}
                    className={`flex-1 py-0.5 px-1 rounded text-[9px] font-medium border transition-all ${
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
        whileHover={{ scale: 1.01, boxShadow: '0 0 20px rgba(255,255,255,0.3)' }}
        whileTap={{ scale: 0.99 }}
        onClick={() => {
          playHaptic();
          onUnlock();
        }}
        className="w-full py-3 px-4 rounded-xl bg-white text-black font-bold text-xs tracking-wider uppercase shadow-[0_0_20px_rgba(255,255,255,0.25)] flex items-center justify-center space-x-2 group cursor-pointer hover:bg-spiritual-100 transition-colors mt-1"
      >
        <span>Synthesize &amp; View Soul Card</span>
        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
      </motion.button>
    </motion.div>
  );
}

function SoulMatrixCardStep({
  twinName,
  avatarImage,
  filterMode,
  auraIntensity,
  onReset,
  playHaptic,
}) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [showWorkspace, setShowWorkspace] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useTransform(mouseY, [-100, 100], [10, -10]);
  const rotateY = useTransform(mouseX, [-100, 100], [-10, 10]);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    mouseX.set(e.clientX - cx);
    mouseY.set(e.clientY - cy);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  useEffect(() => {
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#ffffff', '#a1a1aa', '#52525b', '#e4e4e7'],
      });
    } catch {
      // ignore confetti errors
    }
  }, []);

  const [userData, setUserData] = useState(null);
  useEffect(() => {
    (async () => {
      const data = await getUserData();
      if (data) setUserData(data);
    })();
  }, []);

  const displayName =
    (twinName && twinName.trim()) ||
    userData?.fullName ||
    (userData?.firstName && userData?.lastName
      ? `${userData.firstName} ${userData.lastName}`
      : null) ||
    userData?.firstName ||
    'My Digital Twin';

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'DT';

  const handleShare = () => {
    playHaptic();
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-xl mx-auto flex flex-col justify-between text-left px-4 py-4 min-h-[580px] space-y-4"
    >
      <div className="text-center space-y-1">
        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full border border-white/30 bg-white/10 text-[11px] font-medium text-white uppercase">
          <CircleCheck className="w-3.5 h-3.5 text-white" />
          <span>DIGITAL TWIN ACTIVATED</span>
        </div>
        <h2 className="text-xl font-bold text-white tracking-wide">Your Soul Matrix Card</h2>
      </div>

      <div
        className="my-2 flex justify-center perspective-1000"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <motion.div
          style={{ rotateX, rotateY }}
          whileHover={{ scale: 1.02 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          className="relative w-full max-w-[340px] rounded-3xl p-5 border border-white/30 bg-gradient-to-b from-spiritual-850 via-black to-spiritual-950 shadow-[0_0_50px_rgba(255,255,255,0.12)] overflow-hidden cursor-grab active:cursor-grabbing"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-transparent pointer-events-none animate-shimmer" />
          <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
            <div className="flex items-center space-x-2">
              <img src="/logo.png" alt="Next Archer" className="w-6 h-auto filter invert" />
              <span className="text-xs font-bold tracking-widest text-white uppercase">
                NEXT ARCHER
              </span>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded border border-white/20 text-spiritual-300">
              UNLOCKED
            </span>
          </div>

          <div className="flex items-center space-x-4 mb-4">
            <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-white/40 bg-black flex-shrink-0 shadow-lg">
              {avatarImage ? (
                <img
                  src={avatarImage}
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
            <div>
              <div className="text-[10px] text-spiritual-400 uppercase tracking-wider">
                Digital Twin Name:
              </div>
              <div className="text-lg font-bold text-white tracking-wide truncate max-w-[180px]">
                {displayName}
              </div>
              <div className="text-[11px] text-spiritual-300 flex items-center space-x-1 mt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-white" />
                <span>Next Archer Sync Active</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-b border-white/10 py-3 my-2 text-[11px]">
            <div>
              <div className="flex justify-between text-spiritual-300 mb-1">
                <span>Intuitive Alignment</span>
                <span className="text-white font-bold">98.4%</span>
              </div>
              <div className="w-full h-1 bg-spiritual-800 rounded-full overflow-hidden">
                <div className="h-full bg-white rounded-full w-[98%]" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-spiritual-300 mb-1">
                <span>Neural Focus</span>
                <span className="text-white font-bold">99.1%</span>
              </div>
              <div className="w-full h-1 bg-spiritual-800 rounded-full overflow-hidden">
                <div className="h-full bg-white rounded-full w-[99%]" />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="text-[10px] text-spiritual-500 font-mono">SYNC STATUS: ONLINE</div>
            <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
          </div>
        </motion.div>
      </div>

      {showWorkspace && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="glass-panel p-3 rounded-xl border border-white/20 text-xs text-spiritual-200 space-y-1 my-1"
        >
          <div className="flex items-center space-x-2 text-white font-semibold">
            <Activity className="w-4 h-4 text-emerald-400 animate-spin" />
            <span>Digital Twin Neural Stream:</span>
          </div>
          <p className="text-[11px] text-spiritual-300 font-light italic">
            &quot;{displayName} is online and active. Synchronization complete.&quot;
          </p>
        </motion.div>
      )}

      <div className="space-y-2.5 pt-1">
        <button
          onClick={() => {
            if (playHaptic) playHaptic();
            navigate('/twin-chat');
          }}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white font-bold text-xs tracking-wider uppercase shadow-[0_0_25px_rgba(168,85,247,0.4)] flex items-center justify-center space-x-2 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <span>Chat With Digital Twin 🤖</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <div className="flex space-x-2">
          <button
            onClick={handleShare}
            className="flex-1 py-3 px-4 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-md"
          >
            {copied ? (
              <CircleCheck className="w-4 h-4 text-emerald-400" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            <span>{copied ? 'Card Link Copied!' : 'Share Soul Card'}</span>
          </button>

          <button
            onClick={() => {
              playHaptic();
              setShowWorkspace(!showWorkspace);
            }}
            className="py-3 px-4 rounded-xl border border-white/30 bg-spiritual-900 text-white text-xs flex items-center justify-center space-x-1 hover:border-white cursor-pointer"
            title="Toggle Neural Workspace"
          >
            <Cpu className="w-4 h-4" />
            <span className="hidden sm:inline">Workspace</span>
          </button>
        </div>

        <button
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
  const [step, setStep] = useState(1);
  const [twinName, setTwinName] = useState('Archer_2.0');
  const [avatarImage, setAvatarImage] = useState(null);
  const [filterMode, setFilterMode] = useState('dramatic');
  const [overlayPattern, setOverlayPattern] = useState('halo');
  const [auraIntensity, setAuraIntensity] = useState(85);
  const [soundEnabled] = useState(true);
  const [isMobileFrame] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem(TWIN_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.avatarImage) setAvatarImage(parsed.avatarImage);
            if (parsed.filterMode) setFilterMode(parsed.filterMode);
            if (parsed.overlayPattern) setOverlayPattern(parsed.overlayPattern);
            if (parsed.auraIntensity) setAuraIntensity(parsed.auraIntensity);
          }
        }

        const user = await getUserData();
        if (user && user.email) {
          const first =
            user.firstName ||
            user.first_name ||
            (user.full_name ? user.full_name.split(' ')[0] : 'User');
          const synthesized = `${first} 2.0`;
          setTwinName(synthesized);
          if (typeof window !== 'undefined' && window.localStorage) {
            const raw = window.localStorage.getItem(TWIN_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            parsed.twinName = synthesized;
            window.localStorage.setItem(TWIN_STORAGE_KEY, JSON.stringify(parsed));
          }
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  const persistTwin = async (img, flt, pat, intensity, name) => {
    try {
      const payload = {
        avatarImage: img !== undefined ? img : avatarImage,
        filterMode: flt || filterMode,
        overlayPattern: pat || overlayPattern,
        auraIntensity: intensity !== undefined ? intensity : auraIntensity,
        twinName: name || twinName,
      };
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(TWIN_STORAGE_KEY, JSON.stringify(payload));
      }
    } catch {
      // ignore
    }
  };

  const playHaptic = () => {
    if (soundEnabled) playHapticTone();
  };

  return (
    <AuroraBackground>
      <div className="relative min-h-screen w-full text-white font-sans overflow-x-hidden flex flex-col items-center justify-center py-6 px-4">
        <ParticleGridCanvas intensity={isMobileFrame ? 0.7 : 1.2} />
        <main className="relative z-10 w-full max-w-md mx-auto my-auto flex flex-col items-center justify-center">
          <FrameContainer
            isMobileFrame={isMobileFrame}
            currentStep={step}
            setCurrentStep={setStep}
          >
            <AnimatePresence mode="wait">
              {step === 1 && (
                <TwinSetupStep
                  key="step1"
                  twinName={twinName}
                  setTwinName={(val) => {
                    setTwinName(val);
                    persistTwin(undefined, undefined, undefined, undefined, val);
                  }}
                  avatarImage={avatarImage}
                  setAvatarImage={(val) => {
                    setAvatarImage(val);
                    persistTwin(val);
                  }}
                  filterMode={filterMode}
                  setFilterMode={(val) => {
                    setFilterMode(val);
                    persistTwin(undefined, val);
                  }}
                  overlayPattern={overlayPattern}
                  setOverlayPattern={(val) => {
                    setOverlayPattern(val);
                    persistTwin(undefined, undefined, val);
                  }}
                  auraIntensity={auraIntensity}
                  setAuraIntensity={(val) => {
                    setAuraIntensity(val);
                    persistTwin(undefined, undefined, undefined, val);
                  }}
                  onUnlock={() => {
                    playHaptic();
                    setStep(2);
                  }}
                  playHaptic={playHaptic}
                />
              )}

              {step === 2 && (
                <SoulMatrixCardStep
                  key="step2"
                  twinName={twinName}
                  avatarImage={avatarImage}
                  filterMode={filterMode}
                  overlayPattern={overlayPattern}
                  auraIntensity={auraIntensity}
                  onReset={() => {
                    playHaptic();
                    setStep(1);
                  }}
                  playHaptic={playHaptic}
                />
              )}
            </AnimatePresence>
          </FrameContainer>
        </main>
      </div>
    </AuroraBackground>
  );
}

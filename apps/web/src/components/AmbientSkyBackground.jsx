import { useEffect, useMemo, useRef, useState } from 'react';

const AURORA_CURTAINS = [
  {
    id: 'grad-curtain-far',
    d1: 'M -160 260 C 140 140 360 330 640 210 C 880 130 1060 290 1360 170 L 1360 -120 C 1060 -30 880 -110 640 0 C 360 -90 140 30 -160 -20 Z',
    d2: 'M -160 260 C 140 220 360 210 640 290 C 880 210 1060 200 1360 170 L 1360 -120 C 1060 20 880 -40 640 -60 C 360 -10 140 -60 -160 -20 Z',
    dur: '7s',
    delay: '-1.5s',
    softBlur: 66.5,
    rayBlur: 35,
    softOpacity: 0.285,
    rayOpacity: 0.323,
  },
  {
    id: 'grad-curtain-mid',
    d1: 'M -160 310 C 120 180 340 380 620 240 C 850 160 1050 330 1360 210 L 1360 -80 C 1050 0 850 -70 620 40 C 340 -50 120 60 -160 10 Z',
    d2: 'M -160 310 C 120 260 340 270 620 320 C 850 240 1050 250 1360 210 L 1360 -80 C 1050 50 850 0 620 -20 C 340 20 120 -20 -160 10 Z',
    dur: '5.5s',
    delay: '-3s',
    softBlur: 45.6,
    rayBlur: 24,
    softOpacity: 0.39,
    rayOpacity: 0.442,
  },
  {
    id: 'grad-curtain-near',
    d1: 'M -160 350 C 80 220 320 420 600 270 C 820 190 1030 370 1360 250 L 1360 -40 C 1030 40 820 -30 600 80 C 320 -10 80 100 -160 50 Z',
    d2: 'M -160 350 C 80 300 320 310 600 350 C 820 270 1030 290 1360 250 L 1360 -40 C 1030 90 820 40 600 20 C 320 60 80 20 -160 50 Z',
    dur: '4.2s',
    delay: '-0.8s',
    softBlur: 34.2,
    rayBlur: 18,
    softOpacity: 0.4875,
    rayOpacity: 0.5525,
  },
];

const CLOUD_CONFIGS = [
  { top: 10, leftPct: 0, width: 240, height: 120, opacity: 0.85, range: 36, durMs: 18000 },
  { top: 75, leftPct: 38, width: 220.8, height: 110.4, opacity: 0.78, range: 28, durMs: 22000 },
  { top: 140, leftPct: 10, width: 196.8, height: 98.4, opacity: 0.45, range: 24, durMs: 26000 },
  { top: 195, leftPct: 52, width: 180, height: 90, opacity: 0.35, range: -22, durMs: 19000 },
  { top: 255, leftPct: 5, width: 204, height: 102, opacity: 0.28, range: 30, durMs: 24000 },
  { top: 335, leftPct: 48, width: 187.2, height: 93.6, opacity: 0.2, range: -25, durMs: 31000 },
];

const RAINBOW_BANDS = [
  { color: '#ff5263', offset: 0 },
  { color: '#ff9b35', offset: 8 },
  { color: '#ffe45e', offset: 16 },
  { color: '#4fe695', offset: 24 },
  { color: '#45bfff', offset: 32 },
  { color: '#7072ff', offset: 40 },
  { color: '#c46aff', offset: 48 },
];

function createSeededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function AuroraSky({ active, animate }) {
  const stars = useMemo(() => {
    const rng = createSeededRandom(1337);
    const far = Array.from({ length: 110 }, (_, i) => ({
      id: `f-${i}`,
      left: `${rng() * 100}%`,
      top: `${rng() * 92}%`,
      size: 0.6 + rng() * 1.1,
      opacity: 0.35 + rng() * 0.64,
      duration: `${2.4 + rng() * 4.5}s`,
      delay: `${-rng() * 6}s`,
    }));
    const near = Array.from({ length: 38 }, (_, i) => ({
      id: `n-${i}`,
      left: `${rng() * 100}%`,
      top: `${rng() * 68}%`,
      size: 0.7 + rng() * 1.7,
      opacity: 0.35 + rng() * 0.64,
      duration: `${2.4 + rng() * 4.2}s`,
      delay: `${-rng() * 6}s`,
    }));
    return { far, near };
  }, []);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity: active ? 0.72 : 0,
        transition: 'opacity 2.6s ease',
      }}
      aria-hidden="true"
    >
      <div
        className="sky-gradient"
        style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}
      >
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {stars.far.map((s) => (
            <span
              key={s.id}
              className="aurora-star"
              style={{
                left: s.left,
                top: s.top,
                width: `${s.size}px`,
                height: `${s.size}px`,
                opacity: s.opacity,
                animationDuration: s.duration,
                animationDelay: s.delay,
                animationPlayState: animate ? 'running' : 'paused',
              }}
            />
          ))}
        </div>

        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {stars.near.map((s) => (
            <span
              key={s.id}
              className="aurora-star"
              style={{
                left: s.left,
                top: s.top,
                width: `${s.size}px`,
                height: `${s.size}px`,
                opacity: s.opacity,
                animationDuration: s.duration,
                animationDelay: s.delay,
                animationPlayState: animate ? 'running' : 'paused',
              }}
            />
          ))}
        </div>

        <svg
          viewBox="0 0 1200 800"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        >
          <defs>
            <pattern id="aurora-rays" width="220" height="800" patternUnits="userSpaceOnUse">
              <rect x="0" y="0" width="220" height="800" fill="#8a8a8a" />
              <rect x="24" y="0" width="34" height="800" fill="#dcdcdc" />
              <rect x="96" y="0" width="22" height="800" fill="#ffffff" />
              <rect x="158" y="0" width="30" height="800" fill="#c4c4c4" />
            </pattern>
            <mask id="aurora-ray-mask" maskUnits="userSpaceOnUse" x="-200" y="-100" width="1600" height="1000">
              <rect
                x="-200"
                y="-100"
                width="1600"
                height="1000"
                fill="url(#aurora-rays)"
                style={{ filter: 'blur(28px)' }}
              />
            </mask>
            <linearGradient id="grad-curtain-far" x1="0" y1="265" x2="0" y2="-120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="var(--aurora-violet)" stopOpacity="0" />
              <stop offset="30%" stopColor="var(--aurora-violet)" stopOpacity="0.75" />
              <stop offset="50%" stopColor="var(--aurora-violet)" stopOpacity="0.65" />
              <stop offset="70%" stopColor="var(--aurora-violet)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--aurora-violet)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="grad-curtain-mid" x1="0" y1="315" x2="0" y2="-80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="var(--aurora-teal)" stopOpacity="0" />
              <stop offset="30%" stopColor="var(--aurora-teal)" stopOpacity="0.75" />
              <stop offset="50%" stopColor="var(--aurora-teal)" stopOpacity="0.65" />
              <stop offset="70%" stopColor="var(--aurora-violet)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--aurora-violet)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="grad-curtain-near" x1="0" y1="355" x2="0" y2="-40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="var(--aurora-lime)" stopOpacity="0" />
              <stop offset="30%" stopColor="var(--aurora-lime)" stopOpacity="0.75" />
              <stop offset="50%" stopColor="var(--aurora-green)" stopOpacity="0.65" />
              <stop offset="70%" stopColor="var(--aurora-teal)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--aurora-teal)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {AURORA_CURTAINS.map((c) => (
            <g
              key={c.id}
              className="aurora-curtain"
              style={{
                animationDuration: c.dur,
                animationDelay: c.delay,
                animationPlayState: animate ? 'running' : 'paused',
              }}
            >
              <path
                d={c.d1}
                fill={`url(#${c.id})`}
                opacity={c.softOpacity}
                style={{ filter: `blur(${c.softBlur}px)` }}
              >
                {animate && (
                  <animate
                    attributeName="d"
                    dur={c.dur}
                    repeatCount="indefinite"
                    values={`${c.d1}; ${c.d2}; ${c.d1}`}
                  />
                )}
              </path>
              <path
                d={c.d1}
                fill={`url(#${c.id})`}
                opacity={c.rayOpacity}
                mask="url(#aurora-ray-mask)"
                style={{ filter: `blur(${c.rayBlur}px)` }}
              >
                {animate && (
                  <animate
                    attributeName="d"
                    dur={c.dur}
                    repeatCount="indefinite"
                    values={`${c.d1}; ${c.d2}; ${c.d1}`}
                  />
                )}
              </path>
            </g>
          ))}
        </svg>

        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(120% 80% at 50% 0%, transparent 35%, var(--sky-haze) 100%)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '33.33%',
            background: 'linear-gradient(to top, var(--sky-deep), transparent)',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
}

function NightStars({ opacity, happyNightOpacity, animate }) {
  const [twinkleBurst, setTwinkleBurst] = useState(false);

  const stars = useMemo(() => {
    const rng = createSeededRandom(4242);
    return Array.from({ length: 64 }, (_, i) => ({
      id: i,
      left: `${rng() * 100}%`,
      top: `${rng() * 68}%`,
      size: 1.1 + rng() * 1.9,
      baseOpacity: 0.3 + rng() * 0.45,
      twinkles: i % 3 === 0,
      duration: `${2.2 + rng() * 1.8}s`,
      delay: `${rng() * 0.8}s`,
    }));
  }, []);

  useEffect(() => {
    if (opacity <= 0.01 || !animate) {
      setTwinkleBurst(false);
      return undefined;
    }

    let intervalId = 0;
    let offTimer = 0;

    const triggerTwinkle = () => {
      setTwinkleBurst(true);
      clearTimeout(offTimer);
      offTimer = window.setTimeout(() => setTwinkleBurst(false), 4500);
    };

    const firstTimer = window.setTimeout(() => {
      triggerTwinkle();
      intervalId = window.setInterval(triggerTwinkle, 60_000);
    }, 5000);

    return () => {
      clearTimeout(firstTimer);
      clearTimeout(offTimer);
      clearInterval(intervalId);
    };
  }, [opacity, animate]);

  if (opacity <= 0.01) return null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity: Math.min(1, opacity + happyNightOpacity * 0.2),
        transition: 'opacity 1.5s ease',
      }}
      aria-hidden="true"
    >
      {stars.map((s) => (
        <span
          key={s.id}
          className={twinkleBurst && s.twinkles ? 'aurora-star' : undefined}
          style={{
            position: 'absolute',
            borderRadius: '9999px',
            backgroundColor: '#ffffff',
            left: s.left,
            top: s.top,
            width: `${s.size}px`,
            height: `${s.size}px`,
            opacity: s.baseOpacity,
            boxShadow: twinkleBurst && s.twinkles ? '0 0 6px rgba(255, 255, 255, 0.75)' : 'none',
            animationDuration: twinkleBurst && s.twinkles ? s.duration : undefined,
            animationDelay: twinkleBurst && s.twinkles ? s.delay : undefined,
            transition: 'box-shadow 0.8s ease, opacity 0.8s ease',
          }}
        />
      ))}
    </div>
  );
}

function DayBirds({ active, animate }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let spawnTimer = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const flocks = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width || window.innerWidth);
      height = Math.max(1, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnFlock = () => {
      if (!active || !animate) return;
      const fromLeft = Math.random() > 0.5;
      const dirX = fromLeft ? 1 : -1;
      const startX = fromLeft ? -80 : width + 80;
      const startY = (0.1 + Math.random() * 0.42) * height;
      const baseSpeed = 0.65 + Math.random() * 0.55;
      const driftY = (Math.random() - 0.5) * 0.24;
      const count = 4 + Math.floor(Math.random() * 5);

      const birds = Array.from({ length: count }, (_, idx) => {
        const row = Math.ceil(idx / 2);
        const side = idx % 2 === 0 ? 1 : -1;
        const spreadX = idx === 0 ? 0 : -dirX * (row * (18 + Math.random() * 12));
        const spreadY = idx === 0 ? 0 : side * (row * (10 + Math.random() * 8));
        return {
          offsetX: spreadX,
          offsetY: spreadY,
          size: 5.5 + Math.random() * 3.5,
          wingPhase: Math.random() * Math.PI * 2,
          wingSpeed: 0.14 + Math.random() * 0.06,
          alpha: 0.38 + Math.random() * 0.24,
        };
      });

      flocks.push({
        x: startX,
        y: startY,
        vx: dirX * baseSpeed,
        vy: driftY,
        birds,
      });
    };

    const scheduleNextFlock = (initial = false) => {
      const delay = initial
        ? 5000
        : 60_000 + Math.random() * 30_000;
      spawnTimer = window.setTimeout(() => {
        spawnFlock();
        scheduleNextFlock(false);
      }, delay);
    };

    let lastTime = performance.now();

    const draw = (now) => {
      const dt = Math.min(40, Math.max(8, now - lastTime)) / 16.667;
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = flocks.length - 1; i >= 0; i--) {
        const flock = flocks[i];
        if (animate) {
          flock.x += flock.vx * dt;
          flock.y += flock.vy * dt;
        }

        for (const bird of flock.birds) {
          if (animate) {
            bird.wingPhase += bird.wingSpeed * dt;
          }
          const bx = flock.x + bird.offsetX;
          const by = flock.y + bird.offsetY;
          const flap = Math.sin(bird.wingPhase) * bird.size * 0.55;
          const s = bird.size;

          ctx.beginPath();
          ctx.moveTo(bx - s, by - flap);
          ctx.quadraticCurveTo(bx - s * 0.42, by - Math.abs(flap) * 0.65 - s * 0.35, bx, by);
          ctx.quadraticCurveTo(bx + s * 0.42, by - Math.abs(flap) * 0.65 - s * 0.35, bx + s, by - flap);
          ctx.strokeStyle = `rgba(22, 34, 58, ${bird.alpha})`;
          ctx.lineWidth = 1.35;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        const outRight = flock.vx > 0 && flock.x > width + 180;
        const outLeft = flock.vx < 0 && flock.x < -180;
        if (outRight || outLeft) {
          flocks.splice(i, 1);
        }
      }

      if (animate) {
        rafId = requestAnimationFrame(draw);
      }
    };

    resize();
    if (animate) {
      scheduleNextFlock(true);
      rafId = requestAnimationFrame(draw);
    }
    window.addEventListener('resize', resize);

    return () => {
      clearTimeout(spawnTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, animate]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    />
  );
}

function ShootingStars({ active, animate }) {
  const [streaks, setStreaks] = useState([]);

  useEffect(() => {
    if (!active || !animate) {
      setStreaks([]);
      return;
    }
    let timerId;
    const spawn = () => {
      const id = Date.now() + Math.random();
      const startX = 15 + Math.random() * 65;
      const startY = 8 + Math.random() * 32;
      setStreaks((prev) => [...prev.slice(-2), { id, startX, startY }]);
      setTimeout(() => {
        setStreaks((prev) => prev.filter((s) => s.id !== id));
      }, 1100);
      timerId = setTimeout(spawn, 2600 + Math.random() * 3800);
    };
    timerId = setTimeout(spawn, 900);
    return () => clearTimeout(timerId);
  }, [active, animate]);

  if (!active) return null;

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }} aria-hidden="true">
      {streaks.map((s) => (
        <div
          key={s.id}
          style={{
            position: 'absolute',
            left: `${s.startX}%`,
            top: `${s.startY}%`,
            width: 110,
            height: 2,
            background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.95) 100%)',
            transform: 'rotate(-24deg)',
            borderRadius: 2,
            boxShadow: '0 0 8px rgba(255,255,255,0.8)',
            animation: 'shooting-streak 0.95s ease-out forwards',
          }}
        />
      ))}
    </div>
  );
}

function SunLayer({ discOpacity, auraOpacity }) {
  return (
    <div
      style={{
        position: 'absolute',
        top: -50,
        right: -50,
        width: 420,
        height: 420,
        opacity: discOpacity,
        pointerEvents: 'none',
        transition: 'opacity 2s ease',
      }}
      aria-hidden="true"
    >
      <img
        src="/sky/sunburst.png"
        alt=""
        draggable={false}
        style={{
          width: 420,
          height: 420,
          objectFit: 'contain',
          opacity: auraOpacity,
          transition: 'opacity 2.5s ease',
        }}
      />
      <svg width="420" height="420" viewBox="0 0 420 420" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <filter x="-20%" y="-20%" width="140%" height="140%" id="flareSoftBlur">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
          <filter x="-50%" y="-50%" width="200%" height="200%" id="sunBulbGlow">
            <feGaussianBlur stdDeviation="20" />
          </filter>
          <radialGradient cx="50%" cy="50%" r="50%" id="sunSolarAura">
            <stop offset="0%" stopColor="#fffae6" stopOpacity="0.95" />
            <stop offset="25%" stopColor="#ffd966" stopOpacity="0.75" />
            <stop offset="60%" stopColor="#f6b26b" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#e69138" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="328" cy="90" r="130" fill="url(#sunSolarAura)" filter="url(#sunBulbGlow)" opacity={0.55 + auraOpacity * 0.4} />
        <polygon points="312,95 301,76 279,76 268,95 279,114 301,114" fill="rgba(120, 220, 220, 0.48)" filter="url(#flareSoftBlur)" opacity={auraOpacity} />
        <polygon points="247,115 231,87 199,87 183,115 199,143 231,143" fill="rgba(140, 225, 210, 0.38)" filter="url(#flareSoftBlur)" opacity={auraOpacity} />
        <polygon points="177,135 156,98 114,98 93,135 114,172 156,172" fill="rgba(165, 235, 215, 0.25)" filter="url(#flareSoftBlur)" opacity={auraOpacity} />
      </svg>
      <div
        style={{
          boxShadow: 'rgba(255, 215, 0, 0.9) 0px 0px 25px',
          position: 'absolute',
          left: 296,
          top: 58,
          width: 64,
          height: 64,
          borderRadius: 32,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src="/sky/sun.jpg"
          alt=""
          draggable={false}
          style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 32 }}
        />
      </div>
    </div>
  );
}

function MoonLayer({ opacity, happyNightOpacity }) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 12,
        right: 12,
        opacity,
        pointerEvents: 'none',
        transition: 'opacity 2.5s ease',
      }}
      aria-hidden="true"
    >
      <svg width="380" height="380" viewBox="0 0 380 380" style={{ position: 'absolute', top: -147, right: -147 }}>
        <defs>
          <filter x="-50%" y="-50%" width="200%" height="200%" id="bulbLightGlow">
            <feGaussianBlur stdDeviation="22" />
          </filter>
          <radialGradient cx="50%" cy="50%" r="50%" id="lunarSkyRadiance">
            <stop offset="0%" stopColor="#fff8eb" stopOpacity="0.55" />
            <stop offset="40%" stopColor="#ebd6b0" stopOpacity="0.30" />
            <stop offset="75%" stopColor="#9682ba" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#9682ba" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="190" cy="190" r="150" fill="url(#lunarSkyRadiance)" filter="url(#bulbLightGlow)" opacity={0.6 + happyNightOpacity * 0.4} />
        <circle cx="190" cy="190" r="70" fill="rgba(255, 250, 235, 0.45)" filter="url(#bulbLightGlow)" />
      </svg>
      <img
        src="/sky/moon.png"
        alt=""
        draggable={false}
        style={{ width: 86, height: 86, opacity: 0.72, objectFit: 'contain' }}
      />
    </div>
  );
}

function RainbowArc({ active }) {
  const [opacity, setOpacity] = useState(0);
  const arc = (offset, secondary = false) => {
    const radiusX = (secondary ? 606 : 536) - offset;
    const radiusY = (secondary ? 450 : 355) - offset;
    return `M ${471 - radiusX} 420 A ${radiusX} ${radiusY} 0 0 1 ${471 + radiusX} 420`;
  };
  const secondaryBands = RAINBOW_BANDS.map((band, index) => ({
    ...band, color: RAINBOW_BANDS[RAINBOW_BANDS.length - 1 - index].color,
  }));

  useEffect(() => {
    if (!active) {
      setOpacity(0);
      return;
    }
    const tIn = setTimeout(() => setOpacity(0.95), 50);
    const tOut = setTimeout(() => setOpacity(0), 35000);
    return () => {
      clearTimeout(tIn);
      clearTimeout(tOut);
    };
  }, [active]);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity,
        transition: opacity > 0 ? 'opacity 3s ease' : 'opacity 5s ease',
      }}
      aria-hidden="true"
    >
      <svg width="100%" height="100%" viewBox="0 0 942 911" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <filter x="-20%" y="-20%" width="140%" height="140%" id="rainbowSoftBlur">
            <feGaussianBlur stdDeviation="0.8" result="softBands" />
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.08" numOctaves="2" seed="17" result="mist" />
            <feDisplacementMap in="softBands" in2="mist" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter x="-20%" y="-20%" width="140%" height="140%" id="rainbowSecondaryBlur">
            <feGaussianBlur stdDeviation="1.5" />
          </filter>
          <filter x="-20%" y="-20%" width="140%" height="140%" id="rainbowGlow">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <linearGradient id="rainbowEdgeFade">
            <stop offset="0%" stopColor="white" stopOpacity="0" />
            <stop offset="12%" stopColor="white" />
            <stop offset="88%" stopColor="white" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <mask id="rainbowEdgeMask"><rect width="942" height="911" fill="url(#rainbowEdgeFade)" /></mask>
        </defs>
        <g mask="url(#rainbowEdgeMask)">
        <g transform="translate(0 50)">
        {/* The outer bow is broader, fainter, and has the opposite spectral order. */}
        <g opacity="0.12" filter="url(#rainbowGlow)">
          {secondaryBands.map((band) => <path key={band.color} d={arc(band.offset, true)}
            fill="none" stroke={band.color} strokeWidth="15" />)}
        </g>
        <g opacity="0.4" filter="url(#rainbowSecondaryBlur)">
          {secondaryBands.map((band) => <path key={band.color} d={arc(band.offset, true)}
            fill="none" stroke={band.color} strokeWidth="9" />)}
        </g>
        {/* A faint darker interval separates the two bows, as in a sunlit rain shower. */}
        <path d="M -99 420 A 570 379 0 0 1 1041 420" fill="none"
          stroke="#223755" strokeWidth="24" opacity="0.07" filter="url(#rainbowGlow)" />
        <g opacity="0.22" filter="url(#rainbowGlow)">
          {RAINBOW_BANDS.map((b) => <path key={b.color}
            d={arc(b.offset)}
            fill="none" stroke={b.color} strokeWidth="15" />)}
        </g>
        {RAINBOW_BANDS.map((b, idx) => (
          <path
            key={idx}
            d={arc(b.offset)}
            fill="none"
            stroke={b.color}
            strokeWidth="8.5"
            strokeOpacity="0.9"
            strokeLinecap="round"
            filter="url(#rainbowSoftBlur)"
          />
        ))}
        </g>
        </g>
      </svg>
    </div>
  );
}

function RainCanvas({ active, animate }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = Math.max(300, Math.floor(rect.height));
      canvas.width = width;
      canvas.height = height;
    };
    resize();
    window.addEventListener('resize', resize);

    const dropCount = 170;
    const drops = Array.from({ length: dropCount }, () => ({
      x: Math.random() * (width || 1000),
      y: Math.random() * (height || 800),
      len: 14 + Math.random() * 18,
      speed: 11 + Math.random() * 9,
      opacity: 0.18 + Math.random() * 0.35,
    }));

    const splashes = [];
    let lightningAlpha = 0;
    let nextLightning = Date.now() + 4500 + Math.random() * 6500;

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);

      const now = Date.now();
      if (animate && now > nextLightning) {
        lightningAlpha = 0.24 + Math.random() * 0.16;
        nextLightning = now + 5500 + Math.random() * 8500;
      }
      if (lightningAlpha > 0.005) {
        ctx.fillStyle = `rgba(210, 225, 255, ${lightningAlpha})`;
        ctx.fillRect(0, 0, width, height);
        lightningAlpha *= 0.86;
      }

      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      for (const d of drops) {
        ctx.strokeStyle = `rgba(186, 214, 248, ${d.opacity})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 2.4, d.y + d.len);
        ctx.stroke();

        if (animate) {
          d.x -= 1.4;
          d.y += d.speed;
          if (d.y > height - 8) {
            if (Math.random() < 0.25 && splashes.length < 28) {
              splashes.push({ x: d.x, y: height - 4 - Math.random() * 8, r: 2, alpha: 0.45 });
            }
            d.y = -20 - Math.random() * 80;
            d.x = Math.random() * (width + 80);
          }
        }
      }

      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i];
        ctx.strokeStyle = `rgba(200, 224, 255, ${sp.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.r * 2.2, sp.r * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();
        sp.r += 0.45;
        sp.alpha *= 0.88;
        if (sp.alpha < 0.04) splashes.splice(i, 1);
      }

      if (animate) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [active, animate]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        pointerEvents: 'none',
      }}
    />
  );
}

export default function AmbientSkyBackground({
  solarState,
  weatherState = 'clear',
  animate = true,
}) {
  const {
    skyColors = ['#1b6ba4', '#9ec2df', '#d68656'],
    sunProgress = 0.5,
    sunOpacity = 1,
    nightOpacity = 0,
    auroraActive = false,
    fractionalHour = 10,
  } = solarState || {};

  const isDay = nightOpacity < 0.4 && sunOpacity > 0.3;
  const isRain = weatherState === 'rain';
  const isHappyDay = weatherState === 'happy' && isDay;
  const isHappyNight = weatherState === 'happy' && !isDay;

  const isNightPhase = fractionalHour >= 20.5 || fractionalHour < 5;
  const isEveningPhase = fractionalHour >= 17.5 && fractionalHour < 20.5;
  const gradientStyle = isNightPhase
    ? `linear-gradient(180deg, ${skyColors[0]} 0%, ${skyColors[1]} 40%, #16203a 78%, #223157 100%)`
    : isEveningPhase
      ? `linear-gradient(180deg, ${skyColors[0]} 0%, ${skyColors[1]} 40%, #4a2c56 78%, #6b3c60 100%)`
      : `linear-gradient(180deg, ${skyColors[0]} 0%, ${skyColors[1]} 40%, #dfccbe 78%, ${skyColors[2]} 100%)`;

  const sunDiscOpacity = auroraActive ? 0 : isDay ? (weatherState === 'happy' ? 1 : 0.65) : 0;
  const sunAuraOpacity = isHappyDay ? 1 : 0;
  const moonOpacity = auroraActive ? 0 : Math.max(nightOpacity, 0);
  const cloudVisibleOpacity = auroraActive ? 0 : isDay ? 1 : nightOpacity > 0.4 ? 0.35 : 0.8;
  const cloudTint = nightOpacity > 0.4 ? '#8fa0b8' : sunProgress > 0.55 ? '#fff3e2' : '#ffffff';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 0,
      }}
      aria-hidden="true"
    >
      {/* 1. Dynamic time-of-day sky gradient */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: gradientStyle,
          transition: 'background-image 2.5s ease',
        }}
      />

      {/* 2. Aurora curtains + deep sky stars */}
      <AuroraSky active={auroraActive} animate={animate} />

      {/* 3. Night stars (non-aurora) & shooting stars on happy nights */}
      <NightStars
        opacity={auroraActive ? 0 : nightOpacity}
        happyNightOpacity={isHappyNight ? 1 : 0}
        animate={animate}
      />
      <ShootingStars active={isHappyNight} animate={animate} />

      {/* 4. Sun & solar aura */}
      <SunLayer discOpacity={sunDiscOpacity} auraOpacity={sunAuraOpacity} />

      {/* 5. Moon & lunar radiance */}
      <MoonLayer opacity={moonOpacity} happyNightOpacity={isHappyNight ? 1 : 0} />

      {/* 6. Drifting clouds */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: cloudVisibleOpacity,
          transition: 'opacity 2.5s ease',
          pointerEvents: 'none',
        }}
      >
        {CLOUD_CONFIGS.map((c, idx) => (
          <div
            key={idx}
            style={{
              position: 'absolute',
              top: c.top,
              left: `${c.leftPct}%`,
              opacity: c.opacity,
              animation: animate ? `cloud-drift-${idx % 2 === 0 ? 'a' : 'b'} ${c.durMs}ms ease-in-out infinite alternate` : 'none',
              filter: cloudTint === '#8fa0b8' ? 'brightness(0.72) saturate(0.8)' : cloudTint === '#fff3e2' ? 'sepia(0.18) brightness(1.03)' : 'none',
            }}
          >
            <img
              src="/sky/cloud.png"
              alt=""
              draggable={false}
              style={{ width: c.width, height: c.height, objectFit: 'contain' }}
            />
          </div>
        ))}
      </div>

      {/* 7. Daytime happy rainbow arc & flocks of birds */}
      <RainbowArc active={isHappyDay} />
      <DayBirds active={isDay && !auroraActive && !isRain} animate={animate} />

      {/* 8. Sad / Distressed mood rain storm overlay + canvas */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: '#0b1329',
          opacity: isRain ? 0.45 : 0,
          transition: 'opacity 4.5s ease',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: isRain ? 1 : 0,
          transition: 'opacity 4.5s ease',
          pointerEvents: 'none',
        }}
      >
        <RainCanvas active={isRain} animate={animate} />
      </div>

      {/* 9. Subtle readability scrim matching reference */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: isDay && !auroraActive && !isRain ? 'rgba(0, 0, 0, 0.06)' : 'rgba(10, 14, 28, 0.22)',
          transition: 'background-color 2s ease',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

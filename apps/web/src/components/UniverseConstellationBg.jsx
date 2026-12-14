import React, { useEffect, useRef } from 'react';

const CONSTELLATIONS = [
  {
    name: 'ARIES',
    // Top-left quadrant
    anchor: { x: 0.16, y: 0.24 },
    scale: 1,
    color: '56, 189, 248',
    stars: [
      { dx: -70, dy: -22, r: 2.2 }, // Mesarthim
      { dx: -28, dy: -16, r: 2.5 }, // Sheratan
      { dx: 36, dy: -4, r: 3.1 },   // Hamal
      { dx: 74, dy: 28, r: 2.0 },   // 41 Arietis
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
  },
  {
    name: 'LIBRA',
    // Top-right quadrant
    anchor: { x: 0.82, y: 0.25 },
    scale: 1,
    color: '168, 85, 247',
    stars: [
      { dx: 0, dy: -52, r: 2.8 },   // Zubeneschamali
      { dx: -52, dy: -4, r: 2.6 },  // Zubenelgenubi
      { dx: 54, dy: 2, r: 2.3 },    // Zubenelhakrabi
      { dx: -30, dy: 52, r: 2.0 },  // Brachium
      { dx: 34, dy: 56, r: 2.1 },   // Upsilon Librae
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 4],
    ],
  },
  {
    name: 'LEO',
    // Bottom-left quadrant
    anchor: { x: 0.18, y: 0.76 },
    scale: 0.95,
    color: '250, 204, 21',
    stars: [
      { dx: -56, dy: 34, r: 3.0 },  // Regulus
      { dx: -52, dy: -2, r: 2.2 },  // Eta Leonis
      { dx: -38, dy: -36, r: 2.5 }, // Algieba
      { dx: -54, dy: -56, r: 2.0 }, // Adhafera
      { dx: -24, dy: -62, r: 2.1 }, // Ras Elased
      { dx: 26, dy: -16, r: 2.4 },  // Zosma
      { dx: 68, dy: 22, r: 2.8 },   // Denebola
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [2, 5],
      [5, 6],
      [0, 6],
    ],
  },
  {
    name: 'CASSIOPEIA',
    // Bottom-right quadrant
    anchor: { x: 0.82, y: 0.76 },
    scale: 0.95,
    color: '34, 211, 238',
    stars: [
      { dx: -72, dy: -18, r: 2.5 }, // Caph
      { dx: -36, dy: 22, r: 2.7 },  // Schedar
      { dx: 0, dy: -12, r: 2.4 },   // Gamma Cas
      { dx: 38, dy: 24, r: 2.3 },   // Ruchbah
      { dx: 72, dy: -22, r: 2.2 },  // Segin
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
];

export default function UniverseConstellationBg({ children, className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      if (typeof window === 'undefined') return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: Math.random() * 1.4 + 0.4,
      baseAlpha: Math.random() * 0.55 + 0.2,
      speed: Math.random() * 0.024 + 0.008,
      phase: Math.random() * Math.PI * 2,
    }));

    let tick = 0;

    const draw = () => {
      tick += 0.016;
      ctx.clearRect(0, 0, width, height);

      // Matrix vertical & horizontal graph
      const gridSize = 48;
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
      ctx.beginPath();
      for (let x = 0; x <= width; x += gridSize) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let y = 0; y <= height; y += gridSize) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();

      // Subtle matrix intersection dots
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      for (let x = 0; x <= width; x += gridSize * 2) {
        for (let y = 0; y <= height; y += gridSize * 2) {
          ctx.fillRect(x - 0.5, y - 0.5, 1.5, 1.5);
        }
      }

      // Twinkling universe stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.phase += s.speed;
        const alpha = Math.max(0.1, Math.min(0.92, s.baseAlpha + Math.sin(s.phase) * 0.35));
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(241, 245, 249, ${alpha})`;
        ctx.fill();
      }

      // Zodiac constellations (Aries, Libra, Leo, Cassiopeia)
      const responsiveScale = width < 640 ? 0.62 : width < 1024 ? 0.82 : 1;

      CONSTELLATIONS.forEach((c, idx) => {
        const cx = c.anchor.x * width;
        const cy = c.anchor.y * height;
        const s = c.scale * responsiveScale;
        const wave = 0.55 + 0.45 * Math.sin(tick * 1.1 + idx * 1.5);

        // Constellation connecting lines
        ctx.strokeStyle = `rgba(${c.color}, ${0.22 + wave * 0.28})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        for (const [aIdx, bIdx] of c.edges) {
          const a = c.stars[aIdx];
          const b = c.stars[bIdx];
          ctx.moveTo(cx + a.dx * s, cy + a.dy * s);
          ctx.lineTo(cx + b.dx * s, cy + b.dy * s);
        }
        ctx.stroke();

        // Constellation stars with glow
        c.stars.forEach((pt, sIdx) => {
          const sx = cx + pt.dx * s;
          const sy = cy + pt.dy * s;
          const starPulse = 0.65 + 0.35 * Math.sin(tick * 2.2 + idx + sIdx * 0.9);

          ctx.beginPath();
          ctx.arc(sx, sy, pt.r * 2.4, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${c.color}, ${0.14 * starPulse})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(sx, sy, pt.r * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.65 + 0.35 * starPulse})`;
          ctx.fill();
        });

        // Subtle constellation label
        ctx.font = '600 10px Inter, system-ui, sans-serif';
        ctx.letterSpacing = '2px';
        ctx.fillStyle = `rgba(${c.color}, ${0.32 + wave * 0.22})`;
        ctx.textAlign = 'center';
        ctx.fillText(c.name, cx, cy + 78 * s);
      });

      rafId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className={`relative min-h-screen w-full overflow-x-hidden bg-[#020307] text-white ${className}`}
    >
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-0"
        aria-hidden="true"
      />
      <div className="relative z-10 min-h-screen w-full flex flex-col">
        {children}
      </div>
    </div>
  );
}

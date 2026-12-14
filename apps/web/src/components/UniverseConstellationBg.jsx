import React, { useEffect, useRef } from 'react';

const CONSTELLATIONS = [
  {
    name: 'ARIES',
    anchor: { x: 0.16, y: 0.25 },
    scale: 1,
    color: '56, 189, 248',
    delaySec: 0.1,
    stars: [
      { dx: -72, dy: -22, r: 2.1 }, // Mesarthim
      { dx: -28, dy: -16, r: 2.5 }, // Sheratan
      { dx: 36, dy: -4, r: 3.0 },   // Hamal
      { dx: 74, dy: 28, r: 1.9 },   // 41 Arietis
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
  },
  {
    name: 'LIBRA',
    anchor: { x: 0.83, y: 0.27 },
    scale: 1,
    color: '168, 85, 247',
    delaySec: 0.55,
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
    anchor: { x: 0.18, y: 0.75 },
    scale: 0.95,
    color: '250, 204, 21',
    delaySec: 0.95,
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
    anchor: { x: 0.82, y: 0.75 },
    scale: 0.95,
    color: '34, 211, 238',
    delaySec: 1.35,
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

function drawAndromedaGalaxy(ctx, x, y, scale, pulse) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  ctx.scale(1.9 * scale, 0.72 * scale);

  // Outer plush white galactic halo
  const outerGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 66);
  outerGrad.addColorStop(0, `rgba(255, 255, 255, ${0.78 + pulse * 0.14})`);
  outerGrad.addColorStop(0.24, 'rgba(241, 245, 249, 0.45)');
  outerGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.2)');
  outerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 66, 0, Math.PI * 2);
  ctx.fill();

  // Crisp plush white spiral arms
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.25;
  for (let arm = 0; arm < 2; arm++) {
    ctx.beginPath();
    for (let t = 0.2; t < Math.PI * 2.2; t += 0.12) {
      const r = 6 + t * 7.2;
      const angle = t + arm * Math.PI;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (t === 0.2) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Bright galactic nucleus
  const coreGrad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 16);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  coreGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.78)');
  coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Scientific label
  ctx.save();
  ctx.font = '600 9.5px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('M31 · ANDROMEDA GALAXY · 2.54M LY', x, y + 48 * scale);
  ctx.restore();
}

function drawPolaris(ctx, x, y, scale, pulse) {
  ctx.save();
  const glowR = (22 + pulse * 5) * scale;
  const grad = ctx.createRadialGradient(x, y, 0.5, x, y, glowR);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.65, 'rgba(241, 245, 249, 0.26)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  // 4-point astronomical diffraction spikes
  const spikeLen = (18 + pulse * 3.5) * scale;
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.86 + pulse * 0.14})`;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - spikeLen, y);
  ctx.lineTo(x + spikeLen, y);
  ctx.moveTo(x, y - spikeLen);
  ctx.lineTo(x, y + spikeLen);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, 2.9 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.font = '600 9.5px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.textAlign = 'center';
  ctx.fillText('POLARIS · NORTH STAR · 433 LY', x, y + 25 * scale);
  ctx.restore();
}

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

    const stars = Array.from({ length: 130 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: Math.random() * 1.35 + 0.35,
      baseAlpha: Math.random() * 0.55 + 0.18,
      speed: Math.random() * 0.02 + 0.006,
      phase: Math.random() * Math.PI * 2,
    }));

    const startTime = performance.now();

    const draw = (now) => {
      const elapsedSec = (now - startTime) / 1000;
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

      // Subtle matrix intersection markers
      ctx.fillStyle = 'rgba(148, 163, 184, 0.15)';
      for (let x = 0; x <= width; x += gridSize * 2) {
        for (let y = 0; y <= height; y += gridSize * 2) {
          ctx.fillRect(x - 0.5, y - 0.5, 1.5, 1.5);
        }
      }

      // Twinkling universe stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.phase += s.speed;
        const alpha = Math.max(0.08, Math.min(0.9, s.baseAlpha + Math.sin(s.phase) * 0.32));
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(241, 245, 249, ${alpha})`;
        ctx.fill();
      }

      const responsiveScale = width < 640 ? 0.62 : width < 1024 ? 0.82 : 1;
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 1.4);

      // Polaris (North Star) at top & Andromeda Galaxy (M31) near bottom
      drawPolaris(ctx, width * 0.5, Math.max(24, height * 0.045), responsiveScale, pulse);
      drawAndromedaGalaxy(ctx, width * 0.5, height * 0.91, responsiveScale, pulse);

      // Subtle science & consciousness frontier markers on the cosmic matrix
      if (width >= 768) {
        ctx.save();
        ctx.font = '600 9.5px Inter, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.textAlign = 'left';
        ctx.fillText('VOYAGER 1 · 165 AU', 18, height - 18);
        ctx.textAlign = 'right';
        ctx.fillText('YOUR CONSCIOUSNESS', width - 18, height - 18);
        ctx.restore();
      }

      // Constellations form via sequential edge animation and stay drawn in plush white
      CONSTELLATIONS.forEach((c, idx) => {
        const cx = c.anchor.x * width;
        const cy = c.anchor.y * height;
        const s = c.scale * responsiveScale;
        const localTime = Math.max(0, elapsedSec - c.delaySec);
        const totalEdges = c.edges.length;
        const edgeDuration = 0.45;
        const steadyWave = 0.8 + 0.2 * Math.sin(elapsedSec * 0.9 + idx * 1.4);

        // Draw edges progressively and keep them permanently once drawn
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.58 * steadyWave})`;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        for (let eIdx = 0; eIdx < totalEdges; eIdx++) {
          const edgeProgress = Math.min(1, Math.max(0, (localTime - eIdx * edgeDuration) / edgeDuration));
          if (edgeProgress <= 0) continue;
          const [aIdx, bIdx] = c.edges[eIdx];
          const a = c.stars[aIdx];
          const b = c.stars[bIdx];
          const ax = cx + a.dx * s;
          const ay = cy + a.dy * s;
          const bx = cx + b.dx * s;
          const by = cy + b.dy * s;
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax + (bx - ax) * edgeProgress, ay + (by - ay) * edgeProgress);
        }
        ctx.stroke();

        // Constellation stars in plush white glow
        c.stars.forEach((pt, sIdx) => {
          const sx = cx + pt.dx * s;
          const sy = cy + pt.dy * s;
          const starPulse = 0.78 + 0.22 * Math.sin(elapsedSec * 2 + idx + sIdx);

          const starGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, pt.r * 3.2);
          starGlow.addColorStop(0, `rgba(255, 255, 255, ${0.55 * starPulse})`);
          starGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.beginPath();
          ctx.arc(sx, sy, pt.r * 3.2, 0, Math.PI * 2);
          ctx.fillStyle = starGlow;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(sx, sy, pt.r * 1.05, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.88 + 0.12 * starPulse})`;
          ctx.fill();
        });

        const labelAlpha = Math.min(1, localTime / 1.2) * (0.76 + 0.18 * steadyWave);
        ctx.font = '600 10px Inter, system-ui, sans-serif';
        ctx.fillStyle = `rgba(255, 255, 255, ${labelAlpha})`;
        ctx.textAlign = 'center';
        ctx.fillText(c.name, cx, cy + 78 * s);
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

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

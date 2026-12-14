import React, { useEffect, useRef } from 'react';

const CONSTELLATIONS = [
  {
    name: 'CASSIOPEIA',
    // ~ +60° dec (upper-left)
    anchor: { x: 0.21, y: 0.19 },
    scale: 0.84,
    delaySec: 0.15,
    stars: [
      { dx: -62, dy: -14, r: 2.4 },
      { dx: -31, dy: 18, r: 2.6 },
      { dx: 0, dy: -9, r: 2.3 },
      { dx: 32, dy: 20, r: 2.2 },
      { dx: 62, dy: -18, r: 2.1 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  {
    name: 'LEO',
    // ~ +12° dec (far-left)
    anchor: { x: 0.10, y: 0.41 },
    scale: 0.78,
    delaySec: 0.5,
    stars: [
      { dx: -46, dy: 28, r: 2.7 },
      { dx: -42, dy: -2, r: 2.0 },
      { dx: -31, dy: -30, r: 2.3 },
      { dx: -44, dy: -46, r: 1.9 },
      { dx: -19, dy: -50, r: 2.0 },
      { dx: 22, dy: -12, r: 2.2 },
      { dx: 54, dy: 18, r: 2.5 },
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
    name: 'ARIES',
    // ~ +20° dec (mid-left)
    anchor: { x: 0.25, y: 0.34 },
    scale: 0.78,
    delaySec: 0.85,
    stars: [
      { dx: -54, dy: -15, r: 2.0 },
      { dx: -20, dy: -11, r: 2.3 },
      { dx: 28, dy: -2, r: 2.7 },
      { dx: 54, dy: 20, r: 1.9 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
  },
  {
    name: 'LIBRA',
    // ~ -15° dec (right below celestial equator)
    anchor: { x: 0.87, y: 0.59 },
    scale: 0.84,
    delaySec: 1.2,
    stars: [
      { dx: 0, dy: -44, r: 2.6 },
      { dx: -44, dy: -3, r: 2.4 },
      { dx: 46, dy: 2, r: 2.2 },
      { dx: -24, dy: 44, r: 1.9 },
      { dx: 28, dy: 48, r: 2.0 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 4],
    ],
  },
];

function drawGalaxy(ctx, x, y, scale, pulse, title, subtitle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  ctx.scale(1.85 * scale, 0.72 * scale);

  const outerGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
  outerGrad.addColorStop(0, `rgba(255, 255, 255, ${0.78 + pulse * 0.14})`);
  outerGrad.addColorStop(0.24, 'rgba(241, 245, 249, 0.42)');
  outerGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.18)');
  outerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.2;
  for (let arm = 0; arm < 2; arm++) {
    ctx.beginPath();
    for (let t = 0.2; t < Math.PI * 2.1; t += 0.14) {
      const r = 5 + t * 6.0;
      const angle = t + arm * Math.PI;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (t === 0.2) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const coreGrad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 13);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  coreGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.78)');
  coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.font = '600 9.5px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.textAlign = 'center';
  ctx.fillText(title, x, y + 36 * scale);
  if (subtitle) {
    ctx.font = '500 8.5px Inter, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.fillText(subtitle, x, y + 49 * scale);
  }
  ctx.restore();
}

function drawPoleStar(ctx, x, y, scale, pulse, label, labelAbove = false) {
  ctx.save();
  const glowR = (18 + pulse * 4) * scale;
  const grad = ctx.createRadialGradient(x, y, 0.5, x, y, glowR);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.65, 'rgba(241, 245, 249, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  const spikeLen = (14 + pulse * 3) * scale;
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.88 + pulse * 0.12})`;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - spikeLen, y);
  ctx.lineTo(x + spikeLen, y);
  ctx.moveTo(x, y - spikeLen);
  ctx.lineTo(x, y + spikeLen);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, 2.6 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.font = '600 9.5px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, labelAbove ? y - 16 * scale : y + 21 * scale);
  ctx.restore();
}

function drawVoyagerProbe(ctx, x, y, scale, label) {
  ctx.save();
  // High-gain parabolic dish icon
  ctx.fillStyle = 'rgba(253, 224, 132, 0.92)';
  ctx.strokeStyle = 'rgba(253, 224, 132, 0.92)';
  ctx.lineWidth = 1.3;

  ctx.beginPath();
  ctx.ellipse(x, y - 2 * scale, 8 * scale, 3.2 * scale, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  // Feed horn / mast + magnetometer boom
  ctx.beginPath();
  ctx.moveTo(x, y - 5 * scale);
  ctx.lineTo(x, y + 6 * scale);
  ctx.moveTo(x - 6 * scale, y + 2 * scale);
  ctx.lineTo(x + 6 * scale, y + 2 * scale);
  ctx.stroke();

  ctx.font = '600 9px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(253, 224, 132, 0.92)';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - 12 * scale);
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

      // Celestial equator (0° declination)
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, Math.round(height * 0.5) + 0.5);
      ctx.lineTo(width, Math.round(height * 0.5) + 0.5);
      ctx.stroke();
      ctx.restore();

      // Declination scale & pole labels
      if (width >= 768) {
        ctx.save();
        ctx.font = '500 8.5px Inter, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
        ctx.textAlign = 'left';
        const decMarks = [
          { label: '+90°', y: 0.06 },
          { label: '+60°', y: 0.2 },
          { label: '+30°', y: 0.35 },
          { label: '0°', y: 0.5 },
          { label: '-30°', y: 0.65 },
          { label: '-60°', y: 0.8 },
          { label: '-90°', y: 0.94 },
        ];
        for (const m of decMarks) {
          ctx.fillText(m.label, 10, height * m.y);
        }
        ctx.restore();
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

      // Northern Celestial Pole (+90°): Polaris
      drawPoleStar(ctx, width * 0.44, Math.max(24, height * 0.055), responsiveScale, pulse, 'POLARIS');

      // Northern Sky (~ +41°): Andromeda · M31 (upper-right)
      drawGalaxy(
        ctx,
        width * 0.81,
        height * 0.25,
        responsiveScale * 0.88,
        pulse,
        'ANDROMEDA · M31',
        '2.54M LY'
      );

      // Voyager 1 (~ +12° dec, Ophiuchus, right side above equator)
      drawVoyagerProbe(ctx, width * 0.82, height * 0.43, responsiveScale, 'VOYAGER 1 · 165 AU');

      // Voyager 2 (~ -58° dec, Pavo/Telescopium, lower-right)
      drawVoyagerProbe(ctx, width * 0.78, height * 0.78, responsiveScale, 'VOYAGER 2 · 138 AU');

      // Southern Celestial Pole (~ -89°): NGC 2573 & Sigma Octantis
      drawGalaxy(
        ctx,
        width * 0.43,
        height * 0.90,
        responsiveScale * 0.8,
        pulse,
        'NGC 2573',
        '≈ 98M LY'
      );
      drawPoleStar(ctx, width * 0.61, height * 0.92, responsiveScale, pulse, 'SIGMA OCTANTIS', true);

      // Bottom-right consciousness marker
      if (width >= 768) {
        ctx.save();
        ctx.font = '600 9.5px Inter, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.textAlign = 'right';
        ctx.fillText('YOUR CONSCIOUSNESS', width - 18, height - 18);
        ctx.restore();
      }

      // Constellations form sequentially and stay drawn in plush white
      CONSTELLATIONS.forEach((c, idx) => {
        const cx = c.anchor.x * width;
        const cy = c.anchor.y * height;
        const s = c.scale * responsiveScale;
        const localTime = Math.max(0, elapsedSec - c.delaySec);
        const totalEdges = c.edges.length;
        const edgeDuration = 0.45;
        const steadyWave = 0.8 + 0.2 * Math.sin(elapsedSec * 0.9 + idx * 1.4);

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

        const labelAlpha = Math.min(1, localTime / 1.2) * (0.78 + 0.18 * steadyWave);
        ctx.font = '600 9.5px Inter, system-ui, sans-serif';
        ctx.fillStyle = `rgba(255, 255, 255, ${labelAlpha})`;
        ctx.textAlign = 'center';
        ctx.fillText(c.name, cx, cy + 62 * s);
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

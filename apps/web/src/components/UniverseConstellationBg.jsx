import React, { useEffect, useRef } from 'react';

const CONSTELLATIONS = [
  {
    name: 'CASSIOPEIA',
    // Northern circumpolar sky (upper-left)
    anchor: { x: 0.18, y: 0.21 },
    scale: 0.9,
    delaySec: 0.15,
    stars: [
      { dx: -66, dy: -16, r: 2.4 }, // Caph
      { dx: -33, dy: 20, r: 2.6 },  // Schedar
      { dx: 0, dy: -10, r: 2.3 },   // Gamma Cas
      { dx: 34, dy: 22, r: 2.2 },   // Ruchbah
      { dx: 66, dy: -20, r: 2.1 },  // Segin
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  {
    name: 'ARIES',
    // Northern zodiac above celestial equator (mid-left)
    anchor: { x: 0.13, y: 0.39 },
    scale: 0.88,
    delaySec: 0.55,
    stars: [
      { dx: -64, dy: -18, r: 2.0 }, // Mesarthim
      { dx: -24, dy: -13, r: 2.4 }, // Sheratan
      { dx: 32, dy: -3, r: 2.8 },   // Hamal
      { dx: 64, dy: 24, r: 1.9 },   // 41 Arietis
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
  },
  {
    name: 'LEO',
    // Northern/equatorial zodiac (mid-right)
    anchor: { x: 0.86, y: 0.43 },
    scale: 0.86,
    delaySec: 0.95,
    stars: [
      { dx: -50, dy: 30, r: 2.8 },  // Regulus
      { dx: -46, dy: -2, r: 2.1 },  // Eta Leonis
      { dx: -34, dy: -32, r: 2.4 }, // Algieba
      { dx: -48, dy: -50, r: 1.9 }, // Adhafera
      { dx: -21, dy: -55, r: 2.0 }, // Ras Elased
      { dx: 24, dy: -14, r: 2.3 },  // Zosma
      { dx: 60, dy: 20, r: 2.6 },   // Denebola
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
    name: 'LIBRA',
    // Southern zodiac below celestial equator (lower-left)
    anchor: { x: 0.14, y: 0.63 },
    scale: 0.88,
    delaySec: 1.35,
    stars: [
      { dx: 0, dy: -46, r: 2.6 },   // Zubeneschamali
      { dx: -46, dy: -3, r: 2.5 },  // Zubenelgenubi
      { dx: 48, dy: 2, r: 2.2 },    // Zubenelhakrabi
      { dx: -26, dy: 46, r: 1.9 },  // Brachium
      { dx: 30, dy: 50, r: 2.0 },   // Upsilon Librae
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
    name: 'OCTANS',
    // Southern polar constellation (lower-right)
    anchor: { x: 0.85, y: 0.72 },
    scale: 0.85,
    delaySec: 1.75,
    stars: [
      { dx: -42, dy: -28, r: 2.3 }, // Nu Octantis
      { dx: 12, dy: -34, r: 2.2 },  // Beta Octantis
      { dx: 48, dy: 8, r: 2.1 },    // Delta Octantis
      { dx: -8, dy: 30, r: 2.4 },   // Sigma Octantis (Polaris Australis)
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ],
  },
];

function drawGalaxy(ctx, x, y, scale, pulse, title, subtitle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  ctx.scale(1.85 * scale, 0.72 * scale);

  const outerGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
  outerGrad.addColorStop(0, `rgba(255, 255, 255, ${0.78 + pulse * 0.14})`);
  outerGrad.addColorStop(0.24, 'rgba(241, 245, 249, 0.42)');
  outerGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.18)');
  outerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.2;
  for (let arm = 0; arm < 2; arm++) {
    ctx.beginPath();
    for (let t = 0.2; t < Math.PI * 2.1; t += 0.14) {
      const r = 5 + t * 6.5;
      const angle = t + arm * Math.PI;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (t === 0.2) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const coreGrad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 14);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  coreGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.78)');
  coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.font = '600 9.5px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.textAlign = 'center';
  ctx.fillText(title, x, y + 40 * scale);
  if (subtitle) {
    ctx.font = '500 8.5px Inter, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.fillText(subtitle, x, y + 53 * scale);
  }
  ctx.restore();
}

function drawPolaris(ctx, x, y, scale, pulse) {
  ctx.save();
  const glowR = (20 + pulse * 4) * scale;
  const grad = ctx.createRadialGradient(x, y, 0.5, x, y, glowR);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.65, 'rgba(241, 245, 249, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  const spikeLen = (16 + pulse * 3) * scale;
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.88 + pulse * 0.12})`;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - spikeLen, y);
  ctx.lineTo(x + spikeLen, y);
  ctx.moveTo(x, y - spikeLen);
  ctx.lineTo(x, y + spikeLen);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, 2.8 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.font = '600 9.5px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.textAlign = 'center';
  ctx.fillText('POLARIS — NORTH STAR', x, y + 23 * scale);
  ctx.restore();
}

function drawVoyagerSpot(ctx, x, y, scale, pulse, label) {
  ctx.save();
  // Subtle pulsing radio beacon
  const beaconR = (10 + pulse * 3) * scale;
  const grad = ctx.createRadialGradient(x, y, 0.5, x, y, beaconR);
  grad.addColorStop(0, 'rgba(253, 224, 132, 0.9)');
  grad.addColorStop(0.45, 'rgba(253, 224, 132, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, beaconR, 0, Math.PI * 2);
  ctx.fill();

  // High-gain dish + mast icon
  ctx.fillStyle = 'rgba(253, 224, 132, 0.95)';
  ctx.strokeStyle = 'rgba(253, 224, 132, 0.95)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.ellipse(x, y - 2 * scale, 7.5 * scale, 3 * scale, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x, y - 5 * scale);
  ctx.lineTo(x, y + 5.5 * scale);
  ctx.moveTo(x - 5.5 * scale, y + 2 * scale);
  ctx.lineTo(x + 5.5 * scale, y + 2 * scale);
  ctx.stroke();

  ctx.font = '600 9px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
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

      // Subtle dashed celestial equator
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.beginPath();
      ctx.moveTo(0, Math.round(height * 0.5) + 0.5);
      ctx.lineTo(width, Math.round(height * 0.5) + 0.5);
      ctx.stroke();
      ctx.restore();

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

      // North Celestial Pole: Polaris
      drawPolaris(ctx, width * 0.5, Math.max(24, height * 0.045), responsiveScale, pulse);

      // Northern Sky: Andromeda — M31 (upper-right)
      drawGalaxy(
        ctx,
        width * 0.81,
        height * 0.21,
        responsiveScale * 0.9,
        pulse,
        'ANDROMEDA — M31',
        '2.54M LIGHT-YEARS'
      );

      // Voyager 1 (32% from right, 43% from top — slightly above celestial equator)
      drawVoyagerSpot(ctx, width * 0.68, height * 0.43, responsiveScale, pulse, 'VOYAGER 1 · 1 LIGHT-DAY');

      // South Celestial Pole: NGC 2573 — Polarissima Australis (bottom-center)
      drawGalaxy(
        ctx,
        width * 0.5,
        height * 0.89,
        responsiveScale * 0.85,
        pulse,
        'NGC 2573 — POLARISSIMA AUSTRALIS',
        '≈ 98 MILLION LIGHT-YEARS'
      );

      // Bottom corner markers with iconography
      if (width >= 768) {
        ctx.save();
        // Cosmic Cliffs nebula ridge + star-forming peak icon (bottom-left)
        const cliffX = 18;
        const cliffY = height - 22;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cliffX, cliffY + 4);
        ctx.lineTo(cliffX + 5, cliffY - 4);
        ctx.lineTo(cliffX + 9, cliffY);
        ctx.lineTo(cliffX + 14, cliffY - 7);
        ctx.lineTo(cliffX + 20, cliffY + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Protostar sparkle above peak
        ctx.beginPath();
        ctx.arc(cliffX + 14, cliffY - 10, 1.4, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Consciousness observer / concentric aura icon (bottom-right)
        const eyeX = width - 26;
        const eyeY = height - 21;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(eyeX - 9, eyeY);
        ctx.quadraticCurveTo(eyeX, eyeY - 6.5, eyeX + 9, eyeY);
        ctx.quadraticCurveTo(eyeX, eyeY + 6.5, eyeX - 9, eyeY);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(eyeX, eyeY, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        ctx.font = '600 9.5px Inter, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.textAlign = 'left';
        ctx.fillText('COSMIC CLIFFS — 7,500 LIGHT-YEARS AWAY', 44, height - 18);
        ctx.textAlign = 'right';
        ctx.fillText('YOUR CONSCIOUSNESS', width - 42, height - 18);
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
        ctx.fillText(c.name, cx, cy + 68 * s);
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

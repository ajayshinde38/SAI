import { useEffect, useRef } from 'react';

function createSeededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildOrganicPath(ax, ay, bx, by, rng, depth = 3) {
  let pts = [
    { x: ax, y: ay },
    { x: bx, y: by },
  ];
  let disp = Math.hypot(bx - ax, by - ay) * 0.14;
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0.x + p1.x) / 2;
      const my = (p0.y + p1.y) / 2;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const offset = (rng() - 0.5) * disp;
      next.push({
        x: mx - (dy / len) * offset,
        y: my + (dx / len) * offset,
      });
      next.push(p1);
    }
    pts = next;
    disp *= 0.52;
  }
  return pts;
}

function pointAlongPath(pts, t) {
  if (pts.length < 2) return pts[0] || { x: 0, y: 0 };
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (pts.length - 1);
  const idx = Math.min(pts.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  return {
    x: pts[idx].x + (pts[idx + 1].x - pts[idx].x) * frac,
    y: pts[idx].y + (pts[idx + 1].y - pts[idx].y) * frac,
  };
}

export default function TwinCosmosBackground({ active, animate = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let firstTimer = 0;
    let minuteInterval = 0;
    let isAnimatingWave = false;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let somas = [];
    let fibers = [];
    let pulses = [];

    const buildNetwork = () => {
      const rng = createSeededRandom(9091);
      const area = width * height;
      const count = Math.max(24, Math.min(44, Math.round(area / 38000)));

      somas = Array.from({ length: count }, (_, idx) => ({
        id: idx,
        x: (0.04 + rng() * 0.92) * width,
        y: (0.05 + rng() * 0.9) * height,
        radius: 4.5 + rng() * 6.5,
        baseAlpha: 0.14 + rng() * 0.14,
        glow: 0,
      }));

      const maxDist = Math.min(260, Math.max(160, Math.hypot(width, height) * 0.19));
      fibers = [];
      for (let i = 0; i < somas.length; i++) {
        let connections = 0;
        for (let j = i + 1; j < somas.length; j++) {
          const dist = Math.hypot(somas[j].x - somas[i].x, somas[j].y - somas[i].y);
          if (dist < maxDist && connections < 3) {
            fibers.push({
              a: i,
              b: j,
              pts: buildOrganicPath(somas[i].x, somas[i].y, somas[j].x, somas[j].y, rng, 3),
              baseAlpha: 0.08 + rng() * 0.1,
              width: 0.7 + rng() * 0.7,
              glow: 0,
            });
            connections++;
          }
        }
      }

      // Add a few delicate loose dendritic tendrils like the microscopy reference
      for (let t = 0; t < Math.min(24, somas.length); t++) {
        const s = somas[Math.floor(rng() * somas.length)];
        const angle = rng() * Math.PI * 2;
        const len = 45 + rng() * 90;
        fibers.push({
          a: s.id,
          b: -1,
          pts: buildOrganicPath(
            s.x,
            s.y,
            s.x + Math.cos(angle) * len,
            s.y + Math.sin(angle) * len,
            rng,
            3
          ),
          baseAlpha: 0.05 + rng() * 0.07,
          width: 0.55 + rng() * 0.45,
          glow: 0,
        });
      }

      pulses = [];
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);

      // Draw organic neural fibers
      for (const f of fibers) {
        if (f.pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(f.pts[0].x, f.pts[0].y);
        for (let i = 1; i < f.pts.length; i++) {
          ctx.lineTo(f.pts[i].x, f.pts[i].y);
        }
        const alpha = f.baseAlpha + f.glow * 0.34;
        ctx.strokeStyle = `rgba(186, 202, 255, ${alpha})`;
        ctx.lineWidth = f.width + f.glow * 0.65;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // Draw translucent soma cell bodies (matching the glowing membrane + soft core in the photo)
      for (const s of somas) {
        const g = s.glow;
        const outerR = s.radius * (2.1 + g * 1.4);
        const aura = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, outerR);
        aura.addColorStop(0, `rgba(225, 234, 255, ${s.baseAlpha * 0.65 + g * 0.45})`);
        aura.addColorStop(0.5, `rgba(148, 172, 255, ${s.baseAlpha * 0.42 + g * 0.25})`);
        aura.addColorStop(1, 'rgba(120, 145, 255, 0)');
        ctx.beginPath();
        ctx.arc(s.x, s.y, outerR, 0, Math.PI * 2);
        ctx.fillStyle = aura;
        ctx.fill();

        // Translucent cell ring
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(218, 228, 255, ${s.baseAlpha * 1.15 + g * 0.42})`;
        ctx.lineWidth = 0.85 + g * 0.6;
        ctx.stroke();

        // Soft nucleus
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(235, 242, 255, ${s.baseAlpha * 0.9 + g * 0.5})`;
        ctx.fill();
      }

      // Draw active enlightenment pulses
      for (const p of pulses) {
        const fiber = fibers[p.fiberIdx];
        if (!fiber) continue;
        const pt = pointAlongPath(fiber.pts, p.forward ? p.t : 1 - p.t);
        const halo = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 12);
        halo.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        halo.addColorStop(0.4, 'rgba(186, 210, 255, 0.35)');
        halo.addColorStop(1, 'rgba(148, 172, 255, 0)');
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();
      }
    };

    let lastTime = performance.now();

    const stepWave = (now) => {
      const dt = Math.min(40, Math.max(8, now - lastTime)) / 16.667;
      lastTime = now;

      let anyActive = false;

      for (const s of somas) {
        if (s.glow > 0.002) {
          s.glow = Math.max(0, s.glow - 0.008 * dt);
          anyActive = true;
        } else {
          s.glow = 0;
        }
      }

      for (const f of fibers) {
        if (f.glow > 0.002) {
          f.glow = Math.max(0, f.glow - 0.009 * dt);
          anyActive = true;
        } else {
          f.glow = 0;
        }
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += p.speed * dt;
        const fiber = fibers[p.fiberIdx];
        if (fiber) {
          fiber.glow = Math.max(fiber.glow, 0.65);
        }
        anyActive = true;

        if (p.t >= 1) {
          if (fiber && fiber.b >= 0) {
            const targetIdx = p.forward ? fiber.b : fiber.a;
            somas[targetIdx].glow = 0.85;
            if (p.hopsLeft > 0) {
              const nextCandidates = [];
              for (let k = 0; k < fibers.length; k++) {
                const candidate = fibers[k];
                if (
                  k !== p.fiberIdx &&
                  candidate.b >= 0 &&
                  (candidate.a === targetIdx || candidate.b === targetIdx)
                ) {
                  nextCandidates.push(k);
                }
              }
              if (nextCandidates.length > 0) {
                const nextIdx =
                  nextCandidates[Math.floor(Math.random() * nextCandidates.length)];
                const nextFiber = fibers[nextIdx];
                pulses.push({
                  fiberIdx: nextIdx,
                  t: 0,
                  speed: 0.0055,
                  forward: nextFiber.a === targetIdx,
                  hopsLeft: p.hopsLeft - 1,
                });
              }
            }
          }
          pulses.splice(i, 1);
        }
      }

      drawStatic();

      if (anyActive && animate) {
        rafId = requestAnimationFrame(stepWave);
      } else {
        isAnimatingWave = false;
      }
    };

    const triggerEnlightenmentWave = () => {
      if (!active || !animate) return;
      const connected = fibers
        .map((f, idx) => (f.b >= 0 ? idx : -1))
        .filter((idx) => idx >= 0);
      if (connected.length === 0) return;

      const seeds = Math.min(2, connected.length);
      for (let i = 0; i < seeds; i++) {
        const fiberIdx = connected[Math.floor(Math.random() * connected.length)];
        const fiber = fibers[fiberIdx];
        somas[fiber.a].glow = 0.8;
        pulses.push({
          fiberIdx,
          t: 0,
          speed: 0.0055,
          forward: true,
          hopsLeft: 2,
        });
      }

      if (!isAnimatingWave) {
        isAnimatingWave = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(stepWave);
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width || window.innerWidth);
      height = Math.max(1, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildNetwork();
      drawStatic();
    };

    resize();
    window.addEventListener('resize', resize);

    if (animate) {
      firstTimer = window.setTimeout(() => {
        triggerEnlightenmentWave();
        minuteInterval = window.setInterval(triggerEnlightenmentWave, 60_000);
      }, 3500);
    }

    return () => {
      clearTimeout(firstTimer);
      clearInterval(minuteInterval);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, animate]);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity: active ? 1 : 0,
        transition: 'opacity 0.65s ease',
        zIndex: 0,
        overflow: 'hidden',
        backgroundColor: '#020308',
        backgroundImage:
          'radial-gradient(120% 100% at 50% 45%, rgba(28, 36, 78, 0.28) 0%, rgba(8, 10, 22, 0.72) 55%, #020307 100%)',
      }}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
    </div>
  );
}

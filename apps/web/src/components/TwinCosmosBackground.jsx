import { useEffect, useRef } from 'react';

function createSeededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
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
    let width = 0;
    let height = 0;
    let dpr = 1;
    let neurons = [];
    let edges = [];
    let pulses = [];
    const rng = createSeededRandom(9091);

    const buildNetwork = () => {
      const area = width * height;
      const count = Math.max(26, Math.min(48, Math.round(area / 36000)));
      neurons = Array.from({ length: count }, (_, idx) => {
        const angle = rng() * Math.PI * 2;
        const speed = 0.02 + rng() * 0.035;
        return {
          id: idx,
          x: (0.05 + rng() * 0.9) * width,
          y: (0.06 + rng() * 0.88) * height,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 0.85 + rng() * 1.0,
          glow: rng() * 0.12,
          isViolet: idx % 3 === 0,
        };
      });

      const maxDist = Math.min(195, Math.max(130, Math.hypot(width, height) * 0.14));
      edges = [];
      for (let i = 0; i < neurons.length; i++) {
        let connections = 0;
        for (let j = i + 1; j < neurons.length; j++) {
          const dx = neurons[j].x - neurons[i].x;
          const dy = neurons[j].y - neurons[i].y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist && connections < 3) {
            edges.push({
              a: i,
              b: j,
              curve: (rng() - 0.5) * 18,
            });
            connections++;
          }
        }
      }

      pulses = [];
      for (let k = 0; k < Math.min(3, edges.length); k++) {
        const edgeIdx = Math.floor(rng() * edges.length);
        pulses.push({
          edgeIdx,
          t: rng(),
          speed: 0.002 + rng() * 0.0022,
          forward: rng() > 0.5,
        });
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
    };

    const spawnPulseFrom = (neuronIdx) => {
      if (pulses.length >= 4) return;
      const candidates = [];
      for (let i = 0; i < edges.length; i++) {
        if (edges[i].a === neuronIdx || edges[i].b === neuronIdx) {
          candidates.push(i);
        }
      }
      if (candidates.length === 0) return;
      const edgeIdx = candidates[Math.floor(Math.random() * candidates.length)];
      const edge = edges[edgeIdx];
      pulses.push({
        edgeIdx,
        t: 0,
        speed: 0.0022 + Math.random() * 0.0022,
        forward: edge.a === neuronIdx,
      });
    };

    let lastTime = performance.now();

    const drawFrame = (now) => {
      const dt = Math.min(40, Math.max(8, now - lastTime)) / 16.667;
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      if (animate) {
        for (const n of neurons) {
          n.x += n.vx * dt;
          n.y += n.vy * dt;
          if (n.x < 16 || n.x > width - 16) n.vx *= -1;
          if (n.y < 16 || n.y > height - 16) n.vy *= -1;
          n.x = Math.max(12, Math.min(width - 12, n.x));
          n.y = Math.max(12, Math.min(height - 12, n.y));
          n.glow = Math.max(0, n.glow - 0.012 * dt);
        }
      }

      // Draw delicate cosmic synaptic connections
      for (const edge of edges) {
        const a = neurons[edge.a];
        const b = neurons[edge.b];
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const cx = mx - (dy / len) * edge.curve;
        const cy = my + (dx / len) * edge.curve;

        const enlightenment = Math.max(a.glow, b.glow);
        const alpha = 0.04 + enlightenment * 0.09;

        const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        grad.addColorStop(0, `rgba(196, 181, 253, ${alpha})`);
        grad.addColorStop(0.5, `rgba(165, 243, 252, ${alpha * 1.1})`);
        grad.addColorStop(1, `rgba(196, 181, 253, ${alpha})`);

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cx, cy, b.x, b.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 0.5 + enlightenment * 0.35;
        ctx.stroke();
      }

      // Draw & advance subtle enlightenment pulses along connections
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        const edge = edges[p.edgeIdx];
        if (!edge) {
          pulses.splice(i, 1);
          continue;
        }
        if (animate) {
          p.t += p.speed * dt;
        }

        const t = Math.min(1, p.t);
        const a = neurons[p.forward ? edge.a : edge.b];
        const b = neurons[p.forward ? edge.b : edge.a];
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const sign = p.forward ? 1 : -1;
        const cx = mx - (dy / len) * edge.curve * sign;
        const cy = my + (dx / len) * edge.curve * sign;

        const omt = 1 - t;
        const px = omt * omt * a.x + 2 * omt * t * cx + t * t * b.x;
        const py = omt * omt * a.y + 2 * omt * t * cy + t * t * b.y;

        const pulseGrad = ctx.createRadialGradient(px, py, 0, px, py, 5.5);
        pulseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
        pulseGrad.addColorStop(0.45, 'rgba(165, 243, 252, 0.2)');
        pulseGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = pulseGrad;
        ctx.fill();

        if (animate && p.t >= 1) {
          const targetIdx = p.forward ? edge.b : edge.a;
          neurons[targetIdx].glow = 0.45;
          pulses.splice(i, 1);
          spawnPulseFrom(targetIdx);
        }
      }

      if (animate && pulses.length < 2 && edges.length > 0 && Math.random() < 0.015 * dt) {
        const randomEdge = edges[Math.floor(Math.random() * edges.length)];
        neurons[randomEdge.a].glow = Math.max(neurons[randomEdge.a].glow, 0.35);
        spawnPulseFrom(randomEdge.a);
      }

      // Draw pinpoint star-like neuron somas + whisper-soft enlightenment halos
      for (const n of neurons) {
        const haloRadius = n.radius * (2.4 + n.glow * 3.0);
        const halo = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, haloRadius);
        const coreColor = n.isViolet ? 'rgba(196, 181, 253, ' : 'rgba(165, 243, 252, ';

        halo.addColorStop(0, `rgba(255, 255, 255, ${0.18 + n.glow * 0.25})`);
        halo.addColorStop(0.4, `${coreColor}${0.08 + n.glow * 0.18})`);
        halo.addColorStop(1, `${coreColor}0)`);

        ctx.beginPath();
        ctx.arc(n.x, n.y, haloRadius, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * (1 + n.glow * 0.2), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.28 + n.glow * 0.35})`;
        ctx.fill();
      }

      if (animate) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    resize();
    rafId = requestAnimationFrame(drawFrame);
    window.addEventListener('resize', resize);

    return () => {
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
        backgroundImage:
          'radial-gradient(125% 110% at 50% -10%, rgba(109, 40, 217, 0.28) 0%, rgba(17, 24, 58, 0.58) 40%, #060814 76%, #03040a 100%)',
      }}
      aria-hidden="true"
    >
      {/* Soft violet & cyan neural enlightenment glow */}
      <div
        style={{
          position: 'absolute',
          top: '-18%',
          left: '12%',
          width: '46%',
          height: '52%',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(168, 85, 247, 0.16) 0%, transparent 70%)',
          filter: 'blur(48px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-15%',
          right: '10%',
          width: '44%',
          height: '48%',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(6, 182, 212, 0.15) 0%, transparent 70%)',
          filter: 'blur(48px)',
        }}
      />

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

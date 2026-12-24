import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { BrainRegionId } from './TriangleThreeViews';

interface Brain3DCanvasProps {
  dominantRegion: BrainRegionId;
  dominantRegionLabel: string;
  auraColor: string;
  auraLabel: string;
  regionValues: Record<BrainRegionId, number | null>;
}

interface Pt3D {
  x: number;
  y: number;
  z: number;
  region: BrainRegionId | 'cerebellum' | 'stem';
  isSulcus?: boolean;
}

function buildAnatomicalBrainPoints(): { points: Pt3D[]; pathways: Array<[number, number]> } {
  const points: Pt3D[] = [];

  for (const side of [-1, 1]) {
    for (let u = 0; u <= 10; u++) {
      const phi = (u / 10) * Math.PI;
      for (let v = 0; v <= 12; v++) {
        const theta = (v / 12) * Math.PI;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        const gyrus = 1 + 0.055 * Math.sin(phi * 5 + side) * Math.cos(theta * 6);
        let x = side * (0.14 + 0.82 * sinP * sinT) * gyrus;
        const y = (-0.72 * cosP + 0.12 * sinT) * gyrus;
        const z = 1.12 * sinP * cosT * gyrus;

        if (Math.abs(x) < 0.16) x = side * 0.14;
        if (y > 0.15 && z > -0.2 && z < 0.45) x *= 1.08;

        let region: BrainRegionId = 'neocortex';
        if (z > 0.42) region = 'prefrontal';
        else if (y < -0.15 && z >= -0.45) region = 'neocortex';
        else if (z < -0.42) region = 'innovation';
        else region = 'spontaneity';

        points.push({ x, y, z, region, isSulcus: (u + v) % 2 === 0 });
      }
    }
  }

  for (let u = 0; u <= 5; u++) {
    const phi = (u / 5) * Math.PI;
    for (let v = 0; v <= 8; v++) {
      const theta = (v / 8) * Math.PI * 2;
      points.push({
        x: 0.62 * Math.sin(phi) * Math.cos(theta),
        y: 0.56 + 0.28 * Math.cos(phi),
        z: -0.68 + 0.34 * Math.sin(phi) * Math.sin(theta),
        region: 'cerebellum',
      });
    }
  }

  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      points.push({
        x: 0.14 * Math.cos(ang),
        y: 0.65 + t * 0.48,
        z: -0.22 - t * 0.14 + 0.12 * Math.sin(ang),
        region: 'stem',
      });
    }
  }

  const hubStart = points.length;
  const hubs: Pt3D[] = [
    { x: -0.45, y: -0.15, z: 0.72, region: 'prefrontal' },
    { x: 0.45, y: -0.15, z: 0.72, region: 'prefrontal' },
    { x: -0.48, y: -0.55, z: 0.05, region: 'neocortex' },
    { x: 0.48, y: -0.55, z: 0.05, region: 'neocortex' },
    { x: -0.52, y: -0.22, z: -0.68, region: 'innovation' },
    { x: 0.52, y: -0.22, z: -0.68, region: 'innovation' },
    { x: -0.55, y: 0.18, z: -0.05, region: 'spontaneity' },
    { x: 0.55, y: 0.18, z: -0.05, region: 'spontaneity' },
    { x: 0, y: -0.62, z: 0.0, region: 'neocortex' },
  ];
  points.push(...hubs);

  const pathways: Array<[number, number]> = [
    [hubStart + 0, hubStart + 2],
    [hubStart + 1, hubStart + 3],
    [hubStart + 2, hubStart + 4],
    [hubStart + 3, hubStart + 5],
    [hubStart + 0, hubStart + 6],
    [hubStart + 1, hubStart + 7],
    [hubStart + 6, hubStart + 4],
    [hubStart + 7, hubStart + 5],
    [hubStart + 2, hubStart + 8],
    [hubStart + 3, hubStart + 8],
    [hubStart + 0, hubStart + 8],
    [hubStart + 1, hubStart + 8],
  ];

  return { points, pathways };
}

export const Brain3DCanvas: React.FC<Brain3DCanvasProps> = ({
  dominantRegion,
  dominantRegionLabel,
  auraColor,
  auraLabel,
  regionValues,
}) => {
  const [zoom, setZoom] = useState(1.0);
  const [autoRotate, setAutoRotate] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const yawRef = useRef(0.55);
  const pitchRef = useRef(0.22);
  const zoomRef = useRef(1.0);
  const autoRotateRef = useRef(true);
  const dragging = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  const { points, pathways } = useMemo(() => buildAnatomicalBrainPoints(), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 400;
    const H = 270;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let raf = 0;
    let last = performance.now();

    const renderFrame = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (autoRotateRef.current) {
        yawRef.current = (yawRef.current + dt * 0.45) % (Math.PI * 2);
      }

      const cy = Math.cos(yawRef.current);
      const sy = Math.sin(yawRef.current);
      const cp = Math.cos(pitchRef.current);
      const sp = Math.sin(pitchRef.current);
      const zNow = zoomRef.current;
      const scale = 105 * zNow;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const proj = new Array<{ sx: number; sy: number; z: number; persp: number; region: Pt3D['region']; isSulcus?: boolean }>(points.length);
      let domSx = 0;
      let domSy = 0;
      let domCount = 0;

      for (let i = 0; i < points.length; i++) {
        const p = points[i]!;
        const x1 = p.x * cy - p.z * sy;
        const z1 = p.x * sy + p.z * cy;
        const y2 = p.y * cp - z1 * sp;
        const z2 = p.y * sp + z1 * cp;
        const persp = 3.4 / (3.4 - z2);
        const sx = W / 2 + x1 * scale * persp;
        const syPos = H / 2 + y2 * scale * persp;
        proj[i] = { sx, sy: syPos, z: z2, persp, region: p.region, isSulcus: p.isSulcus };
        if (p.region === dominantRegion) {
          domSx += sx;
          domSy += syPos;
          domCount++;
        }
      }

      const cxDom = domCount > 0 ? domSx / domCount : W / 2;
      const cyDom = domCount > 0 ? domSy / domCount : H / 2;
      const glowR = 68 * zNow;
      const grad = ctx.createRadialGradient(cxDom, cyDom, 0, cxDom, cyDom, glowR);
      grad.addColorStop(0, `${auraColor}99`);
      grad.addColorStop(0.55, `${auraColor}38`);
      grad.addColorStop(1, `${auraColor}00`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cxDom, cyDom, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Neural consciousness pathways
      ctx.save();
      ctx.strokeStyle = auraColor;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.6 * zNow;
      ctx.setLineDash([3, 3]);
      for (const [aIdx, bIdx] of pathways) {
        const a = proj[aIdx];
        const b = proj[bIdx];
        if (!a || !b) continue;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }
      ctx.restore();

      const sorted = [...proj].sort((a, b) => a.z - b.z);
      for (const n of sorted) {
        const isDom = n.region === dominantRegion;
        const depthAlpha = Math.max(0.22, Math.min(0.95, 0.52 + n.z * 0.35));
        const r = (isDom ? 3.2 : n.region === 'cerebellum' || n.region === 'stem' ? 2.1 : 2.3) * n.persp * zNow * 0.78;
        ctx.globalAlpha = isDom ? Math.min(1, depthAlpha + 0.2) : depthAlpha * 0.68;
        ctx.fillStyle = isDom ? auraColor : n.isSulcus ? '#eef0ff' : '#8b8fb8';
        ctx.beginPath();
        ctx.arc(n.sx, n.sy, Math.max(0.8, r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(renderFrame);
    };

    raf = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(raf);
  }, [points, pathways, dominantRegion, auraColor]);

  return (
    <div>
      <div
        style={{
          position: 'relative',
          borderRadius: 10,
          border: '1px solid var(--cm-border)',
          background: 'radial-gradient(circle at 50% 45%, var(--cm-soft) 0%, var(--cm-card) 85%)',
          overflow: 'hidden',
          touchAction: 'none',
          cursor: 'grab',
        }}
        onPointerDown={(e) => {
          setAutoRotate(false);
          dragging.current = { x: e.clientX, y: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          const dx = e.clientX - dragging.current.x;
          const dy = e.clientY - dragging.current.y;
          dragging.current = { x: e.clientX, y: e.clientY };
          yawRef.current += dx * 0.014;
          pitchRef.current = Math.max(-1.1, Math.min(1.1, pitchRef.current + dy * 0.014));
        }}
        onPointerUp={() => {
          dragging.current = null;
        }}
        onWheel={(e) => {
          e.preventDefault();
          setZoom((z) => Math.max(0.5, Math.min(2.5, Number((z - e.deltaY * 0.0025).toFixed(2)))));
        }}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`360-degree interactive anatomical brain showing ${auraLabel} hovering over ${dominantRegionLabel}.`}
          style={{ width: '100%', height: 270, display: 'block' }}
        />

        <div
          style={{
            position: 'absolute',
            bottom: 8,
            right: 8,
            display: 'flex',
            gap: 6,
            alignItems: 'center',
            background: 'var(--cm-card)',
            border: '1px solid var(--cm-border)',
            borderRadius: 8,
            padding: '4px 8px',
          }}
        >
          <button
            type="button"
            className="cm-btn"
            style={{ padding: '4px 7px', fontSize: 12 }}
            onClick={() => setAutoRotate((v) => !v)}
          >
            {autoRotate ? 'Pause 360°' : 'Rotate 360°'}
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            className="cm-btn"
            style={{ padding: '4px 6px' }}
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
          >
            <ZoomOut size={14} />
          </button>
          <input
            type="range"
            aria-label="Zoom level"
            min={0.5}
            max={2.5}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            style={{ width: 64 }}
          />
          <span style={{ fontSize: 11.5, minWidth: 34, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            className="cm-btn"
            style={{ padding: '4px 6px' }}
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            aria-label="Reset view"
            className="cm-btn"
            style={{ padding: '4px 6px' }}
            onClick={() => {
              yawRef.current = 0.55;
              pitchRef.current = 0.22;
              setZoom(1.0);
            }}
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8, fontSize: 12 }}>
        <span className="cm-badge">Neocortex (Math): {regionValues.neocortex !== null ? `${regionValues.neocortex.toFixed(1)}%` : '—'}</span>
        <span className="cm-badge">Prefrontal (Lang/EQ): {regionValues.prefrontal !== null ? `${regionValues.prefrontal.toFixed(1)}%` : '—'}</span>
        <span className="cm-badge">Associative (AI): {regionValues.innovation !== null ? `${regionValues.innovation.toFixed(1)}%` : '—'}</span>
        <span className="cm-badge">Motor/Viva: {regionValues.spontaneity !== null ? `${regionValues.spontaneity.toFixed(1)}%` : '—'}</span>
      </div>
    </div>
  );
};

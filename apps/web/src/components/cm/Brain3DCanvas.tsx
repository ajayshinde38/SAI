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

  // Generate Left (-1) and Right (+1) cerebral hemispheres with cortical gyri/sulci modulation
  for (const side of [-1, 1]) {
    for (let u = 0; u <= 10; u++) {
      const phi = (u / 10) * Math.PI; // top-to-bottom
      for (let v = 0; v <= 12; v++) {
        const theta = (v / 12) * Math.PI; // front-to-back
        // Ellipsoid base with frontal/occipital tapering and temporal bulge
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        // Gyri/sulci cortical fold perturbation
        const gyrus = 1 + 0.055 * Math.sin(phi * 5 + side) * Math.cos(theta * 6);
        let x = side * (0.14 + 0.82 * sinP * sinT) * gyrus;
        let y = (-0.72 * cosP + 0.12 * sinT) * gyrus;
        let z = (1.12 * sinP * cosT) * gyrus;

        // Flatten medial longitudinal fissure
        if (Math.abs(x) < 0.16) x = side * 0.14;
        // Temporal lobe tuck
        if (y > 0.15 && z > -0.2 && z < 0.45) {
          x *= 1.08;
        }

        let region: BrainRegionId = 'neocortex';
        if (z > 0.42) region = 'prefrontal';
        else if (y < -0.15 && z >= -0.45) region = 'neocortex';
        else if (z < -0.42) region = 'innovation';
        else region = 'spontaneity';

        points.push({ x, y, z, region, isSulcus: (u + v) % 2 === 0 });
      }
    }
  }

  // Cerebellum (posterior-inferior)
  for (let u = 0; u <= 5; u++) {
    const phi = (u / 5) * Math.PI;
    for (let v = 0; v <= 8; v++) {
      const theta = (v / 8) * Math.PI * 2;
      const x = 0.62 * Math.sin(phi) * Math.cos(theta);
      const y = 0.56 + 0.28 * Math.cos(phi);
      const z = -0.68 + 0.34 * Math.sin(phi) * Math.sin(theta);
      points.push({ x, y, z, region: 'cerebellum' });
    }
  }

  // Brainstem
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

  // Consciousness & cortical hub nodes for neural pathway arcs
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
    { x: 0, y: -0.62, z: 0.0, region: 'neocortex' }, // Crown consciousness bridge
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
  const [yaw, setYaw] = useState(0.55); // radians
  const [pitch, setPitch] = useState(0.22);
  const [zoom, setZoom] = useState(1.0);
  const [autoRotate, setAutoRotate] = useState(true);
  const dragging = useRef<{ x: number; y: number } | null>(null);

  const { points, pathways } = useMemo(() => buildAnatomicalBrainPoints(), []);

  useEffect(() => {
    if (!autoRotate) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setYaw((prev) => (prev + dt * 0.45) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoRotate]);

  const W = 400;
  const H = 290;
  const scale = 105 * zoom;

  const projected = useMemo(() => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    return points.map((p, idx) => {
      // Rotate around Y (360° yaw)
      const x1 = p.x * cy - p.z * sy;
      const z1 = p.x * sy + p.z * cy;
      // Rotate around X (pitch)
      const y2 = p.y * cp - z1 * sp;
      const z2 = p.y * sp + z1 * cp;

      const persp = 3.4 / (3.4 - z2);
      return {
        idx,
        sx: W / 2 + x1 * scale * persp,
        sy: H / 2 + y2 * scale * persp,
        z: z2,
        persp,
        region: p.region,
        isSulcus: p.isSulcus,
      };
    });
  }, [points, yaw, pitch, scale]);

  const sortedNodes = useMemo(
    () => [...projected].sort((a, b) => a.z - b.z),
    [projected],
  );

  // Find centroid of dominant region for glowing Aura overlay
  const domCentroid = useMemo(() => {
    const domPts = projected.filter((p) => p.region === dominantRegion);
    if (domPts.length === 0) return { x: W / 2, y: H / 2 };
    const sx = domPts.reduce((s, p) => s + p.sx, 0) / domPts.length;
    const sy = domPts.reduce((s, p) => s + p.sy, 0) / domPts.length;
    return { x: sx, y: sy };
  }, [projected, dominantRegion]);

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
          setYaw((y) => y + dx * 0.012);
          setPitch((p) => Math.max(-1.1, Math.min(1.1, p + dy * 0.012)));
        }}
        onPointerUp={() => { dragging.current = null; }}
        onWheel={(e) => {
          e.preventDefault();
          setZoom((z) => Math.max(0.65, Math.min(2.2, Number((z - e.deltaY * 0.001).toFixed(2)))));
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`360-degree interactive anatomical brain showing ${auraLabel} hovering over ${dominantRegionLabel}.`}
          style={{ width: '100%', height: 270, display: 'block' }}
        >
          <defs>
            <radialGradient id="cm-aura-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={auraColor} stopOpacity="0.62" />
              <stop offset="55%" stopColor={auraColor} stopOpacity="0.22" />
              <stop offset="100%" stopColor={auraColor} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Dominant Aura Glow hovering on dominant Brain region */}
          <circle cx={domCentroid.x} cy={domCentroid.y} r={68 * zoom} fill="url(#cm-aura-glow)" />

          {/* Neural Consciousness Pathways */}
          {pathways.map(([aIdx, bIdx], i) => {
            const a = projected[aIdx];
            const b = projected[bIdx];
            if (!a || !b) return null;
            return (
              <line
                key={i}
                x1={a.sx}
                y1={a.sy}
                x2={b.sx}
                y2={b.sy}
                stroke={auraColor}
                strokeOpacity="0.55"
                strokeWidth={1.6 * zoom}
                strokeDasharray="3 3"
              />
            );
          })}

          {/* Depth-sorted Anatomical Brain Mesh Nodes */}
          {sortedNodes.map((n) => {
            const isDom = n.region === dominantRegion;
            const depthAlpha = Math.max(0.22, Math.min(0.95, 0.52 + n.z * 0.35));
            const radius = (isDom ? 3.2 : n.region === 'cerebellum' || n.region === 'stem' ? 2.1 : 2.3) * n.persp * zoom * 0.78;
            return (
              <circle
                key={n.idx}
                cx={n.sx}
                cy={n.sy}
                r={radius}
                fill={isDom ? auraColor : n.isSulcus ? 'var(--cm-text)' : 'var(--cm-muted)'}
                fillOpacity={isDom ? Math.min(1, depthAlpha + 0.2) : depthAlpha * 0.65}
              />
            );
          })}
        </svg>

        {/* Interactive 360° & Zoom Controls */}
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
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: 11.5, minWidth: 34, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            className="cm-btn"
            style={{ padding: '4px 6px' }}
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            aria-label="Reset view"
            className="cm-btn"
            style={{ padding: '4px 6px' }}
            onClick={() => { setYaw(0.55); setPitch(0.22); setZoom(1.0); }}
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {/* Quick 360° yaw & regional readout */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8, fontSize: 12 }}>
        <span className="cm-badge">Neocortex (Math): {regionValues.neocortex !== null ? `${regionValues.neocortex.toFixed(1)}%` : '—'}</span>
        <span className="cm-badge">Prefrontal (Lang/EQ): {regionValues.prefrontal !== null ? `${regionValues.prefrontal.toFixed(1)}%` : '—'}</span>
        <span className="cm-badge">Associative (AI): {regionValues.innovation !== null ? `${regionValues.innovation.toFixed(1)}%` : '—'}</span>
        <span className="cm-badge">Motor/Viva: {regionValues.spontaneity !== null ? `${regionValues.spontaneity.toFixed(1)}%` : '—'}</span>
      </div>
    </div>
  );
};

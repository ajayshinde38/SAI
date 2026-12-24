import React, { useState } from 'react';
import { MASLOW_LEVEL_DEFINITIONS } from '@sai/shared';
import soulMatrixImg from '../../assets/soulmatrix.png';
import { Brain3DCanvas } from './Brain3DCanvas';

const CHAKRA_NODE_LAYOUT: Array<{ key: ChakraAuraItem['id']; cyPercent: number }> = [
  { key: 'crown', cyPercent: 21 },
  { key: 'third_eye', cyPercent: 29 },
  { key: 'throat', cyPercent: 37 },
  { key: 'heart', cyPercent: 47 },
  { key: 'solar_plexus', cyPercent: 57 },
  { key: 'sacral', cyPercent: 66 },
  { key: 'root', cyPercent: 74 },
];

export type CourseType = 'TH' | 'PR' | 'TUT';
export type BrainRegionId = 'neocortex' | 'prefrontal' | 'innovation' | 'spontaneity';

export interface ChakraAuraItem {
  id: 'root' | 'sacral' | 'solar_plexus' | 'heart' | 'throat' | 'third_eye' | 'crown';
  name: string;
  sanskrit: string;
  color: string;
  score: number;
  domainLabel: string;
}

export interface PsychologicalNeedProfile {
  needCategory: 'Growth Need' | 'Deficiency Need';
  dominantMaslowKey?:
    | 'physiological'
    | 'safety'
    | 'belonging_love'
    | 'esteem'
    | 'cognitive'
    | 'aesthetic'
    | 'self_actualization'
    | 'transcendence';
  dominantNeedName: string;
  explanation: string;
}

export interface BrainProfileView {
  neocortexMathSimplicity: number | null;
  prefrontalLanguageEq: number | null;
  innovationAi: number | null;
  spontaneityViva: number | null;
  dominantRegion: BrainRegionId;
  dominantRegionLabel: string;
  dominantAuraType: CourseType;
  dominantAuraLabel: string;
  chakras: ChakraAuraItem[];
  dominantChakra: ChakraAuraItem;
  psychological: PsychologicalNeedProfile;
  interpretationNote: string;
}

export interface TriangleStudentPoint {
  id: number;
  fullName: string;
  triangleX: number | null;
  triangleY: number | null;
  dominantType: CourseType | null;
  eValue: number | null;
}

interface TriangleThreeViewsProps {
  scopeLabel: string;
  isIndividual: boolean;
  brainProfile: BrainProfileView | null;
  students: TriangleStudentPoint[];
  selectedStudentId: number | null;
  onSelectStudent: (id: number) => void;
  groupTriangle: {
    available: boolean;
    x: number | null;
    y: number | null;
    dominantType: CourseType | null;
  };
  exaggerationNote: string;
  canViewE: boolean;
}

const REGION_META: Record<BrainRegionId, { title: string; subtitle: string }> = {
  prefrontal: { title: 'Prefrontal Lobes', subtitle: 'Languages • EQ & Emotional Management' },
  neocortex: { title: 'Neocortex', subtitle: 'Math • Simplicity & Structure' },
  innovation: { title: 'Associative Cortex', subtitle: 'AI • Innovation & Synthesis' },
  spontaneity: { title: 'Motor / Viva', subtitle: 'Practical • Spontaneity & Presence' },
};

export const TriangleThreeViews: React.FC<TriangleThreeViewsProps> = ({
  scopeLabel,
  isIndividual,
  brainProfile,
  exaggerationNote,
}) => {
  const [screen, setScreen] = useState<'blend' | 'brain' | 'spirituality' | 'psychology'>('blend');
  const [inspectedChakraId, setInspectedChakraId] = useState<ChakraAuraItem['id'] | null>(null);

  const regionValues: Record<BrainRegionId, number | null> = {
    neocortex: brainProfile?.neocortexMathSimplicity ?? null,
    prefrontal: brainProfile?.prefrontalLanguageEq ?? null,
    innovation: brainProfile?.innovationAi ?? null,
    spontaneity: brainProfile?.spontaneityViva ?? null,
  };

  const dominantAuraColor = brainProfile?.dominantChakra.color ?? 'var(--cm-theory)';

  return (
    <section className="cm-card no-print" aria-labelledby="cm-tri-title">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div>
          <h2 id="cm-tri-title" style={{ fontSize: 20 }}>Consciousness Map — 3-Screen View</h2>
          <div style={{ fontSize: 12.5, color: 'var(--cm-muted)' }}>
            Scope: <strong>{scopeLabel}</strong> ({isIndividual ? 'Individual Marksheet' : 'Group Median'})
          </div>
        </div>

        <div role="tablist" aria-label="Consciousness Map Views" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            role="tab"
            aria-selected={screen === 'blend'}
            className={`cm-btn ${screen === 'blend' ? 'cm-btn-primary' : ''}`}
            style={{ fontSize: 12.5, padding: '6px 10px' }}
            onClick={() => setScreen('blend')}
          >
            1. 360° Unified Map
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={screen === 'brain'}
            className={`cm-btn ${screen === 'brain' ? 'cm-btn-primary' : ''}`}
            style={{ fontSize: 12.5, padding: '6px 10px' }}
            onClick={() => setScreen('brain')}
          >
            2. Brain Quantitative
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={screen === 'spirituality'}
            className={`cm-btn ${screen === 'spirituality' ? 'cm-btn-primary' : ''}`}
            style={{ fontSize: 12.5, padding: '6px 10px' }}
            onClick={() => setScreen('spirituality')}
          >
            3. Spirituality (Chakra &amp; Aura)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={screen === 'psychology'}
            className={`cm-btn ${screen === 'psychology' ? 'cm-btn-primary' : ''}`}
            style={{ fontSize: 12.5, padding: '6px 10px' }}
            onClick={() => setScreen('psychology')}
          >
            4. Psychology (Maslow Matrix)
          </button>
        </div>
      </div>

      {/* SCREEN 1: 360° Anatomical Brain + Dominant Aura + Psychological Need */}
      {screen === 'blend' && brainProfile && (
        <div>
          <Brain3DCanvas
            dominantRegion={brainProfile.dominantRegion}
            dominantRegionLabel={brainProfile.dominantRegionLabel}
            auraColor={dominantAuraColor}
            auraLabel={`${brainProfile.dominantChakra.name} (${brainProfile.dominantChakra.sanskrit})`}
            regionValues={regionValues}
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: 10,
              marginTop: 12,
            }}
          >
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--cm-soft)', borderLeft: `4px solid ${dominantAuraColor}` }}>
              <div style={{ fontSize: 11.5, color: 'var(--cm-muted)', fontWeight: 600 }}>DOMINANT CHAKRA AURA</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: dominantAuraColor }}>
                {brainProfile.dominantChakra.name} ({brainProfile.dominantChakra.sanskrit}) — {brainProfile.dominantChakra.score}%
              </div>
              <div style={{ fontSize: 12, color: 'var(--cm-muted)' }}>{brainProfile.dominantAuraLabel}</div>
            </div>

            <div style={{ padding: 10, borderRadius: 8, background: 'var(--cm-soft)', borderLeft: '4px solid var(--cm-text)' }}>
              <div style={{ fontSize: 11.5, color: 'var(--cm-muted)', fontWeight: 600 }}>
                PSYCHOLOGICAL NEED ({brainProfile.psychological.needCategory.toUpperCase()})
              </div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                {brainProfile.psychological.dominantNeedName}
              </div>
              <div style={{ fontSize: 12, color: 'var(--cm-muted)' }}>{brainProfile.psychological.explanation}</div>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 2: Brain Quantitative Only */}
      {screen === 'brain' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {(Object.keys(REGION_META) as BrainRegionId[]).map((rid) => {
            const cfg = REGION_META[rid];
            const val = regionValues[rid];
            const pct = val !== null ? Math.max(0, Math.min(100, val)) : 0;
            const isDom = brainProfile?.dominantRegion === rid;
            return (
              <div
                key={rid}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  background: 'var(--cm-soft)',
                  border: isDom ? `1.5px solid ${dominantAuraColor}` : '1px solid var(--cm-border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 6 }}>
                  <span><strong>{cfg.title}</strong> — {cfg.subtitle}</span>
                  <strong>{val !== null ? `${val.toFixed(1)}%` : '—'}</strong>
                </div>
                <div style={{ height: 10, borderRadius: 999, background: 'var(--cm-card)', overflow: 'hidden', border: '1px solid var(--cm-border)' }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: isDom ? dominantAuraColor : 'var(--cm-muted)',
                      transition: 'width 0.25s ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
          <div style={{ fontSize: 12.5, color: 'var(--cm-muted)' }}>
            Quantitative region values update across Person → Class → Department → Collective dropdowns ({isIndividual ? 'Marksheet score' : 'Cohort median'}).
          </div>
        </div>
      )}

      {/* SCREEN 3: Spirituality — Chakra-Based Aura Dashboard (Life on Dashboard visual) */}
      {screen === 'spirituality' && brainProfile && (() => {
        const activeChakra =
          (inspectedChakraId ? brainProfile.chakras.find((c) => c.id === inspectedChakraId) : null) ??
          brainProfile.dominantChakra;
        const chakraById = new Map(brainProfile.chakras.map((c) => [c.id, c]));

        return (
          <div style={{ display: 'grid', gap: 12 }}>
            <div
              style={{
                position: 'relative',
                width: '100%',
                maxWidth: 400,
                aspectRatio: '4 / 3',
                margin: '0 auto',
                borderRadius: 14,
                overflow: 'hidden',
                background: '#080716',
                border: '1px solid #232146',
              }}
            >
              <img
                src={soulMatrixImg}
                alt="Consciousness Map Chakra & Aura Figure"
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
              <svg
                viewBox="0 0 200 150"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                aria-label="Interactive Chakra Aura Nodes"
              >
                <defs>
                  <filter id="cm-chakra-glow" x="-100%" y="-100%" width="300%" height="300%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {CHAKRA_NODE_LAYOUT.map((node) => {
                  const ch = chakraById.get(node.key);
                  if (!ch) return null;
                  const isDom = ch.id === brainProfile.dominantChakra.id;
                  const isSelected = ch.id === activeChakra.id;
                  const ratio = Math.max(0, Math.min(100, ch.score)) / 100;
                  const radius = 3.5 + ratio * 2;
                  const cy = (node.cyPercent / 100) * 150;
                  return (
                    <g
                      key={node.key}
                      role="button"
                      tabIndex={0}
                      aria-label={`${ch.name} (${ch.sanskrit}): ${ch.score}%`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setInspectedChakraId((prev) => (prev === ch.id ? null : ch.id))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectedChakraId((prev) => (prev === ch.id ? null : ch.id));
                        }
                      }}
                    >
                      <circle
                        cx={100}
                        cy={cy}
                        r={radius + (isDom || isSelected ? 4.5 : 2)}
                        fill="transparent"
                        stroke={isSelected ? '#ffffff' : isDom ? '#fef3c7' : ch.color}
                        strokeWidth={isDom || isSelected ? 1.2 : 0.6}
                        strokeOpacity={isDom || isSelected ? 0.95 : 0.45}
                      />
                      <circle
                        cx={100}
                        cy={cy}
                        r={radius}
                        fill={ch.color}
                        filter="url(#cm-chakra-glow)"
                      />
                      {(isSelected || (inspectedChakraId === null && isDom)) && (
                        <g aria-hidden="true">
                          <line x1={110} y1={cy} x2={122} y2={cy} stroke="#fef3c7" strokeWidth={0.5} />
                          <rect x={122} y={cy - 5.5} width={66} height={11} rx={5.5} fill="#160e25" stroke="#fef3c7" strokeWidth={0.45} />
                          <text x={155} y={cy + 1.2} textAnchor="middle" fill="#fef3c7" fontSize={3.4} fontWeight="700">
                            {ch.name.replace(' Chakra', '')} • {ch.score.toFixed(0)}%
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            <div style={{ textAlign: 'center', fontSize: 11, letterSpacing: '0.12em', color: 'var(--cm-muted)', textTransform: 'uppercase' }}>
              Tap any chakra node to inspect ({isIndividual ? scopeLabel : `${scopeLabel} Median`})
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                padding: 12,
                borderRadius: 10,
                background: 'var(--cm-soft)',
                border: `1px solid ${activeChakra.color}`,
              }}
            >
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: activeChakra.color }}>
                  ● {activeChakra.name} ({activeChakra.sanskrit}) — {activeChakra.score.toFixed(1)}%
                </div>
                <div style={{ fontSize: 12, color: 'var(--cm-muted)', marginTop: 2 }}>
                  {activeChakra.domainLabel} • {brainProfile.dominantAuraLabel}
                </div>
              </div>
              <span className="cm-badge" style={{ borderColor: brainProfile.dominantChakra.color, color: brainProfile.dominantChakra.color }}>
                Dominant: {brainProfile.dominantChakra.name.replace(' Chakra', '')}
              </span>
            </div>

            <div style={{ padding: 12, borderRadius: 10, background: 'var(--cm-soft)', border: '1px solid var(--cm-border)' }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--cm-muted)' }}>
                DOMINANT PSYCHOLOGICAL NEED ({brainProfile.psychological.needCategory.toUpperCase()})
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 700, marginTop: 2 }}>
                {brainProfile.psychological.dominantNeedName}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--cm-muted)', marginTop: 4 }}>
                {brainProfile.psychological.explanation}
              </div>
            </div>
          </div>
        );
      })()}

      {/* SCREEN 4: Psychology — Maslow's Hierarchy of Needs (Life on Dashboard Maslow Matrix) */}
      {screen === 'psychology' && brainProfile && (() => {
        const activeKey = brainProfile.psychological.dominantMaslowKey ?? 'cognitive';
        const levelsDesc = [...MASLOW_LEVEL_DEFINITIONS].reverse();
        const activeDef = MASLOW_LEVEL_DEFINITIONS.find((l) => l.key === activeKey);

        return (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--cm-muted)', textTransform: 'uppercase' }}>
              Psychology — Maslow&apos;s Hierarchy of Needs ({isIndividual ? scopeLabel : `${scopeLabel} Median`})
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '38% 1fr', gap: 12, alignItems: 'center' }}>
              <svg
                viewBox="0 0 240 320"
                style={{ width: '100%', height: 270 }}
                preserveAspectRatio="none"
                role="img"
                aria-label={`Eight-level Maslow hierarchy pyramid highlighting ${activeDef?.label ?? activeKey}`}
              >
                {levelsDesc.map((level, index) => {
                  const top = index * 40;
                  const bottom = (index + 1) * 40;
                  const active = level.key === activeKey;
                  return (
                    <polygon
                      key={level.key}
                      points={`${120 - top * 0.375},${top} ${120 + top * 0.375},${top} ${120 + bottom * 0.375},${bottom} ${120 - bottom * 0.375},${bottom}`}
                      fill={level.color}
                      fillOpacity={active ? 1 : 0.55}
                      stroke={active ? '#ffffff' : '#080716'}
                      strokeWidth={active ? 2 : 1}
                    />
                  );
                })}
              </svg>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {levelsDesc.map((level, index) => {
                  const active = level.key === activeKey;
                  const isGrowth = index < 4;
                  return (
                    <div
                      key={level.key}
                      style={{
                        padding: '4px 8px',
                        borderRadius: 6,
                        background: active ? `${level.color}24` : undefined,
                        borderTop: index === 4 ? '1px solid var(--cm-border)' : undefined,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: active ? 700 : 500, color: active ? level.color : 'var(--cm-text)' }}>
                        {level.label}
                      </div>
                      {(active || index === 0 || index === 4) && (
                        <div style={{ fontSize: 10.5, color: 'var(--cm-muted)' }}>
                          {active ? '● Dominant Need · ' : ''}
                          {isGrowth ? 'Growth needs' : 'Deficiency needs'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--cm-soft)',
                border: `1px solid ${activeDef?.color ?? 'var(--cm-border)'}`,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--cm-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Dominant Psychological Need ({brainProfile.psychological.needCategory})
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 3, color: activeDef?.color ?? 'var(--cm-text)' }}>
                {brainProfile.psychological.dominantNeedName}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--cm-muted)', marginTop: 4 }}>
                {brainProfile.psychological.explanation}
              </div>
            </div>
          </div>
        );
      })()}

      <p className="cm-note" style={{ marginTop: 12, marginBottom: 0 }}>
        {brainProfile?.interpretationNote || exaggerationNote}
      </p>
    </section>
  );
};

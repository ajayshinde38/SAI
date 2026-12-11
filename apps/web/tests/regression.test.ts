import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { TelemetryLatestResponse } from '@sai/shared';
import { pickFocusChakra, pickRecommendedChakra } from '../src/utils/healingPreselect.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');

function makeSnapshot(overrides: Partial<TelemetryLatestResponse['chakras']> = {}): TelemetryLatestResponse {
  const base = { score: 65, confidence: 70 };
  return {
    asOf: '2026-12-11T10:00:00.000Z',
    analysisVersion: '1.0',
    formulaVersion: 'sum-v1',
    overallConfidence: 70,
    earlyEstimate: false,
    lifeScore: 68,
    world: { business: base, family: base, friend: base },
    karma: { truth: base, consciousness: base, energy: base },
    maslow8: {
      physiological: base,
      safety: base,
      belonging_love: base,
      esteem: base,
      cognitive: base,
      aesthetic: base,
      self_actualization: base,
      transcendence: base,
    },
    maslow5: {
      physiological: base,
      safety_order: base,
      belonging: base,
      self_esteem: base,
      actualization: base,
    },
    chakras: {
      root: base,
      sacral: base,
      solar_plexus: base,
      heart: base,
      throat: base,
      third_eye: base,
      crown: base,
      weakChakras: [],
      ...overrides,
    },
    growth: {
      collectiveIntelligence: base,
      globalConsciousness: base,
      balancedThinking: base,
    },
    themes: { primary: [], secondary: [], blockages: [] },
    sessionsAnalyzed: 1,
  };
}

describe('Healing preselection fallback', () => {
  it('highlights only the lowest supported weak chakra, ignoring lower scores with weak evidence', () => {
    const snap = makeSnapshot({
      root: { score: 31, confidence: 60 },
      solar_plexus: { score: 27, confidence: 55 },
      heart: { score: 10, confidence: 15 },
      weakChakras: ['root', 'heart'],
    });
    expect(pickFocusChakra(snap)).toBe('solar_plexus');
  });

  it('does not invent a deficiency when evidence is missing or scores are healthy', () => {
    expect(pickFocusChakra(null)).toBeNull();
    expect(pickFocusChakra(makeSnapshot())).toBeNull();
    expect(pickFocusChakra(makeSnapshot({ root: { score: 20, confidence: 39 } }))).toBeNull();
  });

  it('updates the focus when new analysis changes which chakra needs attention', () => {
    const first = makeSnapshot({ root: { score: 44, confidence: 40 } });
    expect(pickFocusChakra(first)).toBe('root');
    const next = makeSnapshot({ root: { score: 70, confidence: 60 }, throat: { score: 30, confidence: 55 } });
    expect(pickFocusChakra(next)).toBe('throat');
    expect(pickFocusChakra(makeSnapshot({ root: { score: 45, confidence: 40 } }))).toBeNull();
  });

  it('prefers the first weakChakras entry when present', () => {
    const snap = makeSnapshot({
      weakChakras: ['throat', 'root'],
      solar_plexus: { score: 20, confidence: 20 },
    });
    expect(pickRecommendedChakra(snap)).toBe('throat');
  });

  it('falls back to the lowest confident chakra (>= 40) when weakChakras is empty', () => {
    const snap = makeSnapshot({
      weakChakras: [],
      root: { score: 25, confidence: 15 }, // low confidence -> ignored
      sacral: { score: 48, confidence: 55 },
      heart: { score: 60, confidence: 70 },
    });
    expect(pickRecommendedChakra(snap)).toBe('sacral');
  });

  it('defaults to heart when no confident chakra or no snapshot exists', () => {
    expect(pickRecommendedChakra(null)).toBe('heart');
    const lowConf = makeSnapshot({
      weakChakras: [],
      root: { score: 30, confidence: 10 },
      sacral: { score: 30, confidence: 10 },
      solar_plexus: { score: 30, confidence: 10 },
      heart: { score: 30, confidence: 10 },
      throat: { score: 30, confidence: 10 },
      third_eye: { score: 30, confidence: 10 },
      crown: { score: 30, confidence: 10 },
    });
    expect(pickRecommendedChakra(lowConf)).toBe('heart');
  });
});

describe('Face-scan removal regressions', () => {
  it('redirects /scan and /aura to /soul-matrix and removes ScanPage', () => {
    const appSrc = fs.readFileSync(path.join(webRoot, 'src/App.jsx'), 'utf8');
    expect(appSrc).toContain('<Route path="/scan" element={<Navigate to="/soul-matrix" replace />} />');
    expect(appSrc).toContain('<Route path="/aura" element={<Navigate to="/soul-matrix" replace />} />');
    expect(appSrc).not.toContain('ScanPage');
    expect(fs.existsSync(path.join(webRoot, 'src/pages/ScanPage.jsx'))).toBe(false);
    expect(fs.existsSync(path.join(webRoot, 'public/models'))).toBe(false);
  });

  it('does not call getUserMedia anywhere in apps/web/src', () => {
    const srcDir = path.join(webRoot, 'src');
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : [full];
      });

    for (const file of walk(srcDir)) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content.toLowerCase()).not.toContain('getusermedia');
      expect(content.toLowerCase()).not.toContain('face-api');
    }
  });

  it('sets Permissions-Policy blocking camera while allowing self microphone', () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(webRoot, 'vercel.json'), 'utf8'));
    const headers = vercel.headers?.[0]?.headers ?? [];
    const policy = headers.find((h: { key: string; value: string }) => h.key === 'Permissions-Policy');
    expect(policy?.value).toBe('camera=(), microphone=(self)');
  });

  it('provides a Sign In option on /register and redirects onboarded users', () => {
    const registerSrc = fs.readFileSync(path.join(webRoot, 'src/pages/RegisterPage.jsx'), 'utf8');
    expect(registerSrc).toContain("openAuthModal('signin')");
    expect(registerSrc).toContain('Already have an account? Sign In');
    expect(registerSrc).toContain('onboardingCompletedAt');
  });

  it('uses Clerk authentication on the frontend instead of Supabase Auth', () => {
    const mainSrc = fs.readFileSync(path.join(webRoot, 'src/main.jsx'), 'utf8');
    const authWrapperSrc = fs.readFileSync(path.join(webRoot, 'src/context/AuthWrapper.jsx'), 'utf8');
    expect(mainSrc).toContain('ClerkProvider');
    expect(authWrapperSrc).toContain('@clerk/react');
    expect(authWrapperSrc).not.toContain('@clerk/clerk-react');
    expect(authWrapperSrc).not.toContain('supabaseAuth');
    expect(fs.existsSync(path.join(webRoot, 'src/lib/supabase.ts'))).toBe(false);
  });
});

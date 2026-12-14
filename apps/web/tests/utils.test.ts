import { describe, expect, it } from 'vitest';
import { parseSseBlock } from '../src/lib/sse.js';
import { resolveEffectiveMaslow8, summarizeMaslowDominance } from '../src/utils/maslowSummary.js';
import { analyzeMoodForWeather, computeSolarState, getSkyState } from '../src/utils/sky.js';
import { formatDigitalTwinName, formatSeekerProfileName, getProfileFullName } from '../src/utils/userDisplay.js';

describe('getSkyState', () => {
  it('returns distinct phases for dawn, morning, afternoon, evening, and night', () => {
    expect(getSkyState(new Date(2026, 0, 1, 6, 0)).phase).toBe('dawn');
    expect(getSkyState(new Date(2026, 0, 1, 10, 0)).phase).toBe('morning');
    expect(getSkyState(new Date(2026, 0, 1, 14, 0)).phase).toBe('afternoon');
    const evening = getSkyState(new Date(2026, 0, 1, 18, 30));
    expect(evening.phase).toBe('evening');
    expect(evening.modeLabel).toBe('EVENING AMBIENT');
    expect(evening.celestialPosition.isMoon).toBe(true);

    const night = getSkyState(new Date(2026, 0, 1, 23, 0));
    expect(night.phase).toBe('night');
    expect(night.starOpacity).toBeGreaterThan(0.9);
  });
});

describe('parseSseBlock', () => {
  it('ignores heartbeat comments and parses event + JSON data', () => {
    expect(parseSseBlock(': ping')).toBeNull();
    expect(parseSseBlock('')).toBeNull();

    const evt = parseSseBlock('event: token\ndata: {"t":"Namaste"}');
    expect(evt).toEqual({ event: 'token', data: { t: 'Namaste' } });

    const done = parseSseBlock('event: done\ndata: {"messageId":"123","stage":"exploration"}');
    expect(done).toEqual({
      event: 'done',
      data: { messageId: '123', stage: 'exploration' },
    });
  });
});

describe('computeSolarState & analyzeMoodForWeather', () => {
  it('computes day and night solar curves accurately', () => {
    const noon = computeSolarState(12, 6, 19, false);
    expect(noon.sunOpacity).toBe(1);
    expect(noon.nightOpacity).toBe(0);
    expect(noon.sunAltitude).toBeGreaterThan(0.9);

    const midnight = computeSolarState(23, 6, 19, true);
    expect(midnight.sunOpacity).toBe(0);
    expect(midnight.nightOpacity).toBe(1);
    expect(midnight.auroraActive).toBe(true);
  });

  it('transitions weather state based on chat mood and neutral streak', () => {
    const sad = analyzeMoodForWeather('Feeling so stressed and anxious tonight 😔', 'clear', 0);
    expect(sad.weatherState).toBe('rain');
    expect(sad.neutralStreak).toBe(0);

    const neutral1 = analyzeMoodForWeather('okay I will try that', sad.weatherState, sad.neutralStreak);
    expect(neutral1.weatherState).toBe('rain');
    expect(neutral1.neutralStreak).toBe(1);

    const neutral2 = analyzeMoodForWeather('thanks for listening', neutral1.weatherState, neutral1.neutralStreak);
    expect(neutral2.weatherState).toBe('clear');

    const happy = analyzeMoodForWeather('Feeling so much better and peaceful today 😊', 'clear', 0);
    expect(happy.weatherState).toBe('happy');
    expect(happy.neutralStreak).toBe(0);
  });
});

describe('userDisplay formatting', () => {
  it('fills the editable full name from the sign-in account and keeps the Seeker title out of it', () => {
    expect(getProfileFullName({ displayName: '' }, { accountFullName: 'Ajay Shinde' })).toBe('Ajay Shinde');
    expect(getProfileFullName({ displayName: 'Seeker' }, { accountFullName: 'Ajay Shinde', fullName: 'Seeker' })).toBe('Ajay Shinde');
    expect(getProfileFullName({ displayName: 'Seeker AJAY SHINDE' }, null)).toBe('AJAY SHINDE');
    expect(getProfileFullName(null, { firstName: 'Ajay', lastName: 'Shinde' })).toBe('Ajay Shinde');
    expect(getProfileFullName(null, { fullName: 'Seeker' })).toBe('');
  });
  it('formats Seeker+username for profile and username+2.0 for Digital Twin', () => {
    expect(formatSeekerProfileName({ displayName: 'Seeker SHINDE' }, null)).toBe('Seeker Shinde');
    expect(formatDigitalTwinName({ displayName: 'Seeker SHINDE' }, null)).toBe('SHINDE 2.0');
    expect(formatSeekerProfileName({ displayName: 'Ajay' }, null)).toBe('Seeker Ajay');
    expect(formatDigitalTwinName({ displayName: 'Ajay' }, null)).toBe('Ajay 2.0');
  });
});

describe('summarizeMaslowDominance', () => {
  it('shows a supported chat factor even when whole-level confidence is below 10', () => {
    const summary = summarizeMaslowDominance({ physiological: { score: 20, confidence: 7 } }, {
      physiological: { rest: { score: 20, confidence: 40 } },
    });
    expect(summary.hasEvidence).toBe(true);
    expect(summary.dominantDomain).toBe('deficiency');
    expect(summary.mostConfidentNeed).toMatchObject({ key: 'physiological', score: 20, confidence: 7 });
  });

  it('derives the estimate from supported factors, excludes unknown levels, and preserves confidence ranking', () => {
    const summary = summarizeMaslowDominance(null, {
      physiological: { rest: { score: 20, confidence: 40 } },
      safety: { employment: { score: 35, confidence: 50 } },
      transcendence: { society: { score: 50, confidence: 0 } },
    });
    expect(summary.mostConfidentNeed).toMatchObject({ key: 'safety', score: 35, confidence: 10 });
    expect(summarizeMaslowDominance({ transcendence: { score: 80, confidence: 50 } }, {
      transcendence: { society: { score: 50, confidence: 0 } },
    }).hasEvidence).toBe(false);
  });

  it('selects one need and its section by confidence rather than satisfaction score', () => {
    const summary = summarizeMaslowDominance({
      physiological: { score: 40, confidence: 60 },
      belonging_love: { score: 36, confidence: 85 },
      cognitive: { score: 72, confidence: 80 },
      self_actualization: { score: 85, confidence: 82 },
    });
    expect(summary.hasEvidence).toBe(true);
    expect(summary.dominantDomain).toBe('deficiency');
    expect(summary.mostConfidentNeed?.key).toBe('belonging_love');
    expect(summary.mostConfidentNeed?.confidence).toBe(85);
  });

  it('does not invent transcendence or other growth needs from missing or low-evidence levels', () => {
    const levels = {
      belonging_love: { score: 36, confidence: 25 },
      transcendence: { score: 95, confidence: 0 },
      aesthetic: { score: 90, confidence: 10 },
    };
    expect(Object.keys(resolveEffectiveMaslow8(levels))).toEqual(['belonging_love']);
    expect(summarizeMaslowDominance(levels).mostConfidentNeed?.key).toBe('belonging_love');
    expect(summarizeMaslowDominance()).toEqual({ hasEvidence: false, dominantDomain: 'none', mostConfidentNeed: null });
    expect(summarizeMaslowDominance({ transcendence: levels.transcendence }).hasEvidence).toBe(false);
  });

  it('uses direct growth evidence and never breaks confidence ties using satisfaction scores', () => {
    expect(summarizeMaslowDominance({ cognitive: { score: 20, confidence: 60 } }).dominantDomain).toBe('growth');
    const tied = {
      safety: { score: 25, confidence: 50 },
      transcendence: { score: 99, confidence: 50 },
    };
    expect(summarizeMaslowDominance(tied).mostConfidentNeed?.key).toBe('safety');
    expect(summarizeMaslowDominance({ safety: { score: 25, confidence: NaN } }).hasEvidence).toBe(false);
  });
});

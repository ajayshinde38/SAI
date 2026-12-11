import { describe, expect, it } from 'vitest';
import { parseSseBlock } from '../src/lib/sse.js';
import { analyzeMoodForWeather, computeSolarState, getSkyState } from '../src/utils/sky.js';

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

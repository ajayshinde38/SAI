import { describe, expect, it } from 'vitest';
import { parseSseBlock } from '../src/lib/sse.js';
import { getSkyState } from '../src/utils/sky.js';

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

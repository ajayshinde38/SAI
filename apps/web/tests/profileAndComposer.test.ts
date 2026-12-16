import { describe, expect, it } from 'vitest';
import { resolveProfilePhoto } from '../src/utils/profilePhoto';
import { shouldUseTwinTaskMode } from '../src/utils/twinComposer';

describe('Shared profile photo', () => {
  it('uses the uploaded account/Twin photo before the sign-in account photo', () => {
    expect(resolveProfilePhoto('uploaded-photo', { imageUrl: 'google-photo' })).toBe('uploaded-photo');
    expect(resolveProfilePhoto(null, { imageUrl: 'google-photo' })).toBe('google-photo');
    expect(resolveProfilePhoto(null, null)).toBeNull();
  });
});

describe('Digital Twin automatic composer mode', () => {
  it('routes plain conversation and task requests without mode buttons', () => {
    expect(shouldUseTwinTaskMode('Write a Python script to summarize this CSV', false)).toBe('task');
    expect(shouldUseTwinTaskMode('give downloadable html presentation of chat', false)).toBe('task');
    expect(shouldUseTwinTaskMode('How am I feeling about work?', false)).toBe('reflect');
    expect(shouldUseTwinTaskMode('Explain this attachment', true)).toBe('task');
    expect(shouldUseTwinTaskMode('I feel lonely today', false)).toBe('reflect');
  });
});

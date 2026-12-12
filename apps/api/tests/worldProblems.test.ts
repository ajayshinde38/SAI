import { describe, expect, it } from 'vitest';
import { computeLifeScore, evidenceBackedWorldProblems, unknownWorldProblem } from '@sai/shared';
import { mergeWorldProblem, validateWorldProblemEvidence } from '../src/ai/analysis/worldProblems.js';

describe('Evidence-backed World problems', () => {
  const quote = 'I am overwhelmed by deadlines at work.';
  const proposed = { business: { score: 90, confidence: 90, evidence: [quote], verified: true },
    family: unknownWorldProblem(), friend: unknownWorldProblem() };

  it('rejects invented quotations and cannot infer family or friend problems from work stress', () => {
    const world = validateWorldProblemEvidence(proposed, 4, ['I would like to buy a car.']);
    expect(world.business.verified).toBe(false);
    const valid = validateWorldProblemEvidence(proposed, 4, [quote]);
    expect(valid.business.confidence).toBe(40);
    expect(valid.business.verified).toBe(true);
    expect(valid.family.confidence).toBe(0);
    expect(valid.friend.confidence).toBe(0);
  });

  it('does not accept a model-supplied verified flag without user evidence', () => {
    const invalid = validateWorldProblemEvidence(proposed, 15, []);
    expect(invalid.business).toEqual(unknownWorldProblem());
  });

  it('counts only supported independent contributions and does not grow from unrelated chats', () => {
    const world = evidenceBackedWorldProblems(validateWorldProblemEvidence(proposed, 4, [quote]));
    expect(world.business.score).toBe(3);
    const unrelated = mergeWorldProblem(world.business, unknownWorldProblem());
    expect(unrelated).toEqual(world.business);
    const second = mergeWorldProblem(world.business, world.business);
    expect(second.score).toBe(6);
    expect(second.reportedSeverity).toBe(90);
    expect(second.evidenceCount).toBe(2);
    const karma = { truth: { score: 80, confidence: 40 }, consciousness: { score: 80, confidence: 40 }, energy: { score: 64, confidence: 40 } };
    expect(computeLifeScore(karma, world)).toBe(62);
  });
});

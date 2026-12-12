import { capMetricByEvidence, hasWorldProblemEvidence, mergeMetric, progressiveWorldProblem, unknownWorldProblem, type TelemetryOutput, type TelemetryLatestResponse } from '@sai/shared';

const keys = ['business', 'family', 'friend'] as const;
const normalize = (text: string) => text.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

/** An AI-proposed quote must actually occur in a user turn, never just in SAI's reply. */
export function validateWorldProblemEvidence(
  proposed: TelemetryOutput['world_problems'], userTurns: number, userMessages: string[]
): TelemetryLatestResponse['world'] {
  const world = { business: unknownWorldProblem(), family: unknownWorldProblem(), friend: unknownWorldProblem() };
  const messages = userMessages.map(normalize);
  for (const key of keys) {
    const metric = proposed?.[key];
    if (!metric) continue;
    const evidence = (metric.evidence ?? []).filter((quote) => {
      const text = normalize(quote);
      return text.length >= 12 && messages.some((message) => message.includes(text));
    });
    if (!evidence.length) continue;
    const capped = capMetricByEvidence(metric, userTurns);
    if (capped.confidence <= 10) continue;
    world[key] = { ...capped, evidence, verified: true, reportedSeverity: capped.score, evidenceCount: 1 };
  }
  return world;
}

export function mergeWorldProblem(
  previous: TelemetryLatestResponse['world']['business'], incoming: TelemetryLatestResponse['world']['business']
): TelemetryLatestResponse['world']['business'] {
  if (!hasWorldProblemEvidence(incoming)) return hasWorldProblemEvidence(previous) ? previous : unknownWorldProblem();
  if (!hasWorldProblemEvidence(previous)) return incoming;
  const merged = mergeMetric(
    { ...previous, score: previous.reportedSeverity ?? previous.score },
    { ...incoming, score: incoming.reportedSeverity ?? incoming.score }
  );
  return progressiveWorldProblem({ ...merged, reportedSeverity: merged.score,
    evidenceCount: (previous.evidenceCount ?? 1) + (incoming.evidenceCount ?? 1), verified: true,
    evidence: [...new Set([...(incoming.evidence ?? []), ...(previous.evidence ?? [])])].slice(0, 3) });
}

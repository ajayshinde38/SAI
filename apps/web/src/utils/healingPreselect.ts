import { CHAKRA_IDS, type ChakraId, type TelemetryLatestResponse } from '@sai/shared';

/**
 * Selects the weakest confident chakra from the latest telemetry snapshot,
 * falling back to 'heart' when no confident weak chakra or snapshot exists.
 */
export function pickRecommendedChakra(
  snapshot: TelemetryLatestResponse | null | undefined
): ChakraId {
  if (!snapshot?.chakras) return 'heart';

  const weak = snapshot.chakras.weakChakras;
  if (Array.isArray(weak) && weak.length > 0) {
    return weak[0]!;
  }

  const confident = CHAKRA_IDS.map((id) => ({
    id,
    score: snapshot.chakras[id]?.score ?? 50,
    confidence: snapshot.chakras[id]?.confidence ?? 0,
  })).filter((c) => c.confidence >= 40);

  if (confident.length > 0) {
    confident.sort((a, b) => a.score - b.score);
    return confident[0]!.id;
  }

  return 'heart';
}

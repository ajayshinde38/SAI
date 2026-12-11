export interface SkyState {
  phase: 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';
  modeLabel: string;
  gradient: string;
  starOpacity: number;
  cloudOpacity: number;
  celestialPosition: { xPercent: number; yPercent: number; isMoon: boolean };
}

/**
 * Pure ambient sky calculator (Part 4.2).
 * Uses local wall clock hour (plus optional latitude hint) and returns
 * gradient stops, star density/opacity, cloud layer, and celestial body position.
 */
export function getSkyState(date: Date = new Date(), _lat?: number): SkyState {
  const hour = date.getHours() + date.getMinutes() / 60;

  if (hour >= 5 && hour < 8) {
    return {
      phase: 'dawn',
      modeLabel: 'DAWN AMBIENT',
      gradient: 'radial-gradient(ellipse at top, #1f163d 0%, #0b0a1c 55%, #000000 100%)',
      starOpacity: 0.45,
      cloudOpacity: 0.25,
      celestialPosition: { xPercent: 20, yPercent: 70, isMoon: false },
    };
  }
  if (hour >= 8 && hour < 12) {
    return {
      phase: 'morning',
      modeLabel: 'MORNING AMBIENT',
      gradient: 'radial-gradient(ellipse at top, #0f1b38 0%, #070b1a 60%, #000000 100%)',
      starOpacity: 0.2,
      cloudOpacity: 0.3,
      celestialPosition: { xPercent: 35, yPercent: 35, isMoon: false },
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      phase: 'afternoon',
      modeLabel: 'AFTERNOON AMBIENT',
      gradient: 'radial-gradient(ellipse at top, #131c36 0%, #080a18 60%, #000000 100%)',
      starOpacity: 0.25,
      cloudOpacity: 0.28,
      celestialPosition: { xPercent: 65, yPercent: 30, isMoon: false },
    };
  }
  if (hour >= 17 && hour < 20.5) {
    return {
      phase: 'evening',
      modeLabel: 'EVENING AMBIENT',
      gradient: 'radial-gradient(ellipse at top, #21103a 0%, #0b071b 58%, #000000 100%)',
      starOpacity: 0.65,
      cloudOpacity: 0.2,
      celestialPosition: { xPercent: 80, yPercent: 65, isMoon: true },
    };
  }
  return {
    phase: 'night',
    modeLabel: 'NIGHT COSMOS',
    gradient: 'radial-gradient(ellipse at top, #0a0920 0%, #04040c 60%, #000000 100%)',
    starOpacity: 0.95,
    cloudOpacity: 0.1,
    celestialPosition: { xPercent: 72, yPercent: 22, isMoon: true },
  };
}

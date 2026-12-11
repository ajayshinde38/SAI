export type SkyPhase = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';
export type WeatherState = 'clear' | 'rain' | 'happy';

export interface SkyState {
  phase: SkyPhase;
  modeLabel: string;
  gradient: string;
  starOpacity: number;
  cloudOpacity: number;
  celestialPosition: {
    xPercent: number;
    yPercent: number;
    isMoon: boolean;
  };
}

export interface SolarState {
  skyColors: [string, string, string];
  sunAltitude: number;
  sunProgress: number;
  sunOpacity: number;
  nightOpacity: number;
  fractionalHour: number;
  auroraActive: boolean;
}

export interface TimeSlot {
  label: string;
  icon: string;
  hour: number;
}

export const TIME_SLOTS: TimeSlot[] = [
  { label: 'Morning', icon: '🌅', hour: 8 },
  { label: 'Afternoon', icon: '☀️', hour: 14 },
  { label: 'Evening', icon: '🌆', hour: 19 },
  { label: 'Night', icon: '🌙', hour: 23 },
];

export const DEFAULT_SUNRISE = 6;
export const DEFAULT_SUNSET = 19;
const TWILIGHT_HALF_SPAN = 0.5;

export const COUNTRY_LATITUDE: Record<string, number> = {
  IN: 22, US: 38.9, GB: 51.5, CA: 45.4, AU: -35.3, DE: 52.5, FR: 48.9,
  ES: 40.4, IT: 41.9, NL: 52.4, SE: 59.3, NO: 59.9, FI: 60.2, DK: 55.7,
  IE: 53.3, PT: 38.7, PL: 52.2, RU: 55.8, CN: 39.9, JP: 35.7, KR: 37.6,
  SG: 1.35, MY: 3.1, TH: 13.8, VN: 21, PH: 14.6, ID: -6.2, PK: 33.7,
  BD: 23.8, LK: 6.9, NP: 27.7, AE: 24.5, SA: 24.7, IL: 31.8, TR: 39.9,
  EG: 30, ZA: -25.7, NG: 9.1, KE: -1.3, BR: -15.8, MX: 19.4, AR: -34.6,
  CL: -33.4, CO: 4.7, PE: -12, NZ: -41.3,
};

interface SkyStop {
  hour: number;
  colors: [string, string, string];
}

const SKY_STOPS: SkyStop[] = [
  { hour: 0, colors: ['#04060e', '#090d1a', '#04060e'] },
  { hour: 4.5, colors: ['#070912', '#0f1629', '#1d1933'] },
  { hour: 6, colors: ['#215985', '#7ba8c9', '#d68656'] },
  { hour: 8, colors: ['#1b6ba4', '#9ec2df', '#d68656'] },
  { hour: 12, colors: ['#1b6ba4', '#9ec2df', '#d68656'] },
  { hour: 15.5, colors: ['#1b6ba4', '#9ec2df', '#d68656'] },
  { hour: 17.5, colors: ['#244f77', '#7fa4c6', '#d68656'] },
  { hour: 19, colors: ['#141026', '#2a1b42', '#784768'] },
  { hour: 20.5, colors: ['#090c1a', '#10152b', '#171d38'] },
  { hour: 24, colors: ['#04060e', '#090d1a', '#04060e'] },
];

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const c = (v: number) =>
    Math.round(Math.max(0, Math.min(255, v)))
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function lerpHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex([r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t]);
}

function interpolateSkyColors(hour: number): [string, string, string] {
  const h = ((hour % 24) + 24) % 24;
  let from = SKY_STOPS[0];
  let to = SKY_STOPS[SKY_STOPS.length - 1];
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    if (h >= SKY_STOPS[i].hour && h <= SKY_STOPS[i + 1].hour) {
      from = SKY_STOPS[i];
      to = SKY_STOPS[i + 1];
      break;
    }
  }
  const span = to.hour - from.hour || 1;
  const t = (h - from.hour) / span;
  return [
    lerpHex(from.colors[0], to.colors[0], t),
    lerpHex(from.colors[1], to.colors[1], t),
    lerpHex(from.colors[2], to.colors[2], t),
  ];
}

export function daylightWindow(latDeg: number, date: Date): { sunrise: number; sunset: number } {
  const startOfYear = Date.UTC(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 864e5);
  const latRad = (latDeg * Math.PI) / 180;
  const decl =
    (23.44 * Math.sin((0.9863013698630136 * (dayOfYear + 284) * Math.PI) / 180) * Math.PI) / 180;
  const cosH = -Math.tan(latRad) * Math.tan(decl);
  if (cosH <= -1) return { sunrise: 0, sunset: 24 };
  if (cosH >= 1) return { sunrise: 12, sunset: 12 };
  const halfDayHours = ((180 * Math.acos(cosH)) / Math.PI) * (2 / 15);
  return { sunrise: 12 - halfDayHours / 2, sunset: 12 + halfDayHours / 2 };
}

export function getFractionalHour(date: Date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

export function computeSolarState(
  hour: number,
  sunrise: number = DEFAULT_SUNRISE,
  sunset: number = DEFAULT_SUNSET,
  auroraActive: boolean = false
): SolarState {
  const fractionalHour = ((hour % 24) + 24) % 24;
  const skyColors = interpolateSkyColors(fractionalHour);
  const span = Math.max(sunset - sunrise, 0.1);
  const rawProgress = (fractionalHour - sunrise) / span;
  let sunAltitude = 0;
  let sunOpacity = 0;

  if (rawProgress >= -TWILIGHT_HALF_SPAN / span && rawProgress <= 1 + TWILIGHT_HALF_SPAN / span) {
    const clamped = Math.max(0, Math.min(1, rawProgress));
    const eased = -(Math.cos(Math.PI * clamped) - 1) / 2;
    sunAltitude = Math.sin(Math.PI * eased);
    const fadeEdge = TWILIGHT_HALF_SPAN / span;
    const riseFade = Math.min(1, Math.max(0, rawProgress / fadeEdge));
    const setFade = Math.min(1, Math.max(0, (1 - rawProgress) / fadeEdge));
    sunOpacity = Math.min(riseFade, setFade, 1);
  }

  return {
    skyColors,
    sunAltitude,
    sunProgress: Math.max(0, Math.min(1, rawProgress)),
    sunOpacity,
    nightOpacity: 1 - sunOpacity,
    fractionalHour,
    auroraActive,
  };
}

export function getTimePeriodMeta(fractionalHour: number): { icon: string; label: string } {
  if (fractionalHour >= 12 && fractionalHour < 17) return { icon: '☀️', label: 'Afternoon' };
  if (fractionalHour >= 17 && fractionalHour < 21) return { icon: '🌆', label: 'Evening' };
  if (fractionalHour >= 21 || fractionalHour < 5) return { icon: '🌙', label: 'Night' };
  return { icon: '🌅', label: 'Morning' };
}

const SAD_RAIN_PATTERNS: RegExp[] = [
  /\b(sad|sadd|depressed|crying|cry|heavy|stressed|stress|anxious|anxiety|overthink|dwelling|drained|exhausted|alone|lonely|hopeless|lost|struggling|hard)\b/i,
  /\b(staring at|ceiling|can't sleep|wont shut|shut off|why am i|why do i|everything goes wrong|nothing works)\b/i,
  /😔|🥺|😢|😭|💔|🌧️/,
];

const HAPPY_SUNSHINE_PATTERNS: RegExp[] = [
  /\b(happy|hapy|happi|good|gud|great|gr8|fine|better|nice|love|glad|joy|joyful|peace|peaceful|calm|smile|awesome|wonderful|amazing|blessed)\b/i,
  /\b(worked out|finally|lighter|breathe|finished|progress|looking forward|feel good|feeling good|so much better|made my day)\b/i,
  /\b(haha|hahaha|lol|lmao|hehe)\b/i,
  /😊|☀️|❤️|✨|🙂|😄|😁|🎉|🥳|🌸/,
];

export function analyzeMoodForWeather(
  text: string,
  currentWeather: WeatherState,
  neutralStreak: number
): { weatherState: WeatherState; neutralStreak: number } {
  if (SAD_RAIN_PATTERNS.some((re) => re.test(text))) {
    return { weatherState: 'rain', neutralStreak: 0 };
  }
  if (HAPPY_SUNSHINE_PATTERNS.some((re) => re.test(text))) {
    return { weatherState: 'happy', neutralStreak: 0 };
  }
  const nextStreak = neutralStreak + 1;
  if (nextStreak >= 2 && currentWeather === 'rain') {
    return { weatherState: 'clear', neutralStreak: nextStreak };
  }
  return { weatherState: currentWeather, neutralStreak: nextStreak };
}

export function getSkyState(date: Date = new Date()): SkyState {
  const hour = getFractionalHour(date);
  const solar = computeSolarState(hour);
  let phase: SkyPhase = 'night';
  let modeLabel = 'NIGHT AMBIENT';
  let isMoon = true;

  if (hour >= 5 && hour < 8) {
    phase = 'dawn';
    modeLabel = 'DAWN AMBIENT';
    isMoon = false;
  } else if (hour >= 8 && hour < 12) {
    phase = 'morning';
    modeLabel = 'MORNING AMBIENT';
    isMoon = false;
  } else if (hour >= 12 && hour < 17) {
    phase = 'afternoon';
    modeLabel = 'AFTERNOON AMBIENT';
    isMoon = false;
  } else if (hour >= 17 && hour < 21) {
    phase = 'evening';
    modeLabel = 'EVENING AMBIENT';
    isMoon = true;
  }

  return {
    phase,
    modeLabel,
    gradient: `linear-gradient(180deg, ${solar.skyColors[0]} 0%, ${solar.skyColors[1]} 45%, ${solar.skyColors[2]} 100%)`,
    starOpacity: solar.nightOpacity,
    cloudOpacity: solar.sunOpacity * 0.7,
    celestialPosition: {
      xPercent: solar.sunProgress * 100,
      yPercent: Math.max(10, (1 - solar.sunAltitude) * 60),
      isMoon,
    },
  };
}

import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface HeavyRainSkyPalette {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  cloudLight: RGBTuple;
  cloudDark: RGBTuple;
  curtainColor: RGBTuple;
  streakRgb: [number, number, number];
  sprayRgb: [number, number, number];
  fallbackGradient: string;
}

export interface HeavyRainPreset {
  intensity: StormIntensity;
  levelLabel: string;      // 'Steady' | 'Heavy' | 'Downpour'
  conditionLabel: string;  // 'Steady Rain' | 'Heavy Rain' | 'Downpour'
  summaryText: string;
  cloudSpeed: number;
  curtainStrength: number;
  streakCount: number;
  precipInPerHr: number;
  precip24hIn: number;
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
  visibilityMiles: number;
  visibilityNote: string;
  humidityPct: number;
  pressureInHg: number;
}

export interface HeavyRainStreak {
  x: number;
  y: number;
  length: number;
  speedY: number;
  slantX: number;
  width: number;
  alpha: number;
  layer: 0 | 1 | 2; // 0 = far dense sheet, 1 = mid rain, 2 = close heavy streaks
}

export interface HeavyRainSplash {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface HeavyRainCollider {
  left: number;
  right: number;
  top: number;
}

export interface HeavyRainHourlySlot {
  time: string;
  icon: 'heavy-rain' | 'rain' | 'sunset' | 'cloudy';
  tempF: number;
  precipChance: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface HeavyRainDailySlot {
  day: string;
  icon: 'heavy-rain' | 'rain' | 'drizzle' | 'cloudy';
  lowF: number;
  highF: number;
  precipChance: number;
  isToday?: boolean;
}

export function getHeavyRainSkyPalette(timeOfDay: TimeOfDay): HeavyRainSkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.16, 0.21, 0.27],
        midSky: [0.24, 0.30, 0.37],
        horizon: [0.35, 0.41, 0.48],
        cloudLight: [0.46, 0.52, 0.59],
        cloudDark: [0.14, 0.18, 0.24],
        curtainColor: [0.44, 0.51, 0.59],
        streakRgb: [218, 234, 248],
        sprayRgb: [195, 214, 232],
        fallbackGradient: 'linear-gradient(180deg, #293645 0%, #3D4D5E 55%, #59697A 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.09, 0.11, 0.17],
        midSky: [0.17, 0.19, 0.27],
        horizon: [0.28, 0.27, 0.34],
        cloudLight: [0.35, 0.34, 0.43],
        cloudDark: [0.08, 0.095, 0.15],
        curtainColor: [0.32, 0.33, 0.42],
        streakRgb: [208, 222, 240],
        sprayRgb: [176, 188, 210],
        fallbackGradient: 'linear-gradient(180deg, #171C2B 0%, #2B3045 55%, #474557 100%)',
      };
    case 'night':
      return {
        zenith: [0.03, 0.05, 0.085],
        midSky: [0.06, 0.095, 0.15],
        horizon: [0.11, 0.16, 0.23],
        cloudLight: [0.18, 0.24, 0.33],
        cloudDark: [0.025, 0.04, 0.075],
        curtainColor: [0.16, 0.22, 0.30],
        streakRgb: [188, 212, 238],
        sprayRgb: [148, 174, 204],
        fallbackGradient: 'linear-gradient(180deg, #080D16 0%, #0F1826 55%, #1C293B 100%)',
      };
  }
}

export function getHeavyRainPreset(intensity: StormIntensity): HeavyRainPreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        levelLabel: 'Steady',
        conditionLabel: 'Steady Rain',
        summaryText: 'Steady Pacific rain bands moving onshore with wet roadways and low cloud ceilings.',
        cloudSpeed: 0.72,
        curtainStrength: 0.36,
        streakCount: 250,
        precipInPerHr: 0.35,
        precip24hIn: 1.8,
        windSpeedMph: 14,
        windGustMph: 24,
        windBearingDeg: 198,
        visibilityMiles: 3.5,
        visibilityNote: 'Steady rainfall dims mountain ridges and coastal bridges.',
        humidityPct: 92,
        pressureInHg: 29.72,
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        levelLabel: 'Heavy',
        conditionLabel: 'Heavy Rain',
        summaryText: 'Heavy rain continuing through the evening with gusty southerly winds and ponding on roads.',
        cloudSpeed: 0.98,
        curtainStrength: 0.56,
        streakCount: 390,
        precipInPerHr: 0.78,
        precip24hIn: 3.2,
        windSpeedMph: 20,
        windGustMph: 34,
        windBearingDeg: 205,
        visibilityMiles: 1.8,
        visibilityNote: 'Thick rain sheets noticeably limit visibility across bridges and highways.',
        humidityPct: 96,
        pressureInHg: 29.58,
      };
    case 'severe':
      return {
        intensity: 'severe',
        levelLabel: 'Downpour',
        conditionLabel: 'Downpour',
        summaryText: 'Torrential atmospheric river downpour bringing rapid runoff and low visibility through midnight.',
        cloudSpeed: 1.32,
        curtainStrength: 0.78,
        streakCount: 540,
        precipInPerHr: 1.45,
        precip24hIn: 4.9,
        windSpeedMph: 28,
        windGustMph: 46,
        windBearingDeg: 212,
        visibilityMiles: 0.8,
        visibilityNote: 'Blinding sheets of rain and road spray sharply cut forward visibility.',
        humidityPct: 99,
        pressureInHg: 29.41,
      };
  }
}

/**
 * Smooth squall burst envelope for a passing torrential rain-wall surge (0..4.5s).
 */
export function computeSquallEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 4.5) return 0;
  if (elapsedSec < 0.65) {
    const t = elapsedSec / 0.65;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < 1.85) {
    return 1.0;
  }
  const decayT = (elapsedSec - 1.85) / 2.65;
  const smooth = 1 - decayT * decayT * (3 - 2 * decayT);
  return Math.max(0, Math.min(1, smooth));
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateHeavyRainStreaks(
  count: number,
  width: number,
  height: number,
  seed = 8421
): HeavyRainStreak[] {
  const rand = mulberry32(seed);
  const streaks: HeavyRainStreak[] = [];
  for (let i = 0; i < count; i++) {
    const r = rand();
    const layer: 0 | 1 | 2 = r < 0.48 ? 0 : r < 0.82 ? 1 : 2;
    const speedY =
      layer === 0
        ? 640 + rand() * 220
        : layer === 1
          ? 940 + rand() * 260
          : 1280 + rand() * 320;
    const length =
      layer === 0
        ? 28 + rand() * 16
        : layer === 1
          ? 44 + rand() * 22
          : 62 + rand() * 28;
    const slantX =
      layer === 0
        ? 110 + rand() * 45
        : layer === 1
          ? 165 + rand() * 60
          : 230 + rand() * 85;
    const widthPx = layer === 0 ? 0.85 : layer === 1 ? 1.25 : 1.75;
    const alpha =
      layer === 0
        ? 0.16 + rand() * 0.12
        : layer === 1
          ? 0.28 + rand() * 0.16
          : 0.42 + rand() * 0.22;

    streaks.push({
      x: rand() * (width + 160) - 80,
      y: rand() * height,
      length,
      speedY,
      slantX,
      width: widthPx,
      alpha,
      layer,
    });
  }
  return streaks;
}

/**
 * Advances a heavy rain streak and returns glass card top-edge collision coordinates when hit.
 */
export function stepHeavyRainStreak(
  s: HeavyRainStreak,
  dtSec: number,
  squallBoost: number,
  width: number,
  height: number,
  colliders: HeavyRainCollider[]
): { hitX: number; hitY: number; layer: 0 | 1 | 2 } | null {
  const prevY = s.y;
  const speedMult = 1 + squallBoost * 0.34;
  const windMult = 1 + squallBoost * 0.72;

  s.x += s.slantX * windMult * dtSec;
  s.y += s.speedY * speedMult * dtSec;

  if (s.layer >= 1 && colliders.length > 0) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (
        prevY <= c.top &&
        s.y >= c.top &&
        s.x >= c.left + 8 &&
        s.x <= c.right - 8
      ) {
        const hitX = s.x;
        const hitY = c.top;
        s.y = -s.length - (Math.abs(hitX) % 70);
        s.x = ((s.x - width * 0.13) % (width + 120) + (width + 120)) % (width + 120) - 60;
        return { hitX, hitY, layer: s.layer };
      }
    }
  }

  if (s.y - s.length > height + 20) {
    s.y = -s.length - 10;
    s.x = ((s.x - width * 0.17) % (width + 160) + (width + 160)) % (width + 160) - 80;
  }
  if (s.x > width + 100) {
    s.x -= width + 180;
  }
  return null;
}

export function getHeavyRainTemperature(
  timeOfDay: TimeOfDay,
  intensity: StormIntensity
): { tempF: number; highF: number; lowF: number; dewPointF: number; feelsLikeF: number } {
  const highF = 51;
  const lowF = 43;
  const tempF = timeOfDay === 'day' ? 49 : timeOfDay === 'dusk' ? 47 : 44;
  return {
    tempF,
    highF,
    lowF,
    dewPointF: tempF - (intensity === 'severe' ? 0 : 1),
    feelsLikeF: tempF - (intensity === 'severe' ? 5 : intensity === 'moderate' ? 4 : 3),
  };
}

export function getHeavyRainHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): HeavyRainHourlySlot[] {
  const { tempF } = getHeavyRainTemperature(timeOfDay, intensity);
  const peakChance = intensity === 'severe' ? 100 : intensity === 'moderate' ? 95 : 85;

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: 'heavy-rain', tempF, precipChance: peakChance, isNow: true },
      { time: '11 PM', icon: 'heavy-rain', tempF, precipChance: peakChance },
      { time: '12 AM', icon: 'heavy-rain', tempF: tempF - 1, precipChance: peakChance },
      { time: '1 AM', icon: 'heavy-rain', tempF: tempF - 1, precipChance: Math.max(70, peakChance - 5) },
      { time: '2 AM', icon: 'rain', tempF: tempF - 1, precipChance: Math.max(60, peakChance - 15) },
      { time: '3 AM', icon: 'rain', tempF: tempF - 1, precipChance: Math.max(55, peakChance - 20) },
      { time: '4 AM', icon: 'heavy-rain', tempF: tempF - 1, precipChance: Math.max(75, peakChance - 10) },
      { time: '7:12', icon: 'sunset', tempF, precipChance: 70, isEvent: true },
      { time: '8 AM', icon: 'rain', tempF: tempF + 1, precipChance: 65 },
      { time: '10 AM', icon: 'rain', tempF: tempF + 3, precipChance: 60 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'heavy-rain', tempF, precipChance: peakChance, isNow: true },
      { time: '5:46', icon: 'sunset', tempF: tempF - 1, precipChance: peakChance, isEvent: true },
      { time: '7 PM', icon: 'heavy-rain', tempF: tempF - 1, precipChance: peakChance },
      { time: '8 PM', icon: 'heavy-rain', tempF: tempF - 1, precipChance: peakChance },
      { time: '9 PM', icon: 'heavy-rain', tempF: tempF - 2, precipChance: Math.max(75, peakChance - 5) },
      { time: '10 PM', icon: 'rain', tempF: tempF - 2, precipChance: Math.max(65, peakChance - 15) },
      { time: '11 PM', icon: 'rain', tempF: tempF - 3, precipChance: Math.max(60, peakChance - 20) },
      { time: '12 AM', icon: 'heavy-rain', tempF: tempF - 3, precipChance: Math.max(75, peakChance - 10) },
      { time: '1 AM', icon: 'rain', tempF: tempF - 3, precipChance: 65 },
      { time: '2 AM', icon: 'cloudy', tempF: tempF - 4, precipChance: 35 },
    ];
  }

  return [
    { time: 'Now', icon: 'heavy-rain', tempF, precipChance: peakChance, isNow: true },
    { time: '2 PM', icon: 'heavy-rain', tempF: tempF + 1, precipChance: peakChance },
    { time: '3 PM', icon: 'heavy-rain', tempF: tempF + 1, precipChance: peakChance },
    { time: '4 PM', icon: 'heavy-rain', tempF, precipChance: Math.max(80, peakChance - 5) },
    { time: '5 PM', icon: 'rain', tempF: tempF - 1, precipChance: Math.max(70, peakChance - 10) },
    { time: '5:46', icon: 'sunset', tempF: tempF - 2, precipChance: Math.max(65, peakChance - 15), isEvent: true },
    { time: '7 PM', icon: 'heavy-rain', tempF: tempF - 2, precipChance: Math.max(75, peakChance - 10) },
    { time: '8 PM', icon: 'rain', tempF: tempF - 3, precipChance: 65 },
    { time: '9 PM', icon: 'rain', tempF: tempF - 3, precipChance: 55 },
    { time: '10 PM', icon: 'cloudy', tempF: tempF - 4, precipChance: 35 },
  ];
}

export function getHeavyRainTenDayForecast(): HeavyRainDailySlot[] {
  return [
    { day: 'Today', icon: 'heavy-rain', lowF: 43, highF: 51, precipChance: 95, isToday: true },
    { day: 'Thu', icon: 'heavy-rain', lowF: 42, highF: 50, precipChance: 90 },
    { day: 'Fri', icon: 'rain', lowF: 41, highF: 49, precipChance: 80 },
    { day: 'Sat', icon: 'drizzle', lowF: 42, highF: 52, precipChance: 55 },
    { day: 'Sun', icon: 'cloudy', lowF: 43, highF: 54, precipChance: 30 },
    { day: 'Mon', icon: 'rain', lowF: 44, highF: 53, precipChance: 75 },
    { day: 'Tue', icon: 'heavy-rain', lowF: 42, highF: 50, precipChance: 90 },
    { day: 'Wed', icon: 'rain', lowF: 41, highF: 51, precipChance: 70 },
    { day: 'Thu', icon: 'drizzle', lowF: 42, highF: 53, precipChance: 50 },
    { day: 'Fri', icon: 'cloudy', lowF: 43, highF: 55, precipChance: 25 },
  ];
}

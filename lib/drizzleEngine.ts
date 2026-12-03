import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface DrizzleSkyPalette {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  stratusLit: RGBTuple;
  stratusShade: RGBTuple;
  mistVeil: RGBTuple;
  dropRgb: [number, number, number];
  fallbackGradient: string;
}

export interface DrizzlePreset {
  intensity: StormIntensity;
  levelLabel: string;      // 'Light' | 'Drizzle' | 'Steady'
  conditionLabel: string;  // 'Light Drizzle' | 'Drizzle' | 'Steady Drizzle'
  summaryText: string;
  cloudSpeed: number;
  mistVeilStrength: number;
  dropCount: number;
  precipInPerHr: number;
  precip24hIn: number;
  humidityPct: number;
  dewPointDeltaF: number;
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
  visibilityMiles: number;
  visibilityNote: string;
}

export interface DrizzleDrop {
  x: number;
  y: number;
  length: number;
  speedY: number;
  driftX: number;
  alpha: number;
  width: number;
  depth: number; // 0 = far mist-like filament, 1 = crisp foreground micro-drop
}

export interface DrizzleMicroBead {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface DrizzleColliderRect {
  left: number;
  right: number;
  top: number;
}

export interface DrizzleHourlySlot {
  time: string;
  icon: 'drizzle' | 'cloudy' | 'sunset' | 'moon-cloudy';
  tempF: number;
  precipChance: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface DrizzleDailySlot {
  day: string;
  icon: 'drizzle' | 'cloudy' | 'rain' | 'partly-cloudy';
  lowF: number;
  highF: number;
  precipChance: number;
  isToday?: boolean;
}

export function getDrizzleSkyPalette(timeOfDay: TimeOfDay): DrizzleSkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.39, 0.45, 0.52],
        midSky: [0.51, 0.57, 0.63],
        horizon: [0.64, 0.69, 0.74],
        stratusLit: [0.78, 0.82, 0.86],
        stratusShade: [0.36, 0.42, 0.49],
        mistVeil: [0.73, 0.77, 0.81],
        dropRgb: [228, 238, 248],
        fallbackGradient: 'linear-gradient(180deg, #637385 0%, #8291A1 55%, #A3B0BD 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.18, 0.20, 0.28],
        midSky: [0.31, 0.31, 0.40],
        horizon: [0.47, 0.43, 0.48],
        stratusLit: [0.58, 0.54, 0.60],
        stratusShade: [0.18, 0.20, 0.28],
        mistVeil: [0.50, 0.46, 0.52],
        dropRgb: [222, 224, 238],
        fallbackGradient: 'linear-gradient(180deg, #2E3347 0%, #4F4F66 55%, #786E7A 100%)',
      };
    case 'night':
      return {
        zenith: [0.065, 0.095, 0.145],
        midSky: [0.11, 0.15, 0.215],
        horizon: [0.18, 0.23, 0.305],
        stratusLit: [0.27, 0.33, 0.42],
        stratusShade: [0.06, 0.085, 0.135],
        mistVeil: [0.22, 0.28, 0.36],
        dropRgb: [194, 214, 235],
        fallbackGradient: 'linear-gradient(180deg, #111825 0%, #1C2637 55%, #2E3B4E 100%)',
      };
  }
}

export function getDrizzlePreset(intensity: StormIntensity): DrizzlePreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        levelLabel: 'Light',
        conditionLabel: 'Light Drizzle',
        summaryText: 'Soft patchy drizzle drifting under a calm silver overcast sky across the city.',
        cloudSpeed: 0.42,
        mistVeilStrength: 0.28,
        dropCount: 150,
        precipInPerHr: 0.02,
        precip24hIn: 0.2,
        humidityPct: 86,
        dewPointDeltaF: -3,
        windSpeedMph: 6,
        windGustMph: 11,
        windBearingDeg: 242,
        visibilityMiles: 6.0,
        visibilityNote: 'Fine droplets soften distant skylines while local streets remain clear.',
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        levelLabel: 'Drizzle',
        conditionLabel: 'Drizzle',
        summaryText: 'Steady fine drizzle continuing for the next few hours with damp coastal breezes.',
        cloudSpeed: 0.56,
        mistVeilStrength: 0.42,
        dropCount: 240,
        precipInPerHr: 0.05,
        precip24hIn: 0.4,
        humidityPct: 91,
        dewPointDeltaF: -2,
        windSpeedMph: 9,
        windGustMph: 16,
        windBearingDeg: 248,
        visibilityMiles: 4.2,
        visibilityNote: 'Persistent fine mist and drizzle softly veil horizons and harbor views.',
      };
    case 'severe':
      return {
        intensity: 'severe',
        levelLabel: 'Steady',
        conditionLabel: 'Steady Drizzle',
        summaryText: 'Thick misty drizzle blanketing the bay through evening with saturated cool air.',
        cloudSpeed: 0.72,
        mistVeilStrength: 0.58,
        dropCount: 340,
        precipInPerHr: 0.09,
        precip24hIn: 0.7,
        humidityPct: 95,
        dewPointDeltaF: -1,
        windSpeedMph: 13,
        windGustMph: 22,
        windBearingDeg: 254,
        visibilityMiles: 2.8,
        visibilityNote: 'Dense misty drizzle lowers visibility across coastal roads and bridges.',
      };
  }
}

export function computeDrizzleShowerEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 4.6) return 0;
  if (elapsedSec < 0.9) {
    const t = elapsedSec / 0.9;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < 2.0) {
    return 1.0;
  }
  const decayT = (elapsedSec - 2.0) / 2.6;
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

export function generateDrizzleDrops(
  count: number,
  width: number,
  height: number,
  seed = 7331
): DrizzleDrop[] {
  const rand = mulberry32(seed);
  const drops: DrizzleDrop[] = [];
  for (let i = 0; i < count; i++) {
    const depth = rand();
    drops.push({
      x: rand() * width,
      y: rand() * height,
      length: 11 + depth * 18 + rand() * 5,
      speedY: 195 + depth * 175 + rand() * 45,
      driftX: 20 + depth * 28 + rand() * 12,
      alpha: 0.14 + depth * 0.24,
      width: 0.5 + depth * 0.55,
      depth,
    });
  }
  return drops;
}

/**
 * Advances a fine drizzle filament and reports if it gently grazed a card's top rim.
 */
export function stepDrizzleDrop(
  d: DrizzleDrop,
  dtSec: number,
  showerBoost: number,
  width: number,
  height: number,
  colliders: DrizzleColliderRect[]
): { hitX: number; hitY: number } | null {
  const prevY = d.y;
  const mult = 1 + showerBoost * 0.35;
  d.x += d.driftX * mult * dtSec;
  d.y += d.speedY * mult * dtSec;

  // Gentle micro-bead splash on foreground drops touching a card top edge
  if (d.depth > 0.58 && colliders.length > 0) {
    for (let i = 0; i < colliders.length; i++) {
      const rect = colliders[i];
      if (
        prevY <= rect.top &&
        d.y >= rect.top &&
        d.x >= rect.left + 8 &&
        d.x <= rect.right - 8
      ) {
        const hitX = d.x;
        const hitY = rect.top;
        d.y = -d.length - (d.x % 40);
        return { hitX, hitY };
      }
    }
  }

  if (d.y - d.length > height + 10) {
    d.y = -d.length - 4;
    d.x = ((d.x + width * 0.19) % width + width) % width;
  }
  if (d.x > width + 20) {
    d.x -= width + 30;
  }
  return null;
}

export function getDrizzleTemperature(
  timeOfDay: TimeOfDay,
  intensity: StormIntensity
): { tempF: number; highF: number; lowF: number; dewPointF: number; feelsLikeF: number } {
  const preset = getDrizzlePreset(intensity);
  const highF = 55;
  const lowF = 45;
  const tempF = timeOfDay === 'day' ? 52 : timeOfDay === 'dusk' ? 49 : 46;
  return {
    tempF,
    highF,
    lowF,
    dewPointF: tempF + preset.dewPointDeltaF,
    feelsLikeF: tempF - (intensity === 'severe' ? 3 : 2),
  };
}

export function getDrizzleHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): DrizzleHourlySlot[] {
  const { tempF } = getDrizzleTemperature(timeOfDay, intensity);
  const baseChance = intensity === 'severe' ? 85 : intensity === 'moderate' ? 70 : 50;

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: 'drizzle', tempF, precipChance: baseChance, isNow: true },
      { time: '11 PM', icon: 'drizzle', tempF: tempF - 1, precipChance: baseChance },
      { time: '12 AM', icon: 'drizzle', tempF: tempF - 1, precipChance: Math.max(30, baseChance - 5) },
      { time: '1 AM', icon: 'drizzle', tempF: tempF - 1, precipChance: Math.max(30, baseChance - 10) },
      { time: '2 AM', icon: 'moon-cloudy', tempF: tempF - 2, precipChance: 25 },
      { time: '3 AM', icon: 'drizzle', tempF: tempF - 2, precipChance: Math.max(35, baseChance - 15) },
      { time: '4 AM', icon: 'drizzle', tempF: tempF - 2, precipChance: Math.max(35, baseChance - 10) },
      { time: '6:54', icon: 'sunset', tempF: tempF - 1, precipChance: 30, isEvent: true },
      { time: '8 AM', icon: 'drizzle', tempF: tempF + 1, precipChance: baseChance - 10 },
      { time: '10 AM', icon: 'cloudy', tempF: tempF + 3, precipChance: 25 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'drizzle', tempF, precipChance: baseChance, isNow: true },
      { time: '6:14', icon: 'sunset', tempF: tempF - 1, precipChance: baseChance, isEvent: true },
      { time: '7 PM', icon: 'drizzle', tempF: tempF - 1, precipChance: baseChance },
      { time: '8 PM', icon: 'drizzle', tempF: tempF - 2, precipChance: Math.max(35, baseChance - 5) },
      { time: '9 PM', icon: 'drizzle', tempF: tempF - 2, precipChance: Math.max(35, baseChance - 10) },
      { time: '10 PM', icon: 'drizzle', tempF: tempF - 3, precipChance: Math.max(30, baseChance - 15) },
      { time: '11 PM', icon: 'moon-cloudy', tempF: tempF - 3, precipChance: 25 },
      { time: '12 AM', icon: 'drizzle', tempF: tempF - 3, precipChance: Math.max(35, baseChance - 15) },
      { time: '1 AM', icon: 'moon-cloudy', tempF: tempF - 4, precipChance: 20 },
      { time: '2 AM', icon: 'moon-cloudy', tempF: tempF - 4, precipChance: 20 },
    ];
  }

  return [
    { time: 'Now', icon: 'drizzle', tempF, precipChance: baseChance, isNow: true },
    { time: '2 PM', icon: 'drizzle', tempF: tempF + 1, precipChance: baseChance },
    { time: '3 PM', icon: 'drizzle', tempF: tempF + 2, precipChance: Math.min(95, baseChance + 5) },
    { time: '4 PM', icon: 'drizzle', tempF: tempF + 1, precipChance: baseChance },
    { time: '5 PM', icon: 'drizzle', tempF, precipChance: Math.max(35, baseChance - 5) },
    { time: '6:14', icon: 'sunset', tempF: tempF - 1, precipChance: Math.max(30, baseChance - 10), isEvent: true },
    { time: '7 PM', icon: 'drizzle', tempF: tempF - 2, precipChance: Math.max(35, baseChance - 10) },
    { time: '8 PM', icon: 'cloudy', tempF: tempF - 3, precipChance: 25 },
    { time: '9 PM', icon: 'drizzle', tempF: tempF - 3, precipChance: Math.max(30, baseChance - 15) },
    { time: '10 PM', icon: 'moon-cloudy', tempF: tempF - 4, precipChance: 20 },
  ];
}

export function getDrizzleTenDayForecast(): DrizzleDailySlot[] {
  return [
    { day: 'Today', icon: 'drizzle', lowF: 45, highF: 55, precipChance: 75, isToday: true },
    { day: 'Thu', icon: 'drizzle', lowF: 46, highF: 56, precipChance: 65 },
    { day: 'Fri', icon: 'cloudy', lowF: 44, highF: 54, precipChance: 30 },
    { day: 'Sat', icon: 'rain', lowF: 45, highF: 53, precipChance: 80 },
    { day: 'Sun', icon: 'drizzle', lowF: 44, highF: 55, precipChance: 60 },
    { day: 'Mon', icon: 'partly-cloudy', lowF: 46, highF: 58, precipChance: 20 },
    { day: 'Tue', icon: 'cloudy', lowF: 47, highF: 57, precipChance: 35 },
    { day: 'Wed', icon: 'drizzle', lowF: 45, highF: 55, precipChance: 70 },
    { day: 'Thu', icon: 'partly-cloudy', lowF: 46, highF: 59, precipChance: 20 },
    { day: 'Fri', icon: 'cloudy', lowF: 47, highF: 58, precipChance: 30 },
  ];
}

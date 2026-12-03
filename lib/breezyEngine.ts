import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface BreezySkyPalette {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  wispLit: RGBTuple;
  wispShade: RGBTuple;
  sunColor: RGBTuple;
  sunPos: [number, number];
  sunStrength: number;
  streamlineRgb: [number, number, number];
  fallbackGradient: string;
}

export interface BreezyPreset {
  intensity: StormIntensity;
  levelLabel: string;      // 'Light' | 'Breezy' | 'Brisk'
  conditionLabel: string;  // 'Light Breeze' | 'Breezy' | 'Brisk Breeze'
  summaryText: string;
  wispSpeed: number;
  wispCoverage: number;
  ribbonCount: number;
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
  beaufortLabel: string;
  visibilityMiles: number;
  humidityPct: number;
  feelsLikeDeltaF: number;
}

export interface BreezeRibbon {
  x: number;
  y: number;
  length: number;
  amplitude: number;
  freq: number;
  speedPx: number;
  alpha: number;
  width: number;
  phase: number;
  hasCurl: boolean;
}

export interface BreezyHourlySlot {
  time: string;
  icon: 'breezy' | 'partly-cloudy' | 'sun' | 'sunset' | 'moon';
  tempF: number;
  windMph: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface BreezyDailySlot {
  day: string;
  icon: 'breezy' | 'partly-cloudy' | 'sun' | 'cloudy';
  lowF: number;
  highF: number;
  isToday?: boolean;
}

export function getBreezySkyPalette(timeOfDay: TimeOfDay): BreezySkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.14, 0.44, 0.80],
        midSky: [0.33, 0.63, 0.91],
        horizon: [0.64, 0.82, 0.96],
        wispLit: [0.99, 0.995, 1.0],
        wispShade: [0.68, 0.80, 0.92],
        sunColor: [1.0, 0.96, 0.86],
        sunPos: [0.78, 0.82],
        sunStrength: 0.72,
        streamlineRgb: [255, 255, 255],
        fallbackGradient: 'linear-gradient(180deg, #2470CC 0%, #54A1E8 54%, #A3D1F5 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.14, 0.21, 0.44],
        midSky: [0.58, 0.41, 0.50],
        horizon: [0.94, 0.61, 0.37],
        wispLit: [1.0, 0.84, 0.68],
        wispShade: [0.36, 0.32, 0.48],
        sunColor: [1.0, 0.74, 0.46],
        sunPos: [0.76, 0.56],
        sunStrength: 0.78,
        streamlineRgb: [255, 236, 218],
        fallbackGradient: 'linear-gradient(180deg, #243670 0%, #946880 54%, #F09C5E 100%)',
      };
    case 'night':
      return {
        zenith: [0.04, 0.08, 0.19],
        midSky: [0.09, 0.16, 0.31],
        horizon: [0.17, 0.26, 0.43],
        wispLit: [0.62, 0.72, 0.86],
        wispShade: [0.13, 0.20, 0.33],
        sunColor: [0.80, 0.89, 1.0],
        sunPos: [0.78, 0.82],
        sunStrength: 0.42,
        streamlineRgb: [216, 234, 255],
        fallbackGradient: 'linear-gradient(180deg, #0A1430 0%, #17294F 54%, #2B426E 100%)',
      };
  }
}

export function getBreezyPreset(intensity: StormIntensity): BreezyPreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        levelLabel: 'Light',
        conditionLabel: 'Light Breeze',
        summaryText: 'Crisp lakefront breeze sweeping bright fair-weather wisps across clear blue skies.',
        wispSpeed: 0.95,
        wispCoverage: 0.34,
        ribbonCount: 8,
        windSpeedMph: 13,
        windGustMph: 19,
        windBearingDeg: 305,
        beaufortLabel: 'Force 3 · Gentle Breeze',
        visibilityMiles: 10,
        humidityPct: 50,
        feelsLikeDeltaF: -2,
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        levelLabel: 'Breezy',
        conditionLabel: 'Breezy',
        summaryText: 'Brisk steady breeze from the lakefront with sunlit cirrus streaks racing overhead.',
        wispSpeed: 1.38,
        wispCoverage: 0.44,
        ribbonCount: 13,
        windSpeedMph: 19,
        windGustMph: 28,
        windBearingDeg: 312,
        beaufortLabel: 'Force 4 · Moderate Breeze',
        visibilityMiles: 10,
        humidityPct: 46,
        feelsLikeDeltaF: -4,
      };
    case 'severe':
      return {
        intensity: 'severe',
        levelLabel: 'Brisk',
        conditionLabel: 'Brisk Breeze',
        summaryText: 'Sustained brisk breeze with lively afternoon gusts along open avenues and shoreline.',
        wispSpeed: 1.85,
        wispCoverage: 0.54,
        ribbonCount: 18,
        windSpeedMph: 24,
        windGustMph: 35,
        windBearingDeg: 318,
        beaufortLabel: 'Force 5 · Fresh Breeze',
        visibilityMiles: 10,
        humidityPct: 44,
        feelsLikeDeltaF: -6,
      };
  }
}

export function computeBreezeGustEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 4.2) return 0;
  if (elapsedSec < 0.65) {
    const t = elapsedSec / 0.65;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < 1.35) {
    return 1.0;
  }
  const decayT = (elapsedSec - 1.35) / 2.85;
  const smooth = 1 - decayT * decayT * (3 - 2 * decayT);
  return Math.max(0, Math.min(1, smooth));
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateBreezeRibbons(
  count: number,
  width: number,
  height: number,
  seed = 4519
): BreezeRibbon[] {
  const rand = mulberry32(seed);
  const ribbons: BreezeRibbon[] = [];
  for (let i = 0; i < count; i++) {
    ribbons.push({
      x: rand() * (width + 420) - 210,
      y: height * (0.10 + rand() * 0.78),
      length: 140 + rand() * 210,
      amplitude: 8 + rand() * 16,
      freq: 0.012 + rand() * 0.011,
      speedPx: 145 + rand() * 140,
      alpha: 0.14 + rand() * 0.18,
      width: 1.0 + rand() * 1.1,
      phase: rand() * Math.PI * 2,
      hasCurl: i % 2 === 0,
    });
  }
  return ribbons;
}

export function stepBreezeRibbon(
  r: BreezeRibbon,
  dtSec: number,
  speedMult: number,
  width: number
): void {
  r.x += r.speedPx * speedMult * dtSec;
  if (r.x - r.length > width + 80) {
    r.x = -r.length - 60;
  }
}

export function getBreezyTemperature(
  timeOfDay: TimeOfDay,
  intensity: StormIntensity
): { tempF: number; highF: number; lowF: number; feelsLikeF: number } {
  const preset = getBreezyPreset(intensity);
  const highF = 67;
  const lowF = 51;
  const tempF = timeOfDay === 'day' ? 64 : timeOfDay === 'dusk' ? 58 : 53;
  return {
    tempF,
    highF,
    lowF,
    feelsLikeF: tempF + preset.feelsLikeDeltaF,
  };
}

export function getBreezyHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): BreezyHourlySlot[] {
  const preset = getBreezyPreset(intensity);
  const { tempF } = getBreezyTemperature(timeOfDay, intensity);
  const w = preset.windSpeedMph;

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: 'breezy', tempF, windMph: w, isNow: true },
      { time: '11 PM', icon: 'breezy', tempF: tempF - 1, windMph: Math.max(8, w - 1) },
      { time: '12 AM', icon: 'moon', tempF: tempF - 2, windMph: Math.max(8, w - 3) },
      { time: '1 AM', icon: 'moon', tempF: tempF - 2, windMph: Math.max(7, w - 4) },
      { time: '2 AM', icon: 'breezy', tempF: tempF - 2, windMph: w - 2 },
      { time: '3 AM', icon: 'moon', tempF: tempF - 3, windMph: Math.max(7, w - 4) },
      { time: '4 AM', icon: 'moon', tempF: tempF - 3, windMph: Math.max(8, w - 3) },
      { time: '6:14', icon: 'sunset', tempF: tempF - 2, windMph: w - 2, isEvent: true },
      { time: '8 AM', icon: 'breezy', tempF: tempF + 3, windMph: w },
      { time: '10 AM', icon: 'breezy', tempF: tempF + 7, windMph: w + 2 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'breezy', tempF, windMph: w, isNow: true },
      { time: '7:42', icon: 'sunset', tempF: tempF - 1, windMph: w, isEvent: true },
      { time: '8 PM', icon: 'breezy', tempF: tempF - 2, windMph: w - 1 },
      { time: '9 PM', icon: 'breezy', tempF: tempF - 3, windMph: w - 2 },
      { time: '10 PM', icon: 'moon', tempF: tempF - 4, windMph: Math.max(8, w - 3) },
      { time: '11 PM', icon: 'moon', tempF: tempF - 5, windMph: Math.max(8, w - 4) },
      { time: '12 AM', icon: 'moon', tempF: tempF - 6, windMph: Math.max(7, w - 5) },
      { time: '1 AM', icon: 'moon', tempF: tempF - 6, windMph: Math.max(7, w - 5) },
      { time: '2 AM', icon: 'breezy', tempF: tempF - 7, windMph: w - 3 },
      { time: '3 AM', icon: 'moon', tempF: tempF - 7, windMph: Math.max(7, w - 4) },
    ];
  }

  return [
    { time: 'Now', icon: 'breezy', tempF, windMph: w, isNow: true },
    { time: '2 PM', icon: 'breezy', tempF: tempF + 2, windMph: w + 2 },
    { time: '3 PM', icon: 'breezy', tempF: tempF + 3, windMph: w + 3 },
    { time: '4 PM', icon: 'breezy', tempF: tempF + 2, windMph: w + 2 },
    { time: '5 PM', icon: 'partly-cloudy', tempF: tempF, windMph: w },
    { time: '6 PM', icon: 'breezy', tempF: tempF - 2, windMph: w - 1 },
    { time: '7:42', icon: 'sunset', tempF: tempF - 4, windMph: w - 2, isEvent: true },
    { time: '9 PM', icon: 'moon', tempF: tempF - 7, windMph: Math.max(8, w - 4) },
    { time: '10 PM', icon: 'moon', tempF: tempF - 9, windMph: Math.max(8, w - 5) },
    { time: '11 PM', icon: 'moon', tempF: tempF - 10, windMph: Math.max(7, w - 5) },
  ];
}

export function getBreezyTenDayForecast(): BreezyDailySlot[] {
  return [
    { day: 'Today', icon: 'breezy', lowF: 51, highF: 67, isToday: true },
    { day: 'Thu', icon: 'breezy', lowF: 50, highF: 65 },
    { day: 'Fri', icon: 'partly-cloudy', lowF: 52, highF: 69 },
    { day: 'Sat', icon: 'sun', lowF: 55, highF: 73 },
    { day: 'Sun', icon: 'breezy', lowF: 54, highF: 71 },
    { day: 'Mon', icon: 'cloudy', lowF: 49, highF: 63 },
    { day: 'Tue', icon: 'partly-cloudy', lowF: 50, highF: 66 },
    { day: 'Wed', icon: 'sun', lowF: 53, highF: 70 },
    { day: 'Thu', icon: 'breezy', lowF: 52, highF: 68 },
    { day: 'Fri', icon: 'sun', lowF: 54, highF: 72 },
  ];
}

import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface WindySkyPalette {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  scudLit: RGBTuple;
  scudDark: RGBTuple;
  horizonBreak: RGBTuple;
  streamRgb: [number, number, number];
  fallbackGradient: string;
}

export interface WindyPreset {
  intensity: StormIntensity;
  levelLabel: string;      // 'Windy' | 'High' | 'Gale'
  conditionLabel: string;  // 'Windy' | 'High Wind' | 'Gale Force'
  summaryText: string;
  scudSpeed: number;
  scudDensity: number;
  streamCount: number;
  fleckCount: number;
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
  beaufortLabel: string;
  pressureInHg: number;
  feelsLikeDeltaF: number;
}

export interface GaleStream {
  x: number;
  y: number;
  length: number;
  amplitude: number;
  freq: number;
  speedPx: number;
  alpha: number;
  width: number;
  phase: number;
  slope: number;
}

export interface WindFleck {
  x: number;
  y: number;
  length: number;
  speedPx: number;
  vy: number;
  alpha: number;
}

export interface WindyHourlySlot {
  time: string;
  icon: 'windy' | 'cloudy' | 'sunset' | 'moon-cloudy';
  tempF: number;
  windMph: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface WindyDailySlot {
  day: string;
  icon: 'windy' | 'cloudy' | 'partly-cloudy' | 'rain';
  lowF: number;
  highF: number;
  isToday?: boolean;
}

export function getWindySkyPalette(timeOfDay: TimeOfDay): WindySkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.18, 0.28, 0.39],
        midSky: [0.31, 0.43, 0.55],
        horizon: [0.49, 0.59, 0.68],
        scudLit: [0.88, 0.93, 0.97],
        scudDark: [0.23, 0.31, 0.41],
        horizonBreak: [0.76, 0.85, 0.92],
        streamRgb: [232, 244, 255],
        fallbackGradient: 'linear-gradient(180deg, #2E4763 0%, #4F6E8C 54%, #7D97AD 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.11, 0.13, 0.23],
        midSky: [0.32, 0.26, 0.35],
        horizon: [0.64, 0.42, 0.34],
        scudLit: [0.84, 0.62, 0.54],
        scudDark: [0.15, 0.15, 0.24],
        horizonBreak: [0.92, 0.58, 0.38],
        streamRgb: [246, 224, 214],
        fallbackGradient: 'linear-gradient(180deg, #1C213B 0%, #524259 54%, #A36B57 100%)',
      };
    case 'night':
      return {
        zenith: [0.04, 0.06, 0.11],
        midSky: [0.085, 0.125, 0.205],
        horizon: [0.16, 0.22, 0.32],
        scudLit: [0.44, 0.54, 0.68],
        scudDark: [0.055, 0.08, 0.14],
        horizonBreak: [0.28, 0.37, 0.50],
        streamRgb: [195, 220, 245],
        fallbackGradient: 'linear-gradient(180deg, #0A0F1C 0%, #162034 54%, #293852 100%)',
      };
  }
}

export function getWindyPreset(intensity: StormIntensity): WindyPreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        levelLabel: 'Windy',
        conditionLabel: 'Windy',
        summaryText: 'Strong coastal winds funneling through the strait with fast-moving ragged cloud decks.',
        scudSpeed: 1.55,
        scudDensity: 0.52,
        streamCount: 16,
        fleckCount: 44,
        windSpeedMph: 28,
        windGustMph: 42,
        windBearingDeg: 342,
        beaufortLabel: 'Force 6 · Strong Breeze',
        pressureInHg: 29.74,
        feelsLikeDeltaF: -6,
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        levelLabel: 'High',
        conditionLabel: 'High Wind',
        summaryText: 'High wind advisory in effect. Fierce northerly gusts whipping across harbour hills through tonight.',
        scudSpeed: 2.25,
        scudDensity: 0.68,
        streamCount: 24,
        fleckCount: 72,
        windSpeedMph: 38,
        windGustMph: 56,
        windBearingDeg: 348,
        beaufortLabel: 'Force 8 · Fresh Gale',
        pressureInHg: 29.52,
        feelsLikeDeltaF: -9,
      };
    case 'severe':
      return {
        intensity: 'severe',
        levelLabel: 'Gale',
        conditionLabel: 'Gale Force',
        summaryText: 'Severe gale warning. Damaging gusts up to 72 mph racing over exposed ridges and waterfront.',
        scudSpeed: 3.05,
        scudDensity: 0.84,
        streamCount: 32,
        fleckCount: 105,
        windSpeedMph: 50,
        windGustMph: 72,
        windBearingDeg: 352,
        beaufortLabel: 'Force 9 · Strong Gale',
        pressureInHg: 29.26,
        feelsLikeDeltaF: -12,
      };
  }
}

export function computeGaleBurstEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 4.2) return 0;
  if (elapsedSec < 0.45) {
    const t = elapsedSec / 0.45;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < 1.25) {
    return 1.0;
  }
  const decayT = (elapsedSec - 1.25) / 2.95;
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

export function generateGaleStreams(
  count: number,
  width: number,
  height: number,
  seed = 3307
): GaleStream[] {
  const rand = mulberry32(seed);
  const streams: GaleStream[] = [];
  for (let i = 0; i < count; i++) {
    streams.push({
      x: rand() * (width + 520) - 260,
      y: height * (0.06 + rand() * 0.86),
      length: 190 + rand() * 320,
      amplitude: 6 + rand() * 14,
      freq: 0.011 + rand() * 0.01,
      speedPx: 320 + rand() * 290,
      alpha: 0.14 + rand() * 0.2,
      width: 1.1 + rand() * 1.4,
      phase: rand() * Math.PI * 2,
      slope: -0.045 + (rand() - 0.5) * 0.04,
    });
  }
  return streams;
}

export function generateWindFlecks(
  count: number,
  width: number,
  height: number,
  seed = 6899
): WindFleck[] {
  const rand = mulberry32(seed);
  const flecks: WindFleck[] = [];
  for (let i = 0; i < count; i++) {
    flecks.push({
      x: rand() * width,
      y: rand() * height,
      length: 14 + rand() * 28,
      speedPx: 380 + rand() * 340,
      vy: -22 + rand() * 44,
      alpha: 0.10 + rand() * 0.18,
    });
  }
  return flecks;
}

export function stepGaleStream(
  s: GaleStream,
  dtSec: number,
  speedMult: number,
  width: number
): void {
  s.x += s.speedPx * speedMult * dtSec;
  if (s.x - s.length > width + 90) {
    s.x = -s.length - 60;
  }
}

export function stepWindFleck(
  f: WindFleck,
  dtSec: number,
  speedMult: number,
  width: number,
  height: number
): void {
  f.x += f.speedPx * speedMult * dtSec;
  f.y += f.vy * speedMult * dtSec;
  if (f.x - f.length > width + 40) {
    f.x = -f.length - 20;
    f.y = ((f.y + height * 0.31) % height + height) % height;
  }
  if (f.y < -20) f.y = height + 10;
  if (f.y > height + 20) f.y = -10;
}

export function getWindyTemperature(
  timeOfDay: TimeOfDay,
  intensity: StormIntensity
): { tempF: number; highF: number; lowF: number; feelsLikeF: number } {
  const preset = getWindyPreset(intensity);
  const highF = 58;
  const lowF = 46;
  const tempF = timeOfDay === 'day' ? 55 : timeOfDay === 'dusk' ? 51 : 48;
  return {
    tempF,
    highF,
    lowF,
    feelsLikeF: tempF + preset.feelsLikeDeltaF,
  };
}

export function getWindyHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): WindyHourlySlot[] {
  const preset = getWindyPreset(intensity);
  const { tempF } = getWindyTemperature(timeOfDay, intensity);
  const w = preset.windSpeedMph;

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: 'windy', tempF, windMph: w, isNow: true },
      { time: '11 PM', icon: 'windy', tempF: tempF - 1, windMph: w + 2 },
      { time: '12 AM', icon: 'windy', tempF: tempF - 1, windMph: w + 3 },
      { time: '1 AM', icon: 'windy', tempF: tempF - 2, windMph: w + 1 },
      { time: '2 AM', icon: 'windy', tempF: tempF - 2, windMph: w },
      { time: '3 AM', icon: 'windy', tempF: tempF - 2, windMph: Math.max(18, w - 3) },
      { time: '4 AM', icon: 'moon-cloudy', tempF: tempF - 2, windMph: Math.max(16, w - 5) },
      { time: '6:22', icon: 'sunset', tempF: tempF - 1, windMph: Math.max(16, w - 4), isEvent: true },
      { time: '8 AM', icon: 'windy', tempF: tempF + 3, windMph: w },
      { time: '10 AM', icon: 'windy', tempF: tempF + 5, windMph: w + 2 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'windy', tempF, windMph: w, isNow: true },
      { time: '6:48', icon: 'sunset', tempF: tempF - 1, windMph: w + 1, isEvent: true },
      { time: '8 PM', icon: 'windy', tempF: tempF - 2, windMph: w + 2 },
      { time: '9 PM', icon: 'windy', tempF: tempF - 3, windMph: w + 1 },
      { time: '10 PM', icon: 'windy', tempF: tempF - 3, windMph: w },
      { time: '11 PM', icon: 'windy', tempF: tempF - 4, windMph: Math.max(18, w - 2) },
      { time: '12 AM', icon: 'windy', tempF: tempF - 4, windMph: Math.max(18, w - 3) },
      { time: '1 AM', icon: 'moon-cloudy', tempF: tempF - 5, windMph: Math.max(15, w - 5) },
      { time: '2 AM', icon: 'windy', tempF: tempF - 5, windMph: Math.max(16, w - 4) },
      { time: '3 AM', icon: 'moon-cloudy', tempF: tempF - 5, windMph: Math.max(15, w - 6) },
    ];
  }

  return [
    { time: 'Now', icon: 'windy', tempF, windMph: w, isNow: true },
    { time: '2 PM', icon: 'windy', tempF: tempF + 2, windMph: w + 3 },
    { time: '3 PM', icon: 'windy', tempF: tempF + 3, windMph: w + 4 },
    { time: '4 PM', icon: 'windy', tempF: tempF + 2, windMph: w + 3 },
    { time: '5 PM', icon: 'windy', tempF: tempF, windMph: w + 1 },
    { time: '6 PM', icon: 'windy', tempF: tempF - 2, windMph: w },
    { time: '6:48', icon: 'sunset', tempF: tempF - 4, windMph: w - 1, isEvent: true },
    { time: '8 PM', icon: 'windy', tempF: tempF - 5, windMph: w - 2 },
    { time: '9 PM', icon: 'windy', tempF: tempF - 6, windMph: w - 3 },
    { time: '10 PM', icon: 'moon-cloudy', tempF: tempF - 7, windMph: Math.max(18, w - 5) },
  ];
}

export function getWindyTenDayForecast(): WindyDailySlot[] {
  return [
    { day: 'Today', icon: 'windy', lowF: 46, highF: 58, isToday: true },
    { day: 'Thu', icon: 'windy', lowF: 45, highF: 56 },
    { day: 'Fri', icon: 'rain', lowF: 44, highF: 54 },
    { day: 'Sat', icon: 'cloudy', lowF: 46, highF: 57 },
    { day: 'Sun', icon: 'windy', lowF: 47, highF: 59 },
    { day: 'Mon', icon: 'partly-cloudy', lowF: 48, highF: 61 },
    { day: 'Tue', icon: 'partly-cloudy', lowF: 49, highF: 62 },
    { day: 'Wed', icon: 'windy', lowF: 47, highF: 58 },
    { day: 'Thu', icon: 'cloudy', lowF: 46, highF: 57 },
    { day: 'Fri', icon: 'partly-cloudy', lowF: 48, highF: 60 },
  ];
}

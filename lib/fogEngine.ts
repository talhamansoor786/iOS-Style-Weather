import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface FogSkyPalette {
  zenith: RGBTuple;
  midFog: RGBTuple;
  groundFog: RGBTuple;
  mistHighlight: RGBTuple;    // Bright diffused forward-scattered vapor crest
  mistShadow: RGBTuple;       // Subtle cooler depth trough inside thick mist layers
  bloomColor: RGBTuple;       // Soft wide celestial halation diffused through fog
  bloomPos: [number, number]; // Normalized [0,1] X, [0,1] Y (0 = bottom, 1 = top in WebGL UV)
  bloomStrength: number;      // [0..1]
  fallbackGradient: string;
}

export interface FogPreset {
  intensity: StormIntensity;
  densityLabel: string;       // 'Mist' | 'Fog' | 'Dense'
  conditionLabel: string;     // 'Mist' | 'Foggy' | 'Dense Fog'
  summaryText: string;
  fogDensity: number;         // Volumetric WebGL vapor opacity [0..1]
  driftSpeed: number;         // Calm gentle advection speed multiplier
  bankCount: number;          // Foreground silky drifting mist sheets
  moteCount: number;          // Slow suspended micro-droplet vapor motes
  visibilityMiles: number;
  visibilityBarPct: number;   // Visual meter fill [0..100]
  visibilityNote: string;
  humidityPct: number;
  dewPointOffsetF: number;    // Degrees below air temp (0 = saturated)
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
  pressureInHg: number;
  feelsLikeOffsetF: number;
}

export interface FogBank {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
  speedPx: number;
  phase: number;
  layer: number; // 0 = mid, 1 = low ground-hugging bank
}

export interface FogMote {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  speedPx: number;
  phase: number;
}

export interface FogHourlySlot {
  time: string;
  icon: 'fog' | 'cloudy' | 'partly-cloudy' | 'moon-cloudy' | 'sunset';
  tempF: number;
  visMiles: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface FogDailySlot {
  day: string;
  icon: 'fog' | 'cloudy' | 'partly-cloudy' | 'rain';
  lowF: number;
  highF: number;
  isToday?: boolean;
}

/**
 * Calibrated Apple iOS Weather Fog palettes across Day, Dusk, and Night.
 * Features ultra-smooth low-contrast horizontal mist stratification and broad
 * isotropic celestial halation (zero sharp sun/moon edge).
 */
export function getFogSkyPalette(timeOfDay: TimeOfDay): FogSkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.44, 0.5, 0.56],          // Muted cool pewter-slate mist overhead
        midFog: [0.58, 0.63, 0.68],         // Silky pearl-silver mid vapor
        groundFog: [0.72, 0.76, 0.8],       // Luminous milky ground-hugging fog
        mistHighlight: [0.87, 0.9, 0.93],   // Soft bright mist wave crest
        mistShadow: [0.43, 0.49, 0.55],     // Subtle cool mist trough
        bloomColor: [0.97, 0.98, 1.0],      // Diffused pale daylight halation
        bloomPos: [0.76, 0.84],
        bloomStrength: 0.62,
        fallbackGradient: 'linear-gradient(180deg, #70808F 0%, #94A1AD 52%, #B8C2CC 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.21, 0.23, 0.31],         // Moody twilight slate-violet zenith
        midFog: [0.39, 0.36, 0.43],         // Smoky lavender-mauve twilight fog
        groundFog: [0.59, 0.48, 0.49],      // Dreamy muted rose-taupe mist horizon
        mistHighlight: [0.78, 0.65, 0.61],  // Warm dusk-tinted vapor ribbon
        mistShadow: [0.24, 0.24, 0.32],     // Deep cool twilight mist hollow
        bloomColor: [0.96, 0.76, 0.64],     // Diffused soft peach-amber sunset bloom
        bloomPos: [0.74, 0.68],
        bloomStrength: 0.58,
        fallbackGradient: 'linear-gradient(180deg, #363B4F 0%, #635C6E 54%, #967A7D 100%)',
      };
    case 'night':
      return {
        zenith: [0.075, 0.1, 0.14],         // Deep smoky midnight slate
        midFog: [0.135, 0.175, 0.23],       // Nocturnal coastal mist blue-gray
        groundFog: [0.22, 0.275, 0.34],     // Soft eerily lit pale ground mist
        mistHighlight: [0.36, 0.43, 0.51],  // Ghostly moon-scattered vapor crest
        mistShadow: [0.08, 0.105, 0.145],   // Dense midnight mist shadow
        bloomColor: [0.76, 0.85, 0.94],     // Ghostly diffused silver lunar halation
        bloomPos: [0.76, 0.82],
        bloomStrength: 0.48,
        fallbackGradient: 'linear-gradient(180deg, #131A24 0%, #222D3B 54%, #384657 100%)',
      };
  }
}

/**
 * Meteorological presets for Mist (light), Fog (moderate), and Dense Fog (severe).
 */
export function getFogPreset(intensity: StormIntensity): FogPreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        densityLabel: 'Mist',
        conditionLabel: 'Mist',
        summaryText: 'Light morning mist lingering along the river and parks. Gradual clearing expected later today.',
        fogDensity: 0.48,
        driftSpeed: 0.72,
        bankCount: 14,
        moteCount: 60,
        visibilityMiles: 2.5,
        visibilityBarPct: 48,
        visibilityNote: 'Light mist softens distant landmarks across the skyline.',
        humidityPct: 88,
        dewPointOffsetF: 2,
        windSpeedMph: 6,
        windGustMph: 9,
        windBearingDeg: 215,
        pressureInHg: 30.12,
        feelsLikeOffsetF: -1,
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        densityLabel: 'Fog',
        conditionLabel: 'Foggy',
        summaryText: 'Widespread fog persisting through the morning with calm winds and reduced road visibility.',
        fogDensity: 0.74,
        driftSpeed: 0.88,
        bankCount: 20,
        moteCount: 95,
        visibilityMiles: 0.5,
        visibilityBarPct: 22,
        visibilityNote: 'Thick low-lying fog is reducing visibility along roads and bridges.',
        humidityPct: 95,
        dewPointOffsetF: 1,
        windSpeedMph: 4,
        windGustMph: 6,
        windBearingDeg: 208,
        pressureInHg: 30.18,
        feelsLikeOffsetF: -2,
      };
    case 'severe':
      return {
        intensity: 'severe',
        densityLabel: 'Dense',
        conditionLabel: 'Dense Fog',
        summaryText: 'Dense fog advisory in effect. Near-zero visibility expected in low-lying areas until midday.',
        fogDensity: 0.94,
        driftSpeed: 1.05,
        bankCount: 28,
        moteCount: 130,
        visibilityMiles: 0.15,
        visibilityBarPct: 8,
        visibilityNote: 'Dense fog bank is sharply limiting visibility to under a quarter mile.',
        humidityPct: 99,
        dewPointOffsetF: 0,
        windSpeedMph: 3,
        windGustMph: 5,
        windBearingDeg: 202,
        pressureInHg: 30.24,
        feelsLikeOffsetF: -3,
      };
  }
}

/**
 * Smooth slow envelope [0..1] for the user-triggered "Roll Fog Bank" surge.
 * Gently swells over 1.2s, glides densely across the foreground, and dissipates smoothly over ~5.5s.
 */
export function computeFogRollEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 5.8) return 0;
  if (elapsedSec < 1.2) {
    const t = elapsedSec / 1.2;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < 2.4) {
    return 1.0;
  }
  const decayT = (elapsedSec - 2.4) / 3.4;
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

/**
 * Deterministically creates broad, silky horizontal foreground fog banks for layered depth.
 */
export function generateFogBanks(
  count: number,
  width: number,
  height: number,
  seed = 8429
): FogBank[] {
  const rand = mulberry32(seed);
  const banks: FogBank[] = [];
  for (let i = 0; i < count; i++) {
    const isLow = i % 3 !== 0;
    const scale = 0.8 + rand() * 1.15;
    banks.push({
      x: rand() * (width + 820) - 410,
      y: isLow ? height * (0.48 + rand() * 0.56) : height * (0.1 + rand() * 0.45),
      rx: (260 + rand() * 380) * scale,
      ry: (48 + rand() * 88) * scale,
      alpha: (isLow ? 0.06 : 0.038) + rand() * 0.065,
      speedPx: 10 + rand() * 20,
      phase: rand() * Math.PI * 2,
      layer: isLow ? 1 : 0,
    });
  }
  return banks;
}

/**
 * Deterministically creates tiny slow-drifting suspended water-vapor mist motes.
 */
export function generateFogMotes(
  count: number,
  width: number,
  height: number,
  seed = 3197
): FogMote[] {
  const rand = mulberry32(seed);
  const motes: FogMote[] = [];
  for (let i = 0; i < count; i++) {
    motes.push({
      x: rand() * width,
      y: rand() * height,
      radius: 0.7 + rand() * 1.5,
      alpha: 0.08 + rand() * 0.16,
      speedPx: 12 + rand() * 26,
      phase: rand() * Math.PI * 2,
    });
  }
  return motes;
}

/**
 * Advances a foreground fog bank gently across the screen with seamless wrap.
 */
export function stepFogBank(
  b: FogBank,
  dtSec: number,
  driftMult: number,
  simTime: number,
  width: number
): void {
  b.x += b.speedPx * driftMult * dtSec;
  b.y += Math.sin(simTime * 0.22 + b.phase) * 2.4 * dtSec;
  if (b.x - b.rx > width + 100) {
    b.x = -b.rx - 80;
  }
}

export function getFogTemperature(
  timeOfDay: TimeOfDay,
  intensity: StormIntensity
): { tempF: number; highF: number; lowF: number; feelsLikeF: number; dewPointF: number } {
  const preset = getFogPreset(intensity);
  const highF = intensity === 'light' ? 56 : intensity === 'moderate' ? 54 : 52;
  const lowF = 41;
  const tempF =
    timeOfDay === 'day'
      ? intensity === 'light'
        ? 53
        : intensity === 'moderate'
          ? 51
          : 49
      : timeOfDay === 'dusk'
        ? 47
        : 43;

  return {
    tempF,
    highF,
    lowF,
    feelsLikeF: tempF + preset.feelsLikeOffsetF,
    dewPointF: tempF - preset.dewPointOffsetF,
  };
}

export function getFogHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): FogHourlySlot[] {
  const preset = getFogPreset(intensity);
  const { tempF } = getFogTemperature(timeOfDay, intensity);
  const v = preset.visibilityMiles;

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: 'fog', tempF, visMiles: v, isNow: true },
      { time: '11 PM', icon: 'fog', tempF: tempF - 1, visMiles: v },
      { time: '12 AM', icon: 'fog', tempF: tempF - 1, visMiles: Math.max(0.15, v * 0.85) },
      { time: '1 AM', icon: 'fog', tempF: tempF - 2, visMiles: Math.max(0.15, v * 0.8) },
      { time: '2 AM', icon: 'fog', tempF: tempF - 2, visMiles: Math.max(0.15, v * 0.8) },
      { time: '3 AM', icon: 'fog', tempF: tempF - 2, visMiles: v },
      { time: '4 AM', icon: 'fog', tempF: tempF - 2, visMiles: v },
      { time: '5 AM', icon: 'fog', tempF: tempF - 1, visMiles: v },
      { time: '7:42', icon: 'sunset', tempF: tempF, visMiles: v + 0.3, isEvent: true },
      { time: '9 AM', icon: 'cloudy', tempF: tempF + 3, visMiles: 3.5 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'fog', tempF, visMiles: v, isNow: true },
      { time: '4:15', icon: 'sunset', tempF: tempF - 1, visMiles: v, isEvent: true },
      { time: '5 PM', icon: 'fog', tempF: tempF - 2, visMiles: v },
      { time: '6 PM', icon: 'fog', tempF: tempF - 2, visMiles: Math.max(0.15, v * 0.85) },
      { time: '7 PM', icon: 'fog', tempF: tempF - 3, visMiles: Math.max(0.15, v * 0.8) },
      { time: '8 PM', icon: 'fog', tempF: tempF - 3, visMiles: Math.max(0.15, v * 0.8) },
      { time: '9 PM', icon: 'fog', tempF: tempF - 4, visMiles: v },
      { time: '10 PM', icon: 'fog', tempF: tempF - 4, visMiles: v },
      { time: '11 PM', icon: 'moon-cloudy', tempF: tempF - 5, visMiles: 2.0 },
      { time: '12 AM', icon: 'fog', tempF: tempF - 5, visMiles: v },
    ];
  }

  return [
    { time: 'Now', icon: 'fog', tempF, visMiles: v, isNow: true },
    { time: '10 AM', icon: 'fog', tempF: tempF + 1, visMiles: v },
    { time: '11 AM', icon: 'fog', tempF: tempF + 2, visMiles: v + 0.25 },
    { time: '12 PM', icon: 'fog', tempF: tempF + 3, visMiles: v + 0.6 },
    { time: '1 PM', icon: 'cloudy', tempF: tempF + 3, visMiles: 3.0 },
    { time: '2 PM', icon: 'cloudy', tempF: tempF + 3, visMiles: 4.5 },
    { time: '3 PM', icon: 'partly-cloudy', tempF: tempF + 2, visMiles: 6.0 },
    { time: '4:15', icon: 'sunset', tempF: tempF, visMiles: 4.0, isEvent: true },
    { time: '5 PM', icon: 'fog', tempF: tempF - 2, visMiles: v + 0.2 },
    { time: '6 PM', icon: 'fog', tempF: tempF - 4, visMiles: v },
  ];
}

export function getFogTenDayForecast(intensity: StormIntensity): FogDailySlot[] {
  const highToday = intensity === 'light' ? 56 : intensity === 'moderate' ? 54 : 52;
  return [
    { day: 'Today', icon: 'fog', lowF: 41, highF: highToday, isToday: true },
    { day: 'Wed', icon: 'fog', lowF: 42, highF: 53 },
    { day: 'Thu', icon: 'cloudy', lowF: 43, highF: 55 },
    { day: 'Fri', icon: 'rain', lowF: 44, highF: 54 },
    { day: 'Sat', icon: 'cloudy', lowF: 42, highF: 56 },
    { day: 'Sun', icon: 'partly-cloudy', lowF: 40, highF: 57 },
    { day: 'Mon', icon: 'fog', lowF: 39, highF: 52 },
    { day: 'Tue', icon: 'fog', lowF: 40, highF: 53 },
    { day: 'Wed', icon: 'cloudy', lowF: 42, highF: 55 },
    { day: 'Thu', icon: 'partly-cloudy', lowF: 43, highF: 58 },
  ];
}

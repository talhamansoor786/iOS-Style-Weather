import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface SmokySkyPalette {
  zenith: RGBTuple;
  midSmoke: RGBTuple;
  horizonGlow: RGBTuple;
  plumeDark: RGBTuple;
  plumeLit: RGBTuple;
  sunDiscColor: RGBTuple;
  sunPos: [number, number];
  sunStrength: number;
  fallbackGradient: string;
}

export interface SmokyPreset {
  intensity: StormIntensity;
  densityLabel: string;     // 'Light' | 'Smoky' | 'Heavy'
  conditionLabel: string;   // 'Light Smoke' | 'Smoky' | 'Heavy Smoke'
  summaryText: string;
  smokeOpacity: number;
  driftSpeed: number;
  wispCount: number;
  ashCount: number;
  aqi: number;
  aqiLabel: string;
  pm25UgM3: number;
  visibilityMiles: number;
  visibilityBarPct: number;
  visibilityNote: string;
  humidityPct: number;
  dewPointOffsetF: number;
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
}

export interface SmokeWisp {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
  speedPx: number;
  phase: number;
  isDark: boolean;
}

export interface AshFleck {
  x: number;
  y: number;
  size: number;
  alpha: number;
  vx: number;
  vy: number;
  phase: number;
  spin: number;
}

export interface SmokyHourlySlot {
  time: string;
  icon: 'smoky' | 'haze' | 'sunset' | 'moon-cloudy';
  tempF: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface SmokyDailySlot {
  day: string;
  icon: 'smoky' | 'haze' | 'cloudy' | 'partly-cloudy';
  lowF: number;
  highF: number;
  isToday?: boolean;
}

/**
 * Calibrated wildfire smoke palettes (Portland): heavy charcoal-sepia smoke plumes
 * obscuring a vivid burnt-orange / copper solar disc in Day & Dusk, and dark soot-ash
 * clouds with an eerie muted amber horizon glow at Night.
 */
export function getSmokySkyPalette(timeOfDay: TimeOfDay): SmokySkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.27, 0.25, 0.24],         // Heavy warm charcoal-ash overhead
        midSmoke: [0.43, 0.36, 0.31],       // Smoky bronze-taupe mid-plume veil
        horizonGlow: [0.60, 0.44, 0.32],    // Muted amber-ochre smoky horizon
        plumeDark: [0.19, 0.17, 0.17],      // Dense soot-charcoal plume underside
        plumeLit: [0.74, 0.52, 0.36],       // Copper-lit smoke edge catching filtered sun
        sunDiscColor: [1.0, 0.56, 0.22],    // Eerie burnt-orange smoke-filtered sun
        sunPos: [0.76, 0.80],
        sunStrength: 0.88,
        fallbackGradient: 'linear-gradient(180deg, #45403D 0%, #6E5C4F 54%, #997052 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.14, 0.11, 0.14],         // Brooding soot-violet twilight overhead
        midSmoke: [0.38, 0.19, 0.16],       // Smoldering crimson-rust smoke layer
        horizonGlow: [0.64, 0.28, 0.15],    // Deep ember-copper sunset horizon
        plumeDark: [0.11, 0.08, 0.10],      // Heavy charcoal-black smoke bank
        plumeLit: [0.80, 0.38, 0.20],       // Glowing fiery rust rim on smoke waves
        sunDiscColor: [1.0, 0.36, 0.14],    // Blood-orange eclipsed dusk sun
        sunPos: [0.74, 0.56],
        sunStrength: 0.92,
        fallbackGradient: 'linear-gradient(180deg, #241C24 0%, #613029 54%, #A34726 100%)',
      };
    case 'night':
      return {
        zenith: [0.055, 0.055, 0.068],      // Dense nocturnal soot-charcoal
        midSmoke: [0.12, 0.105, 0.115],     // Heavy ash-slate smoke deck
        horizonGlow: [0.27, 0.16, 0.11],    // Faint eerie distant amber-smoke horizon
        plumeDark: [0.04, 0.04, 0.05],      // Dark ink smoke shadow
        plumeLit: [0.34, 0.23, 0.18],       // Subtle warm-ash backlit plume ridge
        sunDiscColor: [0.85, 0.50, 0.28],   // Eerie amber-veiled nocturnal moon
        sunPos: [0.76, 0.80],
        sunStrength: 0.42,
        fallbackGradient: 'linear-gradient(180deg, #0E0E11 0%, #1F1B1D 56%, #45291C 100%)',
      };
  }
}

export function getSmokyPreset(intensity: StormIntensity): SmokyPreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        densityLabel: 'Light',
        conditionLabel: 'Light Smoke',
        summaryText: 'Elevated wildfire smoke drifting across the valley from eastern ridges. Air quality reduced.',
        smokeOpacity: 0.52,
        driftSpeed: 0.72,
        wispCount: 12,
        ashCount: 16,
        aqi: 138,
        aqiLabel: 'Unhealthy for Sensitive Groups',
        pm25UgM3: 51,
        visibilityMiles: 3.2,
        visibilityBarPct: 45,
        visibilityNote: 'Aloft smoke layer casts a bronze tint and softens distant skylines.',
        humidityPct: 30,
        dewPointOffsetF: 29,
        windSpeedMph: 8,
        windGustMph: 13,
        windBearingDeg: 88,
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        densityLabel: 'Smoky',
        conditionLabel: 'Smoky',
        summaryText: 'Air quality alert in effect. Dense regional smoke plumes lingering across the metro area.',
        smokeOpacity: 0.76,
        driftSpeed: 0.90,
        wispCount: 18,
        ashCount: 28,
        aqi: 196,
        aqiLabel: 'Unhealthy',
        pm25UgM3: 142,
        visibilityMiles: 1.5,
        visibilityBarPct: 24,
        visibilityNote: 'Thick smoke plumes reduce visibility and filter sunlight to deep copper.',
        humidityPct: 24,
        dewPointOffsetF: 33,
        windSpeedMph: 10,
        windGustMph: 16,
        windBearingDeg: 95,
      };
    case 'severe':
      return {
        intensity: 'severe',
        densityLabel: 'Heavy',
        conditionLabel: 'Heavy Smoke',
        summaryText: 'Heavy smoke advisory. Very unhealthy air quality and drifting ash expected until onshore flow returns.',
        smokeOpacity: 0.94,
        driftSpeed: 1.12,
        wispCount: 24,
        ashCount: 44,
        aqi: 278,
        aqiLabel: 'Very Unhealthy',
        pm25UgM3: 228,
        visibilityMiles: 0.6,
        visibilityBarPct: 10,
        visibilityNote: 'Heavy surface smoke sharply restricts visibility across roads and bridges.',
        humidityPct: 19,
        dewPointOffsetF: 38,
        windSpeedMph: 12,
        windGustMph: 20,
        windBearingDeg: 102,
      };
  }
}

export function computeSmokePlumeEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 5.6) return 0;
  if (elapsedSec < 1.1) {
    const t = elapsedSec / 1.1;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < 2.3) {
    return 1.0;
  }
  const decayT = (elapsedSec - 2.3) / 3.3;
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

export function generateSmokeWisps(
  count: number,
  width: number,
  height: number,
  seed = 7719
): SmokeWisp[] {
  const rand = mulberry32(seed);
  const wisps: SmokeWisp[] = [];
  for (let i = 0; i < count; i++) {
    const scale = 0.8 + rand() * 1.15;
    wisps.push({
      x: rand() * (width + 720) - 360,
      y: height * (0.08 + rand() * 0.86),
      rx: (220 + rand() * 320) * scale,
      ry: (65 + rand() * 110) * scale,
      alpha: 0.05 + rand() * 0.075,
      speedPx: 14 + rand() * 22,
      phase: rand() * Math.PI * 2,
      isDark: i % 3 !== 0,
    });
  }
  return wisps;
}

export function generateAshFlecks(
  count: number,
  width: number,
  height: number,
  seed = 9103
): AshFleck[] {
  const rand = mulberry32(seed);
  const flecks: AshFleck[] = [];
  for (let i = 0; i < count; i++) {
    flecks.push({
      x: rand() * width,
      y: rand() * height,
      size: 1.1 + rand() * 1.9,
      alpha: 0.16 + rand() * 0.24,
      vx: 16 + rand() * 28,
      vy: 10 + rand() * 18,
      phase: rand() * Math.PI * 2,
      spin: 0.8 + rand() * 1.8,
    });
  }
  return flecks;
}

export function stepSmokeWisp(
  w: SmokeWisp,
  dtSec: number,
  speedMult: number,
  simTime: number,
  width: number
): void {
  w.x += w.speedPx * speedMult * dtSec;
  w.y += Math.sin(simTime * 0.32 + w.phase) * 3.8 * dtSec;
  if (w.x - w.rx > width + 90) {
    w.x = -w.rx - 80;
  }
}

export function stepAshFleck(
  f: AshFleck,
  dtSec: number,
  speedMult: number,
  simTime: number,
  width: number,
  height: number
): void {
  f.x += (f.vx * speedMult + Math.sin(simTime * 1.4 + f.phase) * 9) * dtSec;
  f.y += (f.vy + Math.cos(simTime * 1.1 + f.phase) * 4) * dtSec;
  if (f.x > width + 18) f.x = -14;
  if (f.y > height + 18) {
    f.y = -14;
    f.x = ((f.x + width * 0.37) % width);
  }
}

export function getSmokyTemperature(
  timeOfDay: TimeOfDay,
  intensity: StormIntensity
): { tempF: number; highF: number; lowF: number; feelsLikeF: number; dewPointF: number } {
  const preset = getSmokyPreset(intensity);
  const highF = intensity === 'light' ? 79 : intensity === 'moderate' ? 76 : 72;
  const lowF = 56;
  const tempF =
    timeOfDay === 'day'
      ? intensity === 'light'
        ? 76
        : intensity === 'moderate'
          ? 73
          : 69
      : timeOfDay === 'dusk'
        ? 66
        : 58;

  return {
    tempF,
    highF,
    lowF,
    feelsLikeF: tempF,
    dewPointF: tempF - preset.dewPointOffsetF,
  };
}

export function getSmokyHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): SmokyHourlySlot[] {
  const { tempF } = getSmokyTemperature(timeOfDay, intensity);

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: 'smoky', tempF, isNow: true },
      { time: '11 PM', icon: 'smoky', tempF: tempF - 1 },
      { time: '12 AM', icon: 'smoky', tempF: tempF - 1 },
      { time: '1 AM', icon: 'smoky', tempF: tempF - 2 },
      { time: '2 AM', icon: 'smoky', tempF: tempF - 2 },
      { time: '3 AM', icon: 'moon-cloudy', tempF: tempF - 2 },
      { time: '4 AM', icon: 'smoky', tempF: tempF - 2 },
      { time: '6:54', icon: 'sunset', tempF: tempF - 1, isEvent: true },
      { time: '8 AM', icon: 'smoky', tempF: tempF + 3 },
      { time: '10 AM', icon: 'haze', tempF: tempF + 8 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'smoky', tempF, isNow: true },
      { time: '7:18', icon: 'sunset', tempF: tempF - 1, isEvent: true },
      { time: '8 PM', icon: 'smoky', tempF: tempF - 3 },
      { time: '9 PM', icon: 'smoky', tempF: tempF - 5 },
      { time: '10 PM', icon: 'smoky', tempF: tempF - 6 },
      { time: '11 PM', icon: 'smoky', tempF: tempF - 7 },
      { time: '12 AM', icon: 'smoky', tempF: tempF - 8 },
      { time: '1 AM', icon: 'moon-cloudy', tempF: tempF - 8 },
      { time: '2 AM', icon: 'smoky', tempF: tempF - 9 },
      { time: '3 AM', icon: 'smoky', tempF: tempF - 9 },
    ];
  }

  return [
    { time: 'Now', icon: 'smoky', tempF, isNow: true },
    { time: '2 PM', icon: 'smoky', tempF: tempF + 2 },
    { time: '3 PM', icon: 'smoky', tempF: tempF + 3 },
    { time: '4 PM', icon: 'smoky', tempF: tempF + 2 },
    { time: '5 PM', icon: 'smoky', tempF: tempF },
    { time: '6 PM', icon: 'smoky', tempF: tempF - 3 },
    { time: '7:18', icon: 'sunset', tempF: tempF - 5, isEvent: true },
    { time: '8 PM', icon: 'smoky', tempF: tempF - 8 },
    { time: '9 PM', icon: 'smoky', tempF: tempF - 10 },
    { time: '10 PM', icon: 'moon-cloudy', tempF: tempF - 12 },
  ];
}

export function getSmokyTenDayForecast(intensity: StormIntensity): SmokyDailySlot[] {
  const highToday = intensity === 'light' ? 79 : intensity === 'moderate' ? 76 : 72;
  return [
    { day: 'Today', icon: 'smoky', lowF: 56, highF: highToday, isToday: true },
    { day: 'Thu', icon: 'smoky', lowF: 55, highF: 75 },
    { day: 'Fri', icon: 'haze', lowF: 54, highF: 74 },
    { day: 'Sat', icon: 'cloudy', lowF: 53, highF: 70 },
    { day: 'Sun', icon: 'partly-cloudy', lowF: 52, highF: 71 },
    { day: 'Mon', icon: 'partly-cloudy', lowF: 51, highF: 73 },
    { day: 'Tue', icon: 'cloudy', lowF: 52, highF: 69 },
    { day: 'Wed', icon: 'partly-cloudy', lowF: 51, highF: 72 },
    { day: 'Thu', icon: 'partly-cloudy', lowF: 53, highF: 74 },
    { day: 'Fri', icon: 'cloudy', lowF: 52, highF: 70 },
  ];
}

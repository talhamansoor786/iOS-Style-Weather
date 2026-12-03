import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface HazeSkyPalette {
  zenith: RGBTuple;
  midHaze: RGBTuple;
  horizonInversion: RGBTuple;
  veilTint: RGBTuple;
  aureoleColor: RGBTuple;
  sunPos: [number, number]; // Normalized [0,1] X, [0,1] Y (0 = bottom, 1 = top in WebGL UV)
  aureoleStrength: number;
  fallbackGradient: string;
}

export interface HazePreset {
  intensity: StormIntensity;
  densityLabel: string;      // 'Light' | 'Haze' | 'Thick'
  conditionLabel: string;    // 'Light Haze' | 'Haze' | 'Thick Haze'
  summaryText: string;
  hazeOpacity: number;       // [0..1]
  inversionHeight: number;   // [0..1]
  shimmerSpeed: number;
  veilCount: number;
  visibilityMiles: number;
  visibilityBarPct: number;
  visibilityNote: string;
  aqi: number;
  aqiLabel: string;
  pm25UgM3: number;
  uvIndexDay: number;
  humidityPct: number;
  dewPointOffsetF: number;
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
}

export interface HazeVeil {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
  speedPx: number;
  phase: number;
}

export interface HazeHourlySlot {
  time: string;
  icon: 'haze' | 'sun' | 'sunset' | 'moon' | 'partly-cloudy';
  tempF: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface HazeDailySlot {
  day: string;
  icon: 'haze' | 'sun' | 'partly-cloudy';
  lowF: number;
  highF: number;
  isToday?: boolean;
}

/**
 * Calibrated Apple iOS Weather Haze palettes (Los Angeles dry thermal inversion):
 * Warm champagne-gold sunlit atmospheric haze with a pale dusty azure zenith in Day,
 * molten apricot-rose inversion at Dusk, and faint amber-hazy indigo at Night.
 */
export function getHazeSkyPalette(timeOfDay: TimeOfDay): HazeSkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.43, 0.55, 0.67],            // Pale washed-out hazy cerulean zenith
        midHaze: [0.71, 0.72, 0.70],           // Luminous sunlit champagne-pearl veil
        horizonInversion: [0.87, 0.80, 0.67],  // Warm dry golden-ivory inversion horizon
        veilTint: [0.95, 0.90, 0.79],          // Soft sunlit Mie-scattered haze ribbon
        aureoleColor: [1.0, 0.95, 0.82],       // Broad warm golden-white solar aureole
        sunPos: [0.76, 0.80],
        aureoleStrength: 0.78,
        fallbackGradient: 'linear-gradient(180deg, #6E8CAB 0%, #B5B8B3 54%, #DECBA9 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.22, 0.24, 0.36],            // Dusty twilight slate-indigo zenith
        midHaze: [0.58, 0.43, 0.42],           // Hazy dusty rose-terracotta mid-sky
        horizonInversion: [0.85, 0.57, 0.38],  // Glowing molten peach-amber inversion band
        veilTint: [0.94, 0.70, 0.52],          // Warm sunset-lit haze stratum
        aureoleColor: [1.0, 0.76, 0.50],       // Wide glowing apricot solar halo
        sunPos: [0.74, 0.58],
        aureoleStrength: 0.82,
        fallbackGradient: 'linear-gradient(180deg, #383D5C 0%, #946E6B 54%, #D99161 100%)',
      };
    case 'night':
      return {
        zenith: [0.08, 0.105, 0.165],          // Deep hazy nocturnal slate-navy
        midHaze: [0.16, 0.185, 0.25],          // Veiled indigo-charcoal haze
        horizonInversion: [0.33, 0.27, 0.24],  // Soft warm urban amber-haze horizon glow
        veilTint: [0.46, 0.42, 0.40],          // Diffused warm-silver night haze band
        aureoleColor: [0.88, 0.86, 0.80],      // Soft muted lunar aureole through haze
        sunPos: [0.76, 0.80],
        aureoleStrength: 0.46,
        fallbackGradient: 'linear-gradient(180deg, #141B2A 0%, #292F40 54%, #54453D 100%)',
      };
  }
}

export function getHazePreset(intensity: StormIntensity): HazePreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        densityLabel: 'Light',
        conditionLabel: 'Light Haze',
        summaryText: 'Warm dry haze softening distant hills. Bright filtered sunshine expected all afternoon.',
        hazeOpacity: 0.46,
        inversionHeight: 0.38,
        shimmerSpeed: 0.75,
        veilCount: 10,
        visibilityMiles: 5.0,
        visibilityBarPct: 64,
        visibilityNote: 'Light atmospheric haze gently softens far coastal ridges.',
        aqi: 78,
        aqiLabel: 'Moderate',
        pm25UgM3: 24,
        uvIndexDay: 6,
        humidityPct: 38,
        dewPointOffsetF: 26,
        windSpeedMph: 7,
        windGustMph: 11,
        windBearingDeg: 255,
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        densityLabel: 'Haze',
        conditionLabel: 'Haze',
        summaryText: 'Dry thermal inversion trapping warm golden haze across the basin through evening.',
        hazeOpacity: 0.72,
        inversionHeight: 0.50,
        shimmerSpeed: 0.92,
        veilCount: 15,
        visibilityMiles: 2.8,
        visibilityBarPct: 40,
        visibilityNote: 'Milky horizon haze is reducing clarity across valleys and freeways.',
        aqi: 118,
        aqiLabel: 'Unhealthy for Sensitive Groups',
        pm25UgM3: 42,
        uvIndexDay: 5,
        humidityPct: 32,
        dewPointOffsetF: 30,
        windSpeedMph: 5,
        windGustMph: 9,
        windBearingDeg: 248,
      };
    case 'severe':
      return {
        intensity: 'severe',
        densityLabel: 'Thick',
        conditionLabel: 'Thick Haze',
        summaryText: 'Dense photochemical haze layer and stagnant air expected to linger until ocean breeze arrives.',
        hazeOpacity: 0.92,
        inversionHeight: 0.64,
        shimmerSpeed: 1.08,
        veilCount: 20,
        visibilityMiles: 1.4,
        visibilityBarPct: 22,
        visibilityNote: 'Thick golden haze significantly dims distant skylines.',
        aqi: 156,
        aqiLabel: 'Unhealthy',
        pm25UgM3: 64,
        uvIndexDay: 4,
        humidityPct: 28,
        dewPointOffsetF: 34,
        windSpeedMph: 4,
        windGustMph: 7,
        windBearingDeg: 240,
      };
  }
}

/**
 * Smooth thermal shimmer & Mie solar aureole pulse envelope [0..1] over ~5.0s.
 */
export function computeHazePulseEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 5.0) return 0;
  if (elapsedSec < 1.0) {
    const t = elapsedSec / 1.0;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < 2.0) {
    return 1.0;
  }
  const decayT = (elapsedSec - 2.0) / 3.0;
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

export function generateHazeVeils(
  count: number,
  width: number,
  height: number,
  seed = 6421
): HazeVeil[] {
  const rand = mulberry32(seed);
  const veils: HazeVeil[] = [];
  for (let i = 0; i < count; i++) {
    const scale = 0.85 + rand() * 1.1;
    veils.push({
      x: rand() * (width + 760) - 380,
      y: height * (0.28 + rand() * 0.68),
      rx: (280 + rand() * 360) * scale,
      ry: (34 + rand() * 58) * scale,
      alpha: 0.032 + rand() * 0.048,
      speedPx: 8 + rand() * 14,
      phase: rand() * Math.PI * 2,
    });
  }
  return veils;
}

export function stepHazeVeil(
  v: HazeVeil,
  dtSec: number,
  speedMult: number,
  simTime: number,
  width: number
): void {
  v.x += v.speedPx * speedMult * dtSec;
  v.y += Math.sin(simTime * 0.25 + v.phase) * 1.8 * dtSec;
  if (v.x - v.rx > width + 80) {
    v.x = -v.rx - 70;
  }
}

export function getHazeTemperature(
  timeOfDay: TimeOfDay,
  intensity: StormIntensity
): { tempF: number; highF: number; lowF: number; feelsLikeF: number; dewPointF: number; uvIndex: number } {
  const preset = getHazePreset(intensity);
  const highF = intensity === 'light' ? 82 : intensity === 'moderate' ? 85 : 88;
  const lowF = 63;
  const tempF =
    timeOfDay === 'day'
      ? intensity === 'light'
        ? 79
        : intensity === 'moderate'
          ? 83
          : 86
      : timeOfDay === 'dusk'
        ? 74
        : 66;

  return {
    tempF,
    highF,
    lowF,
    feelsLikeF: tempF + (timeOfDay === 'day' ? 1 : 0),
    dewPointF: tempF - preset.dewPointOffsetF,
    uvIndex: timeOfDay === 'day' ? preset.uvIndexDay : timeOfDay === 'dusk' ? 1 : 0,
  };
}

export function getHazeHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): HazeHourlySlot[] {
  const { tempF } = getHazeTemperature(timeOfDay, intensity);

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: 'haze', tempF, isNow: true },
      { time: '11 PM', icon: 'haze', tempF: tempF - 1 },
      { time: '12 AM', icon: 'moon', tempF: tempF - 2 },
      { time: '1 AM', icon: 'moon', tempF: tempF - 2 },
      { time: '2 AM', icon: 'moon', tempF: tempF - 3 },
      { time: '3 AM', icon: 'haze', tempF: tempF - 3 },
      { time: '4 AM', icon: 'haze', tempF: tempF - 3 },
      { time: '6:38', icon: 'sunset', tempF: tempF - 2, isEvent: true },
      { time: '8 AM', icon: 'haze', tempF: tempF + 4 },
      { time: '10 AM', icon: 'haze', tempF: tempF + 10 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'haze', tempF, isNow: true },
      { time: '6:52', icon: 'sunset', tempF: tempF - 1, isEvent: true },
      { time: '8 PM', icon: 'haze', tempF: tempF - 3 },
      { time: '9 PM', icon: 'haze', tempF: tempF - 5 },
      { time: '10 PM', icon: 'haze', tempF: tempF - 6 },
      { time: '11 PM', icon: 'moon', tempF: tempF - 7 },
      { time: '12 AM', icon: 'moon', tempF: tempF - 8 },
      { time: '1 AM', icon: 'moon', tempF: tempF - 9 },
      { time: '2 AM', icon: 'moon', tempF: tempF - 10 },
      { time: '3 AM', icon: 'haze', tempF: tempF - 10 },
    ];
  }

  return [
    { time: 'Now', icon: 'haze', tempF, isNow: true },
    { time: '2 PM', icon: 'haze', tempF: tempF + 2 },
    { time: '3 PM', icon: 'haze', tempF: tempF + 2 },
    { time: '4 PM', icon: 'haze', tempF: tempF + 1 },
    { time: '5 PM', icon: 'haze', tempF: tempF - 1 },
    { time: '6 PM', icon: 'haze', tempF: tempF - 4 },
    { time: '6:52', icon: 'sunset', tempF: tempF - 6, isEvent: true },
    { time: '8 PM', icon: 'haze', tempF: tempF - 9 },
    { time: '9 PM', icon: 'moon', tempF: tempF - 11 },
    { time: '10 PM', icon: 'moon', tempF: tempF - 13 },
  ];
}

export function getHazeTenDayForecast(intensity: StormIntensity): HazeDailySlot[] {
  const highToday = intensity === 'light' ? 82 : intensity === 'moderate' ? 85 : 88;
  return [
    { day: 'Today', icon: 'haze', lowF: 63, highF: highToday, isToday: true },
    { day: 'Thu', icon: 'haze', lowF: 62, highF: 84 },
    { day: 'Fri', icon: 'haze', lowF: 61, highF: 81 },
    { day: 'Sat', icon: 'partly-cloudy', lowF: 60, highF: 78 },
    { day: 'Sun', icon: 'sun', lowF: 59, highF: 77 },
    { day: 'Mon', icon: 'sun', lowF: 60, highF: 79 },
    { day: 'Tue', icon: 'haze', lowF: 62, highF: 83 },
    { day: 'Wed', icon: 'haze', lowF: 63, highF: 85 },
    { day: 'Thu', icon: 'sun', lowF: 61, highF: 80 },
    { day: 'Fri', icon: 'sun', lowF: 60, highF: 78 },
  ];
}

import type { RGBTuple, TimeOfDay } from './stormEngine';
import type { ExtendedWeatherMode } from './extendedWeatherEngine';

export type WeatherMode =
  | 'clear'
  | 'thunderstorm'
  | 'dust'
  | 'cloudy'
  | 'fog'
  | 'haze'
  | 'smoky'
  | 'breezy'
  | 'windy'
  | 'drizzle'
  | 'heavy-rain'
  | ExtendedWeatherMode;

export interface ClearSkyUniformsState {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  sunGlowColor: RGBTuple;
  cirrusColor: RGBTuple;
  sunPos: [number, number]; // Normalized [0,1] X, [0,1] Y (0 = bottom, 1 = top in WebGL UV)
  moonPos: [number, number]; // Normalized [0,1] X, [0,1] Y (0 = bottom, 1 = top in WebGL UV)
  sunStrength: number; // [0, 1]
  sunbeamStrength: number; // [0, 1]
  starVisibility: number; // [0, 1]
  moonStrength: number; // [0, 1]
  cirrusOpacity: number; // [0, 1]
  fallbackGradient: string;
}

export interface LensFlareNode {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  kind: 'ring' | 'soft-disc' | 'hex';
  tint: string;
}

export interface StarSpec {
  nx: number; // [0, 1]
  ny: number; // [0, 0.85] (0 = top of screen in 2D canvas)
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  color: string;
}

export interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
}

export interface ClearHourlySlot {
  time: string;
  icon: 'sun' | 'sunset' | 'moon' | 'partly-cloudy' | 'moon-cloudy';
  tempF: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface ClearDailySlot {
  day: string;
  icon: 'sun' | 'partly-cloudy';
  lowF: number;
  highF: number;
  isToday?: boolean;
}

export interface ClearWeatherMetrics {
  city: string;
  tempF: number;
  highF: number;
  lowF: number;
  conditionLabel: string;
  summaryText: string;
  uvIndex: number;
  uvLabel: string;
  uvAdvice: string;
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
  visibilityMiles: number;
  visibilityNote: string;
  humidityPct: number;
  dewPointF: number;
  sunriseLabel: string;
  sunsetLabel: string;
  solarProgress01: number; // Position along daylight arc [0..1]
}

interface SkyKeyframe {
  hour: number;
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  sunGlowColor: RGBTuple;
  cirrusColor: RGBTuple;
  sunStrength: number;
  sunbeamStrength: number;
  starVisibility: number;
  moonStrength: number;
  cirrusOpacity: number;
}

/**
 * Calibrated 24-hour Apple iOS Weather clear-sky keyframes.
 * Smoothly interpolates across Night -> Dawn -> Morning -> Midday -> Golden Hour (Dusk) -> Twilight -> Night.
 */
const CLEAR_KEYFRAMES: SkyKeyframe[] = [
  // 0:00 Midnight (classic iOS Weather clear night: deep obsidian-navy zenith to subtle midnight horizon)
  {
    hour: 0,
    zenith: [0.022, 0.039, 0.095],
    midSky: [0.048, 0.088, 0.175],
    horizon: [0.105, 0.165, 0.285],
    sunGlowColor: [0.75, 0.85, 1.0],
    cirrusColor: [0.14, 0.21, 0.34],
    sunStrength: 0.0,
    sunbeamStrength: 0.0,
    starVisibility: 1.0,
    moonStrength: 0.92,
    cirrusOpacity: 0.14,
  },
  // 5:15 Pre-dawn twilight
  {
    hour: 5.25,
    zenith: [0.055, 0.095, 0.215],
    midSky: [0.155, 0.215, 0.375],
    horizon: [0.46, 0.37, 0.45],
    sunGlowColor: [1.0, 0.72, 0.56],
    cirrusColor: [0.58, 0.46, 0.52],
    sunStrength: 0.28,
    sunbeamStrength: 0.15,
    starVisibility: 0.45,
    moonStrength: 0.32,
    cirrusOpacity: 0.22,
  },
  // 6:30 Sunrise / Dawn (warm rose-apricot horizon beneath crisp azure sky)
  {
    hour: 6.5,
    zenith: [0.14, 0.29, 0.55],
    midSky: [0.34, 0.48, 0.71],
    horizon: [0.88, 0.63, 0.49],
    sunGlowColor: [1.0, 0.84, 0.62],
    cirrusColor: [0.96, 0.82, 0.75],
    sunStrength: 0.78,
    sunbeamStrength: 0.52,
    starVisibility: 0.04,
    moonStrength: 0.0,
    cirrusOpacity: 0.28,
  },
  // 9:30 Bright Morning
  {
    hour: 9.5,
    zenith: [0.12, 0.38, 0.76],
    midSky: [0.23, 0.53, 0.86],
    horizon: [0.54, 0.77, 0.96],
    sunGlowColor: [1.0, 0.96, 0.84],
    cirrusColor: [0.88, 0.94, 1.0],
    sunStrength: 0.96,
    sunbeamStrength: 0.76,
    starVisibility: 0.0,
    moonStrength: 0.0,
    cirrusOpacity: 0.24,
  },
  // 13:30 Clear Midday (signature Apple iOS Weather vibrant cerulean-to-azure sunny sky)
  {
    hour: 13.5,
    zenith: [0.105, 0.375, 0.77],
    midSky: [0.21, 0.515, 0.865],
    horizon: [0.5, 0.745, 0.955],
    sunGlowColor: [1.0, 0.97, 0.88],
    cirrusColor: [0.9, 0.95, 1.0],
    sunStrength: 1.0,
    sunbeamStrength: 0.88,
    starVisibility: 0.0,
    moonStrength: 0.0,
    cirrusOpacity: 0.22,
  },
  // 17:15 Late Afternoon (slightly warmer golden-cyan lower sky)
  {
    hour: 17.25,
    zenith: [0.135, 0.365, 0.71],
    midSky: [0.28, 0.51, 0.8],
    horizon: [0.68, 0.75, 0.86],
    sunGlowColor: [1.0, 0.91, 0.74],
    cirrusColor: [0.96, 0.91, 0.86],
    sunStrength: 0.94,
    sunbeamStrength: 0.82,
    starVisibility: 0.0,
    moonStrength: 0.0,
    cirrusOpacity: 0.24,
  },
  // 19:15 Golden Hour / Dusk (iconic iOS Weather sunset: indigo zenith -> mauve -> warm amber horizon)
  {
    hour: 19.25,
    zenith: [0.115, 0.195, 0.405],
    midSky: [0.32, 0.325, 0.52],
    horizon: [0.89, 0.56, 0.39],
    sunGlowColor: [1.0, 0.76, 0.46],
    cirrusColor: [0.98, 0.74, 0.58],
    sunStrength: 0.88,
    sunbeamStrength: 0.64,
    starVisibility: 0.2,
    moonStrength: 0.08,
    cirrusOpacity: 0.32,
  },
  // 20:45 Deep Blue Hour / Civil Twilight
  {
    hour: 20.75,
    zenith: [0.042, 0.072, 0.172],
    midSky: [0.105, 0.155, 0.305],
    horizon: [0.34, 0.275, 0.38],
    sunGlowColor: [0.95, 0.58, 0.42],
    cirrusColor: [0.36, 0.32, 0.46],
    sunStrength: 0.18,
    sunbeamStrength: 0.06,
    starVisibility: 0.74,
    moonStrength: 0.58,
    cirrusOpacity: 0.18,
  },
  // 22:00 True Clear Night (sun fully set below horizon)
  {
    hour: 22.0,
    zenith: [0.022, 0.039, 0.095],
    midSky: [0.048, 0.088, 0.175],
    horizon: [0.105, 0.165, 0.285],
    sunGlowColor: [0.75, 0.85, 1.0],
    cirrusColor: [0.14, 0.21, 0.34],
    sunStrength: 0.0,
    sunbeamStrength: 0.0,
    starVisibility: 1.0,
    moonStrength: 0.92,
    cirrusOpacity: 0.14,
  },
  // 24:00 Wrap back to Midnight
  {
    hour: 24,
    zenith: [0.022, 0.039, 0.095],
    midSky: [0.048, 0.088, 0.175],
    horizon: [0.105, 0.165, 0.285],
    sunGlowColor: [0.75, 0.85, 1.0],
    cirrusColor: [0.14, 0.21, 0.34],
    sunStrength: 0.0,
    sunbeamStrength: 0.0,
    starVisibility: 1.0,
    moonStrength: 0.92,
    cirrusOpacity: 0.14,
  },
];

export function timeOfDayToSolarHour(timeOfDay: TimeOfDay): number {
  switch (timeOfDay) {
    case 'day':
      return 13.5;
    case 'dusk':
      return 19.25;
    case 'night':
      return 23.2;
  }
}

export function solarHourToTimeOfDay(solarHour: number): TimeOfDay {
  const h = ((solarHour % 24) + 24) % 24;
  if (h >= 7.2 && h < 17.8) return 'day';
  if ((h >= 5.2 && h < 7.2) || (h >= 17.8 && h < 20.6)) return 'dusk';
  return 'night';
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RGBTuple, b: RGBTuple, t: number): RGBTuple {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function rgbToHex(rgb: RGBTuple): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const hex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${hex(rgb[0])}${hex(rgb[1])}${hex(rgb[2])}`;
}

/**
 * Computes physically smooth sun & moon screen UV positions (WebGL UV: y=0 bottom, y=1 top)
 * and atmospheric lighting uniforms for any hour in [0, 24).
 */
export function getClearSkyState(solarHour: number): ClearSkyUniformsState {
  const h = ((solarHour % 24) + 24) % 24;

  let k0 = CLEAR_KEYFRAMES[0];
  let k1 = CLEAR_KEYFRAMES[CLEAR_KEYFRAMES.length - 1];
  for (let i = 0; i < CLEAR_KEYFRAMES.length - 1; i++) {
    if (h >= CLEAR_KEYFRAMES[i].hour && h <= CLEAR_KEYFRAMES[i + 1].hour) {
      k0 = CLEAR_KEYFRAMES[i];
      k1 = CLEAR_KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, k1.hour - k0.hour);
  const rawT = Math.max(0, Math.min(1, (h - k0.hour) / span));
  // Smoothstep easing prevents harsh slope kinks when cycling continuously
  const t = rawT * rawT * (3 - 2 * rawT);

  const zenith = lerpRgb(k0.zenith, k1.zenith, t);
  const midSky = lerpRgb(k0.midSky, k1.midSky, t);
  const horizon = lerpRgb(k0.horizon, k1.horizon, t);
  const sunGlowColor = lerpRgb(k0.sunGlowColor, k1.sunGlowColor, t);
  const cirrusColor = lerpRgb(k0.cirrusColor, k1.cirrusColor, t);

  // Sun travels along an authentic iOS Weather arc:
  // Rises near left horizon (6:00 -> x=0.16, y=0.15), sits majestically in the upper-right sky at midday (13:30 -> x=0.83, y=0.89)
  // keeping center hero text ("Cupertino 74°") legible over rich cerulean blue on desktop and mobile, and sets low-right at dusk (19:15 -> x=0.88, y=0.23).
  const dayFraction = Math.max(0, Math.min(1, (h - 6.0) / 13.75));
  const sunX = 0.16 + (1 - Math.pow(1 - dayFraction, 3.3)) * 0.72;
  const sunY = Math.sin(dayFraction * Math.PI) * 0.76 + 0.14;

  // Moon hangs cleanly in the upper-right sky during night hours
  const nightPhase = h >= 18 ? (h - 18) / 12 : (h + 6) / 12;
  const moonX = 0.78 + Math.cos(nightPhase * Math.PI) * 0.08;
  const moonY = 0.74 + Math.sin(nightPhase * Math.PI) * 0.12;

  return {
    zenith,
    midSky,
    horizon,
    sunGlowColor,
    cirrusColor,
    sunPos: [Math.max(0.1, Math.min(0.91, sunX)), Math.max(0.1, Math.min(0.91, sunY))],
    moonPos: [Math.max(0.15, Math.min(0.88, moonX)), Math.max(0.6, Math.min(0.88, moonY))],
    sunStrength: lerp(k0.sunStrength, k1.sunStrength, t),
    sunbeamStrength: lerp(k0.sunbeamStrength, k1.sunbeamStrength, t),
    starVisibility: lerp(k0.starVisibility, k1.starVisibility, t),
    moonStrength: lerp(k0.moonStrength, k1.moonStrength, t),
    cirrusOpacity: lerp(k0.cirrusOpacity, k1.cirrusOpacity, t),
    fallbackGradient: `linear-gradient(180deg, ${rgbToHex(zenith)} 0%, ${rgbToHex(midSky)} 52%, ${rgbToHex(horizon)} 100%)`,
  };
}

/**
 * Computes iconic Apple iOS Weather optical lens-flare bokeh rings along the axis
 * from the sun's viewport pixel position through the screen center.
 */
export function computeOpticalLensFlares(
  sunPxX: number,
  sunPxY: number,
  viewportW: number,
  viewportH: number,
  intensity: number
): LensFlareNode[] {
  if (intensity <= 0.02 || viewportW <= 0 || viewportH <= 0) {
    return [];
  }

  const cx = viewportW * 0.5;
  const cy = viewportH * 0.5;
  const dx = cx - sunPxX;
  const dy = cy - sunPxY;
  const minDim = Math.min(viewportW, viewportH);

  // Authentic Apple Weather subtle translucent rings & warm bokeh spots opposite the sun
  const specs: Array<{
    t: number;
    rFactor: number;
    alpha: number;
    kind: LensFlareNode['kind'];
    tint: string;
  }> = [
    { t: 0.34, rFactor: 0.048, alpha: 0.12, kind: 'soft-disc', tint: '255, 246, 214' },
    { t: 0.62, rFactor: 0.024, alpha: 0.16, kind: 'hex', tint: '216, 242, 255' },
    { t: 0.92, rFactor: 0.072, alpha: 0.09, kind: 'ring', tint: '255, 240, 210' },
    { t: 1.24, rFactor: 0.036, alpha: 0.11, kind: 'hex', tint: '255, 224, 186' },
    { t: 1.56, rFactor: 0.096, alpha: 0.065, kind: 'ring', tint: '198, 232, 255' },
    { t: 1.82, rFactor: 0.028, alpha: 0.09, kind: 'soft-disc', tint: '255, 245, 220' },
  ];

  return specs.map((s) => ({
    x: sunPxX + dx * s.t,
    y: sunPxY + dy * s.t,
    radius: Math.max(8, minDim * s.rFactor),
    alpha: Math.min(0.28, s.alpha * intensity),
    kind: s.kind,
    tint: s.tint,
  }));
}

/**
 * Generates a deterministic multi-magnitude clear-night starfield with realistic stellar color temperatures.
 */
export function generateStarfield(count: number, seed = 2026): StarSpec[] {
  let state = seed >>> 0;
  const rand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const starColors = [
    '255, 255, 255', // Pure white
    '214, 232, 255', // Blue-white (A/B class)
    '255, 244, 224', // Warm cream (G/K class)
    '232, 241, 255', // Crisp silver-blue
  ];

  const stars: StarSpec[] = [];
  for (let i = 0; i < count; i++) {
    const magnitude = rand();
    // Weighted toward upper 78% of sky where night horizon haze is thinnest
    const ny = Math.pow(rand(), 1.28) * 0.84;
    const isBrightStar = magnitude > 0.91;
    stars.push({
      nx: rand(),
      ny,
      radius: isBrightStar ? 1.35 + rand() * 0.7 : 0.45 + rand() * 0.85,
      baseAlpha: isBrightStar ? 0.72 + rand() * 0.28 : 0.22 + rand() * 0.52,
      twinkleSpeed: 0.9 + rand() * 2.4,
      twinklePhase: rand() * Math.PI * 2,
      color: starColors[Math.floor(rand() * starColors.length)],
    });
  }
  return stars;
}

export function getClearWeatherMetrics(timeOfDay: TimeOfDay, solarHour?: number): ClearWeatherMetrics {
  const effectiveHour = solarHour ?? timeOfDayToSolarHour(timeOfDay);
  const h = ((effectiveHour % 24) + 24) % 24;
  // Normalize daylight progress between 6:30 AM (0) and 7:45 PM (1)
  const solarProgress01 = Math.max(0, Math.min(1, (h - 6.5) / 13.25));

  if (timeOfDay === 'day') {
    return {
      city: 'Cupertino',
      tempF: 74,
      highF: 77,
      lowF: 58,
      conditionLabel: 'Sunny',
      summaryText: 'Sunny conditions will continue for the rest of the day. Light coastal breezes up to 9 mph.',
      uvIndex: 7,
      uvLabel: 'High',
      uvAdvice: 'Use sun protection until 4 PM.',
      windSpeedMph: 6,
      windGustMph: 9,
      windBearingDeg: 312,
      visibilityMiles: 10,
      visibilityNote: 'Perfectly clear view across the bay.',
      humidityPct: 44,
      dewPointF: 51,
      sunriseLabel: '6:30 AM',
      sunsetLabel: '7:45 PM',
      solarProgress01,
    };
  }

  if (timeOfDay === 'dusk') {
    return {
      city: 'Cupertino',
      tempF: 68,
      highF: 77,
      lowF: 58,
      conditionLabel: 'Mostly Clear',
      summaryText: 'Clear skies through sunset as evening temperatures ease into the low 60s.',
      uvIndex: 2,
      uvLabel: 'Low',
      uvAdvice: 'Low UV levels for the rest of the evening.',
      windSpeedMph: 5,
      windGustMph: 8,
      windBearingDeg: 304,
      visibilityMiles: 10,
      visibilityNote: 'Crisp twilight visibility to the horizon.',
      humidityPct: 52,
      dewPointF: 50,
      sunriseLabel: '6:30 AM',
      sunsetLabel: '7:45 PM',
      solarProgress01,
    };
  }

  return {
    city: 'Cupertino',
    tempF: 61,
    highF: 77,
    lowF: 58,
    conditionLabel: 'Clear',
    summaryText: 'Clear skies continuing overnight with calm winds and excellent stargazing conditions.',
    uvIndex: 0,
    uvLabel: 'Low',
    uvAdvice: 'Low for the rest of the night.',
    windSpeedMph: 4,
    windGustMph: 6,
    windBearingDeg: 295,
    visibilityMiles: 10,
    visibilityNote: 'Unobstructed night sky visibility.',
    humidityPct: 58,
    dewPointF: 47,
    sunriseLabel: '6:30 AM',
    sunsetLabel: '7:45 PM',
    solarProgress01,
  };
}

export function getClearHourlyForecast(timeOfDay: TimeOfDay): ClearHourlySlot[] {
  if (timeOfDay === 'day') {
    return [
      { time: 'Now', icon: 'sun', tempF: 74, isNow: true },
      { time: '2 PM', icon: 'sun', tempF: 76 },
      { time: '3 PM', icon: 'sun', tempF: 77 },
      { time: '4 PM', icon: 'sun', tempF: 77 },
      { time: '5 PM', icon: 'sun', tempF: 75 },
      { time: '6 PM', icon: 'sun', tempF: 72 },
      { time: '7 PM', icon: 'sun', tempF: 69 },
      { time: '7:45', icon: 'sunset', tempF: 67, isEvent: true },
      { time: '8 PM', icon: 'moon', tempF: 65 },
      { time: '9 PM', icon: 'moon', tempF: 63 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'sunset', tempF: 68, isNow: true },
      { time: '8 PM', icon: 'moon', tempF: 65 },
      { time: '9 PM', icon: 'moon', tempF: 63 },
      { time: '10 PM', icon: 'moon', tempF: 61 },
      { time: '11 PM', icon: 'moon', tempF: 60 },
      { time: '12 AM', icon: 'moon', tempF: 59 },
      { time: '1 AM', icon: 'moon', tempF: 59 },
      { time: '2 AM', icon: 'moon', tempF: 58 },
      { time: '3 AM', icon: 'moon-cloudy', tempF: 58 },
      { time: '4 AM', icon: 'moon', tempF: 58 },
    ];
  }

  return [
    { time: 'Now', icon: 'moon', tempF: 61, isNow: true },
    { time: '12 AM', icon: 'moon', tempF: 60 },
    { time: '1 AM', icon: 'moon', tempF: 59 },
    { time: '2 AM', icon: 'moon', tempF: 59 },
    { time: '3 AM', icon: 'moon', tempF: 58 },
    { time: '4 AM', icon: 'moon', tempF: 58 },
    { time: '5 AM', icon: 'moon', tempF: 58 },
    { time: '6:30', icon: 'sunset', tempF: 59, isEvent: true },
    { time: '7 AM', icon: 'sun', tempF: 62 },
    { time: '8 AM', icon: 'sun', tempF: 66 },
  ];
}

export function getClearTenDayForecast(): ClearDailySlot[] {
  return [
    { day: 'Today', icon: 'sun', lowF: 58, highF: 77, isToday: true },
    { day: 'Wed', icon: 'sun', lowF: 57, highF: 79 },
    { day: 'Thu', icon: 'sun', lowF: 59, highF: 81 },
    { day: 'Fri', icon: 'partly-cloudy', lowF: 56, highF: 75 },
    { day: 'Sat', icon: 'sun', lowF: 55, highF: 74 },
    { day: 'Sun', icon: 'sun', lowF: 58, highF: 78 },
    { day: 'Mon', icon: 'sun', lowF: 60, highF: 82 },
    { day: 'Tue', icon: 'partly-cloudy', lowF: 58, highF: 77 },
    { day: 'Wed', icon: 'sun', lowF: 57, highF: 76 },
    { day: 'Thu', icon: 'sun', lowF: 59, highF: 80 },
  ];
}

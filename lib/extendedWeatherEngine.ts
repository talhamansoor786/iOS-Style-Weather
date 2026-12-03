import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';
import type { WeatherIconKind } from '@/components/WeatherIcons';

export type ExtendedWeatherMode =
  | 'isolated-thunderstorm'
  | 'rain'
  | 'sun-showers'
  | 'scattered-thunderstorm'
  | 'strong-storms'
  | 'frigid'
  | 'hail'
  | 'flurries'
  | 'sleet'
  | 'snow'
  | 'sun-flurries'
  | 'wintry-mix'
  | 'blizzard'
  | 'blowing-snow'
  | 'freezing-drizzle'
  | 'freezing-rain'
  | 'hurricane'
  | 'tropical-storm';

export interface ExtendedSkyPalette {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  cloudLight: RGBTuple;
  cloudDark: RGBTuple;
  accentGlow: RGBTuple; // Sun glow, rainbow tint, frost shimmer, or storm break
  particleRgb: [number, number, number];
  fallbackGradient: string;
  cardBg: string;
  cardBgGpu: string;
  cardBorder: string;
  dockBg: string;
  dockBgGpu: string;
}

export type ExtendedAudioProfile =
  | 'thunder-isolated'
  | 'rain'
  | 'sun-showers'
  | 'thunder-scattered'
  | 'strong-storms'
  | 'frigid'
  | 'hail'
  | 'flurries'
  | 'sleet'
  | 'snow'
  | 'sun-flurries'
  | 'wintry-mix'
  | 'blizzard'
  | 'blowing-snow'
  | 'freezing-drizzle'
  | 'freezing-rain'
  | 'hurricane'
  | 'tropical-storm';

export interface ExtendedTelemetryTile {
  icon: 'droplets' | 'wind' | 'zap' | 'thermometer' | 'eye' | 'gauge' | 'snowflake' | 'sun' | 'cloud';
  title: string;
  value: string;
  subtitle: string;
  detail: string;
  testId?: string;
  isWindCompass?: boolean;
  windSpeedMph?: number;
  windGustMph?: number;
  windBearingDeg?: number;
  windDirLabel?: string;
  meterPct?: number;
  meterGradient?: string;
}

export interface ExtendedHourlySlot {
  time: string;
  icon: WeatherIconKind;
  tempF: number;
  badge?: string;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface ExtendedDailySlot {
  day: string;
  icon: WeatherIconKind;
  lowF: number;
  highF: number;
  precipChance?: number;
  isToday?: boolean;
}

export interface ExtendedVisualConfig {
  // WebGL sky shader knobs
  cloudCoverage: number;      // 0..1
  cloudSpeed: number;         // 0.2..3.5
  cloudDarkness: number;      // 0..1
  sunStrength: number;        // 0..1 (visible sun/glow in Day/Dusk)
  sunPos: [number, number];   // UV [0..1, 0..1]
  rainbowStrength: number;    // 0..1 (Sun showers / faint Sun flurries prism)
  cycloneSwirl: number;       // 0..1 (Hurricane / Tropical Storm vortex bands)
  frostGlow: number;          // 0..1 (Frigid / Freezing icy atmospheric sheen)
  snowDriftFog: number;       // 0..1 (Blizzard / Blowing Snow ground whiteout veil)
  // 2D Particle knobs (scaled by intensity)
  rainCount: number;
  rainSpeed: number;
  rainSlant: number;
  rainWidth: number;
  snowCount: number;
  snowSize: number;
  snowSpeedY: number;
  snowWindX: number;
  hailCount: number;
  hailSize: number;
  sleetCount: number;
  frostSparkleCount: number;
  windStreakCount: number;
  // Lightning
  lightningMode: 'none' | 'isolated' | 'scattered' | 'severe' | 'outer-band';
  lightningIntervalSec: number;
  // Glass rim effects
  cardColliderMode: 'none' | 'rain-splash' | 'hail-bounce' | 'ice-glaze' | 'snow-cap';
}

export interface ExtendedConditionSpec {
  id: ExtendedWeatherMode;
  label: string;
  city: string;
  icon: WeatherIconKind;
  audioProfile: ExtendedAudioProfile;
  levelLabels: [string, string, string]; // light, moderate, severe
  intensityAriaLabel: string;
  effectLabel: string;
  pureEffectLabel: string;
  effectIcon: 'zap' | 'rain' | 'sun' | 'snowflake' | 'wind' | 'hail';
  effectButtonClass: string;
  rangeBarGradient: string;
  palettes: Record<TimeOfDay, ExtendedSkyPalette>;
  getVisualConfig: (intensity: StormIntensity, timeOfDay: TimeOfDay) => ExtendedVisualConfig;
  getHeaderData: (
    intensity: StormIntensity,
    timeOfDay: TimeOfDay
  ) => {
    tempF: number;
    highF: number;
    lowF: number;
    conditionLabel: string;
    summaryText: string;
  };
  getHourly: (intensity: StormIntensity, timeOfDay: TimeOfDay) => ExtendedHourlySlot[];
  getDaily: (intensity: StormIntensity) => ExtendedDailySlot[];
  getTelemetry: (intensity: StormIntensity, timeOfDay: TimeOfDay) => ExtendedTelemetryTile[];
}

// ============================================================================
// Pure Deterministic Particle & Envelope Math (Unit-Tested)
// ============================================================================

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Smooth interactive surge envelope (0..4.4s) for rain squalls, snow bursts, hail bursts, gusts, etc.
 */
export function computeBurstEnvelope(elapsedSec: number, durationSec = 4.4): number {
  if (elapsedSec < 0 || elapsedSec > durationSec) return 0;
  const rise = durationSec * 0.16;
  const holdEnd = durationSec * 0.42;
  if (elapsedSec < rise) {
    const t = elapsedSec / rise;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < holdEnd) return 1;
  const decayT = (elapsedSec - holdEnd) / Math.max(0.01, durationSec - holdEnd);
  const smooth = 1 - decayT * decayT * (3 - 2 * decayT);
  return Math.max(0, Math.min(1, smooth));
}

export interface ExtendedParticle {
  kind: 'rain' | 'snow' | 'hail' | 'sleet' | 'frost' | 'wind';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  length: number;
  alpha: number;
  phase: number;
  layer: number; // 0..1 depth
}

export interface ExtendedBounceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  isIce: boolean;
}

export interface CardRimRect {
  left: number;
  right: number;
  top: number;
}

export function generateExtendedParticles(
  cfg: ExtendedVisualConfig,
  width: number,
  height: number,
  seed = 4099
): ExtendedParticle[] {
  const rand = mulberry32(seed);
  const list: ExtendedParticle[] = [];

  for (let i = 0; i < cfg.rainCount; i++) {
    const layer = rand();
    const speedY = cfg.rainSpeed * (0.65 + layer * 0.65);
    list.push({
      kind: 'rain',
      x: rand() * (width + 240) - 120,
      y: rand() * height,
      vx: cfg.rainSlant * (0.7 + layer * 0.6),
      vy: speedY,
      size: cfg.rainWidth * (0.65 + layer * 0.6),
      length: (18 + layer * 36) * Math.max(0.7, cfg.rainSpeed / 760),
      alpha: 0.15 + layer * 0.36,
      phase: rand() * Math.PI * 2,
      layer,
    });
  }

  for (let i = 0; i < cfg.snowCount; i++) {
    const layer = rand();
    list.push({
      kind: 'snow',
      x: rand() * (width + 160) - 80,
      y: rand() * height,
      vx: cfg.snowWindX * (0.65 + layer * 0.75),
      vy: cfg.snowSpeedY * (0.55 + layer * 0.85),
      size: cfg.snowSize * (0.45 + layer * 0.95),
      length: 0,
      alpha: 0.25 + layer * 0.62,
      phase: rand() * Math.PI * 2,
      layer,
    });
  }

  for (let i = 0; i < cfg.hailCount; i++) {
    const layer = rand();
    // Skew physical size toward realistic small/mid translucent hail streaks, with sparse near glancing stones
    const depthScale = 0.42 + layer * layer * 0.92;
    list.push({
      kind: 'hail',
      x: rand() * (width + 180) - 90,
      y: rand() * height,
      vx: cfg.rainSlant * 0.88 * (0.76 + layer * 0.48),
      vy: 940 + layer * 640,
      size: cfg.hailSize * depthScale,
      length: 14 + layer * 24,
      alpha: 0.22 + layer * 0.48,
      phase: rand() * Math.PI * 2,
      layer,
    });
  }

  for (let i = 0; i < cfg.sleetCount; i++) {
    const layer = rand();
    list.push({
      kind: 'sleet',
      x: rand() * (width + 160) - 80,
      y: rand() * height,
      vx: cfg.rainSlant * (0.7 + layer * 0.55),
      vy: 540 + layer * 380,
      size: 1.5 + layer * 1.4,
      length: 11 + layer * 12,
      alpha: 0.36 + layer * 0.42,
      phase: rand() * Math.PI * 2,
      layer,
    });
  }

  for (let i = 0; i < cfg.frostSparkleCount; i++) {
    const layer = rand();
    list.push({
      kind: 'frost',
      x: rand() * width,
      y: rand() * height,
      vx: 8 + rand() * 18,
      vy: 4 + rand() * 14,
      size: 1.1 + layer * 1.9,
      length: 0,
      alpha: 0.22 + layer * 0.52,
      phase: rand() * Math.PI * 2,
      layer,
    });
  }

  for (let i = 0; i < cfg.windStreakCount; i++) {
    const layer = rand();
    list.push({
      kind: 'wind',
      x: rand() * (width + 320),
      y: rand() * height,
      vx: 380 + layer * 520,
      vy: (rand() - 0.5) * 45,
      size: 1.2 + layer * 1.8,
      length: 110 + layer * 190,
      alpha: 0.1 + layer * 0.18,
      phase: rand() * Math.PI * 2,
      layer,
    });
  }

  return list;
}

export function stepExtendedParticle(
  p: ExtendedParticle,
  dtSec: number,
  elapsedSec: number,
  burst: number,
  width: number,
  height: number,
  colliders: CardRimRect[],
  colliderMode: ExtendedVisualConfig['cardColliderMode']
): { hitX: number; hitY: number; isIce: boolean } | null {
  const prevY = p.y;
  const speedMult = 1 + burst * 0.42;

  if (p.kind === 'snow') {
    const flutter = Math.sin(elapsedSec * (1.4 + p.layer * 1.6) + p.phase) * (24 + p.layer * 20);
    p.x += (p.vx * (1 + burst * 0.85) + flutter) * dtSec;
    p.y += p.vy * speedMult * dtSec;
  } else if (p.kind === 'frost') {
    p.x += (p.vx + Math.sin(elapsedSec * 0.8 + p.phase) * 10) * dtSec;
    p.y += (p.vy + Math.cos(elapsedSec * 0.6 + p.phase) * 6) * dtSec;
  } else if (p.kind === 'wind') {
    p.x += p.vx * (1 + burst * 0.75) * dtSec;
    p.y += p.vy * dtSec;
  } else {
    p.x += p.vx * (1 + burst * 0.6) * dtSec;
    p.y += p.vy * speedMult * dtSec;
  }

  // Card top-edge collision for rain, hail, sleet, freezing rain/drizzle
  if (
    colliderMode !== 'none' &&
    colliderMode !== 'snow-cap' &&
    colliders.length > 0 &&
    p.layer > 0.45 &&
    (p.kind === 'rain' || p.kind === 'hail' || p.kind === 'sleet')
  ) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (prevY <= c.top && p.y >= c.top && p.x >= c.left + 8 && p.x <= c.right - 8) {
        const hitX = p.x;
        const hitY = c.top;
        p.y = -p.length - 12 - (Math.abs(hitX) % 55);
        return { hitX, hitY, isIce: p.kind === 'hail' || p.kind === 'sleet' || colliderMode === 'ice-glaze' };
      }
    }
  }

  // Seamless wrapping
  if (p.kind === 'wind') {
    if (p.x - p.length > width + 80) {
      p.x = -40;
      p.y = ((p.y + height * 0.27) % height + height) % height;
    }
  } else {
    if (p.y - p.length > height + 24) {
      p.y = -p.length - 12;
      p.x = ((p.x + width * 0.17) % (width + 180) + (width + 180)) % (width + 180) - 90;
    }
    if (p.x > width + 140) {
      p.x -= width + 240;
    } else if (p.x < -140) {
      p.x += width + 240;
    }
  }

  return null;
}

export function intensityScale(intensity: StormIntensity): number {
  return intensity === 'light' ? 0.65 : intensity === 'moderate' ? 1.0 : 1.45;
}

// ============================================================================
// Condition Registry — Built & Verified Strictly One By One
// ============================================================================

export const EXTENDED_CONDITIONS: Partial<Record<ExtendedWeatherMode, ExtendedConditionSpec>> = {
  // 1. ISOLATED THUNDERSTORM (Denver — Single towering afternoon supercell with blue-sky breaks)
  'isolated-thunderstorm': {
    id: 'isolated-thunderstorm',
    label: 'Isolated T-Storm',
    city: 'Denver',
    icon: 'isolated-thunder',
    audioProfile: 'thunder-isolated',
    levelLabels: ['Distant', 'Isolated', 'Active'],
    intensityAriaLabel: 'Cell intensity',
    effectLabel: 'Distant Bolt',
    pureEffectLabel: 'Bolt',
    effectIcon: 'zap',
    effectButtonClass: 'bg-sky-400/25 hover:bg-sky-400/35 border border-sky-200/35',
    rangeBarGradient: 'linear-gradient(90deg, #60A5FA 0%, #93C5FD 55%, #FDE047 100%)',
    palettes: {
      day: {
        zenith: [0.085, 0.13, 0.205],
        midSky: [0.155, 0.21, 0.295],
        horizon: [0.27, 0.335, 0.415],
        cloudLight: [0.46, 0.53, 0.61],
        cloudDark: [0.065, 0.095, 0.148],
        accentGlow: [0.78, 0.88, 1.0],
        particleRgb: [204, 224, 245],
        fallbackGradient: 'linear-gradient(180deg, #162134 0%, #27364B 55%, #45556A 100%)',
        cardBg: 'rgba(22, 33, 49, 0.54)',
        cardBgGpu: 'rgba(22, 33, 49, 0.38)',
        cardBorder: 'rgba(210, 228, 250, 0.20)',
        dockBg: 'rgba(17, 26, 40, 0.84)',
        dockBgGpu: 'rgba(17, 26, 40, 0.60)',
      },
      dusk: {
        zenith: [0.08, 0.11, 0.21],
        midSky: [0.19, 0.18, 0.31],
        horizon: [0.42, 0.31, 0.34],
        cloudLight: [0.56, 0.44, 0.48],
        cloudDark: [0.08, 0.09, 0.16],
        accentGlow: [0.84, 0.62, 0.52],
        particleRgb: [208, 216, 238],
        fallbackGradient: 'linear-gradient(180deg, #141C36 0%, #302E4F 55%, #6B4F57 100%)',
        cardBg: 'rgba(32, 28, 48, 0.56)',
        cardBgGpu: 'rgba(32, 28, 48, 0.40)',
        cardBorder: 'rgba(236, 220, 224, 0.18)',
        dockBg: 'rgba(24, 21, 38, 0.85)',
        dockBgGpu: 'rgba(24, 21, 38, 0.62)',
      },
      night: {
        zenith: [0.03, 0.05, 0.105],
        midSky: [0.068, 0.102, 0.18],
        horizon: [0.125, 0.172, 0.265],
        cloudLight: [0.22, 0.28, 0.40],
        cloudDark: [0.03, 0.045, 0.088],
        accentGlow: [0.58, 0.72, 0.96],
        particleRgb: [188, 214, 242],
        fallbackGradient: 'linear-gradient(180deg, #080D1B 0%, #111A2E 55%, #202C44 100%)',
        cardBg: 'rgba(14, 22, 38, 0.58)',
        cardBgGpu: 'rgba(14, 22, 38, 0.42)',
        cardBorder: 'rgba(204, 224, 248, 0.15)',
        dockBg: 'rgba(11, 18, 32, 0.86)',
        dockBgGpu: 'rgba(11, 18, 32, 0.64)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.92, 0.66 + s * 0.18),
        cloudSpeed: 0.62 * s,
        cloudDarkness: 0.62 + s * 0.16,
        sunStrength: 0,
        sunPos: [0.82, 0.76],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0,
        snowDriftFog: 0,
        rainCount: Math.round(110 * s),
        rainSpeed: 760,
        rainSlant: 95,
        rainWidth: 1.05,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: 0,
        windStreakCount: 0,
        lightningMode: 'isolated',
        lightningIntervalSec: intensity === 'severe' ? 4.2 : intensity === 'moderate' ? 6.5 : 9.2,
        cardColliderMode: 'rain-splash',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 74 : timeOfDay === 'dusk' ? 67 : 59;
      return {
        tempF,
        highF: 79,
        lowF: 55,
        conditionLabel:
          intensity === 'light'
            ? 'Distant Storm'
            : intensity === 'moderate'
              ? 'Isolated Thunderstorm'
              : 'Active Storm Cell',
        summaryText:
          intensity === 'severe'
            ? 'A localized Front Range thunderhead is producing brief downpours and occasional cloud-to-ground lightning.'
            : 'An isolated afternoon thunderhead is drifting east beneath darkened storm clouds with occasional lightning.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 74 : timeOfDay === 'dusk' ? 67 : 59;
      const pct = intensity === 'severe' ? '55%' : intensity === 'moderate' ? '40%' : '30%';
      return [
        { time: 'Now', icon: 'isolated-thunder', tempF: t, badge: pct, isNow: true },
        { time: '3 PM', icon: 'isolated-thunder', tempF: t + 2, badge: pct },
        { time: '4 PM', icon: 'rain', tempF: t + 1, badge: '35%' },
        { time: '5 PM', icon: 'partly-cloudy', tempF: t - 1 },
        { time: '6 PM', icon: 'partly-cloudy', tempF: t - 3 },
        { time: '7:36', icon: 'sunset', tempF: t - 5, isEvent: true },
        { time: '8 PM', icon: 'moon-cloudy', tempF: t - 7 },
        { time: '9 PM', icon: 'moon', tempF: t - 9 },
        { time: '10 PM', icon: 'moon', tempF: t - 10 },
        { time: '11 PM', icon: 'moon', tempF: t - 12 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'isolated-thunder', lowF: 55, highF: 79, precipChance: 45, isToday: true },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 54, highF: 81 },
      { day: 'Fri', icon: 'sun', lowF: 56, highF: 84 },
      { day: 'Sat', icon: 'isolated-thunder', lowF: 55, highF: 80, precipChance: 40 },
      { day: 'Sun', icon: 'partly-cloudy', lowF: 53, highF: 78 },
      { day: 'Mon', icon: 'sun', lowF: 54, highF: 82 },
      { day: 'Tue', icon: 'sun', lowF: 57, highF: 85 },
      { day: 'Wed', icon: 'partly-cloudy', lowF: 56, highF: 81 },
      { day: 'Thu', icon: 'isolated-thunder', lowF: 54, highF: 77, precipChance: 35 },
      { day: 'Fri', icon: 'sun', lowF: 53, highF: 80 },
    ],
    getTelemetry: (intensity) => {
      const rate = intensity === 'severe' ? '0.28″' : intensity === 'moderate' ? '0.14″' : '0.06″';
      const wind = intensity === 'severe' ? 22 : intensity === 'moderate' ? 15 : 10;
      const gust = intensity === 'severe' ? 36 : intensity === 'moderate' ? 25 : 17;
      const dist = intensity === 'severe' ? '3.1 mi W' : intensity === 'moderate' ? '5.8 mi W' : '9.4 mi NW';
      return [
        {
          icon: 'zap',
          title: 'Isolated Cell',
          value: dist,
          subtitle: 'Single storm cell nearby',
          detail: 'Dry air surrounds the localized core; brief thunder rumbles remain sporadic.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Wind',
          value: `${wind} mph`,
          subtitle: 'Outflow breeze',
          detail: 'Localized gust front ahead of the passing cell.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 285,
          windDirLabel: '285° WNW',
        },
        {
          icon: 'droplets',
          title: 'Precipitation',
          value: rate,
          subtitle: 'in last hour',
          detail: 'Brief localized rain shaft beneath the anvil; clearing quickly behind it.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: intensity === 'severe' ? '5.5 mi' : '8.5 mi',
          subtitle: 'Clear outside rain shaft',
          detail: 'High mountain air remains crisp beyond the isolated shower core.',
        },
      ];
    },
  },

  // 2. RAIN (Portland, ME — Classic steady coastal rainfall beneath slate-blue overcast clouds)
  rain: {
    id: 'rain',
    label: 'Rain',
    city: 'Portland, ME',
    icon: 'rain',
    audioProfile: 'rain',
    levelLabels: ['Light', 'Rain', 'Steady'],
    intensityAriaLabel: 'Rain intensity',
    effectLabel: 'Rain Shower',
    pureEffectLabel: 'Shower',
    effectIcon: 'rain',
    effectButtonClass: 'bg-sky-300/20 hover:bg-sky-300/30 border border-sky-200/30',
    rangeBarGradient: 'linear-gradient(90deg, #60A5FA 0%, #38BDF8 60%, #7DD3FC 100%)',
    palettes: {
      day: {
        zenith: [0.22, 0.30, 0.40],
        midSky: [0.33, 0.41, 0.50],
        horizon: [0.47, 0.54, 0.62],
        cloudLight: [0.68, 0.74, 0.80],
        cloudDark: [0.24, 0.30, 0.38],
        accentGlow: [0.74, 0.82, 0.90],
        particleRgb: [214, 232, 248],
        fallbackGradient: 'linear-gradient(180deg, #384D66 0%, #546980 55%, #788A9E 100%)',
        cardBg: 'rgba(42, 56, 74, 0.48)',
        cardBgGpu: 'rgba(42, 56, 74, 0.32)',
        cardBorder: 'rgba(224, 238, 255, 0.22)',
        dockBg: 'rgba(32, 44, 60, 0.82)',
        dockBgGpu: 'rgba(32, 44, 60, 0.58)',
      },
      dusk: {
        zenith: [0.11, 0.16, 0.25],
        midSky: [0.20, 0.25, 0.36],
        horizon: [0.36, 0.38, 0.48],
        cloudLight: [0.48, 0.50, 0.60],
        cloudDark: [0.13, 0.16, 0.24],
        accentGlow: [0.64, 0.68, 0.80],
        particleRgb: [204, 222, 242],
        fallbackGradient: 'linear-gradient(180deg, #1C2940 0%, #33405C 55%, #5C617A 100%)',
        cardBg: 'rgba(28, 38, 56, 0.52)',
        cardBgGpu: 'rgba(28, 38, 56, 0.36)',
        cardBorder: 'rgba(216, 232, 250, 0.18)',
        dockBg: 'rgba(22, 30, 46, 0.84)',
        dockBgGpu: 'rgba(22, 30, 46, 0.60)',
      },
      night: {
        zenith: [0.04, 0.065, 0.12],
        midSky: [0.08, 0.12, 0.19],
        horizon: [0.13, 0.18, 0.26],
        cloudLight: [0.22, 0.28, 0.38],
        cloudDark: [0.045, 0.065, 0.11],
        accentGlow: [0.45, 0.60, 0.82],
        particleRgb: [182, 208, 236],
        fallbackGradient: 'linear-gradient(180deg, #0A111F 0%, #141F30 55%, #212E42 100%)',
        cardBg: 'rgba(15, 24, 38, 0.58)',
        cardBgGpu: 'rgba(15, 24, 38, 0.42)',
        cardBorder: 'rgba(204, 224, 248, 0.15)',
        dockBg: 'rgba(11, 18, 30, 0.86)',
        dockBgGpu: 'rgba(11, 18, 30, 0.64)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.95, 0.72 + s * 0.15),
        cloudSpeed: 0.48 * s,
        cloudDarkness: 0.34 + s * 0.16,
        sunStrength: 0,
        sunPos: [0.5, 0.8],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0,
        snowDriftFog: 0,
        rainCount: Math.round(170 * s),
        rainSpeed: 760,
        rainSlant: 82,
        rainWidth: 1.15,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: 0,
        windStreakCount: 0,
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'rain-splash',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 56 : timeOfDay === 'dusk' ? 52 : 48;
      return {
        tempF,
        highF: 59,
        lowF: 46,
        conditionLabel:
          intensity === 'light' ? 'Light Rain' : intensity === 'moderate' ? 'Rain' : 'Steady Rain',
        summaryText:
          intensity === 'severe'
            ? 'Steady coastal rain continues through the afternoon with slick roads and reduced visibility.'
            : 'Moderate rain falling steadily from overcast skies along the Maine coast.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 56 : timeOfDay === 'dusk' ? 52 : 48;
      const pct = intensity === 'severe' ? '95%' : intensity === 'moderate' ? '85%' : '70%';
      return [
        { time: 'Now', icon: 'rain', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'rain', tempF: t + 1, badge: pct },
        { time: '3 PM', icon: 'rain', tempF: t + 1, badge: '80%' },
        { time: '4 PM', icon: 'rain', tempF: t, badge: '75%' },
        { time: '5 PM', icon: 'drizzle', tempF: t - 1, badge: '60%' },
        { time: '6:14', icon: 'sunset', tempF: t - 2, isEvent: true },
        { time: '7 PM', icon: 'drizzle', tempF: t - 3, badge: '45%' },
        { time: '8 PM', icon: 'cloudy', tempF: t - 4 },
        { time: '9 PM', icon: 'cloudy', tempF: t - 5 },
        { time: '10 PM', icon: 'moon-cloudy', tempF: t - 6 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'rain', lowF: 46, highF: 59, precipChance: 90, isToday: true },
      { day: 'Thu', icon: 'drizzle', lowF: 45, highF: 58, precipChance: 60 },
      { day: 'Fri', icon: 'partly-cloudy', lowF: 44, highF: 62 },
      { day: 'Sat', icon: 'sun', lowF: 47, highF: 66 },
      { day: 'Sun', icon: 'partly-cloudy', lowF: 48, highF: 64 },
      { day: 'Mon', icon: 'rain', lowF: 46, highF: 57, precipChance: 80 },
      { day: 'Tue', icon: 'rain', lowF: 45, highF: 55, precipChance: 75 },
      { day: 'Wed', icon: 'cloudy', lowF: 44, highF: 59 },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 46, highF: 63 },
      { day: 'Fri', icon: 'sun', lowF: 48, highF: 65 },
    ],
    getTelemetry: (intensity) => {
      const rate = intensity === 'severe' ? '0.32″' : intensity === 'moderate' ? '0.18″' : '0.09″';
      const wind = intensity === 'severe' ? 18 : intensity === 'moderate' ? 13 : 9;
      const gust = intensity === 'severe' ? 27 : intensity === 'moderate' ? 20 : 14;
      return [
        {
          icon: 'droplets',
          title: 'Precipitation',
          value: rate,
          subtitle: 'in last hour',
          detail: '0.85″ expected in the next 6 hours as the coastal front moves ashore.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Wind',
          value: `${wind} mph`,
          subtitle: 'Onshore breeze',
          detail: 'Steady southeasterly Atlantic breeze pushing rain bands inland.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 145,
          windDirLabel: '145° SE',
        },
        {
          icon: 'droplets',
          title: 'Humidity',
          value: intensity === 'severe' ? '94%' : '89%',
          subtitle: 'The dew point is 53°',
          detail: 'Saturated maritime air mass keeps pavements glistening all afternoon.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: intensity === 'severe' ? '3.5 mi' : '5.5 mi',
          subtitle: 'Lightly reduced by rain',
          detail: 'Harbor mist blends with steady rain across Casco Bay.',
        },
      ];
    },
  },

  // 3. SUN SHOWERS (Honolulu — Warm tropical blue sky with golden sunbeams, luminous rainbow, and sparkling rain)
  'sun-showers': {
    id: 'sun-showers',
    label: 'Sun Showers',
    city: 'Honolulu',
    icon: 'sun-showers',
    audioProfile: 'sun-showers',
    levelLabels: ['Light', 'Sun Showers', 'Passing'],
    intensityAriaLabel: 'Sun shower intensity',
    effectLabel: 'Rainbow Burst',
    pureEffectLabel: 'Rainbow',
    effectIcon: 'sun',
    effectButtonClass: 'bg-amber-300/25 hover:bg-amber-300/35 border border-amber-200/40',
    rangeBarGradient: 'linear-gradient(90deg, #38BDF8 0%, #FACC15 55%, #FB923C 100%)',
    palettes: {
      day: {
        zenith: [0.16, 0.48, 0.80],
        midSky: [0.30, 0.62, 0.88],
        horizon: [0.62, 0.80, 0.92],
        cloudLight: [0.98, 0.97, 0.93],
        cloudDark: [0.46, 0.58, 0.72],
        accentGlow: [1.0, 0.94, 0.74],
        particleRgb: [248, 244, 220],
        fallbackGradient: 'linear-gradient(180deg, #297ACC 0%, #4D9EE0 55%, #9ECCEB 100%)',
        cardBg: 'rgba(34, 96, 152, 0.44)',
        cardBgGpu: 'rgba(34, 96, 152, 0.28)',
        cardBorder: 'rgba(255, 250, 232, 0.28)',
        dockBg: 'rgba(24, 72, 118, 0.80)',
        dockBgGpu: 'rgba(24, 72, 118, 0.56)',
      },
      dusk: {
        zenith: [0.16, 0.28, 0.54],
        midSky: [0.44, 0.42, 0.58],
        horizon: [0.88, 0.58, 0.42],
        cloudLight: [0.98, 0.76, 0.58],
        cloudDark: [0.28, 0.26, 0.40],
        accentGlow: [1.0, 0.74, 0.44],
        particleRgb: [255, 236, 206],
        fallbackGradient: 'linear-gradient(180deg, #29478A 0%, #706B94 55%, #E0946B 100%)',
        cardBg: 'rgba(70, 52, 76, 0.48)',
        cardBgGpu: 'rgba(70, 52, 76, 0.34)',
        cardBorder: 'rgba(255, 236, 214, 0.24)',
        dockBg: 'rgba(54, 38, 60, 0.82)',
        dockBgGpu: 'rgba(54, 38, 60, 0.58)',
      },
      night: {
        zenith: [0.04, 0.10, 0.22],
        midSky: [0.09, 0.18, 0.34],
        horizon: [0.16, 0.27, 0.44],
        cloudLight: [0.36, 0.46, 0.62],
        cloudDark: [0.06, 0.10, 0.19],
        accentGlow: [0.68, 0.84, 1.0],
        particleRgb: [210, 232, 255],
        fallbackGradient: 'linear-gradient(180deg, #0A1A38 0%, #172E57 55%, #294570 100%)',
        cardBg: 'rgba(18, 34, 60, 0.56)',
        cardBgGpu: 'rgba(18, 34, 60, 0.40)',
        cardBorder: 'rgba(216, 236, 255, 0.18)',
        dockBg: 'rgba(13, 26, 48, 0.85)',
        dockBgGpu: 'rgba(13, 26, 48, 0.62)',
      },
    },
    getVisualConfig: (intensity, timeOfDay) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.62, 0.34 + s * 0.15),
        cloudSpeed: 0.58 * s,
        cloudDarkness: 0.14 + s * 0.08,
        sunStrength: timeOfDay === 'night' ? 0 : timeOfDay === 'dusk' ? 0.62 : 0.85,
        sunPos: [0.78, timeOfDay === 'dusk' ? 0.26 : 0.78],
        rainbowStrength: timeOfDay === 'night' ? 0 : timeOfDay === 'dusk' ? 0.55 : 0.9,
        cycloneSwirl: 0,
        frostGlow: 0,
        snowDriftFog: 0,
        rainCount: Math.round(115 * s),
        rainSpeed: 640,
        rainSlant: 68,
        rainWidth: 1.0,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: 0,
        windStreakCount: 0,
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'rain-splash',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 81 : timeOfDay === 'dusk' ? 77 : 72;
      return {
        tempF,
        highF: 84,
        lowF: 71,
        conditionLabel:
          intensity === 'light'
            ? 'Light Sun Showers'
            : intensity === 'moderate'
              ? 'Sun Showers'
              : 'Passing Sun Showers',
        summaryText:
          'Warm trade-wind mist showers are drifting off the Koʻolau ridges through bright Pacific sunshine with vivid rainbows.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 81 : timeOfDay === 'dusk' ? 77 : 72;
      const pct = intensity === 'severe' ? '50%' : intensity === 'moderate' ? '35%' : '25%';
      return [
        { time: 'Now', icon: 'sun-showers', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'sun-showers', tempF: t + 1, badge: pct },
        { time: '3 PM', icon: 'partly-cloudy', tempF: t + 2 },
        { time: '4 PM', icon: 'sun-showers', tempF: t + 1, badge: '30%' },
        { time: '5 PM', icon: 'sun', tempF: t },
        { time: '6:38', icon: 'sunset', tempF: t - 2, isEvent: true },
        { time: '7 PM', icon: 'moon-cloudy', tempF: t - 4 },
        { time: '8 PM', icon: 'moon', tempF: t - 5 },
        { time: '9 PM', icon: 'moon', tempF: t - 6 },
        { time: '10 PM', icon: 'moon', tempF: t - 7 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'sun-showers', lowF: 71, highF: 84, precipChance: 40, isToday: true },
      { day: 'Thu', icon: 'sun-showers', lowF: 72, highF: 84, precipChance: 35 },
      { day: 'Fri', icon: 'partly-cloudy', lowF: 71, highF: 85 },
      { day: 'Sat', icon: 'sun', lowF: 72, highF: 86 },
      { day: 'Sun', icon: 'sun-showers', lowF: 71, highF: 84, precipChance: 30 },
      { day: 'Mon', icon: 'partly-cloudy', lowF: 72, highF: 85 },
      { day: 'Tue', icon: 'sun', lowF: 73, highF: 86 },
      { day: 'Wed', icon: 'sun-showers', lowF: 72, highF: 83, precipChance: 45 },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 71, highF: 84 },
      { day: 'Fri', icon: 'sun', lowF: 72, highF: 85 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 19 : intensity === 'moderate' ? 14 : 10;
      const gust = intensity === 'severe' ? 27 : intensity === 'moderate' ? 21 : 15;
      return [
        {
          icon: 'sun',
          title: 'UV & Rainbow',
          value: 'High · 7',
          subtitle: 'Bright sun through mist',
          detail: 'Low-angle sun beams refract through trade-wind showers, forming crisp double arcs.',
          testId: 'extended-primary-readout',
          meterPct: 68,
          meterGradient: 'linear-gradient(90deg, #38BDF8 0%, #4ADE80 35%, #FACC15 70%, #F97316 100%)',
        },
        {
          icon: 'wind',
          title: 'Trade Winds',
          value: `${wind} mph`,
          subtitle: 'Steady ENE breeze',
          detail: 'Warm Pacific trade winds carry brief passing showers across Waikiki.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 65,
          windDirLabel: '65° ENE',
        },
        {
          icon: 'droplets',
          title: 'Precipitation',
          value: intensity === 'severe' ? '0.09″' : '0.04″',
          subtitle: 'Passing mist shower',
          detail: 'Light warm raindrops evaporate rapidly on sun-warmed pavement.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: '9.5 mi',
          subtitle: 'Clear across Oʻahu',
          detail: 'Crisp ocean horizon with shimmering sunlit rain curtains over the ridges.',
        },
      ];
    },
  },

  // 4. SCATTERED THUNDERSTORM (Orlando — Humid subtropical convective towers with frequent scattered flashes)
  'scattered-thunderstorm': {
    id: 'scattered-thunderstorm',
    label: 'Scattered T-Storm',
    city: 'Orlando',
    icon: 'thunderstorm',
    audioProfile: 'thunder-scattered',
    levelLabels: ['Widely', 'Scattered', 'Numerous'],
    intensityAriaLabel: 'Storm coverage',
    effectLabel: 'Lightning Flash',
    pureEffectLabel: 'Flash',
    effectIcon: 'zap',
    effectButtonClass: 'bg-indigo-400/25 hover:bg-indigo-400/35 border border-indigo-200/35',
    rangeBarGradient: 'linear-gradient(90deg, #60A5FA 0%, #818CF8 55%, #FDE047 100%)',
    palettes: {
      day: {
        zenith: [0.13, 0.21, 0.34],
        midSky: [0.22, 0.31, 0.44],
        horizon: [0.40, 0.48, 0.57],
        cloudLight: [0.72, 0.77, 0.84],
        cloudDark: [0.13, 0.17, 0.26],
        accentGlow: [0.92, 0.88, 0.76],
        particleRgb: [212, 232, 250],
        fallbackGradient: 'linear-gradient(180deg, #213657 0%, #384F70 55%, #667A91 100%)',
        cardBg: 'rgba(28, 42, 64, 0.52)',
        cardBgGpu: 'rgba(28, 42, 64, 0.36)',
        cardBorder: 'rgba(220, 236, 255, 0.21)',
        dockBg: 'rgba(20, 32, 50, 0.84)',
        dockBgGpu: 'rgba(20, 32, 50, 0.60)',
      },
      dusk: {
        zenith: [0.08, 0.11, 0.23],
        midSky: [0.20, 0.18, 0.34],
        horizon: [0.46, 0.33, 0.38],
        cloudLight: [0.64, 0.48, 0.56],
        cloudDark: [0.09, 0.10, 0.19],
        accentGlow: [0.92, 0.60, 0.52],
        particleRgb: [206, 218, 240],
        fallbackGradient: 'linear-gradient(180deg, #141C3B 0%, #332E57 55%, #755461 100%)',
        cardBg: 'rgba(34, 28, 52, 0.55)',
        cardBgGpu: 'rgba(34, 28, 52, 0.38)',
        cardBorder: 'rgba(238, 224, 245, 0.18)',
        dockBg: 'rgba(26, 22, 42, 0.85)',
        dockBgGpu: 'rgba(26, 22, 42, 0.62)',
      },
      night: {
        zenith: [0.025, 0.045, 0.105],
        midSky: [0.06, 0.095, 0.18],
        horizon: [0.115, 0.165, 0.265],
        cloudLight: [0.21, 0.27, 0.40],
        cloudDark: [0.028, 0.042, 0.085],
        accentGlow: [0.56, 0.72, 0.96],
        particleRgb: [184, 212, 242],
        fallbackGradient: 'linear-gradient(180deg, #060B1B 0%, #0F182E 55%, #1D2A44 100%)',
        cardBg: 'rgba(12, 20, 36, 0.60)',
        cardBgGpu: 'rgba(12, 20, 36, 0.44)',
        cardBorder: 'rgba(200, 222, 250, 0.15)',
        dockBg: 'rgba(9, 16, 30, 0.88)',
        dockBgGpu: 'rgba(9, 16, 30, 0.66)',
      },
    },
    getVisualConfig: (intensity, timeOfDay) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.92, 0.64 + s * 0.18),
        cloudSpeed: 0.72 * s,
        cloudDarkness: 0.54 + s * 0.18,
        sunStrength: timeOfDay === 'night' ? 0 : timeOfDay === 'dusk' ? 0.22 : 0.25,
        sunPos: [0.76, timeOfDay === 'dusk' ? 0.24 : 0.74],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0,
        snowDriftFog: 0,
        rainCount: Math.round(165 * s),
        rainSpeed: 840,
        rainSlant: 115,
        rainWidth: 1.2,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: 0,
        windStreakCount: Math.round(6 * s),
        lightningMode: 'scattered',
        lightningIntervalSec: intensity === 'severe' ? 3.1 : intensity === 'moderate' ? 4.4 : 6.4,
        cardColliderMode: 'rain-splash',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 86 : timeOfDay === 'dusk' ? 80 : 75;
      return {
        tempF,
        highF: 90,
        lowF: 74,
        conditionLabel:
          intensity === 'light'
            ? 'Widely Scattered Storms'
            : intensity === 'moderate'
              ? 'Scattered Thunderstorm'
              : 'Numerous Thunderstorms',
        summaryText:
          'Sea-breeze convergence is firing multiple afternoon thunderheads across Central Florida with frequent cloud-to-ground strikes.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 86 : timeOfDay === 'dusk' ? 80 : 75;
      const pct = intensity === 'severe' ? '80%' : intensity === 'moderate' ? '65%' : '50%';
      return [
        { time: 'Now', icon: 'thunderstorm', tempF: t, badge: pct, isNow: true },
        { time: '3 PM', icon: 'thunderstorm', tempF: t + 1, badge: pct },
        { time: '4 PM', icon: 'isolated-thunder', tempF: t, badge: '60%' },
        { time: '5 PM', icon: 'rain', tempF: t - 2, badge: '50%' },
        { time: '6 PM', icon: 'partly-cloudy', tempF: t - 4 },
        { time: '7:48', icon: 'sunset', tempF: t - 5, isEvent: true },
        { time: '8 PM', icon: 'moon-cloudy', tempF: t - 7 },
        { time: '9 PM', icon: 'moon-cloudy', tempF: t - 8 },
        { time: '10 PM', icon: 'moon', tempF: t - 9 },
        { time: '11 PM', icon: 'moon', tempF: t - 10 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'thunderstorm', lowF: 74, highF: 90, precipChance: 70, isToday: true },
      { day: 'Thu', icon: 'thunderstorm', lowF: 75, highF: 91, precipChance: 65 },
      { day: 'Fri', icon: 'isolated-thunder', lowF: 75, highF: 90, precipChance: 55 },
      { day: 'Sat', icon: 'thunderstorm', lowF: 74, highF: 89, precipChance: 70 },
      { day: 'Sun', icon: 'partly-cloudy', lowF: 75, highF: 92 },
      { day: 'Mon', icon: 'isolated-thunder', lowF: 76, highF: 91, precipChance: 50 },
      { day: 'Tue', icon: 'thunderstorm', lowF: 75, highF: 89, precipChance: 65 },
      { day: 'Wed', icon: 'sun-showers', lowF: 74, highF: 90, precipChance: 45 },
      { day: 'Thu', icon: 'thunderstorm', lowF: 75, highF: 90, precipChance: 60 },
      { day: 'Fri', icon: 'partly-cloudy', lowF: 75, highF: 91 },
    ],
    getTelemetry: (intensity) => {
      const strikes = intensity === 'severe' ? '18 / min' : intensity === 'moderate' ? '11 / min' : '6 / min';
      const wind = intensity === 'severe' ? 24 : intensity === 'moderate' ? 17 : 12;
      const gust = intensity === 'severe' ? 38 : intensity === 'moderate' ? 28 : 20;
      return [
        {
          icon: 'zap',
          title: 'Lightning Activity',
          value: strikes,
          subtitle: 'Multiple convective cells',
          detail: 'Active strikes detected across Orange and Osceola counties as cells build.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Wind',
          value: `${wind} mph`,
          subtitle: 'Shifting outflow gusts',
          detail: 'Sea-breeze boundaries collide, generating brief gusty downdrafts.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 130,
          windDirLabel: '130° SE',
        },
        {
          icon: 'droplets',
          title: 'Humidity',
          value: '84%',
          subtitle: 'Dew point is a muggy 76°',
          detail: 'Tropical moisture fuels tall afternoon cumulonimbus towers.',
        },
        {
          icon: 'droplets',
          title: 'Precipitation',
          value: intensity === 'severe' ? '0.62″' : '0.35″',
          subtitle: 'in last hour',
          detail: 'Brief torrential downpours beneath scattered cells.',
        },
      ];
    },
  },

  // 5. STRONG STORMS (Oklahoma City — Brooding greenish-slate Plains supercell shelf cloud with severe lightning)
  'strong-storms': {
    id: 'strong-storms',
    label: 'Strong Storms',
    city: 'Oklahoma City',
    icon: 'strong-storm',
    audioProfile: 'strong-storms',
    levelLabels: ['Strong', 'Severe', 'Supercell'],
    intensityAriaLabel: 'Storm severity',
    effectLabel: 'Severe Strike',
    pureEffectLabel: 'Strike',
    effectIcon: 'zap',
    effectButtonClass: 'bg-teal-400/25 hover:bg-teal-400/35 border border-teal-200/35',
    rangeBarGradient: 'linear-gradient(90deg, #38BDF8 0%, #2DD4BF 45%, #FACC15 100%)',
    palettes: {
      day: {
        zenith: [0.06, 0.11, 0.14],
        midSky: [0.11, 0.20, 0.22],
        horizon: [0.22, 0.33, 0.32],
        cloudLight: [0.42, 0.54, 0.54],
        cloudDark: [0.05, 0.09, 0.11],
        accentGlow: [0.64, 0.88, 0.82],
        particleRgb: [204, 232, 238],
        fallbackGradient: 'linear-gradient(180deg, #0F1C24 0%, #1C3338 55%, #385452 100%)',
        cardBg: 'rgba(18, 34, 38, 0.56)',
        cardBgGpu: 'rgba(18, 34, 38, 0.40)',
        cardBorder: 'rgba(196, 238, 234, 0.19)',
        dockBg: 'rgba(12, 24, 28, 0.86)',
        dockBgGpu: 'rgba(12, 24, 28, 0.64)',
      },
      dusk: {
        zenith: [0.04, 0.07, 0.12],
        midSky: [0.12, 0.15, 0.22],
        horizon: [0.30, 0.26, 0.28],
        cloudLight: [0.42, 0.38, 0.44],
        cloudDark: [0.04, 0.06, 0.10],
        accentGlow: [0.80, 0.68, 0.62],
        particleRgb: [198, 218, 232],
        fallbackGradient: 'linear-gradient(180deg, #0A121F 0%, #1F2638 55%, #4D4247 100%)',
        cardBg: 'rgba(22, 24, 36, 0.58)',
        cardBgGpu: 'rgba(22, 24, 36, 0.42)',
        cardBorder: 'rgba(224, 218, 238, 0.17)',
        dockBg: 'rgba(16, 18, 28, 0.88)',
        dockBgGpu: 'rgba(16, 18, 28, 0.66)',
      },
      night: {
        zenith: [0.018, 0.032, 0.058],
        midSky: [0.04, 0.075, 0.105],
        horizon: [0.085, 0.14, 0.17],
        cloudLight: [0.16, 0.24, 0.28],
        cloudDark: [0.015, 0.025, 0.045],
        accentGlow: [0.50, 0.82, 0.86],
        particleRgb: [178, 214, 232],
        fallbackGradient: 'linear-gradient(180deg, #05080F 0%, #0A131B 55%, #16242B 100%)',
        cardBg: 'rgba(10, 18, 26, 0.62)',
        cardBgGpu: 'rgba(10, 18, 26, 0.46)',
        cardBorder: 'rgba(182, 224, 236, 0.15)',
        dockBg: 'rgba(7, 13, 20, 0.90)',
        dockBgGpu: 'rgba(7, 13, 20, 0.68)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.98, 0.84 + s * 0.12),
        cloudSpeed: 1.45 * s,
        cloudDarkness: 0.78 + s * 0.14,
        sunStrength: 0,
        sunPos: [0.5, 0.8],
        rainbowStrength: 0,
        cycloneSwirl: 0.18,
        frostGlow: 0,
        snowDriftFog: 0,
        rainCount: Math.round(340 * s),
        rainSpeed: 1120,
        rainSlant: 245,
        rainWidth: 1.35,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: 0,
        windStreakCount: Math.round(18 * s),
        lightningMode: 'severe',
        lightningIntervalSec: intensity === 'severe' ? 1.7 : intensity === 'moderate' ? 2.4 : 3.6,
        cardColliderMode: 'rain-splash',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 72 : timeOfDay === 'dusk' ? 66 : 62;
      return {
        tempF,
        highF: 78,
        lowF: 58,
        conditionLabel:
          intensity === 'light'
            ? 'Strong Storms'
            : intensity === 'moderate'
              ? 'Severe Storms'
              : 'Supercell Storm',
        summaryText:
          'A severe Plains squall line with rotating shelf clouds, damaging straight-line gusts, and intense lightning is sweeping east.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 72 : timeOfDay === 'dusk' ? 66 : 62;
      const pct = intensity === 'severe' ? '100%' : intensity === 'moderate' ? '95%' : '85%';
      return [
        { time: 'Now', icon: 'strong-storm', tempF: t, badge: pct, isNow: true },
        { time: '5 PM', icon: 'strong-storm', tempF: t - 1, badge: pct },
        { time: '6 PM', icon: 'thunderstorm', tempF: t - 3, badge: '85%' },
        { time: '7 PM', icon: 'heavy-rain', tempF: t - 5, badge: '75%' },
        { time: '8:11', icon: 'sunset', tempF: t - 6, isEvent: true },
        { time: '9 PM', icon: 'rain', tempF: t - 7, badge: '55%' },
        { time: '10 PM', icon: 'cloudy', tempF: t - 9 },
        { time: '11 PM', icon: 'moon-cloudy', tempF: t - 10 },
        { time: '12 AM', icon: 'moon', tempF: t - 11 },
        { time: '1 AM', icon: 'moon', tempF: t - 12 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'strong-storm', lowF: 58, highF: 78, precipChance: 95, isToday: true },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 54, highF: 76 },
      { day: 'Fri', icon: 'sun', lowF: 57, highF: 81 },
      { day: 'Sat', icon: 'windy', lowF: 61, highF: 84 },
      { day: 'Sun', icon: 'strong-storm', lowF: 59, highF: 79, precipChance: 85 },
      { day: 'Mon', icon: 'rain', lowF: 55, highF: 73, precipChance: 65 },
      { day: 'Tue', icon: 'partly-cloudy', lowF: 53, highF: 77 },
      { day: 'Wed', icon: 'sun', lowF: 56, highF: 82 },
      { day: 'Thu', icon: 'isolated-thunder', lowF: 60, highF: 83, precipChance: 40 },
      { day: 'Fri', icon: 'sun', lowF: 58, highF: 80 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 46 : intensity === 'moderate' ? 35 : 26;
      const gust = intensity === 'severe' ? 68 : intensity === 'moderate' ? 54 : 42;
      const pressure = intensity === 'severe' ? '991 mb' : intensity === 'moderate' ? '998 mb' : '1003 mb';
      return [
        {
          icon: 'zap',
          title: 'Severe Cell',
          value: intensity === 'severe' ? '34 / min' : '24 / min',
          subtitle: 'Severe Thunderstorm Warning',
          detail: 'Intense cloud-to-ground lightning and wind-driven rain walls crossing the metro.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Damaging Gusts',
          value: `${wind} mph`,
          subtitle: 'Outflow surge',
          detail: 'Straight-line gusts up to 68 mph ahead of the gust front.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 245,
          windDirLabel: '245° WSW',
        },
        {
          icon: 'gauge',
          title: 'Pressure',
          value: pressure,
          subtitle: 'Falling rapidly',
          detail: 'Sharp mesolow pressure drop marks the arriving supercell shelf.',
        },
        {
          icon: 'droplets',
          title: 'Rainfall Rate',
          value: intensity === 'severe' ? '1.65″/hr' : '1.10″/hr',
          subtitle: 'Torrential core',
          detail: 'Flash ponding likely on underpasses and low-lying Plains roadways.',
        },
      ];
    },
  },

  // 6. FRIGID (Fairbanks — Sub-zero cobalt arctic sky with low glacial sun, horizon frost glow, and diamond dust)
  frigid: {
    id: 'frigid',
    label: 'Frigid',
    city: 'Fairbanks',
    icon: 'frigid',
    audioProfile: 'frigid',
    levelLabels: ['Bitter', 'Frigid', 'Extreme'],
    intensityAriaLabel: 'Arctic cold intensity',
    effectLabel: 'Arctic Shimmer',
    pureEffectLabel: 'Shimmer',
    effectIcon: 'snowflake',
    effectButtonClass: 'bg-cyan-300/20 hover:bg-cyan-300/30 border border-cyan-100/35',
    rangeBarGradient: 'linear-gradient(90deg, #38BDF8 0%, #67E8F9 55%, #E0F2FE 100%)',
    palettes: {
      day: {
        zenith: [0.10, 0.25, 0.48],
        midSky: [0.24, 0.46, 0.68],
        horizon: [0.68, 0.85, 0.95],
        cloudLight: [0.90, 0.96, 1.0],
        cloudDark: [0.42, 0.58, 0.76],
        accentGlow: [0.80, 0.95, 1.0],
        particleRgb: [232, 248, 255],
        fallbackGradient: 'linear-gradient(180deg, #1A407A 0%, #3D75AD 55%, #ADD9F2 100%)',
        cardBg: 'rgba(24, 58, 98, 0.48)',
        cardBgGpu: 'rgba(24, 58, 98, 0.32)',
        cardBorder: 'rgba(216, 245, 255, 0.30)',
        dockBg: 'rgba(18, 44, 78, 0.82)',
        dockBgGpu: 'rgba(18, 44, 78, 0.58)',
      },
      dusk: {
        zenith: [0.07, 0.14, 0.30],
        midSky: [0.22, 0.28, 0.50],
        horizon: [0.64, 0.52, 0.66],
        cloudLight: [0.82, 0.72, 0.86],
        cloudDark: [0.18, 0.22, 0.40],
        accentGlow: [0.76, 0.88, 1.0],
        particleRgb: [228, 240, 255],
        fallbackGradient: 'linear-gradient(180deg, #12244D 0%, #384780 55%, #A385A8 100%)',
        cardBg: 'rgba(32, 38, 72, 0.52)',
        cardBgGpu: 'rgba(32, 38, 72, 0.36)',
        cardBorder: 'rgba(220, 236, 255, 0.24)',
        dockBg: 'rgba(24, 30, 58, 0.84)',
        dockBgGpu: 'rgba(24, 30, 58, 0.60)',
      },
      night: {
        zenith: [0.02, 0.06, 0.14],
        midSky: [0.06, 0.14, 0.26],
        horizon: [0.14, 0.28, 0.42],
        cloudLight: [0.28, 0.44, 0.60],
        cloudDark: [0.04, 0.08, 0.16],
        accentGlow: [0.54, 0.88, 0.96],
        particleRgb: [214, 242, 255],
        fallbackGradient: 'linear-gradient(180deg, #050F24 0%, #0F2442 55%, #24476B 100%)',
        cardBg: 'rgba(12, 26, 48, 0.58)',
        cardBgGpu: 'rgba(12, 26, 48, 0.42)',
        cardBorder: 'rgba(196, 236, 255, 0.20)',
        dockBg: 'rgba(9, 20, 38, 0.86)',
        dockBgGpu: 'rgba(9, 20, 38, 0.64)',
      },
    },
    getVisualConfig: (intensity, timeOfDay) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: 0.18,
        cloudSpeed: 0.22 * s,
        cloudDarkness: 0.08,
        sunStrength: timeOfDay === 'night' ? 0 : timeOfDay === 'dusk' ? 0.38 : 0.5,
        sunPos: [0.58, timeOfDay === 'dusk' ? 0.16 : 0.36],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: Math.min(1, 0.65 + s * 0.22),
        snowDriftFog: 0.18,
        rainCount: 0,
        rainSpeed: 0,
        rainSlant: 0,
        rainWidth: 0,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: Math.round(95 * s),
        windStreakCount: Math.round(4 * s),
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'ice-glaze',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const offset = intensity === 'severe' ? -8 : intensity === 'light' ? 6 : 0;
      const tempF = (timeOfDay === 'day' ? -18 : timeOfDay === 'dusk' ? -23 : -28) + offset;
      return {
        tempF,
        highF: -12 + offset,
        lowF: -31 + offset,
        conditionLabel:
          intensity === 'light'
            ? 'Bitter Cold'
            : intensity === 'moderate'
              ? 'Frigid'
              : 'Extreme Cold',
        summaryText:
          'Dangerously cold arctic air hangs over the Tanana Valley with suspended diamond-dust ice crystals shimmering in crisp air.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const offset = intensity === 'severe' ? -8 : intensity === 'light' ? 6 : 0;
      const t = (timeOfDay === 'day' ? -18 : timeOfDay === 'dusk' ? -23 : -28) + offset;
      return [
        { time: 'Now', icon: 'frigid', tempF: t, isNow: true },
        { time: '1 PM', icon: 'frigid', tempF: t + 2 },
        { time: '2 PM', icon: 'frigid', tempF: t + 3 },
        { time: '3:02', icon: 'sunset', tempF: t + 1, isEvent: true },
        { time: '4 PM', icon: 'frigid', tempF: t - 2 },
        { time: '5 PM', icon: 'frigid', tempF: t - 4 },
        { time: '6 PM', icon: 'frigid', tempF: t - 6 },
        { time: '7 PM', icon: 'frigid', tempF: t - 8 },
        { time: '8 PM', icon: 'frigid', tempF: t - 10 },
        { time: '9 PM', icon: 'frigid', tempF: t - 11 },
      ];
    },
    getDaily: (intensity) => {
      const offset = intensity === 'severe' ? -8 : intensity === 'light' ? 6 : 0;
      return [
        { day: 'Today', icon: 'frigid', lowF: -31 + offset, highF: -12 + offset, isToday: true },
        { day: 'Thu', icon: 'frigid', lowF: -33 + offset, highF: -15 + offset },
        { day: 'Fri', icon: 'frigid', lowF: -29 + offset, highF: -11 + offset },
        { day: 'Sat', icon: 'flurries', lowF: -22 + offset, highF: -6 + offset, precipChance: 30 },
        { day: 'Sun', icon: 'frigid', lowF: -26 + offset, highF: -10 + offset },
        { day: 'Mon', icon: 'frigid', lowF: -30 + offset, highF: -14 + offset },
        { day: 'Tue', icon: 'partly-cloudy', lowF: -24 + offset, highF: -8 + offset },
        { day: 'Wed', icon: 'frigid', lowF: -28 + offset, highF: -12 + offset },
        { day: 'Thu', icon: 'frigid', lowF: -31 + offset, highF: -15 + offset },
        { day: 'Fri', icon: 'sun-flurries', lowF: -25 + offset, highF: -9 + offset, precipChance: 25 },
      ];
    },
    getTelemetry: (intensity) => {
      const windChill = intensity === 'severe' ? '-48°' : intensity === 'moderate' ? '-36°' : '-26°';
      const wind = intensity === 'severe' ? 14 : intensity === 'moderate' ? 9 : 6;
      const gust = intensity === 'severe' ? 21 : intensity === 'moderate' ? 14 : 9;
      return [
        {
          icon: 'thermometer',
          title: 'Wind Chill',
          value: windChill,
          subtitle: 'Frostbite risk in 10 min',
          detail: 'Sub-zero arctic inversion makes even a light drainage breeze feel biting.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Arctic Breeze',
          value: `${wind} mph`,
          subtitle: 'Dry polar air',
          detail: 'Light katabatic flow settling down across the interior valley.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 20,
          windDirLabel: '20° NNE',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: '6.0 mi',
          subtitle: 'Ice fog & diamond dust',
          detail: 'Suspended ice crystals catch low arctic light near the horizon.',
        },
        {
          icon: 'snowflake',
          title: 'Dew Point',
          value: intensity === 'severe' ? '-34°' : '-24°',
          subtitle: 'Bone-dry polar air',
          detail: 'Moisture instantly sublimates into sparkling airborne ice needles.',
        },
      ];
    },
  },

  // 7. HAIL (Dallas — Dark greenish-slate hail core with bouncing ice stones, rain, and storm flashes)
  hail: {
    id: 'hail',
    label: 'Hail',
    city: 'Dallas',
    icon: 'hail',
    audioProfile: 'hail',
    levelLabels: ['Small', 'Hail', 'Large'],
    intensityAriaLabel: 'Hailstone intensity',
    effectLabel: 'Hail Burst',
    pureEffectLabel: 'Hail',
    effectIcon: 'hail',
    effectButtonClass: 'bg-cyan-300/25 hover:bg-cyan-300/35 border border-cyan-100/40',
    rangeBarGradient: 'linear-gradient(90deg, #67E8F9 0%, #38BDF8 55%, #818CF8 100%)',
    palettes: {
      day: {
        zenith: [0.10, 0.17, 0.21],
        midSky: [0.18, 0.27, 0.30],
        horizon: [0.33, 0.43, 0.44],
        cloudLight: [0.58, 0.68, 0.70],
        cloudDark: [0.09, 0.14, 0.18],
        accentGlow: [0.76, 0.94, 0.96],
        particleRgb: [232, 246, 255],
        fallbackGradient: 'linear-gradient(180deg, #1A2B36 0%, #2E454D 55%, #546E70 100%)',
        cardBg: 'rgba(24, 42, 50, 0.54)',
        cardBgGpu: 'rgba(24, 42, 50, 0.38)',
        cardBorder: 'rgba(220, 244, 255, 0.24)',
        dockBg: 'rgba(18, 32, 40, 0.85)',
        dockBgGpu: 'rgba(18, 32, 40, 0.62)',
      },
      dusk: {
        zenith: [0.06, 0.10, 0.16],
        midSky: [0.14, 0.19, 0.26],
        horizon: [0.29, 0.31, 0.36],
        cloudLight: [0.44, 0.48, 0.54],
        cloudDark: [0.06, 0.09, 0.14],
        accentGlow: [0.74, 0.84, 0.94],
        particleRgb: [226, 240, 255],
        fallbackGradient: 'linear-gradient(180deg, #0F1A29 0%, #243042 55%, #4A4F5C 100%)',
        cardBg: 'rgba(22, 30, 44, 0.56)',
        cardBgGpu: 'rgba(22, 30, 44, 0.40)',
        cardBorder: 'rgba(218, 238, 255, 0.20)',
        dockBg: 'rgba(16, 24, 36, 0.86)',
        dockBgGpu: 'rgba(16, 24, 36, 0.64)',
      },
      night: {
        zenith: [0.024, 0.045, 0.08],
        midSky: [0.055, 0.095, 0.14],
        horizon: [0.105, 0.165, 0.22],
        cloudLight: [0.20, 0.28, 0.35],
        cloudDark: [0.025, 0.04, 0.07],
        accentGlow: [0.58, 0.86, 0.96],
        particleRgb: [216, 238, 255],
        fallbackGradient: 'linear-gradient(180deg, #060B14 0%, #0E1824 55%, #1B2A38 100%)',
        cardBg: 'rgba(12, 22, 34, 0.60)',
        cardBgGpu: 'rgba(12, 22, 34, 0.44)',
        cardBorder: 'rgba(204, 234, 255, 0.18)',
        dockBg: 'rgba(9, 17, 28, 0.88)',
        dockBgGpu: 'rgba(9, 17, 28, 0.66)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.96, 0.80 + s * 0.14),
        cloudSpeed: 1.18 * s,
        cloudDarkness: 0.68 + s * 0.16,
        sunStrength: 0,
        sunPos: [0.5, 0.8],
        rainbowStrength: 0,
        cycloneSwirl: 0.08,
        frostGlow: 0.12,
        snowDriftFog: 0,
        rainCount: Math.round(185 * s),
        rainSpeed: 980,
        rainSlant: 165,
        rainWidth: 1.0,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: Math.round(115 * s),
        hailSize: intensity === 'severe' ? 2.5 : intensity === 'moderate' ? 2.0 : 1.55,
        sleetCount: 0,
        frostSparkleCount: 0,
        windStreakCount: Math.round(10 * s),
        lightningMode: 'scattered',
        lightningIntervalSec: intensity === 'severe' ? 3.4 : intensity === 'moderate' ? 5.2 : 7.5,
        cardColliderMode: 'hail-bounce',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 64 : timeOfDay === 'dusk' ? 60 : 56;
      return {
        tempF,
        highF: 74,
        lowF: 53,
        conditionLabel:
          intensity === 'light' ? 'Small Hail' : intensity === 'moderate' ? 'Hail' : 'Large Hail',
        summaryText:
          'A deep hail-bearing updraft is dropping quarter-sized ice stones across North Texas with brisk downdraft gusts.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 64 : timeOfDay === 'dusk' ? 60 : 56;
      const pct = intensity === 'severe' ? '95%' : intensity === 'moderate' ? '85%' : '70%';
      return [
        { time: 'Now', icon: 'hail', tempF: t, badge: pct, isNow: true },
        { time: '4 PM', icon: 'hail', tempF: t - 1, badge: pct },
        { time: '5 PM', icon: 'strong-storm', tempF: t - 2, badge: '80%' },
        { time: '6 PM', icon: 'rain', tempF: t - 4, badge: '65%' },
        { time: '7:54', icon: 'sunset', tempF: t - 5, isEvent: true },
        { time: '8 PM', icon: 'cloudy', tempF: t - 6 },
        { time: '9 PM', icon: 'moon-cloudy', tempF: t - 7 },
        { time: '10 PM', icon: 'moon', tempF: t - 8 },
        { time: '11 PM', icon: 'moon', tempF: t - 9 },
        { time: '12 AM', icon: 'moon', tempF: t - 10 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'hail', lowF: 53, highF: 74, precipChance: 90, isToday: true },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 52, highF: 76 },
      { day: 'Fri', icon: 'sun', lowF: 55, highF: 80 },
      { day: 'Sat', icon: 'sun', lowF: 58, highF: 83 },
      { day: 'Sun', icon: 'isolated-thunder', lowF: 60, highF: 81, precipChance: 45 },
      { day: 'Mon', icon: 'hail', lowF: 56, highF: 75, precipChance: 75 },
      { day: 'Tue', icon: 'rain', lowF: 54, highF: 72, precipChance: 60 },
      { day: 'Wed', icon: 'partly-cloudy', lowF: 53, highF: 77 },
      { day: 'Thu', icon: 'sun', lowF: 56, highF: 82 },
      { day: 'Fri', icon: 'sun', lowF: 59, highF: 85 },
    ],
    getTelemetry: (intensity) => {
      const size = intensity === 'severe' ? '1.5″ · Ping Pong' : intensity === 'moderate' ? '1.0″ · Quarter' : '0.5″ · Pea';
      const wind = intensity === 'severe' ? 38 : intensity === 'moderate' ? 28 : 20;
      const gust = intensity === 'severe' ? 56 : intensity === 'moderate' ? 42 : 30;
      return [
        {
          icon: 'snowflake',
          title: 'Hail Size',
          value: size,
          subtitle: 'High-reflectivity core',
          detail: 'Move vehicles under shelter as dense hailstones rebound across hard surfaces.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Downdraft Wind',
          value: `${wind} mph`,
          subtitle: 'Cold core outflow',
          detail: 'Hail-cooled air rushes outward ahead of the storm shaft.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 300,
          windDirLabel: '300° WNW',
        },
        {
          icon: 'droplets',
          title: 'Precipitation',
          value: intensity === 'severe' ? '0.95″' : '0.58″',
          subtitle: 'Rain & hail liquid eq.',
          detail: 'Rapid ice accumulation whitening lawns and roofs in minutes.',
        },
        {
          icon: 'zap',
          title: 'Storm Core',
          value: '64 dBZ',
          subtitle: 'Moving ENE at 28 mph',
          detail: 'Elevated hail core aloft producing green-tinted sky scatter.',
        },
      ];
    },
  },

  // 8. FLURRIES (Burlington — Soft cool winter overcast with light, lazily drifting snowflakes)
  flurries: {
    id: 'flurries',
    label: 'Flurries',
    city: 'Burlington',
    icon: 'flurries',
    audioProfile: 'flurries',
    levelLabels: ['Passing', 'Flurries', 'Steady'],
    intensityAriaLabel: 'Flurry density',
    effectLabel: 'Flurry Drift',
    pureEffectLabel: 'Flurry',
    effectIcon: 'snowflake',
    effectButtonClass: 'bg-sky-200/20 hover:bg-sky-200/30 border border-sky-100/35',
    rangeBarGradient: 'linear-gradient(90deg, #93C5FD 0%, #BAE6FD 55%, #F0F9FF 100%)',
    palettes: {
      day: {
        zenith: [0.34, 0.44, 0.56],
        midSky: [0.47, 0.56, 0.67],
        horizon: [0.64, 0.71, 0.80],
        cloudLight: [0.86, 0.90, 0.96],
        cloudDark: [0.38, 0.46, 0.58],
        accentGlow: [0.90, 0.95, 1.0],
        particleRgb: [244, 249, 255],
        fallbackGradient: 'linear-gradient(180deg, #57708F 0%, #788FAB 55%, #A3B5CC 100%)',
        cardBg: 'rgba(54, 70, 92, 0.46)',
        cardBgGpu: 'rgba(54, 70, 92, 0.30)',
        cardBorder: 'rgba(235, 245, 255, 0.26)',
        dockBg: 'rgba(40, 54, 74, 0.80)',
        dockBgGpu: 'rgba(40, 54, 74, 0.56)',
      },
      dusk: {
        zenith: [0.14, 0.20, 0.34],
        midSky: [0.27, 0.32, 0.48],
        horizon: [0.48, 0.48, 0.62],
        cloudLight: [0.68, 0.68, 0.80],
        cloudDark: [0.18, 0.22, 0.35],
        accentGlow: [0.80, 0.82, 0.96],
        particleRgb: [238, 244, 255],
        fallbackGradient: 'linear-gradient(180deg, #243357 0%, #45527A 55%, #7A7A9E 100%)',
        cardBg: 'rgba(34, 42, 68, 0.52)',
        cardBgGpu: 'rgba(34, 42, 68, 0.36)',
        cardBorder: 'rgba(228, 238, 255, 0.22)',
        dockBg: 'rgba(26, 33, 56, 0.84)',
        dockBgGpu: 'rgba(26, 33, 56, 0.60)',
      },
      night: {
        zenith: [0.055, 0.085, 0.16],
        midSky: [0.105, 0.155, 0.25],
        horizon: [0.18, 0.24, 0.35],
        cloudLight: [0.32, 0.39, 0.52],
        cloudDark: [0.06, 0.09, 0.16],
        accentGlow: [0.68, 0.80, 0.96],
        particleRgb: [228, 240, 255],
        fallbackGradient: 'linear-gradient(180deg, #0E1629 0%, #1B2740 55%, #2E3D59 100%)',
        cardBg: 'rgba(18, 28, 46, 0.56)',
        cardBgGpu: 'rgba(18, 28, 46, 0.40)',
        cardBorder: 'rgba(214, 232, 255, 0.18)',
        dockBg: 'rgba(13, 22, 38, 0.86)',
        dockBgGpu: 'rgba(13, 22, 38, 0.62)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.88, 0.64 + s * 0.14),
        cloudSpeed: 0.34 * s,
        cloudDarkness: 0.20 + s * 0.08,
        sunStrength: 0,
        sunPos: [0.6, 0.72],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0.24,
        snowDriftFog: 0.08,
        rainCount: 0,
        rainSpeed: 0,
        rainSlant: 0,
        rainWidth: 0,
        snowCount: Math.round(85 * s),
        snowSize: 2.6,
        snowSpeedY: 48,
        snowWindX: 16,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: Math.round(14 * s),
        windStreakCount: 0,
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'snow-cap',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 29 : timeOfDay === 'dusk' ? 25 : 21;
      return {
        tempF,
        highF: 31,
        lowF: 18,
        conditionLabel:
          intensity === 'light'
            ? 'Passing Flurries'
            : intensity === 'moderate'
              ? 'Flurries'
              : 'Steady Flurries',
        summaryText:
          'Light snow flurries are drifting down off Lake Champlain with little to no accumulation expected.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 29 : timeOfDay === 'dusk' ? 25 : 21;
      const pct = intensity === 'severe' ? '55%' : intensity === 'moderate' ? '40%' : '25%';
      return [
        { time: 'Now', icon: 'flurries', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'flurries', tempF: t + 1, badge: pct },
        { time: '3 PM', icon: 'flurries', tempF: t, badge: '35%' },
        { time: '4:28', icon: 'sunset', tempF: t - 2, isEvent: true },
        { time: '5 PM', icon: 'cloudy', tempF: t - 3 },
        { time: '6 PM', icon: 'flurries', tempF: t - 4, badge: '30%' },
        { time: '7 PM', icon: 'cloudy', tempF: t - 5 },
        { time: '8 PM', icon: 'moon-cloudy', tempF: t - 6 },
        { time: '9 PM', icon: 'moon-cloudy', tempF: t - 7 },
        { time: '10 PM', icon: 'moon', tempF: t - 8 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'flurries', lowF: 18, highF: 31, precipChance: 40, isToday: true },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 15, highF: 28 },
      { day: 'Fri', icon: 'snow', lowF: 19, highF: 30, precipChance: 80 },
      { day: 'Sat', icon: 'flurries', lowF: 14, highF: 26, precipChance: 35 },
      { day: 'Sun', icon: 'sun', lowF: 11, highF: 29 },
      { day: 'Mon', icon: 'partly-cloudy', lowF: 16, highF: 33 },
      { day: 'Tue', icon: 'flurries', lowF: 20, highF: 32, precipChance: 45 },
      { day: 'Wed', icon: 'cloudy', lowF: 18, highF: 30 },
      { day: 'Thu', icon: 'snow', lowF: 17, highF: 28, precipChance: 70 },
      { day: 'Fri', icon: 'partly-cloudy', lowF: 13, highF: 27 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 12 : intensity === 'moderate' ? 8 : 5;
      const gust = intensity === 'severe' ? 19 : intensity === 'moderate' ? 14 : 9;
      return [
        {
          icon: 'snowflake',
          title: 'Snowfall',
          value: intensity === 'severe' ? '0.4″' : 'Trace',
          subtitle: 'Light dusting possible',
          detail: 'Dry powdery flakes flutter lightly without sticking to treated roads.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Wind',
          value: `${wind} mph`,
          subtitle: 'Crisp lake breeze',
          detail: 'Gentle northwesterly breeze carries thin lake-effect snow ribbons inland.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 315,
          windDirLabel: '315° NW',
        },
        {
          icon: 'thermometer',
          title: 'Feels Like',
          value: '21°',
          subtitle: 'Crisp winter air',
          detail: 'Light winds keep the afternoon chill mild for northern Vermont.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: '7.5 mi',
          subtitle: 'Clear between bursts',
          detail: 'Green Mountain ridges remain faintly visible through light flurries.',
        },
      ];
    },
  },

  // 9. SLEET (Boston — Cold steel-grey coastal winter sky with angled ice pellets pinging off glass rims)
  sleet: {
    id: 'sleet',
    label: 'Sleet',
    city: 'Boston',
    icon: 'sleet',
    audioProfile: 'sleet',
    levelLabels: ['Light', 'Sleet', 'Heavy'],
    intensityAriaLabel: 'Sleet intensity',
    effectLabel: 'Ice Pellet Burst',
    pureEffectLabel: 'Pellets',
    effectIcon: 'hail',
    effectButtonClass: 'bg-sky-300/20 hover:bg-sky-300/30 border border-sky-100/35',
    rangeBarGradient: 'linear-gradient(90deg, #60A5FA 0%, #93C5FD 55%, #E0F2FE 100%)',
    palettes: {
      day: {
        zenith: [0.24, 0.31, 0.39],
        midSky: [0.36, 0.42, 0.50],
        horizon: [0.53, 0.58, 0.65],
        cloudLight: [0.74, 0.79, 0.85],
        cloudDark: [0.26, 0.32, 0.40],
        accentGlow: [0.80, 0.90, 0.98],
        particleRgb: [228, 242, 255],
        fallbackGradient: 'linear-gradient(180deg, #3D4F63 0%, #5C6B80 55%, #8794A6 100%)',
        cardBg: 'rgba(42, 54, 70, 0.50)',
        cardBgGpu: 'rgba(42, 54, 70, 0.34)',
        cardBorder: 'rgba(222, 240, 255, 0.25)',
        dockBg: 'rgba(30, 40, 56, 0.82)',
        dockBgGpu: 'rgba(30, 40, 56, 0.58)',
      },
      dusk: {
        zenith: [0.11, 0.16, 0.25],
        midSky: [0.21, 0.26, 0.37],
        horizon: [0.39, 0.42, 0.52],
        cloudLight: [0.56, 0.59, 0.69],
        cloudDark: [0.13, 0.17, 0.25],
        accentGlow: [0.72, 0.82, 0.94],
        particleRgb: [220, 236, 252],
        fallbackGradient: 'linear-gradient(180deg, #1C2940 0%, #36425E 55%, #636B85 100%)',
        cardBg: 'rgba(28, 38, 56, 0.54)',
        cardBgGpu: 'rgba(28, 38, 56, 0.38)',
        cardBorder: 'rgba(216, 234, 252, 0.20)',
        dockBg: 'rgba(20, 29, 45, 0.85)',
        dockBgGpu: 'rgba(20, 29, 45, 0.62)',
      },
      night: {
        zenith: [0.04, 0.07, 0.125],
        midSky: [0.085, 0.125, 0.195],
        horizon: [0.145, 0.195, 0.275],
        cloudLight: [0.26, 0.33, 0.43],
        cloudDark: [0.045, 0.07, 0.12],
        accentGlow: [0.62, 0.80, 0.96],
        particleRgb: [212, 234, 255],
        fallbackGradient: 'linear-gradient(180deg, #0A1220 0%, #162032 55%, #253246 100%)',
        cardBg: 'rgba(15, 24, 38, 0.58)',
        cardBgGpu: 'rgba(15, 24, 38, 0.42)',
        cardBorder: 'rgba(206, 230, 255, 0.18)',
        dockBg: 'rgba(11, 19, 32, 0.86)',
        dockBgGpu: 'rgba(11, 19, 32, 0.64)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.95, 0.78 + s * 0.13),
        cloudSpeed: 0.78 * s,
        cloudDarkness: 0.38 + s * 0.14,
        sunStrength: 0,
        sunPos: [0.5, 0.8],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0.32,
        snowDriftFog: 0.12,
        rainCount: Math.round(55 * s),
        rainSpeed: 680,
        rainSlant: 155,
        rainWidth: 1.0,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: Math.round(210 * s),
        frostSparkleCount: 0,
        windStreakCount: Math.round(8 * s),
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'hail-bounce',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 31 : timeOfDay === 'dusk' ? 30 : 28;
      return {
        tempF,
        highF: 33,
        lowF: 26,
        conditionLabel:
          intensity === 'light' ? 'Light Sleet' : intensity === 'moderate' ? 'Sleet' : 'Heavy Sleet',
        summaryText:
          'Crisp ice pellets are pinging across Back Bay sidewalks as cold northeast air undercuts a warm layer aloft.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 31 : timeOfDay === 'dusk' ? 30 : 28;
      const pct = intensity === 'severe' ? '95%' : intensity === 'moderate' ? '85%' : '70%';
      return [
        { time: 'Now', icon: 'sleet', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'sleet', tempF: t, badge: pct },
        { time: '3 PM', icon: 'sleet', tempF: t - 1, badge: '80%' },
        { time: '4:39', icon: 'sunset', tempF: t - 1, isEvent: true },
        { time: '5 PM', icon: 'wintry-mix', tempF: t - 2, badge: '75%' },
        { time: '6 PM', icon: 'snow', tempF: t - 2, badge: '70%' },
        { time: '7 PM', icon: 'snow', tempF: t - 3, badge: '60%' },
        { time: '8 PM', icon: 'flurries', tempF: t - 4, badge: '40%' },
        { time: '9 PM', icon: 'cloudy', tempF: t - 4 },
        { time: '10 PM', icon: 'moon-cloudy', tempF: t - 5 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'sleet', lowF: 26, highF: 33, precipChance: 90, isToday: true },
      { day: 'Thu', icon: 'flurries', lowF: 22, highF: 31, precipChance: 35 },
      { day: 'Fri', icon: 'partly-cloudy', lowF: 20, highF: 34 },
      { day: 'Sat', icon: 'sun', lowF: 23, highF: 38 },
      { day: 'Sun', icon: 'rain', lowF: 32, highF: 43, precipChance: 75 },
      { day: 'Mon', icon: 'sleet', lowF: 27, highF: 34, precipChance: 80 },
      { day: 'Tue', icon: 'snow', lowF: 24, highF: 31, precipChance: 70 },
      { day: 'Wed', icon: 'partly-cloudy', lowF: 19, highF: 32 },
      { day: 'Thu', icon: 'sun', lowF: 22, highF: 36 },
      { day: 'Fri', icon: 'cloudy', lowF: 26, highF: 37 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 24 : intensity === 'moderate' ? 18 : 12;
      const gust = intensity === 'severe' ? 37 : intensity === 'moderate' ? 28 : 19;
      return [
        {
          icon: 'snowflake',
          title: 'Ice Pellets',
          value: intensity === 'severe' ? '0.6″' : '0.3″',
          subtitle: 'Crunch slush & pellets',
          detail: 'Refrozen raindrops bounce sharply off windshields and rapidly coat untreated bridges.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Nor’easter Wind',
          value: `${wind} mph`,
          subtitle: 'Biting harbor gusts',
          detail: 'Raw northeasterly gusts drive sleet diagonally off Massachusetts Bay.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 45,
          windDirLabel: '45° NE',
        },
        {
          icon: 'thermometer',
          title: 'Feels Like',
          value: '19°',
          subtitle: 'Raw coastal chill',
          detail: 'Sub-freezing surface air locks below a shallow warm nose at 3,500 ft.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: intensity === 'severe' ? '2.0 mi' : '3.5 mi',
          subtitle: 'Hazy sleet curtain',
          detail: 'Dense ice pellets blur the Boston Harbor skyline.',
        },
      ];
    },
  },

  // 10. SNOW (Zurich — Serene Alpine winter snowfall with lush multi-depth bokeh flakes)
  snow: {
    id: 'snow',
    label: 'Snow',
    city: 'Zurich',
    icon: 'snow',
    audioProfile: 'snow',
    levelLabels: ['Light', 'Snow', 'Heavy'],
    intensityAriaLabel: 'Snowfall intensity',
    effectLabel: 'Snow Squall',
    pureEffectLabel: 'Squall',
    effectIcon: 'snowflake',
    effectButtonClass: 'bg-sky-200/25 hover:bg-sky-200/35 border border-white/40',
    rangeBarGradient: 'linear-gradient(90deg, #93C5FD 0%, #E0F2FE 55%, #FFFFFF 100%)',
    palettes: {
      day: {
        zenith: [0.32, 0.42, 0.54],
        midSky: [0.46, 0.55, 0.66],
        horizon: [0.68, 0.74, 0.82],
        cloudLight: [0.90, 0.94, 0.98],
        cloudDark: [0.38, 0.46, 0.57],
        accentGlow: [0.94, 0.97, 1.0],
        particleRgb: [250, 253, 255],
        fallbackGradient: 'linear-gradient(180deg, #526B8A 0%, #758CA8 55%, #ADBCD1 100%)',
        cardBg: 'rgba(54, 68, 88, 0.46)',
        cardBgGpu: 'rgba(54, 68, 88, 0.30)',
        cardBorder: 'rgba(242, 248, 255, 0.28)',
        dockBg: 'rgba(38, 52, 70, 0.80)',
        dockBgGpu: 'rgba(38, 52, 70, 0.56)',
      },
      dusk: {
        zenith: [0.13, 0.19, 0.33],
        midSky: [0.26, 0.32, 0.48],
        horizon: [0.50, 0.52, 0.66],
        cloudLight: [0.74, 0.76, 0.88],
        cloudDark: [0.18, 0.22, 0.36],
        accentGlow: [0.84, 0.88, 1.0],
        particleRgb: [244, 248, 255],
        fallbackGradient: 'linear-gradient(180deg, #213054 0%, #42527A 55%, #8085A8 100%)',
        cardBg: 'rgba(32, 42, 66, 0.52)',
        cardBgGpu: 'rgba(32, 42, 66, 0.36)',
        cardBorder: 'rgba(232, 240, 255, 0.24)',
        dockBg: 'rgba(24, 32, 54, 0.84)',
        dockBgGpu: 'rgba(24, 32, 54, 0.60)',
      },
      night: {
        zenith: [0.05, 0.085, 0.16],
        midSky: [0.105, 0.155, 0.26],
        horizon: [0.19, 0.26, 0.38],
        cloudLight: [0.36, 0.43, 0.56],
        cloudDark: [0.06, 0.095, 0.17],
        accentGlow: [0.76, 0.86, 1.0],
        particleRgb: [238, 246, 255],
        fallbackGradient: 'linear-gradient(180deg, #0D1629 0%, #1B2742 55%, #304261 100%)',
        cardBg: 'rgba(18, 28, 48, 0.56)',
        cardBgGpu: 'rgba(18, 28, 48, 0.40)',
        cardBorder: 'rgba(220, 236, 255, 0.20)',
        dockBg: 'rgba(13, 21, 38, 0.86)',
        dockBgGpu: 'rgba(13, 21, 38, 0.62)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.95, 0.78 + s * 0.13),
        cloudSpeed: 0.42 * s,
        cloudDarkness: 0.22 + s * 0.10,
        sunStrength: 0,
        sunPos: [0.55, 0.75],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0.30,
        snowDriftFog: 0.22,
        rainCount: 0,
        rainSpeed: 0,
        rainSlant: 0,
        rainWidth: 0,
        snowCount: Math.round(220 * s),
        snowSize: 3.8,
        snowSpeedY: 72,
        snowWindX: 26,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: Math.round(18 * s),
        windStreakCount: 0,
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'snow-cap',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 27 : timeOfDay === 'dusk' ? 24 : 21;
      return {
        tempF,
        highF: 29,
        lowF: 19,
        conditionLabel:
          intensity === 'light' ? 'Light Snow' : intensity === 'moderate' ? 'Snow' : 'Heavy Snow',
        summaryText:
          'Steady Alpine snow is blanketing Zurich’s rooftops and Limmat promenades in hushed, powdery layers.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 27 : timeOfDay === 'dusk' ? 24 : 21;
      const pct = intensity === 'severe' ? '100%' : intensity === 'moderate' ? '90%' : '75%';
      return [
        { time: 'Now', icon: 'snow', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'snow', tempF: t, badge: pct },
        { time: '3 PM', icon: 'snow', tempF: t - 1, badge: '85%' },
        { time: '4:44', icon: 'sunset', tempF: t - 1, isEvent: true },
        { time: '5 PM', icon: 'snow', tempF: t - 2, badge: '80%' },
        { time: '6 PM', icon: 'snow', tempF: t - 3, badge: '70%' },
        { time: '7 PM', icon: 'flurries', tempF: t - 4, badge: '50%' },
        { time: '8 PM', icon: 'flurries', tempF: t - 5, badge: '35%' },
        { time: '9 PM', icon: 'cloudy', tempF: t - 5 },
        { time: '10 PM', icon: 'moon-cloudy', tempF: t - 6 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'snow', lowF: 19, highF: 29, precipChance: 95, isToday: true },
      { day: 'Thu', icon: 'flurries', lowF: 17, highF: 27, precipChance: 45 },
      { day: 'Fri', icon: 'sun-flurries', lowF: 15, highF: 28, precipChance: 30 },
      { day: 'Sat', icon: 'sun', lowF: 14, highF: 30 },
      { day: 'Sun', icon: 'partly-cloudy', lowF: 18, highF: 33 },
      { day: 'Mon', icon: 'snow', lowF: 21, highF: 30, precipChance: 85 },
      { day: 'Tue', icon: 'snow', lowF: 20, highF: 28, precipChance: 80 },
      { day: 'Wed', icon: 'cloudy', lowF: 16, highF: 27 },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 15, highF: 31 },
      { day: 'Fri', icon: 'sun', lowF: 18, highF: 34 },
    ],
    getTelemetry: (intensity) => {
      const accum = intensity === 'severe' ? '7.5″' : intensity === 'moderate' ? '4.5″' : '2.0″';
      const wind = intensity === 'severe' ? 14 : intensity === 'moderate' ? 9 : 6;
      const gust = intensity === 'severe' ? 22 : intensity === 'moderate' ? 15 : 10;
      return [
        {
          icon: 'snowflake',
          title: 'Snowfall',
          value: accum,
          subtitle: 'Expected by midnight',
          detail: 'Light fluffy dendrites piling steadily across Lake Zurich and the foothills.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Wind',
          value: `${wind} mph`,
          subtitle: 'Gentle alpine drift',
          detail: 'Soft northeasterly Bise breeze causes gentle drifting over rooftops.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 55,
          windDirLabel: '55° NE',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: intensity === 'severe' ? '0.8 mi' : '1.8 mi',
          subtitle: 'Soft snow curtain',
          detail: 'Distant Uetliberg ridge disappears into a peaceful veil of snow.',
        },
        {
          icon: 'thermometer',
          title: 'Feels Like',
          value: '18°',
          subtitle: 'Crisp winter hush',
          detail: 'Fresh powder muffles city sound as temperatures hold steady below freezing.',
        },
      ];
    },
  },

  // 11. SUN FLURRIES (Aspen — Bright crisp cerulean alpine sky with sparkling sunlit snowflakes & sundog prism)
  'sun-flurries': {
    id: 'sun-flurries',
    label: 'Sun Flurries',
    city: 'Aspen',
    icon: 'sun-flurries',
    audioProfile: 'sun-flurries',
    levelLabels: ['Light', 'Sun Flurries', 'Sparkling'],
    intensityAriaLabel: 'Sun flurry intensity',
    effectLabel: 'Sunlit Flurry',
    pureEffectLabel: 'Sparkle',
    effectIcon: 'sun',
    effectButtonClass: 'bg-sky-300/25 hover:bg-sky-300/35 border border-amber-100/45',
    rangeBarGradient: 'linear-gradient(90deg, #38BDF8 0%, #BAE6FD 55%, #FDE047 100%)',
    palettes: {
      day: {
        zenith: [0.14, 0.44, 0.78],
        midSky: [0.28, 0.59, 0.88],
        horizon: [0.68, 0.84, 0.96],
        cloudLight: [0.98, 0.99, 1.0],
        cloudDark: [0.48, 0.62, 0.78],
        accentGlow: [1.0, 0.96, 0.82],
        particleRgb: [252, 253, 255],
        fallbackGradient: 'linear-gradient(180deg, #2470C7 0%, #4796E0 55%, #ADD6F5 100%)',
        cardBg: 'rgba(32, 86, 146, 0.44)',
        cardBgGpu: 'rgba(32, 86, 146, 0.28)',
        cardBorder: 'rgba(244, 250, 255, 0.30)',
        dockBg: 'rgba(22, 64, 114, 0.80)',
        dockBgGpu: 'rgba(22, 64, 114, 0.56)',
      },
      dusk: {
        zenith: [0.14, 0.24, 0.48],
        midSky: [0.38, 0.40, 0.62],
        horizon: [0.84, 0.62, 0.56],
        cloudLight: [0.96, 0.80, 0.74],
        cloudDark: [0.24, 0.26, 0.44],
        accentGlow: [1.0, 0.80, 0.62],
        particleRgb: [255, 244, 236],
        fallbackGradient: 'linear-gradient(180deg, #243D7A 0%, #61669E 55%, #D69E8F 100%)',
        cardBg: 'rgba(54, 48, 82, 0.48)',
        cardBgGpu: 'rgba(54, 48, 82, 0.34)',
        cardBorder: 'rgba(255, 238, 232, 0.25)',
        dockBg: 'rgba(40, 36, 66, 0.82)',
        dockBgGpu: 'rgba(40, 36, 66, 0.58)',
      },
      night: {
        zenith: [0.04, 0.10, 0.22],
        midSky: [0.09, 0.18, 0.34],
        horizon: [0.18, 0.29, 0.46],
        cloudLight: [0.38, 0.49, 0.66],
        cloudDark: [0.06, 0.10, 0.20],
        accentGlow: [0.78, 0.90, 1.0],
        particleRgb: [236, 246, 255],
        fallbackGradient: 'linear-gradient(180deg, #0A1A38 0%, #172E57 55%, #2E4A75 100%)',
        cardBg: 'rgba(18, 34, 62, 0.56)',
        cardBgGpu: 'rgba(18, 34, 62, 0.40)',
        cardBorder: 'rgba(222, 240, 255, 0.20)',
        dockBg: 'rgba(12, 26, 48, 0.85)',
        dockBgGpu: 'rgba(12, 26, 48, 0.62)',
      },
    },
    getVisualConfig: (intensity, timeOfDay) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.55, 0.28 + s * 0.14),
        cloudSpeed: 0.44 * s,
        cloudDarkness: 0.10,
        sunStrength: timeOfDay === 'night' ? 0 : timeOfDay === 'dusk' ? 0.56 : 0.82,
        sunPos: [0.76, timeOfDay === 'dusk' ? 0.24 : 0.74],
        rainbowStrength: timeOfDay === 'day' ? 0.22 : 0,
        cycloneSwirl: 0,
        frostGlow: 0.36,
        snowDriftFog: 0.08,
        rainCount: 0,
        rainSpeed: 0,
        rainSlant: 0,
        rainWidth: 0,
        snowCount: Math.round(95 * s),
        snowSize: 2.8,
        snowSpeedY: 52,
        snowWindX: 22,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: Math.round(35 * s),
        windStreakCount: 0,
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'snow-cap',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 26 : timeOfDay === 'dusk' ? 21 : 14;
      return {
        tempF,
        highF: 29,
        lowF: 11,
        conditionLabel:
          intensity === 'light'
            ? 'Light Sun Flurries'
            : intensity === 'moderate'
              ? 'Sun Flurries'
              : 'Sparkling Flurries',
        summaryText:
          'Bright high-altitude sunshine illuminates crystalline flurries drifting off Aspen Mountain with faint sundog halos.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 26 : timeOfDay === 'dusk' ? 21 : 14;
      const pct = intensity === 'severe' ? '45%' : intensity === 'moderate' ? '30%' : '20%';
      return [
        { time: 'Now', icon: 'sun-flurries', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'sun-flurries', tempF: t + 2, badge: pct },
        { time: '3 PM', icon: 'sun-flurries', tempF: t + 1, badge: '25%' },
        { time: '4 PM', icon: 'partly-cloudy', tempF: t - 1 },
        { time: '5:08', icon: 'sunset', tempF: t - 4, isEvent: true },
        { time: '6 PM', icon: 'moon-cloudy', tempF: t - 6 },
        { time: '7 PM', icon: 'moon', tempF: t - 8 },
        { time: '8 PM', icon: 'moon', tempF: t - 10 },
        { time: '9 PM', icon: 'moon', tempF: t - 11 },
        { time: '10 PM', icon: 'moon', tempF: t - 12 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'sun-flurries', lowF: 11, highF: 29, precipChance: 35, isToday: true },
      { day: 'Thu', icon: 'sun', lowF: 9, highF: 32 },
      { day: 'Fri', icon: 'sun-flurries', lowF: 12, highF: 30, precipChance: 30 },
      { day: 'Sat', icon: 'snow', lowF: 15, highF: 26, precipChance: 80 },
      { day: 'Sun', icon: 'snow', lowF: 12, highF: 24, precipChance: 75 },
      { day: 'Mon', icon: 'sun-flurries', lowF: 8, highF: 27, precipChance: 30 },
      { day: 'Tue', icon: 'sun', lowF: 10, highF: 33 },
      { day: 'Wed', icon: 'partly-cloudy', lowF: 14, highF: 34 },
      { day: 'Thu', icon: 'flurries', lowF: 13, highF: 28, precipChance: 40 },
      { day: 'Fri', icon: 'sun', lowF: 11, highF: 31 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 14 : intensity === 'moderate' ? 10 : 6;
      const gust = intensity === 'severe' ? 22 : intensity === 'moderate' ? 16 : 10;
      return [
        {
          icon: 'sun',
          title: 'Alpine UV & Glare',
          value: 'Moderate · 5',
          subtitle: 'High snow reflection',
          detail: 'Crisp mountain sunlight refracts off airborne snow plates, creating sparkling prisms.',
          testId: 'extended-primary-readout',
          meterPct: 50,
          meterGradient: 'linear-gradient(90deg, #38BDF8 0%, #7DD3FC 45%, #FACC15 100%)',
        },
        {
          icon: 'wind',
          title: 'Ridge Breeze',
          value: `${wind} mph`,
          subtitle: 'Spindrift off peaks',
          detail: 'Light westerly crest flow shakes crystalline flakes into sunlit blue sky.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 270,
          windDirLabel: '270° W',
        },
        {
          icon: 'snowflake',
          title: 'Snow Quality',
          value: 'Champagne',
          subtitle: 'Dry alpine powder',
          detail: 'Low humidity keeps snow crystals light, sparkling, and non-sticky.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: '10 mi',
          subtitle: 'Crystal clear peaks',
          detail: 'Unobstructed views across the Elk Mountains through sunlit flurries.',
        },
      ];
    },
  },

  // 12. WINTRY MIX (Toronto — Slushy raw Great Lakes storm mixing rain streaks, wet snow, and sleet simultaneously)
  'wintry-mix': {
    id: 'wintry-mix',
    label: 'Wintry Mix',
    city: 'Toronto',
    icon: 'wintry-mix',
    audioProfile: 'wintry-mix',
    levelLabels: ['Light', 'Wintry Mix', 'Heavy'],
    intensityAriaLabel: 'Wintry mix intensity',
    effectLabel: 'Mixed Squall',
    pureEffectLabel: 'Squall',
    effectIcon: 'snowflake',
    effectButtonClass: 'bg-sky-300/20 hover:bg-sky-300/30 border border-sky-100/35',
    rangeBarGradient: 'linear-gradient(90deg, #60A5FA 0%, #93C5FD 50%, #E0F2FE 100%)',
    palettes: {
      day: {
        zenith: [0.24, 0.31, 0.40],
        midSky: [0.36, 0.43, 0.51],
        horizon: [0.54, 0.59, 0.66],
        cloudLight: [0.76, 0.81, 0.87],
        cloudDark: [0.27, 0.33, 0.41],
        accentGlow: [0.84, 0.90, 0.96],
        particleRgb: [232, 243, 255],
        fallbackGradient: 'linear-gradient(180deg, #3D4F66 0%, #5C6E82 55%, #8A96A8 100%)',
        cardBg: 'rgba(42, 54, 70, 0.50)',
        cardBgGpu: 'rgba(42, 54, 70, 0.34)',
        cardBorder: 'rgba(226, 240, 255, 0.24)',
        dockBg: 'rgba(30, 41, 56, 0.82)',
        dockBgGpu: 'rgba(30, 41, 56, 0.58)',
      },
      dusk: {
        zenith: [0.11, 0.16, 0.25],
        midSky: [0.22, 0.27, 0.38],
        horizon: [0.40, 0.43, 0.53],
        cloudLight: [0.58, 0.61, 0.72],
        cloudDark: [0.13, 0.17, 0.26],
        accentGlow: [0.76, 0.84, 0.96],
        particleRgb: [224, 238, 252],
        fallbackGradient: 'linear-gradient(180deg, #1C2940 0%, #384561 55%, #666E87 100%)',
        cardBg: 'rgba(28, 38, 56, 0.54)',
        cardBgGpu: 'rgba(28, 38, 56, 0.38)',
        cardBorder: 'rgba(218, 236, 252, 0.20)',
        dockBg: 'rgba(20, 29, 46, 0.85)',
        dockBgGpu: 'rgba(20, 29, 46, 0.62)',
      },
      night: {
        zenith: [0.042, 0.07, 0.13],
        midSky: [0.088, 0.13, 0.205],
        horizon: [0.155, 0.21, 0.295],
        cloudLight: [0.28, 0.35, 0.45],
        cloudDark: [0.048, 0.072, 0.125],
        accentGlow: [0.66, 0.82, 0.96],
        particleRgb: [216, 236, 255],
        fallbackGradient: 'linear-gradient(180deg, #0B1221 0%, #162134 55%, #27364B 100%)',
        cardBg: 'rgba(15, 25, 40, 0.58)',
        cardBgGpu: 'rgba(15, 25, 40, 0.42)',
        cardBorder: 'rgba(208, 230, 255, 0.18)',
        dockBg: 'rgba(11, 19, 32, 0.86)',
        dockBgGpu: 'rgba(11, 19, 32, 0.64)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.96, 0.82 + s * 0.12),
        cloudSpeed: 0.72 * s,
        cloudDarkness: 0.36 + s * 0.14,
        sunStrength: 0,
        sunPos: [0.5, 0.8],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0.24,
        snowDriftFog: 0.16,
        rainCount: Math.round(115 * s),
        rainSpeed: 710,
        rainSlant: 118,
        rainWidth: 1.1,
        snowCount: Math.round(95 * s),
        snowSize: 3.4,
        snowSpeedY: 82,
        snowWindX: 54,
        hailCount: 0,
        hailSize: 0,
        sleetCount: Math.round(65 * s),
        frostSparkleCount: 0,
        windStreakCount: Math.round(6 * s),
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'rain-splash',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 33 : timeOfDay === 'dusk' ? 32 : 30;
      return {
        tempF,
        highF: 35,
        lowF: 28,
        conditionLabel:
          intensity === 'light'
            ? 'Light Wintry Mix'
            : intensity === 'moderate'
              ? 'Wintry Mix'
              : 'Heavy Wintry Mix',
        summaryText:
          'A slushy mix of wet snowflakes, cold rain, and occasional sleet pellets is sweeping off Lake Ontario.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 33 : timeOfDay === 'dusk' ? 32 : 30;
      const pct = intensity === 'severe' ? '95%' : intensity === 'moderate' ? '85%' : '75%';
      return [
        { time: 'Now', icon: 'wintry-mix', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'wintry-mix', tempF: t, badge: pct },
        { time: '3 PM', icon: 'sleet', tempF: t - 1, badge: '80%' },
        { time: '4:56', icon: 'sunset', tempF: t - 1, isEvent: true },
        { time: '5 PM', icon: 'wintry-mix', tempF: t - 2, badge: '75%' },
        { time: '6 PM', icon: 'snow', tempF: t - 2, badge: '70%' },
        { time: '7 PM', icon: 'snow', tempF: t - 3, badge: '60%' },
        { time: '8 PM', icon: 'flurries', tempF: t - 4, badge: '45%' },
        { time: '9 PM', icon: 'cloudy', tempF: t - 5 },
        { time: '10 PM', icon: 'moon-cloudy', tempF: t - 5 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'wintry-mix', lowF: 28, highF: 35, precipChance: 90, isToday: true },
      { day: 'Thu', icon: 'snow', lowF: 22, highF: 30, precipChance: 75 },
      { day: 'Fri', icon: 'partly-cloudy', lowF: 18, highF: 29 },
      { day: 'Sat', icon: 'sun', lowF: 20, highF: 33 },
      { day: 'Sun', icon: 'wintry-mix', lowF: 29, highF: 36, precipChance: 80 },
      { day: 'Mon', icon: 'rain', lowF: 33, highF: 41, precipChance: 70 },
      { day: 'Tue', icon: 'cloudy', lowF: 28, highF: 36 },
      { day: 'Wed', icon: 'flurries', lowF: 21, highF: 30, precipChance: 40 },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 19, highF: 31 },
      { day: 'Fri', icon: 'sun', lowF: 22, highF: 35 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 22 : intensity === 'moderate' ? 16 : 11;
      const gust = intensity === 'severe' ? 34 : intensity === 'moderate' ? 25 : 18;
      return [
        {
          icon: 'droplets',
          title: 'Mixed Precip',
          value: intensity === 'severe' ? '0.42″' : '0.24″',
          subtitle: 'Rain, wet snow & sleet',
          detail: 'Slushy accumulation near the freezing line creates slippery evening commutes.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Lake Wind',
          value: `${wind} mph`,
          subtitle: 'Raw easterly flow',
          detail: 'Damp easterly winds off Lake Ontario keep conditions raw along the waterfront.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 80,
          windDirLabel: '80° E',
        },
        {
          icon: 'thermometer',
          title: 'Feels Like',
          value: '22°',
          subtitle: 'Hovering near 32°',
          detail: 'Surface temperatures straddle freezing, causing precipitation type to shift block-by-block.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: intensity === 'severe' ? '1.5 mi' : '2.8 mi',
          subtitle: 'Misty slush veil',
          detail: 'CN Tower upper pod obscured inside low Great Lakes stratus.',
        },
      ];
    },
  },

  // 13. BLIZZARD (Buffalo — Near-whiteout furious lake-effect storm with horizontal snow & howling winds)
  blizzard: {
    id: 'blizzard',
    label: 'Blizzard',
    city: 'Buffalo',
    icon: 'blizzard',
    audioProfile: 'blizzard',
    levelLabels: ['Severe', 'Blizzard', 'Whiteout'],
    intensityAriaLabel: 'Blizzard severity',
    effectLabel: 'Whiteout Gust',
    pureEffectLabel: 'Whiteout',
    effectIcon: 'wind',
    effectButtonClass: 'bg-white/25 hover:bg-white/35 border border-sky-100/45',
    rangeBarGradient: 'linear-gradient(90deg, #60A5FA 0%, #BAE6FD 50%, #F8FAFC 100%)',
    palettes: {
      day: {
        zenith: [0.46, 0.54, 0.63],
        midSky: [0.62, 0.69, 0.76],
        horizon: [0.80, 0.84, 0.89],
        cloudLight: [0.95, 0.97, 1.0],
        cloudDark: [0.48, 0.56, 0.66],
        accentGlow: [0.96, 0.98, 1.0],
        particleRgb: [252, 254, 255],
        fallbackGradient: 'linear-gradient(180deg, #758AA1 0%, #9EB0C2 55%, #CCD6E3 100%)',
        cardBg: 'rgba(54, 68, 86, 0.52)',
        cardBgGpu: 'rgba(54, 68, 86, 0.38)',
        cardBorder: 'rgba(244, 250, 255, 0.30)',
        dockBg: 'rgba(38, 50, 68, 0.84)',
        dockBgGpu: 'rgba(38, 50, 68, 0.62)',
      },
      dusk: {
        zenith: [0.16, 0.22, 0.34],
        midSky: [0.30, 0.36, 0.50],
        horizon: [0.54, 0.58, 0.70],
        cloudLight: [0.78, 0.82, 0.92],
        cloudDark: [0.22, 0.27, 0.40],
        accentGlow: [0.86, 0.90, 1.0],
        particleRgb: [246, 250, 255],
        fallbackGradient: 'linear-gradient(180deg, #293857 0%, #4D5C80 55%, #8A94B3 100%)',
        cardBg: 'rgba(32, 42, 64, 0.56)',
        cardBgGpu: 'rgba(32, 42, 64, 0.40)',
        cardBorder: 'rgba(236, 244, 255, 0.25)',
        dockBg: 'rgba(24, 32, 52, 0.86)',
        dockBgGpu: 'rgba(24, 32, 52, 0.64)',
      },
      night: {
        zenith: [0.06, 0.095, 0.17],
        midSky: [0.13, 0.185, 0.29],
        horizon: [0.24, 0.31, 0.43],
        cloudLight: [0.42, 0.49, 0.62],
        cloudDark: [0.08, 0.12, 0.20],
        accentGlow: [0.80, 0.90, 1.0],
        particleRgb: [242, 248, 255],
        fallbackGradient: 'linear-gradient(180deg, #0F182B 0%, #212F4A 55%, #3D4F6E 100%)',
        cardBg: 'rgba(18, 28, 46, 0.60)',
        cardBgGpu: 'rgba(18, 28, 46, 0.44)',
        cardBorder: 'rgba(224, 238, 255, 0.22)',
        dockBg: 'rgba(14, 22, 38, 0.88)',
        dockBgGpu: 'rgba(14, 22, 38, 0.66)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: 0.96,
        cloudSpeed: 2.3 * s,
        cloudDarkness: 0.26 + s * 0.12,
        sunStrength: 0,
        sunPos: [0.5, 0.8],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0.55,
        snowDriftFog: Math.min(0.95, 0.68 + s * 0.16),
        rainCount: 0,
        rainSpeed: 0,
        rainSlant: 0,
        rainWidth: 0,
        snowCount: Math.round(360 * s),
        snowSize: 3.4,
        snowSpeedY: 145,
        snowWindX: 340,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: Math.round(25 * s),
        windStreakCount: Math.round(26 * s),
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'snow-cap',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 14 : timeOfDay === 'dusk' ? 11 : 7;
      return {
        tempF,
        highF: 17,
        lowF: 4,
        conditionLabel:
          intensity === 'light'
            ? 'Severe Snowstorm'
            : intensity === 'moderate'
              ? 'Blizzard'
              : 'Whiteout Blizzard',
        summaryText:
          'Blizzard Warning in effect: fierce Lake Erie snow bands and 65 mph gusts are producing zero-visibility whiteouts.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 14 : timeOfDay === 'dusk' ? 11 : 7;
      const pct = intensity === 'severe' ? '100%' : intensity === 'moderate' ? '95%' : '90%';
      return [
        { time: 'Now', icon: 'blizzard', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'blizzard', tempF: t, badge: pct },
        { time: '3 PM', icon: 'blizzard', tempF: t - 1, badge: '95%' },
        { time: '4:48', icon: 'sunset', tempF: t - 2, isEvent: true },
        { time: '5 PM', icon: 'blizzard', tempF: t - 3, badge: '90%' },
        { time: '6 PM', icon: 'blowing-snow', tempF: t - 4, badge: '85%' },
        { time: '7 PM', icon: 'blowing-snow', tempF: t - 5, badge: '75%' },
        { time: '8 PM', icon: 'snow', tempF: t - 6, badge: '65%' },
        { time: '9 PM', icon: 'snow', tempF: t - 7, badge: '55%' },
        { time: '10 PM', icon: 'flurries', tempF: t - 8, badge: '40%' },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'blizzard', lowF: 4, highF: 17, precipChance: 100, isToday: true },
      { day: 'Thu', icon: 'blowing-snow', lowF: 2, highF: 16, precipChance: 80 },
      { day: 'Fri', icon: 'snow', lowF: 6, highF: 20, precipChance: 70 },
      { day: 'Sat', icon: 'flurries', lowF: 10, highF: 24, precipChance: 40 },
      { day: 'Sun', icon: 'partly-cloudy', lowF: 12, highF: 28 },
      { day: 'Mon', icon: 'cloudy', lowF: 16, highF: 31 },
      { day: 'Tue', icon: 'snow', lowF: 15, highF: 27, precipChance: 75 },
      { day: 'Wed', icon: 'flurries', lowF: 11, highF: 25, precipChance: 45 },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 13, highF: 29 },
      { day: 'Fri', icon: 'sun', lowF: 16, highF: 33 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 58 : intensity === 'moderate' ? 48 : 36;
      const gust = intensity === 'severe' ? 76 : intensity === 'moderate' ? 65 : 50;
      const vis = intensity === 'severe' ? '0.1 mi' : intensity === 'moderate' ? '0.25 mi' : '0.5 mi';
      return [
        {
          icon: 'eye',
          title: 'Visibility',
          value: vis,
          subtitle: 'Whiteout conditions',
          detail: 'Travel is hazardous across Western New York as wind-whipped snow buries roadways.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Blizzard Wind',
          value: `${wind} mph`,
          subtitle: 'Howling lake gusts',
          detail: 'Sustained gales off Lake Erie pile multi-foot drifts against windward walls.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 240,
          windDirLabel: '240° WSW',
        },
        {
          icon: 'snowflake',
          title: 'Snow Rate',
          value: intensity === 'severe' ? '3.5″/hr' : '2.2″/hr',
          subtitle: '18–26″ storm total',
          detail: 'Intense lake-effect snow plumes locked over downtown Buffalo.',
        },
        {
          icon: 'thermometer',
          title: 'Wind Chill',
          value: intensity === 'severe' ? '-18°' : '-11°',
          subtitle: 'Dangerous exposure',
          detail: 'Extreme gusts strip heat rapidly; stay indoors until the band shifts south.',
        },
      ];
    },
  },

  // 14. BLOWING SNOW (Minneapolis — Bright arctic upper sky with fierce horizontal ground-drift snow plumes)
  'blowing-snow': {
    id: 'blowing-snow',
    label: 'Blowing Snow',
    city: 'Minneapolis',
    icon: 'blowing-snow',
    audioProfile: 'blowing-snow',
    levelLabels: ['Drifting', 'Blowing', 'Ground Blizzard'],
    intensityAriaLabel: 'Snow drift intensity',
    effectLabel: 'Snow Drift Gust',
    pureEffectLabel: 'Drift',
    effectIcon: 'wind',
    effectButtonClass: 'bg-sky-200/25 hover:bg-sky-200/35 border border-white/40',
    rangeBarGradient: 'linear-gradient(90deg, #38BDF8 0%, #BAE6FD 55%, #F8FAFC 100%)',
    palettes: {
      day: {
        zenith: [0.22, 0.42, 0.66],
        midSky: [0.44, 0.60, 0.78],
        horizon: [0.82, 0.88, 0.94],
        cloudLight: [0.95, 0.97, 1.0],
        cloudDark: [0.46, 0.58, 0.72],
        accentGlow: [0.96, 0.98, 1.0],
        particleRgb: [250, 253, 255],
        fallbackGradient: 'linear-gradient(180deg, #386BA8 0%, #7099C7 55%, #D1E0F0 100%)',
        cardBg: 'rgba(42, 68, 100, 0.50)',
        cardBgGpu: 'rgba(42, 68, 100, 0.34)',
        cardBorder: 'rgba(240, 248, 255, 0.30)',
        dockBg: 'rgba(30, 50, 76, 0.82)',
        dockBgGpu: 'rgba(30, 50, 76, 0.58)',
      },
      dusk: {
        zenith: [0.12, 0.20, 0.38],
        midSky: [0.28, 0.36, 0.55],
        horizon: [0.64, 0.64, 0.76],
        cloudLight: [0.84, 0.84, 0.94],
        cloudDark: [0.20, 0.26, 0.42],
        accentGlow: [0.92, 0.88, 0.98],
        particleRgb: [246, 250, 255],
        fallbackGradient: 'linear-gradient(180deg, #1F3361 0%, #475C8C 55%, #A3A3C2 100%)',
        cardBg: 'rgba(32, 42, 68, 0.54)',
        cardBgGpu: 'rgba(32, 42, 68, 0.38)',
        cardBorder: 'rgba(234, 242, 255, 0.25)',
        dockBg: 'rgba(24, 32, 54, 0.85)',
        dockBgGpu: 'rgba(24, 32, 54, 0.62)',
      },
      night: {
        zenith: [0.045, 0.085, 0.17],
        midSky: [0.10, 0.165, 0.28],
        horizon: [0.22, 0.30, 0.44],
        cloudLight: [0.40, 0.49, 0.64],
        cloudDark: [0.06, 0.10, 0.19],
        accentGlow: [0.76, 0.88, 1.0],
        particleRgb: [238, 246, 255],
        fallbackGradient: 'linear-gradient(180deg, #0B162B 0%, #1A2A47 55%, #384D70 100%)',
        cardBg: 'rgba(16, 28, 48, 0.58)',
        cardBgGpu: 'rgba(16, 28, 48, 0.42)',
        cardBorder: 'rgba(220, 236, 255, 0.20)',
        dockBg: 'rgba(12, 22, 38, 0.86)',
        dockBgGpu: 'rgba(12, 22, 38, 0.64)',
      },
    },
    getVisualConfig: (intensity, timeOfDay) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: 0.35,
        cloudSpeed: 1.65 * s,
        cloudDarkness: 0.16,
        sunStrength: timeOfDay === 'night' ? 0 : timeOfDay === 'dusk' ? 0.36 : 0.45,
        sunPos: [0.70, timeOfDay === 'dusk' ? 0.22 : 0.64],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0.48,
        snowDriftFog: Math.min(0.88, 0.52 + s * 0.16),
        rainCount: 0,
        rainSpeed: 0,
        rainSlant: 0,
        rainWidth: 0,
        snowCount: Math.round(240 * s),
        snowSize: 2.8,
        snowSpeedY: 42,
        snowWindX: 380,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: Math.round(32 * s),
        windStreakCount: Math.round(22 * s),
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'snow-cap',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 9 : timeOfDay === 'dusk' ? 4 : -1;
      return {
        tempF,
        highF: 12,
        lowF: -4,
        conditionLabel:
          intensity === 'light'
            ? 'Drifting Snow'
            : intensity === 'moderate'
              ? 'Blowing Snow'
              : 'Ground Blizzard',
        summaryText:
          'Even under a bright winter sky, biting northwest gales are lifting loose powder off the plains into swirling snow plumes.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 9 : timeOfDay === 'dusk' ? 4 : -1;
      return [
        { time: 'Now', icon: 'blowing-snow', tempF: t, isNow: true },
        { time: '2 PM', icon: 'blowing-snow', tempF: t + 1 },
        { time: '3 PM', icon: 'blowing-snow', tempF: t },
        { time: '4 PM', icon: 'blowing-snow', tempF: t - 2 },
        { time: '4:59', icon: 'sunset', tempF: t - 4, isEvent: true },
        { time: '6 PM', icon: 'blowing-snow', tempF: t - 6 },
        { time: '7 PM', icon: 'windy', tempF: t - 8 },
        { time: '8 PM', icon: 'frigid', tempF: t - 9 },
        { time: '9 PM', icon: 'frigid', tempF: t - 10 },
        { time: '10 PM', icon: 'frigid', tempF: t - 11 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'blowing-snow', lowF: -4, highF: 12, isToday: true },
      { day: 'Thu', icon: 'frigid', lowF: -9, highF: 6 },
      { day: 'Fri', icon: 'sun', lowF: -6, highF: 14 },
      { day: 'Sat', icon: 'partly-cloudy', lowF: 2, highF: 20 },
      { day: 'Sun', icon: 'snow', lowF: 8, highF: 22, precipChance: 75 },
      { day: 'Mon', icon: 'blowing-snow', lowF: -2, highF: 13 },
      { day: 'Tue', icon: 'sun', lowF: -5, highF: 15 },
      { day: 'Wed', icon: 'partly-cloudy', lowF: 4, highF: 23 },
      { day: 'Thu', icon: 'flurries', lowF: 10, highF: 25, precipChance: 35 },
      { day: 'Fri', icon: 'sun', lowF: 6, highF: 21 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 42 : intensity === 'moderate' ? 32 : 23;
      const gust = intensity === 'severe' ? 58 : intensity === 'moderate' ? 46 : 34;
      const vis = intensity === 'severe' ? '0.5 mi' : intensity === 'moderate' ? '1.2 mi' : '2.5 mi';
      return [
        {
          icon: 'wind',
          title: 'Prairie Gusts',
          value: `${wind} mph`,
          subtitle: 'Ground-level snow plumes',
          detail: 'Strong northwest winds whip fresh dry snow horizontally across open highways.',
          testId: 'extended-primary-readout',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 315,
          windDirLabel: '315° NW',
        },
        {
          icon: 'eye',
          title: 'Surface Visibility',
          value: vis,
          subtitle: 'Clear overhead, hazy low',
          detail: 'Sun shines above while dense snow ribbons race across ground level.',
        },
        {
          icon: 'thermometer',
          title: 'Wind Chill',
          value: intensity === 'severe' ? '-22°' : '-14°',
          subtitle: 'Biting plains wind',
          detail: 'Exposed skin cools rapidly in steady sub-freezing airflow.',
        },
        {
          icon: 'snowflake',
          title: 'Drift Depth',
          value: intensity === 'severe' ? '2–3 ft' : '1–2 ft',
          subtitle: 'Deep leeward drifts',
          detail: 'Freshly cleared driveways rapidly refill along north-south corridors.',
        },
      ];
    },
  },

  // 15. FREEZING DRIZZLE (Montreal — Misty sub-freezing silver-slate sky with supercooled droplets & glass ice glaze)
  'freezing-drizzle': {
    id: 'freezing-drizzle',
    label: 'Freezing Drizzle',
    city: 'Montreal',
    icon: 'freezing-drizzle',
    audioProfile: 'freezing-drizzle',
    levelLabels: ['Light', 'Freezing', 'Glaze'],
    intensityAriaLabel: 'Freezing drizzle intensity',
    effectLabel: 'Ice Mist',
    pureEffectLabel: 'Glaze',
    effectIcon: 'snowflake',
    effectButtonClass: 'bg-cyan-200/20 hover:bg-cyan-200/30 border border-cyan-100/40',
    rangeBarGradient: 'linear-gradient(90deg, #67E8F9 0%, #93C5FD 55%, #E0F2FE 100%)',
    palettes: {
      day: {
        zenith: [0.30, 0.37, 0.45],
        midSky: [0.43, 0.49, 0.57],
        horizon: [0.62, 0.67, 0.74],
        cloudLight: [0.80, 0.85, 0.90],
        cloudDark: [0.33, 0.39, 0.47],
        accentGlow: [0.80, 0.93, 1.0],
        particleRgb: [224, 242, 255],
        fallbackGradient: 'linear-gradient(180deg, #4D5E73 0%, #6E7D91 55%, #9EABBD 100%)',
        cardBg: 'rgba(46, 58, 74, 0.48)',
        cardBgGpu: 'rgba(46, 58, 74, 0.32)',
        cardBorder: 'rgba(218, 242, 255, 0.28)',
        dockBg: 'rgba(34, 44, 58, 0.82)',
        dockBgGpu: 'rgba(34, 44, 58, 0.58)',
      },
      dusk: {
        zenith: [0.13, 0.18, 0.28],
        midSky: [0.24, 0.29, 0.41],
        horizon: [0.44, 0.47, 0.58],
        cloudLight: [0.62, 0.66, 0.76],
        cloudDark: [0.15, 0.19, 0.28],
        accentGlow: [0.74, 0.88, 0.98],
        particleRgb: [218, 238, 255],
        fallbackGradient: 'linear-gradient(180deg, #212E47 0%, #3D4A69 55%, #707894 100%)',
        cardBg: 'rgba(30, 40, 58, 0.54)',
        cardBgGpu: 'rgba(30, 40, 58, 0.38)',
        cardBorder: 'rgba(214, 238, 255, 0.22)',
        dockBg: 'rgba(22, 31, 48, 0.85)',
        dockBgGpu: 'rgba(22, 31, 48, 0.62)',
      },
      night: {
        zenith: [0.045, 0.075, 0.135],
        midSky: [0.095, 0.14, 0.22],
        horizon: [0.165, 0.225, 0.315],
        cloudLight: [0.30, 0.38, 0.48],
        cloudDark: [0.05, 0.08, 0.13],
        accentGlow: [0.66, 0.86, 1.0],
        particleRgb: [210, 236, 255],
        fallbackGradient: 'linear-gradient(180deg, #0B1322 0%, #182438 55%, #2A3950 100%)',
        cardBg: 'rgba(16, 26, 42, 0.58)',
        cardBgGpu: 'rgba(16, 26, 42, 0.42)',
        cardBorder: 'rgba(204, 234, 255, 0.20)',
        dockBg: 'rgba(12, 20, 34, 0.86)',
        dockBgGpu: 'rgba(12, 20, 34, 0.64)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.96, 0.84 + s * 0.10),
        cloudSpeed: 0.32 * s,
        cloudDarkness: 0.28 + s * 0.10,
        sunStrength: 0,
        sunPos: [0.5, 0.8],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: 0.35 + s * 0.12,
        snowDriftFog: 0.24,
        rainCount: Math.round(145 * s),
        rainSpeed: 280,
        rainSlant: 42,
        rainWidth: 0.7,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: Math.round(28 * s),
        windStreakCount: 0,
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'ice-glaze',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 28 : timeOfDay === 'dusk' ? 27 : 25;
      return {
        tempF,
        highF: 30,
        lowF: 23,
        conditionLabel:
          intensity === 'light'
            ? 'Light Freezing Drizzle'
            : intensity === 'moderate'
              ? 'Freezing Drizzle'
              : 'Glazing Drizzle',
        summaryText:
          'Supercooled misty drizzle is freezing on contact across Montreal sidewalks, handrails, and Mount Royal stairs.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 28 : timeOfDay === 'dusk' ? 27 : 25;
      const pct = intensity === 'severe' ? '85%' : intensity === 'moderate' ? '70%' : '55%';
      return [
        { time: 'Now', icon: 'freezing-drizzle', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'freezing-drizzle', tempF: t, badge: pct },
        { time: '3 PM', icon: 'freezing-drizzle', tempF: t - 1, badge: '65%' },
        { time: '4:31', icon: 'sunset', tempF: t - 1, isEvent: true },
        { time: '5 PM', icon: 'freezing-drizzle', tempF: t - 2, badge: '60%' },
        { time: '6 PM', icon: 'fog', tempF: t - 2 },
        { time: '7 PM', icon: 'cloudy', tempF: t - 3 },
        { time: '8 PM', icon: 'flurries', tempF: t - 4, badge: '35%' },
        { time: '9 PM', icon: 'cloudy', tempF: t - 4 },
        { time: '10 PM', icon: 'moon-cloudy', tempF: t - 5 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'freezing-drizzle', lowF: 23, highF: 30, precipChance: 75, isToday: true },
      { day: 'Thu', icon: 'cloudy', lowF: 18, highF: 27 },
      { day: 'Fri', icon: 'snow', lowF: 16, highF: 25, precipChance: 80 },
      { day: 'Sat', icon: 'flurries', lowF: 12, highF: 23, precipChance: 40 },
      { day: 'Sun', icon: 'partly-cloudy', lowF: 10, highF: 24 },
      { day: 'Mon', icon: 'freezing-drizzle', lowF: 21, highF: 29, precipChance: 65 },
      { day: 'Tue', icon: 'sleet', lowF: 24, highF: 32, precipChance: 75 },
      { day: 'Wed', icon: 'cloudy', lowF: 19, highF: 28 },
      { day: 'Thu', icon: 'sun', lowF: 14, highF: 26 },
      { day: 'Fri', icon: 'partly-cloudy', lowF: 16, highF: 29 },
    ],
    getTelemetry: (intensity) => {
      const glaze = intensity === 'severe' ? '0.14″' : intensity === 'moderate' ? '0.08″' : '0.03″';
      const wind = intensity === 'severe' ? 14 : intensity === 'moderate' ? 10 : 6;
      const gust = intensity === 'severe' ? 21 : intensity === 'moderate' ? 15 : 10;
      return [
        {
          icon: 'snowflake',
          title: 'Ice Accretion',
          value: glaze,
          subtitle: 'Thin black-ice glaze',
          detail: 'Invisible ice film forming instantly on untreated concrete and metal railings.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Valley Wind',
          value: `${wind} mph`,
          subtitle: 'St. Lawrence drainage',
          detail: 'Chilly northeast flow funnels shallow sub-freezing air along the river valley.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 40,
          windDirLabel: '40° NE',
        },
        {
          icon: 'thermometer',
          title: 'Feels Like',
          value: '18°',
          subtitle: 'Damp freezing mist',
          detail: 'High humidity and sub-freezing mist chill surfaces below 28°.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: intensity === 'severe' ? '1.5 mi' : '2.5 mi',
          subtitle: 'Freezing mist veil',
          detail: 'Low stratus and supercooled mist soften skyline edges across Old Montreal.',
        },
      ];
    },
  },

  // 16. FREEZING RAIN (Ottawa — Heavy dark icy slate ice-storm rain coating card rims in crystalline glaze)
  'freezing-rain': {
    id: 'freezing-rain',
    label: 'Freezing Rain',
    city: 'Ottawa',
    icon: 'freezing-rain',
    audioProfile: 'freezing-rain',
    levelLabels: ['Light', 'Freezing Rain', 'Ice Storm'],
    intensityAriaLabel: 'Freezing rain intensity',
    effectLabel: 'Glaze Squall',
    pureEffectLabel: 'Glaze',
    effectIcon: 'rain',
    effectButtonClass: 'bg-cyan-300/25 hover:bg-cyan-300/35 border border-cyan-100/45',
    rangeBarGradient: 'linear-gradient(90deg, #38BDF8 0%, #67E8F9 55%, #E0F2FE 100%)',
    palettes: {
      day: {
        zenith: [0.18, 0.25, 0.34],
        midSky: [0.28, 0.36, 0.46],
        horizon: [0.46, 0.54, 0.63],
        cloudLight: [0.68, 0.76, 0.84],
        cloudDark: [0.20, 0.27, 0.36],
        accentGlow: [0.74, 0.92, 1.0],
        particleRgb: [224, 245, 255],
        fallbackGradient: 'linear-gradient(180deg, #2E4057 0%, #475C75 55%, #758AA1 100%)',
        cardBg: 'rgba(32, 46, 64, 0.52)',
        cardBgGpu: 'rgba(32, 46, 64, 0.36)',
        cardBorder: 'rgba(208, 240, 255, 0.30)',
        dockBg: 'rgba(22, 34, 50, 0.84)',
        dockBgGpu: 'rgba(22, 34, 50, 0.60)',
      },
      dusk: {
        zenith: [0.09, 0.14, 0.24],
        midSky: [0.18, 0.24, 0.36],
        horizon: [0.35, 0.40, 0.52],
        cloudLight: [0.52, 0.58, 0.70],
        cloudDark: [0.10, 0.15, 0.24],
        accentGlow: [0.70, 0.88, 1.0],
        particleRgb: [216, 240, 255],
        fallbackGradient: 'linear-gradient(180deg, #17243D 0%, #2E3D5C 55%, #596685 100%)',
        cardBg: 'rgba(24, 34, 54, 0.56)',
        cardBgGpu: 'rgba(24, 34, 54, 0.40)',
        cardBorder: 'rgba(204, 236, 255, 0.24)',
        dockBg: 'rgba(18, 27, 44, 0.86)',
        dockBgGpu: 'rgba(18, 27, 44, 0.64)',
      },
      night: {
        zenith: [0.03, 0.06, 0.12],
        midSky: [0.07, 0.115, 0.195],
        horizon: [0.135, 0.195, 0.285],
        cloudLight: [0.25, 0.34, 0.45],
        cloudDark: [0.035, 0.06, 0.11],
        accentGlow: [0.60, 0.86, 1.0],
        particleRgb: [208, 238, 255],
        fallbackGradient: 'linear-gradient(180deg, #080F1F 0%, #121D32 55%, #223249 100%)',
        cardBg: 'rgba(13, 22, 38, 0.60)',
        cardBgGpu: 'rgba(13, 22, 38, 0.44)',
        cardBorder: 'rgba(196, 234, 255, 0.22)',
        dockBg: 'rgba(10, 17, 30, 0.88)',
        dockBgGpu: 'rgba(10, 17, 30, 0.66)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.97, 0.86 + s * 0.10),
        cloudSpeed: 0.88 * s,
        cloudDarkness: 0.46 + s * 0.15,
        sunStrength: 0,
        sunPos: [0.5, 0.8],
        rainbowStrength: 0,
        cycloneSwirl: 0,
        frostGlow: Math.min(0.75, 0.45 + s * 0.16),
        snowDriftFog: 0.14,
        rainCount: Math.round(280 * s),
        rainSpeed: 790,
        rainSlant: 130,
        rainWidth: 1.3,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: Math.round(35 * s),
        frostSparkleCount: Math.round(24 * s),
        windStreakCount: Math.round(10 * s),
        lightningMode: 'none',
        lightningIntervalSec: 0,
        cardColliderMode: 'ice-glaze',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 29 : timeOfDay === 'dusk' ? 28 : 26;
      return {
        tempF,
        highF: 31,
        lowF: 24,
        conditionLabel:
          intensity === 'light'
            ? 'Light Freezing Rain'
            : intensity === 'moderate'
              ? 'Freezing Rain'
              : 'Ice Storm',
        summaryText:
          'Freezing Rain Warning: steady rain is encasing Ottawa branches, power lines, and roadways in thick clear glaze ice.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 29 : timeOfDay === 'dusk' ? 28 : 26;
      const pct = intensity === 'severe' ? '100%' : intensity === 'moderate' ? '95%' : '80%';
      return [
        { time: 'Now', icon: 'freezing-rain', tempF: t, badge: pct, isNow: true },
        { time: '2 PM', icon: 'freezing-rain', tempF: t, badge: pct },
        { time: '3 PM', icon: 'freezing-rain', tempF: t - 1, badge: '90%' },
        { time: '4:38', icon: 'sunset', tempF: t - 1, isEvent: true },
        { time: '5 PM', icon: 'freezing-rain', tempF: t - 2, badge: '85%' },
        { time: '6 PM', icon: 'sleet', tempF: t - 2, badge: '75%' },
        { time: '7 PM', icon: 'freezing-drizzle', tempF: t - 3, badge: '60%' },
        { time: '8 PM', icon: 'cloudy', tempF: t - 4 },
        { time: '9 PM', icon: 'cloudy', tempF: t - 5 },
        { time: '10 PM', icon: 'moon-cloudy', tempF: t - 6 },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'freezing-rain', lowF: 24, highF: 31, precipChance: 95, isToday: true },
      { day: 'Thu', icon: 'freezing-drizzle', lowF: 20, highF: 29, precipChance: 60 },
      { day: 'Fri', icon: 'cloudy', lowF: 16, highF: 26 },
      { day: 'Sat', icon: 'partly-cloudy', lowF: 12, highF: 25 },
      { day: 'Sun', icon: 'sun', lowF: 10, highF: 28 },
      { day: 'Mon', icon: 'snow', lowF: 18, highF: 29, precipChance: 80 },
      { day: 'Tue', icon: 'flurries', lowF: 15, highF: 26, precipChance: 40 },
      { day: 'Wed', icon: 'partly-cloudy', lowF: 11, highF: 24 },
      { day: 'Thu', icon: 'sun', lowF: 12, highF: 27 },
      { day: 'Fri', icon: 'cloudy', lowF: 19, highF: 31 },
    ],
    getTelemetry: (intensity) => {
      const ice = intensity === 'severe' ? '0.65″' : intensity === 'moderate' ? '0.35″' : '0.15″';
      const wind = intensity === 'severe' ? 22 : intensity === 'moderate' ? 16 : 11;
      const gust = intensity === 'severe' ? 35 : intensity === 'moderate' ? 26 : 17;
      return [
        {
          icon: 'snowflake',
          title: 'Ice Accumulation',
          value: ice,
          subtitle: 'Heavy clear glaze',
          detail: 'Significant ice load weighing down tree limbs and utility lines along the Rideau Canal.',
          testId: 'extended-primary-readout',
        },
        {
          icon: 'wind',
          title: 'Wind',
          value: `${wind} mph`,
          subtitle: 'Ice-laden gust risk',
          detail: 'Northeast winds add stress to glazed branches and power spans.',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 50,
          windDirLabel: '50° NE',
        },
        {
          icon: 'gauge',
          title: 'Pressure',
          value: '1004 mb',
          subtitle: 'Falling slowly',
          detail: 'Warm front overriding trapped sub-freezing Ottawa Valley air.',
        },
        {
          icon: 'eye',
          title: 'Visibility',
          value: intensity === 'severe' ? '1.2 mi' : '2.2 mi',
          subtitle: 'Heavy icy rain curtain',
          detail: 'Glare reflects sharply off ice-coated Parliament Hill streets.',
        },
      ];
    },
  },

  // 17. HURRICANE (Miami — Dramatic oceanic cyclonic eyewall, spiraling cloud bands, and ferocious horizontal rain)
  hurricane: {
    id: 'hurricane',
    label: 'Hurricane',
    city: 'Miami',
    icon: 'hurricane',
    audioProfile: 'hurricane',
    levelLabels: ['Cat 1', 'Cat 3', 'Cat 5'],
    intensityAriaLabel: 'Hurricane category',
    effectLabel: 'Eyewall Gust',
    pureEffectLabel: 'Eyewall',
    effectIcon: 'wind',
    effectButtonClass: 'bg-rose-400/25 hover:bg-rose-400/35 border border-rose-200/40',
    rangeBarGradient: 'linear-gradient(90deg, #38BDF8 0%, #FB923C 55%, #F43F5E 100%)',
    palettes: {
      day: {
        zenith: [0.048, 0.082, 0.125],
        midSky: [0.105, 0.16, 0.21],
        horizon: [0.215, 0.285, 0.335],
        cloudLight: [0.42, 0.50, 0.56],
        cloudDark: [0.038, 0.062, 0.095],
        accentGlow: [0.64, 0.82, 0.88],
        particleRgb: [206, 228, 240],
        fallbackGradient: 'linear-gradient(180deg, #0C1520 0%, #1B2936 55%, #374955 100%)',
        cardBg: 'rgba(15, 27, 36, 0.58)',
        cardBgGpu: 'rgba(15, 27, 36, 0.42)',
        cardBorder: 'rgba(198, 228, 240, 0.20)',
        dockBg: 'rgba(10, 19, 27, 0.88)',
        dockBgGpu: 'rgba(10, 19, 27, 0.66)',
      },
      dusk: {
        zenith: [0.04, 0.068, 0.12],
        midSky: [0.115, 0.145, 0.215],
        horizon: [0.27, 0.23, 0.28],
        cloudLight: [0.40, 0.39, 0.46],
        cloudDark: [0.035, 0.055, 0.098],
        accentGlow: [0.76, 0.64, 0.68],
        particleRgb: [204, 220, 236],
        fallbackGradient: 'linear-gradient(180deg, #0A111F 0%, #1D2537 55%, #453B47 100%)',
        cardBg: 'rgba(18, 22, 36, 0.60)',
        cardBgGpu: 'rgba(18, 22, 36, 0.44)',
        cardBorder: 'rgba(220, 218, 238, 0.18)',
        dockBg: 'rgba(13, 17, 28, 0.88)',
        dockBgGpu: 'rgba(13, 17, 28, 0.66)',
      },
      night: {
        zenith: [0.015, 0.03, 0.058],
        midSky: [0.038, 0.072, 0.11],
        horizon: [0.082, 0.132, 0.18],
        cloudLight: [0.17, 0.24, 0.31],
        cloudDark: [0.012, 0.024, 0.048],
        accentGlow: [0.52, 0.76, 0.86],
        particleRgb: [188, 218, 236],
        fallbackGradient: 'linear-gradient(180deg, #04080F 0%, #0A121C 55%, #15222E 100%)',
        cardBg: 'rgba(9, 18, 28, 0.62)',
        cardBgGpu: 'rgba(9, 18, 28, 0.46)',
        cardBorder: 'rgba(188, 224, 240, 0.16)',
        dockBg: 'rgba(6, 13, 21, 0.90)',
        dockBgGpu: 'rgba(6, 13, 21, 0.68)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: 0.97,
        cloudSpeed: 2.9 * s,
        cloudDarkness: 0.78 + s * 0.14,
        sunStrength: 0,
        sunPos: [0.5, 0.52],
        rainbowStrength: 0,
        cycloneSwirl: Math.min(1.0, 0.82 + s * 0.14),
        frostGlow: 0,
        snowDriftFog: 0.06,
        rainCount: Math.round(460 * s),
        rainSpeed: 1360,
        rainSlant: 490,
        rainWidth: 1.02,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: 0,
        windStreakCount: Math.round(28 * s),
        lightningMode: 'outer-band',
        lightningIntervalSec: intensity === 'severe' ? 3.2 : intensity === 'moderate' ? 4.8 : 6.8,
        cardColliderMode: 'rain-splash',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 79 : timeOfDay === 'dusk' ? 77 : 76;
      return {
        tempF,
        highF: 81,
        lowF: 74,
        conditionLabel:
          intensity === 'light'
            ? 'Category 1 Hurricane'
            : intensity === 'moderate'
              ? 'Category 3 Hurricane'
              : 'Category 5 Hurricane',
        summaryText:
          'Hurricane Warning: violent spiraling eyewall bands, horizontal rain sheets, and life-threatening storm surge along Biscayne Bay.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 79 : timeOfDay === 'dusk' ? 77 : 76;
      return [
        { time: 'Now', icon: 'hurricane', tempF: t, badge: '100%', isNow: true },
        { time: '3 PM', icon: 'hurricane', tempF: t, badge: '100%' },
        { time: '4 PM', icon: 'hurricane', tempF: t - 1, badge: '100%' },
        { time: '5 PM', icon: 'hurricane', tempF: t - 1, badge: '95%' },
        { time: '6 PM', icon: 'tropical-storm', tempF: t - 2, badge: '95%' },
        { time: '7:22', icon: 'sunset', tempF: t - 2, isEvent: true },
        { time: '8 PM', icon: 'tropical-storm', tempF: t - 3, badge: '90%' },
        { time: '9 PM', icon: 'heavy-rain', tempF: t - 3, badge: '85%' },
        { time: '10 PM', icon: 'heavy-rain', tempF: t - 4, badge: '75%' },
        { time: '11 PM', icon: 'rain', tempF: t - 4, badge: '60%' },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'hurricane', lowF: 74, highF: 81, precipChance: 100, isToday: true },
      { day: 'Thu', icon: 'tropical-storm', lowF: 75, highF: 83, precipChance: 90 },
      { day: 'Fri', icon: 'rain', lowF: 76, highF: 85, precipChance: 70 },
      { day: 'Sat', icon: 'partly-cloudy', lowF: 77, highF: 87 },
      { day: 'Sun', icon: 'sun', lowF: 78, highF: 89 },
      { day: 'Mon', icon: 'sun-showers', lowF: 78, highF: 88, precipChance: 35 },
      { day: 'Tue', icon: 'partly-cloudy', lowF: 77, highF: 89 },
      { day: 'Wed', icon: 'isolated-thunder', lowF: 77, highF: 88, precipChance: 45 },
      { day: 'Thu', icon: 'partly-cloudy', lowF: 78, highF: 89 },
      { day: 'Fri', icon: 'sun', lowF: 78, highF: 90 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 160 : intensity === 'moderate' ? 125 : 85;
      const gust = intensity === 'severe' ? 195 : intensity === 'moderate' ? 155 : 105;
      const pressure = intensity === 'severe' ? '916 mb' : intensity === 'moderate' ? '948 mb' : '978 mb';
      const surge = intensity === 'severe' ? '12–16 ft' : intensity === 'moderate' ? '7–10 ft' : '3–5 ft';
      return [
        {
          icon: 'wind',
          title: 'Eyewall Winds',
          value: `${wind} mph`,
          subtitle: `Gusts to ${gust} mph`,
          detail: 'Extreme cyclonic rotation bending palms flat along Miami Beach.',
          testId: 'extended-primary-readout',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 110,
          windDirLabel: '110° ESE',
        },
        {
          icon: 'gauge',
          title: 'Central Pressure',
          value: pressure,
          subtitle: 'Deepening eye',
          detail: 'Steep barometric gradient fueling violent inner eyewall convection.',
        },
        {
          icon: 'droplets',
          title: 'Storm Surge',
          value: surge,
          subtitle: 'Above normal tide',
          detail: 'Coastal inundation surging into low-lying barrier islands and canals.',
        },
        {
          icon: 'droplets',
          title: 'Rainfall Rate',
          value: intensity === 'severe' ? '3.4″/hr' : '2.4″/hr',
          subtitle: '10–15″ storm total',
          detail: 'Horizontal rain bands reduce visibility to near zero across causeways.',
        },
      ];
    },
  },

  // 18. TROPICAL STORM (San Juan — Warm brooding Caribbean cyclone spiral rainbands with gusty squalls)
  'tropical-storm': {
    id: 'tropical-storm',
    label: 'Tropical Storm',
    city: 'San Juan',
    icon: 'tropical-storm',
    audioProfile: 'tropical-storm',
    levelLabels: ['Depression', 'Tropical Storm', 'Strong'],
    intensityAriaLabel: 'Tropical storm intensity',
    effectLabel: 'Rainband Surge',
    pureEffectLabel: 'Rainband',
    effectIcon: 'wind',
    effectButtonClass: 'bg-teal-300/25 hover:bg-teal-300/35 border border-teal-100/40',
    rangeBarGradient: 'linear-gradient(90deg, #38BDF8 0%, #2DD4BF 55%, #F59E0B 100%)',
    palettes: {
      day: {
        zenith: [0.075, 0.145, 0.205],
        midSky: [0.145, 0.235, 0.305],
        horizon: [0.28, 0.385, 0.44],
        cloudLight: [0.54, 0.64, 0.70],
        cloudDark: [0.065, 0.115, 0.168],
        accentGlow: [0.70, 0.86, 0.90],
        particleRgb: [212, 234, 245],
        fallbackGradient: 'linear-gradient(180deg, #132534 0%, #253C4E 55%, #476270 100%)',
        cardBg: 'rgba(20, 36, 48, 0.55)',
        cardBgGpu: 'rgba(20, 36, 48, 0.39)',
        cardBorder: 'rgba(204, 234, 245, 0.21)',
        dockBg: 'rgba(14, 27, 38, 0.86)',
        dockBgGpu: 'rgba(14, 27, 38, 0.63)',
      },
      dusk: {
        zenith: [0.06, 0.105, 0.185],
        midSky: [0.155, 0.195, 0.295],
        horizon: [0.34, 0.30, 0.36],
        cloudLight: [0.50, 0.49, 0.58],
        cloudDark: [0.06, 0.088, 0.155],
        accentGlow: [0.82, 0.68, 0.68],
        particleRgb: [210, 226, 242],
        fallbackGradient: 'linear-gradient(180deg, #0F1B2F 0%, #27324B 55%, #574D5C 100%)',
        cardBg: 'rgba(24, 30, 48, 0.56)',
        cardBgGpu: 'rgba(24, 30, 48, 0.40)',
        cardBorder: 'rgba(224, 228, 244, 0.19)',
        dockBg: 'rgba(18, 24, 38, 0.86)',
        dockBgGpu: 'rgba(18, 24, 38, 0.64)',
      },
      night: {
        zenith: [0.022, 0.045, 0.088],
        midSky: [0.055, 0.098, 0.152],
        horizon: [0.11, 0.172, 0.238],
        cloudLight: [0.22, 0.31, 0.40],
        cloudDark: [0.022, 0.04, 0.078],
        accentGlow: [0.56, 0.80, 0.88],
        particleRgb: [194, 224, 240],
        fallbackGradient: 'linear-gradient(180deg, #060C16 0%, #0E1927 55%, #1C2C3D 100%)',
        cardBg: 'rgba(11, 22, 36, 0.60)',
        cardBgGpu: 'rgba(11, 22, 36, 0.44)',
        cardBorder: 'rgba(194, 228, 244, 0.17)',
        dockBg: 'rgba(8, 17, 28, 0.88)',
        dockBgGpu: 'rgba(8, 17, 28, 0.66)',
      },
    },
    getVisualConfig: (intensity) => {
      const s = intensityScale(intensity);
      return {
        cloudCoverage: Math.min(0.96, 0.86 + s * 0.10),
        cloudSpeed: 2.0 * s,
        cloudDarkness: 0.62 + s * 0.14,
        sunStrength: 0,
        sunPos: [0.5, 0.58],
        rainbowStrength: 0,
        cycloneSwirl: Math.min(0.82, 0.48 + s * 0.14),
        frostGlow: 0,
        snowDriftFog: 0.03,
        rainCount: Math.round(370 * s),
        rainSpeed: 1080,
        rainSlant: 315,
        rainWidth: 0.98,
        snowCount: 0,
        snowSize: 0,
        snowSpeedY: 0,
        snowWindX: 0,
        hailCount: 0,
        hailSize: 0,
        sleetCount: 0,
        frostSparkleCount: 0,
        windStreakCount: Math.round(20 * s),
        lightningMode: 'outer-band',
        lightningIntervalSec: intensity === 'severe' ? 4.4 : intensity === 'moderate' ? 6.2 : 8.5,
        cardColliderMode: 'rain-splash',
      };
    },
    getHeaderData: (intensity, timeOfDay) => {
      const tempF = timeOfDay === 'day' ? 81 : timeOfDay === 'dusk' ? 79 : 77;
      return {
        tempF,
        highF: 83,
        lowF: 76,
        conditionLabel:
          intensity === 'light'
            ? 'Tropical Depression'
            : intensity === 'moderate'
              ? 'Tropical Storm'
              : 'Strong Tropical Storm',
        summaryText:
          'Tropical Storm Warning: sweeping Caribbean spiral rainbands are lashing Old San Juan with gusty squalls and flash flood risk.',
      };
    },
    getHourly: (intensity, timeOfDay) => {
      const t = timeOfDay === 'day' ? 81 : timeOfDay === 'dusk' ? 79 : 77;
      const pct = intensity === 'severe' ? '100%' : intensity === 'moderate' ? '95%' : '85%';
      return [
        { time: 'Now', icon: 'tropical-storm', tempF: t, badge: pct, isNow: true },
        { time: '3 PM', icon: 'tropical-storm', tempF: t, badge: pct },
        { time: '4 PM', icon: 'tropical-storm', tempF: t - 1, badge: '95%' },
        { time: '5 PM', icon: 'heavy-rain', tempF: t - 1, badge: '90%' },
        { time: '6:36', icon: 'sunset', tempF: t - 2, isEvent: true },
        { time: '7 PM', icon: 'tropical-storm', tempF: t - 2, badge: '85%' },
        { time: '8 PM', icon: 'heavy-rain', tempF: t - 3, badge: '80%' },
        { time: '9 PM', icon: 'rain', tempF: t - 3, badge: '70%' },
        { time: '10 PM', icon: 'rain', tempF: t - 4, badge: '60%' },
        { time: '11 PM', icon: 'isolated-thunder', tempF: t - 4, badge: '45%' },
      ];
    },
    getDaily: () => [
      { day: 'Today', icon: 'tropical-storm', lowF: 76, highF: 83, precipChance: 95, isToday: true },
      { day: 'Thu', icon: 'heavy-rain', lowF: 76, highF: 84, precipChance: 85 },
      { day: 'Fri', icon: 'thunderstorm', lowF: 77, highF: 86, precipChance: 60 },
      { day: 'Sat', icon: 'sun-showers', lowF: 77, highF: 87, precipChance: 40 },
      { day: 'Sun', icon: 'partly-cloudy', lowF: 78, highF: 88 },
      { day: 'Mon', icon: 'sun', lowF: 78, highF: 89 },
      { day: 'Tue', icon: 'sun-showers', lowF: 78, highF: 88, precipChance: 35 },
      { day: 'Wed', icon: 'partly-cloudy', lowF: 77, highF: 88 },
      { day: 'Thu', icon: 'isolated-thunder', lowF: 77, highF: 87, precipChance: 45 },
      { day: 'Fri', icon: 'sun', lowF: 78, highF: 89 },
    ],
    getTelemetry: (intensity) => {
      const wind = intensity === 'severe' ? 68 : intensity === 'moderate' ? 58 : 38;
      const gust = intensity === 'severe' ? 86 : intensity === 'moderate' ? 74 : 50;
      const pressure = intensity === 'severe' ? '984 mb' : intensity === 'moderate' ? '992 mb' : '1001 mb';
      return [
        {
          icon: 'wind',
          title: 'Tropical Wind',
          value: `${wind} mph`,
          subtitle: `Squall gusts to ${gust} mph`,
          detail: 'Spiraling Atlantic feeder bands surge across El Morro and coastal bays.',
          testId: 'extended-primary-readout',
          isWindCompass: true,
          windSpeedMph: wind,
          windGustMph: gust,
          windBearingDeg: 95,
          windDirLabel: '95° E',
        },
        {
          icon: 'gauge',
          title: 'Pressure',
          value: pressure,
          subtitle: 'Falling steadily',
          detail: 'Broad warm-core circulation organizing north of Puerto Rico.',
        },
        {
          icon: 'droplets',
          title: 'Rainfall Total',
          value: intensity === 'severe' ? '5.8″' : '3.6″',
          subtitle: 'Flash flood risk',
          detail: 'Training tropical downpours swell mountain streams and urban drainage.',
        },
        {
          icon: 'droplets',
          title: 'Humidity',
          value: '96%',
          subtitle: 'Dew point 79°',
          detail: 'Saturated Caribbean air mass fuels deep warm-rain microphysics.',
        },
      ];
    },
  },
};

export function isExtendedWeatherMode(mode: string): mode is ExtendedWeatherMode {
  return mode in EXTENDED_CONDITIONS;
}

export function getExtendedCondition(mode: ExtendedWeatherMode): ExtendedConditionSpec {
  const spec = EXTENDED_CONDITIONS[mode];
  if (!spec) {
    throw new Error(`Extended weather condition not registered: ${mode}`);
  }
  return spec;
}

export function getRegisteredExtendedConditions(): ExtendedConditionSpec[] {
  return Object.values(EXTENDED_CONDITIONS).filter((c): c is ExtendedConditionSpec => Boolean(c));
}

export type TimeOfDay = 'day' | 'dusk' | 'night';
export type StormIntensity = 'light' | 'moderate' | 'severe';

export type RGBTuple = [number, number, number];

export interface SkyPalette {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  cloudLight: RGBTuple;
  cloudShadow: RGBTuple;
  cloudDeep: RGBTuple;
  lightningTint: RGBTuple;
  rainTint: RGBTuple;
  fallbackGradient: string;
}

export interface StormPreset {
  id: StormIntensity;
  label: string;
  farDropCount: number;
  midDropCount: number;
  nearDropCount: number;
  baseSpeed: number;
  windAngleRad: number; // Radians from vertical (positive blows to the left-downward)
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number; // Meteorological direction (from SW ~ 225)
  cloudSpeed: number;
  cloudCoverage: number;
  rainRateInPerHr: number;
  rain24hExpectedIn: number;
  minStrikeIntervalSec: number;
  maxStrikeIntervalSec: number;
  boltProbability: number;
  pressureInHg: number;
  humidityPct: number;
  feelsLikeF: number;
  tempF: number;
  highF: number;
  lowF: number;
  conditionLabel: string;
  summaryText: string;
}

export interface LightningSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  alpha: number;
  isBranch: boolean;
}

export interface CardCollider {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface HourlySlot {
  time: string;
  icon: 'thunderstorm' | 'heavy-rain' | 'rain' | 'cloudy';
  precipChance: number;
  tempF: number;
  isNow?: boolean;
}

export interface DailySlot {
  day: string;
  icon: 'thunderstorm' | 'heavy-rain' | 'rain' | 'cloudy' | 'partly-cloudy';
  precipChance: number;
  lowF: number;
  highF: number;
  isToday?: boolean;
}

const SKY_PALETTES: Record<TimeOfDay, SkyPalette> = {
  // Authentic iOS Weather daytime thunderstorm: cool steel-slate zenith, bright silver-slate cloud tops, heavy charcoal-slate storm bellies
  day: {
    zenith: [0.16, 0.215, 0.305],
    midSky: [0.25, 0.315, 0.41],
    horizon: [0.385, 0.45, 0.545],
    cloudLight: [0.54, 0.6, 0.685],
    cloudShadow: [0.21, 0.26, 0.345],
    cloudDeep: [0.095, 0.128, 0.19],
    lightningTint: [0.85, 0.92, 1.0],
    rainTint: [222, 234, 250],
    fallbackGradient: 'linear-gradient(180deg, #28364d 0%, #3d4f68 52%, #5f718a 100%)',
  },
  // Dusk thunderstorm: rich tempest indigo-slate with luminous silver-lavender cloud edges
  dusk: {
    zenith: [0.09, 0.13, 0.21],
    midSky: [0.155, 0.21, 0.31],
    horizon: [0.265, 0.31, 0.415],
    cloudLight: [0.385, 0.44, 0.545],
    cloudShadow: [0.135, 0.175, 0.255],
    cloudDeep: [0.06, 0.085, 0.138],
    lightningTint: [0.8, 0.9, 1.0],
    rainTint: [204, 222, 245],
    fallbackGradient: 'linear-gradient(180deg, #172135 0%, #27354f 52%, #434f6a 100%)',
  },
  // Night thunderstorm: Apple Weather midnight slate-navy with clearly sculpted moonlit-silver cloud tops & deep storm underbellies
  night: {
    zenith: [0.045, 0.068, 0.118],
    midSky: [0.082, 0.118, 0.188],
    horizon: [0.145, 0.195, 0.28],
    cloudLight: [0.255, 0.315, 0.425],
    cloudShadow: [0.082, 0.115, 0.178],
    cloudDeep: [0.032, 0.048, 0.085],
    lightningTint: [0.78, 0.9, 1.0],
    rainTint: [195, 216, 244],
    fallbackGradient: 'linear-gradient(180deg, #0b111e 0%, #151e30 55%, #243147 100%)',
  },
};

const STORM_PRESETS: Record<StormIntensity, StormPreset> = {
  light: {
    id: 'light',
    label: 'Light',
    farDropCount: 95,
    midDropCount: 70,
    nearDropCount: 34,
    baseSpeed: 840,
    windAngleRad: 0.09,
    windSpeedMph: 11,
    windGustMph: 17,
    windBearingDeg: 215,
    cloudSpeed: 0.68,
    cloudCoverage: 0.56,
    rainRateInPerHr: 0.14,
    rain24hExpectedIn: 0.65,
    minStrikeIntervalSec: 6.5,
    maxStrikeIntervalSec: 11.5,
    boltProbability: 0.45,
    pressureInHg: 29.82,
    humidityPct: 86,
    feelsLikeF: 61,
    tempF: 62,
    highF: 65,
    lowF: 55,
    conditionLabel: 'Scattered Thunderstorms',
    summaryText: 'Passing rain showers and distant lightning expected through 8 PM. Breezes around 11 mph.',
  },
  moderate: {
    id: 'moderate',
    label: 'Moderate',
    farDropCount: 165,
    midDropCount: 120,
    nearDropCount: 58,
    baseSpeed: 1080,
    windAngleRad: 0.145,
    windSpeedMph: 18,
    windGustMph: 26,
    windBearingDeg: 228,
    cloudSpeed: 1.0,
    cloudCoverage: 0.66,
    rainRateInPerHr: 0.42,
    rain24hExpectedIn: 1.6,
    minStrikeIntervalSec: 3.8,
    maxStrikeIntervalSec: 7.5,
    boltProbability: 0.68,
    pressureInHg: 29.68,
    humidityPct: 92,
    feelsLikeF: 59,
    tempF: 61,
    highF: 64,
    lowF: 54,
    conditionLabel: 'Thunderstorm',
    summaryText: 'Thunderstorms continuing through 9 PM with occasional cloud-to-ground lightning. Gusts up to 26 mph.',
  },
  severe: {
    id: 'severe',
    label: 'Severe',
    farDropCount: 245,
    midDropCount: 185,
    nearDropCount: 92,
    baseSpeed: 1360,
    windAngleRad: 0.22,
    windSpeedMph: 29,
    windGustMph: 44,
    windBearingDeg: 242,
    cloudSpeed: 1.48,
    cloudCoverage: 0.78,
    rainRateInPerHr: 1.15,
    rain24hExpectedIn: 3.1,
    minStrikeIntervalSec: 2.0,
    maxStrikeIntervalSec: 4.5,
    boltProbability: 0.88,
    pressureInHg: 29.46,
    humidityPct: 96,
    feelsLikeF: 55,
    tempF: 58,
    highF: 63,
    lowF: 52,
    conditionLabel: 'Heavy Thunderstorm',
    summaryText: 'Intense downpours and frequent lightning over the next 2 hours. Strong southwest gusts up to 44 mph.',
  },
};

export function getSkyPalette(timeOfDay: TimeOfDay): SkyPalette {
  return SKY_PALETTES[timeOfDay];
}

export function getStormPreset(intensity: StormIntensity): StormPreset {
  return STORM_PRESETS[intensity];
}

/**
 * Multi-stroke lightning flash brightness envelope in [0, 1].
 * Models an authentic real-world electrical discharge:
 * - Rapid ionization rise (~0-5% of duration)
 * - Primary return stroke peak
 * - Brief partial channel cooling dip
 * - Secondary restrike pulse (when doubleStrike is true)
 * - Smooth exponential afterglow inside the cloud deck
 */
export function computeLightningEnvelope(
  elapsedSec: number,
  durationSec: number,
  doubleStrike: boolean
): number {
  if (durationSec <= 0 || elapsedSec < 0 || elapsedSec >= durationSec) {
    return 0;
  }

  const u = elapsedSec / durationSec;

  // Primary return stroke
  let primary = 0;
  if (u < 0.05) {
    primary = u / 0.05;
  } else {
    primary = Math.exp(-(u - 0.05) * 8.5);
  }

  // Optional secondary restrike (classic iOS thunderstorm double-flicker)
  let secondary = 0;
  if (doubleStrike && u >= 0.22) {
    const u2 = u - 0.22;
    if (u2 < 0.045) {
      secondary = (u2 / 0.045) * 0.86;
    } else {
      secondary = 0.86 * Math.exp(-(u2 - 0.045) * 6.2);
    }
  }

  // Residual subtle cloud-chamber ionization shimmer
  const residual = 0.14 * Math.exp(-u * 3.4);

  return Math.max(0, Math.min(1, Math.max(primary, secondary) + residual * (1 - u)));
}

/**
 * Deterministic PRNG (Mulberry32) so lightning geometry generation is reproducible & testable.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an organic forked lightning bolt using recursive midpoint displacement.
 * Coordinates are in viewport CSS pixels.
 */
export function generateLightningBolt(
  originX: number,
  originY: number,
  boltHeight: number,
  horizontalSpread: number,
  seed: number
): LightningSegment[] {
  const rand = createSeededRandom(seed);
  const segments: LightningSegment[] = [];

  const targetX = originX + (rand() - 0.5) * horizontalSpread;
  const targetY = originY + Math.max(60, boltHeight);

  const subdivide = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    displacement: number,
    depth: number,
    width: number,
    alpha: number,
    isBranch: boolean
  ) => {
    if (depth === 0) {
      const relY = Math.max(0, Math.min(1, (y1 - originY) / Math.max(1, boltHeight)));
      const verticalFade =
        relY < 0.16
          ? 0.22 + (relY / 0.16) * 0.78
          : relY > 0.78
          ? Math.max(0.14, 1 - (relY - 0.78) / 0.25)
          : 1.0;
      segments.push({
        x1,
        y1,
        x2,
        y2,
        width: Math.max(0.36, width * (1 - relY * 0.48)),
        alpha: alpha * verticalFade,
        isBranch,
      });
      return;
    }

    const midX = (x1 + x2) * 0.5 + (rand() - 0.5) * displacement;
    const midY = (y1 + y2) * 0.5 + (rand() - 0.5) * displacement * 0.22;

    subdivide(x1, y1, midX, midY, displacement * 0.56, depth - 1, width, alpha, isBranch);
    subdivide(
      midX,
      midY,
      x2,
      y2,
      displacement * 0.56,
      depth - 1,
      Math.max(0.38, width * 0.9),
      alpha * 0.94,
      isBranch
    );

    // Spawn jagged downward electrical forks with genuine multi-tier iOS detail
    if (!isBranch && depth >= 2 && depth <= 4 && rand() < 0.52) {
      const branchDir = rand() < 0.5 ? -1 : 1;
      const segLen = Math.hypot(x2 - x1, y2 - y1);
      const branchLen = segLen * (0.72 + rand() * 0.65);
      const bx = midX + branchDir * branchLen * (0.34 + rand() * 0.46);
      const by = midY + branchLen * (0.68 + rand() * 0.44);
      subdivide(
        midX,
        midY,
        bx,
        by,
        displacement * 0.56,
        3,
        Math.max(0.38, width * 0.46),
        alpha * 0.64,
        true
      );
    } else if (isBranch && depth === 2 && rand() < 0.36) {
      // Delicate secondary micro-twig branching off primary fork
      const twigDir = rand() < 0.5 ? -1 : 1;
      const segLen = Math.hypot(x2 - x1, y2 - y1);
      const twigLen = segLen * (0.55 + rand() * 0.45);
      const tx = midX + twigDir * twigLen * (0.42 + rand() * 0.4);
      const ty = midY + twigLen * (0.62 + rand() * 0.38);
      subdivide(
        midX,
        midY,
        tx,
        ty,
        displacement * 0.5,
        2,
        Math.max(0.32, width * 0.58),
        alpha * 0.58,
        true
      );
    }
  };

  subdivide(originX, originY, targetX, targetY, horizontalSpread * 0.56, 5, 1.85, 1.0, false);
  return segments;
}

/**
 * Checks if a falling raindrop crossed the top edge of any weather card collider
 * between (prevX, prevY) and (nextX, nextY), returning the exact impact point and
 * spawned micro-splash droplets for authentic iOS Weather glass-edge rain bounce.
 */
export function detectCardEdgeCollision(
  prevX: number,
  prevY: number,
  nextX: number,
  nextY: number,
  colliders: readonly CardCollider[],
  seed = 1
): { hitX: number; hitY: number; splashes: SplashParticle[] } | null {
  if (nextY <= prevY || colliders.length === 0) {
    return null;
  }

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    // Did drop cross the top rim of the card?
    if (prevY <= c.top && nextY >= c.top) {
      const t = (c.top - prevY) / (nextY - prevY);
      const hitX = prevX + (nextX - prevX) * t;
      // Respect rounded corners (~14px inset) so splashes land neatly on the flat top rim
      if (hitX >= c.left + 14 && hitX <= c.right - 14) {
        const rand = createSeededRandom(seed + i * 97);
        const splashCount = 2 + Math.floor(rand() * 3); // 2 to 4 micro-droplets
        const splashes: SplashParticle[] = [];
        for (let s = 0; s < splashCount; s++) {
          const spreadAngle = -Math.PI * 0.18 - rand() * Math.PI * 0.64; // Upward fan
          const speed = 38 + rand() * 68;
          const maxLife = 0.18 + rand() * 0.16;
          splashes.push({
            x: hitX + (rand() - 0.5) * 3,
            y: c.top - 0.5,
            vx: Math.cos(spreadAngle) * speed,
            vy: Math.sin(spreadAngle) * speed,
            radius: 0.85 + rand() * 0.85,
            life: 0,
            maxLife,
          });
        }
        return { hitX, hitY: c.top, splashes };
      }
    }
  }

  return null;
}

/**
 * Computes raindrop horizontal/vertical velocity components from speed and wind angle.
 */
export function computeRainVelocity(speedPxPerSec: number, windAngleRad: number): { vx: number; vy: number } {
  return {
    vx: -Math.sin(windAngleRad) * speedPxPerSec,
    vy: Math.cos(windAngleRad) * speedPxPerSec,
  };
}

export function getHourlyForecast(intensity: StormIntensity, timeOfDay: TimeOfDay): HourlySlot[] {
  const preset = STORM_PRESETS[intensity];
  const baseTemp = preset.tempF;
  const startHour = timeOfDay === 'day' ? 14 : timeOfDay === 'dusk' ? 18 : 22;

  const formatHour = (h24: number) => {
    const mod = ((h24 % 24) + 24) % 24;
    if (mod === 0) return '12 AM';
    if (mod === 12) return '12 PM';
    return mod > 12 ? `${mod - 12} PM` : `${mod} AM`;
  };

  const offsets: Array<{
    dh: number;
    dt: number;
    icon: HourlySlot['icon'];
    precip: number;
  }> = [
    { dh: 0, dt: 0, icon: 'thunderstorm', precip: intensity === 'light' ? 75 : 95 },
    { dh: 1, dt: -1, icon: 'thunderstorm', precip: intensity === 'light' ? 70 : 90 },
    { dh: 2, dt: -2, icon: intensity === 'severe' ? 'thunderstorm' : 'heavy-rain', precip: 85 },
    { dh: 3, dt: -2, icon: 'thunderstorm', precip: 80 },
    { dh: 4, dt: -3, icon: 'heavy-rain', precip: 75 },
    { dh: 5, dt: -4, icon: 'rain', precip: 65 },
    { dh: 6, dt: -4, icon: 'rain', precip: 55 },
    { dh: 7, dt: -5, icon: 'cloudy', precip: 30 },
    { dh: 8, dt: -6, icon: 'cloudy', precip: 20 },
    { dh: 9, dt: -6, icon: 'cloudy', precip: 15 },
  ];

  return offsets.map((o, idx) => ({
    time: idx === 0 ? 'Now' : formatHour(startHour + o.dh),
    icon: o.icon,
    precipChance: o.precip,
    tempF: baseTemp + o.dt,
    isNow: idx === 0,
  }));
}

export function getTenDayForecast(intensity: StormIntensity): DailySlot[] {
  const shift = intensity === 'severe' ? -2 : intensity === 'light' ? 1 : 0;
  return [
    { day: 'Today', icon: 'thunderstorm', precipChance: 95, lowF: 54 + shift, highF: 64 + shift, isToday: true },
    { day: 'Wed', icon: 'heavy-rain', precipChance: 80, lowF: 52 + shift, highF: 61 + shift },
    { day: 'Thu', icon: 'rain', precipChance: 60, lowF: 50 + shift, highF: 60 + shift },
    { day: 'Fri', icon: 'cloudy', precipChance: 25, lowF: 51 + shift, highF: 63 + shift },
    { day: 'Sat', icon: 'partly-cloudy', precipChance: 10, lowF: 53 + shift, highF: 67 + shift },
    { day: 'Sun', icon: 'partly-cloudy', precipChance: 10, lowF: 55 + shift, highF: 69 + shift },
    { day: 'Mon', icon: 'rain', precipChance: 55, lowF: 52 + shift, highF: 62 + shift },
    { day: 'Tue', icon: 'thunderstorm', precipChance: 85, lowF: 51 + shift, highF: 60 + shift },
    { day: 'Wed', icon: 'rain', precipChance: 50, lowF: 50 + shift, highF: 61 + shift },
    { day: 'Thu', icon: 'partly-cloudy', precipChance: 15, lowF: 52 + shift, highF: 65 + shift },
  ];
}

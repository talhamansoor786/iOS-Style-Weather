import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface DustSkyPalette {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  dustHighlight: RGBTuple;
  dustShadow: RGBTuple;
  sunColor: RGBTuple;
  sunPos: [number, number]; // Normalized [0,1] X, [0,1] Y (0 = bottom, 1 = top in WebGL UV)
  sunStrength: number; // [0, 1]
  hazeFloor: number; // Lower horizon extinction density [0, 1]
  fallbackGradient: string;
}

export interface DustPreset {
  intensity: StormIntensity;
  conditionLabel: string;
  summaryText: string;
  dustOpacity: number; // Volumetric WebGL plume density [0..1]
  windSpeedPx: number; // Base horizontal wind speed in px/sec
  gustStrength: number; // Multiplier during surge
  particleCount: number; // Midground suspended silt grains
  streakCount: number; // Foreground fast wind-streaked sand grains
  wispCount: number; // Macro translucent drifting dust ribbons
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
  visibilityMiles: number;
  visibilityNote: string;
  aqi: number;
  aqiLabel: string;
  pm10UgM3: number;
  humidityPct: number;
  dewPointF: number;
  tempOffsetF: number;
}

export interface DustParticle {
  x: number;
  y: number;
  depth: number; // 0.15 (far) to 1.0 (near)
  radius: number;
  alpha: number;
  speedMult: number;
  flutterPhase: number;
  flutterFreq: number;
  flutterAmp: number;
  warmth: number; // [0..1] tint variation between pale sand and warm ochre
}

export interface DustWisp {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
  speedMult: number;
  phase: number;
}

export interface DustHourlySlot {
  time: string;
  icon: 'blowing-dust' | 'haze' | 'sun' | 'sunset' | 'moon';
  tempF: number;
  windMph: number;
  isNow?: boolean;
}

export interface DustDailySlot {
  day: string;
  icon: 'blowing-dust' | 'haze' | 'partly-cloudy' | 'sun';
  lowF: number;
  highF: number;
  isToday?: boolean;
}

/**
 * Calibrated iOS Weather Blowing Dust atmospheric palettes across Day, Dusk, and Night.
 * Modeled after arid desert haboob Mie-scattering (ochre/amber day, terracotta/copper dusk, smoky umber night).
 */
export function getDustSkyPalette(timeOfDay: TimeOfDay): DustSkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.49, 0.39, 0.29],       // Warm dusty taupe-bronze overhead
        midSky: [0.71, 0.55, 0.36],       // Sun-bleached desert ochre
        horizon: [0.85, 0.69, 0.49],      // Thick sunlit apricot-sand veil
        dustHighlight: [0.95, 0.83, 0.65],// Forward-scattered sunlit sand crest
        dustShadow: [0.45, 0.33, 0.22],   // Dense suspended silt underside
        sunColor: [1.0, 0.94, 0.8],       // Veiled pale warm desert sun
        sunPos: [0.8, 0.86],
        sunStrength: 0.92,
        hazeFloor: 0.82,
        fallbackGradient: 'linear-gradient(180deg, #7D6349 0%, #B58C5C 52%, #D9B07D 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.22, 0.16, 0.16],       // Smoky twilight umber-plum
        midSky: [0.54, 0.31, 0.22],       // Burnt terracotta dust cloud
        horizon: [0.81, 0.48, 0.28],      // Glowing desert copper-amber horizon
        dustHighlight: [0.94, 0.63, 0.4], // Low sunset rim-lit dust plume
        dustShadow: [0.24, 0.14, 0.11],   // Deep mahogany silt shadow
        sunColor: [1.0, 0.72, 0.44],      // Low copper veiled sun
        sunPos: [0.79, 0.72],
        sunStrength: 0.88,
        hazeFloor: 0.86,
        fallbackGradient: 'linear-gradient(180deg, #382929 0%, #8A4F38 54%, #CF7A47 100%)',
      };
    case 'night':
      return {
        zenith: [0.09, 0.075, 0.07],      // Deep smoky basalt-umber zenith
        midSky: [0.17, 0.135, 0.115],     // Nocturnal suspended silt brown
        horizon: [0.3, 0.23, 0.18],       // Warm dusty desert airglow horizon
        dustHighlight: [0.42, 0.33, 0.26],// Moonlit faint warm dust wisps
        dustShadow: [0.08, 0.06, 0.05],   // Dense midnight dust wall
        sunColor: [0.93, 0.88, 0.78],     // Softly veiled warm-silver moon
        sunPos: [0.78, 0.82],
        sunStrength: 0.34,
        hazeFloor: 0.78,
        fallbackGradient: 'linear-gradient(180deg, #171312 0%, #2B221D 55%, #4D3B2E 100%)',
      };
  }
}

/**
 * Physical & meteorological presets for Light, Moderate, and Severe blowing dust.
 */
export function getDustPreset(intensity: StormIntensity): DustPreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        conditionLabel: 'Dusty',
        summaryText: 'Suspended dust and breezy desert winds continuing into the evening. Gusts up to 31 mph.',
        dustOpacity: 0.52,
        windSpeedPx: 290,
        gustStrength: 1.48,
        particleCount: 150,
        streakCount: 22,
        wispCount: 14,
        windSpeedMph: 21,
        windGustMph: 31,
        windBearingDeg: 242,
        visibilityMiles: 4.0,
        visibilityNote: 'Light desert haze reducing distant horizon clarity.',
        aqi: 112,
        aqiLabel: 'Unhealthy for Sensitive',
        pm10UgM3: 168,
        humidityPct: 19,
        dewPointF: 43,
        tempOffsetF: 0,
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        conditionLabel: 'Blowing Dust',
        summaryText: 'Blowing dust advisory in effect until 8 PM. Strong outflow gusts up to 44 mph reducing visibility.',
        dustOpacity: 0.74,
        windSpeedPx: 440,
        gustStrength: 1.65,
        particleCount: 260,
        streakCount: 44,
        wispCount: 22,
        windSpeedMph: 31,
        windGustMph: 44,
        windBearingDeg: 248,
        visibilityMiles: 1.2,
        visibilityNote: 'Blowing dust is lowering visibility along open roads.',
        aqi: 168,
        aqiLabel: 'Unhealthy',
        pm10UgM3: 295,
        humidityPct: 14,
        dewPointF: 38,
        tempOffsetF: 2,
      };
    case 'severe':
      return {
        intensity: 'severe',
        conditionLabel: 'Dust Storm',
        summaryText: 'Dust storm warning active. Dense walls of blowing sand with gusts up to 62 mph and near-zero visibility.',
        dustOpacity: 0.94,
        windSpeedPx: 640,
        gustStrength: 1.85,
        particleCount: 380,
        streakCount: 72,
        wispCount: 30,
        windSpeedMph: 46,
        windGustMph: 62,
        windBearingDeg: 254,
        visibilityMiles: 0.25,
        visibilityNote: 'Dense wall of blowing sand is severely limiting visibility.',
        aqi: 264,
        aqiLabel: 'Very Unhealthy',
        pm10UgM3: 540,
        humidityPct: 10,
        dewPointF: 32,
        tempOffsetF: 4,
      };
  }
}

/**
 * Computes the smooth natural swell & decay envelope [0..1] for a triggered or natural desert wind gust.
 * Rises quickly over ~0.35s, crests around 0.55s, and trails off naturally across ~3.6 seconds.
 */
export function computeDustGustEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 3.8) return 0;
  if (elapsedSec < 0.42) {
    const t = elapsedSec / 0.42;
    return Math.sin(t * Math.PI * 0.5);
  }
  const decayT = (elapsedSec - 0.42) / 3.38;
  const baseDecay = Math.pow(Math.max(0, 1 - decayT), 1.85);
  const secondaryRipple = 1 + 0.14 * Math.sin(elapsedSec * 4.2);
  return Math.min(1, Math.max(0, baseDecay * secondaryRipple));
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
 * Deterministically creates airborne sand grains & suspended silt motes across parallax depth planes.
 */
export function generateDustParticles(
  count: number,
  width: number,
  height: number,
  seed = 7319
): DustParticle[] {
  const rand = mulberry32(seed);
  const particles: DustParticle[] = [];

  for (let i = 0; i < count; i++) {
    const depth = 0.18 + Math.pow(rand(), 1.35) * 0.82;
    particles.push({
      x: rand() * width,
      y: rand() * height,
      depth,
      radius: 0.45 + depth * 1.05 + rand() * 0.35,
      alpha: 0.14 + depth * 0.34 + rand() * 0.12,
      speedMult: 0.55 + depth * 1.2 + rand() * 0.35,
      flutterPhase: rand() * Math.PI * 2,
      flutterFreq: 1.1 + rand() * 2.4,
      flutterAmp: 12 + depth * 28,
      warmth: rand(),
    });
  }

  return particles;
}

/**
 * Deterministically creates elongated macro dust ribbons for layered atmospheric drift.
 */
export function generateDustWisps(
  count: number,
  width: number,
  height: number,
  seed = 4091
): DustWisp[] {
  const rand = mulberry32(seed);
  const wisps: DustWisp[] = [];

  for (let i = 0; i < count; i++) {
    const scale = 0.6 + rand() * 1.1;
    wisps.push({
      x: rand() * (width + 480) - 240,
      y: height * (0.12 + rand() * 0.88),
      rx: (160 + rand() * 260) * scale,
      ry: (26 + rand() * 58) * scale,
      alpha: 0.045 + rand() * 0.085,
      speedMult: 0.32 + rand() * 0.78,
      phase: rand() * Math.PI * 2,
    });
  }

  return wisps;
}

/**
 * Advances a dust grain along the prevailing desert outflow wind with turbulent eddy lift & seamless wrap.
 */
export function stepDustParticle(
  p: DustParticle,
  dtSec: number,
  baseWindPx: number,
  gustFactor: number,
  simTime: number,
  width: number,
  height: number
): void {
  const vx = baseWindPx * p.speedMult * gustFactor;
  // Subtle upward thermal lift + swirling vertical turbulence
  const eddyVy =
    Math.sin(simTime * p.flutterFreq + p.flutterPhase) * p.flutterAmp * (0.7 + 0.45 * gustFactor) -
    14 * p.depth * (gustFactor - 0.85);

  p.x += vx * dtSec;
  p.y += eddyVy * dtSec;

  const margin = 32;
  if (p.x > width + margin) {
    p.x = -margin - (p.x - (width + margin)) % 60;
    p.y = (p.y + height * 0.37) % height;
  } else if (p.x < -margin) {
    p.x = width + margin;
  }

  if (p.y < -margin) {
    p.y = height + margin;
  } else if (p.y > height + margin) {
    p.y = -margin;
  }
}

export function getDustTemperature(timeOfDay: TimeOfDay, intensity: StormIntensity): {
  tempF: number;
  highF: number;
  lowF: number;
} {
  const offset = getDustPreset(intensity).tempOffsetF;
  const highF = 98 + offset;
  const lowF = 72 + Math.floor(offset / 2);

  if (timeOfDay === 'day') {
    return { tempF: 94 + offset, highF, lowF };
  }
  if (timeOfDay === 'dusk') {
    return { tempF: 86 + offset, highF, lowF };
  }
  return { tempF: 75 + Math.floor(offset / 2), highF, lowF };
}

export function getDustHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): DustHourlySlot[] {
  const preset = getDustPreset(intensity);
  const { tempF } = getDustTemperature(timeOfDay, intensity);
  const baseWind = preset.windSpeedMph;

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: 'blowing-dust', tempF, windMph: baseWind, isNow: true },
      { time: '11 PM', icon: 'blowing-dust', tempF: tempF - 1, windMph: Math.max(12, baseWind - 3) },
      { time: '12 AM', icon: 'haze', tempF: tempF - 2, windMph: Math.max(10, baseWind - 6) },
      { time: '1 AM', icon: 'haze', tempF: tempF - 3, windMph: Math.max(9, baseWind - 8) },
      { time: '2 AM', icon: 'moon', tempF: tempF - 4, windMph: 10 },
      { time: '3 AM', icon: 'moon', tempF: tempF - 5, windMph: 8 },
      { time: '4 AM', icon: 'moon', tempF: tempF - 5, windMph: 7 },
      { time: '5 AM', icon: 'moon', tempF: tempF - 4, windMph: 7 },
      { time: '6 AM', icon: 'sunset', tempF: tempF - 3, windMph: 8 },
      { time: '7 AM', icon: 'sun', tempF: tempF + 1, windMph: 10 },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: 'blowing-dust', tempF, windMph: baseWind, isNow: true },
      { time: '7 PM', icon: 'blowing-dust', tempF: tempF - 2, windMph: baseWind + 2 },
      { time: '7:24', icon: 'sunset', tempF: tempF - 3, windMph: baseWind },
      { time: '8 PM', icon: 'blowing-dust', tempF: tempF - 5, windMph: Math.max(14, baseWind - 4) },
      { time: '9 PM', icon: 'haze', tempF: tempF - 7, windMph: Math.max(12, baseWind - 8) },
      { time: '10 PM', icon: 'haze', tempF: tempF - 9, windMph: 14 },
      { time: '11 PM', icon: 'moon', tempF: tempF - 11, windMph: 11 },
      { time: '12 AM', icon: 'moon', tempF: tempF - 12, windMph: 9 },
      { time: '1 AM', icon: 'moon', tempF: tempF - 13, windMph: 8 },
      { time: '2 AM', icon: 'moon', tempF: tempF - 14, windMph: 7 },
    ];
  }

  return [
    { time: 'Now', icon: 'blowing-dust', tempF, windMph: baseWind, isNow: true },
    { time: '3 PM', icon: 'blowing-dust', tempF: tempF + 2, windMph: baseWind + 4 },
    { time: '4 PM', icon: 'blowing-dust', tempF: tempF + 3, windMph: baseWind + 6 },
    { time: '5 PM', icon: 'blowing-dust', tempF: tempF + 1, windMph: baseWind + 3 },
    { time: '6 PM', icon: 'blowing-dust', tempF: tempF - 3, windMph: baseWind },
    { time: '7 PM', icon: 'haze', tempF: tempF - 7, windMph: Math.max(14, baseWind - 6) },
    { time: '7:24', icon: 'sunset', tempF: tempF - 9, windMph: Math.max(12, baseWind - 9) },
    { time: '8 PM', icon: 'haze', tempF: tempF - 12, windMph: 14 },
    { time: '9 PM', icon: 'moon', tempF: tempF - 15, windMph: 11 },
    { time: '10 PM', icon: 'moon', tempF: tempF - 17, windMph: 9 },
  ];
}

export function getDustTenDayForecast(intensity: StormIntensity): DustDailySlot[] {
  const offset = getDustPreset(intensity).tempOffsetF;
  return [
    { day: 'Today', icon: 'blowing-dust', lowF: 72 + Math.floor(offset / 2), highF: 98 + offset, isToday: true },
    { day: 'Wed', icon: 'haze', lowF: 71, highF: 96 },
    { day: 'Thu', icon: 'sun', lowF: 70, highF: 97 },
    { day: 'Fri', icon: 'sun', lowF: 73, highF: 101 },
    { day: 'Sat', icon: 'partly-cloudy', lowF: 74, highF: 100 },
    { day: 'Sun', icon: 'blowing-dust', lowF: 72, highF: 95 },
    { day: 'Mon', icon: 'haze', lowF: 69, highF: 93 },
    { day: 'Tue', icon: 'sun', lowF: 68, highF: 94 },
    { day: 'Wed', icon: 'sun', lowF: 71, highF: 98 },
    { day: 'Thu', icon: 'sun', lowF: 73, highF: 100 },
  ];
}

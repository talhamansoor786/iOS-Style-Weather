import type { RGBTuple, StormIntensity, TimeOfDay } from './stormEngine';

export interface CloudySkyPalette {
  zenith: RGBTuple;
  midSky: RGBTuple;
  horizon: RGBTuple;
  cloudLight: RGBTuple;      // Sunlit / moonlit cumulus top & silver-lining rim
  cloudMid: RGBTuple;        // Main volumetric cloud body
  cloudShadow: RGBTuple;     // Self-shadowed cloud base / underside
  celestialColor: RGBTuple;  // Diffused sun (day/dusk) or moon (night) scatter glow
  celestialPos: [number, number]; // Normalized [0,1] X, [0,1] Y (0 = bottom, 1 = top in WebGL UV)
  celestialStrength: number; // [0..1]
  rayStrength: number;       // Crepuscular sunbeam / moonbeam shaft strength [0..1]
  fallbackGradient: string;
}

export interface CloudyPreset {
  intensity: StormIntensity;
  coverageLabel: string;     // 'Partly' | 'Mostly' | 'Overcast'
  conditionLabel: string;    // 'Partly Cloudy' | 'Mostly Cloudy' | 'Overcast'
  summaryText: string;
  cloudCover: number;        // [0..1] volumetric sky coverage
  cloudDepth: number;        // Self-shadow thickness [0..1]
  driftSpeed: number;        // Horizontal drift velocity multiplier
  wispCount: number;         // Foreground translucent mist wisps
  coverPct: number;          // UI Cloud Cover %
  layerName: string;         // Cloud deck classification
  ceilingFt: number;         // Cloud base altitude in feet
  windSpeedMph: number;
  windGustMph: number;
  windBearingDeg: number;
  visibilityMiles: number;
  visibilityNote: string;
  humidityPct: number;
  dewPointF: number;
  feelsLikeOffsetF: number;
}

export interface CloudWisp {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
  speedPx: number;
  phase: number;
}

export interface CloudyHourlySlot {
  time: string;
  icon: 'cloudy' | 'partly-cloudy' | 'moon-cloudy' | 'sun' | 'sunset';
  tempF: number;
  coverPct: number;
  isNow?: boolean;
  isEvent?: boolean;
}

export interface CloudyDailySlot {
  day: string;
  icon: 'cloudy' | 'partly-cloudy' | 'sun';
  lowF: number;
  highF: number;
  isToday?: boolean;
}

/**
 * Calibrated Apple iOS Weather Cloudy palettes across Day, Dusk, and Night.
 * Balances pearlescent sunlit silver-white cloud crests against cool coastal blue-slate sky
 * (Day), rose-amber underlit twilight clouds (Dusk), and moonlit silver-lined night decks (Night).
 */
export function getCloudySkyPalette(timeOfDay: TimeOfDay): CloudySkyPalette {
  switch (timeOfDay) {
    case 'day':
      return {
        zenith: [0.32, 0.45, 0.62],         // Cool coastal blue-slate zenith
        midSky: [0.48, 0.59, 0.72],         // Soft airy mid-sky blue-gray
        horizon: [0.66, 0.73, 0.81],        // Pale silver-mist horizon
        cloudLight: [0.96, 0.97, 0.99],     // Luminous sunlit silver-white cloud crest
        cloudMid: [0.76, 0.81, 0.87],       // Pearlescent dove-gray body
        cloudShadow: [0.43, 0.5, 0.59],     // Cool slate-blue cumulus underside
        celestialColor: [1.0, 0.98, 0.93],  // Soft diffused warm-white daylight
        celestialPos: [0.79, 0.87],
        celestialStrength: 0.78,
        rayStrength: 0.52,
        fallbackGradient: 'linear-gradient(180deg, #52739E 0%, #7B96B8 52%, #A8BACF 100%)',
      };
    case 'dusk':
      return {
        zenith: [0.16, 0.21, 0.35],         // Deep twilight periwinkle-indigo
        midSky: [0.35, 0.34, 0.47],         // Soft dusty violet-slate
        horizon: [0.64, 0.46, 0.48],        // Warm muted rose-apricot horizon
        cloudLight: [0.96, 0.7, 0.55],      // Peach-coral twilight rim light
        cloudMid: [0.47, 0.44, 0.55],       // Lavender-slate cloud body
        cloudShadow: [0.22, 0.23, 0.33],    // Deep cool plum-slate core
        celestialColor: [1.0, 0.75, 0.54],  // Warm golden-rose sunset scatter
        celestialPos: [0.78, 0.72],
        celestialStrength: 0.86,
        rayStrength: 0.65,
        fallbackGradient: 'linear-gradient(180deg, #293659 0%, #595778 52%, #A3757A 100%)',
      };
    case 'night':
      return {
        zenith: [0.055, 0.088, 0.16],       // Deep nocturnal slate-navy
        midSky: [0.095, 0.145, 0.235],      // Calm midnight blue-slate
        horizon: [0.15, 0.215, 0.32],       // Subtle marine-layer horizon lift
        cloudLight: [0.54, 0.64, 0.77],     // Silver-blue moonlit cloud lining
        cloudMid: [0.19, 0.25, 0.35],       // Drifting steel-navy cloud mass
        cloudShadow: [0.085, 0.12, 0.185],  // Deep midnight cloud underside
        celestialColor: [0.84, 0.91, 1.0],  // Crisp cool lunar silver halo
        celestialPos: [0.78, 0.84],
        celestialStrength: 0.58,
        rayStrength: 0.28,
        fallbackGradient: 'linear-gradient(180deg, #0E1629 0%, #18253C 54%, #263752 100%)',
      };
  }
}

/**
 * Cloud coverage presets mapped onto the shared 3-step selector ('light' = Partly, 'moderate' = Mostly, 'severe' = Overcast).
 */
export function getCloudyPreset(intensity: StormIntensity): CloudyPreset {
  switch (intensity) {
    case 'light':
      return {
        intensity: 'light',
        coverageLabel: 'Partly',
        conditionLabel: 'Partly Cloudy',
        summaryText: 'Scattered coastal clouds with bright intervals of filtered light through late afternoon.',
        cloudCover: 0.45,
        cloudDepth: 0.52,
        driftSpeed: 0.85,
        wispCount: 10,
        coverPct: 45,
        layerName: 'Scattered Cumulus',
        ceilingFt: 4200,
        windSpeedMph: 10,
        windGustMph: 15,
        windBearingDeg: 282,
        visibilityMiles: 10,
        visibilityNote: 'Clear coastal sightlines beneath scattered cloud decks.',
        humidityPct: 68,
        dewPointF: 53,
        feelsLikeOffsetF: 0,
      };
    case 'moderate':
      return {
        intensity: 'moderate',
        coverageLabel: 'Mostly',
        conditionLabel: 'Mostly Cloudy',
        summaryText: 'Mostly cloudy conditions continuing for the rest of the day. Gentle onshore breezes up to 19 mph.',
        cloudCover: 0.72,
        cloudDepth: 0.74,
        driftSpeed: 1.05,
        wispCount: 16,
        coverPct: 72,
        layerName: 'Stratocumulus Deck',
        ceilingFt: 2600,
        windSpeedMph: 13,
        windGustMph: 19,
        windBearingDeg: 288,
        visibilityMiles: 9,
        visibilityNote: 'Good visibility with a light marine mist near the coast.',
        humidityPct: 76,
        dewPointF: 56,
        feelsLikeOffsetF: -1,
      };
    case 'severe':
      return {
        intensity: 'severe',
        coverageLabel: 'Overcast',
        conditionLabel: 'Overcast',
        summaryText: 'Thick marine stratus overcast holding steady through tonight with cool, damp coastal air.',
        cloudCover: 0.94,
        cloudDepth: 0.92,
        driftSpeed: 1.25,
        wispCount: 22,
        coverPct: 96,
        layerName: 'Dense Marine Stratus',
        ceilingFt: 1400,
        windSpeedMph: 16,
        windGustMph: 24,
        windBearingDeg: 294,
        visibilityMiles: 6,
        visibilityNote: 'Low cloud ceiling softens distant hills along the bay.',
        humidityPct: 84,
        dewPointF: 58,
        feelsLikeOffsetF: -3,
      };
  }
}

/**
 * Smooth envelope [0..1] for the user-triggered "Cloud Break" sunbeam/moonbeam parting effect.
 * Opens gently over 0.9s, holds luminous rays briefly, and softly closes over ~4.8s.
 */
export function computeCloudBreakEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec > 5.4) return 0;
  if (elapsedSec < 1.0) {
    const t = elapsedSec / 1.0;
    return t * t * (3 - 2 * t);
  }
  if (elapsedSec < 2.2) {
    return 1.0;
  }
  const decayT = (elapsedSec - 2.2) / 3.2;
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
 * Deterministically builds soft foreground drifting cloud wisps for multi-plane parallax.
 */
export function generateCloudWisps(
  count: number,
  width: number,
  height: number,
  seed = 5821
): CloudWisp[] {
  const rand = mulberry32(seed);
  const wisps: CloudWisp[] = [];
  for (let i = 0; i < count; i++) {
    const scale = 0.75 + rand() * 1.15;
    wisps.push({
      x: rand() * (width + 640) - 320,
      y: height * (0.04 + rand() * 0.72),
      rx: (200 + rand() * 320) * scale,
      ry: (68 + rand() * 115) * scale,
      alpha: 0.04 + rand() * 0.075,
      speedPx: 14 + rand() * 26,
      phase: rand() * Math.PI * 2,
    });
  }
  return wisps;
}

/**
 * Advances a foreground cloud wisp smoothly across the viewport with seamless horizontal wrap.
 */
export function stepCloudWisp(
  w: CloudWisp,
  dtSec: number,
  driftMult: number,
  simTime: number,
  width: number
): void {
  w.x += w.speedPx * driftMult * dtSec;
  w.y += Math.sin(simTime * 0.25 + w.phase) * 3.5 * dtSec;
  if (w.x - w.rx > width + 80) {
    w.x = -w.rx - 60;
  }
}

export function getCloudyTemperature(
  timeOfDay: TimeOfDay,
  intensity: StormIntensity
): { tempF: number; highF: number; lowF: number; feelsLikeF: number } {
  const preset = getCloudyPreset(intensity);
  const highF = intensity === 'light' ? 68 : intensity === 'moderate' ? 66 : 63;
  const lowF = intensity === 'light' ? 53 : intensity === 'moderate' ? 52 : 51;

  const baseTemp =
    timeOfDay === 'day'
      ? intensity === 'light'
        ? 66
        : intensity === 'moderate'
          ? 64
          : 61
      : timeOfDay === 'dusk'
        ? intensity === 'light'
          ? 60
          : intensity === 'moderate'
            ? 59
            : 57
        : 54;

  return {
    tempF: baseTemp,
    highF,
    lowF,
    feelsLikeF: baseTemp + preset.feelsLikeOffsetF,
  };
}

export function getCloudyHourlyForecast(
  intensity: StormIntensity,
  timeOfDay: TimeOfDay
): CloudyHourlySlot[] {
  const preset = getCloudyPreset(intensity);
  const { tempF } = getCloudyTemperature(timeOfDay, intensity);
  const primaryDayIcon: 'cloudy' | 'partly-cloudy' =
    intensity === 'light' ? 'partly-cloudy' : 'cloudy';

  if (timeOfDay === 'night') {
    return [
      { time: 'Now', icon: intensity === 'severe' ? 'cloudy' : 'moon-cloudy', tempF, coverPct: preset.coverPct, isNow: true },
      { time: '11 PM', icon: 'moon-cloudy', tempF: tempF - 1, coverPct: preset.coverPct },
      { time: '12 AM', icon: 'cloudy', tempF: tempF - 1, coverPct: Math.min(98, preset.coverPct + 6) },
      { time: '1 AM', icon: 'cloudy', tempF: tempF - 2, coverPct: Math.min(98, preset.coverPct + 8) },
      { time: '2 AM', icon: 'cloudy', tempF: tempF - 2, coverPct: Math.min(98, preset.coverPct + 5) },
      { time: '3 AM', icon: 'moon-cloudy', tempF: tempF - 2, coverPct: preset.coverPct },
      { time: '4 AM', icon: 'moon-cloudy', tempF: tempF - 2, coverPct: preset.coverPct },
      { time: '5 AM', icon: 'moon-cloudy', tempF: tempF - 1, coverPct: Math.max(40, preset.coverPct - 8) },
      { time: '6:58', icon: 'sunset', tempF: tempF, coverPct: Math.max(35, preset.coverPct - 10), isEvent: true },
      { time: '8 AM', icon: 'partly-cloudy', tempF: tempF + 4, coverPct: Math.max(30, preset.coverPct - 18) },
    ];
  }

  if (timeOfDay === 'dusk') {
    return [
      { time: 'Now', icon: primaryDayIcon, tempF, coverPct: preset.coverPct, isNow: true },
      { time: '6 PM', icon: primaryDayIcon, tempF: tempF - 1, coverPct: preset.coverPct },
      { time: '6:48', icon: 'sunset', tempF: tempF - 2, coverPct: preset.coverPct, isEvent: true },
      { time: '7 PM', icon: 'moon-cloudy', tempF: tempF - 3, coverPct: Math.min(96, preset.coverPct + 4) },
      { time: '8 PM', icon: 'cloudy', tempF: tempF - 4, coverPct: Math.min(98, preset.coverPct + 8) },
      { time: '9 PM', icon: 'cloudy', tempF: tempF - 5, coverPct: Math.min(98, preset.coverPct + 6) },
      { time: '10 PM', icon: 'moon-cloudy', tempF: tempF - 5, coverPct: preset.coverPct },
      { time: '11 PM', icon: 'moon-cloudy', tempF: tempF - 6, coverPct: preset.coverPct },
      { time: '12 AM', icon: 'moon-cloudy', tempF: tempF - 6, coverPct: Math.max(40, preset.coverPct - 6) },
      { time: '1 AM', icon: 'cloudy', tempF: tempF - 7, coverPct: preset.coverPct },
    ];
  }

  return [
    { time: 'Now', icon: primaryDayIcon, tempF, coverPct: preset.coverPct, isNow: true },
    { time: '2 PM', icon: primaryDayIcon, tempF: tempF + 2, coverPct: preset.coverPct },
    { time: '3 PM', icon: intensity === 'severe' ? 'cloudy' : 'partly-cloudy', tempF: tempF + 2, coverPct: Math.max(35, preset.coverPct - 8) },
    { time: '4 PM', icon: primaryDayIcon, tempF: tempF + 1, coverPct: preset.coverPct },
    { time: '5 PM', icon: 'cloudy', tempF: tempF - 1, coverPct: Math.min(98, preset.coverPct + 6) },
    { time: '6 PM', icon: 'cloudy', tempF: tempF - 3, coverPct: Math.min(98, preset.coverPct + 8) },
    { time: '6:48', icon: 'sunset', tempF: tempF - 5, coverPct: preset.coverPct, isEvent: true },
    { time: '7 PM', icon: 'moon-cloudy', tempF: tempF - 6, coverPct: preset.coverPct },
    { time: '8 PM', icon: 'moon-cloudy', tempF: tempF - 8, coverPct: Math.max(40, preset.coverPct - 6) },
    { time: '9 PM', icon: 'cloudy', tempF: tempF - 9, coverPct: preset.coverPct },
  ];
}

export function getCloudyTenDayForecast(intensity: StormIntensity): CloudyDailySlot[] {
  const todayIcon: 'cloudy' | 'partly-cloudy' = intensity === 'light' ? 'partly-cloudy' : 'cloudy';
  const highToday = intensity === 'light' ? 68 : intensity === 'moderate' ? 66 : 63;
  return [
    { day: 'Today', icon: todayIcon, lowF: 52, highF: highToday, isToday: true },
    { day: 'Wed', icon: 'cloudy', lowF: 53, highF: 64 },
    { day: 'Thu', icon: 'partly-cloudy', lowF: 52, highF: 67 },
    { day: 'Fri', icon: 'partly-cloudy', lowF: 54, highF: 69 },
    { day: 'Sat', icon: 'sun', lowF: 55, highF: 72 },
    { day: 'Sun', icon: 'partly-cloudy', lowF: 53, highF: 68 },
    { day: 'Mon', icon: 'cloudy', lowF: 51, highF: 63 },
    { day: 'Tue', icon: 'cloudy', lowF: 52, highF: 64 },
    { day: 'Wed', icon: 'partly-cloudy', lowF: 53, highF: 67 },
    { day: 'Thu', icon: 'sun', lowF: 54, highF: 70 },
  ];
}

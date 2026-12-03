import type { StormIntensity } from './stormEngine';
import type { WeatherMode } from './clearEngine';

export type CloudGenusId =
  | 'cumulus'
  | 'cirrus'
  | 'cirrostratus'
  | 'altostratus'
  | 'altocumulus'
  | 'stratus'
  | 'stratocumulus'
  | 'nimbostratus'
  | 'cumulonimbus'
  | 'mammatus'
  | 'lenticular'
  | 'kelvin-helmholtz'
  | 'cirrocumulus'
  | 'nacreous';

export type CloudCategory =
  | 'Fair, Sunny & Calm'
  | 'Approaching Warm Front / Weather Change'
  | 'Overcast, Gloomy & Drizzly'
  | 'Steady, Prolonged Rain or Snow'
  | 'Thunderstorms & Severe Weather'
  | 'Strong Winds & Mountainous Air'
  | 'Cold, Crisp Winter / High-Altitude Ice';

/**
 * Numeric shader archetype passed to WebGL sky shaders (`u_cloudStyle`)
 * so each meteorological family renders its own distinct geometric structure.
 */
export type CloudShaderStyle =
  | 0 // Cumulonimbus (towering sculpted storm anvil + shelf)
  | 1 // Cumulus + Cirrus (flat-bottomed sunlit fair-weather domes + fibrous mare's tails)
  | 2 // Cirrostratus + 22° ice halo veil
  | 3 // Altostratus / Altocumulus (watery uniform mid-sheet + mackerel cellular flock lanes)
  | 4 // Stratus / Stratocumulus (low flat misty ceiling or rolling honeycomb overcast)
  | 5 // Nimbostratus (thick featureless dark rain/snow deck dissolving into precipitation curtains)
  | 6 // Mammatus + Cumulonimbus (drooping cellular pouch lobes hanging from brooding anvil)
  | 7 // Lenticular + Kelvin-Helmholtz (aerodynamic mountain saucers + curling breaking-wave crests)
  | 8 // Cirrocumulus (high delicate crisp pearl-ice mackerel ripples)
  | 9; // Nacreous + Cirrocumulus (iridescent polar stratospheric mother-of-pearl ribbons + ice ripples)

export interface CloudGenusMeta {
  id: CloudGenusId;
  name: string;
  category: CloudCategory;
  altitude: string;
}

export const CLOUD_GENERA: Record<CloudGenusId, CloudGenusMeta> = {
  cumulus: {
    id: 'cumulus',
    name: 'Cumulus',
    category: 'Fair, Sunny & Calm',
    altitude: 'Low · 2,000–6,500 ft',
  },
  cirrus: {
    id: 'cirrus',
    name: 'Cirrus',
    category: 'Fair, Sunny & Calm',
    altitude: 'High · 20,000–40,000 ft',
  },
  cirrostratus: {
    id: 'cirrostratus',
    name: 'Cirrostratus',
    category: 'Approaching Warm Front / Weather Change',
    altitude: 'High · 20,000–40,000 ft',
  },
  altostratus: {
    id: 'altostratus',
    name: 'Altostratus',
    category: 'Approaching Warm Front / Weather Change',
    altitude: 'Mid · 6,500–20,000 ft',
  },
  altocumulus: {
    id: 'altocumulus',
    name: 'Altocumulus',
    category: 'Approaching Warm Front / Weather Change',
    altitude: 'Mid · 6,500–20,000 ft',
  },
  stratus: {
    id: 'stratus',
    name: 'Stratus',
    category: 'Overcast, Gloomy & Drizzly',
    altitude: 'Low · Surface–6,500 ft',
  },
  stratocumulus: {
    id: 'stratocumulus',
    name: 'Stratocumulus',
    category: 'Overcast, Gloomy & Drizzly',
    altitude: 'Low · 2,000–6,500 ft',
  },
  nimbostratus: {
    id: 'nimbostratus',
    name: 'Nimbostratus',
    category: 'Steady, Prolonged Rain or Snow',
    altitude: 'Low–Mid · 2,000–10,000 ft',
  },
  cumulonimbus: {
    id: 'cumulonimbus',
    name: 'Cumulonimbus',
    category: 'Thunderstorms & Severe Weather',
    altitude: 'Vertical · 2,000–50,000 ft',
  },
  mammatus: {
    id: 'mammatus',
    name: 'Mammatus',
    category: 'Thunderstorms & Severe Weather',
    altitude: 'Anvil Base · 12,000–30,000 ft',
  },
  lenticular: {
    id: 'lenticular',
    name: 'Lenticular',
    category: 'Strong Winds & Mountainous Air',
    altitude: 'Mid–Wave · 6,500–24,000 ft',
  },
  'kelvin-helmholtz': {
    id: 'kelvin-helmholtz',
    name: 'Kelvin-Helmholtz',
    category: 'Strong Winds & Mountainous Air',
    altitude: 'Shear Layer · 10,000–25,000 ft',
  },
  cirrocumulus: {
    id: 'cirrocumulus',
    name: 'Cirrocumulus',
    category: 'Cold, Crisp Winter / High-Altitude Ice',
    altitude: 'High · 20,000–40,000 ft',
  },
  nacreous: {
    id: 'nacreous',
    name: 'Nacreous',
    category: 'Cold, Crisp Winter / High-Altitude Ice',
    altitude: 'Stratosphere · 50,000–80,000 ft',
  },
};

export interface WeatherCloudProfile {
  primary: CloudGenusId;
  secondary?: CloudGenusId;
  shaderStyle: CloudShaderStyle;
  /** Subtle secondary style mix weight in [0, 1] for hybrid skies (e.g. Mammatus under Cumulonimbus) */
  featureStrength: number;
  label: string;
}

function makeProfile(
  primary: CloudGenusId,
  shaderStyle: CloudShaderStyle,
  featureStrength: number,
  secondary?: CloudGenusId
): WeatherCloudProfile {
  const names = secondary
    ? `${CLOUD_GENERA[primary].name} · ${CLOUD_GENERA[secondary].name}`
    : CLOUD_GENERA[primary].name;
  return {
    primary,
    secondary,
    shaderStyle,
    featureStrength,
    label: names,
  };
}

/**
 * Returns the authentic meteorological cloud formation for every weather condition and intensity.
 */
export function getCloudProfileForWeather(
  mode: WeatherMode,
  intensity: StormIntensity = 'moderate'
): WeatherCloudProfile {
  switch (mode) {
    // 1. Fair, Sunny & Calm
    case 'clear':
      return makeProfile('cirrus', 1, 0.55, 'cumulus');
    case 'sun-showers':
      return makeProfile('cumulus', 1, 0.85, 'cirrus');

    // 2. Approaching Warm Front / Weather Change
    case 'haze':
      return makeProfile('cirrostratus', 2, 0.72, 'altostratus');
    case 'smoky':
      return makeProfile('altostratus', 3, 0.55);
    case 'breezy':
      return intensity === 'severe'
        ? makeProfile('altocumulus', 3, 0.82, 'lenticular')
        : makeProfile('cirrus', 1, 0.75, 'altocumulus');
    case 'cloudy':
      if (intensity === 'light') {
        return makeProfile('cumulus', 1, 0.78, 'altocumulus');
      }
      if (intensity === 'moderate') {
        return makeProfile('stratocumulus', 4, 0.75, 'altostratus');
      }
      return makeProfile('stratus', 4, 0.92, 'stratocumulus');

    // 3. Overcast, Gloomy & Drizzly
    case 'fog':
      return makeProfile('stratus', 4, 0.95);
    case 'drizzle':
      return makeProfile('stratus', 4, 0.88, 'stratocumulus');
    case 'freezing-drizzle':
      return makeProfile('stratus', 4, 0.9);
    case 'wintry-mix':
      return makeProfile('stratocumulus', 4, 0.82, 'nimbostratus');

    // 4. Steady, Prolonged Rain or Snow
    case 'rain':
      return makeProfile('nimbostratus', 5, 0.82);
    case 'heavy-rain':
      return makeProfile('nimbostratus', 5, 0.96);
    case 'snow':
      return makeProfile('nimbostratus', 5, 0.88);
    case 'blizzard':
      return makeProfile('nimbostratus', 5, 0.96);
    case 'freezing-rain':
      return makeProfile('nimbostratus', 5, 0.9);
    case 'sleet':
      return makeProfile('altostratus', 3, 0.78, 'nimbostratus');

    // 5. Thunderstorms & Severe Weather
    case 'thunderstorm':
      return intensity === 'severe'
        ? makeProfile('cumulonimbus', 6, 0.72, 'mammatus')
        : makeProfile('cumulonimbus', 0, 0.92);
    case 'isolated-thunderstorm':
      return makeProfile('cumulonimbus', 0, 0.86, 'altocumulus');
    case 'scattered-thunderstorm':
      return makeProfile('cumulonimbus', 0, 0.92);
    case 'strong-storms':
      return makeProfile('mammatus', 6, 0.94, 'cumulonimbus');
    case 'hail':
      return makeProfile('mammatus', 6, 0.86, 'cumulonimbus');
    case 'hurricane':
      return makeProfile('cumulonimbus', 0, 0.98);
    case 'tropical-storm':
      return makeProfile('cumulonimbus', 0, 0.9);

    // 6. Strong Winds & Mountainous Air
    case 'windy':
      return makeProfile('lenticular', 7, 0.92, 'kelvin-helmholtz');
    case 'dust':
      return makeProfile('lenticular', 7, 0.58, 'altostratus');

    // 7. Cold, Crisp Winter / High-Altitude Ice
    case 'frigid':
      return makeProfile('nacreous', 9, 0.92, 'cirrocumulus');
    case 'flurries':
      return makeProfile('cirrocumulus', 8, 0.84, 'altostratus');
    case 'sun-flurries':
      return makeProfile('cirrocumulus', 8, 0.88, 'cirrostratus');
    case 'blowing-snow':
      return makeProfile('cirrostratus', 2, 0.78, 'nacreous');
  }
}

export const ALL_CLOUD_GENERA: CloudGenusId[] = Object.keys(CLOUD_GENERA) as CloudGenusId[];

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CLOUD_GENERA,
  CLOUD_GENERA,
  getCloudProfileForWeather,
  type CloudGenusId,
} from './cloudTaxonomy';
import type { WeatherMode } from './clearEngine';
import { getRegisteredExtendedConditions } from './extendedWeatherEngine';

const ALL_MODES: WeatherMode[] = [
  'clear',
  'cloudy',
  'fog',
  'haze',
  'smoky',
  'breezy',
  'windy',
  'drizzle',
  'heavy-rain',
  'thunderstorm',
  'dust',
  ...getRegisteredExtendedConditions().map((c) => c.id),
];

test('all 14 requested meteorological cloud types are represented across the 29 weather modes', () => {
  assert.equal(ALL_CLOUD_GENERA.length, 14);
  const covered = new Set<CloudGenusId>();

  for (const mode of ALL_MODES) {
    for (const intensity of ['light', 'moderate', 'severe'] as const) {
      const profile = getCloudProfileForWeather(mode, intensity);
      assert.ok(CLOUD_GENERA[profile.primary], `Missing genus meta for ${mode}`);
      assert.ok(profile.label.length > 0);
      assert.ok(profile.featureStrength > 0 && profile.featureStrength <= 1);
      covered.add(profile.primary);
      if (profile.secondary) {
        covered.add(profile.secondary);
      }
    }
  }

  for (const genus of ALL_CLOUD_GENERA) {
    assert.ok(covered.has(genus), `Expected cloud type "${genus}" to be mapped to at least one weather mode`);
  }
});

test('key meteorological pairings match authentic cloud genera', () => {
  // Fair, Sunny & Calm
  const clear = getCloudProfileForWeather('clear', 'moderate');
  assert.equal(clear.primary, 'cirrus');
  assert.equal(clear.secondary, 'cumulus');

  const sunShowers = getCloudProfileForWeather('sun-showers', 'moderate');
  assert.equal(sunShowers.primary, 'cumulus');

  // Approaching Warm Front / Weather Change
  assert.equal(getCloudProfileForWeather('haze', 'moderate').primary, 'cirrostratus');
  assert.equal(getCloudProfileForWeather('breezy', 'moderate').secondary, 'altocumulus');
  assert.equal(getCloudProfileForWeather('cloudy', 'moderate').secondary, 'altostratus');

  // Overcast, Gloomy & Drizzly
  assert.equal(getCloudProfileForWeather('drizzle', 'moderate').primary, 'stratus');
  assert.equal(getCloudProfileForWeather('cloudy', 'moderate').primary, 'stratocumulus');

  // Steady, Prolonged Rain or Snow
  assert.equal(getCloudProfileForWeather('rain', 'moderate').primary, 'nimbostratus');
  assert.equal(getCloudProfileForWeather('heavy-rain', 'moderate').primary, 'nimbostratus');
  assert.equal(getCloudProfileForWeather('snow', 'moderate').primary, 'nimbostratus');

  // Thunderstorms & Severe Weather
  assert.equal(getCloudProfileForWeather('thunderstorm', 'moderate').primary, 'cumulonimbus');
  assert.equal(getCloudProfileForWeather('strong-storms', 'moderate').primary, 'mammatus');
  assert.equal(getCloudProfileForWeather('hail', 'moderate').primary, 'mammatus');

  // Strong Winds & Mountainous Air
  const windy = getCloudProfileForWeather('windy', 'moderate');
  assert.equal(windy.primary, 'lenticular');
  assert.equal(windy.secondary, 'kelvin-helmholtz');

  // Cold, Crisp Winter / High-Altitude Ice
  const frigid = getCloudProfileForWeather('frigid', 'moderate');
  assert.equal(frigid.primary, 'nacreous');
  assert.equal(frigid.secondary, 'cirrocumulus');
  assert.equal(getCloudProfileForWeather('flurries', 'moderate').primary, 'cirrocumulus');
});

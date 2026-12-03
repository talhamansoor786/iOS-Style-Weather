import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOpticalLensFlares,
  generateStarfield,
  getClearHourlyForecast,
  getClearSkyState,
  getClearTenDayForecast,
  getClearWeatherMetrics,
  solarHourToTimeOfDay,
  timeOfDayToSolarHour,
} from './clearEngine';

test('getClearSkyState transitions smoothly across midday, golden hour dusk, and clear night', () => {
  const midday = getClearSkyState(13.5);
  const dusk = getClearSkyState(19.25);
  const night = getClearSkyState(23.5);

  // Midday has high cerulean blue sky, strong sun, zero stars
  assert.ok(midday.zenith[2] > 0.65, `Expected vibrant blue midday zenith, got ${midday.zenith[2]}`);
  assert.ok(midday.sunStrength > 0.95);
  assert.equal(midday.starVisibility, 0);

  // Dusk has warm amber horizon (R > B) and partial sunset sun
  assert.ok(dusk.horizon[0] > dusk.horizon[2], 'Expected warm amber sunset horizon');
  assert.ok(dusk.sunStrength > 0.5);

  // Night has deep dark sky, full star visibility, and active moonlight
  assert.ok(night.zenith[2] < 0.15);
  assert.equal(night.sunStrength, 0);
  assert.ok(night.starVisibility > 0.9);
  assert.ok(night.moonStrength > 0.8);

  // All RGB values stay strictly in [0, 1] across a full 24h sweep
  for (let h = 0; h <= 24; h += 0.5) {
    const state = getClearSkyState(h);
    for (const tuple of [state.zenith, state.midSky, state.horizon, state.sunGlowColor, state.cirrusColor]) {
      for (const c of tuple) {
        assert.ok(c >= 0 && c <= 1, `Channel ${c} out of bounds at hour ${h}`);
      }
    }
  }
});

test('computeOpticalLensFlares aligns flares along the sun-to-center optical axis', () => {
  assert.equal(computeOpticalLensFlares(1000, 180, 1440, 900, 0).length, 0);

  const flares = computeOpticalLensFlares(1120, 160, 1440, 900, 1);
  assert.equal(flares.length, 6);

  // Flares progress monotonically along the line from sun (1120, 160) through center (720, 450)
  for (let i = 1; i < flares.length; i++) {
    assert.ok(flares[i].x < flares[i - 1].x, 'Flares should step across X toward opposite quadrant');
    assert.ok(flares[i].y > flares[i - 1].y, 'Flares should step across Y toward opposite quadrant');
    assert.ok(flares[i].alpha > 0 && flares[i].alpha <= 0.3);
  }
});

test('generateStarfield returns deterministic valid stars', () => {
  const s1 = generateStarfield(140, 2026);
  const s2 = generateStarfield(140, 2026);
  assert.equal(s1.length, 140);
  assert.deepEqual(s1[0], s2[0]);
  for (const star of s1) {
    assert.ok(star.nx >= 0 && star.nx <= 1);
    assert.ok(star.ny >= 0 && star.ny <= 0.85);
    assert.ok(star.radius > 0);
  }
});

test('solarHourToTimeOfDay and timeOfDayToSolarHour round-trip cleanly', () => {
  assert.equal(solarHourToTimeOfDay(timeOfDayToSolarHour('day')), 'day');
  assert.equal(solarHourToTimeOfDay(timeOfDayToSolarHour('dusk')), 'dusk');
  assert.equal(solarHourToTimeOfDay(timeOfDayToSolarHour('night')), 'night');
});

test('clear forecast generators produce consistent temperatures and UV metrics', () => {
  const dayMetrics = getClearWeatherMetrics('day');
  const nightMetrics = getClearWeatherMetrics('night');
  assert.ok(dayMetrics.uvIndex > nightMetrics.uvIndex);
  assert.equal(nightMetrics.uvIndex, 0);

  const hourly = getClearHourlyForecast('day');
  assert.equal(hourly.length, 10);
  assert.equal(hourly[0].time, 'Now');

  const tenDay = getClearTenDayForecast();
  assert.equal(tenDay.length, 10);
  for (const row of tenDay) {
    assert.ok(row.highF > row.lowF);
  }
});

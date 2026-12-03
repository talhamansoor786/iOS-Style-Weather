import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBreezeGustEnvelope,
  generateBreezeRibbons,
  getBreezyHourlyForecast,
  getBreezyPreset,
  getBreezySkyPalette,
  getBreezyTemperature,
  getBreezyTenDayForecast,
  stepBreezeRibbon,
} from './breezyEngine';

test('getBreezySkyPalette returns valid progressively darker RGB palettes from day to dusk to night', () => {
  const day = getBreezySkyPalette('day');
  const dusk = getBreezySkyPalette('dusk');
  const night = getBreezySkyPalette('night');

  for (const pal of [day, dusk, night]) {
    for (const tuple of [pal.zenith, pal.midSky, pal.horizon, pal.wispLit, pal.wispShade, pal.sunColor]) {
      for (const c of tuple) {
        assert.ok(c >= 0 && c <= 1, `Channel out of bounds: ${c}`);
      }
    }
    assert.ok(pal.fallbackGradient.includes('linear-gradient'));
  }

  const luma = (rgb: [number, number, number]) => rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
  assert.ok(luma(day.midSky) > luma(dusk.midSky));
  assert.ok(luma(dusk.midSky) > luma(night.midSky));
});

test('getBreezyPreset scales wind speed, gusts, and ribbon count monotonically', () => {
  const light = getBreezyPreset('light');
  const mod = getBreezyPreset('moderate');
  const severe = getBreezyPreset('severe');

  assert.ok(light.windSpeedMph < mod.windSpeedMph && mod.windSpeedMph < severe.windSpeedMph);
  assert.ok(light.windGustMph < mod.windGustMph && mod.windGustMph < severe.windGustMph);
  assert.ok(light.ribbonCount < mod.ribbonCount && mod.ribbonCount < severe.ribbonCount);
});

test('computeBreezeGustEnvelope rises smoothly to 1.0, holds, and returns cleanly to zero', () => {
  assert.equal(computeBreezeGustEnvelope(-0.1), 0);
  assert.equal(computeBreezeGustEnvelope(0), 0);
  assert.equal(computeBreezeGustEnvelope(1.0), 1);
  assert.ok(computeBreezeGustEnvelope(2.5) > 0 && computeBreezeGustEnvelope(2.5) < 1);
  assert.equal(computeBreezeGustEnvelope(4.5), 0);
});

test('generateBreezeRibbons and stepBreezeRibbon advance deterministically and wrap cleanly', () => {
  const a = generateBreezeRibbons(10, 1280, 800, 4519);
  const b = generateBreezeRibbons(10, 1280, 800, 4519);
  assert.deepEqual(a, b);

  const ribbon = { ...a[0], x: 1550, length: 180 };
  stepBreezeRibbon(ribbon, 1.0, 1.0, 1280);
  assert.ok(ribbon.x < 0);
});

test('breezy forecast generators return consistent Chicago temperatures and 10-day schedules', () => {
  const temps = getBreezyTemperature('day', 'moderate');
  assert.ok(temps.tempF >= temps.lowF && temps.tempF <= temps.highF);
  assert.ok(temps.feelsLikeF < temps.tempF);
  assert.equal(getBreezyHourlyForecast('moderate', 'day').length, 10);
  assert.equal(getBreezyTenDayForecast().length, 10);
});

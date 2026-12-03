import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSmokePlumeEnvelope,
  generateAshFlecks,
  generateSmokeWisps,
  getSmokyHourlyForecast,
  getSmokyPreset,
  getSmokySkyPalette,
  getSmokyTemperature,
  getSmokyTenDayForecast,
  stepAshFleck,
  stepSmokeWisp,
} from './smokyEngine';

test('getSmokySkyPalette returns valid progressively darker RGB palettes from day to dusk to night', () => {
  const day = getSmokySkyPalette('day');
  const dusk = getSmokySkyPalette('dusk');
  const night = getSmokySkyPalette('night');

  for (const pal of [day, dusk, night]) {
    for (const tuple of [pal.zenith, pal.midSmoke, pal.horizonGlow, pal.plumeDark, pal.plumeLit, pal.sunDiscColor]) {
      for (const c of tuple) {
        assert.ok(c >= 0 && c <= 1, `Channel out of bounds: ${c}`);
      }
    }
    assert.ok(pal.fallbackGradient.includes('linear-gradient'));
  }

  const luma = (rgb: [number, number, number]) => rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
  assert.ok(luma(day.midSmoke) > luma(dusk.midSmoke));
  assert.ok(luma(dusk.midSmoke) > luma(night.midSmoke));
});

test('getSmokyPreset scales smoke opacity, ash count, and AQI up while dropping visibility monotonically', () => {
  const light = getSmokyPreset('light');
  const mod = getSmokyPreset('moderate');
  const severe = getSmokyPreset('severe');

  assert.ok(light.smokeOpacity < mod.smokeOpacity && mod.smokeOpacity < severe.smokeOpacity);
  assert.ok(light.aqi < mod.aqi && mod.aqi < severe.aqi);
  assert.ok(light.ashCount < mod.ashCount && mod.ashCount < severe.ashCount);
  assert.ok(light.visibilityMiles > mod.visibilityMiles && mod.visibilityMiles > severe.visibilityMiles);
});

test('computeSmokePlumeEnvelope swells smoothly to 1.0, holds, and returns cleanly to zero', () => {
  assert.equal(computeSmokePlumeEnvelope(-0.2), 0);
  assert.equal(computeSmokePlumeEnvelope(0), 0);
  assert.equal(computeSmokePlumeEnvelope(1.7), 1);
  assert.ok(computeSmokePlumeEnvelope(4.0) > 0 && computeSmokePlumeEnvelope(4.0) < 1);
  assert.equal(computeSmokePlumeEnvelope(6.0), 0);
});

test('generateSmokeWisps, generateAshFlecks, and steppers are deterministic and wrap cleanly', () => {
  const w1 = generateSmokeWisps(12, 1280, 800, 7719);
  const w2 = generateSmokeWisps(12, 1280, 800, 7719);
  assert.deepEqual(w1, w2);

  const f1 = generateAshFlecks(16, 1280, 800, 9103);
  const f2 = generateAshFlecks(16, 1280, 800, 9103);
  assert.deepEqual(f1, f2);

  const wisp = { ...w1[0], x: 1500, rx: 100 };
  stepSmokeWisp(wisp, 1.0, 1.0, 2.0, 1280);
  assert.ok(wisp.x < 0);

  const fleck = { ...f1[0], x: 1295, y: 810 };
  stepAshFleck(fleck, 1.0, 1.0, 2.0, 1280, 800);
  assert.ok(fleck.y < 0);
});

test('smoky forecast generators produce consistent Portland temperatures and 10-day schedules', () => {
  const temps = getSmokyTemperature('day', 'moderate');
  assert.ok(temps.tempF >= temps.lowF && temps.tempF <= temps.highF);
  assert.equal(getSmokyHourlyForecast('moderate', 'day').length, 10);
  assert.equal(getSmokyTenDayForecast('moderate').length, 10);
});

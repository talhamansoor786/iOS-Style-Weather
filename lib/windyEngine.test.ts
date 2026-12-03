import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGaleBurstEnvelope,
  generateGaleStreams,
  generateWindFlecks,
  getWindyHourlyForecast,
  getWindyPreset,
  getWindySkyPalette,
  getWindyTemperature,
  getWindyTenDayForecast,
  stepGaleStream,
  stepWindFleck,
} from './windyEngine';

test('getWindySkyPalette returns valid progressively darker RGB palettes from day to dusk to night', () => {
  const day = getWindySkyPalette('day');
  const dusk = getWindySkyPalette('dusk');
  const night = getWindySkyPalette('night');

  for (const pal of [day, dusk, night]) {
    for (const tuple of [pal.zenith, pal.midSky, pal.horizon, pal.scudLit, pal.scudDark, pal.horizonBreak]) {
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

test('getWindyPreset scales wind speed, gusts, and stream count up while dropping pressure monotonically', () => {
  const light = getWindyPreset('light');
  const mod = getWindyPreset('moderate');
  const severe = getWindyPreset('severe');

  assert.ok(light.windSpeedMph < mod.windSpeedMph && mod.windSpeedMph < severe.windSpeedMph);
  assert.ok(light.windGustMph < mod.windGustMph && mod.windGustMph < severe.windGustMph);
  assert.ok(light.streamCount < mod.streamCount && mod.streamCount < severe.streamCount);
  assert.ok(light.pressureInHg > mod.pressureInHg && mod.pressureInHg > severe.pressureInHg);
});

test('computeGaleBurstEnvelope surges smoothly to 1.0, holds, and returns cleanly to zero', () => {
  assert.equal(computeGaleBurstEnvelope(-0.1), 0);
  assert.equal(computeGaleBurstEnvelope(0), 0);
  assert.equal(computeGaleBurstEnvelope(0.9), 1);
  assert.ok(computeGaleBurstEnvelope(2.5) > 0 && computeGaleBurstEnvelope(2.5) < 1);
  assert.equal(computeGaleBurstEnvelope(4.5), 0);
});

test('generateGaleStreams, generateWindFlecks, and steppers are deterministic and wrap cleanly', () => {
  const s1 = generateGaleStreams(12, 1280, 800, 3307);
  const s2 = generateGaleStreams(12, 1280, 800, 3307);
  assert.deepEqual(s1, s2);

  const f1 = generateWindFlecks(20, 1280, 800, 6899);
  const f2 = generateWindFlecks(20, 1280, 800, 6899);
  assert.deepEqual(f1, f2);

  const stream = { ...s1[0], x: 1650, length: 200 };
  stepGaleStream(stream, 1.0, 1.0, 1280);
  assert.ok(stream.x < 0);

  const fleck = { ...f1[0], x: 1360, length: 20 };
  stepWindFleck(fleck, 1.0, 1.0, 1280, 800);
  assert.ok(fleck.x < 0);
});

test('windy forecast generators return consistent Wellington temperatures and 10-day schedules', () => {
  const temps = getWindyTemperature('day', 'moderate');
  assert.ok(temps.tempF >= temps.lowF && temps.tempF <= temps.highF);
  assert.ok(temps.feelsLikeF < temps.tempF);
  assert.equal(getWindyHourlyForecast('moderate', 'day').length, 10);
  assert.equal(getWindyTenDayForecast().length, 10);
});

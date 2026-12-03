import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHazePulseEnvelope,
  generateHazeVeils,
  getHazeHourlyForecast,
  getHazePreset,
  getHazeSkyPalette,
  getHazeTemperature,
  getHazeTenDayForecast,
  stepHazeVeil,
} from './hazeEngine';

test('getHazeSkyPalette returns valid progressively darker RGB palettes from day to dusk to night', () => {
  const day = getHazeSkyPalette('day');
  const dusk = getHazeSkyPalette('dusk');
  const night = getHazeSkyPalette('night');

  for (const pal of [day, dusk, night]) {
    for (const tuple of [pal.zenith, pal.midHaze, pal.horizonInversion, pal.veilTint, pal.aureoleColor]) {
      for (const c of tuple) {
        assert.ok(c >= 0 && c <= 1, `Color channel out of bounds: ${c}`);
      }
    }
    assert.ok(pal.fallbackGradient.includes('linear-gradient'));
  }

  const luma = (rgb: [number, number, number]) => rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
  assert.ok(luma(day.midHaze) > luma(dusk.midHaze));
  assert.ok(luma(dusk.midHaze) > luma(night.midHaze));
});

test('getHazePreset scales haze opacity and AQI up while dropping visibility monotonically', () => {
  const light = getHazePreset('light');
  const mod = getHazePreset('moderate');
  const severe = getHazePreset('severe');

  assert.ok(light.hazeOpacity < mod.hazeOpacity && mod.hazeOpacity < severe.hazeOpacity);
  assert.ok(light.aqi < mod.aqi && mod.aqi < severe.aqi);
  assert.ok(light.visibilityMiles > mod.visibilityMiles && mod.visibilityMiles > severe.visibilityMiles);
});

test('computeHazePulseEnvelope swells smoothly to 1.0, holds, and returns cleanly to zero', () => {
  assert.equal(computeHazePulseEnvelope(-0.1), 0);
  assert.equal(computeHazePulseEnvelope(0), 0);
  assert.equal(computeHazePulseEnvelope(1.5), 1);
  assert.ok(computeHazePulseEnvelope(3.5) > 0 && computeHazePulseEnvelope(3.5) < 1);
  assert.equal(computeHazePulseEnvelope(5.5), 0);
});

test('generateHazeVeils and stepHazeVeil advance deterministically and wrap cleanly', () => {
  const a = generateHazeVeils(10, 1280, 800, 6421);
  const b = generateHazeVeils(10, 1280, 800, 6421);
  assert.deepEqual(a, b);

  const veil = { ...a[0], x: 1480, rx: 100 };
  stepHazeVeil(veil, 1.0, 1.0, 2.0, 1280);
  assert.ok(veil.x < 0, 'Veil should wrap to left edge once past right edge');
});

test('haze forecast generators produce consistent Los Angeles temperatures and 10-day schedules', () => {
  const temps = getHazeTemperature('day', 'moderate');
  assert.ok(temps.tempF >= temps.lowF && temps.tempF <= temps.highF);
  assert.ok(temps.uvIndex > 0);
  assert.equal(getHazeTemperature('night', 'moderate').uvIndex, 0);

  const hourly = getHazeHourlyForecast('moderate', 'day');
  assert.equal(hourly.length, 10);
  assert.equal(hourly[0].isNow, true);

  const daily = getHazeTenDayForecast('moderate');
  assert.equal(daily.length, 10);
  assert.equal(daily[0].isToday, true);
});

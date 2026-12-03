import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSquallEnvelope,
  generateHeavyRainStreaks,
  getHeavyRainHourlyForecast,
  getHeavyRainPreset,
  getHeavyRainSkyPalette,
  getHeavyRainTemperature,
  getHeavyRainTenDayForecast,
  stepHeavyRainStreak,
} from './heavyRainEngine';

test('getHeavyRainSkyPalette returns valid progressively darker slate palettes from day to night', () => {
  const day = getHeavyRainSkyPalette('day');
  const dusk = getHeavyRainSkyPalette('dusk');
  const night = getHeavyRainSkyPalette('night');

  for (const palette of [day, dusk, night]) {
    for (const tuple of [palette.zenith, palette.midSky, palette.horizon, palette.cloudLight, palette.curtainColor]) {
      for (const ch of tuple) {
        assert.ok(ch >= 0 && ch <= 1, `Channel ${ch} out of [0,1]`);
      }
    }
    assert.ok(palette.fallbackGradient.startsWith('linear-gradient'));
  }

  assert.ok(day.midSky[2] > dusk.midSky[2]);
  assert.ok(dusk.midSky[2] > night.midSky[2]);
});

test('getHeavyRainPreset scales rain rate, streak count, and wind speed up while lowering visibility and pressure', () => {
  const steady = getHeavyRainPreset('light');
  const heavy = getHeavyRainPreset('moderate');
  const downpour = getHeavyRainPreset('severe');

  assert.ok(steady.streakCount < heavy.streakCount && heavy.streakCount < downpour.streakCount);
  assert.ok(steady.precipInPerHr < heavy.precipInPerHr && heavy.precipInPerHr < downpour.precipInPerHr);
  assert.ok(steady.windSpeedMph < heavy.windSpeedMph && heavy.windSpeedMph < downpour.windSpeedMph);
  assert.ok(steady.visibilityMiles > heavy.visibilityMiles && heavy.visibilityMiles > downpour.visibilityMiles);
  assert.ok(steady.pressureInHg > heavy.pressureInHg && heavy.pressureInHg > downpour.pressureInHg);
});

test('computeSquallEnvelope surges smoothly to 1.0, holds, and returns cleanly to zero', () => {
  assert.equal(computeSquallEnvelope(-0.1), 0);
  assert.equal(computeSquallEnvelope(0), 0);
  assert.ok(computeSquallEnvelope(0.32) > 0.3 && computeSquallEnvelope(0.32) < 0.7);
  assert.equal(computeSquallEnvelope(1.2), 1);
  assert.ok(computeSquallEnvelope(3.1) > 0.25 && computeSquallEnvelope(3.1) < 0.8);
  assert.equal(computeSquallEnvelope(5.0), 0);
});

test('generateHeavyRainStreaks and stepHeavyRainStreak are deterministic, collide on card rims, and wrap cleanly', () => {
  const a = generateHeavyRainStreaks(18, 1280, 800, 5555);
  const b = generateHeavyRainStreaks(18, 1280, 800, 5555);
  assert.deepEqual(a, b);

  // Foreground streak collision against a card top edge
  const fg = { x: 300, y: 185, length: 65, speedY: 1200, slantX: 210, width: 1.75, alpha: 0.5, layer: 2 as const };
  const hit = stepHeavyRainStreak(fg, 0.03, 0, 1280, 800, [{ left: 100, right: 600, top: 200 }]);
  assert.ok(hit !== null, 'Close heavy rain streak should trigger glass top-edge splash');
  assert.equal(hit.hitY, 200);
  assert.ok(fg.y < 0);

  // Wrap past bottom edge
  const far = { x: 140, y: 840, length: 30, speedY: 700, slantX: 120, width: 0.85, alpha: 0.2, layer: 0 as const };
  stepHeavyRainStreak(far, 0.05, 0, 1280, 800, []);
  assert.ok(far.y < 0, 'Streak falling past bottom should wrap back above top');
});

test('heavy rain forecast generators return coherent Vancouver temperatures and 10-day schedules', () => {
  const dayTemps = getHeavyRainTemperature('day', 'moderate');
  const nightTemps = getHeavyRainTemperature('night', 'moderate');
  assert.ok(dayTemps.tempF > nightTemps.tempF);
  assert.ok(dayTemps.feelsLikeF < dayTemps.tempF);

  const hourly = getHeavyRainHourlyForecast('moderate', 'day');
  const daily = getHeavyRainTenDayForecast();
  assert.equal(hourly.length, 10);
  assert.equal(hourly[0].isNow, true);
  assert.equal(daily.length, 10);
  assert.equal(daily[0].isToday, true);
});

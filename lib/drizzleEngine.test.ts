import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDrizzleShowerEnvelope,
  generateDrizzleDrops,
  getDrizzleHourlyForecast,
  getDrizzlePreset,
  getDrizzleSkyPalette,
  getDrizzleTemperature,
  getDrizzleTenDayForecast,
  stepDrizzleDrop,
} from './drizzleEngine';

test('getDrizzleSkyPalette returns valid progressively darker silver-slate palettes from day to night', () => {
  const day = getDrizzleSkyPalette('day');
  const dusk = getDrizzleSkyPalette('dusk');
  const night = getDrizzleSkyPalette('night');

  for (const palette of [day, dusk, night]) {
    for (const tuple of [palette.zenith, palette.midSky, palette.horizon, palette.stratusLit, palette.mistVeil]) {
      for (const ch of tuple) {
        assert.ok(ch >= 0 && ch <= 1, `Channel ${ch} out of [0,1]`);
      }
    }
    assert.ok(palette.fallbackGradient.startsWith('linear-gradient'));
  }

  assert.ok(day.midSky[2] > dusk.midSky[2], 'Day drizzle sky should be brighter than dusk');
  assert.ok(dusk.midSky[2] > night.midSky[2], 'Dusk drizzle sky should be brighter than night');
});

test('getDrizzlePreset scales drop count, precipitation rate, and humidity up while reducing visibility', () => {
  const light = getDrizzlePreset('light');
  const mod = getDrizzlePreset('moderate');
  const steady = getDrizzlePreset('severe');

  assert.ok(light.dropCount < mod.dropCount && mod.dropCount < steady.dropCount);
  assert.ok(light.precipInPerHr < mod.precipInPerHr && mod.precipInPerHr < steady.precipInPerHr);
  assert.ok(light.humidityPct < mod.humidityPct && mod.humidityPct < steady.humidityPct);
  assert.ok(light.visibilityMiles > mod.visibilityMiles && mod.visibilityMiles > steady.visibilityMiles);
});

test('computeDrizzleShowerEnvelope ramps smoothly to 1.0, sustains, and decays back to zero', () => {
  assert.equal(computeDrizzleShowerEnvelope(-0.2), 0);
  assert.equal(computeDrizzleShowerEnvelope(0), 0);
  assert.ok(computeDrizzleShowerEnvelope(0.45) > 0.35 && computeDrizzleShowerEnvelope(0.45) < 0.7);
  assert.equal(computeDrizzleShowerEnvelope(1.4), 1);
  assert.ok(computeDrizzleShowerEnvelope(3.3) > 0.2 && computeDrizzleShowerEnvelope(3.3) < 0.75);
  assert.equal(computeDrizzleShowerEnvelope(5.0), 0);
});

test('generateDrizzleDrops and stepDrizzleDrop are deterministic, wrap cleanly, and detect card top collisions', () => {
  const a = generateDrizzleDrops(12, 1280, 800, 9001);
  const b = generateDrizzleDrops(12, 1280, 800, 9001);
  assert.deepEqual(a, b);

  // Collision check on foreground drop
  const fgDrop = { x: 250, y: 195, length: 22, speedY: 300, driftX: 25, alpha: 0.3, width: 0.9, depth: 0.85 };
  const hit = stepDrizzleDrop(fgDrop, 0.05, 0, 1280, 800, [{ left: 100, right: 500, top: 200 }]);
  assert.ok(hit !== null, 'Foreground drizzle drop should register top-rim card collision');
  assert.equal(hit.hitY, 200);
  assert.ok(fgDrop.y < 0, 'Collided drop should reset above viewport');

  // Wrap check past bottom edge
  const wrapDrop = { x: 100, y: 825, length: 16, speedY: 240, driftX: 20, alpha: 0.2, width: 0.6, depth: 0.2 };
  stepDrizzleDrop(wrapDrop, 0.1, 0, 1280, 800, []);
  assert.ok(wrapDrop.y < 0, 'Drop falling past bottom should wrap cleanly to top');
});

test('drizzle forecast generators produce coherent Dublin temperatures and 10-day schedules', () => {
  const dayTemps = getDrizzleTemperature('day', 'moderate');
  const nightTemps = getDrizzleTemperature('night', 'moderate');
  assert.ok(dayTemps.tempF > nightTemps.tempF);
  assert.ok(dayTemps.dewPointF <= dayTemps.tempF);

  const hourly = getDrizzleHourlyForecast('moderate', 'day');
  const daily = getDrizzleTenDayForecast();
  assert.equal(hourly.length, 10);
  assert.equal(hourly[0].isNow, true);
  assert.equal(daily.length, 10);
  assert.equal(daily[0].isToday, true);
});

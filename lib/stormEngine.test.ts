import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLightningEnvelope,
  computeRainVelocity,
  detectCardEdgeCollision,
  generateLightningBolt,
  getHourlyForecast,
  getSkyPalette,
  getStormPreset,
  getTenDayForecast,
} from './stormEngine';

test('getSkyPalette returns progressively darker valid RGB palettes from day to dusk to night', () => {
  const day = getSkyPalette('day');
  const dusk = getSkyPalette('dusk');
  const night = getSkyPalette('night');

  // Zenith luminance descends from day -> dusk -> night
  assert.ok(day.zenith[2] > dusk.zenith[2]);
  assert.ok(dusk.zenith[2] > night.zenith[2]);

  // All RGB channel values stay within [0, 1]
  for (const palette of [day, dusk, night]) {
    for (const tuple of [
      palette.zenith,
      palette.midSky,
      palette.horizon,
      palette.cloudLight,
      palette.cloudShadow,
      palette.cloudDeep,
    ]) {
      assert.equal(tuple.length, 3);
      for (const c of tuple) {
        assert.ok(c >= 0 && c <= 1, `Channel ${c} out of [0, 1]`);
      }
    }
  }
});

test('getStormPreset scales rain density, speed, wind angle, and strike frequency monotonically', () => {
  const light = getStormPreset('light');
  const moderate = getStormPreset('moderate');
  const severe = getStormPreset('severe');

  assert.ok(light.nearDropCount < moderate.nearDropCount);
  assert.ok(moderate.nearDropCount < severe.nearDropCount);

  assert.ok(light.baseSpeed < moderate.baseSpeed);
  assert.ok(moderate.baseSpeed < severe.baseSpeed);

  assert.ok(light.windAngleRad < moderate.windAngleRad);
  assert.ok(moderate.windAngleRad < severe.windAngleRad);

  assert.ok(light.minStrikeIntervalSec > moderate.minStrikeIntervalSec);
  assert.ok(moderate.minStrikeIntervalSec > severe.minStrikeIntervalSec);
});

test('computeLightningEnvelope produces sharp primary peak, dip, secondary restrike, and clean zero bounds', () => {
  assert.equal(computeLightningEnvelope(-0.01, 0.7, true), 0);
  assert.equal(computeLightningEnvelope(0.7, 0.7, true), 0);
  assert.equal(computeLightningEnvelope(0.9, 0.7, true), 0);

  const primaryPeak = computeLightningEnvelope(0.035, 0.7, true);
  const dip = computeLightningEnvelope(0.14, 0.7, true);
  const restrikePeak = computeLightningEnvelope(0.185, 0.7, true);
  const tail = computeLightningEnvelope(0.62, 0.7, true);

  assert.ok(primaryPeak > 0.85, `Expected strong primary peak, got ${primaryPeak}`);
  assert.ok(dip < primaryPeak * 0.65, `Expected dip after primary stroke, got ${dip}`);
  assert.ok(restrikePeak > dip, `Expected secondary restrike brighter than dip: ${restrikePeak} vs ${dip}`);
  assert.ok(tail > 0 && tail < 0.25, `Expected gentle afterglow tail, got ${tail}`);
});

test('generateLightningBolt creates a connected multi-segment bolt with organic forks', () => {
  const segments = generateLightningBolt(420, 40, 260, 160, 1337);
  assert.ok(segments.length >= 32, `Expected at least 32 trunk segments, got ${segments.length}`);

  const mainTrunk = segments.filter((s) => !s.isBranch);
  assert.equal(mainTrunk.length, 32);
  assert.equal(mainTrunk[0].x1, 420);
  assert.equal(mainTrunk[0].y1, 40);

  // Consecutive trunk segments are connected end-to-end
  for (let i = 1; i < mainTrunk.length; i++) {
    assert.ok(Math.abs(mainTrunk[i].x1 - mainTrunk[i - 1].x2) < 1e-6);
    assert.ok(Math.abs(mainTrunk[i].y1 - mainTrunk[i - 1].y2) < 1e-6);
  }
});

test('detectCardEdgeCollision detects top-edge impact and generates upward splash droplets', () => {
  const colliders = [{ left: 100, top: 300, right: 500, bottom: 480 }];

  // Misses above the card
  assert.equal(detectCardEdgeCollision(250, 220, 245, 290, colliders, 42), null);

  // Misses outside horizontal bounds (rounded corner inset)
  assert.equal(detectCardEdgeCollision(105, 290, 104, 315, colliders, 42), null);

  // Hits flat top rim
  const hit = detectCardEdgeCollision(260, 290, 250, 310, colliders, 42);
  assert.ok(hit !== null);
  assert.equal(hit.hitY, 300);
  assert.ok(Math.abs(hit.hitX - 255) < 1e-6);
  assert.ok(hit.splashes.length >= 2 && hit.splashes.length <= 4);

  for (const drop of hit.splashes) {
    assert.ok(drop.vy < 0, 'Splash particles must bounce upward');
    assert.ok(drop.maxLife > 0);
  }
});

test('computeRainVelocity tilts drop trajectory accurately into the wind', () => {
  const { vx, vy } = computeRainVelocity(1000, 0.2);
  assert.ok(vx < 0);
  assert.ok(vy > 0);
  assert.ok(Math.abs(Math.hypot(vx, vy) - 1000) < 1e-6);
});

test('forecast generators return expected lengths and consistent temperature ranges', () => {
  const hourly = getHourlyForecast('moderate', 'day');
  assert.equal(hourly.length, 10);
  assert.equal(hourly[0].time, 'Now');

  const tenDay = getTenDayForecast('severe');
  assert.equal(tenDay.length, 10);
  for (const day of tenDay) {
    assert.ok(day.highF > day.lowF);
    assert.ok(day.precipChance >= 0 && day.precipChance <= 100);
  }
});

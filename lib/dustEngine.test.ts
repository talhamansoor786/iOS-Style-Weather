import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDustGustEnvelope,
  generateDustParticles,
  generateDustWisps,
  getDustHourlyForecast,
  getDustPreset,
  getDustSkyPalette,
  getDustTemperature,
  getDustTenDayForecast,
  stepDustParticle,
} from './dustEngine';

test('getDustSkyPalette returns progressively darker valid warm RGB palettes from day to dusk to night', () => {
  const day = getDustSkyPalette('day');
  const dusk = getDustSkyPalette('dusk');
  const night = getDustSkyPalette('night');

  for (const palette of [day, dusk, night]) {
    for (const tuple of [
      palette.zenith,
      palette.midSky,
      palette.horizon,
      palette.dustHighlight,
      palette.dustShadow,
      palette.sunColor,
    ]) {
      assert.equal(tuple.length, 3);
      for (const ch of tuple) {
        assert.ok(ch >= 0 && ch <= 1, `Channel ${ch} out of [0,1]`);
      }
    }
    // Warm desert dust skew: red channel should exceed blue channel across midSky & horizon
    assert.ok(palette.midSky[0] > palette.midSky[2], 'Mid-sky should carry warm dust tint');
    assert.ok(palette.horizon[0] > palette.horizon[2], 'Horizon should carry warm dust tint');
  }

  const luma = (rgb: [number, number, number]) => rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  assert.ok(luma(day.midSky) > luma(dusk.midSky));
  assert.ok(luma(dusk.midSky) > luma(night.midSky));
  assert.ok(day.sunStrength > night.sunStrength);
});

test('getDustPreset scales dust opacity, wind speed, particles, AQI up and visibility down monotonically', () => {
  const light = getDustPreset('light');
  const moderate = getDustPreset('moderate');
  const severe = getDustPreset('severe');

  assert.ok(light.dustOpacity < moderate.dustOpacity && moderate.dustOpacity < severe.dustOpacity);
  assert.ok(light.windSpeedPx < moderate.windSpeedPx && moderate.windSpeedPx < severe.windSpeedPx);
  assert.ok(light.particleCount < moderate.particleCount && moderate.particleCount < severe.particleCount);
  assert.ok(light.streakCount < moderate.streakCount && moderate.streakCount < severe.streakCount);
  assert.ok(light.aqi < moderate.aqi && moderate.aqi < severe.aqi);
  assert.ok(light.visibilityMiles > moderate.visibilityMiles && moderate.visibilityMiles > severe.visibilityMiles);
});

test('computeDustGustEnvelope rises smoothly, peaks near 0.42s, and decays cleanly to zero', () => {
  assert.equal(computeDustGustEnvelope(-0.2), 0);
  assert.equal(computeDustGustEnvelope(0), 0);
  const peak = computeDustGustEnvelope(0.42);
  const mid = computeDustGustEnvelope(1.5);
  const tail = computeDustGustEnvelope(3.5);
  assert.ok(peak > 0.9, `Expected peak > 0.9, got ${peak}`);
  assert.ok(mid > 0.2 && mid < peak, `Expected mid between 0.2 and peak, got ${mid}`);
  assert.ok(tail > 0 && tail < mid, `Expected tail decaying below mid, got ${tail}`);
  assert.equal(computeDustGustEnvelope(4.2), 0);
});

test('generateDustParticles and stepDustParticle advance sand grains horizontally and wrap seamlessly', () => {
  const particles = generateDustParticles(40, 1000, 600, 123);
  const particles2 = generateDustParticles(40, 1000, 600, 123);
  assert.equal(particles.length, 40);
  assert.deepEqual(particles, particles2);

  const wisps = generateDustWisps(12, 1000, 600, 321);
  assert.equal(wisps.length, 12);

  const p = { ...particles[0], x: 990, y: 300 };
  stepDustParticle(p, 0.2, 400, 1.4, 2.0, 1000, 600);
  assert.ok(p.x < 100, `Expected particle to wrap past right edge back near left, got ${p.x}`);
  assert.ok(p.y >= -32 && p.y <= 632);
});

test('dust forecast generators produce valid temperatures and 10-day schedules', () => {
  const dayTemps = getDustTemperature('day', 'moderate');
  const nightTemps = getDustTemperature('night', 'moderate');
  assert.ok(dayTemps.tempF > nightTemps.tempF);
  assert.ok(dayTemps.highF >= dayTemps.tempF && dayTemps.tempF >= dayTemps.lowF);

  const hourly = getDustHourlyForecast('severe', 'day');
  assert.equal(hourly.length, 10);
  assert.equal(hourly[0].isNow, true);

  const daily = getDustTenDayForecast('moderate');
  assert.equal(daily.length, 10);
  assert.equal(daily[0].isToday, true);
  for (const d of daily) {
    assert.ok(d.highF > d.lowF);
  }
});

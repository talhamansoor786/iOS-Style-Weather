import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCloudBreakEnvelope,
  generateCloudWisps,
  getCloudyHourlyForecast,
  getCloudyPreset,
  getCloudySkyPalette,
  getCloudyTemperature,
  getCloudyTenDayForecast,
  stepCloudWisp,
} from './cloudyEngine';

test('getCloudySkyPalette returns valid progressively darker RGB palettes from day to dusk to night', () => {
  const day = getCloudySkyPalette('day');
  const dusk = getCloudySkyPalette('dusk');
  const night = getCloudySkyPalette('night');

  for (const p of [day, dusk, night]) {
    for (const rgb of [
      p.zenith,
      p.midSky,
      p.horizon,
      p.cloudLight,
      p.cloudMid,
      p.cloudShadow,
      p.celestialColor,
    ]) {
      assert.equal(rgb.length, 3);
      for (const ch of rgb) {
        assert.ok(ch >= 0 && ch <= 1, `Channel ${ch} out of [0,1]`);
      }
    }
  }

  const luma = (rgb: [number, number, number]) => rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  assert.ok(luma(day.cloudMid) > luma(dusk.cloudMid));
  assert.ok(luma(dusk.cloudMid) > luma(night.cloudMid));
  // Cloud crests should always be brighter than shadowed bases
  assert.ok(luma(day.cloudLight) > luma(day.cloudShadow));
  assert.ok(luma(dusk.cloudLight) > luma(dusk.cloudShadow));
  assert.ok(luma(night.cloudLight) > luma(night.cloudShadow));
});

test('getCloudyPreset scales coverage, depth, humidity up and ceiling/visibility down monotonically', () => {
  const partly = getCloudyPreset('light');
  const mostly = getCloudyPreset('moderate');
  const overcast = getCloudyPreset('severe');

  assert.equal(partly.coverageLabel, 'Partly');
  assert.equal(mostly.coverageLabel, 'Mostly');
  assert.equal(overcast.coverageLabel, 'Overcast');

  assert.ok(partly.cloudCover < mostly.cloudCover && mostly.cloudCover < overcast.cloudCover);
  assert.ok(partly.coverPct < mostly.coverPct && mostly.coverPct < overcast.coverPct);
  assert.ok(partly.humidityPct < mostly.humidityPct && mostly.humidityPct < overcast.humidityPct);
  assert.ok(partly.ceilingFt > mostly.ceilingFt && mostly.ceilingFt > overcast.ceilingFt);
  assert.ok(partly.visibilityMiles >= mostly.visibilityMiles && mostly.visibilityMiles > overcast.visibilityMiles);
});

test('computeCloudBreakEnvelope opens smoothly to 1.0, holds, and returns cleanly to zero', () => {
  assert.equal(computeCloudBreakEnvelope(-0.5), 0);
  assert.equal(computeCloudBreakEnvelope(0), 0);
  const rising = computeCloudBreakEnvelope(0.5);
  const crest = computeCloudBreakEnvelope(1.5);
  const closing = computeCloudBreakEnvelope(3.8);
  assert.ok(rising > 0.3 && rising < 0.7);
  assert.equal(crest, 1.0);
  assert.ok(closing > 0.1 && closing < 0.9);
  assert.equal(computeCloudBreakEnvelope(6.0), 0);
});

test('generateCloudWisps and stepCloudWisp advance wisps deterministically and wrap cleanly', () => {
  const wispsA = generateCloudWisps(16, 1200, 800, 99);
  const wispsB = generateCloudWisps(16, 1200, 800, 99);
  assert.equal(wispsA.length, 16);
  assert.deepEqual(wispsA, wispsB);

  const w = { ...wispsA[0], x: 1200 + wispsA[0].rx + 78 };
  stepCloudWisp(w, 0.5, 1.0, 2.0, 1200);
  assert.ok(w.x < 0, `Expected cloud wisp to wrap past right edge to left side, got ${w.x}`);
});

test('cloudy forecast generators return consistent San Francisco temperatures and 10-day rows', () => {
  const dayT = getCloudyTemperature('day', 'moderate');
  const nightT = getCloudyTemperature('night', 'moderate');
  assert.ok(dayT.tempF > nightT.tempF);
  assert.ok(dayT.highF >= dayT.tempF && dayT.tempF >= dayT.lowF);

  const hourly = getCloudyHourlyForecast('moderate', 'day');
  assert.equal(hourly.length, 10);
  assert.equal(hourly[0].isNow, true);

  const daily = getCloudyTenDayForecast('moderate');
  assert.equal(daily.length, 10);
  assert.equal(daily[0].isToday, true);
  for (const row of daily) {
    assert.ok(row.highF > row.lowF);
  }
});

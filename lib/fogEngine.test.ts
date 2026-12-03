import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFogRollEnvelope,
  generateFogBanks,
  generateFogMotes,
  getFogHourlyForecast,
  getFogPreset,
  getFogSkyPalette,
  getFogTemperature,
  getFogTenDayForecast,
  stepFogBank,
} from './fogEngine';

test('getFogSkyPalette returns valid progressively darker RGB palettes from day to dusk to night', () => {
  const day = getFogSkyPalette('day');
  const dusk = getFogSkyPalette('dusk');
  const night = getFogSkyPalette('night');

  for (const p of [day, dusk, night]) {
    for (const rgb of [
      p.zenith,
      p.midFog,
      p.groundFog,
      p.mistHighlight,
      p.mistShadow,
      p.bloomColor,
    ]) {
      assert.equal(rgb.length, 3);
      for (const ch of rgb) {
        assert.ok(ch >= 0 && ch <= 1, `Channel ${ch} out of [0,1]`);
      }
    }
  }

  const luma = (rgb: [number, number, number]) => rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  assert.ok(luma(day.groundFog) > luma(dusk.groundFog));
  assert.ok(luma(dusk.groundFog) > luma(night.groundFog));
  // Ground-hugging fog should be brighter/denser than upper mist zenith
  assert.ok(luma(day.groundFog) > luma(day.zenith));
  assert.ok(luma(night.groundFog) > luma(night.zenith));
});

test('getFogPreset scales density and humidity up while dropping visibility and wind speed monotonically', () => {
  const mist = getFogPreset('light');
  const fog = getFogPreset('moderate');
  const dense = getFogPreset('severe');

  assert.equal(mist.densityLabel, 'Mist');
  assert.equal(fog.densityLabel, 'Fog');
  assert.equal(dense.densityLabel, 'Dense');

  assert.ok(mist.fogDensity < fog.fogDensity && fog.fogDensity < dense.fogDensity);
  assert.ok(mist.humidityPct < fog.humidityPct && fog.humidityPct < dense.humidityPct);
  assert.ok(mist.visibilityMiles > fog.visibilityMiles && fog.visibilityMiles > dense.visibilityMiles);
  assert.ok(mist.windSpeedMph >= fog.windSpeedMph && fog.windSpeedMph >= dense.windSpeedMph);
});

test('computeFogRollEnvelope swells smoothly to 1.0, holds, and returns cleanly to zero', () => {
  assert.equal(computeFogRollEnvelope(-0.2), 0);
  assert.equal(computeFogRollEnvelope(0), 0);
  const rising = computeFogRollEnvelope(0.6);
  const peak = computeFogRollEnvelope(1.8);
  const fading = computeFogRollEnvelope(4.1);
  assert.ok(rising > 0.3 && rising < 0.7);
  assert.equal(peak, 1.0);
  assert.ok(fading > 0.1 && fading < 0.9);
  assert.equal(computeFogRollEnvelope(6.5), 0);
});

test('generateFogBanks, generateFogMotes, and stepFogBank are deterministic and wrap cleanly', () => {
  const banksA = generateFogBanks(20, 1440, 900, 1234);
  const banksB = generateFogBanks(20, 1440, 900, 1234);
  assert.equal(banksA.length, 20);
  assert.deepEqual(banksA, banksB);

  const motes = generateFogMotes(60, 1440, 900, 5678);
  assert.equal(motes.length, 60);

  const b = { ...banksA[0], x: 1440 + banksA[0].rx + 98 };
  stepFogBank(b, 0.5, 1.0, 2.0, 1440);
  assert.ok(b.x < 0, `Expected fog bank to wrap past right edge to left side, got ${b.x}`);
});

test('fog forecast generators produce consistent London temperatures and 10-day schedules', () => {
  const dayT = getFogTemperature('day', 'moderate');
  const denseT = getFogTemperature('day', 'severe');
  assert.ok(dayT.highF >= dayT.tempF && dayT.tempF >= dayT.lowF);
  assert.equal(denseT.dewPointF, denseT.tempF); // 99% saturated dense fog

  const hourly = getFogHourlyForecast('moderate', 'day');
  assert.equal(hourly.length, 10);
  assert.equal(hourly[0].isNow, true);

  const daily = getFogTenDayForecast('moderate');
  assert.equal(daily.length, 10);
  assert.equal(daily[0].isToday, true);
  for (const row of daily) {
    assert.ok(row.highF > row.lowF);
  }
});

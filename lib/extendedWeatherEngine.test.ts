import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBurstEnvelope,
  generateExtendedParticles,
  getExtendedCondition,
  getRegisteredExtendedConditions,
  stepExtendedParticle,
  type ExtendedWeatherMode,
} from './extendedWeatherEngine';

function assertValidCondition(mode: ExtendedWeatherMode, expectedCity: string) {
  const spec = getExtendedCondition(mode);
  assert.equal(spec.id, mode);
  assert.equal(spec.city, expectedCity);

  for (const tod of ['day', 'dusk', 'night'] as const) {
    const pal = spec.palettes[tod];
    for (const tuple of [pal.zenith, pal.midSky, pal.horizon, pal.cloudLight, pal.cloudDark, pal.accentGlow]) {
      for (const ch of tuple) {
        assert.ok(ch >= 0 && ch <= 1, `${mode} ${tod} channel ${ch} out of [0,1]`);
      }
    }
    assert.ok(pal.fallbackGradient.startsWith('linear-gradient'));
  }

  for (const lvl of ['light', 'moderate', 'severe'] as const) {
    const cfg = spec.getVisualConfig(lvl, 'day');
    const hdr = spec.getHeaderData(lvl, 'day');
    const hourly = spec.getHourly(lvl, 'day');
    const daily = spec.getDaily(lvl);
    const telemetry = spec.getTelemetry(lvl, 'day');

    assert.ok(cfg.cloudCoverage >= 0 && cfg.cloudCoverage <= 1);
    assert.ok(hdr.highF >= hdr.lowF, `${mode} highF must be >= lowF`);
    assert.equal(hourly.length, 10, `${mode} must have 10 hourly slots`);
    assert.equal(hourly[0].isNow, true);
    assert.equal(daily.length, 10, `${mode} must have 10 daily slots`);
    assert.equal(daily[0].isToday, true);
    assert.equal(telemetry.length, 4, `${mode} must have 4 telemetry tiles`);
  }
}

test('computeBurstEnvelope smoothly rises to 1, holds, and returns to zero', () => {
  assert.equal(computeBurstEnvelope(-0.2), 0);
  assert.equal(computeBurstEnvelope(0), 0);
  assert.ok(computeBurstEnvelope(0.35) > 0.3 && computeBurstEnvelope(0.35) < 0.75);
  assert.equal(computeBurstEnvelope(1.2), 1);
  assert.ok(computeBurstEnvelope(3.1) > 0.15 && computeBurstEnvelope(3.1) < 0.8);
  assert.equal(computeBurstEnvelope(5.0), 0);
});

test('generateExtendedParticles and stepExtendedParticle are deterministic, collide on card rims, and wrap', () => {
  const iso = getExtendedCondition('isolated-thunderstorm');
  const cfg = iso.getVisualConfig('moderate', 'day');
  const a = generateExtendedParticles(cfg, 1280, 800, 1234);
  const b = generateExtendedParticles(cfg, 1280, 800, 1234);
  assert.deepEqual(a, b);
  assert.ok(a.length > 0);

  const drop = { kind: 'rain' as const, x: 320, y: 190, vx: 90, vy: 700, size: 1.2, length: 28, alpha: 0.4, phase: 0, layer: 0.8 };
  const hit = stepExtendedParticle(drop, 0.03, 1.0, 0, 1280, 800, [{ left: 100, right: 600, top: 200 }], 'rain-splash');
  assert.ok(hit !== null);
  assert.equal(hit.hitY, 200);
  assert.ok(drop.y < 0);
});

test('#1 Isolated Thunderstorm (Denver) has dark sunless storm sky, lightning config, and forecasts', () => {
  assertValidCondition('isolated-thunderstorm', 'Denver');
  const spec = getExtendedCondition('isolated-thunderstorm');
  const cfg = spec.getVisualConfig('moderate', 'day');
  assert.equal(cfg.lightningMode, 'isolated');
  assert.equal(cfg.sunStrength, 0, 'Isolated thunderstorm day should have no visible sun');
  assert.ok(spec.palettes.day.zenith[2] <= 0.25, 'Isolated thunderstorm daytime sky should be moody and dark');
  assert.ok(getRegisteredExtendedConditions().some((c) => c.id === 'isolated-thunderstorm'));
});

test('#2 Rain (Portland, ME) has steady rain streaks, splashes, and no lightning', () => {
  assertValidCondition('rain', 'Portland, ME');
  const cfg = getExtendedCondition('rain').getVisualConfig('moderate', 'day');
  assert.ok(cfg.rainCount >= 140);
  assert.equal(cfg.lightningMode, 'none');
  assert.equal(cfg.cardColliderMode, 'rain-splash');
});

test('#3 Sun showers (Honolulu) features daylight sunbeams, optical rainbow arc, and sparkling rain', () => {
  assertValidCondition('sun-showers', 'Honolulu');
  const dayCfg = getExtendedCondition('sun-showers').getVisualConfig('moderate', 'day');
  const nightCfg = getExtendedCondition('sun-showers').getVisualConfig('moderate', 'night');
  assert.ok(dayCfg.sunStrength >= 0.8);
  assert.ok(dayCfg.rainbowStrength >= 0.85);
  assert.ok(dayCfg.rainCount >= 90);
  assert.equal(nightCfg.rainbowStrength, 0);
});

test('#4 Scattered thunderstorm (Orlando) features scattered convective lightning and humid rainfall', () => {
  assertValidCondition('scattered-thunderstorm', 'Orlando');
  const cfg = getExtendedCondition('scattered-thunderstorm').getVisualConfig('moderate', 'day');
  assert.equal(cfg.lightningMode, 'scattered');
  assert.ok(cfg.rainCount >= 150);
  assert.ok(cfg.lightningIntervalSec <= 5);
});

test('#5 Strong storms (Oklahoma City) features dark supercell clouds, severe lightning, and wind shear', () => {
  assertValidCondition('strong-storms', 'Oklahoma City');
  const cfg = getExtendedCondition('strong-storms').getVisualConfig('moderate', 'day');
  assert.equal(cfg.lightningMode, 'severe');
  assert.ok(cfg.cloudDarkness >= 0.85);
  assert.ok(cfg.rainCount >= 300);
  assert.ok(cfg.windStreakCount >= 15);
});

test('#6 Frigid (Fairbanks) renders sub-zero temps, arctic frost glow, and diamond-dust crystals without rain', () => {
  assertValidCondition('frigid', 'Fairbanks');
  const spec = getExtendedCondition('frigid');
  const cfg = spec.getVisualConfig('moderate', 'day');
  const hdr = spec.getHeaderData('moderate', 'day');
  assert.ok(hdr.tempF < 0);
  assert.ok(cfg.frostGlow >= 0.8);
  assert.ok(cfg.frostSparkleCount >= 80);
  assert.equal(cfg.rainCount, 0);
  assert.equal(cfg.snowCount, 0);
});

test('#7 Hail (Dallas) spawns realistic translucent ice hailstones with hail-bounce card rim collisions', () => {
  assertValidCondition('hail', 'Dallas');
  const cfg = getExtendedCondition('hail').getVisualConfig('moderate', 'day');
  assert.ok(cfg.hailCount >= 90);
  assert.ok(cfg.hailSize >= 1.5 && cfg.hailSize <= 2.6, 'Hailstone cross-section should remain realistically scaled');
  assert.equal(cfg.cardColliderMode, 'hail-bounce');
});

test('#8 Flurries (Burlington) generates gentle light snowflakes without rain or lightning', () => {
  assertValidCondition('flurries', 'Burlington');
  const cfg = getExtendedCondition('flurries').getVisualConfig('moderate', 'day');
  assert.ok(cfg.snowCount >= 70 && cfg.snowCount <= 120);
  assert.ok(cfg.snowSpeedY <= 60);
  assert.equal(cfg.rainCount, 0);
  assert.equal(cfg.lightningMode, 'none');
});

test('#9 Sleet (Boston) produces dense angled ice pellets with hail-bounce card ricochets', () => {
  assertValidCondition('sleet', 'Boston');
  const cfg = getExtendedCondition('sleet').getVisualConfig('moderate', 'day');
  assert.ok(cfg.sleetCount >= 180);
  assert.equal(cfg.cardColliderMode, 'hail-bounce');
});

test('#10 Snow (Zurich) renders lush multi-depth snowfall with snow-cap card treatment', () => {
  assertValidCondition('snow', 'Zurich');
  const cfg = getExtendedCondition('snow').getVisualConfig('moderate', 'day');
  assert.ok(cfg.snowCount >= 200);
  assert.ok(cfg.snowSize >= 3.5);
  assert.equal(cfg.cardColliderMode, 'snow-cap');
});

test('#11 Sun flurries (Aspen) combines bright alpine sunshine, prism glow, and sparkling snowflakes', () => {
  assertValidCondition('sun-flurries', 'Aspen');
  const cfg = getExtendedCondition('sun-flurries').getVisualConfig('moderate', 'day');
  assert.ok(cfg.sunStrength >= 0.8);
  assert.ok(cfg.rainbowStrength > 0);
  assert.ok(cfg.snowCount >= 80);
  assert.ok(cfg.frostSparkleCount >= 30);
});

test('#12 Wintry mix (Toronto) simultaneously renders rain, wet snow, and sleet particles', () => {
  assertValidCondition('wintry-mix', 'Toronto');
  const cfg = getExtendedCondition('wintry-mix').getVisualConfig('moderate', 'day');
  assert.ok(cfg.rainCount >= 90);
  assert.ok(cfg.snowCount >= 80);
  assert.ok(cfg.sleetCount >= 50);
});

test('#13 Blizzard (Buffalo) drives horizontal whiteout snow, strong drift fog, and wind streaks', () => {
  assertValidCondition('blizzard', 'Buffalo');
  const cfg = getExtendedCondition('blizzard').getVisualConfig('moderate', 'day');
  assert.ok(cfg.snowCount >= 320);
  assert.ok(cfg.snowWindX >= 300);
  assert.ok(cfg.snowDriftFog >= 0.75);
  assert.ok(cfg.windStreakCount >= 20);
});

test('#14 Blowing Snow (Minneapolis) combines brighter upper sky with fast horizontal snow plumes', () => {
  assertValidCondition('blowing-snow', 'Minneapolis');
  const cfg = getExtendedCondition('blowing-snow').getVisualConfig('moderate', 'day');
  assert.ok(cfg.sunStrength > 0.3);
  assert.ok(cfg.snowWindX >= 350);
  assert.ok(cfg.snowSpeedY <= 60);
  assert.ok(cfg.snowDriftFog >= 0.6);
});

test('#15 Freezing drizzle (Montreal) renders fine supercooled drizzle with ice-glaze card rims', () => {
  assertValidCondition('freezing-drizzle', 'Montreal');
  const cfg = getExtendedCondition('freezing-drizzle').getVisualConfig('moderate', 'day');
  assert.ok(cfg.rainCount >= 120);
  assert.ok(cfg.rainSpeed <= 320);
  assert.ok(cfg.rainWidth <= 0.8);
  assert.equal(cfg.cardColliderMode, 'ice-glaze');
});

test('#16 Freezing rain (Ottawa) renders heavy supercooled rain with ice-glaze card rims', () => {
  assertValidCondition('freezing-rain', 'Ottawa');
  const cfg = getExtendedCondition('freezing-rain').getVisualConfig('moderate', 'day');
  assert.ok(cfg.rainCount >= 240);
  assert.ok(cfg.rainSpeed >= 750);
  assert.ok(cfg.frostGlow >= 0.45);
  assert.equal(cfg.cardColliderMode, 'ice-glaze');
});

test('#17 Hurricane (Miami) activates cyclonic vortex swirl, extreme rain slant, and outer-band lightning', () => {
  assertValidCondition('hurricane', 'Miami');
  const cfg = getExtendedCondition('hurricane').getVisualConfig('moderate', 'day');
  assert.ok(cfg.cycloneSwirl >= 0.85);
  assert.ok(cfg.rainCount >= 400);
  assert.ok(cfg.rainSlant >= 380);
  assert.equal(cfg.lightningMode, 'outer-band');
});

test('#18 Tropical Storm (San Juan) features spiral rainbands and completes all 18 extended conditions in order', () => {
  assertValidCondition('tropical-storm', 'San Juan');
  const cfg = getExtendedCondition('tropical-storm').getVisualConfig('moderate', 'day');
  assert.ok(cfg.cycloneSwirl >= 0.55 && cfg.cycloneSwirl < 0.85);
  assert.ok(cfg.rainCount >= 300);
  assert.equal(cfg.lightningMode, 'outer-band');

  const registered = getRegisteredExtendedConditions().map((c) => c.id);
  assert.deepEqual(registered, [
    'isolated-thunderstorm',
    'rain',
    'sun-showers',
    'scattered-thunderstorm',
    'strong-storms',
    'frigid',
    'hail',
    'flurries',
    'sleet',
    'snow',
    'sun-flurries',
    'wintry-mix',
    'blizzard',
    'blowing-snow',
    'freezing-drizzle',
    'freezing-rain',
    'hurricane',
    'tropical-storm',
  ]);
});

'use client';

import React from 'react';
import {
  Clock,
  Calendar,
  Droplets,
  Wind,
  Zap,
  Thermometer,
  Sun,
  Sunrise,
  Eye,
  Gauge,
  Cloud,
  Snowflake,
} from 'lucide-react';
import {
  StormIntensity,
  TimeOfDay,
  getHourlyForecast,
  getStormPreset,
  getTenDayForecast,
} from '@/lib/stormEngine';
import { getCloudProfileForWeather } from '@/lib/cloudTaxonomy';
import {
  WeatherMode,
  getClearHourlyForecast,
  getClearTenDayForecast,
  getClearWeatherMetrics,
} from '@/lib/clearEngine';
import {
  getDustHourlyForecast,
  getDustPreset,
  getDustTemperature,
  getDustTenDayForecast,
} from '@/lib/dustEngine';
import {
  getCloudyHourlyForecast,
  getCloudyPreset,
  getCloudyTemperature,
  getCloudyTenDayForecast,
} from '@/lib/cloudyEngine';
import {
  getFogHourlyForecast,
  getFogPreset,
  getFogTemperature,
  getFogTenDayForecast,
} from '@/lib/fogEngine';
import {
  getHazeHourlyForecast,
  getHazePreset,
  getHazeTemperature,
  getHazeTenDayForecast,
} from '@/lib/hazeEngine';
import {
  getSmokyHourlyForecast,
  getSmokyPreset,
  getSmokyTemperature,
  getSmokyTenDayForecast,
} from '@/lib/smokyEngine';
import {
  getBreezyHourlyForecast,
  getBreezyPreset,
  getBreezyTemperature,
  getBreezyTenDayForecast,
} from '@/lib/breezyEngine';
import {
  getWindyHourlyForecast,
  getWindyPreset,
  getWindyTemperature,
  getWindyTenDayForecast,
} from '@/lib/windyEngine';
import {
  getDrizzleHourlyForecast,
  getDrizzlePreset,
  getDrizzleTemperature,
  getDrizzleTenDayForecast,
} from '@/lib/drizzleEngine';
import {
  getHeavyRainHourlyForecast,
  getHeavyRainPreset,
  getHeavyRainTemperature,
  getHeavyRainTenDayForecast,
} from '@/lib/heavyRainEngine';
import {
  ExtendedTelemetryTile,
  getExtendedCondition,
  isExtendedWeatherMode,
} from '@/lib/extendedWeatherEngine';
import { WeatherIcon } from './WeatherIcons';
import type { StrikeInfo } from './ThunderstormCanvas';

interface WeatherCardsProps {
  weatherMode: WeatherMode;
  timeOfDay: TimeOfDay;
  solarHour: number;
  intensity: StormIntensity;
  visible: boolean;
  strikeCount: number;
  lastStrike: StrikeInfo | null;
}

function WindCompass({ bearingDeg, speedMph }: { bearingDeg: number; speedMph: number }) {
  return (
    <div className="relative w-24 h-24 shrink-0" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1.5"
          strokeDasharray="2 5.3"
        />
        <circle
          cx="50"
          cy="50"
          r="33"
          fill="rgba(12,18,30,0.22)"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="1"
        />
        <text x="50" y="15" textAnchor="middle" fill="rgba(255,255,255,0.68)" fontSize="8.5" fontWeight="600">
          N
        </text>
        <text x="87" y="53" textAnchor="middle" fill="rgba(255,255,255,0.52)" fontSize="8" fontWeight="500">
          E
        </text>
        <text x="50" y="92" textAnchor="middle" fill="rgba(255,255,255,0.52)" fontSize="8" fontWeight="500">
          S
        </text>
        <text x="13" y="53" textAnchor="middle" fill="rgba(255,255,255,0.52)" fontSize="8" fontWeight="500">
          W
        </text>
        <g
          transform={`rotate(${bearingDeg} 50 50)`}
          style={{ transition: 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        >
          <line x1="50" y1="81" x2="50" y2="21" stroke="rgba(255,255,255,0.88)" strokeWidth="1.75" />
          <polygon points="50,15 45.5,24 54.5,24" fill="#FFFFFF" />
          <circle cx="50" cy="82" r="2.8" fill="rgba(255,255,255,0.88)" />
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-lg font-semibold leading-none tabular-nums text-white">{speedMph}</span>
        <span className="text-[10px] text-white/70 mt-0.5">mph</span>
      </div>
    </div>
  );
}

/**
 * Iconic Apple iOS Weather Sunset / Sunrise sinusoidal horizon arc widget.
 */
function SolarHorizonArc({ solarHour }: { solarHour: number }) {
  // Map 24h cycle into SVG width [8..192]
  const h = ((solarHour % 24) + 24) % 24;
  const xNorm = h / 24;
  const sunX = 8 + xNorm * 184;
  // Peak at 13:00 (y=12), horizon at 6:30 & 19:30 (y=36), midnight trough (y=56)
  const phase = ((h - 6.5) / 24) * Math.PI * 2;
  const sunY = 36 - Math.sin(phase) * 23;
  const isAboveHorizon = sunY <= 36;

  return (
    <svg viewBox="0 0 200 64" className="w-full h-14 overflow-visible" aria-hidden="true">
      {/* Night curve below horizon */}
      <path
        d="M 8 56 C 32 56, 46 36, 62 36 C 85 36, 98 12, 116 12 C 134 12, 146 36, 170 36 C 180 36, 188 46, 192 54"
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Illuminated daylight crest above horizon */}
      <clipPath id="dayArcClip">
        <rect x="0" y="0" width="200" height="36" />
      </clipPath>
      <path
        d="M 8 56 C 32 56, 46 36, 62 36 C 85 36, 98 12, 116 12 C 134 12, 146 36, 170 36 C 180 36, 188 46, 192 54"
        fill="none"
        stroke="rgba(255,255,255,0.88)"
        strokeWidth="2.5"
        strokeLinecap="round"
        clipPath="url(#dayArcClip)"
      />
      {/* Horizon line */}
      <line x1="4" y1="36" x2="196" y2="36" stroke="rgba(255,255,255,0.34)" strokeWidth="1" />
      {/* Sun position halo + glowing dot */}
      {isAboveHorizon && (
        <circle cx={sunX} cy={sunY} r="9" fill="rgba(255,250,220,0.32)" />
      )}
      <circle
        cx={sunX}
        cy={sunY}
        r="4.2"
        fill={isAboveHorizon ? '#FFFFFF' : 'rgba(203,213,225,0.75)'}
      />
    </svg>
  );
}

export function WeatherCards({
  weatherMode,
  timeOfDay,
  solarHour,
  intensity,
  visible,
  strikeCount,
  lastStrike,
}: WeatherCardsProps) {
  const cloudProfile = getCloudProfileForWeather(weatherMode, intensity);
  const isClear = weatherMode === 'clear';
  const isDust = weatherMode === 'dust';
  const isCloudy = weatherMode === 'cloudy';
  const isFog = weatherMode === 'fog';
  const isHaze = weatherMode === 'haze';
  const isSmoky = weatherMode === 'smoky';
  const isBreezy = weatherMode === 'breezy';
  const isWindy = weatherMode === 'windy';
  const isDrizzle = weatherMode === 'drizzle';
  const isHeavyRain = weatherMode === 'heavy-rain';
  const extSpec = isExtendedWeatherMode(weatherMode) ? getExtendedCondition(weatherMode) : null;
  const extHeader = extSpec ? extSpec.getHeaderData(intensity, timeOfDay) : null;
  const extHourly = extSpec ? extSpec.getHourly(intensity, timeOfDay) : [];
  const extDaily = extSpec ? extSpec.getDaily(intensity) : [];
  const extTelemetry = extSpec ? extSpec.getTelemetry(intensity, timeOfDay) : [];

  // Storm data
  const stormPreset = getStormPreset(intensity);
  const stormHourly = getHourlyForecast(intensity, timeOfDay);
  const stormDaily = getTenDayForecast(intensity);

  // Clear data
  const clearMetrics = getClearWeatherMetrics(timeOfDay, solarHour);
  const clearHourly = getClearHourlyForecast(timeOfDay);
  const clearDaily = getClearTenDayForecast();

  // Blowing dust data
  const dustPreset = getDustPreset(intensity);
  const dustTemps = getDustTemperature(timeOfDay, intensity);
  const dustHourly = getDustHourlyForecast(intensity, timeOfDay);
  const dustDaily = getDustTenDayForecast(intensity);

  // Cloudy data
  const cloudyPreset = getCloudyPreset(intensity);
  const cloudyTemps = getCloudyTemperature(timeOfDay, intensity);
  const cloudyHourly = getCloudyHourlyForecast(intensity, timeOfDay);
  const cloudyDaily = getCloudyTenDayForecast(intensity);

  // Foggy data
  const fogPreset = getFogPreset(intensity);
  const fogTemps = getFogTemperature(timeOfDay, intensity);
  const fogHourly = getFogHourlyForecast(intensity, timeOfDay);
  const fogDaily = getFogTenDayForecast(intensity);

  // Haze data
  const hazePreset = getHazePreset(intensity);
  const hazeTemps = getHazeTemperature(timeOfDay, intensity);
  const hazeHourly = getHazeHourlyForecast(intensity, timeOfDay);
  const hazeDaily = getHazeTenDayForecast(intensity);

  // Smoky data
  const smokyPreset = getSmokyPreset(intensity);
  const smokyTemps = getSmokyTemperature(timeOfDay, intensity);
  const smokyHourly = getSmokyHourlyForecast(intensity, timeOfDay);
  const smokyDaily = getSmokyTenDayForecast(intensity);

  // Breezy data
  const breezyPreset = getBreezyPreset(intensity);
  const breezyTemps = getBreezyTemperature(timeOfDay, intensity);
  const breezyHourly = getBreezyHourlyForecast(intensity, timeOfDay);
  const breezyDaily = getBreezyTenDayForecast();

  // Windy data
  const windyPreset = getWindyPreset(intensity);
  const windyTemps = getWindyTemperature(timeOfDay, intensity);
  const windyHourly = getWindyHourlyForecast(intensity, timeOfDay);
  const windyDaily = getWindyTenDayForecast();

  // Drizzle data
  const drizzlePreset = getDrizzlePreset(intensity);
  const drizzleTemps = getDrizzleTemperature(timeOfDay, intensity);
  const drizzleHourly = getDrizzleHourlyForecast(intensity, timeOfDay);
  const drizzleDaily = getDrizzleTenDayForecast();

  // Heavy rain data
  const heavyRainPreset = getHeavyRainPreset(intensity);
  const heavyRainTemps = getHeavyRainTemperature(timeOfDay, intensity);
  const heavyRainHourly = getHeavyRainHourlyForecast(intensity, timeOfDay);
  const heavyRainDaily = getHeavyRainTenDayForecast();

  const city = extSpec
    ? extSpec.city
    : isClear
      ? clearMetrics.city
      : isDust
        ? 'Phoenix'
        : isCloudy
          ? 'San Francisco'
          : isFog
            ? 'London'
            : isHaze
              ? 'Los Angeles'
              : isSmoky
                ? 'Portland'
                : isBreezy
                  ? 'Chicago'
                  : isWindy
                    ? 'Wellington'
                    : isDrizzle
                      ? 'Dublin'
                      : isHeavyRain
                        ? 'Vancouver'
                        : 'Seattle';
  const tempF = extHeader
    ? extHeader.tempF
    : isClear
      ? clearMetrics.tempF
      : isDust
        ? dustTemps.tempF
        : isCloudy
          ? cloudyTemps.tempF
          : isFog
            ? fogTemps.tempF
            : isHaze
              ? hazeTemps.tempF
              : isSmoky
                ? smokyTemps.tempF
                : isBreezy
                  ? breezyTemps.tempF
                  : isWindy
                    ? windyTemps.tempF
                    : isDrizzle
                      ? drizzleTemps.tempF
                      : isHeavyRain
                        ? heavyRainTemps.tempF
                        : stormPreset.tempF;
  const highF = extHeader
    ? extHeader.highF
    : isClear
      ? clearMetrics.highF
      : isDust
        ? dustTemps.highF
        : isCloudy
          ? cloudyTemps.highF
          : isFog
            ? fogTemps.highF
            : isHaze
              ? hazeTemps.highF
              : isSmoky
                ? smokyTemps.highF
                : isBreezy
                  ? breezyTemps.highF
                  : isWindy
                    ? windyTemps.highF
                    : isDrizzle
                      ? drizzleTemps.highF
                      : isHeavyRain
                        ? heavyRainTemps.highF
                        : stormPreset.highF;
  const lowF = extHeader
    ? extHeader.lowF
    : isClear
      ? clearMetrics.lowF
      : isDust
        ? dustTemps.lowF
        : isCloudy
          ? cloudyTemps.lowF
          : isFog
            ? fogTemps.lowF
            : isHaze
              ? hazeTemps.lowF
              : isSmoky
                ? smokyTemps.lowF
                : isBreezy
                  ? breezyTemps.lowF
                  : isWindy
                    ? windyTemps.lowF
                    : isDrizzle
                      ? drizzleTemps.lowF
                      : isHeavyRain
                        ? heavyRainTemps.lowF
                        : stormPreset.lowF;
  const conditionLabel = extHeader
    ? extHeader.conditionLabel
    : isClear
      ? clearMetrics.conditionLabel
      : isDust
        ? dustPreset.conditionLabel
        : isCloudy
          ? cloudyPreset.conditionLabel
          : isFog
            ? fogPreset.conditionLabel
            : isHaze
              ? hazePreset.conditionLabel
              : isSmoky
                ? smokyPreset.conditionLabel
                : isBreezy
                  ? breezyPreset.conditionLabel
                  : isWindy
                    ? windyPreset.conditionLabel
                    : isDrizzle
                      ? drizzlePreset.conditionLabel
                      : isHeavyRain
                        ? heavyRainPreset.conditionLabel
                        : stormPreset.conditionLabel;
  const summaryText = extHeader
    ? extHeader.summaryText
    : isClear
      ? clearMetrics.summaryText
      : isDust
        ? dustPreset.summaryText
        : isCloudy
          ? cloudyPreset.summaryText
          : isFog
            ? fogPreset.summaryText
            : isHaze
              ? hazePreset.summaryText
              : isSmoky
                ? smokyPreset.summaryText
                : isBreezy
                  ? breezyPreset.summaryText
                  : isWindy
                    ? windyPreset.summaryText
                    : isDrizzle
                      ? drizzlePreset.summaryText
                      : isHeavyRain
                        ? heavyRainPreset.summaryText
                        : stormPreset.summaryText;

  const dailyList = extSpec
    ? extDaily
    : isClear
      ? clearDaily
      : isDust
        ? dustDaily
        : isCloudy
          ? cloudyDaily
          : isFog
            ? fogDaily
            : isHaze
              ? hazeDaily
              : isSmoky
                ? smokyDaily
                : isBreezy
                  ? breezyDaily
                  : isWindy
                    ? windyDaily
                    : isDrizzle
                      ? drizzleDaily
                      : isHeavyRain
                        ? heavyRainDaily
                        : stormDaily;
  const weekMin = Math.min(...dailyList.map((d) => d.lowF));
  const weekMax = Math.max(...dailyList.map((d) => d.highF));
  const weekSpan = Math.max(1, weekMax - weekMin);

  const rangeBarGradient = extSpec
    ? extSpec.rangeBarGradient
    : isClear
      ? 'linear-gradient(90deg, #FDE047 0%, #FB923C 58%, #F97316 100%)'
      : isDust
        ? 'linear-gradient(90deg, #FBBF24 0%, #F97316 58%, #EA580C 100%)'
        : isCloudy
          ? 'linear-gradient(90deg, #60A5FA 0%, #93C5FD 55%, #FDE047 100%)'
          : isFog
            ? 'linear-gradient(90deg, #94A3B8 0%, #CBD5E1 55%, #E2E8F0 100%)'
            : isHaze
              ? 'linear-gradient(90deg, #FDE68A 0%, #FBBF24 58%, #F59E0B 100%)'
              : isSmoky
                ? 'linear-gradient(90deg, #FDBA74 0%, #EA580C 58%, #B91C1C 100%)'
                : isBreezy
                  ? 'linear-gradient(90deg, #38BDF8 0%, #7DD3FC 55%, #FDE047 100%)'
                  : isWindy
                    ? 'linear-gradient(90deg, #64748B 0%, #93C5FD 55%, #E2E8F0 100%)'
                    : isDrizzle
                      ? 'linear-gradient(90deg, #7DD3FC 0%, #BAE6FD 55%, #E2E8F0 100%)'
                      : isHeavyRain
                        ? 'linear-gradient(90deg, #38BDF8 0%, #60A5FA 55%, #93C5FD 100%)'
                        : 'linear-gradient(90deg, #60A5FA 0%, #7DD3FC 55%, #A5F3FC 100%)';

  const renderTileIcon = (kind: ExtendedTelemetryTile['icon']) => {
    const cls = 'w-3.5 h-3.5';
    switch (kind) {
      case 'droplets':
        return <Droplets className={cls} aria-hidden="true" />;
      case 'wind':
        return <Wind className={cls} aria-hidden="true" />;
      case 'zap':
        return <Zap className={cls} aria-hidden="true" />;
      case 'thermometer':
        return <Thermometer className={cls} aria-hidden="true" />;
      case 'eye':
        return <Eye className={cls} aria-hidden="true" />;
      case 'gauge':
        return <Gauge className={cls} aria-hidden="true" />;
      case 'snowflake':
        return <Snowflake className={cls} aria-hidden="true" />;
      case 'sun':
        return <Sun className={cls} aria-hidden="true" />;
      case 'cloud':
        return <Cloud className={cls} aria-hidden="true" />;
    }
  };

  return (
    <main
      className={`relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 md:px-8 pt-12 sm:pt-16 pb-28 sm:pb-32 transition-all duration-500 motion-safe-transition ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none select-none'
      }`}
      aria-hidden={!visible}
    >
      {/* iOS / macOS Weather Hero Header */}
      <header className="text-center mb-10 sm:mb-12 ios-hero-shadow">
        <p className="text-xs font-medium tracking-[0.14em] text-white/80 mb-1">
          My Location
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-normal tracking-tight text-white">
          {city}
        </h1>
        <div
          className="font-[family-name:var(--font-display)] text-[5.5rem] sm:text-[6.5rem] leading-[0.95] font-extralight tracking-[-0.04em] text-white tabular-nums mt-1 ml-4"
          aria-label={`Current temperature ${tempF} degrees`}
        >
          {tempF}°
        </div>
        <p className="text-lg sm:text-xl font-medium text-white/95 mt-1">
          {conditionLabel}
        </p>
        <div className="flex items-center justify-center gap-3 text-base font-medium text-white/95 tabular-nums mt-0.5">
          <span>H:{highF}°</span>
          <span>L:{lowF}°</span>
        </div>
        <p
          data-testid="cloud-type-label"
          className="text-xs font-medium tracking-wide text-white/75 mt-1.5"
        >
          Clouds · {cloudProfile.label}
        </p>
      </header>

      {/* Hourly Forecast Full-Width Frosted Glass Card */}
      <section
        data-rain-collider="true"
        data-dust-collider="true"
        aria-label="Hourly Forecast"
        className="ios-weather-card rounded-2xl p-4 sm:p-5 mb-4"
      >
        <p className="text-sm text-white/95 leading-snug pb-3.5 border-b border-white/15">
          {summaryText}
        </p>

        <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 pt-3 pb-2.5">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Hourly Forecast</span>
        </div>

        <div className="flex items-stretch justify-between gap-2 overflow-x-auto no-scrollbar pb-1">
          {extSpec
            ? extHourly.map((slot) => (
                <div
                  key={slot.time}
                  className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                >
                  <span
                    className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                      slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                    }`}
                  >
                    {slot.time}
                  </span>
                  <div className="my-2 flex flex-col items-center">
                    <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                    <span className="text-[10px] font-semibold text-sky-200 tabular-nums mt-0.5 h-3.5 whitespace-nowrap">
                      {slot.badge ?? ''}
                    </span>
                  </div>
                  <span className="text-base font-medium text-white tabular-nums">
                    {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                  </span>
                </div>
              ))
            : isClear
            ? clearHourly.map((slot) => (
                <div
                  key={slot.time}
                  className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                >
                  <span
                    className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                      slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                    }`}
                  >
                    {slot.time}
                  </span>
                  <div className="my-2.5 flex flex-col items-center">
                    <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                  </div>
                  <span className="text-base font-medium text-white tabular-nums">
                    {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                  </span>
                </div>
              ))
            : isDust
              ? dustHourly.map((slot) => (
                  <div
                    key={slot.time}
                    className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                  >
                    <span
                      className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                        slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                      }`}
                    >
                      {slot.time}
                    </span>
                    <div className="my-2 flex flex-col items-center">
                      <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                      <span className="text-[10px] font-semibold text-amber-200 tabular-nums mt-0.5 h-3.5 whitespace-nowrap">
                        {slot.icon === 'blowing-dust' ? `${slot.windMph} mph` : ''}
                      </span>
                    </div>
                    <span className="text-base font-medium text-white tabular-nums">
                      {slot.icon === 'sunset' ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                    </span>
                  </div>
                ))
              : isCloudy
                ? cloudyHourly.map((slot) => (
                    <div
                      key={slot.time}
                      className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                    >
                      <span
                        className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                          slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                        }`}
                      >
                        {slot.time}
                      </span>
                      <div className="my-2.5 flex flex-col items-center">
                        <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                      </div>
                      <span className="text-base font-medium text-white tabular-nums">
                        {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                      </span>
                    </div>
                  ))
                : isFog
                  ? fogHourly.map((slot) => (
                      <div
                        key={slot.time}
                        className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                      >
                        <span
                          className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                            slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                          }`}
                        >
                          {slot.time}
                        </span>
                        <div className="my-2.5 flex flex-col items-center">
                          <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                        </div>
                        <span className="text-base font-medium text-white tabular-nums">
                          {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                        </span>
                      </div>
                    ))
                  : isHaze
                    ? hazeHourly.map((slot) => (
                        <div
                          key={slot.time}
                          className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                        >
                          <span
                            className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                              slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                            }`}
                          >
                            {slot.time}
                          </span>
                          <div className="my-2.5 flex flex-col items-center">
                            <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                          </div>
                          <span className="text-base font-medium text-white tabular-nums">
                            {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                          </span>
                        </div>
                      ))
                    : isSmoky
                      ? smokyHourly.map((slot) => (
                          <div
                            key={slot.time}
                            className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                          >
                            <span
                              className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                                slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                              }`}
                            >
                              {slot.time}
                            </span>
                            <div className="my-2.5 flex flex-col items-center">
                              <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                            </div>
                            <span className="text-base font-medium text-white tabular-nums">
                              {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                            </span>
                          </div>
                        ))
                      : isBreezy
                        ? breezyHourly.map((slot) => (
                            <div
                              key={slot.time}
                              className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                            >
                              <span
                                className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                                  slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                                }`}
                              >
                                {slot.time}
                              </span>
                              <div className="my-2 flex flex-col items-center">
                                <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                                <span className="text-[10px] font-semibold text-sky-200 tabular-nums mt-0.5 h-3.5 whitespace-nowrap">
                                  {slot.icon === 'breezy' ? `${slot.windMph} mph` : ''}
                                </span>
                              </div>
                              <span className="text-base font-medium text-white tabular-nums">
                                {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                              </span>
                            </div>
                          ))
                        : isWindy
                          ? windyHourly.map((slot) => (
                              <div
                                key={slot.time}
                                className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                              >
                                <span
                                  className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                                    slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                                  }`}
                                >
                                  {slot.time}
                                </span>
                                <div className="my-2 flex flex-col items-center">
                                  <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                                  <span className="text-[10px] font-semibold text-slate-200 tabular-nums mt-0.5 h-3.5 whitespace-nowrap">
                                    {slot.icon === 'windy' ? `${slot.windMph} mph` : ''}
                                  </span>
                                </div>
                                <span className="text-base font-medium text-white tabular-nums">
                                  {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                                </span>
                              </div>
                            ))
                          : isDrizzle
                            ? drizzleHourly.map((slot) => (
                                <div
                                  key={slot.time}
                                  className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                                >
                                  <span
                                    className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                                      slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                                    }`}
                                  >
                                    {slot.time}
                                  </span>
                                  <div className="my-2 flex flex-col items-center">
                                    <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                                    <span className="text-[11px] font-semibold text-sky-200 tabular-nums mt-0.5 h-3.5">
                                      {slot.precipChance >= 35 ? `${slot.precipChance}%` : ''}
                                    </span>
                                  </div>
                                  <span className="text-base font-medium text-white tabular-nums">
                                    {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                                  </span>
                                </div>
                              ))
                            : isHeavyRain
                              ? heavyRainHourly.map((slot) => (
                                  <div
                                    key={slot.time}
                                    className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                                  >
                                    <span
                                      className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                                        slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/90'
                                      }`}
                                    >
                                      {slot.time}
                                    </span>
                                    <div className="my-2 flex flex-col items-center">
                                      <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                                      <span className="text-[11px] font-semibold text-sky-300 tabular-nums mt-0.5 h-3.5">
                                        {slot.precipChance >= 35 ? `${slot.precipChance}%` : ''}
                                      </span>
                                    </div>
                                    <span className="text-base font-medium text-white tabular-nums">
                                      {slot.isEvent ? (timeOfDay === 'night' ? 'Sunrise' : 'Sunset') : `${slot.tempF}°`}
                                    </span>
                                  </div>
                                ))
                              : stormHourly.map((slot) => (
                  <div
                    key={slot.time}
                    className="flex flex-col items-center justify-between min-w-[56px] sm:min-w-[66px] py-1.5 shrink-0"
                  >
                    <span
                      className={`text-xs sm:text-[13px] tabular-nums whitespace-nowrap ${
                        slot.isNow ? 'font-semibold text-white' : 'font-medium text-white/85'
                      }`}
                    >
                      {slot.time}
                    </span>
                    <div className="my-2 flex flex-col items-center">
                      <WeatherIcon kind={slot.icon} className="w-7 h-7" />
                      <span className="text-[11px] font-semibold text-sky-300 tabular-nums mt-0.5 h-3.5">
                        {slot.precipChance >= 30 ? `${slot.precipChance}%` : ''}
                      </span>
                    </div>
                    <span className="text-base font-medium text-white tabular-nums">
                      {slot.tempF}°
                    </span>
                  </div>
                ))}
        </div>
      </section>

      {/* Desktop 2-Column iPadOS/macOS Weather Grid — Stacks Cleanly on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: 10-Day Forecast */}
        <section
          data-rain-collider="true"
          data-dust-collider="true"
          aria-label="10-Day Forecast"
          className="ios-weather-card rounded-2xl p-4 sm:p-5 lg:col-span-6"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 pb-3 border-b border-white/15">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            <span>10-Day Forecast</span>
          </div>

          <ul className="divide-y divide-white/12">
            {dailyList.map((row, idx) => {
              const leftPct = ((row.lowF - weekMin) / weekSpan) * 100;
              const widthPct = Math.max(12, ((row.highF - row.lowF) / weekSpan) * 100);
              const curDotPct = Math.min(
                100,
                Math.max(0, ((tempF - weekMin) / weekSpan) * 100)
              );
              const precipChance = 'precipChance' in row ? (row.precipChance ?? 0) : 0;

              return (
                <li
                  key={`${row.day}-${idx}`}
                  className="grid grid-cols-[54px_48px_34px_1fr_34px] items-center gap-2 py-2.5 text-sm"
                >
                  <span
                    className={`font-medium whitespace-nowrap ${
                      row.isToday ? 'text-white font-semibold' : 'text-white/95'
                    }`}
                  >
                    {row.day}
                  </span>

                  <div className="flex flex-col items-center justify-center">
                    <WeatherIcon kind={row.icon} className="w-6 h-6" />
                    {precipChance >= 40 && (
                      <span className="text-[10px] font-semibold text-sky-300 leading-none tabular-nums">
                        {precipChance}%
                      </span>
                    )}
                  </div>

                  <span className="text-right text-white/65 font-medium tabular-nums">
                    {row.lowF}°
                  </span>

                  {/* iOS Weather Temperature Range Bar */}
                  <div className="relative h-1.5 rounded-full bg-black/22 overflow-visible mx-1">
                    <div
                      className="absolute top-0 bottom-0 rounded-full"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        background: rangeBarGradient,
                      }}
                    />
                    {row.isToday && (
                      <span
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-black/25"
                        style={{ left: `${curDotPct}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <span className="text-right text-white font-medium tabular-nums">
                    {row.highF}°
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right Column: 2x2 Atmospheric Telemetry Bento */}
        {extSpec ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {extTelemetry.map((tile) => (
              <section
                key={tile.title}
                data-rain-collider="true"
                aria-label={tile.title}
                className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  {renderTileIcon(tile.icon)}
                  <span>{tile.title}</span>
                </div>

                {tile.isWindCompass && tile.windSpeedMph !== undefined ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                        <span className="text-white/70">Wind</span>
                        <span
                          className="font-medium text-white tabular-nums whitespace-nowrap"
                          data-testid={tile.testId}
                        >
                          {tile.windSpeedMph} mph
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                        <span className="text-white/70">Gusts</span>
                        <span className="font-medium text-white tabular-nums whitespace-nowrap">
                          {tile.windGustMph ?? tile.windSpeedMph + 10} mph
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-white/70">Direction</span>
                        <span className="font-medium text-white tabular-nums whitespace-nowrap">
                          {tile.windDirLabel ?? `${tile.windBearingDeg ?? 270}° W`}
                        </span>
                      </div>
                    </div>
                    <WindCompass
                      bearingDeg={tile.windBearingDeg ?? 270}
                      speedMph={tile.windSpeedMph}
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <div
                        className="text-3xl font-light text-white tabular-nums tracking-tight"
                        data-testid={tile.testId}
                      >
                        {tile.value}
                      </div>
                      <p className="text-sm font-medium text-white/90 mt-0.5">{tile.subtitle}</p>
                    </div>
                    <div className="mt-3">
                      {tile.meterPct !== undefined && (
                        <div className="relative h-1.5 rounded-full bg-white/15 mb-3 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-500"
                            style={{
                              width: `${Math.min(100, Math.max(4, tile.meterPct))}%`,
                              background:
                                tile.meterGradient ??
                                'linear-gradient(90deg, #38BDF8 0%, #BAE6FD 100%)',
                            }}
                          />
                        </div>
                      )}
                      <p className="text-xs text-white/85 leading-relaxed">{tile.detail}</p>
                    </div>
                  </>
                )}
              </section>
            ))}
          </div>
        ) : isClear ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* UV Index Tile */}
            <section
              aria-label="UV Index"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>UV Index</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {clearMetrics.uvIndex}
                </div>
                <p className="text-base font-medium text-white/95 mt-0.5">{clearMetrics.uvLabel}</p>
              </div>

              <div className="mt-3">
                <div className="relative h-1.5 rounded-full mb-3" style={{
                  background: 'linear-gradient(90deg, #4ADE80 0%, #FACC15 35%, #FB923C 62%, #F43F5E 82%, #C084FC 100%)',
                }}>
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-black/30 transition-[left] duration-500"
                    style={{ left: `${Math.min(96, Math.max(4, (clearMetrics.uvIndex / 11) * 100))}%` }}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-white/85 leading-relaxed">
                  {clearMetrics.uvAdvice}
                </p>
              </div>
            </section>

            {/* Sunset / Sunrise Arc Tile */}
            <section
              aria-label="Sunset and Sunrise"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-1.5">
                  <Sunrise className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{timeOfDay === 'night' ? 'Sunrise' : 'Sunset'}</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {timeOfDay === 'night' ? clearMetrics.sunriseLabel : clearMetrics.sunsetLabel}
                </div>
              </div>

              <div className="my-1">
                <SolarHorizonArc solarHour={solarHour} />
              </div>

              <p className="text-xs text-white/80 tabular-nums">
                {timeOfDay === 'night'
                  ? `Sunset: ${clearMetrics.sunsetLabel}`
                  : `Sunrise: ${clearMetrics.sunriseLabel}`}
              </p>
            </section>

            {/* Clear Wind Tile */}
            <section
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{clearMetrics.windSpeedMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{clearMetrics.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{clearMetrics.windBearingDeg}° NW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={clearMetrics.windBearingDeg} speedMph={clearMetrics.windSpeedMph} />
              </div>
            </section>

            {/* Visibility & Humidity Tile */}
            <section
              aria-label="Visibility and Humidity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {clearMetrics.visibilityMiles} mi
                </div>
                <p className="text-xs text-white/85 mt-1 leading-relaxed">
                  {clearMetrics.visibilityNote}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-white/80 pt-3 border-t border-white/12 tabular-nums mt-3">
                <span>Humidity {clearMetrics.humidityPct}%</span>
                <span>Dew point {clearMetrics.dewPointF}°</span>
              </div>
            </section>
          </div>
        ) : isDust ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Air Quality (AQI & PM10) Tile */}
            <section
              data-dust-collider="true"
              aria-label="Air Quality"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Air Quality</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight" data-testid="dust-aqi-readout">
                  {dustPreset.aqi}
                </div>
                <p className="text-sm font-medium text-white/95 mt-0.5">{dustPreset.aqiLabel}</p>
              </div>

              <div className="mt-3">
                <div
                  className="relative h-1.5 rounded-full mb-3"
                  style={{
                    background:
                      'linear-gradient(90deg, #4ADE80 0%, #FACC15 26%, #FB923C 52%, #EF4444 74%, #A855F7 100%)',
                  }}
                >
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-black/35 transition-[left] duration-500"
                    style={{ left: `${Math.min(96, Math.max(4, (dustPreset.aqi / 300) * 100))}%` }}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-white/80 tabular-nums">
                  Primary pollutant PM10 · {dustPreset.pm10UgM3} µg/m³
                </p>
              </div>
            </section>

            {/* Blowing Dust Wind Compass Tile */}
            <section
              data-dust-collider="true"
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{dustPreset.windSpeedMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{dustPreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{dustPreset.windBearingDeg}° WSW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={dustPreset.windBearingDeg} speedMph={dustPreset.windSpeedMph} />
              </div>
            </section>

            {/* Visibility Tile */}
            <section
              data-dust-collider="true"
              aria-label="Visibility"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight" data-testid="dust-visibility-readout">
                  {dustPreset.visibilityMiles < 1
                    ? dustPreset.visibilityMiles.toFixed(2)
                    : dustPreset.visibilityMiles.toFixed(1)}{' '}
                  mi
                </div>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                {dustPreset.visibilityNote}
              </p>
            </section>

            {/* Arid Humidity & Dew Point Tile */}
            <section
              data-dust-collider="true"
              aria-label="Humidity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Humidity</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {dustPreset.humidityPct}%
                </div>
                <p className="text-sm font-medium text-white/85 mt-0.5">Arid desert air</p>
              </div>
              <p className="text-xs text-white/80 leading-relaxed mt-4 tabular-nums">
                The dew point is {dustPreset.dewPointF}° right now. Dry soil lifts easily under outflow gusts.
              </p>
            </section>
          </div>
        ) : isCloudy ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Cloud Cover & Ceiling Tile */}
            <section
              aria-label="Cloud Cover"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cloud Cover</span>
                </div>
                <div
                  className="text-3xl font-light text-white tabular-nums tracking-tight"
                  data-testid="cloudy-cover-readout"
                >
                  {cloudyPreset.coverPct}%
                </div>
                <p className="text-sm font-medium text-white/95 mt-0.5">{cloudyPreset.layerName}</p>
              </div>

              <div className="mt-3">
                <div className="relative h-1.5 rounded-full bg-white/15 mb-3 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${cloudyPreset.coverPct}%`,
                      background: 'linear-gradient(90deg, #93C5FD 0%, #E2E8F0 100%)',
                    }}
                  />
                </div>
                <p className="text-xs text-white/80 tabular-nums">
                  Cloud ceiling · {cloudyPreset.ceilingFt.toLocaleString()} ft
                </p>
              </div>
            </section>

            {/* Cloudy Wind Compass Tile */}
            <section
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{cloudyPreset.windSpeedMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{cloudyPreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{cloudyPreset.windBearingDeg}° WNW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={cloudyPreset.windBearingDeg} speedMph={cloudyPreset.windSpeedMph} />
              </div>
            </section>

            {/* Visibility Tile */}
            <section
              aria-label="Visibility"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {cloudyPreset.visibilityMiles} mi
                </div>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                {cloudyPreset.visibilityNote}
              </p>
            </section>

            {/* Feels Like & Coastal Humidity Tile */}
            <section
              aria-label="Feels Like and Humidity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Feels Like</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {cloudyTemps.feelsLikeF}°
                </div>
                <p className="text-sm font-medium text-white/85 mt-0.5 tabular-nums">
                  Humidity {cloudyPreset.humidityPct}%
                </p>
              </div>
              <p className="text-xs text-white/80 leading-relaxed mt-4 tabular-nums">
                The dew point is {cloudyPreset.dewPointF}° right now. Cool marine air keeps temperatures mild.
              </p>
            </section>
          </div>
        ) : isFog ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Visibility Tile with Fog Density Meter */}
            <section
              aria-label="Visibility"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div
                  className="text-3xl font-light text-white tabular-nums tracking-tight"
                  data-testid="fog-visibility-readout"
                >
                  {fogPreset.visibilityMiles < 0.25
                    ? fogPreset.visibilityMiles.toFixed(2)
                    : fogPreset.visibilityMiles.toFixed(1)}{' '}
                  mi
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">{fogPreset.conditionLabel}</p>
              </div>

              <div className="mt-3">
                <div className="relative h-1.5 rounded-full bg-white/15 mb-3 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${fogPreset.visibilityBarPct}%`,
                      background: 'linear-gradient(90deg, #94A3B8 0%, #E2E8F0 100%)',
                    }}
                  />
                </div>
                <p className="text-xs text-white/85 leading-relaxed">
                  {fogPreset.visibilityNote}
                </p>
              </div>
            </section>

            {/* Humidity & Dew Point Tile */}
            <section
              aria-label="Humidity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Humidity</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {fogPreset.humidityPct}%
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">
                  {fogPreset.dewPointOffsetF === 0 ? 'Saturated air' : 'Damp coastal mist'}
                </p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4 tabular-nums">
                The dew point is {fogTemps.dewPointF}° right now. High moisture keeps fog suspended near the ground.
              </p>
            </section>

            {/* Calm Wind Compass Tile */}
            <section
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{fogPreset.windSpeedMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{fogPreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{fogPreset.windBearingDeg}° SSW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={fogPreset.windBearingDeg} speedMph={fogPreset.windSpeedMph} />
              </div>
            </section>

            {/* Feels Like & Barometric Pressure Tile */}
            <section
              aria-label="Feels Like and Pressure"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Feels Like</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {fogTemps.feelsLikeF}°
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5 tabular-nums">
                  Pressure {fogPreset.pressureInHg.toFixed(2)} inHg
                </p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                Calm high pressure traps cool, damp mist close to the surface.
              </p>
            </section>
          </div>
        ) : isHaze ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Air Quality (AQI & PM2.5) Tile */}
            <section
              aria-label="Air Quality"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Air Quality</span>
                </div>
                <div
                  className="text-3xl font-light text-white tabular-nums tracking-tight"
                  data-testid="haze-aqi-readout"
                >
                  {hazePreset.aqi}
                </div>
                <p className="text-sm font-medium text-white/95 mt-0.5">{hazePreset.aqiLabel}</p>
              </div>

              <div className="mt-3">
                <div
                  className="relative h-1.5 rounded-full mb-3"
                  style={{
                    background:
                      'linear-gradient(90deg, #4ADE80 0%, #FACC15 28%, #FB923C 56%, #EF4444 80%, #A855F7 100%)',
                  }}
                >
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-black/35 transition-[left] duration-500"
                    style={{ left: `${Math.min(96, Math.max(4, (hazePreset.aqi / 220) * 100))}%` }}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-white/80 tabular-nums">
                  Primary pollutant PM2.5 · {hazePreset.pm25UgM3} µg/m³
                </p>
              </div>
            </section>

            {/* Visibility Tile */}
            <section
              aria-label="Visibility"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {hazePreset.visibilityMiles.toFixed(1)} mi
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">{hazePreset.conditionLabel}</p>
              </div>

              <div className="mt-3">
                <div className="relative h-1.5 rounded-full bg-white/15 mb-3 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${hazePreset.visibilityBarPct}%`,
                      background: 'linear-gradient(90deg, #F59E0B 0%, #FDE68A 100%)',
                    }}
                  />
                </div>
                <p className="text-xs text-white/85 leading-relaxed">
                  {hazePreset.visibilityNote}
                </p>
              </div>
            </section>

            {/* Filtered UV Index Tile */}
            <section
              aria-label="UV Index"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>UV Index</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {hazeTemps.uvIndex}
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">
                  {hazeTemps.uvIndex === 0 ? 'Low' : hazeTemps.uvIndex >= 6 ? 'High' : 'Moderate'}
                </p>
              </div>

              <div className="mt-3">
                <div
                  className="relative h-1.5 rounded-full mb-3"
                  style={{
                    background: 'linear-gradient(90deg, #4ADE80 0%, #FACC15 35%, #FB923C 62%, #F43F5E 82%, #C084FC 100%)',
                  }}
                >
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-black/30 transition-[left] duration-500"
                    style={{ left: `${Math.min(96, Math.max(4, (hazeTemps.uvIndex / 11) * 100))}%` }}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-white/85 leading-relaxed">
                  {hazeTemps.uvIndex === 0
                    ? 'Low UV levels overnight.'
                    : 'Dry golden haze softens direct glare while UV remains active.'}
                </p>
              </div>
            </section>

            {/* Dry Basin Humidity & Wind Tile */}
            <section
              aria-label="Humidity and Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Humidity</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {hazePreset.humidityPct}%
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5 tabular-nums">
                  Feels like {hazeTemps.feelsLikeF}° · Dew pt {hazeTemps.dewPointF}°
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-white/80 pt-3 border-t border-white/12 tabular-nums mt-3">
                <span>Wind {hazePreset.windSpeedMph} mph WSW</span>
                <span>Gusts {hazePreset.windGustMph} mph</span>
              </div>
            </section>
          </div>
        ) : isSmoky ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Air Quality (Wildfire Smoke AQI & PM2.5) Tile */}
            <section
              aria-label="Air Quality"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Air Quality</span>
                </div>
                <div
                  className="text-3xl font-light text-white tabular-nums tracking-tight"
                  data-testid="smoky-aqi-readout"
                >
                  {smokyPreset.aqi}
                </div>
                <p className="text-sm font-medium text-white/95 mt-0.5">{smokyPreset.aqiLabel}</p>
              </div>

              <div className="mt-3">
                <div
                  className="relative h-1.5 rounded-full mb-3"
                  style={{
                    background:
                      'linear-gradient(90deg, #4ADE80 0%, #FACC15 22%, #FB923C 45%, #EF4444 68%, #A855F7 92%)',
                  }}
                >
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-black/40 transition-[left] duration-500"
                    style={{ left: `${Math.min(96, Math.max(4, (smokyPreset.aqi / 300) * 100))}%` }}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-white/80 tabular-nums">
                  Wildfire smoke PM2.5 · {smokyPreset.pm25UgM3} µg/m³
                </p>
              </div>
            </section>

            {/* Visibility Tile */}
            <section
              aria-label="Visibility"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {smokyPreset.visibilityMiles.toFixed(1)} mi
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">{smokyPreset.conditionLabel}</p>
              </div>

              <div className="mt-3">
                <div className="relative h-1.5 rounded-full bg-white/15 mb-3 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${smokyPreset.visibilityBarPct}%`,
                      background: 'linear-gradient(90deg, #EA580C 0%, #FDBA74 100%)',
                    }}
                  />
                </div>
                <p className="text-xs text-white/85 leading-relaxed">
                  {smokyPreset.visibilityNote}
                </p>
              </div>
            </section>

            {/* Smoke Drift Wind Compass Tile */}
            <section
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{smokyPreset.windSpeedMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{smokyPreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{smokyPreset.windBearingDeg}° E</span>
                  </div>
                </div>

                <WindCompass bearingDeg={smokyPreset.windBearingDeg} speedMph={smokyPreset.windSpeedMph} />
              </div>
            </section>

            {/* Dry Smoky Humidity & Dew Point Tile */}
            <section
              aria-label="Humidity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Humidity</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {smokyPreset.humidityPct}%
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">Dry easterly flow</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4 tabular-nums">
                The dew point is {smokyTemps.dewPointF}° right now. Dry air keeps regional smoke suspended aloft.
              </p>
            </section>
          </div>
        ) : isBreezy ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Breezy Wind Compass Tile */}
            <section
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span
                      className="font-medium text-white tabular-nums whitespace-nowrap"
                      data-testid="breezy-wind-readout"
                    >
                      {breezyPreset.windSpeedMph} mph
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{breezyPreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{breezyPreset.windBearingDeg}° NW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={breezyPreset.windBearingDeg} speedMph={breezyPreset.windSpeedMph} />
              </div>
            </section>

            {/* Beaufort Scale & Gust Profile Tile */}
            <section
              aria-label="Wind Gusts"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Peak Gusts</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {breezyPreset.windGustMph} mph
                </div>
                <p className="text-sm font-medium text-white/95 mt-0.5">{breezyPreset.beaufortLabel}</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                Crisp lakefront breezes funnel briskly between open parks and streets.
              </p>
            </section>

            {/* Feels Like / Wind Chill Tile */}
            <section
              aria-label="Feels Like"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Feels Like</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {breezyTemps.feelsLikeF}°
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">Cooler in the breeze</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                Steady airflow makes the sunlit air feel several degrees crisper.
              </p>
            </section>

            {/* Visibility & Humidity Tile */}
            <section
              aria-label="Visibility and Humidity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {breezyPreset.visibilityMiles} mi
                </div>
                <p className="text-xs text-white/85 mt-1 leading-relaxed">
                  Clean, freshly mixed lake air keeps skyline views crystal clear.
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-white/80 pt-3 border-t border-white/12 tabular-nums mt-3">
                <span>Humidity {breezyPreset.humidityPct}%</span>
                <span>Fresh airflow</span>
              </div>
            </section>
          </div>
        ) : isWindy ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Windy Gale Compass Tile */}
            <section
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span
                      className="font-medium text-white tabular-nums whitespace-nowrap"
                      data-testid="windy-wind-readout"
                    >
                      {windyPreset.windSpeedMph} mph
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{windyPreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{windyPreset.windBearingDeg}° NNW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={windyPreset.windBearingDeg} speedMph={windyPreset.windSpeedMph} />
              </div>
            </section>

            {/* Peak Gusts & Beaufort Gale Scale Tile */}
            <section
              aria-label="Peak Gusts"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Peak Gusts</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {windyPreset.windGustMph} mph
                </div>
                <p className="text-sm font-medium text-white/95 mt-0.5">{windyPreset.beaufortLabel}</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                Fierce strait gales accelerate through hill corridors and exposed waterfronts.
              </p>
            </section>

            {/* Falling Barometric Pressure Tile */}
            <section
              aria-label="Pressure"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pressure</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {windyPreset.pressureInHg.toFixed(2)}
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">inHg · Falling rapidly</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                A steep coastal pressure gradient is driving sustained gale-force winds.
              </p>
            </section>

            {/* Feels Like / Wind Chill Tile */}
            <section
              aria-label="Feels Like"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Feels Like</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {windyTemps.feelsLikeF}°
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">Sharp wind chill</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                Sustained gusts strip warmth rapidly, making exposed air feel significantly colder.
              </p>
            </section>
          </div>
        ) : isDrizzle ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Drizzle Precipitation Tile */}
            <section
              data-rain-collider="true"
              aria-label="Precipitation"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Precipitation</span>
                </div>
                <div
                  className="text-3xl font-light text-white tabular-nums tracking-tight"
                  data-testid="drizzle-precip-readout"
                >
                  {drizzlePreset.precipInPerHr.toFixed(2)}&Prime;
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">in last hour</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4 tabular-nums">
                {drizzlePreset.precip24hIn.toFixed(1)}&Prime; of light misty accumulation expected over the next 24 hours.
              </p>
            </section>

            {/* Drizzle Humidity & Dew Point Tile */}
            <section
              data-rain-collider="true"
              aria-label="Humidity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Humidity</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {drizzlePreset.humidityPct}%
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">Damp coastal mist</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4 tabular-nums">
                The dew point is {drizzleTemps.dewPointF}° right now. Feels like {drizzleTemps.feelsLikeF}° in the fine mist.
              </p>
            </section>

            {/* Gentle Wind Compass Tile */}
            <section
              data-rain-collider="true"
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{drizzlePreset.windSpeedMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{drizzlePreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{drizzlePreset.windBearingDeg}° WSW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={drizzlePreset.windBearingDeg} speedMph={drizzlePreset.windSpeedMph} />
              </div>
            </section>

            {/* Drizzle Visibility Tile */}
            <section
              data-rain-collider="true"
              aria-label="Visibility"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {drizzlePreset.visibilityMiles.toFixed(1)} mi
                </div>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                {drizzlePreset.visibilityNote}
              </p>
            </section>
          </div>
        ) : isHeavyRain ? (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Heavy Rain Precipitation Tile */}
            <section
              data-rain-collider="true"
              aria-label="Precipitation"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Precipitation</span>
                </div>
                <div
                  className="text-3xl font-light text-white tabular-nums tracking-tight"
                  data-testid="heavy-rain-precip-readout"
                >
                  {heavyRainPreset.precipInPerHr.toFixed(2)}&Prime;
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5">in last hour</p>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4 tabular-nums">
                {heavyRainPreset.precip24hIn.toFixed(1)}&Prime; total rainfall expected over the next 24 hours.
              </p>
            </section>

            {/* Heavy Rain Wind Compass Tile */}
            <section
              data-rain-collider="true"
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Wind</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{heavyRainPreset.windSpeedMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/12 pb-1.5">
                    <span className="text-white/70">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{heavyRainPreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/70">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{heavyRainPreset.windBearingDeg}° SSW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={heavyRainPreset.windBearingDeg} speedMph={heavyRainPreset.windSpeedMph} />
              </div>
            </section>

            {/* Heavy Rain Visibility Tile */}
            <section
              data-rain-collider="true"
              aria-label="Visibility"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Visibility</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {heavyRainPreset.visibilityMiles.toFixed(1)} mi
                </div>
              </div>
              <p className="text-xs text-white/85 leading-relaxed mt-4">
                {heavyRainPreset.visibilityNote}
              </p>
            </section>

            {/* Heavy Rain Humidity & Pressure Tile */}
            <section
              data-rain-collider="true"
              aria-label="Humidity and Pressure"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/70 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Humidity</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {heavyRainPreset.humidityPct}%
                </div>
                <p className="text-sm font-medium text-white/90 mt-0.5 tabular-nums">
                  Feels like {heavyRainTemps.feelsLikeF}° · Dew pt {heavyRainTemps.dewPointF}°
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-white/80 pt-3 border-t border-white/12 tabular-nums mt-3">
                <span>Pressure</span>
                <span className="font-medium text-white/95">{heavyRainPreset.pressureInHg.toFixed(2)} inHg · Falling</span>
              </div>
            </section>
          </div>
        ) : (
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Precipitation Tile */}
            <section
              data-rain-collider="true"
              aria-label="Precipitation"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/60 mb-2">
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Precipitation</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {stormPreset.rainRateInPerHr.toFixed(2)}&Prime;
                </div>
                <p className="text-sm font-medium text-white/85 mt-0.5">in last hour</p>
              </div>
              <p className="text-xs text-white/75 leading-relaxed mt-4">
                {stormPreset.rain24hExpectedIn.toFixed(1)}&Prime; expected over the next 24 hours as the front passes.
              </p>
            </section>

            {/* Wind Tile with Live Directional Compass */}
            <section
              data-rain-collider="true"
              aria-label="Wind"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/60 mb-2">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wind</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-2 text-xs sm:text-[13px] min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-1.5">
                    <span className="text-white/60">Wind</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{stormPreset.windSpeedMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-1.5">
                    <span className="text-white/60">Gusts</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{stormPreset.windGustMph} mph</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-white/60">Direction</span>
                    <span className="font-medium text-white tabular-nums whitespace-nowrap">{stormPreset.windBearingDeg}° SW</span>
                  </div>
                </div>

                <WindCompass bearingDeg={stormPreset.windBearingDeg} speedMph={stormPreset.windSpeedMph} />
              </div>
            </section>

            {/* Lightning Activity & Barometric Pressure Tile */}
            <section
              data-rain-collider="true"
              aria-label="Lightning Activity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/60 mb-2">
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Storm Cell</span>
                </div>
                <div
                  className="text-3xl font-light text-white tabular-nums tracking-tight"
                  data-testid="strike-count-readout"
                >
                  {lastStrike ? `${lastStrike.distanceMiles} mi ${lastStrike.bearing}` : '2.4 mi SW'}
                </div>
                <p className="text-sm font-medium text-white/85 mt-0.5 tabular-nums">
                  {strikeCount === 0
                    ? 'Active cell approaching'
                    : `${strikeCount} ${strikeCount === 1 ? 'discharge' : 'discharges'} observed`}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-white/70 pt-3 border-t border-white/10 tabular-nums mt-4">
                <span>Pressure</span>
                <span className="font-medium text-white/90">{stormPreset.pressureInHg.toFixed(2)} inHg · Falling</span>
              </div>
            </section>

            {/* Feels Like & Humidity Tile */}
            <section
              data-rain-collider="true"
              aria-label="Feels Like and Humidity"
              className="ios-weather-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[188px]"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-white/60 mb-2">
                  <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Feels Like</span>
                </div>
                <div className="text-3xl font-light text-white tabular-nums tracking-tight">
                  {stormPreset.feelsLikeF}°
                </div>
                <p className="text-sm font-medium text-white/85 mt-0.5 tabular-nums">
                  Humidity {stormPreset.humidityPct}%
                </p>
              </div>
              <p className="text-xs text-white/75 leading-relaxed mt-4 tabular-nums">
                Wind and heavy rain make it feel cooler. The dew point is {stormPreset.feelsLikeF - 1}° right now.
              </p>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

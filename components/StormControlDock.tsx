'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudRain,
  CloudSun,
  Eye,
  EyeOff,
  Flame,
  Pause,
  Play,
  Snowflake,
  Sparkles,
  Sun,
  SunDim,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import type { StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import type { WeatherMode } from '@/lib/clearEngine';
import {
  getExtendedCondition,
  getRegisteredExtendedConditions,
  isExtendedWeatherMode,
} from '@/lib/extendedWeatherEngine';
import { WeatherIcon, WeatherIconKind } from './WeatherIcons';

interface StormControlDockProps {
  weatherMode: WeatherMode;
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  isCyclingSky: boolean;
  uiVisible: boolean;
  soundEnabled: boolean;
  onWeatherModeChange: (value: WeatherMode) => void;
  onTimeOfDayChange: (value: TimeOfDay) => void;
  onIntensityChange: (value: StormIntensity) => void;
  onToggleCycleSky: () => void;
  onTriggerEffect: () => void;
  onToggleSound: () => void;
  onToggleUi: () => void;
}

interface WeatherOptionMeta {
  id: WeatherMode;
  label: string;
  city: string;
  icon: WeatherIconKind;
}

const BASE_WEATHER_OPTIONS: WeatherOptionMeta[] = [
  { id: 'clear', label: 'Clear', city: 'Cupertino', icon: 'sun' },
  { id: 'cloudy', label: 'Cloudy', city: 'San Francisco', icon: 'cloudy' },
  { id: 'fog', label: 'Foggy', city: 'London', icon: 'fog' },
  { id: 'haze', label: 'Haze', city: 'Los Angeles', icon: 'haze' },
  { id: 'smoky', label: 'Smoky', city: 'Portland', icon: 'smoky' },
  { id: 'breezy', label: 'Breezy', city: 'Chicago', icon: 'breezy' },
  { id: 'windy', label: 'Windy', city: 'Wellington', icon: 'windy' },
  { id: 'drizzle', label: 'Drizzle', city: 'Dublin', icon: 'drizzle' },
  { id: 'heavy-rain', label: 'Heavy Rain', city: 'Vancouver', icon: 'heavy-rain' },
  { id: 'thunderstorm', label: 'Thunderstorm', city: 'Seattle', icon: 'thunderstorm' },
  { id: 'dust', label: 'Blowing Dust', city: 'Phoenix', icon: 'blowing-dust' },
];

const WEATHER_OPTIONS: WeatherOptionMeta[] = [
  ...BASE_WEATHER_OPTIONS,
  ...getRegisteredExtendedConditions().map((c) => ({
    id: c.id,
    label: c.label,
    city: c.city,
    icon: c.icon,
  })),
];

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'day', label: 'Day' },
  { id: 'dusk', label: 'Dusk' },
  { id: 'night', label: 'Night' },
];

const INTENSITY_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'severe', label: 'Severe' },
];

const CLOUDY_COVERAGE_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Partly' },
  { id: 'moderate', label: 'Mostly' },
  { id: 'severe', label: 'Overcast' },
];

const FOG_DENSITY_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Mist' },
  { id: 'moderate', label: 'Fog' },
  { id: 'severe', label: 'Dense' },
];

const HAZE_DENSITY_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'moderate', label: 'Haze' },
  { id: 'severe', label: 'Thick' },
];

const SMOKY_DENSITY_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'moderate', label: 'Smoky' },
  { id: 'severe', label: 'Heavy' },
];

const BREEZY_LEVEL_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'moderate', label: 'Breezy' },
  { id: 'severe', label: 'Brisk' },
];

const WINDY_LEVEL_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Windy' },
  { id: 'moderate', label: 'High' },
  { id: 'severe', label: 'Gale' },
];

const DRIZZLE_LEVEL_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'moderate', label: 'Drizzle' },
  { id: 'severe', label: 'Steady' },
];

const HEAVY_RAIN_LEVEL_OPTIONS: Array<{ id: StormIntensity; label: string }> = [
  { id: 'light', label: 'Steady' },
  { id: 'moderate', label: 'Heavy' },
  { id: 'severe', label: 'Downpour' },
];

export function StormControlDock({
  weatherMode,
  timeOfDay,
  intensity,
  isCyclingSky,
  uiVisible,
  soundEnabled,
  onWeatherModeChange,
  onTimeOfDayChange,
  onIntensityChange,
  onToggleCycleSky,
  onTriggerEffect,
  onToggleSound,
  onToggleUi,
}: StormControlDockProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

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

  const activeIdx = Math.max(
    0,
    WEATHER_OPTIONS.findIndex((o) => o.id === weatherMode)
  );
  const activeOption = WEATHER_OPTIONS[activeIdx];

  const handleStepWeather = (delta: number) => {
    const nextIdx = (activeIdx + delta + WEATHER_OPTIONS.length) % WEATHER_OPTIONS.length;
    onWeatherModeChange(WEATHER_OPTIONS[nextIdx].id);
  };

  const effectLabel = extSpec
    ? extSpec.effectLabel
    : isClear
      ? timeOfDay === 'night'
        ? 'Shooting Star'
        : 'Sun Flare'
      : isDust
        ? 'Trigger Gust'
        : isCloudy
          ? 'Cloud Break'
          : isFog
            ? 'Roll Fog Bank'
            : isHaze
              ? 'Haze Pulse'
              : isSmoky
                ? 'Smoke Plume'
                : isBreezy
                  ? 'Fresh Gust'
                  : isWindy
                    ? 'Gale Burst'
                    : isDrizzle
                      ? 'Mist Shower'
                      : isHeavyRain
                        ? 'Rain Squall'
                        : 'Trigger Strike';

  const pureEffectLabel = extSpec
    ? extSpec.pureEffectLabel
    : isClear
      ? effectLabel
      : isDust
        ? 'Gust'
        : isCloudy
          ? 'Cloud Break'
          : isFog
            ? 'Fog Bank'
            : isHaze
              ? 'Haze Pulse'
              : isSmoky
                ? 'Smoke Plume'
                : isBreezy
                  ? 'Fresh Gust'
                  : isWindy
                    ? 'Gale Burst'
                    : isDrizzle
                      ? 'Mist Shower'
                      : isHeavyRain
                        ? 'Rain Squall'
                        : 'Strike';

  const intensityOptions = extSpec
    ? [
        { id: 'light' as StormIntensity, label: extSpec.levelLabels[0] },
        { id: 'moderate' as StormIntensity, label: extSpec.levelLabels[1] },
        { id: 'severe' as StormIntensity, label: extSpec.levelLabels[2] },
      ]
    : isCloudy
      ? CLOUDY_COVERAGE_OPTIONS
      : isFog
        ? FOG_DENSITY_OPTIONS
        : isHaze
          ? HAZE_DENSITY_OPTIONS
          : isSmoky
            ? SMOKY_DENSITY_OPTIONS
            : isBreezy
              ? BREEZY_LEVEL_OPTIONS
              : isWindy
                ? WINDY_LEVEL_OPTIONS
                : isDrizzle
                  ? DRIZZLE_LEVEL_OPTIONS
                  : isHeavyRain
                    ? HEAVY_RAIN_LEVEL_OPTIONS
                    : INTENSITY_OPTIONS;

  const intensityAriaLabel = extSpec
    ? extSpec.intensityAriaLabel
    : isCloudy
      ? 'Cloud coverage'
      : isFog
        ? 'Fog density'
        : isHaze
          ? 'Haze density'
          : isSmoky
            ? 'Smoke density'
            : isBreezy
              ? 'Breeze strength'
              : isWindy
                ? 'Wind speed level'
                : isDrizzle
                  ? 'Drizzle intensity'
                  : isHeavyRain
                    ? 'Rainfall intensity'
                    : isDust
                      ? 'Dust intensity'
                      : 'Storm intensity';

  const renderEffectIcon = () => {
    if (extSpec) {
      if (extSpec.effectIcon === 'zap') return <Zap className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />;
      if (extSpec.effectIcon === 'rain') return <CloudRain className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />;
      if (extSpec.effectIcon === 'sun') return <Sun className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />;
      if (extSpec.effectIcon === 'snowflake') return <Snowflake className="w-3.5 h-3.5 text-sky-100" aria-hidden="true" />;
      if (extSpec.effectIcon === 'hail') return <CloudHail className="w-3.5 h-3.5 text-sky-100" aria-hidden="true" />;
      return <Wind className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />;
    }
    if (isClear) {
      return timeOfDay === 'night' ? (
        <Sparkles className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />
      ) : (
        <Sun className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
      );
    }
    if (isDust) return <Wind className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />;
    if (isCloudy) return <CloudSun className="w-3.5 h-3.5 text-slate-100" aria-hidden="true" />;
    if (isFog) return <CloudFog className="w-3.5 h-3.5 text-slate-100" aria-hidden="true" />;
    if (isHaze) return <SunDim className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />;
    if (isSmoky) return <Flame className="w-3.5 h-3.5 text-orange-300" aria-hidden="true" />;
    if (isBreezy) return <Wind className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />;
    if (isWindy) return <Wind className="w-3.5 h-3.5 text-slate-100" aria-hidden="true" />;
    if (isDrizzle) return <CloudDrizzle className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />;
    if (isHeavyRain) return <CloudRain className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />;
    return <Zap className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />;
  };

  const effectButtonStyle = extSpec
    ? extSpec.effectButtonClass
    : isDust
      ? 'bg-amber-400/25 hover:bg-amber-400/35 border border-amber-200/35'
      : isHaze
        ? 'bg-amber-300/22 hover:bg-amber-300/32 border border-amber-200/35'
        : isSmoky
          ? 'bg-orange-500/25 hover:bg-orange-500/35 border border-orange-300/35'
          : isCloudy || isWindy
            ? 'bg-white/18 hover:bg-white/28 border border-white/28'
            : isFog
              ? 'bg-slate-200/20 hover:bg-slate-200/30 border border-white/28'
              : 'bg-sky-400/25 hover:bg-sky-400/35 border border-sky-200/30';

  if (!uiVisible) {
    return (
      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        {isClear && (
          <button
            type="button"
            aria-pressed={isCyclingSky}
            onClick={onToggleCycleSky}
            className="ios-control-dock min-h-[44px] px-4 rounded-full text-xs font-medium text-white/95 hover:bg-white/15 active:scale-[0.98] transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            {isCyclingSky ? (
              <Pause className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
            )}
            <span>{isCyclingSky ? 'Pause Cycle' : 'Cycle Sky'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onTriggerEffect}
          className="ios-control-dock min-h-[44px] px-4 rounded-full text-xs font-medium text-white/95 hover:text-white hover:bg-white/15 active:scale-[0.98] transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
        >
          {renderEffectIcon()}
          <span>{pureEffectLabel}</span>
        </button>
        <button
          type="button"
          onClick={onToggleUi}
          className="ios-control-dock min-h-[44px] px-4 rounded-full text-xs font-medium text-white hover:bg-white/15 active:scale-[0.98] transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Show UI</span>
        </button>
      </div>
    );
  }

  return (
    <nav
      ref={pickerRef}
      aria-label="Weather Scene Controls"
      className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-20px)] sm:w-auto max-w-[96vw]"
    >
      {/* iOS Frosted-Glass Weather Conditions Popover */}
      {menuOpen && (
        <div
          role="dialog"
          aria-label="Choose Weather Condition"
          className="ios-weather-popover rounded-2xl p-2.5 mb-2 w-full sm:w-[540px] mx-auto shadow-2xl"
        >
          <div className="flex items-center justify-between px-1.5 pb-2 mb-2 border-b border-white/12">
            <span className="text-[11px] font-medium tracking-[0.06em] text-white/75">
              Weather Conditions ({WEATHER_OPTIONS.length})
            </span>
            <span className="text-[11px] text-white/55">Scroll to browse</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[56vh] overflow-y-auto pr-0.5">
            {WEATHER_OPTIONS.map((opt) => {
              const active = weatherMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onWeatherModeChange(opt.id);
                    setMenuOpen(false);
                  }}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300 ${
                    active
                      ? 'bg-white/24 text-white ring-1 ring-white/30'
                      : 'bg-black/20 text-white/85 hover:bg-white/14 hover:text-white'
                  }`}
                >
                  <WeatherIcon kind={opt.icon} className="w-5 h-5 shrink-0" />
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-medium truncate">{opt.label}</div>
                    <div className="text-[10px] text-white/60 truncate">{opt.city}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="ios-control-dock rounded-2xl px-2 py-1.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar sm:overflow-visible">
          {/* Compact iOS Weather Selector + Step Arrows */}
          <div className="flex items-center bg-black/25 rounded-xl p-0.5 shrink-0">
            <button
              type="button"
              aria-label="Previous weather condition"
              onClick={() => handleStepWeather(-1)}
              className="min-h-[32px] sm:min-h-[34px] w-7 rounded-[9px] text-white/75 hover:text-white hover:bg-white/14 transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              aria-label={`Weather condition: ${activeOption.label}`}
              onClick={() => setMenuOpen((o) => !o)}
              className="min-h-[32px] sm:min-h-[34px] px-2.5 rounded-[9px] bg-white/22 hover:bg-white/28 text-white text-[11px] sm:text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300"
            >
              <WeatherIcon kind={activeOption.icon} className="w-4 h-4 shrink-0" />
              <span>{activeOption.label}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-white/75 transition-transform duration-200 ${
                  menuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              aria-label="Next weather condition"
              onClick={() => handleStepWeather(1)}
              className="min-h-[32px] sm:min-h-[34px] w-7 rounded-[9px] text-white/75 hover:text-white hover:bg-white/14 transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="w-px h-5 bg-white/15 shrink-0 hidden sm:block" aria-hidden="true" />

          {/* Time of Day Segmented Control */}
          <div
            role="group"
            aria-label="Time of day"
            className="flex items-center bg-black/25 rounded-xl p-0.5 shrink-0"
          >
            {TIME_OPTIONS.map((opt) => {
              const active = timeOfDay === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onTimeOfDayChange(opt.id)}
                  className={`min-h-[32px] sm:min-h-[34px] px-2.5 sm:px-3 rounded-[9px] text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300 ${
                    active
                      ? 'bg-white/24 text-white shadow-xs'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="w-px h-5 bg-white/15 shrink-0 hidden sm:block" aria-hidden="true" />

          {/* Contextual Intensity / Density Segmented Control */}
          {!isClear && (
            <>
              <div
                role="group"
                aria-label={intensityAriaLabel}
                className="flex items-center bg-black/25 rounded-xl p-0.5 shrink-0"
              >
                {intensityOptions.map((opt) => {
                  const active = intensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onIntensityChange(opt.id)}
                      className={`min-h-[32px] sm:min-h-[34px] px-2 sm:px-2.5 rounded-[9px] text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300 ${
                        active
                          ? 'bg-white/24 text-white shadow-xs'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <div className="w-px h-5 bg-white/15 shrink-0 hidden sm:block" aria-hidden="true" />
            </>
          )}
        </div>

        {/* Direct Scene Actions */}
        <div className="flex items-center justify-between sm:justify-start gap-1.5 w-full sm:w-auto shrink-0">
          {isClear && (
            <button
              type="button"
              aria-pressed={isCyclingSky}
              onClick={onToggleCycleSky}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300 ${
                isCyclingSky
                  ? 'bg-amber-300/28 text-white border border-amber-200/40'
                  : 'bg-white/14 hover:bg-white/22 text-white border border-white/18'
              }`}
            >
              {isCyclingSky ? (
                <Pause className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
              )}
              <span>{isCyclingSky ? 'Pause Cycle' : 'Cycle Sky'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTriggerEffect}
            className={`flex-1 sm:flex-none min-h-[34px] px-3 rounded-xl text-xs font-medium text-white active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300 ${effectButtonStyle}`}
          >
            {renderEffectIcon()}
            <span>{effectLabel}</span>
          </button>

          <button
            type="button"
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute ambient audio' : 'Enable ambient audio'}
            onClick={onToggleSound}
            className={`min-h-[34px] min-w-[36px] px-2.5 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300 ${
              soundEnabled
                ? 'bg-white/22 text-white'
                : 'text-white/80 hover:text-white hover:bg-white/12'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">{soundEnabled ? 'Sound On' : 'Sound'}</span>
          </button>

          <button
            type="button"
            aria-label="Hide weather UI to view pure background"
            onClick={onToggleUi}
            className="min-h-[34px] min-w-[36px] px-2.5 rounded-xl text-xs font-medium text-white/85 hover:text-white hover:bg-white/12 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300"
          >
            <EyeOff className="w-4 h-4" aria-hidden="true" />
            <span className="hidden lg:inline">Hide UI</span>
          </button>
        </div>
      </div>
    </nav>
  );
}

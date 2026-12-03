'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  WeatherMode,
  solarHourToTimeOfDay,
  timeOfDayToSolarHour,
} from '@/lib/clearEngine';
import { ThunderAudioEngine } from '@/lib/thunderAudio';
import { ThunderstormCanvas, StrikeInfo } from '@/components/ThunderstormCanvas';
import { ClearSkyCanvas } from '@/components/ClearSkyCanvas';
import { BlowingDustCanvas } from '@/components/BlowingDustCanvas';
import { CloudySkyCanvas } from '@/components/CloudySkyCanvas';
import { FogCanvas } from '@/components/FogCanvas';
import { HazeCanvas } from '@/components/HazeCanvas';
import { SmokyCanvas } from '@/components/SmokyCanvas';
import { BreezyCanvas } from '@/components/BreezyCanvas';
import { WindyCanvas } from '@/components/WindyCanvas';
import { DrizzleCanvas } from '@/components/DrizzleCanvas';
import { HeavyRainCanvas } from '@/components/HeavyRainCanvas';
import { ExtendedWeatherCanvas } from '@/components/ExtendedWeatherCanvas';
import { getExtendedCondition, isExtendedWeatherMode } from '@/lib/extendedWeatherEngine';
import { WeatherCards } from '@/components/WeatherCards';
import { StormControlDock } from '@/components/StormControlDock';

export default function WeatherShowcasePage() {
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('isolated-thunderstorm');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [solarHour, setSolarHour] = useState<number>(() => timeOfDayToSolarHour('day'));
  const [isCyclingSky, setIsCyclingSky] = useState<boolean>(false);
  const [intensity, setIntensity] = useState<StormIntensity>('moderate');
  const [uiVisible, setUiVisible] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [manualEffectTrigger, setManualEffectTrigger] = useState<number>(0);
  const [strikeCount, setStrikeCount] = useState<number>(0);
  const [lastStrike, setLastStrike] = useState<StrikeInfo | null>(null);
  const [hasHardwareGpu, setHasHardwareGpu] = useState<boolean>(false);

  const audioRef = useRef<ThunderAudioEngine | null>(null);

  useEffect(() => {
    const engine = new ThunderAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setWeatherMode(weatherMode);
  }, [weatherMode]);

  useEffect(() => {
    audioRef.current?.setIntensity(intensity);
  }, [intensity]);

  // Smooth continuous 24-hour sunlight cycle when user enables "Cycle Sky" in Clear mode
  useEffect(() => {
    if (!isCyclingSky || weatherMode !== 'clear') return;

    let last = performance.now();
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const dtSec = Math.min(0.25, Math.max(0.01, (now - last) / 1000));
      last = now;
      // Full 24h cycle in ~24 seconds (1 simulated hour per second)
      setSolarHour((prev) => {
        const next = (prev + dtSec * 1.15) % 24;
        const derivedTod = solarHourToTimeOfDay(next);
        setTimeOfDay((cur) => (cur === derivedTod ? cur : derivedTod));
        return next;
      });
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [isCyclingSky, weatherMode]);

  const handleWeatherModeChange = useCallback((nextMode: WeatherMode) => {
    setWeatherMode(nextMode);
    if (nextMode !== 'clear') {
      setIsCyclingSky(false);
    }
  }, []);

  const handleTimeOfDayChange = useCallback((nextTod: TimeOfDay) => {
    setIsCyclingSky(false);
    setTimeOfDay(nextTod);
    setSolarHour(timeOfDayToSolarHour(nextTod));
  }, []);

  const handleToggleCycleSky = useCallback(() => {
    setIsCyclingSky((prev) => !prev);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      audioRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const handleStrike = useCallback((info: StrikeInfo) => {
    setStrikeCount((c) => c + 1);
    setLastStrike(info);
    audioRef.current?.playThunderRumble(info.hasBolt ? 1.0 : 0.65);
  }, []);

  const handleTriggerEffect = useCallback(() => {
    setManualEffectTrigger((n) => n + 1);
    if (weatherMode === 'dust') {
      audioRef.current?.playWindGust();
    } else if (weatherMode === 'cloudy') {
      audioRef.current?.playCloudBreakBreeze();
    } else if (weatherMode === 'fog') {
      audioRef.current?.playFogRoll();
    } else if (weatherMode === 'haze') {
      audioRef.current?.playHazePulse();
    } else if (weatherMode === 'smoky') {
      audioRef.current?.playSmokePlume();
    } else if (weatherMode === 'breezy') {
      audioRef.current?.playBreezeGust();
    } else if (weatherMode === 'windy') {
      audioRef.current?.playGaleBurst();
    } else if (weatherMode === 'drizzle') {
      audioRef.current?.playDrizzleShower();
    } else if (weatherMode === 'heavy-rain') {
      audioRef.current?.playRainSquall();
    } else if (isExtendedWeatherMode(weatherMode)) {
      audioRef.current?.playExtendedBurst();
    }
  }, [weatherMode]);

  const handleToggleUi = useCallback(() => {
    setUiVisible((v) => !v);
  }, []);

  const extPalette = isExtendedWeatherMode(weatherMode)
    ? getExtendedCondition(weatherMode).palettes[timeOfDay]
    : null;
  const extThemeVars = extPalette
    ? ({
        '--ext-card-bg': extPalette.cardBg,
        '--ext-card-bg-gpu': extPalette.cardBgGpu,
        '--ext-card-border': extPalette.cardBorder,
        '--ext-dock-bg': extPalette.dockBg,
        '--ext-dock-bg-gpu': extPalette.dockBgGpu,
      } as React.CSSProperties)
    : undefined;

  return (
    <div
      data-gpu={hasHardwareGpu ? 'true' : 'false'}
      data-weather={weatherMode}
      data-extended={extPalette ? 'true' : 'false'}
      data-time-of-day={timeOfDay}
      data-intensity={intensity}
      data-ui-visible={uiVisible ? 'true' : 'false'}
      data-cycling={isCyclingSky ? 'true' : 'false'}
      data-strike-count={strikeCount}
      style={extThemeVars}
      className="relative min-h-screen w-full overflow-x-hidden"
    >
      {isExtendedWeatherMode(weatherMode) ? (
        <ExtendedWeatherCanvas
          mode={weatherMode}
          timeOfDay={timeOfDay}
          intensity={intensity}
          uiVisible={uiVisible}
          manualTrigger={manualEffectTrigger}
          onLightningStrike={handleStrike}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'clear' ? (
        <ClearSkyCanvas
          solarHour={solarHour}
          manualEffectTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'cloudy' ? (
        <CloudySkyCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          manualBreakTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'fog' ? (
        <FogCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          manualRollTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'haze' ? (
        <HazeCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          manualPulseTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'smoky' ? (
        <SmokyCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          manualPlumeTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'breezy' ? (
        <BreezyCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          manualGustTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'windy' ? (
        <WindyCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          manualBurstTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'drizzle' ? (
        <DrizzleCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          uiVisible={uiVisible}
          manualShowerTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'heavy-rain' ? (
        <HeavyRainCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          uiVisible={uiVisible}
          manualSquallTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : weatherMode === 'dust' ? (
        <BlowingDustCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          uiVisible={uiVisible}
          manualGustTrigger={manualEffectTrigger}
          onGpuDetected={setHasHardwareGpu}
        />
      ) : (
        <ThunderstormCanvas
          timeOfDay={timeOfDay}
          intensity={intensity}
          uiVisible={uiVisible}
          manualStrikeTrigger={manualEffectTrigger}
          onStrike={handleStrike}
          onGpuDetected={setHasHardwareGpu}
        />
      )}

      <WeatherCards
        weatherMode={weatherMode}
        timeOfDay={timeOfDay}
        solarHour={solarHour}
        intensity={intensity}
        visible={uiVisible}
        strikeCount={strikeCount}
        lastStrike={lastStrike}
      />

      <StormControlDock
        weatherMode={weatherMode}
        timeOfDay={timeOfDay}
        intensity={intensity}
        isCyclingSky={isCyclingSky}
        uiVisible={uiVisible}
        soundEnabled={soundEnabled}
        onWeatherModeChange={handleWeatherModeChange}
        onTimeOfDayChange={handleTimeOfDayChange}
        onIntensityChange={setIntensity}
        onToggleCycleSky={handleToggleCycleSky}
        onTriggerEffect={handleTriggerEffect}
        onToggleSound={handleToggleSound}
        onToggleUi={handleToggleUi}
      />
    </div>
  );
}

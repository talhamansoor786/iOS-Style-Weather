import type { StormIntensity } from './stormEngine';
import type { WeatherMode } from './clearEngine';

/**
 * Lightweight procedural Web Audio synthesizer for realistic rain ambience
 * and distant low-frequency thunder rolls synced with visual lightning strikes.
 * Remains silent until explicitly enabled by the user.
 */
export class ThunderAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private enabled = false;
  private intensity: StormIntensity = 'moderate';
  private weatherMode: WeatherMode = 'haze';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);

      // Stereo pink-tinted noise buffer for organic steady rain or soft atmospheric breeze
      const sampleRate = this.ctx.sampleRate;
      const bufferLength = sampleRate * 4;
      const noiseBuffer = this.ctx.createBuffer(2, bufferLength, sampleRate);

      for (let ch = 0; ch < 2; ch++) {
        const out = noiseBuffer.getChannelData(ch);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < bufferLength; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
          b6 = white * 0.115926;
        }
      }

      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = 'bandpass';
      this.rainFilter.frequency.value = 1150;
      this.rainFilter.Q.value = 0.48;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.32;

      this.rainSource = this.ctx.createBufferSource();
      this.rainSource.buffer = noiseBuffer;
      this.rainSource.loop = true;

      this.rainSource.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      this.rainSource.start();
    }
    return this.ctx;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.65, now, 0.35);
      this.applyProfile();
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.25);
    }
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherMode = mode;
    this.applyProfile();
  }

  public setIntensity(intensity: StormIntensity): void {
    this.intensity = intensity;
    this.applyProfile();
  }

  private applyProfile(): void {
    if (!this.ctx || !this.rainGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;

    if (this.weatherMode === 'clear') {
      // Soft, airy coastal breeze filtered gently low
      this.rainGain.gain.setTargetAtTime(0.14, now, 0.55);
      this.rainFilter.frequency.setTargetAtTime(420, now, 0.55);
      this.rainFilter.Q.setTargetAtTime(0.95, now, 0.55);
      return;
    }

    if (this.weatherMode === 'fog') {
      // Hushed, deeply muffled low-frequency coastal fog stillness
      const fogGain: Record<StormIntensity, number> = {
        light: 0.13,
        moderate: 0.17,
        severe: 0.21,
      };
      const fogFreq: Record<StormIntensity, number> = {
        light: 260,
        moderate: 215,
        severe: 175,
      };
      this.rainGain.gain.setTargetAtTime(fogGain[this.intensity], now, 0.65);
      this.rainFilter.frequency.setTargetAtTime(fogFreq[this.intensity], now, 0.65);
      this.rainFilter.Q.setTargetAtTime(1.1, now, 0.65);
      return;
    }

    if (this.weatherMode === 'haze') {
      // Warm, dry, hushed basin thermal stillness
      const hazeGain: Record<StormIntensity, number> = {
        light: 0.14,
        moderate: 0.18,
        severe: 0.22,
      };
      const hazeFreq: Record<StormIntensity, number> = {
        light: 320,
        moderate: 270,
        severe: 225,
      };
      this.rainGain.gain.setTargetAtTime(hazeGain[this.intensity], now, 0.6);
      this.rainFilter.frequency.setTargetAtTime(hazeFreq[this.intensity], now, 0.6);
      this.rainFilter.Q.setTargetAtTime(0.95, now, 0.6);
      return;
    }

    if (this.weatherMode === 'smoky') {
      // Heavy, muffled low-mid smoke stillness with dry ember undertone
      const smokyGain: Record<StormIntensity, number> = {
        light: 0.16,
        moderate: 0.22,
        severe: 0.28,
      };
      const smokyFreq: Record<StormIntensity, number> = {
        light: 240,
        moderate: 195,
        severe: 160,
      };
      this.rainGain.gain.setTargetAtTime(smokyGain[this.intensity], now, 0.6);
      this.rainFilter.frequency.setTargetAtTime(smokyFreq[this.intensity], now, 0.6);
      this.rainFilter.Q.setTargetAtTime(1.25, now, 0.6);
      return;
    }

    if (this.weatherMode === 'breezy') {
      // Crisp airy mid-high lakefront breeze
      const breezyGain: Record<StormIntensity, number> = {
        light: 0.18,
        moderate: 0.27,
        severe: 0.36,
      };
      const breezyFreq: Record<StormIntensity, number> = {
        light: 520,
        moderate: 650,
        severe: 790,
      };
      this.rainGain.gain.setTargetAtTime(breezyGain[this.intensity], now, 0.45);
      this.rainFilter.frequency.setTargetAtTime(breezyFreq[this.intensity], now, 0.45);
      this.rainFilter.Q.setTargetAtTime(1.4, now, 0.45);
      return;
    }

    if (this.weatherMode === 'windy') {
      // Roaring coastal strait gale with resonant howling bandpass sweep
      const windyGain: Record<StormIntensity, number> = {
        light: 0.30,
        moderate: 0.46,
        severe: 0.64,
      };
      const windyFreq: Record<StormIntensity, number> = {
        light: 440,
        moderate: 600,
        severe: 820,
      };
      const windyQ: Record<StormIntensity, number> = {
        light: 1.9,
        moderate: 2.35,
        severe: 2.85,
      };
      this.rainGain.gain.setTargetAtTime(windyGain[this.intensity], now, 0.4);
      this.rainFilter.frequency.setTargetAtTime(windyFreq[this.intensity], now, 0.4);
      this.rainFilter.Q.setTargetAtTime(windyQ[this.intensity], now, 0.4);
      return;
    }

    if (this.weatherMode === 'drizzle') {
      // Soft, delicate high-frequency misty drizzle patter
      const drizzleGain: Record<StormIntensity, number> = {
        light: 0.14,
        moderate: 0.21,
        severe: 0.28,
      };
      const drizzleFreq: Record<StormIntensity, number> = {
        light: 2100,
        moderate: 2450,
        severe: 2800,
      };
      this.rainGain.gain.setTargetAtTime(drizzleGain[this.intensity], now, 0.55);
      this.rainFilter.frequency.setTargetAtTime(drizzleFreq[this.intensity], now, 0.55);
      this.rainFilter.Q.setTargetAtTime(0.75, now, 0.55);
      return;
    }

    if (this.weatherMode === 'heavy-rain') {
      // Full-spectrum steady-to-torrential rain downpour without thunder
      const heavyGain: Record<StormIntensity, number> = {
        light: 0.30,
        moderate: 0.48,
        severe: 0.68,
      };
      const heavyFreq: Record<StormIntensity, number> = {
        light: 1050,
        moderate: 1380,
        severe: 1720,
      };
      this.rainGain.gain.setTargetAtTime(heavyGain[this.intensity], now, 0.45);
      this.rainFilter.frequency.setTargetAtTime(heavyFreq[this.intensity], now, 0.45);
      this.rainFilter.Q.setTargetAtTime(0.42, now, 0.45);
      return;
    }

    // Extended 18 weather condition soundscapes
    const extAudioMap: Partial<
      Record<WeatherMode, { gain: [number, number, number]; freq: [number, number, number]; q: number }>
    > = {
      'isolated-thunderstorm': { gain: [0.16, 0.28, 0.42], freq: [880, 1080, 1320], q: 0.55 },
      rain: { gain: [0.22, 0.34, 0.48], freq: [1150, 1380, 1620], q: 0.48 },
      'sun-showers': { gain: [0.16, 0.24, 0.34], freq: [1650, 1950, 2250], q: 0.65 },
      'scattered-thunderstorm': { gain: [0.20, 0.34, 0.50], freq: [960, 1180, 1460], q: 0.50 },
      'strong-storms': { gain: [0.34, 0.54, 0.72], freq: [820, 1160, 1580], q: 0.44 },
      frigid: { gain: [0.14, 0.20, 0.28], freq: [540, 680, 840], q: 2.2 },
      hail: { gain: [0.26, 0.42, 0.60], freq: [1900, 2400, 2950], q: 0.85 },
      flurries: { gain: [0.10, 0.14, 0.19], freq: [340, 400, 470], q: 1.3 },
      sleet: { gain: [0.20, 0.32, 0.46], freq: [2200, 2650, 3100], q: 0.95 },
      snow: { gain: [0.11, 0.16, 0.22], freq: [290, 340, 410], q: 1.2 },
      'sun-flurries': { gain: [0.11, 0.15, 0.20], freq: [420, 490, 560], q: 1.25 },
      'wintry-mix': { gain: [0.20, 0.32, 0.44], freq: [1420, 1720, 2050], q: 0.68 },
      blizzard: { gain: [0.34, 0.52, 0.70], freq: [480, 660, 880], q: 2.4 },
      'blowing-snow': { gain: [0.26, 0.40, 0.56], freq: [520, 690, 900], q: 2.1 },
      'freezing-drizzle': { gain: [0.15, 0.22, 0.30], freq: [2350, 2750, 3150], q: 0.9 },
      'freezing-rain': { gain: [0.24, 0.36, 0.50], freq: [1850, 2250, 2700], q: 0.72 },
      hurricane: { gain: [0.46, 0.64, 0.82], freq: [620, 880, 1180], q: 1.35 },
      'tropical-storm': { gain: [0.36, 0.52, 0.68], freq: [760, 1020, 1340], q: 0.95 },
    };

    const ext = extAudioMap[this.weatherMode];
    if (ext) {
      const idx = this.intensity === 'light' ? 0 : this.intensity === 'moderate' ? 1 : 2;
      this.rainGain.gain.setTargetAtTime(ext.gain[idx], now, 0.45);
      this.rainFilter.frequency.setTargetAtTime(ext.freq[idx], now, 0.45);
      this.rainFilter.Q.setTargetAtTime(ext.q, now, 0.45);
      return;
    }

    if (this.weatherMode === 'cloudy') {
      // Calm, velvety coastal marine-layer breeze scaling lightly with overcast depth
      const cloudyGain: Record<StormIntensity, number> = {
        light: 0.16,
        moderate: 0.22,
        severe: 0.29,
      };
      const cloudyFreq: Record<StormIntensity, number> = {
        light: 380,
        moderate: 440,
        severe: 510,
      };
      this.rainGain.gain.setTargetAtTime(cloudyGain[this.intensity], now, 0.55);
      this.rainFilter.frequency.setTargetAtTime(cloudyFreq[this.intensity], now, 0.55);
      this.rainFilter.Q.setTargetAtTime(0.85, now, 0.55);
      return;
    }

    if (this.weatherMode === 'dust') {
      // Dry, resonant desert outflow wind with sandy midrange hiss
      const dustGain: Record<StormIntensity, number> = {
        light: 0.24,
        moderate: 0.4,
        severe: 0.6,
      };
      const dustFreq: Record<StormIntensity, number> = {
        light: 340,
        moderate: 490,
        severe: 680,
      };
      const dustQ: Record<StormIntensity, number> = {
        light: 1.65,
        moderate: 2.1,
        severe: 2.6,
      };
      this.rainGain.gain.setTargetAtTime(dustGain[this.intensity], now, 0.45);
      this.rainFilter.frequency.setTargetAtTime(dustFreq[this.intensity], now, 0.45);
      this.rainFilter.Q.setTargetAtTime(dustQ[this.intensity], now, 0.45);
      return;
    }

    const gainMap: Record<StormIntensity, number> = {
      light: 0.2,
      moderate: 0.36,
      severe: 0.55,
    };
    const freqMap: Record<StormIntensity, number> = {
      light: 980,
      moderate: 1220,
      severe: 1540,
    };
    this.rainGain.gain.setTargetAtTime(gainMap[this.intensity], now, 0.45);
    this.rainFilter.frequency.setTargetAtTime(freqMap[this.intensity], now, 0.45);
    this.rainFilter.Q.setTargetAtTime(0.48, now, 0.45);
  }

  public playWindGust(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 680 : this.intensity === 'moderate' ? 490 : 340;
    const baseGain = this.intensity === 'severe' ? 0.6 : this.intensity === 'moderate' ? 0.4 : 0.24;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.95, now + 0.48);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 3.1);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(Math.min(0.88, baseGain * 1.55), now + 0.42);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 3.2);
  }

  public playCloudBreakBreeze(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 510 : this.intensity === 'moderate' ? 440 : 380;
    const baseGain = this.intensity === 'severe' ? 0.29 : this.intensity === 'moderate' ? 0.22 : 0.16;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.4, now + 1.1);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 4.4);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(baseGain * 1.32, now + 1.0);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 4.5);
  }

  public playFogRoll(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 175 : this.intensity === 'moderate' ? 215 : 260;
    const baseGain = this.intensity === 'severe' ? 0.21 : this.intensity === 'moderate' ? 0.17 : 0.13;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 1.4);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 4.8);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(baseGain * 1.45, now + 1.3);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 4.9);
  }

  public playHazePulse(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 225 : this.intensity === 'moderate' ? 270 : 320;
    const baseGain = this.intensity === 'severe' ? 0.22 : this.intensity === 'moderate' ? 0.18 : 0.14;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 1.1);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 4.2);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(baseGain * 1.4, now + 1.0);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 4.3);
  }

  public playSmokePlume(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 160 : this.intensity === 'moderate' ? 195 : 240;
    const baseGain = this.intensity === 'severe' ? 0.28 : this.intensity === 'moderate' ? 0.22 : 0.16;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.55, now + 1.15);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 4.6);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(baseGain * 1.5, now + 1.1);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 4.7);
  }

  public playBreezeGust(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 790 : this.intensity === 'moderate' ? 650 : 520;
    const baseGain = this.intensity === 'severe' ? 0.36 : this.intensity === 'moderate' ? 0.27 : 0.18;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, now + 0.6);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 3.4);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(Math.min(0.65, baseGain * 1.55), now + 0.55);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 3.5);
  }

  public playGaleBurst(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 820 : this.intensity === 'moderate' ? 600 : 440;
    const baseGain = this.intensity === 'severe' ? 0.64 : this.intensity === 'moderate' ? 0.46 : 0.30;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, now + 0.45);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 3.6);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(Math.min(0.92, baseGain * 1.55), now + 0.4);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 3.7);
  }

  public playDrizzleShower(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 2800 : this.intensity === 'moderate' ? 2450 : 2100;
    const baseGain = this.intensity === 'severe' ? 0.28 : this.intensity === 'moderate' ? 0.21 : 0.14;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, now + 0.9);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 4.3);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(baseGain * 1.48, now + 0.85);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 4.4);
  }

  public playRainSquall(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const baseFreq = this.intensity === 'severe' ? 1720 : this.intensity === 'moderate' ? 1380 : 1050;
    const baseGain = this.intensity === 'severe' ? 0.68 : this.intensity === 'moderate' ? 0.48 : 0.30;

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(this.rainFilter.frequency.value, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.65);
    this.rainFilter.frequency.exponentialRampToValueAtTime(baseFreq, now + 4.1);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(this.rainGain.gain.value, now);
    this.rainGain.gain.linearRampToValueAtTime(Math.min(0.95, baseGain * 1.45), now + 0.6);
    this.rainGain.gain.linearRampToValueAtTime(baseGain, now + 4.2);
  }

  public playExtendedBurst(): void {
    if (!this.enabled || !this.ctx || !this.rainFilter || !this.rainGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const curFreq = Math.max(180, this.rainFilter.frequency.value);
    const curGain = Math.max(0.1, this.rainGain.gain.value);

    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainFilter.frequency.setValueAtTime(curFreq, now);
    this.rainFilter.frequency.exponentialRampToValueAtTime(Math.min(4200, curFreq * 1.55), now + 0.55);
    this.rainFilter.frequency.exponentialRampToValueAtTime(curFreq, now + 3.8);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(curGain, now);
    this.rainGain.gain.linearRampToValueAtTime(Math.min(0.92, curGain * 1.5), now + 0.5);
    this.rainGain.gain.linearRampToValueAtTime(curGain, now + 3.9);
  }

  public playThunderRumble(strength = 1): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') return;

    const ctx = this.ctx;
    const delaySec = 0.28 + Math.random() * 0.55;
    const duration = 3.2 + Math.random() * 1.4;
    const sampleRate = ctx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(2, len, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Brown-noise rumble
        lastOut = (lastOut + 0.024 * white) / 1.024;
        const env = Math.pow(1 - i / len, 1.8) * (1 + 0.32 * Math.sin((i / sampleRate) * 7.5));
        data[i] = lastOut * 5.2 * env;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(145, ctx.currentTime + delaySec);
    lowpass.frequency.exponentialRampToValueAtTime(52, ctx.currentTime + delaySec + duration);

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.001, ctx.currentTime + delaySec);
    rumbleGain.gain.linearRampToValueAtTime(
      Math.min(0.85, 0.48 * strength),
      ctx.currentTime + delaySec + 0.14
    );
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delaySec + duration);

    src.connect(lowpass);
    lowpass.connect(rumbleGain);
    rumbleGain.connect(this.masterGain);
    src.start(ctx.currentTime + delaySec);
  }

  public dispose(): void {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
      } catch {
        // Ignore already stopped source
      }
      this.rainSource.disconnect();
      this.rainSource = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.rainGain = null;
    this.rainFilter = null;
  }
}

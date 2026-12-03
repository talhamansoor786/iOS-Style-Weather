'use client';

import React, { useEffect, useRef } from 'react';
import type { RGBTuple, StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  GaleStream,
  WindFleck,
  WindySkyPalette,
  computeGaleBurstEnvelope,
  generateGaleStreams,
  generateWindFlecks,
  getWindyPreset,
  getWindySkyPalette,
  stepGaleStream,
  stepWindFleck,
} from '@/lib/windyEngine';

export interface WindyCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  manualBurstTrigger: number;
  onGpuDetected?: (isHardwareGpu: boolean) => void;
}

const VERTEX_SHADER_SRC = `
  attribute vec2 aPosition;
  varying vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

/**
 * Dramatic Coastal Gale Shader:
 * Renders rapidly sheared, wind-torn scud clouds racing diagonally across a moody
 * slate-steel sky with dramatic silver-lined cloud breaks and kinetic gale turbulence.
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uScudDensity;
  uniform float uBurst;
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uScudLit;
  uniform vec3 uScudDark;
  uniform vec3 uHorizonBreak;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.90, 0.43, -0.43, 0.90);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.05 + vec2(9.3, 4.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // 1. Moody windswept coastal sky base
    vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.52, uv.y));
    col = mix(col, uZenith, smoothstep(0.42, 1.0, uv.y));

    // Bright windswept break glowing low along the horizon
    float breakBand = exp(-pow((uv.y - 0.14) * 5.2, 2.0));
    col = mix(col, uHorizonBreak, breakBand * 0.28);

    // 2. High-velocity wind-sheared background scud clouds
    float flow = uTime * 0.65 + uBurst * 0.95;
    float slantY = uv.y + uv.x * 0.08;
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

    vec2 pFar = vec2(uv.x * aspect * 0.62 - flow * 0.85, slantY * 3.4);
    float warp = fbm(pFar + vec2(3.1, 1.9));
    float scudFar = fbm(pFar + vec2(warp * 0.95, warp * 0.25));

    float farMask = smoothstep(0.50 - uScudDensity * 0.18, 0.84, scudFar) * smoothstep(0.08, 0.55, uv.y);
    vec3 farCol = mix(uScudDark, uScudLit, smoothstep(0.26, 0.76, scudFar));
    col = mix(col, farCol, clamp(farMask * (0.42 + 0.20 * uScudDensity), 0.0, 0.66));

    // 3. Stacked Aerodynamic LENTICULAR Mountain Wave Clouds (sleek saucers hovering in upper-right sky)
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      float cx = (k == 0) ? 0.44 : (k == 1 ? 0.47 : 0.36);
      float cy = (k == 0) ? 0.72 : (k == 1 ? 0.785 : 0.65);
      float rx = (k == 0) ? 0.42 : (k == 1 ? 0.28 : 0.30);
      float ry = (k == 0) ? 0.052 : (k == 1 ? 0.036 : 0.038);

      vec2 q = vec2(p.x - cx - sin(uTime * 0.14 + fk * 1.9) * 0.018, uv.y - cy);
      float arch = (1.0 - clamp((q.x * q.x) / (rx * rx), 0.0, 1.0)) * ry * 0.45;
      q.y -= arch * smoothstep(-0.02, 0.04, q.y);

      float laminarWisp = (fbm(vec2(q.x * 4.5 - flow * 0.55 + fk * 3.7, q.y * 16.0)) - 0.5) * 0.16;
      vec2 norm = vec2(q.x / rx, q.y / ry + laminarWisp);
      float dist = length(norm);
      float lensMask = smoothstep(1.06, 0.28, dist);

      float rimLight = smoothstep(-0.75, 0.65, norm.y);
      float strata = 0.88 + 0.12 * sin(norm.y * 11.0 + laminarWisp * 4.0);
      vec3 lensCol = mix(uScudDark * 0.84, mix(uScudLit, vec3(0.96, 0.98, 1.0), 0.38), pow(rimLight, 0.85)) * strata;
      col = mix(col, lensCol, clamp(lensMask * (0.86 - fk * 0.06), 0.0, 0.90));
    }

    // 4. Curling Breaking-Wave KELVIN-HELMHOLTZ (Fluctus) Shear Cloud Train
    // Prominently framed in the open upper-left sky (uv.y ~ 0.63..0.77) above the Hourly Forecast card
    float khSpan = smoothstep(-0.88, -0.58, p.x) * smoothstep(0.10, -0.18, p.x);
    float khDrift = uTime * 0.16 + uBurst * 0.18;
    float khFreq = 11.5;
    float phase = p.x * khFreq - khDrift * 2.2;
    float skewWave = sin(phase + 0.78 * sin(phase));
    float baseBandY = 0.65 + 0.022 * sin(p.x * 2.4);
    float crestY = baseBandY + 0.056 * (skewWave * 0.5 + 0.5);

    float khNoise = fbm(vec2(p.x * 5.2 - flow * 0.75, uv.y * 11.0));
    float feather = (khNoise - 0.5) * 0.022;

    float bandBelow = smoothstep(baseBandY - 0.036, baseBandY + 0.006, uv.y + feather)
                    * smoothstep(crestY + 0.024, crestY - 0.012, uv.y + feather * 0.8);

    float cellPhase = fract((phase + 1.57) / 6.28318) - 0.5;
    vec2 curlRel = vec2(cellPhase * (6.28318 / khFreq), uv.y - (baseBandY + 0.056));
    vec2 hookDelta = curlRel - vec2(0.025, 0.004);
    float hookR = length(hookDelta * vec2(1.05, 1.35));
    float hookAngle = atan(hookDelta.y, hookDelta.x);
    float spiralArc = exp(-pow((hookR - 0.024) / 0.013, 2.0)) * smoothstep(-2.4, 0.4, hookAngle) * smoothstep(2.9, 1.1, hookAngle);
    float tipDrop = exp(-length((curlRel - vec2(0.046, -0.008)) * vec2(28.0, 34.0)));
    float khMask = clamp((bandBelow * 0.84 + spiralArc * 0.96 + tipDrop * 0.68) * (0.76 + 0.34 * khNoise), 0.0, 1.0) * khSpan;

    float khLit = smoothstep(baseBandY - 0.02, baseBandY + 0.068, uv.y);
    vec3 khCol = mix(uScudDark * 0.84, mix(uScudLit, vec3(0.96, 0.98, 1.0), 0.42), khLit);
    col = mix(col, khCol, clamp(khMask * 0.92, 0.0, 0.94));

    // 5. Fast foreground racing gale wisps
    vec2 pNear = vec2(uv.x * aspect * 0.92 - flow * 1.65, slantY * 4.8 + sin(uv.x * 4.2 - flow * 0.9) * 0.10);
    float scudNear = fbm(pNear + vec2(scudFar * 0.72, 2.8));
    float nearMask = smoothstep(0.56 - uScudDensity * 0.18, 0.86, scudNear) * smoothstep(0.05, 0.35, uv.y);
    vec3 nearCol = mix(uScudDark, uScudLit, smoothstep(0.34, 0.82, scudNear) * 0.78);
    col = mix(col, nearCol, clamp(nearMask * (0.30 + 0.22 * uScudDensity + 0.18 * uBurst), 0.0, 0.62));

    col *= (1.0 - smoothstep(0.62, 1.0, uv.y) * 0.12);
    col += (hash(gl_FragCoord.xy + fract(uTime * 6.3) * 29.0) - 0.5) * 0.005;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function detectSoftwareGl(gl: WebGLRenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return (
      renderer.includes('swiftshader') ||
      renderer.includes('llvmpipe') ||
      renderer.includes('software') ||
      renderer.includes('mesa offscreen')
    );
  } catch {
    return false;
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(cur: RGBTuple, target: RGBTuple, t: number): RGBTuple {
  return [lerp(cur[0], target[0], t), lerp(cur[1], target[1], t), lerp(cur[2], target[2], t)];
}

export function WindyCanvas({
  timeOfDay,
  intensity,
  manualBurstTrigger,
  onGpuDetected,
}: WindyCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const onGpuDetectedRef = useRef(onGpuDetected);
  const burstTriggerFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
  }, [timeOfDay]);

  useEffect(() => {
    intensityRef.current = intensity;
  }, [intensity]);

  useEffect(() => {
    onGpuDetectedRef.current = onGpuDetected;
  }, [onGpuDetected]);

  useEffect(() => {
    if (manualBurstTrigger > 0) {
      burstTriggerFnRef.current?.();
    }
  }, [manualBurstTrigger]);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!glCanvas || !overlayCanvas) return;

    const overlayCtx = overlayCanvas.getContext('2d');
    if (!overlayCtx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let isSoftwareGl = true;
    let glReady = false;

    let uResolution: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uScudDensity: WebGLUniformLocation | null = null;
    let uBurst: WebGLUniformLocation | null = null;
    let uZenith: WebGLUniformLocation | null = null;
    let uMidSky: WebGLUniformLocation | null = null;
    let uHorizon: WebGLUniformLocation | null = null;
    let uScudLit: WebGLUniformLocation | null = null;
    let uScudDark: WebGLUniformLocation | null = null;
    let uHorizonBreak: WebGLUniformLocation | null = null;

    const initGl = () => {
      gl = glCanvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
      if (!gl) return;

      isSoftwareGl = detectSoftwareGl(gl);
      onGpuDetectedRef.current?.(!isSoftwareGl);

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
      if (!vs || !fs) return;

      program = gl.createProgram();
      if (!program) return;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        program = null;
        return;
      }

      gl.useProgram(program);
      const posBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const aPosition = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(aPosition);
      gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

      uResolution = gl.getUniformLocation(program, 'uResolution');
      uTime = gl.getUniformLocation(program, 'uTime');
      uScudDensity = gl.getUniformLocation(program, 'uScudDensity');
      uBurst = gl.getUniformLocation(program, 'uBurst');
      uZenith = gl.getUniformLocation(program, 'uZenith');
      uMidSky = gl.getUniformLocation(program, 'uMidSky');
      uHorizon = gl.getUniformLocation(program, 'uHorizon');
      uScudLit = gl.getUniformLocation(program, 'uScudLit');
      uScudDark = gl.getUniformLocation(program, 'uScudDark');
      uHorizonBreak = gl.getUniformLocation(program, 'uHorizonBreak');

      glReady = true;
    };

    initGl();

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      glReady = false;
    };
    const handleContextRestored = () => {
      initGl();
      resize();
    };
    glCanvas.addEventListener('webglcontextlost', handleContextLost);
    glCanvas.addEventListener('webglcontextrestored', handleContextRestored);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2);
    let streams: GaleStream[] = generateGaleStreams(32, width, height, 3307);
    let flecks: WindFleck[] = generateWindFlecks(105, width, height, 6899);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2);

      const glScale = isSoftwareGl ? 0.36 : 0.72;
      glCanvas.width = Math.max(1, Math.floor(width * glScale));
      glCanvas.height = Math.max(1, Math.floor(height * glScale));
      if (gl && glReady) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }

      overlayCanvas.width = Math.max(1, Math.floor(width * dpr));
      overlayCanvas.height = Math.max(1, Math.floor(height * dpr));
      overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      streams = generateGaleStreams(32, width, height, 3307);
      flecks = generateWindFlecks(105, width, height, 6899);
    };

    resize();
    window.addEventListener('resize', resize);

    const initPal = getWindySkyPalette(timeOfDayRef.current);
    const initPreset = getWindyPreset(intensityRef.current);
    const curState: WindySkyPalette & { scudDensity: number } = {
      zenith: [...initPal.zenith],
      midSky: [...initPal.midSky],
      horizon: [...initPal.horizon],
      scudLit: [...initPal.scudLit],
      scudDark: [...initPal.scudDark],
      horizonBreak: [...initPal.horizonBreak],
      streamRgb: [...initPal.streamRgb],
      fallbackGradient: initPal.fallbackGradient,
      scudDensity: initPreset.scudDensity,
    };

    let simTime = 4.2;
    let lastNow = performance.now();
    let burstElapsed = 10;
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;

    burstTriggerFnRef.current = () => {
      burstElapsed = 0;
    };

    const drawFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.06, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;
      const dt = reducedMotion ? 0 : rawDt;
      const preset = getWindyPreset(intensityRef.current);
      if (!reducedMotion) {
        burstElapsed += rawDt;
      }
      const burst = computeGaleBurstEnvelope(burstElapsed);
      simTime += dt * preset.scudSpeed * (1 + burst * 0.85);

      const targetPal = getWindySkyPalette(timeOfDayRef.current);
      const blend = Math.min(1, rawDt * 3.4);
      curState.zenith = lerpRgb(curState.zenith, targetPal.zenith, blend);
      curState.midSky = lerpRgb(curState.midSky, targetPal.midSky, blend);
      curState.horizon = lerpRgb(curState.horizon, targetPal.horizon, blend);
      curState.scudLit = lerpRgb(curState.scudLit, targetPal.scudLit, blend);
      curState.scudDark = lerpRgb(curState.scudDark, targetPal.scudDark, blend);
      curState.horizonBreak = lerpRgb(curState.horizonBreak, targetPal.horizonBreak, blend);
      curState.streamRgb = [
        lerp(curState.streamRgb[0], targetPal.streamRgb[0], blend),
        lerp(curState.streamRgb[1], targetPal.streamRgb[1], blend),
        lerp(curState.streamRgb[2], targetPal.streamRgb[2], blend),
      ];
      curState.scudDensity = lerp(curState.scudDensity, preset.scudDensity, blend);

      if (gl && glReady && program) {
        gl.useProgram(program);
        gl.uniform2f(uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, simTime);
        gl.uniform1f(uScudDensity, curState.scudDensity);
        gl.uniform1f(uBurst, burst);
        gl.uniform3f(uZenith, curState.zenith[0], curState.zenith[1], curState.zenith[2]);
        gl.uniform3f(uMidSky, curState.midSky[0], curState.midSky[1], curState.midSky[2]);
        gl.uniform3f(uHorizon, curState.horizon[0], curState.horizon[1], curState.horizon[2]);
        gl.uniform3f(uScudLit, curState.scudLit[0], curState.scudLit[1], curState.scudLit[2]);
        gl.uniform3f(uScudDark, curState.scudDark[0], curState.scudDark[1], curState.scudDark[2]);
        gl.uniform3f(
          uHorizonBreak,
          curState.horizonBreak[0],
          curState.horizonBreak[1],
          curState.horizonBreak[2]
        );
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. 2D High-Velocity Sweeping Gale Slipstreams & Whipped Airborne Streaks
      overlayCtx.clearRect(0, 0, width, height);

      const sr = Math.round(curState.streamRgb[0]);
      const sg = Math.round(curState.streamRgb[1]);
      const sb = Math.round(curState.streamRgb[2]);

      const speedMult = (0.75 + preset.scudSpeed * 0.35) * (1 + burst * 1.15);
      const activeStreams = Math.min(streams.length, preset.streamCount);

      overlayCtx.lineCap = 'round';
      for (let i = 0; i < activeStreams; i++) {
        const s = streams[i];
        if (!reducedMotion) {
          stepGaleStream(s, rawDt, speedMult, width);
        }
        const startX = s.x - s.length;
        const endX = s.x;
        const alpha = Math.min(0.28, s.alpha * (0.62 + burst * 0.65));

        const buildStreamPath = () => {
          overlayCtx.beginPath();
          const steps = 12;
          for (let k = 0; k <= steps; k++) {
            const t = k / steps;
            const px = startX + s.length * t;
            const py = s.y + (px - startX) * s.slope + Math.sin(px * s.freq + s.phase) * s.amplitude;
            if (k === 0) {
              overlayCtx.moveTo(px, py);
            } else {
              overlayCtx.lineTo(px, py);
            }
          }
        };

        // Soft feathered air-shear veil pass
        const veilGrad = overlayCtx.createLinearGradient(startX, s.y, endX, s.y);
        veilGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        veilGrad.addColorStop(0.35, `rgba(${sr}, ${sg}, ${sb}, ${(alpha * 0.24).toFixed(3)})`);
        veilGrad.addColorStop(0.72, `rgba(${sr}, ${sg}, ${sb}, ${(alpha * 0.28).toFixed(3)})`);
        veilGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        overlayCtx.strokeStyle = veilGrad;
        overlayCtx.lineWidth = s.width * 5.2;
        buildStreamPath();
        overlayCtx.stroke();

        // Subtle silky core highlight
        const coreGrad = overlayCtx.createLinearGradient(startX, s.y, endX, s.y);
        coreGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        coreGrad.addColorStop(0.3, `rgba(${sr}, ${sg}, ${sb}, ${(alpha * 0.68).toFixed(3)})`);
        coreGrad.addColorStop(0.78, `rgba(${sr}, ${sg}, ${sb}, ${alpha.toFixed(3)})`);
        coreGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        overlayCtx.strokeStyle = coreGrad;
        overlayCtx.lineWidth = Math.max(0.85, s.width * 0.85);
        buildStreamPath();
        overlayCtx.stroke();
      }

      // Soft tapered wind-whipped mist wisps (gradient-feathered so no sharp dash edges)
      const activeFlecks = Math.min(
        flecks.length,
        isSoftwareGl ? Math.floor(preset.fleckCount * 0.5) : preset.fleckCount
      );
      for (let i = 0; i < activeFlecks; i++) {
        const f = flecks[i];
        if (!reducedMotion) {
          stepWindFleck(f, rawDt, speedMult, width, height);
        }
        const alpha = Math.min(0.24, f.alpha * (0.62 + burst * 0.65));
        const len = f.length * (1.2 + burst * 0.7);
        const x0 = f.x - len;
        const y0 = f.y - f.vy * 0.03;
        const fGrad = overlayCtx.createLinearGradient(x0, y0, f.x, f.y);
        fGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        fGrad.addColorStop(0.55, `rgba(${sr}, ${sg}, ${sb}, ${alpha.toFixed(3)})`);
        fGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        overlayCtx.strokeStyle = fGrad;
        overlayCtx.lineWidth = 1.4;
        overlayCtx.beginPath();
        overlayCtx.moveTo(x0, y0);
        overlayCtx.lineTo(f.x, f.y);
        overlayCtx.stroke();
      }

      if (!reducedMotion) {
        if (isSoftwareGl) {
          timerId = window.setTimeout(() => {
            if (!disposed) {
              rafId = window.requestAnimationFrame(drawFrame);
            }
          }, 46);
        } else {
          rafId = window.requestAnimationFrame(drawFrame);
        }
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener('resize', resize);
      glCanvas.removeEventListener('webglcontextlost', handleContextLost);
      glCanvas.removeEventListener('webglcontextrestored', handleContextRestored);
    };
  }, []);

  const fallbackBg = getWindySkyPalette(timeOfDay).fallbackGradient;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      style={{ background: fallbackBg }}
      aria-hidden="true"
      data-testid="windy-stage"
    >
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="windy-webgl-canvas"
      />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="windy-overlay-canvas"
      />
    </div>
  );
}

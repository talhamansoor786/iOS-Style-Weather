'use client';

import React, { useEffect, useRef } from 'react';
import type { RGBTuple, StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  BreezeRibbon,
  BreezySkyPalette,
  computeBreezeGustEnvelope,
  generateBreezeRibbons,
  getBreezyPreset,
  getBreezySkyPalette,
  stepBreezeRibbon,
} from '@/lib/breezyEngine';

export interface BreezyCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  manualGustTrigger: number;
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
 * Crisp Apple iOS Weather Breezy Shader:
 * Renders a vibrant airy sky with fast-gliding wind-combed feathery cirrus streaks,
 * bright solar/lunar glow, and brisk horizontal cloud shear.
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uWispCoverage;
  uniform float uGust;
  uniform float uSunStrength;
  uniform vec2 uSunPos;
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uWispLit;
  uniform vec3 uWispShade;
  uniform vec3 uSunColor;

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
    mat2 rot = mat2(0.88, 0.47, -0.47, 0.88);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.03 + vec2(8.1, 3.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // 1. Crisp sunlit / twilight / starry sky gradient
    vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.52, uv.y));
    col = mix(col, uZenith, smoothstep(0.42, 1.0, uv.y));

    vec2 sunDelta = (uv - uSunPos) * vec2(aspect, 1.0);
    float sunDist = length(sunDelta);
    col += uSunColor * (exp(-sunDist * 2.2) * 0.28 + exp(-sunDist * 8.5) * 0.34) * uSunStrength;

    // 2. Wind-combed Cirrus mare's tails + rhythmic Altocumulus wave bands + high Lenticular wave lens
    float flow = uTime * 0.42 + uGust * 0.55;
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

    vec2 pCirrus = vec2(uv.x * aspect * 0.55 - flow * 0.85, uv.y * 4.2 + sin(uv.x * 2.5 - flow * 0.4) * 0.14);
    float shear = fbm(pCirrus + vec2(2.4, 1.7));
    float cirrus = fbm(pCirrus + vec2(shear * 0.95, shear * 0.22));

    // Mid-altitude Altocumulus rippled cloud bands
    vec2 pAc = vec2(uv.x * aspect * 1.15 - flow * 1.15, uv.y * 4.8);
    float acWave = 0.5 + 0.5 * sin(pAc.y * 5.6 + pAc.x * 0.9 + shear * 4.2);
    float acCells = fbm(pAc * 1.45 + vec2(shear * 0.65, 3.1)) * (0.45 + 0.55 * acWave);

    float upperWeight = smoothstep(0.32, 0.74, uv.y) * (1.0 - smoothstep(0.94, 1.0, uv.y) * 0.25);
    float w1 = smoothstep(0.54 - uWispCoverage * 0.22, 0.86, cirrus) * upperWeight;
    float w2 = smoothstep(0.50 - uWispCoverage * 0.18, 0.80, acCells) * smoothstep(0.18, 0.52, uv.y) * smoothstep(0.84, 0.58, uv.y);

    vec3 wispCol = mix(uWispShade, uWispLit, smoothstep(0.28, 0.78, cirrus) + exp(-sunDist * 2.4) * 0.32);
    col = mix(col, wispCol, clamp((w1 * 0.52 + w2 * 0.46) * (1.0 + uGust * 0.22), 0.0, 0.80));

    // Sleek high Lenticular wave lens emerging during brisk breezy conditions
    float lentWeight = smoothstep(0.56, 0.80, uWispCoverage);
    if (lentWeight > 0.02) {
      vec2 q = vec2(p.x - 0.32, uv.y - 0.72);
      vec2 norm = vec2(q.x / 0.36, q.y / 0.040 + (shear - 0.5) * 0.18);
      float lens = smoothstep(1.04, 0.26, length(norm));
      vec3 lensCol = mix(uWispShade, uWispLit, smoothstep(-0.7, 0.6, norm.y));
      col = mix(col, lensCol, clamp(lens * 0.72 * lentWeight, 0.0, 0.76));
    }

    col += (hash(gl_FragCoord.xy + fract(uTime * 5.0) * 19.0) - 0.5) * 0.0045;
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

export function BreezyCanvas({
  timeOfDay,
  intensity,
  manualGustTrigger,
  onGpuDetected,
}: BreezyCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const onGpuDetectedRef = useRef(onGpuDetected);
  const gustTriggerFnRef = useRef<(() => void) | null>(null);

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
    if (manualGustTrigger > 0) {
      gustTriggerFnRef.current?.();
    }
  }, [manualGustTrigger]);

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
    let uWispCoverage: WebGLUniformLocation | null = null;
    let uGust: WebGLUniformLocation | null = null;
    let uSunStrength: WebGLUniformLocation | null = null;
    let uSunPos: WebGLUniformLocation | null = null;
    let uZenith: WebGLUniformLocation | null = null;
    let uMidSky: WebGLUniformLocation | null = null;
    let uHorizon: WebGLUniformLocation | null = null;
    let uWispLit: WebGLUniformLocation | null = null;
    let uWispShade: WebGLUniformLocation | null = null;
    let uSunColor: WebGLUniformLocation | null = null;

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
      uWispCoverage = gl.getUniformLocation(program, 'uWispCoverage');
      uGust = gl.getUniformLocation(program, 'uGust');
      uSunStrength = gl.getUniformLocation(program, 'uSunStrength');
      uSunPos = gl.getUniformLocation(program, 'uSunPos');
      uZenith = gl.getUniformLocation(program, 'uZenith');
      uMidSky = gl.getUniformLocation(program, 'uMidSky');
      uHorizon = gl.getUniformLocation(program, 'uHorizon');
      uWispLit = gl.getUniformLocation(program, 'uWispLit');
      uWispShade = gl.getUniformLocation(program, 'uWispShade');
      uSunColor = gl.getUniformLocation(program, 'uSunColor');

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
    let ribbons: BreezeRibbon[] = generateBreezeRibbons(18, width, height, 4519);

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

      ribbons = generateBreezeRibbons(18, width, height, 4519);
    };

    resize();
    window.addEventListener('resize', resize);

    const initPal = getBreezySkyPalette(timeOfDayRef.current);
    const initPreset = getBreezyPreset(intensityRef.current);
    const curState: BreezySkyPalette & { wispCoverage: number } = {
      zenith: [...initPal.zenith],
      midSky: [...initPal.midSky],
      horizon: [...initPal.horizon],
      wispLit: [...initPal.wispLit],
      wispShade: [...initPal.wispShade],
      sunColor: [...initPal.sunColor],
      sunPos: [...initPal.sunPos],
      sunStrength: initPal.sunStrength,
      streamlineRgb: [...initPal.streamlineRgb],
      fallbackGradient: initPal.fallbackGradient,
      wispCoverage: initPreset.wispCoverage,
    };

    let simTime = 3.6;
    let lastNow = performance.now();
    let gustElapsed = 10;
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;

    gustTriggerFnRef.current = () => {
      gustElapsed = 0;
    };

    const drawFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.06, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;
      const dt = reducedMotion ? 0 : rawDt;
      const preset = getBreezyPreset(intensityRef.current);
      if (!reducedMotion) {
        gustElapsed += rawDt;
      }
      const gust = computeBreezeGustEnvelope(gustElapsed);
      simTime += dt * preset.wispSpeed * (1 + gust * 0.9);

      const targetPal = getBreezySkyPalette(timeOfDayRef.current);
      const blend = Math.min(1, rawDt * 3.4);
      curState.zenith = lerpRgb(curState.zenith, targetPal.zenith, blend);
      curState.midSky = lerpRgb(curState.midSky, targetPal.midSky, blend);
      curState.horizon = lerpRgb(curState.horizon, targetPal.horizon, blend);
      curState.wispLit = lerpRgb(curState.wispLit, targetPal.wispLit, blend);
      curState.wispShade = lerpRgb(curState.wispShade, targetPal.wispShade, blend);
      curState.sunColor = lerpRgb(curState.sunColor, targetPal.sunColor, blend);
      curState.sunPos = [
        lerp(curState.sunPos[0], targetPal.sunPos[0], blend),
        lerp(curState.sunPos[1], targetPal.sunPos[1], blend),
      ];
      curState.sunStrength = lerp(curState.sunStrength, targetPal.sunStrength, blend);
      curState.streamlineRgb = [
        lerp(curState.streamlineRgb[0], targetPal.streamlineRgb[0], blend),
        lerp(curState.streamlineRgb[1], targetPal.streamlineRgb[1], blend),
        lerp(curState.streamlineRgb[2], targetPal.streamlineRgb[2], blend),
      ];
      curState.wispCoverage = lerp(curState.wispCoverage, preset.wispCoverage, blend);

      if (gl && glReady && program) {
        gl.useProgram(program);
        gl.uniform2f(uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, simTime);
        gl.uniform1f(uWispCoverage, curState.wispCoverage);
        gl.uniform1f(uGust, gust);
        gl.uniform1f(uSunStrength, curState.sunStrength);
        gl.uniform2f(uSunPos, curState.sunPos[0], curState.sunPos[1]);
        gl.uniform3f(uZenith, curState.zenith[0], curState.zenith[1], curState.zenith[2]);
        gl.uniform3f(uMidSky, curState.midSky[0], curState.midSky[1], curState.midSky[2]);
        gl.uniform3f(uHorizon, curState.horizon[0], curState.horizon[1], curState.horizon[2]);
        gl.uniform3f(uWispLit, curState.wispLit[0], curState.wispLit[1], curState.wispLit[2]);
        gl.uniform3f(uWispShade, curState.wispShade[0], curState.wispShade[1], curState.wispShade[2]);
        gl.uniform3f(uSunColor, curState.sunColor[0], curState.sunColor[1], curState.sunColor[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. 2D Graceful Curved Aerodynamic Breeze Streamlines (tapered translucent airflow ribbons)
      overlayCtx.clearRect(0, 0, width, height);

      const sr = Math.round(curState.streamlineRgb[0]);
      const sg = Math.round(curState.streamlineRgb[1]);
      const sb = Math.round(curState.streamlineRgb[2]);

      const activeRibbons = Math.min(ribbons.length, preset.ribbonCount);
      const speedMult = preset.wispSpeed * (1 + gust * 1.15);

      overlayCtx.lineCap = 'round';
      for (let i = 0; i < activeRibbons; i++) {
        const r = ribbons[i];
        if (!reducedMotion) {
          stepBreezeRibbon(r, rawDt, speedMult, width);
        }

        const startX = r.x - r.length;
        const endX = r.x;
        const alpha = Math.min(0.28, r.alpha * (0.64 + gust * 0.72));

        const buildRibbon = () => {
          overlayCtx.beginPath();
          const steps = 14;
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const px = startX + r.length * t;
            const py = r.y + Math.sin(px * r.freq + r.phase) * r.amplitude;
            if (s === 0) {
              overlayCtx.moveTo(px, py);
            } else {
              overlayCtx.lineTo(px, py);
            }
          }
          if (r.hasCurl) {
            const tipY = r.y + Math.sin(endX * r.freq + r.phase) * r.amplitude;
            overlayCtx.quadraticCurveTo(endX + 16, tipY - 8, endX + 8, tipY - 18);
          }
        };

        // Soft diffused air halo
        const haloGrad = overlayCtx.createLinearGradient(startX, r.y, endX, r.y);
        haloGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        haloGrad.addColorStop(0.4, `rgba(${sr}, ${sg}, ${sb}, ${(alpha * 0.24).toFixed(3)})`);
        haloGrad.addColorStop(0.8, `rgba(${sr}, ${sg}, ${sb}, ${(alpha * 0.28).toFixed(3)})`);
        haloGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        overlayCtx.strokeStyle = haloGrad;
        overlayCtx.lineWidth = r.width * 4.2;
        buildRibbon();
        overlayCtx.stroke();

        // Silky inner airflow core
        const grad = overlayCtx.createLinearGradient(startX, r.y, endX, r.y);
        grad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        grad.addColorStop(0.35, `rgba(${sr}, ${sg}, ${sb}, ${(alpha * 0.72).toFixed(3)})`);
        grad.addColorStop(0.82, `rgba(${sr}, ${sg}, ${sb}, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        overlayCtx.strokeStyle = grad;
        overlayCtx.lineWidth = Math.max(0.9, r.width * 0.85);
        buildRibbon();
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

  const fallbackBg = getBreezySkyPalette(timeOfDay).fallbackGradient;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      style={{ background: fallbackBg }}
      aria-hidden="true"
      data-testid="breezy-stage"
    >
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="breezy-webgl-canvas"
      />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="breezy-overlay-canvas"
      />
    </div>
  );
}

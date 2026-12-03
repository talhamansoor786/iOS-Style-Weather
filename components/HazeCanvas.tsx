'use client';

import React, { useEffect, useRef } from 'react';
import type { RGBTuple, StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  HazeSkyPalette,
  HazeVeil,
  computeHazePulseEnvelope,
  generateHazeVeils,
  getHazePreset,
  getHazeSkyPalette,
  stepHazeVeil,
} from '@/lib/hazeEngine';

export interface HazeCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  manualPulseTrigger: number;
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
 * Volumetric Apple iOS Weather Haze Shader:
 * Renders a sunlit dry atmospheric inversion shelf, wide Mie-scattered golden solar
 * aureole with subtle concentric halation, and slow luminous photochemical haze bands.
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uHazeOpacity;
  uniform float uInversionHeight;
  uniform float uPulse;
  uniform float uAureoleStrength;
  uniform vec2 uSunPos;
  uniform vec3 uZenith;
  uniform vec3 uMidHaze;
  uniform vec3 uHorizonInversion;
  uniform vec3 uVeilTint;
  uniform vec3 uAureoleColor;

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
    mat2 rot = mat2(0.84, 0.54, -0.54, 0.84);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.01 + vec2(7.3, 4.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // 1. Base dry-inversion sky gradient (washed pale sky zenith into warm luminous horizon)
    float invEdge = clamp(uInversionHeight + uPulse * 0.10, 0.25, 0.78);
    vec3 col = mix(uHorizonInversion, uMidHaze, smoothstep(0.0, invEdge, uv.y));
    col = mix(col, uZenith, smoothstep(invEdge * 0.72, 1.0, uv.y));

    // Aspect-corrected vector from veiled sun/moon
    vec2 sunDelta = (uv - uSunPos) * vec2(aspect, 1.0);
    float sunDist = length(sunDelta);

    // 2. Smooth dry photochemical haze strata & subtle vertical thermal shimmer
    float drift = uTime * 0.08 + uPulse * 0.18;
    float shimmer = sin(uv.x * 6.0 - uTime * 0.9) * 0.008 * (1.0 - uv.y);

    vec2 pInversion = vec2(uv.x * aspect * 0.48 - drift * 0.65, (uv.y + shimmer) * 3.6);
    float hazeA = fbm(pInversion + vec2(2.3, 1.1));
    float hazeB = fbm(vec2(uv.x * aspect * 0.72 - drift * 1.15, (uv.y - shimmer) * 5.2) + vec2(hazeA * 0.55, 4.2));

    // 3. Broad golden Mie-scattered solar aureole + subtle Cirrostratus 22-degree optical ice halo
    float broadHalo = exp(-sunDist * 1.45) * (0.34 + 0.16 * uPulse);
    float midCorona = exp(-sunDist * 4.2) * (0.36 + 0.20 * uPulse);
    float veiledCore = exp(-sunDist * 11.5) * (0.34 + 0.14 * uPulse) * (1.0 - uHazeOpacity * 0.32);
    float innerRing = exp(-pow((sunDist - 0.14) * 16.0, 2.0)) * 0.08 * (1.0 + uPulse * 0.5);
    col += uAureoleColor * (broadHalo + midCorona + veiledCore + innerRing) * uAureoleStrength;

    // Authentic 22° Cirrostratus ice-crystal optical halo (faint warm inner rim -> cool outer ice tint)
    float halo22 = exp(-pow((sunDist - 0.25) * 19.0, 2.0)) * smoothstep(0.18, 0.55, uv.y) * uAureoleStrength;
    vec3 halo22Col = mix(vec3(1.0, 0.84, 0.72), vec3(0.86, 0.95, 1.0), smoothstep(0.22, 0.28, sunDist));
    col += halo22Col * halo22 * (0.14 + uPulse * 0.09);

    // 4. Distinct glowing horizontal inversion shelf (trapped golden basin haze) + smooth Altostratus mid-sheet
    float shelfBand = exp(-pow((uv.y - (invEdge * 0.62)) * 3.4, 2.0));
    float shelfNoise = smoothstep(0.24, 0.80, hazeA);
    col = mix(col, uVeilTint, clamp(shelfBand * (0.28 + 0.34 * uHazeOpacity + 0.22 * uPulse) * (0.45 + 0.55 * shelfNoise), 0.0, 0.72));

    // 5. High-altitude milky fibrous Cirrostratus veil & translucent Altostratus layer
    float csVeil = fbm(vec2(uv.x * aspect * 0.95 - drift * 0.55, uv.y * 4.4) + vec2(hazeA * 0.6, 1.9));
    float csMask = smoothstep(0.32, 0.82, csVeil) * smoothstep(0.36, 0.82, uv.y) * (0.24 + 0.22 * uHazeOpacity);
    col = mix(col, mix(uVeilTint, vec3(0.96, 0.96, 0.98), 0.32), clamp(csMask * 0.58, 0.0, 0.60));

    float wispMask = smoothstep(0.32, 0.82, hazeB) * (0.18 + 0.24 * uHazeOpacity + 0.16 * uPulse);
    float lowerBias = mix(1.0, 0.30, smoothstep(0.15, 0.95, uv.y));
    col = mix(col, mix(uHorizonInversion, uVeilTint, 0.6), clamp(wispMask * lowerBias * 0.52, 0.0, 0.58));

    // Gentle top framing for clean white hero readability
    float topDepth = smoothstep(0.58, 1.0, uv.y) * 0.12;
    col *= (1.0 - topDepth);

    // Subtle filmic anti-banding dither
    col += (hash(gl_FragCoord.xy + fract(uTime * 3.1) * 17.0) - 0.5) * 0.005;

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

export function HazeCanvas({
  timeOfDay,
  intensity,
  manualPulseTrigger,
  onGpuDetected,
}: HazeCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const onGpuDetectedRef = useRef(onGpuDetected);
  const pulseTriggerFnRef = useRef<(() => void) | null>(null);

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
    if (manualPulseTrigger > 0) {
      pulseTriggerFnRef.current?.();
    }
  }, [manualPulseTrigger]);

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
    let uHazeOpacity: WebGLUniformLocation | null = null;
    let uInversionHeight: WebGLUniformLocation | null = null;
    let uPulse: WebGLUniformLocation | null = null;
    let uAureoleStrength: WebGLUniformLocation | null = null;
    let uSunPos: WebGLUniformLocation | null = null;
    let uZenith: WebGLUniformLocation | null = null;
    let uMidHaze: WebGLUniformLocation | null = null;
    let uHorizonInversion: WebGLUniformLocation | null = null;
    let uVeilTint: WebGLUniformLocation | null = null;
    let uAureoleColor: WebGLUniformLocation | null = null;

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
      uHazeOpacity = gl.getUniformLocation(program, 'uHazeOpacity');
      uInversionHeight = gl.getUniformLocation(program, 'uInversionHeight');
      uPulse = gl.getUniformLocation(program, 'uPulse');
      uAureoleStrength = gl.getUniformLocation(program, 'uAureoleStrength');
      uSunPos = gl.getUniformLocation(program, 'uSunPos');
      uZenith = gl.getUniformLocation(program, 'uZenith');
      uMidHaze = gl.getUniformLocation(program, 'uMidHaze');
      uHorizonInversion = gl.getUniformLocation(program, 'uHorizonInversion');
      uVeilTint = gl.getUniformLocation(program, 'uVeilTint');
      uAureoleColor = gl.getUniformLocation(program, 'uAureoleColor');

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
    let veils: HazeVeil[] = generateHazeVeils(20, width, height, 6421);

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

      veils = generateHazeVeils(20, width, height, 6421);
    };

    resize();
    window.addEventListener('resize', resize);

    const initPal = getHazeSkyPalette(timeOfDayRef.current);
    const initPreset = getHazePreset(intensityRef.current);
    const curState: HazeSkyPalette & { hazeOpacity: number; inversionHeight: number } = {
      zenith: [...initPal.zenith],
      midHaze: [...initPal.midHaze],
      horizonInversion: [...initPal.horizonInversion],
      veilTint: [...initPal.veilTint],
      aureoleColor: [...initPal.aureoleColor],
      sunPos: [...initPal.sunPos],
      aureoleStrength: initPal.aureoleStrength,
      fallbackGradient: initPal.fallbackGradient,
      hazeOpacity: initPreset.hazeOpacity,
      inversionHeight: initPreset.inversionHeight,
    };

    let simTime = 6.2;
    let lastNow = performance.now();
    let pulseElapsed = 10;
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;

    pulseTriggerFnRef.current = () => {
      pulseElapsed = 0;
    };

    const drawFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.06, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;
      const dt = reducedMotion ? 0 : rawDt;
      const preset = getHazePreset(intensityRef.current);
      simTime += dt * preset.shimmerSpeed;

      const targetPal = getHazeSkyPalette(timeOfDayRef.current);
      const blend = Math.min(1, rawDt * 3.4);
      curState.zenith = lerpRgb(curState.zenith, targetPal.zenith, blend);
      curState.midHaze = lerpRgb(curState.midHaze, targetPal.midHaze, blend);
      curState.horizonInversion = lerpRgb(curState.horizonInversion, targetPal.horizonInversion, blend);
      curState.veilTint = lerpRgb(curState.veilTint, targetPal.veilTint, blend);
      curState.aureoleColor = lerpRgb(curState.aureoleColor, targetPal.aureoleColor, blend);
      curState.sunPos = [
        lerp(curState.sunPos[0], targetPal.sunPos[0], blend),
        lerp(curState.sunPos[1], targetPal.sunPos[1], blend),
      ];
      curState.aureoleStrength = lerp(curState.aureoleStrength, targetPal.aureoleStrength, blend);
      curState.hazeOpacity = lerp(curState.hazeOpacity, preset.hazeOpacity, blend);
      curState.inversionHeight = lerp(curState.inversionHeight, preset.inversionHeight, blend);

      if (!reducedMotion) {
        pulseElapsed += rawDt;
      }
      const pulse = computeHazePulseEnvelope(pulseElapsed);

      // 1. WebGL Atmospheric Haze & Mie Solar Aureole
      if (gl && glReady && program) {
        gl.useProgram(program);
        gl.uniform2f(uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, simTime);
        gl.uniform1f(uHazeOpacity, curState.hazeOpacity);
        gl.uniform1f(uInversionHeight, curState.inversionHeight);
        gl.uniform1f(uPulse, pulse);
        gl.uniform1f(uAureoleStrength, curState.aureoleStrength);
        gl.uniform2f(uSunPos, curState.sunPos[0], curState.sunPos[1]);
        gl.uniform3f(uZenith, curState.zenith[0], curState.zenith[1], curState.zenith[2]);
        gl.uniform3f(uMidHaze, curState.midHaze[0], curState.midHaze[1], curState.midHaze[2]);
        gl.uniform3f(
          uHorizonInversion,
          curState.horizonInversion[0],
          curState.horizonInversion[1],
          curState.horizonInversion[2]
        );
        gl.uniform3f(uVeilTint, curState.veilTint[0], curState.veilTint[1], curState.veilTint[2]);
        gl.uniform3f(
          uAureoleColor,
          curState.aureoleColor[0],
          curState.aureoleColor[1],
          curState.aureoleColor[2]
        );
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. 2D Luminous Dry-Inversion Veils & Subtle Golden Sun Ray Bloom
      overlayCtx.clearRect(0, 0, width, height);

      const vR = Math.round(curState.veilTint[0] * 255);
      const vG = Math.round(curState.veilTint[1] * 255);
      const vB = Math.round(curState.veilTint[2] * 255);
      const aR = Math.round(curState.aureoleColor[0] * 255);
      const aG = Math.round(curState.aureoleColor[1] * 255);
      const aB = Math.round(curState.aureoleColor[2] * 255);

      // Soft atmospheric solar haze bloom overlay in upper-right
      const sunX = curState.sunPos[0] * width;
      const sunY = (1 - curState.sunPos[1]) * height;
      const bloomR = Math.min(width, height) * (0.42 + pulse * 0.14);
      const bloomGrad = overlayCtx.createRadialGradient(sunX, sunY, bloomR * 0.04, sunX, sunY, bloomR);
      const bloomAlpha = (0.16 + pulse * 0.14) * curState.aureoleStrength;
      bloomGrad.addColorStop(0, `rgba(${aR}, ${aG}, ${aB}, ${bloomAlpha.toFixed(3)})`);
      bloomGrad.addColorStop(0.45, `rgba(${vR}, ${vG}, ${vB}, ${(bloomAlpha * 0.42).toFixed(3)})`);
      bloomGrad.addColorStop(1, `rgba(${vR}, ${vG}, ${vB}, 0)`);
      overlayCtx.fillStyle = bloomGrad;
      overlayCtx.fillRect(0, 0, width, height);

      // Drifting sunlit photochemical haze strata
      const activeVeils = Math.min(veils.length, preset.veilCount);
      const speedMult = preset.shimmerSpeed * (1 + pulse * 0.8);
      for (let i = 0; i < activeVeils; i++) {
        const v = veils[i];
        if (!reducedMotion) {
          stepHazeVeil(v, rawDt, speedMult, simTime, width);
        }
        const alpha = Math.min(0.16, v.alpha * (0.7 + curState.hazeOpacity * 0.65 + pulse * 0.65));
        overlayCtx.save();
        overlayCtx.translate(v.x, v.y);
        overlayCtx.scale(1, v.ry / v.rx);
        const g = overlayCtx.createRadialGradient(0, 0, v.rx * 0.05, 0, 0, v.rx);
        g.addColorStop(0, `rgba(${vR}, ${vG}, ${vB}, ${alpha.toFixed(3)})`);
        g.addColorStop(0.6, `rgba(${vR}, ${vG}, ${vB}, ${(alpha * 0.4).toFixed(3)})`);
        g.addColorStop(1, `rgba(${vR}, ${vG}, ${vB}, 0)`);
        overlayCtx.fillStyle = g;
        overlayCtx.beginPath();
        overlayCtx.arc(0, 0, v.rx, 0, Math.PI * 2);
        overlayCtx.fill();
        overlayCtx.restore();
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

  const fallbackBg = getHazeSkyPalette(timeOfDay).fallbackGradient;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      style={{ background: fallbackBg }}
      aria-hidden="true"
      data-testid="haze-stage"
    >
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="haze-webgl-canvas"
      />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="haze-overlay-canvas"
      />
    </div>
  );
}

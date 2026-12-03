'use client';

import React, { useEffect, useRef } from 'react';
import type { RGBTuple, StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  AshFleck,
  SmokeWisp,
  SmokySkyPalette,
  computeSmokePlumeEnvelope,
  generateAshFlecks,
  generateSmokeWisps,
  getSmokyPreset,
  getSmokySkyPalette,
  stepAshFleck,
  stepSmokeWisp,
} from '@/lib/smokyEngine';

export interface SmokyCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  manualPlumeTrigger: number;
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
 * Volumetric Wildfire Smoke Shader:
 * Renders heavy billowing charcoal-sepia smoke plumes with turbulent domain-warped
 * curling eddies, warm copper rim absorption, and an eerie smoke-filtered burnt-orange sun.
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uSmokeOpacity;
  uniform float uPlumeSurge;
  uniform float uSunStrength;
  uniform vec2 uSunPos;
  uniform vec3 uZenith;
  uniform vec3 uMidSmoke;
  uniform vec3 uHorizonGlow;
  uniform vec3 uPlumeDark;
  uniform vec3 uPlumeLit;
  uniform vec3 uSunDiscColor;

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
    mat2 rot = mat2(0.78, 0.62, -0.62, 0.78);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(11.3, 6.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // 1. Base smoky atmospheric gradient
    vec3 col = mix(uHorizonGlow, uMidSmoke, smoothstep(0.0, 0.54, uv.y));
    col = mix(col, uZenith, smoothstep(0.45, 1.0, uv.y));

    vec2 sunDelta = (uv - uSunPos) * vec2(aspect, 1.0);
    float sunDist = length(sunDelta);

    // 2. Heavy billowing turbulent smoke plumes (rising & curling diagonally)
    float drift = uTime * 0.14 + uPlumeSurge * 0.25;
    vec2 pBase = vec2(uv.x * aspect * 0.75 - drift * 0.7, uv.y * 1.45 - drift * 0.18);
    float qx = fbm(pBase + vec2(1.7, 5.2));
    float qy = fbm(pBase + vec2(6.4, 2.1));
    float plumeMain = fbm(pBase + vec2(qx * 1.15, qy * 0.95));

    vec2 pDetail = vec2(uv.x * aspect * 1.35 - drift * 1.25, uv.y * 2.35 - drift * 0.26);
    float plumeFine = fbm(pDetail + vec2(plumeMain * 0.85, qx * 0.55));

    // 3. Eerie smoke-filtered burnt-orange / copper sun disc (distinctive wildfire optical signature)
    float disc = smoothstep(0.056, 0.022, sunDist) * (0.72 - uSmokeOpacity * 0.24 - uPlumeSurge * 0.26);
    float copperHalo = exp(-sunDist * 4.2) * 0.44 + exp(-sunDist * 1.8) * 0.24;
    float smokeEclipse = 1.0 - (0.52 * uSmokeOpacity + 0.34 * uPlumeSurge) * smoothstep(0.32, 0.76, plumeMain);
    col += uSunDiscColor * (disc + copperHalo) * uSunStrength * clamp(smokeEclipse, 0.22, 1.0);

    // 4. Composite dense dark-ash underside + copper-tinted sunlit plume ridges
    float smokeDensity = smoothstep(0.24, 0.82, plumeMain * 0.65 + plumeFine * 0.35);
    float rimLight = smoothstep(0.35, 0.72, plumeFine) * exp(-sunDist * 1.7) * uSunStrength;
    vec3 plumeCol = mix(uPlumeDark, uMidSmoke, smoothstep(0.25, 0.80, plumeFine));
    plumeCol = mix(plumeCol, uPlumeLit, clamp(rimLight * 0.85 + (1.0 - uv.y) * 0.28, 0.0, 0.82));

    float layerAlpha = clamp(smokeDensity * (0.48 + 0.36 * uSmokeOpacity + 0.26 * uPlumeSurge), 0.0, 0.88);
    col = mix(col, plumeCol, layerAlpha);

    // 5. Lower smoldering smoky horizon haze bank
    float lowMask = pow(1.0 - smoothstep(0.0, 0.52 + uPlumeSurge * 0.16, uv.y), 1.55);
    col = mix(col, mix(uHorizonGlow, uPlumeDark, 0.35 + 0.25 * uPlumeSurge), lowMask * (0.38 + 0.26 * uSmokeOpacity));

    // Subtle upper framing so crisp white text stays effortless to read
    col *= (1.0 - smoothstep(0.62, 1.0, uv.y) * 0.14);
    col += (hash(gl_FragCoord.xy + fract(uTime * 4.1) * 23.0) - 0.5) * 0.0055;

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

export function SmokyCanvas({
  timeOfDay,
  intensity,
  manualPlumeTrigger,
  onGpuDetected,
}: SmokyCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const onGpuDetectedRef = useRef(onGpuDetected);
  const plumeTriggerFnRef = useRef<(() => void) | null>(null);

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
    if (manualPlumeTrigger > 0) {
      plumeTriggerFnRef.current?.();
    }
  }, [manualPlumeTrigger]);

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
    let uSmokeOpacity: WebGLUniformLocation | null = null;
    let uPlumeSurge: WebGLUniformLocation | null = null;
    let uSunStrength: WebGLUniformLocation | null = null;
    let uSunPos: WebGLUniformLocation | null = null;
    let uZenith: WebGLUniformLocation | null = null;
    let uMidSmoke: WebGLUniformLocation | null = null;
    let uHorizonGlow: WebGLUniformLocation | null = null;
    let uPlumeDark: WebGLUniformLocation | null = null;
    let uPlumeLit: WebGLUniformLocation | null = null;
    let uSunDiscColor: WebGLUniformLocation | null = null;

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
      uSmokeOpacity = gl.getUniformLocation(program, 'uSmokeOpacity');
      uPlumeSurge = gl.getUniformLocation(program, 'uPlumeSurge');
      uSunStrength = gl.getUniformLocation(program, 'uSunStrength');
      uSunPos = gl.getUniformLocation(program, 'uSunPos');
      uZenith = gl.getUniformLocation(program, 'uZenith');
      uMidSmoke = gl.getUniformLocation(program, 'uMidSmoke');
      uHorizonGlow = gl.getUniformLocation(program, 'uHorizonGlow');
      uPlumeDark = gl.getUniformLocation(program, 'uPlumeDark');
      uPlumeLit = gl.getUniformLocation(program, 'uPlumeLit');
      uSunDiscColor = gl.getUniformLocation(program, 'uSunDiscColor');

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
    let wisps: SmokeWisp[] = generateSmokeWisps(24, width, height, 7719);
    let flecks: AshFleck[] = generateAshFlecks(44, width, height, 9103);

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

      wisps = generateSmokeWisps(24, width, height, 7719);
      flecks = generateAshFlecks(44, width, height, 9103);
    };

    resize();
    window.addEventListener('resize', resize);

    const initPal = getSmokySkyPalette(timeOfDayRef.current);
    const initPreset = getSmokyPreset(intensityRef.current);
    const curState: SmokySkyPalette & { smokeOpacity: number } = {
      zenith: [...initPal.zenith],
      midSmoke: [...initPal.midSmoke],
      horizonGlow: [...initPal.horizonGlow],
      plumeDark: [...initPal.plumeDark],
      plumeLit: [...initPal.plumeLit],
      sunDiscColor: [...initPal.sunDiscColor],
      sunPos: [...initPal.sunPos],
      sunStrength: initPal.sunStrength,
      fallbackGradient: initPal.fallbackGradient,
      smokeOpacity: initPreset.smokeOpacity,
    };

    let simTime = 5.5;
    let lastNow = performance.now();
    let plumeElapsed = 10;
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;

    plumeTriggerFnRef.current = () => {
      plumeElapsed = 0;
    };

    const drawFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.06, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;
      const dt = reducedMotion ? 0 : rawDt;
      const preset = getSmokyPreset(intensityRef.current);
      simTime += dt * preset.driftSpeed;

      const targetPal = getSmokySkyPalette(timeOfDayRef.current);
      const blend = Math.min(1, rawDt * 3.4);
      curState.zenith = lerpRgb(curState.zenith, targetPal.zenith, blend);
      curState.midSmoke = lerpRgb(curState.midSmoke, targetPal.midSmoke, blend);
      curState.horizonGlow = lerpRgb(curState.horizonGlow, targetPal.horizonGlow, blend);
      curState.plumeDark = lerpRgb(curState.plumeDark, targetPal.plumeDark, blend);
      curState.plumeLit = lerpRgb(curState.plumeLit, targetPal.plumeLit, blend);
      curState.sunDiscColor = lerpRgb(curState.sunDiscColor, targetPal.sunDiscColor, blend);
      curState.sunPos = [
        lerp(curState.sunPos[0], targetPal.sunPos[0], blend),
        lerp(curState.sunPos[1], targetPal.sunPos[1], blend),
      ];
      curState.sunStrength = lerp(curState.sunStrength, targetPal.sunStrength, blend);
      curState.smokeOpacity = lerp(curState.smokeOpacity, preset.smokeOpacity, blend);

      if (!reducedMotion) {
        plumeElapsed += rawDt;
      }
      const plumeSurge = computeSmokePlumeEnvelope(plumeElapsed);

      if (gl && glReady && program) {
        gl.useProgram(program);
        gl.uniform2f(uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, simTime);
        gl.uniform1f(uSmokeOpacity, curState.smokeOpacity);
        gl.uniform1f(uPlumeSurge, plumeSurge);
        gl.uniform1f(uSunStrength, curState.sunStrength);
        gl.uniform2f(uSunPos, curState.sunPos[0], curState.sunPos[1]);
        gl.uniform3f(uZenith, curState.zenith[0], curState.zenith[1], curState.zenith[2]);
        gl.uniform3f(uMidSmoke, curState.midSmoke[0], curState.midSmoke[1], curState.midSmoke[2]);
        gl.uniform3f(
          uHorizonGlow,
          curState.horizonGlow[0],
          curState.horizonGlow[1],
          curState.horizonGlow[2]
        );
        gl.uniform3f(uPlumeDark, curState.plumeDark[0], curState.plumeDark[1], curState.plumeDark[2]);
        gl.uniform3f(uPlumeLit, curState.plumeLit[0], curState.plumeLit[1], curState.plumeLit[2]);
        gl.uniform3f(
          uSunDiscColor,
          curState.sunDiscColor[0],
          curState.sunDiscColor[1],
          curState.sunDiscColor[2]
        );
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. 2D Foreground Rolling Smoke Plumes & Delicate Tumbling Ash Flecks
      overlayCtx.clearRect(0, 0, width, height);

      const dkR = Math.round(curState.plumeDark[0] * 255);
      const dkG = Math.round(curState.plumeDark[1] * 255);
      const dkB = Math.round(curState.plumeDark[2] * 255);
      const ltR = Math.round(curState.plumeLit[0] * 255);
      const ltG = Math.round(curState.plumeLit[1] * 255);
      const ltB = Math.round(curState.plumeLit[2] * 255);

      const activeWisps = Math.min(wisps.length, preset.wispCount);
      const speedMult = preset.driftSpeed * (1 + plumeSurge * 1.1);

      for (let i = 0; i < activeWisps; i++) {
        const w = wisps[i];
        if (!reducedMotion) {
          stepSmokeWisp(w, rawDt, speedMult, simTime, width);
        }
        const alpha = Math.min(0.32, w.alpha * (0.7 + curState.smokeOpacity * 0.65 + plumeSurge * 0.72));
        const r = w.isDark ? dkR : ltR;
        const gCh = w.isDark ? dkG : ltG;
        const bCh = w.isDark ? dkB : ltB;

        overlayCtx.save();
        overlayCtx.translate(w.x, w.y);
        overlayCtx.scale(1, w.ry / w.rx);
        const grad = overlayCtx.createRadialGradient(0, 0, w.rx * 0.08, 0, 0, w.rx);
        grad.addColorStop(0, `rgba(${r}, ${gCh}, ${bCh}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.58, `rgba(${r}, ${gCh}, ${bCh}, ${(alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${gCh}, ${bCh}, 0)`);
        overlayCtx.fillStyle = grad;
        overlayCtx.beginPath();
        overlayCtx.arc(0, 0, w.rx, 0, Math.PI * 2);
        overlayCtx.fill();
        overlayCtx.restore();
      }

      // Sparse delicate drifting pale-gray ash flakes (elongated tumbling tiny flakes)
      const activeAsh = Math.min(
        flecks.length,
        isSoftwareGl ? Math.floor(preset.ashCount * 0.6) : preset.ashCount
      );
      for (let i = 0; i < activeAsh; i++) {
        const f = flecks[i];
        if (!reducedMotion) {
          stepAshFleck(f, rawDt, speedMult, simTime, width, height);
        }
        const a = f.alpha * (0.6 + curState.smokeOpacity * 0.55 + plumeSurge * 0.4);
        overlayCtx.save();
        overlayCtx.translate(f.x, f.y);
        overlayCtx.rotate(simTime * f.spin + f.phase);
        overlayCtx.fillStyle = `rgba(218, 210, 202, ${a.toFixed(3)})`;
        overlayCtx.beginPath();
        overlayCtx.ellipse(0, 0, f.size * 1.35, f.size * 0.55, 0, 0, Math.PI * 2);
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

  const fallbackBg = getSmokySkyPalette(timeOfDay).fallbackGradient;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      style={{ background: fallbackBg }}
      aria-hidden="true"
      data-testid="smoky-stage"
    >
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="smoky-webgl-canvas"
      />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="smoky-overlay-canvas"
      />
    </div>
  );
}

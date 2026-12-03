'use client';

import React, { useEffect, useRef } from 'react';
import type { RGBTuple, StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import { StarSpec, generateStarfield } from '@/lib/clearEngine';
import {
  CloudWisp,
  CloudySkyPalette,
  computeCloudBreakEnvelope,
  generateCloudWisps,
  getCloudyPreset,
  getCloudySkyPalette,
  stepCloudWisp,
} from '@/lib/cloudyEngine';

export interface CloudySkyCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  manualBreakTrigger: number;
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
 * Volumetric Apple iOS Weather Cloudy Sky Shader:
 * Combines 3 parallax cloud decks (high altostratus veil, sculpted directional-lit
 * stratocumulus billows with forward-scattered silver linings, and soft near wisps)
 * plus crepuscular light shafts during Partly Cloudy / Cloud Break openings.
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uCloudCover;
  uniform float uCloudDepth;
  uniform float uCloudBreak;
  uniform float uCelestialStrength;
  uniform float uRayStrength;
  uniform vec2 uCelestialPos;
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uCloudLight;
  uniform vec3 uCloudMid;
  uniform vec3 uCloudShadow;
  uniform vec3 uCelestialColor;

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
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(11.3, 6.7);
      a *= 0.5;
    }
    return v;
  }

  float fbmFast(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.05 + vec2(9.1, 4.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // 1. Base atmospheric sky gradient behind cloud breaks
    vec3 sky = mix(uHorizon, uMidSky, smoothstep(0.0, 0.52, uv.y));
    sky = mix(sky, uZenith, smoothstep(0.42, 1.0, uv.y));

    // Aspect-corrected vector from celestial body (sun in day/dusk, moon at night)
    vec2 celDelta = (uv - uCelestialPos) * vec2(aspect, 1.0);
    float celDist = length(celDelta);
    vec2 lightDir = normalize(uCelestialPos - uv + vec2(0.0001));

    // Organic parting window around the celestial position during "Cloud Break"
    float breakCone = exp(-celDist * 2.35) * uCloudBreak;
    float effectiveCover = clamp(uCloudCover - breakCone * 0.42, 0.22, 0.98);

    // Subtle soft celestial glow in open sky gaps
    float skyHalo = exp(-celDist * 2.8) * 0.34 + exp(-celDist * 8.5) * 0.38;
    sky += uCelestialColor * skyHalo * uCelestialStrength * (1.12 - effectiveCover * 0.52 + uCloudBreak * 0.48);

    // 2. Perspective-curved sky coordinate plane (clouds appear denser/wider near horizon, loftier overhead)
    float persp = 1.0 / (0.36 + uv.y * 0.85);
    vec2 pSky = vec2((uv.x - 0.5) * aspect * persp * 1.15, persp * 1.05);

    // Meteorological genus weights across Partly (Cumulus+Altocumulus) -> Mostly (Stratocumulus+Altostratus) -> Overcast (Stratus+Stratocumulus)
    float isPartly = 1.0 - smoothstep(0.46, 0.66, uCloudCover);
    float isOvercast = smoothstep(0.78, 0.92, uCloudCover);

    // 3. Layer A: High silky Altostratus sheet (Mostly) + banded Altocumulus mackerel rows (Partly)
    vec2 pHigh = pSky * vec2(0.72, 0.95) + vec2(uTime * 0.032, uTime * 0.006);
    float highField = fbmFast(pHigh + vec2(2.3, 1.1));
    float acWave = 0.5 + 0.5 * sin(pHigh.y * 6.8 + pHigh.x * 1.4 + highField * 3.8);
    float highShaped = mix(highField, highField * (0.48 + 0.52 * acWave), isPartly * 0.85);
    float highMask = smoothstep(0.56 - effectiveCover * 0.32, 0.88 - effectiveCover * 0.16, highShaped);
    vec3 highColor = mix(uCloudMid, uCloudLight, 0.55 + 0.35 * exp(-celDist * 2.0));
    sky = mix(sky, highColor, highMask * (0.36 + effectiveCover * 0.26));

    // 4. Layer B: Main sculpted Cumulus (Partly flat-bottomed domes) -> Stratocumulus (Mostly honeycomb) -> Stratus (Overcast flat deck)
    vec2 pMid = vec2(uv.x * aspect * 1.42 - uTime * 0.055, uv.y * 2.15 + uTime * 0.008);
    float warp = fbmFast(pMid * 0.85 + vec2(4.1, -uTime * 0.015));
    vec2 pMidWarped = pMid + vec2(warp * 0.42, warp * 0.24);
    float rawMid = fbm(pMidWarped);

    // Flat stratus smoothing on Overcast
    float flatStratus = fbmFast(vec2(uv.x * aspect * 0.82 - uTime * 0.04, uv.y * 5.2) + vec2(warp * 0.22, 0.0));
    float shapedMid = mix(rawMid, flatStratus, isOvercast * 0.58);

    // Flat condensation base clip for fair-weather Cumulus on Partly Cloudy
    float cumBaseLine = 0.26 + 0.03 * sin(uv.x * 5.0 - uTime * 0.05);
    float cumFlatClip = mix(1.0, smoothstep(cumBaseLine - 0.015, cumBaseLine + 0.055, uv.y), isPartly * 0.82);

    float covThresh = mix(0.58, 0.24, effectiveCover);
    float midDensity = smoothstep(covThresh, covThresh + 0.36, shapedMid) * cumFlatClip;

    // Directional light sample stepped toward sun/moon for genuine volumetric self-shadowing & bright crests
    vec2 shadowStep = vec2(lightDir.x * 0.11, lightDir.y * 0.11 + 0.045);
    float lightSample = fbm(pMidWarped + shadowStep);
    float sunLit = clamp((rawMid - lightSample) * 2.85 + 0.54, 0.0, 1.0);
    // Brighter crevices between Stratocumulus rolls on Mostly Cloudy
    float scCreviceBoost = (1.0 - isPartly) * (1.0 - isOvercast) * smoothstep(0.32, 0.68, 1.0 - rawMid) * 0.22;
    sunLit = clamp(mix(sunLit, 0.52 + (flatStratus - 0.5) * 0.45, isOvercast * 0.55) + scCreviceBoost, 0.0, 1.0);

    // Henyey-Greenstein-inspired forward scattering silver lining along thin cloud edges near sun/moon
    float edgeTranslucency = smoothstep(0.05, 0.55, midDensity) * (1.0 - smoothstep(0.55, 0.95, midDensity));
    float silverLining = edgeTranslucency * exp(-celDist * 2.65) * uCelestialStrength * (1.05 + uCloudBreak * 0.65);

    // Volumetric 3-stop shading: deep slate belly -> pearl body -> sunlit silver/rose crest
    vec3 midCloudCol = mix(uCloudShadow, uCloudMid, smoothstep(0.15, 0.72, sunLit));
    midCloudCol = mix(midCloudCol, uCloudLight, smoothstep(0.52, 0.96, sunLit) * (0.85 - uCloudDepth * 0.25));
    midCloudCol += uCelestialColor * (silverLining * 0.68 + exp(-celDist * 3.8) * (1.0 - midDensity * 0.45) * 0.24 * uCelestialStrength);

    float midVertical = smoothstep(0.0, 0.22, uv.y);
    sky = mix(sky, midCloudCol, clamp(midDensity * (0.68 + 0.28 * uCloudDepth) * (0.65 + 0.35 * midVertical), 0.0, 0.95));

    // 5. Layer C: Near soft drifting cumulus / stratocumulus billows for layered parallax depth
    vec2 pNear = vec2(uv.x * aspect * 0.92 - uTime * 0.095, uv.y * 1.55 - 0.15);
    float nearRaw = fbmFast(pNear + vec2(warp * 0.28, 7.2));
    float nearThresh = mix(0.66, 0.36, effectiveCover);
    float nearDensity = smoothstep(nearThresh, nearThresh + 0.34, nearRaw) * mix(1.0, smoothstep(0.22, 0.30, uv.y), isPartly * 0.75);
    float nearLitSample = fbmFast(pNear + vec2(warp * 0.28, 7.2) + shadowStep * 0.85);
    float nearLit = clamp((nearRaw - nearLitSample) * 2.4 + 0.48, 0.0, 1.0);

    vec3 nearCol = mix(uCloudShadow * 0.95, uCloudLight, smoothstep(0.28, 0.9, nearLit) * 0.78);
    nearCol += uCelestialColor * exp(-celDist * 2.9) * (1.0 - nearDensity * 0.5) * 0.16 * uCelestialStrength;
    sky = mix(sky, nearCol, nearDensity * (0.34 + 0.28 * effectiveCover) * smoothstep(0.05, 0.45, uv.y));

    // 6. Soft Crepuscular Sunbeams / Moonbeams streaming gently through parted cloud gaps
    float rayVisible = clamp((1.0 - effectiveCover) * 0.95 + uCloudBreak * 1.15, 0.0, 1.25) * uRayStrength;
    if (rayVisible > 0.02) {
      vec2 toCel = uv - uCelestialPos;
      float angle = atan(toCel.y, toCel.x * aspect);
      float shafts = sin(angle * 11.0 + uTime * 0.12) * 0.5 + 0.5;
      shafts *= sin(angle * 19.0 - uTime * 0.08 + 1.4) * 0.5 + 0.5;
      float downwardMask = smoothstep(0.18, -0.55, toCel.y); // Stream mostly downward from celestial opening
      float radialFade = exp(-celDist * 1.45) * smoothstep(0.02, 0.18, celDist);
      float rayIntensity = shafts * downwardMask * radialFade * rayVisible * 0.24;
      sky += uCelestialColor * rayIntensity;
    }

    // 7. Soft lower-horizon atmospheric blend & subtle top-edge framing for crisp hero contrast
    float horizonMist = pow(1.0 - smoothstep(0.0, 0.36, uv.y), 2.1) * 0.34;
    sky = mix(sky, uHorizon, horizonMist);

    float topDepth = smoothstep(0.62, 1.0, uv.y) * 0.07;
    sky *= (1.0 - topDepth);

    // Anti-banding micro-dither
    sky += (hash(gl_FragCoord.xy + fract(uTime * 11.0) * 50.0) - 0.5) * 0.008;

    gl_FragColor = vec4(clamp(sky, 0.0, 1.0), 1.0);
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
  return [
    lerp(cur[0], target[0], t),
    lerp(cur[1], target[1], t),
    lerp(cur[2], target[2], t),
  ];
}

export function CloudySkyCanvas({
  timeOfDay,
  intensity,
  manualBreakTrigger,
  onGpuDetected,
}: CloudySkyCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const onGpuDetectedRef = useRef(onGpuDetected);
  const breakTriggerFnRef = useRef<(() => void) | null>(null);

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
    if (manualBreakTrigger > 0) {
      breakTriggerFnRef.current?.();
    }
  }, [manualBreakTrigger]);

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
    let uCloudCover: WebGLUniformLocation | null = null;
    let uCloudDepth: WebGLUniformLocation | null = null;
    let uCloudBreak: WebGLUniformLocation | null = null;
    let uCelestialStrength: WebGLUniformLocation | null = null;
    let uRayStrength: WebGLUniformLocation | null = null;
    let uCelestialPos: WebGLUniformLocation | null = null;
    let uZenith: WebGLUniformLocation | null = null;
    let uMidSky: WebGLUniformLocation | null = null;
    let uHorizon: WebGLUniformLocation | null = null;
    let uCloudLight: WebGLUniformLocation | null = null;
    let uCloudMid: WebGLUniformLocation | null = null;
    let uCloudShadow: WebGLUniformLocation | null = null;
    let uCelestialColor: WebGLUniformLocation | null = null;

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
      uCloudCover = gl.getUniformLocation(program, 'uCloudCover');
      uCloudDepth = gl.getUniformLocation(program, 'uCloudDepth');
      uCloudBreak = gl.getUniformLocation(program, 'uCloudBreak');
      uCelestialStrength = gl.getUniformLocation(program, 'uCelestialStrength');
      uRayStrength = gl.getUniformLocation(program, 'uRayStrength');
      uCelestialPos = gl.getUniformLocation(program, 'uCelestialPos');
      uZenith = gl.getUniformLocation(program, 'uZenith');
      uMidSky = gl.getUniformLocation(program, 'uMidSky');
      uHorizon = gl.getUniformLocation(program, 'uHorizon');
      uCloudLight = gl.getUniformLocation(program, 'uCloudLight');
      uCloudMid = gl.getUniformLocation(program, 'uCloudMid');
      uCloudShadow = gl.getUniformLocation(program, 'uCloudShadow');
      uCelestialColor = gl.getUniformLocation(program, 'uCelestialColor');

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

    const nightStars: StarSpec[] = generateStarfield(58, 6103);
    let wisps: CloudWisp[] = generateCloudWisps(22, width, height, 5821);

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

      wisps = generateCloudWisps(22, width, height, 5821);
    };

    resize();
    window.addEventListener('resize', resize);

    const initPal = getCloudySkyPalette(timeOfDayRef.current);
    const initPreset = getCloudyPreset(intensityRef.current);
    const curState: CloudySkyPalette & {
      cloudCover: number;
      cloudDepth: number;
      nightFactor: number;
    } = {
      zenith: [...initPal.zenith],
      midSky: [...initPal.midSky],
      horizon: [...initPal.horizon],
      cloudLight: [...initPal.cloudLight],
      cloudMid: [...initPal.cloudMid],
      cloudShadow: [...initPal.cloudShadow],
      celestialColor: [...initPal.celestialColor],
      celestialPos: [...initPal.celestialPos],
      celestialStrength: initPal.celestialStrength,
      rayStrength: initPal.rayStrength,
      fallbackGradient: initPal.fallbackGradient,
      cloudCover: initPreset.cloudCover,
      cloudDepth: initPreset.cloudDepth,
      nightFactor: timeOfDayRef.current === 'night' ? 1 : 0,
    };

    let simTime = 11.4; // Non-zero initial phase for rich mid-drift cloud composition on frame 1
    let lastNow = performance.now();
    let breakElapsed = 10;
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;

    breakTriggerFnRef.current = () => {
      breakElapsed = 0;
    };

    const drawFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.06, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;
      const dt = reducedMotion ? 0 : rawDt;
      const preset = getCloudyPreset(intensityRef.current);
      simTime += dt * preset.driftSpeed;

      const tod = timeOfDayRef.current;
      const targetPal = getCloudySkyPalette(tod);

      const blend = Math.min(1, rawDt * 3.4);
      curState.zenith = lerpRgb(curState.zenith, targetPal.zenith, blend);
      curState.midSky = lerpRgb(curState.midSky, targetPal.midSky, blend);
      curState.horizon = lerpRgb(curState.horizon, targetPal.horizon, blend);
      curState.cloudLight = lerpRgb(curState.cloudLight, targetPal.cloudLight, blend);
      curState.cloudMid = lerpRgb(curState.cloudMid, targetPal.cloudMid, blend);
      curState.cloudShadow = lerpRgb(curState.cloudShadow, targetPal.cloudShadow, blend);
      curState.celestialColor = lerpRgb(curState.celestialColor, targetPal.celestialColor, blend);
      curState.celestialPos = [
        lerp(curState.celestialPos[0], targetPal.celestialPos[0], blend),
        lerp(curState.celestialPos[1], targetPal.celestialPos[1], blend),
      ];
      curState.celestialStrength = lerp(curState.celestialStrength, targetPal.celestialStrength, blend);
      curState.rayStrength = lerp(curState.rayStrength, targetPal.rayStrength, blend);
      curState.cloudCover = lerp(curState.cloudCover, preset.cloudCover, blend);
      curState.cloudDepth = lerp(curState.cloudDepth, preset.cloudDepth, blend);
      curState.nightFactor = lerp(curState.nightFactor, tod === 'night' ? 1 : 0, blend);

      if (!reducedMotion) {
        breakElapsed += rawDt;
      }
      const cloudBreak = computeCloudBreakEnvelope(breakElapsed);

      // 1. Render WebGL Volumetric Sculpted Cloud Decks
      if (gl && glReady && program) {
        gl.useProgram(program);
        gl.uniform2f(uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, simTime);
        gl.uniform1f(uCloudCover, curState.cloudCover);
        gl.uniform1f(uCloudDepth, curState.cloudDepth);
        gl.uniform1f(uCloudBreak, cloudBreak);
        gl.uniform1f(uCelestialStrength, curState.celestialStrength);
        gl.uniform1f(uRayStrength, curState.rayStrength);
        gl.uniform2f(uCelestialPos, curState.celestialPos[0], curState.celestialPos[1]);
        gl.uniform3f(uZenith, curState.zenith[0], curState.zenith[1], curState.zenith[2]);
        gl.uniform3f(uMidSky, curState.midSky[0], curState.midSky[1], curState.midSky[2]);
        gl.uniform3f(uHorizon, curState.horizon[0], curState.horizon[1], curState.horizon[2]);
        gl.uniform3f(
          uCloudLight,
          curState.cloudLight[0],
          curState.cloudLight[1],
          curState.cloudLight[2]
        );
        gl.uniform3f(uCloudMid, curState.cloudMid[0], curState.cloudMid[1], curState.cloudMid[2]);
        gl.uniform3f(
          uCloudShadow,
          curState.cloudShadow[0],
          curState.cloudShadow[1],
          curState.cloudShadow[2]
        );
        gl.uniform3f(
          uCelestialColor,
          curState.celestialColor[0],
          curState.celestialColor[1],
          curState.celestialColor[2]
        );
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. Render 2D Night Celestial Details (faint gap stars + softly veiled moon) & Foreground Cloud Wisps
      overlayCtx.clearRect(0, 0, width, height);

      // A. Nighttime faint upper-sky stars peeking only through open cloud gaps (pure circular points)
      const gapStarVis =
        curState.nightFactor * Math.max(0, 1 - curState.cloudCover * 1.04 + cloudBreak * 0.35);
      if (gapStarVis > 0.04) {
        for (let i = 0; i < nightStars.length; i++) {
          const s = nightStars[i];
          if (s.ny > 0.42) continue; // Keep stars subtle and near the upper zenith only
          const pulse = 0.5 + 0.5 * Math.sin(simTime * s.twinkleSpeed + s.twinklePhase);
          const alpha = s.baseAlpha * (0.45 + 0.55 * pulse) * gapStarVis * 0.65;
          if (alpha < 0.03) continue;
          const liveR = s.radius * (0.78 + 0.35 * pulse);
          overlayCtx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          overlayCtx.beginPath();
          overlayCtx.arc(s.nx * width, s.ny * height, liveR, 0, Math.PI * 2);
          overlayCtx.fill();
        }
      }

      // B. Softly veiled Nocturnal Moon behind drifting clouds (with subtle lunar maria markings)
      const moonVis =
        curState.nightFactor * Math.max(0.08, 0.82 - curState.cloudCover * 0.58 + cloudBreak * 0.45);
      if (moonVis > 0.05) {
        const mx = curState.celestialPos[0] * width;
        const my = (1 - curState.celestialPos[1]) * height;
        const moonR = Math.max(18, Math.min(26, Math.min(width, height) * 0.026));

        overlayCtx.save();
        overlayCtx.globalAlpha = Math.min(0.92, moonVis);

        // Diffused misty cloud-veiled lunar halo
        const halo = overlayCtx.createRadialGradient(mx, my, moonR * 0.4, mx, my, moonR * 4.4);
        halo.addColorStop(0, 'rgba(218, 232, 252, 0.32)');
        halo.addColorStop(0.42, 'rgba(154, 184, 224, 0.12)');
        halo.addColorStop(1, 'rgba(110, 145, 195, 0)');
        overlayCtx.fillStyle = halo;
        overlayCtx.beginPath();
        overlayCtx.arc(mx, my, moonR * 4.4, 0, Math.PI * 2);
        overlayCtx.fill();

        // Soft full/gibbous lunar disc gently diffused by thin cloud veil
        const discGrad = overlayCtx.createRadialGradient(
          mx - moonR * 0.15,
          my - moonR * 0.15,
          moonR * 0.1,
          mx,
          my,
          moonR
        );
        discGrad.addColorStop(0, 'rgba(246, 250, 255, 0.94)');
        discGrad.addColorStop(0.75, 'rgba(214, 226, 244, 0.84)');
        discGrad.addColorStop(1, 'rgba(182, 200, 224, 0.55)');
        overlayCtx.fillStyle = discGrad;
        overlayCtx.beginPath();
        overlayCtx.arc(mx, my, moonR, 0, Math.PI * 2);
        overlayCtx.fill();

        // Subtle clipped lunar maria markings
        overlayCtx.save();
        overlayCtx.beginPath();
        overlayCtx.arc(mx, my, moonR, 0, Math.PI * 2);
        overlayCtx.clip();

        const maria = [
          { x: -0.22, y: -0.18, r: 0.32, a: 0.16 },
          { x: 0.25, y: -0.1, r: 0.28, a: 0.14 },
          { x: 0.12, y: 0.28, r: 0.24, a: 0.13 },
          { x: -0.3, y: 0.24, r: 0.2, a: 0.12 },
        ];
        for (let i = 0; i < maria.length; i++) {
          const m = maria[i];
          const cx = mx + m.x * moonR;
          const cy = my + m.y * moonR;
          const mr = m.r * moonR;
          const mg = overlayCtx.createRadialGradient(cx, cy, mr * 0.1, cx, cy, mr);
          mg.addColorStop(0, `rgba(116, 134, 162, ${m.a})`);
          mg.addColorStop(1, 'rgba(116, 134, 162, 0)');
          overlayCtx.fillStyle = mg;
          overlayCtx.beginPath();
          overlayCtx.arc(cx, cy, mr, 0, Math.PI * 2);
          overlayCtx.fill();
        }
        overlayCtx.restore();
        overlayCtx.restore();
      }

      // C. Soft Foreground Drifting Parallax Cloud Wisps
      const activeWisps = Math.min(wisps.length, preset.wispCount);
      const liR = Math.round(curState.cloudLight[0] * 255);
      const liG = Math.round(curState.cloudLight[1] * 255);
      const liB = Math.round(curState.cloudLight[2] * 255);
      const miR = Math.round(curState.cloudMid[0] * 255);
      const miG = Math.round(curState.cloudMid[1] * 255);
      const miB = Math.round(curState.cloudMid[2] * 255);

      for (let i = 0; i < activeWisps; i++) {
        const w = wisps[i];
        if (!reducedMotion) {
          stepCloudWisp(w, rawDt, preset.driftSpeed, simTime, width);
        }

        // Gently part foreground wisps near the celestial opening during Cloud Break
        const dx = w.x - curState.celestialPos[0] * width;
        const dy = w.y - (1 - curState.celestialPos[1]) * height;
        const distNorm = Math.sqrt(dx * dx + dy * dy) / Math.max(width, 1);
        const breakFade = 1 - Math.exp(-distNorm * 5.0) * cloudBreak * 0.72;
        const alpha = w.alpha * (0.65 + curState.cloudCover * 0.65) * breakFade;
        if (alpha < 0.008) continue;

        overlayCtx.save();
        overlayCtx.translate(w.x, w.y);
        overlayCtx.scale(1, w.ry / w.rx);
        const g = overlayCtx.createRadialGradient(0, -w.rx * 0.14, w.rx * 0.08, 0, 0, w.rx);
        g.addColorStop(0, `rgba(${liR}, ${liG}, ${liB}, ${alpha.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${miR}, ${miG}, ${miB}, ${(alpha * 0.52).toFixed(3)})`);
        g.addColorStop(1, `rgba(${miR}, ${miG}, ${miB}, 0)`);
        overlayCtx.fillStyle = g;
        overlayCtx.beginPath();
        overlayCtx.arc(0, 0, w.rx, 0, Math.PI * 2);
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

  const fallbackBg = getCloudySkyPalette(timeOfDay).fallbackGradient;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      style={{ background: fallbackBg }}
      aria-hidden="true"
      data-testid="cloudy-sky-stage"
    >
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="cloudy-webgl-canvas"
      />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="cloudy-overlay-canvas"
      />
    </div>
  );
}

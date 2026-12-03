'use client';

import React, { useEffect, useRef } from 'react';
import {
  ShootingStar,
  computeOpticalLensFlares,
  generateStarfield,
  getClearSkyState,
} from '@/lib/clearEngine';

interface ClearSkyCanvasProps {
  solarHour: number;
  manualEffectTrigger: number;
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

function buildClearFragmentShader(octaves: number): string {
  return `
precision mediump float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uZenith;
uniform vec3 uMidSky;
uniform vec3 uHorizon;
uniform vec3 uSunGlowColor;
uniform vec3 uCirrusColor;
uniform vec2 uSunPos;
uniform vec2 uMoonPos;
uniform float uSunStrength;
uniform float uSunbeamStrength;
uniform float uStarVisibility;
uniform float uMoonStrength;
uniform float uCirrusOpacity;
uniform float uFlarePulse;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float val = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < ${octaves}; i++) {
    val += amp * noise(p);
    p = rot * p * 2.02 + vec2(9.1, 5.7);
    amp *= 0.48;
  }
  return val;
}

void main() {
  vec2 uv = vUv; // y = 1 top, y = 0 bottom
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  // 1. Authentic iOS Weather Rayleigh vertical sky gradient
  float midT = smoothstep(0.0, 0.56, uv.y);
  float topT = smoothstep(0.36, 1.0, uv.y);
  vec3 sky = mix(uHorizon, uMidSky, midT);
  sky = mix(sky, uZenith, topT);

  // Luminous atmospheric scattering haze hugging the lower horizon
  float horizonBand = pow(1.0 - uv.y, 3.2);
  sky += uHorizon * horizonBand * (0.14 + 0.14 * uSunStrength);

  // 2. Solar Mie scattering halo + incandescent sun disc + volumetric diagonal rays
  vec2 sunDelta = uv - uSunPos;
  sunDelta.x *= aspect;
  float sunDist = length(sunDelta);

  if (uSunStrength > 0.004) {
    float pulseBoost = 1.0 + uFlarePulse * 0.38;

    // Silky Apple iOS Weather Rayleigh forward-scattering halo
    float broadScatter = exp(-sunDist * 1.85) * 0.28;
    float innerAureole = exp(-sunDist * 5.8) * 0.56;
    float solarDisc = smoothstep(0.056, 0.014, sunDist) * 0.88;
    float hotCore = smoothstep(0.024, 0.0, sunDist) * 0.6;

    // Gentle, ultra-soft broad crepuscular light shafts (never spiky pinwheel)
    float angle = atan(sunDelta.y, sunDelta.x);
    float ray1 = sin(angle * 3.0 + uTime * 0.045) * 0.5 + 0.5;
    float ray2 = sin(angle * 5.0 - uTime * 0.032 + 1.1) * 0.5 + 0.5;
    float rays = pow(ray1 * 0.6 + ray2 * 0.4, 2.6);
    float rayFalloff = exp(-sunDist * 2.15) * smoothstep(0.02, 0.16, sunDist);
    float volumetricRays = rays * rayFalloff * uSunbeamStrength * (0.14 + uFlarePulse * 0.22);

    // Warm golden horizon wash when sun sits low at dawn/dusk
    float lowSunFactor = smoothstep(0.52, 0.14, uSunPos.y);
    float horizonSunWash = exp(-abs(uv.y - uSunPos.y) * 4.4) * exp(-abs(sunDelta.x) * 0.9) * lowSunFactor * 0.44;

    vec3 warmGold = mix(uSunGlowColor, vec3(1.0, 0.99, 0.95), 0.38);
    sky += uSunGlowColor * (broadScatter + horizonSunWash) * uSunStrength * pulseBoost;
    sky += warmGold * (innerAureole * 0.72 + volumetricRays) * uSunStrength * pulseBoost;
    sky += vec3(1.0, 0.99, 0.95) * (solarDisc * 0.68 + hotCore) * uSunStrength;
  }

  // 3. Fair, Sunny & Calm Clouds: high curved mare's-tail Cirrus + distant flat-bottomed fair-weather Cumulus
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
  float drift = uTime * 0.015;

  // 3a. Fibrous swept high-altitude Cirrus mare's tails across upper sky
  vec2 cirrusUv = vec2(p.x * 0.92 + drift * 0.95, p.y * 4.5 + sin(p.x * 2.1 + drift) * 0.26);
  float cWarp = fbm(cirrusUv * 0.78 + vec2(drift * 0.45, 1.3));
  float cirrusNoise = fbm(cirrusUv + vec2(cWarp * 1.05, -cWarp * 0.42));
  float cirrusMask = smoothstep(0.50, 0.78, cirrusNoise) * smoothstep(0.54, 0.84, uv.y) * smoothstep(0.99, 0.86, uv.y);
  float cirrusSunBoost = 1.0 + exp(-sunDist * 2.2) * 0.48 * uSunStrength;
  sky = mix(sky, mix(uCirrusColor, vec3(1.0), 0.35) * cirrusSunBoost, clamp(cirrusMask * (uCirrusOpacity * 1.45), 0.0, 0.52));

  // 3b. Crisp sunlit flat-bottomed fair-weather Cumulus humilis framing open sky flanks (daytime/golden hour only)
  if (uSunStrength > 0.12) {
    float dayCumWeight = smoothstep(0.12, 0.48, uSunStrength) * (1.0 - smoothstep(0.12, 0.40, uStarVisibility));
    float baseLine = 0.56 + 0.022 * sin(p.x * 2.4 + drift * 0.5);
    vec2 cumCoord = vec2(p.x * 2.2 + drift * 1.1, (uv.y - baseLine) * 4.8);
    float c1 = 1.0 - abs(noise(cumCoord) * 2.0 - 1.0);
    float c2 = 1.0 - abs(noise(cumCoord * 2.05 + vec2(4.2, 2.7)) * 2.0 - 1.0);
    float c3 = 1.0 - abs(noise(cumCoord * 4.1 + vec2(9.1, 6.4)) * 2.0 - 1.0);
    float cumPuff = c1 * c1 * 0.56 + c2 * c2 * 0.28 + c3 * c3 * 0.16;
    // Flat condensation base + puffy rounded domes on left & right sky flanks (keeping center hero & sun clear)
    float flankEnv = smoothstep(0.16, 0.42, abs(p.x)) * smoothstep(0.08, 0.28, sunDist);
    float flatBase = smoothstep(baseLine - 0.010, baseLine + 0.032, uv.y);
    float topCap = smoothstep(0.78, 0.62, uv.y);
    float cumMask = smoothstep(0.50, 0.76, cumPuff) * flatBase * topCap * flankEnv * dayCumWeight;

    float hFrac = smoothstep(baseLine, baseLine + 0.17, uv.y);
    vec3 cumShade = mix(mix(uMidSky, vec3(0.84, 0.90, 0.97), 0.62), vec3(0.99, 0.99, 1.0), hFrac);
    cumShade += uSunGlowColor * smoothstep(0.45, 0.95, hFrac) * exp(-sunDist * 1.6) * 0.22 * uSunStrength;
    sky = mix(sky, cumShade, clamp(cumMask * 0.78, 0.0, 0.80));
  }

  // 4. Clear Night: subtle diagonal Milky Way airglow + soft lunar atmospheric halo
  if (uStarVisibility > 0.02) {
    float bandAxis = (p.x * 0.58 + (uv.y - 0.52) * 0.82);
    float milkyBand = exp(-bandAxis * bandAxis * 7.5) * smoothstep(0.12, 0.75, uv.y);
    float galacticDust = fbm(vec2(p.x * 2.4 + 2.1, uv.y * 2.8 - 1.2));
    vec3 airglow = vec3(0.16, 0.24, 0.42) * milkyBand * (0.45 + 0.55 * galacticDust) * uStarVisibility * 0.32;
    sky += airglow;
  }

  if (uMoonStrength > 0.01) {
    vec2 moonDelta = uv - uMoonPos;
    moonDelta.x *= aspect;
    float moonDist = length(moonDelta);
    float moonHalo = exp(-moonDist * 4.5) * 0.22 + exp(-moonDist * 14.0) * 0.35;
    sky += vec3(0.76, 0.86, 1.0) * moonHalo * uMoonStrength;
  }

  // Ultra-subtle atmospheric vignette so edge contrast stays refined
  vec2 vigUv = uv * (1.0 - uv);
  float vig = pow(clamp(vigUv.x * vigUv.y * 16.0, 0.0, 1.0), 0.08);
  sky *= mix(0.92, 1.0, vig);

  gl_FragColor = vec4(clamp(sky, 0.0, 1.0), 1.0);
}
`;
}

function detectSoftwareGl(gl: WebGLRenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(renderer)) {
        return true;
      }
    }
    const basicRenderer = String(gl.getParameter(gl.RENDERER) || '');
    return /swiftshader|llvmpipe|software/i.test(basicRenderer);
  } catch {
    return false;
  }
}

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

function drawHexagonPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0.25) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function ClearSkyCanvas({
  solarHour,
  manualEffectTrigger,
  onGpuDetected,
}: ClearSkyCanvasProps) {
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const targetSolarHourRef = useRef<number>(solarHour);
  const onGpuDetectedRef = useRef(onGpuDetected);

  useEffect(() => {
    targetSolarHourRef.current = solarHour;
  }, [solarHour]);

  useEffect(() => {
    onGpuDetectedRef.current = onGpuDetected;
  }, [onGpuDetected]);

  const pendingManualEffectRef = useRef(false);
  const prevTriggerRef = useRef(manualEffectTrigger);
  useEffect(() => {
    if (manualEffectTrigger !== prevTriggerRef.current) {
      prevTriggerRef.current = manualEffectTrigger;
      pendingManualEffectRef.current = true;
    }
  }, [manualEffectTrigger]);

  useEffect(() => {
    const skyCanvas = skyCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!skyCanvas || !overlayCanvas) return;

    const overlayCtx = overlayCanvas.getContext('2d');
    if (!overlayCtx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
    };
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = skyCanvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'default',
        preserveDrawingBuffer: false,
      });
    } catch {
      gl = null;
    }

    const isSoftwareGl = gl ? detectSoftwareGl(gl) : true;
    onGpuDetectedRef.current?.(!isSoftwareGl);

    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let uniforms: Record<string, WebGLUniformLocation | null> = {};
    let contextLost = false;

    const initWebGLProgram = (ctx: WebGLRenderingContext) => {
      const octaves = isSoftwareGl ? 3 : 4;
      const vs = compileShader(ctx, ctx.VERTEX_SHADER, VERTEX_SHADER_SRC);
      const fs = compileShader(ctx, ctx.FRAGMENT_SHADER, buildClearFragmentShader(octaves));
      if (!vs || !fs) return;

      const prog = ctx.createProgram();
      if (!prog) return;
      ctx.attachShader(prog, vs);
      ctx.attachShader(prog, fs);
      ctx.linkProgram(prog);
      if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
        ctx.deleteProgram(prog);
        return;
      }
      ctx.deleteShader(vs);
      ctx.deleteShader(fs);

      const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
      const buf = ctx.createBuffer();
      ctx.bindBuffer(ctx.ARRAY_BUFFER, buf);
      ctx.bufferData(ctx.ARRAY_BUFFER, quad, ctx.STATIC_DRAW);

      const posLoc = ctx.getAttribLocation(prog, 'aPosition');
      ctx.enableVertexAttribArray(posLoc);
      ctx.vertexAttribPointer(posLoc, 2, ctx.FLOAT, false, 0, 0);

      program = prog;
      buffer = buf;
      uniforms = {
        uResolution: ctx.getUniformLocation(prog, 'uResolution'),
        uTime: ctx.getUniformLocation(prog, 'uTime'),
        uZenith: ctx.getUniformLocation(prog, 'uZenith'),
        uMidSky: ctx.getUniformLocation(prog, 'uMidSky'),
        uHorizon: ctx.getUniformLocation(prog, 'uHorizon'),
        uSunGlowColor: ctx.getUniformLocation(prog, 'uSunGlowColor'),
        uCirrusColor: ctx.getUniformLocation(prog, 'uCirrusColor'),
        uSunPos: ctx.getUniformLocation(prog, 'uSunPos'),
        uMoonPos: ctx.getUniformLocation(prog, 'uMoonPos'),
        uSunStrength: ctx.getUniformLocation(prog, 'uSunStrength'),
        uSunbeamStrength: ctx.getUniformLocation(prog, 'uSunbeamStrength'),
        uStarVisibility: ctx.getUniformLocation(prog, 'uStarVisibility'),
        uMoonStrength: ctx.getUniformLocation(prog, 'uMoonStrength'),
        uCirrusOpacity: ctx.getUniformLocation(prog, 'uCirrusOpacity'),
        uFlarePulse: ctx.getUniformLocation(prog, 'uFlarePulse'),
      };
    };

    if (gl) {
      initWebGLProgram(gl);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
      if (gl) initWebGLProgram(gl);
    };
    skyCanvas.addEventListener('webglcontextlost', handleContextLost);
    skyCanvas.addEventListener('webglcontextrestored', handleContextRestored);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr2D = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr2D = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

      const glScale = isSoftwareGl ? 0.36 : Math.min(window.devicePixelRatio || 1, 1.15) * 0.72;
      skyCanvas.width = Math.max(180, Math.floor(width * glScale));
      skyCanvas.height = Math.max(120, Math.floor(height * glScale));
      if (gl && !contextLost) {
        gl.viewport(0, 0, skyCanvas.width, skyCanvas.height);
      }

      overlayCanvas.width = Math.floor(width * dpr2D);
      overlayCanvas.height = Math.floor(height * dpr2D);
      overlayCtx.setTransform(dpr2D, 0, 0, dpr2D, 0, 0);
    };
    resize();

    // Subtle pointer & scroll optical parallax (signature iOS Weather tilt/scroll lens flare shift)
    let pointerOffsetX = 0;
    let pointerOffsetY = 0;
    let smoothOffsetX = 0;
    let smoothOffsetY = 0;
    let scrollShiftY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (width <= 0 || height <= 0) return;
      pointerOffsetX = (e.clientX / width - 0.5) * 28;
      pointerOffsetY = (e.clientY / height - 0.5) * 20;
    };
    const handleScroll = () => {
      scrollShiftY = Math.min(80, window.scrollY * 0.14);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    // Pre-generate crisp deterministic night starfield
    const stars = generateStarfield(isSoftwareGl ? 150 : 240, 2026);
    const shootingStars: ShootingStar[] = [];
    let nextMeteorIn = 4.2;

    const spawnShootingStar = () => {
      const startX = width * (0.18 + Math.random() * 0.65);
      const startY = height * (0.06 + Math.random() * 0.28);
      const angle = Math.PI * (0.68 + Math.random() * 0.14); // Graceful downward-left diagonal glide
      const speed = 520 + Math.random() * 280;
      shootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 70 + Math.random() * 65,
        life: 0,
        maxLife: 0.62 + Math.random() * 0.35,
      });
    };

    // Smoothly track solar hour along shortest circular path in [0, 24)
    let curSolarHour = targetSolarHourRef.current;
    let flarePulse = 0;
    let simTime = 0;
    let lastTimestamp = performance.now();
    let rafId = 0;
    let timerId = 0;
    let disposed = false;

    const stepFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;
      const motionMult = prefersReducedMotion ? 0.25 : 1.0;
      simTime += rawDt * motionMult;

      // Circular shortest-arc interpolation for smooth Day <-> Dusk <-> Night sunlight transitions
      let deltaH = targetSolarHourRef.current - curSolarHour;
      if (deltaH > 12) deltaH -= 24;
      if (deltaH < -12) deltaH += 24;
      const hourLerp = 1 - Math.exp(-3.6 * rawDt);
      curSolarHour = (curSolarHour + deltaH * hourLerp + 24) % 24;

      const skyState = getClearSkyState(curSolarHour);

      // Handle manual trigger: spawns a shooting star at night/twilight, or pulses warm solar flare during day/dusk
      if (pendingManualEffectRef.current) {
        pendingManualEffectRef.current = false;
        if (skyState.starVisibility > 0.35) {
          spawnShootingStar();
        } else {
          flarePulse = 1.0;
        }
      }

      if (flarePulse > 0.001) {
        flarePulse = Math.max(0, flarePulse - rawDt * 1.15);
      }

      // Natural rare shooting stars on clear nights
      if (skyState.starVisibility > 0.55 && !prefersReducedMotion) {
        nextMeteorIn -= rawDt;
        if (nextMeteorIn <= 0) {
          spawnShootingStar();
          nextMeteorIn = 5.5 + Math.random() * 6.5;
        }
      }

      // Smooth optical parallax
      const pLerp = 1 - Math.exp(-5 * rawDt);
      smoothOffsetX += (pointerOffsetX - smoothOffsetX) * pLerp;
      smoothOffsetY += (pointerOffsetY - smoothOffsetY) * pLerp;

      // 1. Render WebGL Rayleigh Clear Sky + Sun Disc + Sunbeams + Cirrus + Lunar Glow
      if (gl && program && buffer && !contextLost) {
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.uniform2f(uniforms.uResolution, skyCanvas.width, skyCanvas.height);
        gl.uniform1f(uniforms.uTime, simTime);
        gl.uniform3fv(uniforms.uZenith, skyState.zenith);
        gl.uniform3fv(uniforms.uMidSky, skyState.midSky);
        gl.uniform3fv(uniforms.uHorizon, skyState.horizon);
        gl.uniform3fv(uniforms.uSunGlowColor, skyState.sunGlowColor);
        gl.uniform3fv(uniforms.uCirrusColor, skyState.cirrusColor);
        gl.uniform2f(uniforms.uSunPos, skyState.sunPos[0], skyState.sunPos[1]);
        gl.uniform2f(uniforms.uMoonPos, skyState.moonPos[0], skyState.moonPos[1]);
        gl.uniform1f(uniforms.uSunStrength, skyState.sunStrength);
        gl.uniform1f(uniforms.uSunbeamStrength, skyState.sunbeamStrength);
        gl.uniform1f(uniforms.uStarVisibility, skyState.starVisibility);
        gl.uniform1f(uniforms.uMoonStrength, skyState.moonStrength);
        gl.uniform1f(uniforms.uCirrusOpacity, skyState.cirrusOpacity);
        gl.uniform1f(uniforms.uFlarePulse, flarePulse);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. Render 2D Optical Lens Flares (Day/Dusk) & Crisp Starfield + Crescent Moon + Shooting Stars (Night)
      overlayCtx.clearRect(0, 0, width, height);

      // A. Signature iOS Weather Optical Lens Flares & Soft Solar Halo during Day/Dusk
      if (skyState.sunStrength > 0.08) {
        const sunPxX = skyState.sunPos[0] * width + smoothOffsetX * 0.4;
        const sunPxY = (1 - skyState.sunPos[1]) * height + smoothOffsetY * 0.4 - scrollShiftY * 0.35;
        const breathe = 0.88 + 0.12 * Math.sin(simTime * 0.85);
        const flareIntensity = skyState.sunStrength * breathe * (1 + flarePulse * 0.75);
        const flares = computeOpticalLensFlares(sunPxX, sunPxY, width, height, flareIntensity);

        overlayCtx.save();
        overlayCtx.globalCompositeOperation = 'lighter';

        for (let i = 0; i < flares.length; i++) {
          const f = flares[i];
          const fx = f.x - smoothOffsetX * (0.35 + i * 0.12);
          const fy = f.y - smoothOffsetY * (0.35 + i * 0.12) + scrollShiftY * (0.2 + i * 0.08);

          if (f.kind === 'soft-disc') {
            const g = overlayCtx.createRadialGradient(fx, fy, 0, fx, fy, f.radius);
            g.addColorStop(0, `rgba(${f.tint}, ${(f.alpha * 1.15).toFixed(3)})`);
            g.addColorStop(0.6, `rgba(${f.tint}, ${(f.alpha * 0.45).toFixed(3)})`);
            g.addColorStop(1, `rgba(${f.tint}, 0)`);
            overlayCtx.fillStyle = g;
            overlayCtx.beginPath();
            overlayCtx.arc(fx, fy, f.radius, 0, Math.PI * 2);
            overlayCtx.fill();
          } else if (f.kind === 'ring') {
            const g = overlayCtx.createRadialGradient(fx, fy, f.radius * 0.62, fx, fy, f.radius);
            g.addColorStop(0, `rgba(${f.tint}, 0)`);
            g.addColorStop(0.75, `rgba(${f.tint}, ${(f.alpha * 0.85).toFixed(3)})`);
            g.addColorStop(0.92, `rgba(${f.tint}, ${(f.alpha * 1.15).toFixed(3)})`);
            g.addColorStop(1, `rgba(${f.tint}, 0)`);
            overlayCtx.fillStyle = g;
            overlayCtx.beginPath();
            overlayCtx.arc(fx, fy, f.radius, 0, Math.PI * 2);
            overlayCtx.fill();
          } else {
            drawHexagonPath(overlayCtx, fx, fy, f.radius, 0.25 + simTime * 0.015);
            overlayCtx.fillStyle = `rgba(${f.tint}, ${(f.alpha * 0.65).toFixed(3)})`;
            overlayCtx.fill();
            overlayCtx.strokeStyle = `rgba(${f.tint}, ${(f.alpha * 0.95).toFixed(3)})`;
            overlayCtx.lineWidth = 0.8;
            overlayCtx.stroke();
          }
        }
        overlayCtx.restore();
      }

      // B. Clear Night Multi-Magnitude Breathing Starfield (soft circular glow, zero sharp cross lines)
      if (skyState.starVisibility > 0.02) {
        const vis = skyState.starVisibility;
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const pulse = 0.5 + 0.5 * Math.sin(simTime * s.twinkleSpeed + s.twinklePhase);
          const twinkleAlpha = 0.58 + 0.42 * pulse;
          const alpha = s.baseAlpha * twinkleAlpha * vis;
          if (alpha < 0.03) continue;

          const sx = s.nx * width;
          const sy = s.ny * height;
          // Smoothly grow and shrink star radius as it twinkles
          const liveRadius = s.radius * (0.78 + 0.44 * pulse);

          // Soft circular atmospheric halo on brighter stars (no sharp cross rays)
          if (s.radius > 1.2 && alpha > 0.42) {
            const haloR = liveRadius * 3.1;
            const haloGrad = overlayCtx.createRadialGradient(sx, sy, 0, sx, sy, haloR);
            haloGrad.addColorStop(0, `rgba(${s.color}, ${(alpha * 0.48).toFixed(3)})`);
            haloGrad.addColorStop(0.5, `rgba(${s.color}, ${(alpha * 0.14).toFixed(3)})`);
            haloGrad.addColorStop(1, `rgba(${s.color}, 0)`);
            overlayCtx.fillStyle = haloGrad;
            overlayCtx.beginPath();
            overlayCtx.arc(sx, sy, haloR, 0, Math.PI * 2);
            overlayCtx.fill();
          }

          overlayCtx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          overlayCtx.beginPath();
          overlayCtx.arc(sx, sy, liveRadius, 0, Math.PI * 2);
          overlayCtx.fill();
        }
      }

      // C. Realistic Waxing Crescent Moon with Lunar Maria & Crater Markings
      if (skyState.moonStrength > 0.05) {
        const mx = skyState.moonPos[0] * width;
        const my = (1 - skyState.moonPos[1]) * height;
        const moonR = Math.max(20, Math.min(30, Math.min(width, height) * 0.03));

        overlayCtx.save();
        overlayCtx.globalAlpha = skyState.moonStrength;

        // Soft silver outer lunar atmospheric glow
        const corona = overlayCtx.createRadialGradient(mx, my, moonR * 0.35, mx, my, moonR * 3.6);
        corona.addColorStop(0, 'rgba(218, 234, 255, 0.24)');
        corona.addColorStop(0.45, 'rgba(155, 192, 240, 0.08)');
        corona.addColorStop(1, 'rgba(120, 165, 225, 0)');
        overlayCtx.fillStyle = corona;
        overlayCtx.beginPath();
        overlayCtx.arc(mx, my, moonR * 3.6, 0, Math.PI * 2);
        overlayCtx.fill();

        overlayCtx.translate(mx, my);
        overlayCtx.rotate(-0.3);

        // Very faint earthshine silhouette on the unlit limb (barely visible, blends naturally with sky)
        overlayCtx.beginPath();
        overlayCtx.arc(0, 0, moonR, 0, Math.PI * 2);
        overlayCtx.fillStyle = 'rgba(195, 216, 248, 0.065)';
        overlayCtx.fill();

        // Define waxing crescent geometry (generous sunlit limb to reveal realistic lunar maria & craters)
        const buildCrescentPath = () => {
          overlayCtx.beginPath();
          overlayCtx.arc(0, 0, moonR, -Math.PI * 0.5, Math.PI * 0.5, false);
          overlayCtx.bezierCurveTo(
            moonR * 0.16,
            moonR * 0.72,
            moonR * 0.16,
            -moonR * 0.72,
            0,
            -moonR
          );
          overlayCtx.closePath();
        };

        // 1. Base illuminated lunar regolith with soft outer glow
        buildCrescentPath();
        const regolithGrad = overlayCtx.createRadialGradient(
          moonR * 0.45,
          -moonR * 0.15,
          moonR * 0.1,
          moonR * 0.35,
          0,
          moonR * 1.15
        );
        regolithGrad.addColorStop(0, '#FFFFFF');
        regolithGrad.addColorStop(0.6, '#E8EFFB');
        regolithGrad.addColorStop(1, '#C4D2E8');
        overlayCtx.fillStyle = regolithGrad;
        overlayCtx.shadowColor = 'rgba(220, 236, 255, 0.52)';
        overlayCtx.shadowBlur = 11;
        overlayCtx.fill();
        overlayCtx.shadowBlur = 0;

        // 2. Clip strictly inside the crescent to paint realistic lunar maria & craters
        overlayCtx.save();
        buildCrescentPath();
        overlayCtx.clip();

        // Soft organic dark basaltic maria (Mare Crisium, Mare Fecunditatis, Mare Tranquillitatis, Mare Nectaris)
        const maria: Array<{
          x: number;
          y: number;
          rx: number;
          ry: number;
          rot: number;
          alpha: number;
        }> = [
          { x: 0.62, y: -0.34, rx: 0.21, ry: 0.15, rot: -0.25, alpha: 0.24 }, // Mare Crisium
          { x: 0.46, y: -0.02, rx: 0.26, ry: 0.21, rot: 0.35, alpha: 0.2 },  // Mare Tranquillitatis
          { x: 0.72, y: 0.14, rx: 0.2, ry: 0.25, rot: 0.15, alpha: 0.22 },   // Mare Fecunditatis
          { x: 0.38, y: 0.32, rx: 0.18, ry: 0.14, rot: -0.4, alpha: 0.19 },   // Mare Nectaris
          { x: 0.28, y: -0.46, rx: 0.16, ry: 0.13, rot: 0.2, alpha: 0.17 },   // Mare Serenitatis edge
          { x: 0.56, y: 0.52, rx: 0.15, ry: 0.11, rot: -0.2, alpha: 0.15 },   // Southern highland basin
        ];

        for (let i = 0; i < maria.length; i++) {
          const m = maria[i];
          const cx = m.x * moonR;
          const cy = m.y * moonR;
          const maxR = Math.max(m.rx, m.ry) * moonR;

          overlayCtx.save();
          overlayCtx.translate(cx, cy);
          overlayCtx.rotate(m.rot);
          overlayCtx.scale(m.rx / Math.max(m.rx, m.ry), m.ry / Math.max(m.rx, m.ry));
          const g = overlayCtx.createRadialGradient(0, 0, maxR * 0.12, 0, 0, maxR);
          g.addColorStop(0, `rgba(104, 122, 152, ${m.alpha.toFixed(3)})`);
          g.addColorStop(0.65, `rgba(122, 140, 168, ${(m.alpha * 0.65).toFixed(3)})`);
          g.addColorStop(1, 'rgba(145, 162, 188, 0)');
          overlayCtx.fillStyle = g;
          overlayCtx.beginPath();
          overlayCtx.arc(0, 0, maxR, 0, Math.PI * 2);
          overlayCtx.fill();
          overlayCtx.restore();
        }

        // Realistic crater depressions (shaded bowl + faint sunlit eastern rim catching grazing light)
        const craters: Array<{ x: number; y: number; r: number; depth: number }> = [
          { x: 0.42, y: 0.56, r: 0.11, depth: 0.28 },  // Prominent southern highland crater
          { x: 0.64, y: 0.36, r: 0.085, depth: 0.25 }, // Langrenus-style crater
          { x: 0.33, y: 0.14, r: 0.095, depth: 0.24 }, // Theophilus near terminator
          { x: 0.54, y: -0.58, r: 0.075, depth: 0.22 },
          { x: 0.26, y: -0.18, r: 0.07, depth: 0.26 },
          { x: 0.78, y: -0.08, r: 0.06, depth: 0.2 },
          { x: 0.48, y: 0.22, r: 0.055, depth: 0.21 },
          { x: 0.24, y: 0.44, r: 0.065, depth: 0.25 },
          { x: 0.68, y: -0.22, r: 0.048, depth: 0.19 },
          { x: 0.36, y: -0.34, r: 0.052, depth: 0.22 },
        ];

        for (let i = 0; i < craters.length; i++) {
          const c = craters[i];
          const cx = c.x * moonR;
          const cy = c.y * moonR;
          const cr = c.r * moonR;

          // Crater interior shadow shifted slightly toward terminator (left)
          const bowlGrad = overlayCtx.createRadialGradient(
            cx - cr * 0.22,
            cy - cr * 0.1,
            cr * 0.1,
            cx,
            cy,
            cr
          );
          bowlGrad.addColorStop(0, `rgba(98, 116, 146, ${(c.depth * 0.95).toFixed(3)})`);
          bowlGrad.addColorStop(0.72, `rgba(128, 146, 174, ${(c.depth * 0.52).toFixed(3)})`);
          bowlGrad.addColorStop(1, 'rgba(150, 168, 194, 0)');
          overlayCtx.fillStyle = bowlGrad;
          overlayCtx.beginPath();
          overlayCtx.arc(cx, cy, cr, 0, Math.PI * 2);
          overlayCtx.fill();

          // Subtle bright sunlit rim on the sun-facing side of the crater
          overlayCtx.strokeStyle = `rgba(255, 255, 255, ${(c.depth * 0.65).toFixed(3)})`;
          overlayCtx.lineWidth = Math.max(0.6, cr * 0.18);
          overlayCtx.beginPath();
          overlayCtx.arc(cx, cy, cr * 0.88, -Math.PI * 0.35, Math.PI * 0.45);
          overlayCtx.stroke();
        }

        // Soft terminator shading gradient along the inner shadow edge of the crescent
        const termGrad = overlayCtx.createLinearGradient(moonR * 0.08, 0, moonR * 0.56, 0);
        termGrad.addColorStop(0, 'rgba(42, 60, 96, 0.38)');
        termGrad.addColorStop(0.45, 'rgba(72, 92, 128, 0.12)');
        termGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        overlayCtx.fillStyle = termGrad;
        overlayCtx.fillRect(-moonR, -moonR, moonR * 2, moonR * 2);

        overlayCtx.restore();
        overlayCtx.restore();
      }

      // D. Graceful Shooting Stars (Meteors) across Clear Night Sky
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const m = shootingStars[i];
        m.life += rawDt;
        if (m.life >= m.maxLife) {
          shootingStars.splice(i, 1);
          continue;
        }
        m.x += m.vx * rawDt;
        m.y += m.vy * rawDt;

        const progress = m.life / m.maxLife;
        const env = Math.sin(progress * Math.PI);
        const speedNorm = Math.hypot(m.vx, m.vy) || 1;
        const tailX = m.x - (m.vx / speedNorm) * m.length;
        const tailY = m.y - (m.vy / speedNorm) * m.length;

        const grad = overlayCtx.createLinearGradient(m.x, m.y, tailX, tailY);
        grad.addColorStop(0, `rgba(255, 255, 255, ${(env * 0.95).toFixed(3)})`);
        grad.addColorStop(0.3, `rgba(196, 224, 255, ${(env * 0.55).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(180, 212, 255, 0)');

        overlayCtx.strokeStyle = grad;
        overlayCtx.lineWidth = 1.6;
        overlayCtx.lineCap = 'round';
        overlayCtx.beginPath();
        overlayCtx.moveTo(m.x, m.y);
        overlayCtx.lineTo(tailX, tailY);
        overlayCtx.stroke();

        // Pinpoint glowing meteor head
        overlayCtx.fillStyle = `rgba(255, 255, 255, ${(env * 0.95).toFixed(3)})`;
        overlayCtx.beginPath();
        overlayCtx.arc(m.x, m.y, 1.5, 0, Math.PI * 2);
        overlayCtx.fill();
      }

      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(stepFrame);
        }, 46);
      } else {
        rafId = window.requestAnimationFrame(stepFrame);
      }
    };

    rafId = window.requestAnimationFrame(stepFrame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScroll);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
      skyCanvas.removeEventListener('webglcontextlost', handleContextLost);
      skyCanvas.removeEventListener('webglcontextrestored', handleContextRestored);

      if (gl && !contextLost) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, []);

  const fallbackState = getClearSkyState(solarHour);

  return (
    <>
      {/* Layer 0: Atmospheric Rayleigh Clear Sky WebGL Shader + Fallback Gradient */}
      <div
        className="fixed inset-0 z-0 pointer-events-none transition-[background] duration-700"
        style={{ background: fallbackState.fallbackGradient }}
        aria-hidden="true"
      >
        <canvas
          ref={skyCanvasRef}
          data-testid="clear-sky-canvas"
          className="w-full h-full block"
        />
      </div>

      {/* Layer 1: Optical Lens Flares (Day/Dusk) & Starfield / Moon / Shooting Stars (Night) */}
      <canvas
        ref={overlayCanvasRef}
        data-testid="clear-overlay-canvas"
        className="fixed inset-0 z-0 w-full h-full pointer-events-none block"
        aria-hidden="true"
      />
    </>
  );
}

'use client';

import React, { useEffect, useRef } from 'react';
import type { RGBTuple, StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  DustParticle,
  DustSkyPalette,
  DustWisp,
  computeDustGustEnvelope,
  generateDustParticles,
  generateDustWisps,
  getDustPreset,
  getDustSkyPalette,
  stepDustParticle,
} from '@/lib/dustEngine';

export interface BlowingDustCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  uiVisible: boolean;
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
 * Volumetric iOS Weather Blowing Dust shader:
 * Renders sunlit Mie-scattered desert dust atmosphere, veiled sun/moon aureole
 * attenuated dynamically by passing plumes, and 3 parallax layers of wind-sheared
 * rolling dust clouds with turbulent eddy curl.
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uDustOpacity;
  uniform float uGustBoost;
  uniform float uSunStrength;
  uniform float uHazeFloor;
  uniform vec2 uSunPos;
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uDustHighlight;
  uniform vec3 uDustShadow;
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
    mat2 rot = mat2(0.84, 0.54, -0.54, 0.84);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(13.7, 7.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // 1. Base dusty desert sky gradient with suspended particulate extinction near horizon
    vec3 sky = mix(uHorizon, uMidSky, smoothstep(0.0, 0.54, uv.y));
    sky = mix(sky, uZenith, smoothstep(0.42, 1.0, uv.y));

    // Aspect-corrected vector to veiled sun / moon
    vec2 sunDelta = (uv - uSunPos) * vec2(aspect, 1.0);
    float sunDist = length(sunDelta);

    // 2. Domain-warped wind-sheared volumetric dust plumes (flowing left -> right)
    float flow = uTime * (0.38 + uDustOpacity * 0.42) + uGustBoost * 0.35;
    vec2 pBase = vec2(uv.x * aspect * 0.58, uv.y * 1.65);

    // Layer A: High diffused dust haze sheet (wide horizontal stretch)
    vec2 q1 = vec2(pBase.x * 0.85 - flow * 0.42, pBase.y * 1.15 - flow * 0.05);
    float warp1 = fbm(q1 + vec2(2.4, 1.7));
    float highPlume = fbm(q1 + vec2(warp1 * 0.9, warp1 * 0.45));

    // Layer B: Mid-altitude rolling haboob dust billows (turbulent vertical eddies)
    vec2 q2 = vec2(pBase.x * 1.25 - flow * 0.92, pBase.y * 1.65 + sin(uv.x * 3.8 - flow * 0.7) * 0.14);
    float warp2 = fbm(q2 * 1.1 + vec2(-flow * 0.35, 3.1));
    float midPlume = fbm(q2 + vec2(warp2 * 1.05, warp2 * 0.52));

    // Layer C: Fast low-altitude gust sheets sweeping across foreground
    vec2 q3 = vec2(pBase.x * 1.6 - flow * 1.78, pBase.y * 2.25 - sin(uv.x * 5.2 - flow * 1.3) * 0.12);
    float gustSheet = fbm(q3 + vec2(warp2 * 0.65, 0.25));

    // Sun/moon attenuation as thick dust plumes sweep in front of the disc
    float sunOcclusion = clamp(0.45 + highPlume * 0.42 + midPlume * 0.48 * uDustOpacity, 0.35, 1.0);

    // 3. Broad Mie-scattered veiled solar / lunar aureole (no sharp rays — pure dusty scatter)
    float wideAureole = exp(-sunDist * 2.45) * 0.36;
    float midHalo = exp(-sunDist * 7.2) * 0.46;
    float veiledDisc = smoothstep(0.068, 0.012, sunDist) * 0.55;
    float celestialScatter = (wideAureole + midHalo + veiledDisc) * uSunStrength * (1.18 - sunOcclusion * 0.52);
    sky += uSunColor * celestialScatter;

    // 4. Shade & composite sculpted horizontal volumetric dust banks (thicker toward middle & lower horizon)
    float lowerWeight = mix(1.0, 0.42, smoothstep(0.06, 0.96, uv.y));
    float midDensity = smoothstep(0.28, 0.78, midPlume) * lowerWeight * uDustOpacity;

    // Forward-scattered sunlight illuminates the upper & sun-facing crests of dust billows
    float crestLight = smoothstep(0.24, 0.82, highPlume) * 0.64 + exp(-sunDist * 1.85) * 0.54 * uSunStrength;
    vec3 midColor = mix(uDustShadow, uDustHighlight, clamp(crestLight, 0.0, 1.0));
    sky = mix(sky, midColor, clamp(midDensity * 0.72, 0.0, 0.78));

    // Rolling horizontal gust striations sweeping rapidly across the frame
    float streakBand = fbm(vec2(uv.x * aspect * 0.75 - flow * 2.1, uv.y * 5.2 + sin(uv.x * 4.5 - flow) * 0.18));
    float gustDensity = smoothstep(0.38, 0.82, gustSheet * 0.62 + streakBand * 0.38) * (0.34 + uDustOpacity * 0.38 + uGustBoost * 0.46);
    gustDensity *= mix(1.0, 0.45, smoothstep(0.12, 0.95, uv.y));
    vec3 gustColor = mix(uHorizon, uDustHighlight, 0.48 + 0.3 * exp(-sunDist * 2.1));
    sky = mix(sky, gustColor, clamp(gustDensity * 0.64, 0.0, 0.72));

    // 5. Dense lower-horizon dust wall / atmospheric extinction veil
    float horizonVeil = pow(1.0 - smoothstep(0.0, 0.58, uv.y), 1.85) * uHazeFloor * (0.45 + 0.55 * uDustOpacity);
    vec3 veilColor = mix(uHorizon, uDustHighlight, 0.25 + 0.2 * uSunStrength);
    sky = mix(sky, veilColor, clamp(horizonVeil * 0.68, 0.0, 0.76));

    // Subtle organic silt texture + micro-dither to prevent banding
    float siltGrain = (hash(gl_FragCoord.xy + fract(uTime * 19.3) * 100.0) - 0.5) * (0.016 + 0.014 * uDustOpacity);
    sky += vec3(siltGrain);

    // Gentle top vignette to keep the hero city & temperature ultra-legible
    float topDepth = smoothstep(0.55, 1.0, uv.y) * 0.09;
    sky *= (1.0 - topDepth);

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

interface CardEdgeRect {
  left: number;
  right: number;
  top: number;
}

export function BlowingDustCanvas({
  timeOfDay,
  intensity,
  uiVisible,
  manualGustTrigger,
  onGpuDetected,
}: BlowingDustCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const uiVisibleRef = useRef<boolean>(uiVisible);
  const onGpuDetectedRef = useRef(onGpuDetected);
  const gustTriggerFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
  }, [timeOfDay]);

  useEffect(() => {
    intensityRef.current = intensity;
  }, [intensity]);

  useEffect(() => {
    uiVisibleRef.current = uiVisible;
  }, [uiVisible]);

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
    let uDustOpacity: WebGLUniformLocation | null = null;
    let uGustBoost: WebGLUniformLocation | null = null;
    let uSunStrength: WebGLUniformLocation | null = null;
    let uHazeFloor: WebGLUniformLocation | null = null;
    let uSunPos: WebGLUniformLocation | null = null;
    let uZenith: WebGLUniformLocation | null = null;
    let uMidSky: WebGLUniformLocation | null = null;
    let uHorizon: WebGLUniformLocation | null = null;
    let uDustHighlight: WebGLUniformLocation | null = null;
    let uDustShadow: WebGLUniformLocation | null = null;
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
      uDustOpacity = gl.getUniformLocation(program, 'uDustOpacity');
      uGustBoost = gl.getUniformLocation(program, 'uGustBoost');
      uSunStrength = gl.getUniformLocation(program, 'uSunStrength');
      uHazeFloor = gl.getUniformLocation(program, 'uHazeFloor');
      uSunPos = gl.getUniformLocation(program, 'uSunPos');
      uZenith = gl.getUniformLocation(program, 'uZenith');
      uMidSky = gl.getUniformLocation(program, 'uMidSky');
      uHorizon = gl.getUniformLocation(program, 'uHorizon');
      uDustHighlight = gl.getUniformLocation(program, 'uDustHighlight');
      uDustShadow = gl.getUniformLocation(program, 'uDustShadow');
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

    // Pre-allocate max particles & wisps so changing intensity never drops allocations or jumps
    let particles: DustParticle[] = generateDustParticles(400, width, height, 7319);
    let streaks: DustParticle[] = generateDustParticles(80, width, height, 9127);
    let wisps: DustWisp[] = generateDustWisps(32, width, height, 4091);

    // Card top-edge rects for subtle wind-driven dust skimming along frosted glass surfaces
    let cardEdges: CardEdgeRect[] = [];
    let lastEdgeScan = 0;

    const scanCardEdges = () => {
      if (!uiVisibleRef.current) {
        cardEdges = [];
        return;
      }
      const els = document.querySelectorAll<HTMLElement>('[data-dust-collider="true"]');
      const next: CardEdgeRect[] = [];
      els.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 40 && r.top > 10 && r.top < height - 10) {
          next.push({ left: r.left + 14, right: r.right - 14, top: r.top });
        }
      });
      cardEdges = next;
    };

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

      particles = generateDustParticles(400, width, height, 7319);
      streaks = generateDustParticles(80, width, height, 9127);
      wisps = generateDustWisps(32, width, height, 4091);
      scanCardEdges();
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', scanCardEdges, { passive: true });

    // Smoothly interpolated current atmospheric state
    const initPal = getDustSkyPalette(timeOfDayRef.current);
    const initPreset = getDustPreset(intensityRef.current);
    const curState: DustSkyPalette & { dustOpacity: number } = {
      zenith: [...initPal.zenith],
      midSky: [...initPal.midSky],
      horizon: [...initPal.horizon],
      dustHighlight: [...initPal.dustHighlight],
      dustShadow: [...initPal.dustShadow],
      sunColor: [...initPal.sunColor],
      sunPos: [...initPal.sunPos],
      sunStrength: initPal.sunStrength,
      hazeFloor: initPal.hazeFloor,
      fallbackGradient: initPal.fallbackGradient,
      dustOpacity: initPreset.dustOpacity,
    };

    let simTime = 6.2; // Non-zero initial phase so dust plumes are already mid-flow on frame 1
    let lastNow = performance.now();
    let activeGustElapsed = 10; // No manual gust at startup
    let nextAutoGustIn = 5.5;
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;

    gustTriggerFnRef.current = () => {
      activeGustElapsed = 0;
      nextAutoGustIn = 7 + Math.random() * 5;
    };

    const drawFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.06, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;
      const dt = reducedMotion ? 0 : rawDt;
      simTime += dt;

      if (now - lastEdgeScan > 850) {
        lastEdgeScan = now;
        scanCardEdges();
      }

      const tod = timeOfDayRef.current;
      const preset = getDustPreset(intensityRef.current);
      const targetPal = getDustSkyPalette(tod);

      // Smooth crossfade between Day / Dusk / Night & intensities
      const blend = Math.min(1, rawDt * 3.8);
      curState.zenith = lerpRgb(curState.zenith, targetPal.zenith, blend);
      curState.midSky = lerpRgb(curState.midSky, targetPal.midSky, blend);
      curState.horizon = lerpRgb(curState.horizon, targetPal.horizon, blend);
      curState.dustHighlight = lerpRgb(curState.dustHighlight, targetPal.dustHighlight, blend);
      curState.dustShadow = lerpRgb(curState.dustShadow, targetPal.dustShadow, blend);
      curState.sunColor = lerpRgb(curState.sunColor, targetPal.sunColor, blend);
      curState.sunPos = [
        lerp(curState.sunPos[0], targetPal.sunPos[0], blend),
        lerp(curState.sunPos[1], targetPal.sunPos[1], blend),
      ];
      curState.sunStrength = lerp(curState.sunStrength, targetPal.sunStrength, blend);
      curState.hazeFloor = lerp(curState.hazeFloor, targetPal.hazeFloor, blend);
      curState.dustOpacity = lerp(curState.dustOpacity, preset.dustOpacity, blend);

      // Periodic organic desert outflow gusts + manual Trigger Gust surges
      if (!reducedMotion) {
        activeGustElapsed += rawDt;
        nextAutoGustIn -= rawDt;
        if (nextAutoGustIn <= 0 && activeGustElapsed > 4.2) {
          activeGustElapsed = 0;
          nextAutoGustIn = 6.5 + Math.random() * 6.0;
        }
      }

      const ambientWave = 0.12 * (0.5 + 0.5 * Math.sin(simTime * 0.55));
      const gustEnvelope = computeDustGustEnvelope(activeGustElapsed);
      const gustBoost = Math.min(1.15, ambientWave + gustEnvelope * 0.95);
      const gustSpeedMult = 1 + gustBoost * (preset.gustStrength - 1);

      // 1. Render WebGL Volumetric Blowing Dust Sky
      if (gl && glReady && program) {
        gl.useProgram(program);
        gl.uniform2f(uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, simTime);
        gl.uniform1f(uDustOpacity, curState.dustOpacity);
        gl.uniform1f(uGustBoost, gustBoost);
        gl.uniform1f(uSunStrength, curState.sunStrength);
        gl.uniform1f(uHazeFloor, curState.hazeFloor);
        gl.uniform2f(uSunPos, curState.sunPos[0], curState.sunPos[1]);
        gl.uniform3f(uZenith, curState.zenith[0], curState.zenith[1], curState.zenith[2]);
        gl.uniform3f(uMidSky, curState.midSky[0], curState.midSky[1], curState.midSky[2]);
        gl.uniform3f(uHorizon, curState.horizon[0], curState.horizon[1], curState.horizon[2]);
        gl.uniform3f(
          uDustHighlight,
          curState.dustHighlight[0],
          curState.dustHighlight[1],
          curState.dustHighlight[2]
        );
        gl.uniform3f(
          uDustShadow,
          curState.dustShadow[0],
          curState.dustShadow[1],
          curState.dustShadow[2]
        );
        gl.uniform3f(uSunColor, curState.sunColor[0], curState.sunColor[1], curState.sunColor[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. Render 2D Layered Sand Wisps, Airborne Silt Grains & Wind-Streaked Sand
      overlayCtx.clearRect(0, 0, width, height);

      // Compute RGB tint values (0..255) from current smoothly interpolated dust highlight & horizon
      const hiR = Math.round(curState.dustHighlight[0] * 255);
      const hiG = Math.round(curState.dustHighlight[1] * 255);
      const hiB = Math.round(curState.dustHighlight[2] * 255);

      const horR = Math.round(curState.horizon[0] * 255);
      const horG = Math.round(curState.horizon[1] * 255);
      const horB = Math.round(curState.horizon[2] * 255);

      const sunScreenX = curState.sunPos[0] * width;
      const sunScreenY = (1 - curState.sunPos[1]) * height;

      // A. Macro Elongated Drifting Dust Wisps (atmospheric depth ribbons)
      const activeWisps = Math.min(wisps.length, preset.wispCount);
      for (let i = 0; i < activeWisps; i++) {
        const w = wisps[i];
        if (!reducedMotion) {
          w.x += preset.windSpeedPx * 0.42 * w.speedMult * gustSpeedMult * rawDt;
          w.y += Math.sin(simTime * 0.75 + w.phase) * 14 * rawDt;
          if (w.x - w.rx > width + 80) {
            w.x = -w.rx - 40;
          }
        }

        const wAlpha = w.alpha * (0.72 + curState.dustOpacity * 0.48 + gustBoost * 0.45);
        overlayCtx.save();
        overlayCtx.translate(w.x, w.y);
        overlayCtx.rotate(-0.045); // Subtle upward wind-shear lift angle
        overlayCtx.scale(1, w.ry / w.rx);
        const grad = overlayCtx.createRadialGradient(0, 0, w.rx * 0.08, 0, 0, w.rx);
        grad.addColorStop(0, `rgba(${hiR}, ${hiG}, ${hiB}, ${wAlpha.toFixed(3)})`);
        grad.addColorStop(0.52, `rgba(${horR}, ${horG}, ${horB}, ${(wAlpha * 0.55).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${horR}, ${horG}, ${horB}, 0)`);
        overlayCtx.fillStyle = grad;
        overlayCtx.beginPath();
        overlayCtx.arc(0, 0, w.rx, 0, Math.PI * 2);
        overlayCtx.fill();
        overlayCtx.restore();
      }

      // B. Midground Suspended Silt & Airborne Sand Grains (turbulent eddies + sunlit rim)
      const activeParticles = Math.min(
        particles.length,
        isSoftwareGl ? Math.floor(preset.particleCount * 0.72) : preset.particleCount
      );

      for (let i = 0; i < activeParticles; i++) {
        const p = particles[i];
        if (!reducedMotion) {
          stepDustParticle(p, rawDt, preset.windSpeedPx, gustSpeedMult, simTime, width, height);
        }

        // Grains closer to the veiled sun/moon scatter brighter warm light
        const dxSun = p.x - sunScreenX;
        const dySun = p.y - sunScreenY;
        const distSunSq = dxSun * dxSun + dySun * dySun;
        const backlit = Math.exp(-distSunSq / (width * width * 0.14)) * curState.sunStrength;

        const rCh = Math.min(255, Math.round(lerp(horR, hiR, p.warmth) + backlit * 34));
        const gCh = Math.min(255, Math.round(lerp(horG, hiG, p.warmth) + backlit * 28));
        const bCh = Math.min(255, Math.round(lerp(horB, hiB, p.warmth) + backlit * 18));
        const pAlpha = Math.min(0.62, p.alpha * (0.62 + 0.34 * curState.dustOpacity + backlit * 0.28));

        // Near-plane and mid-fast grains elongate into silky wind-blown silt filaments (never chunky round dots)
        if (p.depth > 0.45) {
          const streakLen = p.radius * (3.2 + p.depth * 3.8 + gustBoost * 5.2);
          overlayCtx.strokeStyle = `rgba(${rCh}, ${gCh}, ${bCh}, ${(pAlpha * 0.72).toFixed(3)})`;
          overlayCtx.lineWidth = Math.max(0.65, p.radius * 0.68);
          overlayCtx.lineCap = 'round';
          overlayCtx.beginPath();
          overlayCtx.moveTo(p.x - streakLen, p.y + streakLen * 0.06);
          overlayCtx.lineTo(p.x, p.y);
          overlayCtx.stroke();
        } else {
          overlayCtx.fillStyle = `rgba(${rCh}, ${gCh}, ${bCh}, ${pAlpha.toFixed(3)})`;
          overlayCtx.beginPath();
          overlayCtx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          overlayCtx.fill();
        }
      }

      // C. Foreground High-Velocity Wind-Streaked Sand Grains (gives immediate tactile desert wind feel)
      const activeStreaks = Math.min(
        streaks.length,
        isSoftwareGl ? Math.floor(preset.streakCount * 0.75) : preset.streakCount
      );
      overlayCtx.lineCap = 'round';

      for (let i = 0; i < activeStreaks; i++) {
        const s = streaks[i];
        if (!reducedMotion) {
          stepDustParticle(
            s,
            rawDt,
            preset.windSpeedPx * 1.95,
            gustSpeedMult * 1.12,
            simTime + 1.4,
            width,
            height
          );
        }

        const len = (18 + s.depth * 34) * (0.78 + gustBoost * 0.95);
        const tiltY = len * (0.06 + Math.sin(simTime * 1.7 + s.flutterPhase) * 0.045);
        const sAlpha = Math.min(0.42, (0.12 + s.depth * 0.18) * (0.7 + gustBoost * 0.75));

        const grad = overlayCtx.createLinearGradient(s.x - len, s.y + tiltY, s.x, s.y);
        grad.addColorStop(0, `rgba(${hiR}, ${hiG}, ${hiB}, 0)`);
        grad.addColorStop(0.7, `rgba(${hiR}, ${hiG}, ${hiB}, ${sAlpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(255, 246, 232, ${(sAlpha * 0.85).toFixed(3)})`);

        overlayCtx.strokeStyle = grad;
        overlayCtx.lineWidth = 0.7 + s.depth * 0.85;
        overlayCtx.beginPath();
        overlayCtx.moveTo(s.x - len, s.y + tiltY);
        overlayCtx.lineTo(s.x, s.y);
        overlayCtx.stroke();
      }

      // D. Subtle Sand Skim & Micro-Drift Along Frosted Glass Card Top Edges
      if (uiVisibleRef.current && cardEdges.length > 0) {
        for (let i = 0; i < cardEdges.length; i++) {
          const edge = cardEdges[i];
          const span = edge.right - edge.left;
          const skimPhase = ((simTime * (0.55 + gustBoost * 0.55) + i * 0.37) % 1);
          const cx = edge.left + skimPhase * span;
          const skimW = Math.min(180, span * 0.38);
          const skimAlpha = (0.08 + gustBoost * 0.16) * Math.sin(skimPhase * Math.PI);
          if (skimAlpha > 0.015) {
            const g = overlayCtx.createLinearGradient(cx - skimW * 0.5, edge.top, cx + skimW * 0.5, edge.top);
            g.addColorStop(0, `rgba(${hiR}, ${hiG}, ${hiB}, 0)`);
            g.addColorStop(0.5, `rgba(255, 242, 220, ${skimAlpha.toFixed(3)})`);
            g.addColorStop(1, `rgba(${hiR}, ${hiG}, ${hiB}, 0)`);
            overlayCtx.strokeStyle = g;
            overlayCtx.lineWidth = 1.6;
            overlayCtx.beginPath();
            overlayCtx.moveTo(Math.max(edge.left, cx - skimW * 0.5), edge.top - 0.5);
            overlayCtx.lineTo(Math.min(edge.right, cx + skimW * 0.5), edge.top - 0.5);
            overlayCtx.stroke();
          }
        }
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
      window.removeEventListener('scroll', scanCardEdges);
      glCanvas.removeEventListener('webglcontextlost', handleContextLost);
      glCanvas.removeEventListener('webglcontextrestored', handleContextRestored);
    };
  }, []);

  const fallbackBg = getDustSkyPalette(timeOfDay).fallbackGradient;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      style={{ background: fallbackBg }}
      aria-hidden="true"
      data-testid="blowing-dust-stage"
    >
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="dust-webgl-canvas"
      />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="dust-overlay-canvas"
      />
    </div>
  );
}

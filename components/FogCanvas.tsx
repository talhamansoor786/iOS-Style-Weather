'use client';

import React, { useEffect, useRef } from 'react';
import type { RGBTuple, StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  FogBank,
  FogSkyPalette,
  computeFogRollEnvelope,
  generateFogBanks,
  getFogPreset,
  getFogSkyPalette,
  stepFogBank,
} from '@/lib/fogEngine';

export interface FogCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  manualRollTrigger: number;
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
 * Volumetric Apple iOS Weather Fog Shader:
 * Renders dreamy laminar horizontal mist stratification, dense ground-hugging
 * vapor extinction pooling along the lower half, and broad isotropic sun/moon
 * fog halation (zero sharp disc edges).
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uFogDensity;
  uniform float uFogRoll;
  uniform float uBloomStrength;
  uniform vec2 uBloomPos;
  uniform vec3 uZenith;
  uniform vec3 uMidFog;
  uniform vec3 uGroundFog;
  uniform vec3 uMistHighlight;
  uniform vec3 uMistShadow;
  uniform vec3 uBloomColor;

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
    mat2 rot = mat2(0.86, 0.51, -0.51, 0.86);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(9.7, 5.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // 1. Base vertical fog extinction gradient (denser & milkier near ground, quieter overhead)
    vec3 col = mix(uGroundFog, uMidFog, smoothstep(0.0, 0.56, uv.y));
    col = mix(col, uZenith, smoothstep(0.46, 1.0, uv.y));

    // Aspect-corrected vector from veiled sun/moon halation center
    vec2 bloomDelta = (uv - uBloomPos) * vec2(aspect, 1.0);
    float bloomDist = length(bloomDelta);

    // 2. Smooth laminar horizontal mist strata (anisotropically stretched horizontally)
    float drift = uTime * 0.11 + uFogRoll * 0.24;

    // Stratum A: Broad slow upper mist veil with gentle organic shear
    vec2 pUpper = vec2(uv.x * aspect * 0.42 - drift * 0.5, uv.y * 2.4);
    float warpA = fbm(pUpper + vec2(1.9, 3.4));
    float mistA = fbm(pUpper + vec2(warpA * 0.85, warpA * 0.24));

    // Stratum B: Mid-altitude silky horizontal fog ribbons undulating smoothly
    vec2 pMid = vec2(
      uv.x * aspect * 0.56 - drift * 1.05,
      uv.y * 3.85 + sin(uv.x * 2.4 - drift * 0.55) * 0.11
    );
    float mistB = fbm(pMid + vec2(warpA * 0.68, -drift * 0.08));

    // Stratum C: Dense ground-hugging rolling fog waves sweeping across lower half
    vec2 pLow = vec2(
      uv.x * aspect * 0.72 - drift * 1.65,
      uv.y * 4.8 - sin(uv.x * 3.1 - drift * 0.85) * 0.09
    );
    float mistC = fbm(pLow + vec2(mistB * 0.62, 2.2));

    // 3. Broad isotropic celestial fog halation (completely soft, zero crisp disc edge)
    float wideGlow = exp(-bloomDist * 1.65) * 0.40;
    float coreBloom = exp(-bloomDist * 4.2) * 0.30;
    float mistAtten = 1.0 - (uFogDensity * 0.34 + uFogRoll * 0.22) * smoothstep(0.32, 0.78, mistA);
    col += uBloomColor * (wideGlow + coreBloom) * uBloomStrength * clamp(mistAtten, 0.38, 1.08);

    // 4. Composite layered silky horizontal mist waves with lush sunlit crest vs shadow trough depth
    float upperBand = smoothstep(0.24, 0.78, mistA);
    vec3 upperCol = mix(uMistShadow, uMistHighlight, smoothstep(0.22, 0.82, mistB));
    col = mix(col, upperCol, upperBand * (0.26 + 0.24 * uFogDensity));

    float midCrest = smoothstep(0.34, 0.78, mistB);
    float midTrough = smoothstep(0.58, 0.24, mistB);
    float midHeightWeight = mix(1.0, 0.34, smoothstep(0.16, 0.96, uv.y));
    vec3 midCrestCol = mix(uMidFog, uMistHighlight, 0.58 + 0.32 * exp(-bloomDist * 1.8));
    col = mix(col, uMistShadow, midTrough * midHeightWeight * (0.16 + 0.14 * uFogDensity));
    col = mix(col, midCrestCol, clamp(midCrest * midHeightWeight * (0.42 + 0.28 * uFogDensity + 0.26 * uFogRoll), 0.0, 0.84));

    // 5. Dense lower ground-fog blanket rising higher during Dense mode or "Roll Fog Bank"
    float riseCeiling = 0.60 + uFogDensity * 0.22 + uFogRoll * 0.22;
    float groundMask = pow(1.0 - smoothstep(0.0, riseCeiling, uv.y), 1.38);
    float rollingWave = smoothstep(0.22, 0.76, mistC);
    float rollingBank = groundMask * (0.36 + 0.64 * rollingWave);
    vec3 bankCol = mix(uGroundFog, uMistHighlight, 0.44 + 0.26 * uFogRoll + 0.16 * rollingWave);
    col = mix(col, bankCol, clamp(rollingBank * (0.62 + 0.30 * uFogDensity + 0.28 * uFogRoll), 0.0, 0.90));

    // Gentle top framing to keep white hero text crisp and effortless to read
    float topDepth = smoothstep(0.56, 1.0, uv.y) * 0.11;
    col *= (1.0 - topDepth);

    // Subtle filmic vapor anti-banding micro-dither
    col += (hash(gl_FragCoord.xy + fract(uTime * 3.7) * 19.0) - 0.5) * 0.0055;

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
  return [
    lerp(cur[0], target[0], t),
    lerp(cur[1], target[1], t),
    lerp(cur[2], target[2], t),
  ];
}

export function FogCanvas({
  timeOfDay,
  intensity,
  manualRollTrigger,
  onGpuDetected,
}: FogCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const onGpuDetectedRef = useRef(onGpuDetected);
  const rollTriggerFnRef = useRef<(() => void) | null>(null);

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
    if (manualRollTrigger > 0) {
      rollTriggerFnRef.current?.();
    }
  }, [manualRollTrigger]);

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
    let uFogDensity: WebGLUniformLocation | null = null;
    let uFogRoll: WebGLUniformLocation | null = null;
    let uBloomStrength: WebGLUniformLocation | null = null;
    let uBloomPos: WebGLUniformLocation | null = null;
    let uZenith: WebGLUniformLocation | null = null;
    let uMidFog: WebGLUniformLocation | null = null;
    let uGroundFog: WebGLUniformLocation | null = null;
    let uMistHighlight: WebGLUniformLocation | null = null;
    let uMistShadow: WebGLUniformLocation | null = null;
    let uBloomColor: WebGLUniformLocation | null = null;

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
      uFogDensity = gl.getUniformLocation(program, 'uFogDensity');
      uFogRoll = gl.getUniformLocation(program, 'uFogRoll');
      uBloomStrength = gl.getUniformLocation(program, 'uBloomStrength');
      uBloomPos = gl.getUniformLocation(program, 'uBloomPos');
      uZenith = gl.getUniformLocation(program, 'uZenith');
      uMidFog = gl.getUniformLocation(program, 'uMidFog');
      uGroundFog = gl.getUniformLocation(program, 'uGroundFog');
      uMistHighlight = gl.getUniformLocation(program, 'uMistHighlight');
      uMistShadow = gl.getUniformLocation(program, 'uMistShadow');
      uBloomColor = gl.getUniformLocation(program, 'uBloomColor');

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

    let banks: FogBank[] = generateFogBanks(28, width, height, 8429);
    let ribbons: FogBank[] = generateFogBanks(16, width, height, 5173);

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

      banks = generateFogBanks(28, width, height, 8429);
      ribbons = generateFogBanks(16, width, height, 5173);
    };

    resize();
    window.addEventListener('resize', resize);

    const initPal = getFogSkyPalette(timeOfDayRef.current);
    const initPreset = getFogPreset(intensityRef.current);
    const curState: FogSkyPalette & { fogDensity: number } = {
      zenith: [...initPal.zenith],
      midFog: [...initPal.midFog],
      groundFog: [...initPal.groundFog],
      mistHighlight: [...initPal.mistHighlight],
      mistShadow: [...initPal.mistShadow],
      bloomColor: [...initPal.bloomColor],
      bloomPos: [...initPal.bloomPos],
      bloomStrength: initPal.bloomStrength,
      fallbackGradient: initPal.fallbackGradient,
      fogDensity: initPreset.fogDensity,
    };

    let simTime = 8.4;
    let lastNow = performance.now();
    let rollElapsed = 10;
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;

    rollTriggerFnRef.current = () => {
      rollElapsed = 0;
    };

    const drawFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.06, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;
      const dt = reducedMotion ? 0 : rawDt;
      const preset = getFogPreset(intensityRef.current);
      simTime += dt * preset.driftSpeed;

      const tod = timeOfDayRef.current;
      const targetPal = getFogSkyPalette(tod);

      const blend = Math.min(1, rawDt * 3.4);
      curState.zenith = lerpRgb(curState.zenith, targetPal.zenith, blend);
      curState.midFog = lerpRgb(curState.midFog, targetPal.midFog, blend);
      curState.groundFog = lerpRgb(curState.groundFog, targetPal.groundFog, blend);
      curState.mistHighlight = lerpRgb(curState.mistHighlight, targetPal.mistHighlight, blend);
      curState.mistShadow = lerpRgb(curState.mistShadow, targetPal.mistShadow, blend);
      curState.bloomColor = lerpRgb(curState.bloomColor, targetPal.bloomColor, blend);
      curState.bloomPos = [
        lerp(curState.bloomPos[0], targetPal.bloomPos[0], blend),
        lerp(curState.bloomPos[1], targetPal.bloomPos[1], blend),
      ];
      curState.bloomStrength = lerp(curState.bloomStrength, targetPal.bloomStrength, blend);
      curState.fogDensity = lerp(curState.fogDensity, preset.fogDensity, blend);

      if (!reducedMotion) {
        rollElapsed += rawDt;
      }
      const fogRoll = computeFogRollEnvelope(rollElapsed);

      // 1. Render WebGL Laminar Layered Fog Atmosphere
      if (gl && glReady && program) {
        gl.useProgram(program);
        gl.uniform2f(uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, simTime);
        gl.uniform1f(uFogDensity, curState.fogDensity);
        gl.uniform1f(uFogRoll, fogRoll);
        gl.uniform1f(uBloomStrength, curState.bloomStrength);
        gl.uniform2f(uBloomPos, curState.bloomPos[0], curState.bloomPos[1]);
        gl.uniform3f(uZenith, curState.zenith[0], curState.zenith[1], curState.zenith[2]);
        gl.uniform3f(uMidFog, curState.midFog[0], curState.midFog[1], curState.midFog[2]);
        gl.uniform3f(uGroundFog, curState.groundFog[0], curState.groundFog[1], curState.groundFog[2]);
        gl.uniform3f(
          uMistHighlight,
          curState.mistHighlight[0],
          curState.mistHighlight[1],
          curState.mistHighlight[2]
        );
        gl.uniform3f(
          uMistShadow,
          curState.mistShadow[0],
          curState.mistShadow[1],
          curState.mistShadow[2]
        );
        gl.uniform3f(
          uBloomColor,
          curState.bloomColor[0],
          curState.bloomColor[1],
          curState.bloomColor[2]
        );
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. Render 2D Silky Foreground Drifting Fog Banks & Elongated Mist Ribbons (zero speck dots)
      overlayCtx.clearRect(0, 0, width, height);

      const hiR = Math.round(curState.mistHighlight[0] * 255);
      const hiG = Math.round(curState.mistHighlight[1] * 255);
      const hiB = Math.round(curState.mistHighlight[2] * 255);
      const grR = Math.round(curState.groundFog[0] * 255);
      const grG = Math.round(curState.groundFog[1] * 255);
      const grB = Math.round(curState.groundFog[2] * 255);

      const activeBanks = Math.min(banks.length, preset.bankCount);
      const rollDriftMult = preset.driftSpeed * (1 + fogRoll * 1.15);

      for (let i = 0; i < activeBanks; i++) {
        const b = banks[i];
        if (!reducedMotion) {
          stepFogBank(b, rawDt, rollDriftMult, simTime, width);
        }

        const bAlpha = Math.min(
          0.34,
          b.alpha * (0.85 + curState.fogDensity * 0.65 + fogRoll * 0.78)
        );
        const yLift = b.layer === 1 ? -fogRoll * 46 : -fogRoll * 18;

        overlayCtx.save();
        overlayCtx.translate(b.x, b.y + yLift);
        overlayCtx.scale(1, (b.ry * 0.88) / b.rx);
        const g = overlayCtx.createRadialGradient(0, 0, b.rx * 0.06, 0, 0, b.rx);
        g.addColorStop(0, `rgba(${hiR}, ${hiG}, ${hiB}, ${bAlpha.toFixed(3)})`);
        g.addColorStop(0.52, `rgba(${grR}, ${grG}, ${grB}, ${(bAlpha * 0.56).toFixed(3)})`);
        g.addColorStop(1, `rgba(${grR}, ${grG}, ${grB}, 0)`);
        overlayCtx.fillStyle = g;
        overlayCtx.beginPath();
        overlayCtx.arc(0, 0, b.rx, 0, Math.PI * 2);
        overlayCtx.fill();
        overlayCtx.restore();
      }

      // Ultra-soft, horizontally elongated silky vapor ribbons drifting across lower-mid depth
      const activeRibbons = Math.min(
        ribbons.length,
        isSoftwareGl ? 10 : ribbons.length
      );
      for (let i = 0; i < activeRibbons; i++) {
        const r = ribbons[i];
        if (!reducedMotion) {
          stepFogBank(r, rawDt, rollDriftMult * 1.45, simTime + 3.1, width);
        }
        const rx = r.rx * 0.85;
        const ry = Math.max(18, r.ry * 0.34);
        const yPos = Math.max(height * 0.24, r.y) - fogRoll * 28;
        const rAlpha = Math.min(
          0.18,
          (0.032 + curState.fogDensity * 0.052 + fogRoll * 0.065) * (r.layer === 1 ? 1.15 : 0.75)
        );

        overlayCtx.save();
        overlayCtx.translate(r.x, yPos);
        overlayCtx.scale(1, ry / rx);
        const g = overlayCtx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
        g.addColorStop(0, `rgba(${hiR}, ${hiG}, ${hiB}, ${rAlpha.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${hiR}, ${hiG}, ${hiB}, ${(rAlpha * 0.42).toFixed(3)})`);
        g.addColorStop(1, `rgba(${hiR}, ${hiG}, ${hiB}, 0)`);
        overlayCtx.fillStyle = g;
        overlayCtx.beginPath();
        overlayCtx.arc(0, 0, rx, 0, Math.PI * 2);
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

  const fallbackBg = getFogSkyPalette(timeOfDay).fallbackGradient;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      style={{ background: fallbackBg }}
      aria-hidden="true"
      data-testid="fog-stage"
    >
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="fog-webgl-canvas"
      />
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full block"
        data-testid="fog-overlay-canvas"
      />
    </div>
  );
}

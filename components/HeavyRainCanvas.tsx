'use client';

import React, { useEffect, useRef } from 'react';
import type { StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  HeavyRainCollider,
  HeavyRainSplash,
  HeavyRainStreak,
  computeSquallEnvelope,
  generateHeavyRainStreaks,
  getHeavyRainPreset,
  getHeavyRainSkyPalette,
  stepHeavyRainStreak,
} from '@/lib/heavyRainEngine';

interface HeavyRainCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  uiVisible: boolean;
  manualSquallTrigger: number;
  onGpuDetected?: (isHardwareGpu: boolean) => void;
}

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Deep Pacific Northwest nimbostratus rain ceiling + sweeping diagonal rain curtains (zero lightning)
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;

  uniform vec2 u_res;
  uniform float u_time;
  uniform float u_cloudSpeed;
  uniform float u_curtainStrength;
  uniform float u_squall;
  uniform vec3 u_zenith;
  uniform vec3 u_midSky;
  uniform vec3 u_horizon;
  uniform vec3 u_cloudLight;
  uniform vec3 u_cloudDark;
  uniform vec3 u_curtainColor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.82, 0.57, -0.57, 0.82);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.03 + vec2(11.3, 6.8);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_res.x / max(1.0, u_res.y);

    // Saturated graphite-slate rain sky gradient
    vec3 sky = mix(u_horizon, u_midSky, smoothstep(0.0, 0.5, uv.y));
    sky = mix(sky, u_zenith, smoothstep(0.42, 1.0, uv.y));

    float t = u_time * (0.065 + u_cloudSpeed * 0.085);

    // Dense rolling upper nimbostratus rain deck
    vec2 pDeck = vec2(uv.x * aspect * 1.35 - t * 0.9, uv.y * 2.4);
    float deck = fbm(pDeck);

    // Darker rain-laden lower cloud bellies
    vec2 pLow = vec2(uv.x * aspect * 2.1 - t * 1.45, uv.y * 3.2 + deck * 0.35);
    float lowCloud = fbm(pLow);

    float upperMask = smoothstep(0.24, 0.95, uv.y);
    vec3 nimbostratus = mix(u_cloudDark, u_cloudLight, smoothstep(0.26, 0.78, deck * 0.55 + lowCloud * 0.45));
    sky = mix(sky, nimbostratus, upperMask * (0.68 + u_curtainStrength * 0.2));

    // Sweeping distant diagonal rain squall curtains descending from cloud base
    float shearX = uv.x * aspect * 2.8 + uv.y * 0.85 - t * 1.7;
    float curtainA = fbm(vec2(shearX, uv.y * 0.65 + u_time * 0.14));
    float curtainB = fbm(vec2(shearX * 1.7 + 3.4, uv.y * 0.9 + u_time * 0.22));
    float curtain = smoothstep(0.32, 0.78, curtainA * 0.6 + curtainB * 0.4);
    float curtainMask = smoothstep(0.92, 0.05, uv.y);

    sky = mix(sky, u_curtainColor, curtain * curtainMask * (u_curtainStrength + u_squall * 0.22) * 0.5);

    // Darken slightly as a dense squall wall passes
    sky *= 1.0 - u_squall * 0.12;

    // Subtle lower mist spray near the bottom edge
    float sprayMask = smoothstep(0.22, 0.0, uv.y);
    sky = mix(sky, u_curtainColor * 1.08, sprayMask * (0.16 + u_curtainStrength * 0.14 + u_squall * 0.12));

    // Micro-dither to prevent banding
    float dither = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(clamp(sky + dither, 0.0, 1.0), 1.0);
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
    const renderer = String(
      ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    ).toLowerCase();
    return /swiftshader|llvmpipe|software|mesa|basic render/.test(renderer);
  } catch {
    return false;
  }
}

export function HeavyRainCanvas({
  timeOfDay,
  intensity,
  uiVisible,
  manualSquallTrigger,
  onGpuDetected,
}: HeavyRainCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const uiVisibleRef = useRef<boolean>(uiVisible);
  const squallStartRef = useRef<number>(-999);
  const collidersRef = useRef<HeavyRainCollider[]>([]);
  const streaksRef = useRef<HeavyRainStreak[]>([]);
  const splashesRef = useRef<HeavyRainSplash[]>([]);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
  }, [timeOfDay]);

  useEffect(() => {
    intensityRef.current = intensity;
    const preset = getHeavyRainPreset(intensity);
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    streaksRef.current = generateHeavyRainStreaks(preset.streakCount, w, h, 8421);
  }, [intensity]);

  useEffect(() => {
    uiVisibleRef.current = uiVisible;
  }, [uiVisible]);

  useEffect(() => {
    if (manualSquallTrigger > 0) {
      squallStartRef.current = performance.now() / 1000;
    }
  }, [manualSquallTrigger]);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!glCanvas || !fxCanvas) return;

    const fxCtx = fxCanvas.getContext('2d');
    if (!fxCtx) return;

    const gl = glCanvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });

    const isSoftware = gl ? detectSoftwareGl(gl) : true;
    onGpuDetected?.(!isSoftware);

    let program: WebGLProgram | null = null;
    let uniforms: Record<string, WebGLUniformLocation | null> = {};

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (vs && fs) {
        const prog = gl.createProgram();
        if (prog) {
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            program = prog;
            gl.useProgram(program);

            const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
            const loc = gl.getAttribLocation(program, 'a_pos');
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

            uniforms = {
              res: gl.getUniformLocation(program, 'u_res'),
              time: gl.getUniformLocation(program, 'u_time'),
              cloudSpeed: gl.getUniformLocation(program, 'u_cloudSpeed'),
              curtainStrength: gl.getUniformLocation(program, 'u_curtainStrength'),
              squall: gl.getUniformLocation(program, 'u_squall'),
              zenith: gl.getUniformLocation(program, 'u_zenith'),
              midSky: gl.getUniformLocation(program, 'u_midSky'),
              horizon: gl.getUniformLocation(program, 'u_horizon'),
              cloudLight: gl.getUniformLocation(program, 'u_cloudLight'),
              cloudDark: gl.getUniformLocation(program, 'u_cloudDark'),
              curtainColor: gl.getUniformLocation(program, 'u_curtainColor'),
            };
          }
        }
      }
    }

    let cssWidth = window.innerWidth;
    let cssHeight = window.innerHeight;
    let fxDpr = Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2);

    const refreshColliders = () => {
      if (!uiVisibleRef.current) {
        collidersRef.current = [];
        return;
      }
      const nodes = document.querySelectorAll<HTMLElement>('[data-rain-collider="true"]');
      const rects: HeavyRainCollider[] = [];
      nodes.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 40 && r.top > 10 && r.top < cssHeight - 10) {
          rects.push({ left: r.left, right: r.right, top: r.top });
        }
      });
      collidersRef.current = rects;
    };

    const resize = () => {
      cssWidth = window.innerWidth;
      cssHeight = window.innerHeight;
      fxDpr = Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2);

      const glScale = isSoftware ? 0.36 : Math.min(window.devicePixelRatio || 1, 1.5);
      glCanvas.width = Math.max(240, Math.floor(cssWidth * glScale));
      glCanvas.height = Math.max(160, Math.floor(cssHeight * glScale));
      if (gl) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }

      fxCanvas.width = Math.floor(cssWidth * fxDpr);
      fxCanvas.height = Math.floor(cssHeight * fxDpr);
      fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);

      const preset = getHeavyRainPreset(intensityRef.current);
      streaksRef.current = generateHeavyRainStreaks(preset.streakCount, cssWidth, cssHeight, 8421);
      refreshColliders();
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', refreshColliders, { passive: true });

    let colliderTick = 0;
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastTime = performance.now() / 1000;
    const startTime = lastTime;

    const frame = () => {
      if (disposed) return;

      const now = performance.now() / 1000;
      const dt = Math.min(0.055, Math.max(0.008, now - lastTime));
      lastTime = now;
      const elapsed = now - startTime;

      colliderTick += dt;
      if (colliderTick > 0.65) {
        colliderTick = 0;
        refreshColliders();
      }

      const palette = getHeavyRainSkyPalette(timeOfDayRef.current);
      const preset = getHeavyRainPreset(intensityRef.current);
      const squallEnv = computeSquallEnvelope(now - squallStartRef.current);

      // 1. WebGL deep nimbostratus rain sky + diagonal rain squall curtains
      if (gl && program) {
        gl.uniform2f(uniforms.res, glCanvas.width, glCanvas.height);
        gl.uniform1f(uniforms.time, elapsed);
        gl.uniform1f(uniforms.cloudSpeed, preset.cloudSpeed);
        gl.uniform1f(uniforms.curtainStrength, preset.curtainStrength);
        gl.uniform1f(uniforms.squall, squallEnv);
        gl.uniform3fv(uniforms.zenith, palette.zenith);
        gl.uniform3fv(uniforms.midSky, palette.midSky);
        gl.uniform3fv(uniforms.horizon, palette.horizon);
        gl.uniform3fv(uniforms.cloudLight, palette.cloudLight);
        gl.uniform3fv(uniforms.cloudDark, palette.cloudDark);
        gl.uniform3fv(uniforms.curtainColor, palette.curtainColor);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. 2D multi-depth torrential rain sheets, card-edge splashes, and bottom wet spray
      fxCtx.clearRect(0, 0, cssWidth, cssHeight);

      const [sr, sg, sb] = palette.streakRgb;
      const [mr, mg, mb] = palette.sprayRgb;
      const streaks = streaksRef.current;
      const splashes = splashesRef.current;
      const activeColliders = uiVisibleRef.current ? collidersRef.current : [];

      fxCtx.lineCap = 'round';
      const windWave = Math.sin(elapsed * 0.9) * 0.08 + squallEnv * 0.24;

      for (let i = 0; i < streaks.length; i++) {
        const s = streaks[i];
        const hit = stepHeavyRainStreak(s, dt, squallEnv, cssWidth, cssHeight, activeColliders);

        if (hit && splashes.length < 95) {
          const count = hit.layer === 2 ? 3 : 2;
          for (let k = 0; k < count; k++) {
            const spread = (k - (count - 1) * 0.5) * 48 + (((i + k * 13) % 24) - 12);
            splashes.push({
              x: hit.hitX,
              y: hit.hitY - 0.5,
              vx: spread,
              vy: -(48 + ((i * 7 + k * 19) % 58)),
              radius: hit.layer === 2 ? 1.3 : 0.95,
              life: 0,
              maxLife: 0.28 + (i % 4) * 0.045,
            });
          }
        }

        const tiltRatio = s.slantX / Math.max(1, s.speedY) + windWave * 0.28;
        const len = s.length * (1 + squallEnv * 0.28);
        const dx = tiltRatio * len;
        const tailX = s.x - dx;
        const tailY = s.y - len;
        const alpha = Math.min(0.68, s.alpha * (0.9 + squallEnv * 0.28));

        const streakGrad = fxCtx.createLinearGradient(tailX, tailY, s.x, s.y);
        streakGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        streakGrad.addColorStop(0.55, `rgba(${sr}, ${sg}, ${sb}, ${(alpha * 0.45).toFixed(3)})`);
        streakGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, ${alpha.toFixed(3)})`);

        fxCtx.strokeStyle = streakGrad;
        fxCtx.lineWidth = s.width;
        fxCtx.beginPath();
        fxCtx.moveTo(tailX, tailY);
        fxCtx.lineTo(s.x, s.y);
        fxCtx.stroke();
      }

      // Energetic bouncing splash droplets on iOS Weather glass card top rims
      for (let i = splashes.length - 1; i >= 0; i--) {
        const p = splashes[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          splashes.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 380 * dt;

        const fade = 1 - p.life / p.maxLife;
        fxCtx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${(fade * 0.62).toFixed(3)})`;
        fxCtx.beginPath();
        fxCtx.arc(p.x, p.y, p.radius * (0.65 + fade * 0.35), 0, Math.PI * 2);
        fxCtx.fill();
      }

      // Soft bottom wet spray mist rising during heavy rain
      const sprayH = cssHeight * 0.16;
      const sprayGrad = fxCtx.createLinearGradient(0, cssHeight - sprayH, 0, cssHeight);
      const sprayAlpha = 0.08 + preset.curtainStrength * 0.1 + squallEnv * 0.09;
      sprayGrad.addColorStop(0, `rgba(${mr}, ${mg}, ${mb}, 0)`);
      sprayGrad.addColorStop(1, `rgba(${mr}, ${mg}, ${mb}, ${sprayAlpha.toFixed(3)})`);
      fxCtx.fillStyle = sprayGrad;
      fxCtx.fillRect(0, cssHeight - sprayH, cssWidth, sprayH);

      if (isSoftware) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(frame);
        }, 46);
      } else {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', refreshColliders);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [onGpuDetected]);

  const fallbackPalette = getHeavyRainSkyPalette(timeOfDay);

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none"
      style={{ background: fallbackPalette.fallbackGradient }}
      aria-hidden="true"
    >
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full block"
      />
      <canvas
        ref={fxCanvasRef}
        className="absolute inset-0 w-full h-full block"
      />
    </div>
  );
}

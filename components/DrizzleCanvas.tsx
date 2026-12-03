'use client';

import React, { useEffect, useRef } from 'react';
import type { StormIntensity, TimeOfDay } from '@/lib/stormEngine';
import {
  DrizzleColliderRect,
  DrizzleDrop,
  DrizzleMicroBead,
  computeDrizzleShowerEnvelope,
  generateDrizzleDrops,
  getDrizzlePreset,
  getDrizzleSkyPalette,
  stepDrizzleDrop,
} from '@/lib/drizzleEngine';

interface DrizzleCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  uiVisible: boolean;
  manualShowerTrigger: number;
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

// Soft iOS Weather overcast stratus ceiling + hanging silver drizzle mist veil
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;

  uniform vec2 u_res;
  uniform float u_time;
  uniform float u_cloudSpeed;
  uniform float u_mistVeil;
  uniform float u_shower;
  uniform vec3 u_zenith;
  uniform vec3 u_midSky;
  uniform vec3 u_horizon;
  uniform vec3 u_stratusLit;
  uniform vec3 u_stratusShade;
  uniform vec3 u_mistColor;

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
    mat2 rot = mat2(0.84, 0.54, -0.54, 0.84);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.02 + vec2(9.1, 5.4);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_res.x / max(1.0, u_res.y);

    // Calm silver overcast vertical sky gradient
    vec3 sky = mix(u_horizon, u_midSky, smoothstep(0.0, 0.52, uv.y));
    sky = mix(sky, u_zenith, smoothstep(0.45, 1.0, uv.y));

    float t = u_time * (0.045 + u_cloudSpeed * 0.06);

    // High smooth nimbostratus blanket
    vec2 pUpper = vec2(uv.x * aspect * 1.15 - t * 0.65, uv.y * 2.35);
    float nUpper = fbm(pUpper);

    // Lower soft undulating drizzle clouds
    vec2 pLower = vec2(uv.x * aspect * 1.85 - t * 1.05, uv.y * 3.1 + nUpper * 0.3);
    float nLower = fbm(pLower);

    float upperBand = smoothstep(0.28, 0.92, uv.y);
    vec3 stratus = mix(u_stratusShade, u_stratusLit, smoothstep(0.25, 0.78, nUpper * 0.6 + nLower * 0.4));
    sky = mix(sky, stratus, upperBand * (0.58 + u_mistVeil * 0.24));

    // Faint diffuse bright silver break near top-center like damp daylight filtering through stratus
    float softDayGlow = exp(-length((uv - vec2(0.55, 0.82)) * vec2(aspect * 0.55, 1.35)) * 1.45);
    sky += u_stratusLit * softDayGlow * (0.12 - u_shower * 0.04);

    // Soft hanging misty drizzle veil softening the mid-to-lower horizon
    vec2 pVeil = vec2(uv.x * aspect * 2.2 - t * 0.45, uv.y * 1.4 + u_time * 0.03);
    float veilNoise = fbm(pVeil);
    float veilMask = smoothstep(0.75, 0.0, uv.y) * (0.35 + veilNoise * 0.65);
    sky = mix(sky, u_mistColor, veilMask * (u_mistVeil + u_shower * 0.16) * 0.56);

    // Subtle darkening during a passing drizzle shower
    sky *= 1.0 - u_shower * 0.07;

    // Micro-dither to prevent 8-bit banding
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

export function DrizzleCanvas({
  timeOfDay,
  intensity,
  uiVisible,
  manualShowerTrigger,
  onGpuDetected,
}: DrizzleCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const uiVisibleRef = useRef<boolean>(uiVisible);
  const showerStartRef = useRef<number>(-999);
  const collidersRef = useRef<DrizzleColliderRect[]>([]);
  const dropsRef = useRef<DrizzleDrop[]>([]);
  const beadsRef = useRef<DrizzleMicroBead[]>([]);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
  }, [timeOfDay]);

  useEffect(() => {
    intensityRef.current = intensity;
    const preset = getDrizzlePreset(intensity);
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    dropsRef.current = generateDrizzleDrops(preset.dropCount, w, h, 7331);
  }, [intensity]);

  useEffect(() => {
    uiVisibleRef.current = uiVisible;
  }, [uiVisible]);

  useEffect(() => {
    if (manualShowerTrigger > 0) {
      showerStartRef.current = performance.now() / 1000;
    }
  }, [manualShowerTrigger]);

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
              mistVeil: gl.getUniformLocation(program, 'u_mistVeil'),
              shower: gl.getUniformLocation(program, 'u_shower'),
              zenith: gl.getUniformLocation(program, 'u_zenith'),
              midSky: gl.getUniformLocation(program, 'u_midSky'),
              horizon: gl.getUniformLocation(program, 'u_horizon'),
              stratusLit: gl.getUniformLocation(program, 'u_stratusLit'),
              stratusShade: gl.getUniformLocation(program, 'u_stratusShade'),
              mistColor: gl.getUniformLocation(program, 'u_mistColor'),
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
      const rects: DrizzleColliderRect[] = [];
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

      const preset = getDrizzlePreset(intensityRef.current);
      dropsRef.current = generateDrizzleDrops(preset.dropCount, cssWidth, cssHeight, 7331);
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
      const dt = Math.min(0.06, Math.max(0.008, now - lastTime));
      lastTime = now;
      const elapsed = now - startTime;

      colliderTick += dt;
      if (colliderTick > 0.65) {
        colliderTick = 0;
        refreshColliders();
      }

      const palette = getDrizzleSkyPalette(timeOfDayRef.current);
      const preset = getDrizzlePreset(intensityRef.current);
      const showerEnv = computeDrizzleShowerEnvelope(now - showerStartRef.current);

      // 1. WebGL soft silver overcast stratus sky
      if (gl && program) {
        gl.uniform2f(uniforms.res, glCanvas.width, glCanvas.height);
        gl.uniform1f(uniforms.time, elapsed);
        gl.uniform1f(uniforms.cloudSpeed, preset.cloudSpeed);
        gl.uniform1f(uniforms.mistVeil, preset.mistVeilStrength);
        gl.uniform1f(uniforms.shower, showerEnv);
        gl.uniform3fv(uniforms.zenith, palette.zenith);
        gl.uniform3fv(uniforms.midSky, palette.midSky);
        gl.uniform3fv(uniforms.horizon, palette.horizon);
        gl.uniform3fv(uniforms.stratusLit, palette.stratusLit);
        gl.uniform3fv(uniforms.stratusShade, palette.stratusShade);
        gl.uniform3fv(uniforms.mistColor, palette.mistVeil);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. 2D delicate silver drizzle filaments & tiny card-rim micro-beads
      fxCtx.clearRect(0, 0, cssWidth, cssHeight);

      const [dr, dg, db] = palette.dropRgb;
      const drops = dropsRef.current;
      const beads = beadsRef.current;
      const activeColliders = uiVisibleRef.current ? collidersRef.current : [];

      fxCtx.lineCap = 'round';
      const gentleSway = Math.sin(elapsed * 0.7) * 0.12;

      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        const hit = stepDrizzleDrop(d, dt, showerEnv, cssWidth, cssHeight, activeColliders);

        if (hit && beads.length < 38) {
          for (let k = 0; k < 2; k++) {
            const dir = k === 0 ? -1 : 1;
            beads.push({
              x: hit.hitX + dir * 1.5,
              y: hit.hitY - 0.5,
              vx: dir * (14 + ((i + k * 7) % 18)),
              vy: -(22 + ((i * 3 + k * 11) % 24)),
              radius: 0.75 + (k % 2) * 0.35,
              life: 0,
              maxLife: 0.24 + (i % 4) * 0.04,
            });
          }
        }

        const tiltDx = (d.driftX / Math.max(1, d.speedY) + gentleSway * 0.25) * d.length;
        const alpha = Math.min(0.46, d.alpha * (1 + showerEnv * 0.35));

        fxCtx.strokeStyle = `rgba(${dr}, ${dg}, ${db}, ${alpha.toFixed(3)})`;
        fxCtx.lineWidth = d.width;
        fxCtx.beginPath();
        fxCtx.moveTo(d.x, d.y);
        fxCtx.lineTo(d.x - tiltDx, d.y - d.length);
        fxCtx.stroke();
      }

      // Tiny delicate micro-beads rising off glass card rims
      for (let i = beads.length - 1; i >= 0; i--) {
        const b = beads[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          beads.splice(i, 1);
          continue;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 210 * dt;

        const fade = 1 - b.life / b.maxLife;
        fxCtx.fillStyle = `rgba(${dr}, ${dg}, ${db}, ${(fade * 0.42).toFixed(3)})`;
        fxCtx.beginPath();
        fxCtx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        fxCtx.fill();
      }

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

  const fallbackPalette = getDrizzleSkyPalette(timeOfDay);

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

'use client';

import React, { useEffect, useRef } from 'react';
import {
  CardCollider,
  LightningSegment,
  RGBTuple,
  SkyPalette,
  SplashParticle,
  StormIntensity,
  TimeOfDay,
  computeLightningEnvelope,
  computeRainVelocity,
  detectCardEdgeCollision,
  generateLightningBolt,
  getSkyPalette,
  getStormPreset,
} from '@/lib/stormEngine';

export interface StrikeInfo {
  id: number;
  distanceMiles: number;
  bearing: string;
  hasBolt: boolean;
}

interface ThunderstormCanvasProps {
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  uiVisible: boolean;
  manualStrikeTrigger: number;
  onStrike?: (info: StrikeInfo) => void;
  onGpuDetected?: (isHardwareGpu: boolean) => void;
}

interface ActiveLightning {
  id: number;
  nx: number; // Normalized [0, 1] X in viewport
  ny: number; // Normalized [0, 1] Y in viewport (0 = top)
  elapsed: number;
  duration: number;
  doubleStrike: boolean;
  radius: number;
  peakStrength: number;
  boltSegments: LightningSegment[] | null;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speedMult: number;
  alpha: number;
  width: number;
  layer: 0 | 1 | 2; // 0 = far, 1 = mid, 2 = near
  canCollide: boolean;
}

interface TopRimBead {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  width: number;
}

const VERTEX_SHADER_SRC = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

function buildFragmentShader(octaves: number): string {
  return `
precision mediump float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform float uCloudCoverage;
uniform vec3 uZenith;
uniform vec3 uMidSky;
uniform vec3 uHorizon;
uniform vec3 uCloudLight;
uniform vec3 uCloudShadow;
uniform vec3 uCloudDeep;
uniform vec3 uLightningTint;
uniform vec4 uBolt1; // xy = screen UV (y=1 top), z = intensity, w = radius
uniform vec4 uBolt2;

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

// Smooth billowing FBM for volumetric cloud decks
float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < ${octaves}; i++) {
    value += amp * noise(p);
    p = rot * p * 2.04 + vec2(11.3, 7.7);
    amp *= 0.5;
  }
  return value;
}

// Rounded cumulus puff noise (inverts sharp creases into puffy convex domes)
float billowFbm(vec2 p) {
  float value = 0.0;
  float amp = 0.54;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < ${octaves}; i++) {
    float n = noise(p);
    float puff = 1.0 - abs(n * 2.0 - 1.0);
    value += amp * puff * puff;
    p = rot * p * 2.08 + vec2(5.2, 13.1);
    amp *= 0.48;
  }
  return value;
}

// Soft organic bulbous lobe field for drooping Mammatus pouches under severe Cumulonimbus anvils
vec2 worleyPouch(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float bulb = 0.0;
  float upperShade = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 cell = i + g;
      vec2 o = vec2(hash21(cell), hash21(cell + vec2(17.3, 41.7)));
      vec2 r = g + (0.16 + 0.68 * o) - f;
      float d = length(r * vec2(1.02, 1.18));
      float lobe = pow(clamp(1.0 - d * 1.12, 0.0, 1.0), 1.85);
      float belly = clamp(0.55 - r.y * 0.72, 0.0, 1.0);
      if (lobe > bulb) {
        bulb = lobe;
        upperShade = belly;
      }
    }
  }
  return vec2(bulb, upperShade);
}

float boltScatter(vec2 uv, vec4 bolt, float aspect) {
  if (bolt.z <= 0.002) return 0.0;
  vec2 delta = uv - bolt.xy;
  delta.x *= aspect;
  float dist = length(delta);
  // Bright cloud-pocket core + wide atmospheric scatter bloom
  float core = exp(-dist * dist / (bolt.w * bolt.w * 0.16));
  float halo = exp(-dist / (bolt.w * 0.92));
  return bolt.z * (core * 1.35 + halo * 0.62);
}

void main() {
  vec2 uv = vUv; // y = 1 at top, y = 0 at bottom
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  // 1. Authentic iOS Weather vertical storm sky gradient
  float midBlend = smoothstep(0.0, 0.54, uv.y);
  float topBlend = smoothstep(0.38, 1.0, uv.y);
  vec3 sky = mix(uHorizon, uMidSky, midBlend);
  sky = mix(sky, uZenith, topBlend);
  sky += uHorizon * pow(1.0 - uv.y, 2.8) * 0.16;

  // 2. Multi-depth sculpted cumulonimbus storm cloud decks (Apple Weather style)
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
  float drift = uTime * 0.028;

  // Domain warp for realistic turbulent storm billows
  vec2 warp = vec2(
    fbm(p * vec2(1.45, 2.2) + vec2(drift * 0.6, 0.0)),
    fbm(p * vec2(1.45, 2.2) + vec2(-drift * 0.4, 3.7))
  );

  // Back layer: luminous overcast upper thunderheads & cloud fissures
  vec2 upperCoord = p * vec2(1.7, 2.75) + vec2(drift * 0.55, 0.0) + (warp - 0.5) * 0.55;
  float upperPuff = billowFbm(upperCoord);
  float upperMask = smoothstep(0.28, 0.85, upperPuff) * smoothstep(0.14, 0.72, uv.y);

  // Mid layer: thick sculpted cumulonimbus billows across top 75% of sky
  vec2 midCoord = p * vec2(2.35, 3.65) + vec2(drift * 1.05, 1.4) + (warp - 0.5) * 0.68;
  float midDensity = mix(fbm(midCoord), billowFbm(midCoord * 0.92), 0.58);
  // Directional top-left overcast light derivative for crisp 3D cloud-ridge shading
  float ridgeGrad = fbm(midCoord + vec2(-0.07, 0.13));
  float crestLight = clamp((midDensity - ridgeGrad) * 3.8 + 0.44, 0.0, 1.0);

  // Low foreground storm shelf: dark heavy rain-bearing cloud bellies rolling overhead
  vec2 shelfCoord = p * vec2(2.9, 4.8) + vec2(drift * 1.75, 4.1) + (warp - 0.5) * 0.48;
  float shelfRaw = fbm(shelfCoord);
  float shelfMask = smoothstep(0.56 - uCloudCoverage * 0.24, 0.84, shelfRaw) * smoothstep(0.32, 0.92, uv.y);

  // Combine mid cloud density with vertical canopy shaping
  float canopyEnvelope = smoothstep(0.05, 0.68, uv.y);
  float midMask = smoothstep(0.66 - uCloudCoverage * 0.46, 0.88, midDensity) * canopyEnvelope;

  // Shade upper deck -> mid billowing deck -> dark foreground storm shelf
  vec3 col = mix(sky, mix(uMidSky, uCloudLight, 0.65), upperMask * 0.48);

  vec3 midCloudCol = mix(uCloudShadow, uCloudLight, pow(crestLight, 1.15) * (0.45 + 0.55 * uv.y));
  midCloudCol = mix(midCloudCol, uCloudDeep, smoothstep(0.35, 0.78, midDensity) * (1.0 - crestLight) * 0.62);
  col = mix(col, midCloudCol, clamp(midMask * 0.94, 0.0, 0.96));

  // Heavy dark foreground storm cloud bellies for dramatic Apple Weather depth
  vec3 shelfCol = mix(uCloudDeep, uCloudShadow, crestLight * 0.42);
  col = mix(col, shelfCol, clamp(shelfMask * 0.78, 0.0, 0.82));

  // Severe supercell Mammatus hanging pouch lobes beneath the Cumulonimbus anvil
  float mamWeight = smoothstep(0.86, 0.94, uCloudCoverage);
  if (mamWeight > 0.02) {
    vec2 mamWarp = (warp - 0.5) * 0.65;
    vec2 mamUv = p * vec2(3.6, 4.6) + vec2(drift * 1.05, 0.0) + mamWarp;
    vec2 pouch = worleyPouch(mamUv);
    float puffTex = billowFbm(p * vec2(3.8, 5.2) + vec2(drift * 0.9, 1.3) + mamWarp * 0.5);
    float softBulb = clamp(pouch.x * 0.72 + puffTex * 0.30, 0.0, 1.0);
    float mamMask = smoothstep(0.32, 0.64, uv.y) * smoothstep(1.0, 0.84, uv.y) * mamWeight;
    vec3 mamCol = mix(uCloudDeep * 0.64, mix(uCloudShadow, uCloudLight, clamp(softBulb * 0.68 + pouch.y * 0.35, 0.0, 1.0)), smoothstep(0.14, 0.80, softBulb));
    col = mix(col, mamCol, clamp(mamMask * 0.76, 0.0, 0.82));
  }

  // Soft descending rain-curtain mist near lower third
  float rainMist = smoothstep(0.62, 0.0, uv.y) * (0.14 + 0.18 * upperPuff);
  col = mix(col, mix(uMidSky, uHorizon, 0.62), rainMist * 0.44);

  // 3. Signature iOS Weather Internal Subsurface Sheet Lightning
  // Illuminates cloud fissures & upper billows from WITHIN while keeping dense foreground bellies in dramatic relief!
  float scatter1 = boltScatter(uv, uBolt1, aspect);
  float scatter2 = boltScatter(uv, uBolt2, aspect);
  float totalScatter = clamp(scatter1 + scatter2, 0.0, 1.85);

  if (totalScatter > 0.001) {
    // Thin openings & billowing crests glow brilliantly; dense foreground shelf casts dark backlit silhouette
    float internalGlow = (0.38 + 0.85 * upperPuff + 0.55 * pow(crestLight, 1.5)) * (1.0 - shelfMask * 0.58);
    // Silver-blue backlit rim along the edges of dark foreground clouds
    float shelfRim = smoothstep(0.18, 0.58, shelfMask) * (1.0 - smoothstep(0.58, 0.86, shelfMask)) * 1.1;
    float ambientLift = (uBolt1.z + uBolt2.z) * (0.08 + 0.1 * (1.0 - uv.y));

    col += uLightningTint * (totalScatter * (internalGlow * 0.62 + shelfRim * 0.45) + ambientLift);
  }

  // Subtle atmospheric framing vignette
  vec2 vigUv = uv * (1.0 - uv);
  float vig = pow(clamp(vigUv.x * vigUv.y * 15.0, 0.0, 1.0), 0.15);
  col *= mix(0.85, 1.0, vig);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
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

function lerpColor(current: RGBTuple, target: RGBTuple, alpha: number): void {
  current[0] += (target[0] - current[0]) * alpha;
  current[1] += (target[1] - current[1]) * alpha;
  current[2] += (target[2] - current[2]) * alpha;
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

const BEARINGS = ['SW', 'WSW', 'SSW', 'W', 'S', 'WNW'];

export function ThunderstormCanvas({
  timeOfDay,
  intensity,
  uiVisible,
  manualStrikeTrigger,
  onStrike,
  onGpuDetected,
}: ThunderstormCanvasProps) {
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splashCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Store latest props in refs so WebGL context is mounted ONCE and never torn down on state changes
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const uiVisibleRef = useRef<boolean>(uiVisible);
  const onStrikeRef = useRef(onStrike);
  const onGpuDetectedRef = useRef(onGpuDetected);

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
    onStrikeRef.current = onStrike;
  }, [onStrike]);

  useEffect(() => {
    onGpuDetectedRef.current = onGpuDetected;
  }, [onGpuDetected]);

  // Ref for triggering a manual lightning strike from outside the loop
  const pendingManualStrikeRef = useRef(false);
  const prevTriggerRef = useRef(manualStrikeTrigger);

  useEffect(() => {
    if (manualStrikeTrigger !== prevTriggerRef.current) {
      prevTriggerRef.current = manualStrikeTrigger;
      pendingManualStrikeRef.current = true;
    }
  }, [manualStrikeTrigger]);

  useEffect(() => {
    const skyCanvas = skyCanvasRef.current;
    const rainCanvas = rainCanvasRef.current;
    const splashCanvas = splashCanvasRef.current;
    if (!skyCanvas || !rainCanvas || !splashCanvas) return;

    const rainCtx = rainCanvas.getContext('2d');
    const splashCtx = splashCanvas.getContext('2d');
    if (!rainCtx || !splashCtx) return;

    // Respect prefers-reduced-motion
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
    };
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    // Initialize WebGL context for volumetric storm clouds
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
      // 4 octaves even on software GL gives sculpted cumulonimbus detail while staying light at 0.36x scale
      const octaves = isSoftwareGl ? 4 : 5;
      const vs = compileShader(ctx, ctx.VERTEX_SHADER, VERTEX_SHADER_SRC);
      const fs = compileShader(ctx, ctx.FRAGMENT_SHADER, buildFragmentShader(octaves));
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
        uCloudCoverage: ctx.getUniformLocation(prog, 'uCloudCoverage'),
        uZenith: ctx.getUniformLocation(prog, 'uZenith'),
        uMidSky: ctx.getUniformLocation(prog, 'uMidSky'),
        uHorizon: ctx.getUniformLocation(prog, 'uHorizon'),
        uCloudLight: ctx.getUniformLocation(prog, 'uCloudLight'),
        uCloudShadow: ctx.getUniformLocation(prog, 'uCloudShadow'),
        uCloudDeep: ctx.getUniformLocation(prog, 'uCloudDeep'),
        uLightningTint: ctx.getUniformLocation(prog, 'uLightningTint'),
        uBolt1: ctx.getUniformLocation(prog, 'uBolt1'),
        uBolt2: ctx.getUniformLocation(prog, 'uBolt2'),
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
      if (gl) {
        initWebGLProgram(gl);
      }
    };
    skyCanvas.addEventListener('webglcontextlost', handleContextLost);
    skyCanvas.addEventListener('webglcontextrestored', handleContextRestored);

    // Viewport sizing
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

      rainCanvas.width = Math.floor(width * dpr2D);
      rainCanvas.height = Math.floor(height * dpr2D);
      rainCtx.setTransform(dpr2D, 0, 0, dpr2D, 0, 0);

      splashCanvas.width = Math.floor(width * dpr2D);
      splashCanvas.height = Math.floor(height * dpr2D);
      splashCtx.setTransform(dpr2D, 0, 0, dpr2D, 0, 0);
    };
    resize();

    // Track visible glass card top edges for authentic iOS Weather rain-bounce splashes
    let colliders: CardCollider[] = [];
    const measureColliders = () => {
      if (!uiVisibleRef.current) {
        colliders = [];
        return;
      }
      const nodes = document.querySelectorAll<HTMLElement>('[data-rain-collider="true"]');
      const next: CardCollider[] = [];
      nodes.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 40 && r.bottom > 0 && r.top < height) {
          next.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
        }
      });
      colliders = next;
    };

    let colliderRefreshPending = false;
    const scheduleColliderMeasure = () => {
      if (colliderRefreshPending) return;
      colliderRefreshPending = true;
      window.requestAnimationFrame(() => {
        colliderRefreshPending = false;
        measureColliders();
      });
    };

    window.addEventListener('resize', resize);
    window.addEventListener('resize', scheduleColliderMeasure);
    window.addEventListener('scroll', scheduleColliderMeasure, { passive: true });
    const initialMeasureTimer = window.setTimeout(measureColliders, 120);

    // Smoothly interpolated palette state (enables silky iOS Day <-> Dusk <-> Night transitions)
    const initPal = getSkyPalette(timeOfDayRef.current);
    const curPalette: Omit<SkyPalette, 'fallbackGradient' | 'rainTint'> = {
      zenith: [...initPal.zenith],
      midSky: [...initPal.midSky],
      horizon: [...initPal.horizon],
      cloudLight: [...initPal.cloudLight],
      cloudShadow: [...initPal.cloudShadow],
      cloudDeep: [...initPal.cloudDeep],
      lightningTint: [...initPal.lightningTint],
    };
    let curCloudCoverage = getStormPreset(intensityRef.current).cloudCoverage;
    let curWindAngle = getStormPreset(intensityRef.current).windAngleRad;
    let curSpeedScale = getStormPreset(intensityRef.current).baseSpeed;

    // Pre-allocate raindrop pool sized for 'severe' max count so changing intensity allocates zero garbage
    const maxPreset = getStormPreset('severe');
    const maxDrops = maxPreset.farDropCount + maxPreset.midDropCount + maxPreset.nearDropCount;
    const drops: RainDrop[] = new Array(maxDrops);

    const initDrop = (idx: number, randomY: boolean): RainDrop => {
      let layer: 0 | 1 | 2 = 0;
      if (idx >= maxPreset.farDropCount + maxPreset.midDropCount) {
        layer = 2;
      } else if (idx >= maxPreset.farDropCount) {
        layer = 1;
      }

      const len =
        layer === 0
          ? 15 + Math.random() * 11
          : layer === 1
          ? 24 + Math.random() * 16
          : 34 + Math.random() * 22;
      const speedMult =
        layer === 0
          ? 0.56 + Math.random() * 0.18
          : layer === 1
          ? 0.88 + Math.random() * 0.22
          : 1.2 + Math.random() * 0.34;
      const alpha =
        layer === 0
          ? 0.08 + Math.random() * 0.08
          : layer === 1
          ? 0.15 + Math.random() * 0.12
          : 0.24 + Math.random() * 0.18;
      const widthPx = layer === 0 ? 0.55 : layer === 1 ? 0.8 : 1.1;

      return {
        x: Math.random() * (width + 260) - 60,
        y: randomY ? Math.random() * height : -len - Math.random() * 80,
        len,
        speedMult,
        alpha,
        width: widthPx,
        layer,
        canCollide: layer >= 1 && Math.random() < 0.44,
      };
    };

    for (let i = 0; i < maxDrops; i++) {
      drops[i] = initDrop(i, true);
    }

    const activeLightnings: ActiveLightning[] = [];
    const splashes: SplashParticle[] = [];
    const rimBeads: TopRimBead[] = [];
    let strikeSeq = 1;
    let nextAutoStrikeIn = 2.0;
    let seedCounter = 101;

    const spawnLightning = (forced = false) => {
      const preset = getStormPreset(intensityRef.current);
      const nx = forced
        ? 0.2 + Math.random() * 0.6
        : 0.14 + Math.random() * 0.72;
      const ny = forced
        ? 0.09 + Math.random() * 0.14
        : 0.08 + Math.random() * 0.2;

      const hasBolt = forced ? true : Math.random() < preset.boltProbability;
      const doubleStrike = forced ? true : Math.random() < 0.78;
      const duration = 0.58 + Math.random() * 0.38;
      const radius = 0.32 + Math.random() * 0.26;
      const peakStrength = forced
        ? 1.12
        : intensityRef.current === 'severe'
        ? 0.94 + Math.random() * 0.28
        : 0.68 + Math.random() * 0.36;

      let boltSegments: LightningSegment[] | null = null;
      if (hasBolt) {
        const originX = nx * width;
        const originY = Math.max(4, ny * height * 0.68);
        const boltHeight = height * (0.28 + Math.random() * 0.24);
        const spread = Math.min(width * 0.2, 220);
        boltSegments = generateLightningBolt(originX, originY, boltHeight, spread, seedCounter++);
      }

      const id = strikeSeq++;
      activeLightnings.push({
        id,
        nx,
        ny,
        elapsed: 0,
        duration,
        doubleStrike,
        radius,
        peakStrength,
        boltSegments,
      });

      if (activeLightnings.length > 2) {
        activeLightnings.shift();
      }

      const distMiles = Number((1.1 + Math.random() * 5.8).toFixed(1));
      const bearing = BEARINGS[id % BEARINGS.length];
      onStrikeRef.current?.({ id, distanceMiles: distMiles, bearing, hasBolt });
    };

    let simTime = 0;
    let lastTimestamp = performance.now();
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let colliderCheckAccum = 0;
    let lastUiVisible = uiVisibleRef.current;

    const stepFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const preset = getStormPreset(intensityRef.current);
      const targetPal = getSkyPalette(timeOfDayRef.current);
      const motionMult = prefersReducedMotion ? 0.28 : 1.0;

      colliderCheckAccum += rawDt;
      if (uiVisibleRef.current !== lastUiVisible || colliderCheckAccum > 0.75) {
        lastUiVisible = uiVisibleRef.current;
        colliderCheckAccum = 0;
        measureColliders();
      }

      const lerpFactor = 1 - Math.exp(-3.4 * rawDt);
      lerpColor(curPalette.zenith, targetPal.zenith, lerpFactor);
      lerpColor(curPalette.midSky, targetPal.midSky, lerpFactor);
      lerpColor(curPalette.horizon, targetPal.horizon, lerpFactor);
      lerpColor(curPalette.cloudLight, targetPal.cloudLight, lerpFactor);
      lerpColor(curPalette.cloudShadow, targetPal.cloudShadow, lerpFactor);
      lerpColor(curPalette.cloudDeep, targetPal.cloudDeep, lerpFactor);
      lerpColor(curPalette.lightningTint, targetPal.lightningTint, lerpFactor);

      curCloudCoverage += (preset.cloudCoverage - curCloudCoverage) * lerpFactor;
      curWindAngle += (preset.windAngleRad - curWindAngle) * lerpFactor;
      curSpeedScale += (preset.baseSpeed - curSpeedScale) * lerpFactor;

      simTime += rawDt * preset.cloudSpeed * motionMult;

      if (pendingManualStrikeRef.current) {
        pendingManualStrikeRef.current = false;
        spawnLightning(true);
        nextAutoStrikeIn =
          preset.minStrikeIntervalSec +
          Math.random() * (preset.maxStrikeIntervalSec - preset.minStrikeIntervalSec);
      } else if (!prefersReducedMotion) {
        nextAutoStrikeIn -= rawDt;
        if (nextAutoStrikeIn <= 0) {
          spawnLightning(false);
          nextAutoStrikeIn =
            preset.minStrikeIntervalSec +
            Math.random() * (preset.maxStrikeIntervalSec - preset.minStrikeIntervalSec);
        }
      }

      let totalFlash = 0;
      const boltUniforms: [number, number, number, number][] = [
        [0.5, 0.8, 0, 0.3],
        [0.5, 0.8, 0, 0.3],
      ];

      for (let i = activeLightnings.length - 1; i >= 0; i--) {
        const l = activeLightnings[i];
        l.elapsed += rawDt;
        if (l.elapsed >= l.duration) {
          activeLightnings.splice(i, 1);
          continue;
        }
        const env = computeLightningEnvelope(l.elapsed, l.duration, l.doubleStrike) * l.peakStrength;
        const effectiveEnv = prefersReducedMotion ? env * 0.4 : env;
        totalFlash = Math.min(1.25, totalFlash + effectiveEnv);
        if (i < 2) {
          boltUniforms[i] = [l.nx, 1.0 - l.ny, effectiveEnv, l.radius];
        }
      }

      // 1. Render WebGL volumetric cumulonimbus clouds + internal sheet lightning
      if (gl && program && buffer && !contextLost) {
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.uniform2f(uniforms.uResolution, skyCanvas.width, skyCanvas.height);
        gl.uniform1f(uniforms.uTime, simTime);
        gl.uniform1f(uniforms.uCloudCoverage, curCloudCoverage);
        gl.uniform3fv(uniforms.uZenith, curPalette.zenith);
        gl.uniform3fv(uniforms.uMidSky, curPalette.midSky);
        gl.uniform3fv(uniforms.uHorizon, curPalette.horizon);
        gl.uniform3fv(uniforms.uCloudLight, curPalette.cloudLight);
        gl.uniform3fv(uniforms.uCloudShadow, curPalette.cloudShadow);
        gl.uniform3fv(uniforms.uCloudDeep, curPalette.cloudDeep);
        gl.uniform3fv(uniforms.uLightningTint, curPalette.lightningTint);
        gl.uniform4fv(uniforms.uBolt1, boltUniforms[0]);
        gl.uniform4fv(uniforms.uBolt2, boltUniforms[1]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. Render Additive Cloud-Embedded Forked Lightning + Silky Tapered Multi-Depth Rain
      rainCtx.clearRect(0, 0, width, height);

      for (let i = 0; i < activeLightnings.length; i++) {
        const l = activeLightnings[i];
        if (!l.boltSegments) continue;
        const env = computeLightningEnvelope(l.elapsed, l.duration, l.doubleStrike);
        if (env < 0.16) continue;

        const boltAlpha = Math.min(1, env * 1.15) * (prefersReducedMotion ? 0.35 : 0.88);
        const originPxX = l.nx * width;
        const originPxY = l.ny * height * 0.72;

        rainCtx.save();
        rainCtx.globalCompositeOperation = 'lighter';
        rainCtx.lineCap = 'round';
        rainCtx.lineJoin = 'round';

        // Subtle elliptical cloud-base exit glow (no circular blowout orb)
        rainCtx.save();
        rainCtx.translate(originPxX, originPxY);
        rainCtx.scale(1.65, 0.62);
        const pocketRadius = Math.min(width, height) * 0.16;
        const pocketGrad = rainCtx.createRadialGradient(0, 0, 2, 0, 0, pocketRadius);
        pocketGrad.addColorStop(0, `rgba(205, 228, 255, ${(boltAlpha * 0.22).toFixed(3)})`);
        pocketGrad.addColorStop(0.45, `rgba(145, 192, 255, ${(boltAlpha * 0.10).toFixed(3)})`);
        pocketGrad.addColorStop(1, 'rgba(115, 165, 240, 0)');
        rainCtx.fillStyle = pocketGrad;
        rainCtx.beginPath();
        rainCtx.arc(0, 0, pocketRadius, 0, Math.PI * 2);
        rainCtx.fill();
        rainCtx.restore();

        // Wide atmospheric scatter halo + plasma halo around main trunk
        rainCtx.beginPath();
        for (let s = 0; s < l.boltSegments.length; s++) {
          const seg = l.boltSegments[s];
          if (seg.isBranch) continue;
          rainCtx.moveTo(seg.x1, seg.y1);
          rainCtx.lineTo(seg.x2, seg.y2);
        }
        rainCtx.strokeStyle = `rgba(130, 186, 255, ${(boltAlpha * 0.12).toFixed(3)})`;
        rainCtx.lineWidth = 16;
        rainCtx.stroke();

        rainCtx.strokeStyle = `rgba(154, 204, 255, ${(boltAlpha * 0.24).toFixed(3)})`;
        rainCtx.lineWidth = 8.5;
        rainCtx.stroke();

        // Tight blue-white sheath
        rainCtx.strokeStyle = `rgba(204, 232, 255, ${(boltAlpha * 0.46).toFixed(3)})`;
        rainCtx.lineWidth = 3.6;
        rainCtx.stroke();

        // Delicate soft sheath along forked branches
        rainCtx.beginPath();
        for (let s = 0; s < l.boltSegments.length; s++) {
          const seg = l.boltSegments[s];
          if (!seg.isBranch) continue;
          rainCtx.moveTo(seg.x1, seg.y1);
          rainCtx.lineTo(seg.x2, seg.y2);
        }
        rainCtx.strokeStyle = `rgba(164, 208, 255, ${(boltAlpha * 0.18).toFixed(3)})`;
        rainCtx.lineWidth = 2.6;
        rainCtx.stroke();

        // Incandescent tapered trunk & delicate forked tendrils
        for (let s = 0; s < l.boltSegments.length; s++) {
          const seg = l.boltSegments[s];
          const segAlpha = boltAlpha * seg.alpha;
          rainCtx.strokeStyle = seg.isBranch
            ? `rgba(208, 230, 255, ${(segAlpha * 0.72).toFixed(3)})`
            : `rgba(248, 252, 255, ${segAlpha.toFixed(3)})`;
          rainCtx.lineWidth = seg.width;
          rainCtx.beginPath();
          rainCtx.moveTo(seg.x1, seg.y1);
          rainCtx.lineTo(seg.x2, seg.y2);
          rainCtx.stroke();
        }
        rainCtx.restore();
      }

      // 3-plane silky needle-fine tapered rain streaks
      const [rr, rg, rb] = targetPal.rainTint;
      const sinA = Math.sin(curWindAngle);
      const cosA = Math.cos(curWindAngle);
      const flashBoost = 1 + totalFlash * 0.72;

      const farEnd = preset.farDropCount;
      const midStart = maxPreset.farDropCount;
      const midEnd = midStart + preset.midDropCount;
      const nearStart = maxPreset.farDropCount + maxPreset.midDropCount;
      const nearEnd = nearStart + preset.nearDropCount;

      const ranges: Array<[number, number, number]> = [
        [0, farEnd, 0],
        [midStart, midEnd, 1],
        [nearStart, nearEnd, 2],
      ];

      rainCtx.lineCap = 'round';

      for (let r = 0; r < ranges.length; r++) {
        const [start, end, layerIdx] = ranges[r];
        const tailAlphaBase = layerIdx === 0 ? 0.065 : layerIdx === 1 ? 0.12 : 0.2;
        const headAlphaBase = layerIdx === 0 ? 0.13 : layerIdx === 1 ? 0.24 : 0.4;

        // First advance all drops in this layer
        for (let i = start; i < end; i++) {
          const d = drops[i];
          const vel = computeRainVelocity(curSpeedScale * d.speedMult * motionMult, curWindAngle);
          const prevX = d.x;
          const prevY = d.y;
          const nextX = prevX + vel.vx * rawDt;
          const nextY = prevY + vel.vy * rawDt;

          let collided = false;
          if (d.canCollide && colliders.length > 0 && splashes.length < 130) {
            const hit = detectCardEdgeCollision(prevX, prevY, nextX, nextY, colliders, seedCounter++);
            if (hit) {
              collided = true;
              for (let k = 0; k < hit.splashes.length; k++) {
                splashes.push(hit.splashes[k]);
              }
              if (rimBeads.length < 48) {
                rimBeads.push({
                  x: hit.hitX,
                  y: hit.hitY,
                  life: 0,
                  maxLife: 0.22 + Math.random() * 0.18,
                  width: 2.0 + Math.random() * 2.6,
                });
              }
            }
          }

          if (collided || nextY - d.len > height + 24 || nextX < -180) {
            d.x = Math.random() * (width + 260) - 40;
            d.y = -d.len - Math.random() * 90;
          } else {
            d.x = nextX;
            d.y = nextY;
          }
        }

        // Pass A: Soft tapered translucent trailing streak (full length)
        const tailAlpha = Math.min(0.45, tailAlphaBase * flashBoost);
        rainCtx.strokeStyle = `rgba(${rr}, ${rg}, ${rb}, ${tailAlpha.toFixed(3)})`;
        rainCtx.lineWidth = layerIdx === 0 ? 0.55 : layerIdx === 1 ? 0.8 : 1.05;
        rainCtx.beginPath();
        for (let i = start; i < end; i++) {
          const d = drops[i];
          const tailX = d.x + sinA * d.len;
          const tailY = d.y - cosA * d.len;
          rainCtx.moveTo(tailX, tailY);
          rainCtx.lineTo(d.x, d.y);
        }
        rainCtx.stroke();

        // Pass B: Brighter tapered leading droplet head (lower 34% of streak) for authentic iOS silky rain feel
        const headAlpha = Math.min(0.68, headAlphaBase * flashBoost);
        rainCtx.strokeStyle = `rgba(${Math.min(255, rr + 16)}, ${Math.min(255, rg + 14)}, 255, ${headAlpha.toFixed(3)})`;
        rainCtx.lineWidth = layerIdx === 0 ? 0.65 : layerIdx === 1 ? 0.95 : 1.25;
        rainCtx.beginPath();
        for (let i = start; i < end; i++) {
          const d = drops[i];
          const headLen = d.len * 0.34;
          rainCtx.moveTo(d.x + sinA * headLen, d.y - cosA * headLen);
          rainCtx.lineTo(d.x, d.y);
        }
        rainCtx.stroke();
      }

      // Soft bottom atmospheric rain mist along viewport base
      const mistGrad = rainCtx.createLinearGradient(0, height - 104, 0, height);
      const mistOpacity = 0.08 + totalFlash * 0.08;
      mistGrad.addColorStop(0, `rgba(${rr}, ${rg}, ${rb}, 0)`);
      mistGrad.addColorStop(1, `rgba(${rr}, ${rg}, ${rb}, ${mistOpacity.toFixed(3)})`);
      rainCtx.fillStyle = mistGrad;
      rainCtx.fillRect(0, height - 104, width, 104);

      // 3. Render Foreground Glass Card-Edge Splashes & Delicate Rim Micro-Beads (z-20)
      splashCtx.clearRect(0, 0, width, height);

      if (uiVisibleRef.current) {
        if (totalFlash > 0.06 && colliders.length > 0) {
          const rimAlpha = Math.min(0.42, totalFlash * 0.32);
          splashCtx.strokeStyle = `rgba(218, 236, 255, ${rimAlpha.toFixed(3)})`;
          splashCtx.lineWidth = 1.0;
          splashCtx.beginPath();
          for (let c = 0; c < colliders.length; c++) {
            const box = colliders[c];
            splashCtx.moveTo(box.left + 18, box.top + 0.5);
            splashCtx.lineTo(box.right - 18, box.top + 0.5);
          }
          splashCtx.stroke();
        }

        for (let i = rimBeads.length - 1; i >= 0; i--) {
          const b = rimBeads[i];
          b.life += rawDt;
          if (b.life >= b.maxLife) {
            rimBeads.splice(i, 1);
            continue;
          }
          const t = b.life / b.maxLife;
          const alpha = Math.sin(t * Math.PI) * (0.36 + totalFlash * 0.32);
          splashCtx.fillStyle = `rgba(224, 240, 255, ${alpha.toFixed(3)})`;
          splashCtx.beginPath();
          splashCtx.ellipse(b.x, b.y + 0.5, b.width * (0.55 + t * 0.45), 0.75, 0, 0, Math.PI * 2);
          splashCtx.fill();
        }

        const gravity = 460;
        for (let i = splashes.length - 1; i >= 0; i--) {
          const p = splashes[i];
          p.life += rawDt;
          if (p.life >= p.maxLife) {
            splashes.splice(i, 1);
            continue;
          }
          p.vy += gravity * rawDt;
          p.x += p.vx * rawDt;
          p.y += p.vy * rawDt;

          const remain = 1 - p.life / p.maxLife;
          const alpha = remain * (0.55 + totalFlash * 0.32);
          splashCtx.fillStyle = `rgba(225, 242, 255, ${alpha.toFixed(3)})`;
          splashCtx.beginPath();
          splashCtx.arc(p.x, p.y, p.radius * (0.5 + remain * 0.4), 0, Math.PI * 2);
          splashCtx.fill();
        }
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
      window.clearTimeout(initialMeasureTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('resize', scheduleColliderMeasure);
      window.removeEventListener('scroll', scheduleColliderMeasure);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
      skyCanvas.removeEventListener('webglcontextlost', handleContextLost);
      skyCanvas.removeEventListener('webglcontextrestored', handleContextRestored);

      if (gl && !contextLost) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, []);

  const fallbackPalette = getSkyPalette(timeOfDay);

  return (
    <>
      {/* Layer 0: Atmospheric CSS Fallback + Volumetric WebGL Storm Sky & Clouds */}
      <div
        className="fixed inset-0 z-0 pointer-events-none transition-[background] duration-700"
        style={{ background: fallbackPalette.fallbackGradient }}
        aria-hidden="true"
      >
        <canvas
          ref={skyCanvasRef}
          data-testid="storm-sky-canvas"
          className="w-full h-full block"
        />
      </div>

      {/* Layer 1: Parallax Rain Streaks & Forked Lightning Bolts (behind frosted glass cards) */}
      <canvas
        ref={rainCanvasRef}
        data-testid="storm-rain-canvas"
        className="fixed inset-0 z-0 w-full h-full pointer-events-none block"
        aria-hidden="true"
      />

      {/* Layer 2: Card-Edge Micro-Splashes & Specular Rim Glints (in front of card top bezels) */}
      <canvas
        ref={splashCanvasRef}
        data-testid="storm-splash-canvas"
        className="fixed inset-0 z-20 w-full h-full pointer-events-none block"
        aria-hidden="true"
      />
    </>
  );
}

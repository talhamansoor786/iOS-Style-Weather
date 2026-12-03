'use client';

import React, { useEffect, useRef } from 'react';
import {
  StormIntensity,
  TimeOfDay,
  computeLightningEnvelope,
  generateLightningBolt,
  type LightningSegment,
} from '@/lib/stormEngine';
import {
  CardRimRect,
  ExtendedBounceParticle,
  ExtendedParticle,
  ExtendedWeatherMode,
  computeBurstEnvelope,
  generateExtendedParticles,
  getExtendedCondition,
  stepExtendedParticle,
} from '@/lib/extendedWeatherEngine';

import { getCloudProfileForWeather } from '@/lib/cloudTaxonomy';
import type { StrikeInfo } from './ThunderstormCanvas';

interface ExtendedWeatherCanvasProps {
  mode: ExtendedWeatherMode;
  timeOfDay: TimeOfDay;
  intensity: StormIntensity;
  uiVisible: boolean;
  manualTrigger: number;
  onLightningStrike?: (info: StrikeInfo) => void;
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

/**
 * Unified Ultra-Realistic iOS Weather Sky Shader:
 * Dynamically composes towering thunderheads, sunlit clear breaks, optical rainbow arcs,
 * swirling tropical/hurricane eyewall spirals, crisp arctic diamond-dust shimmer,
 * and low-altitude snow-drift whiteout veils.
 */
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;

  uniform vec2 u_res;
  uniform float u_time;
  uniform float u_cloudCov;
  uniform float u_cloudSpeed;
  uniform float u_cloudDark;
  uniform float u_sunStrength;
  uniform vec2 u_sunPos;
  uniform float u_rainbow;
  uniform float u_cyclone;
  uniform float u_frostGlow;
  uniform float u_snowDrift;
  uniform float u_flash;
  uniform vec2 u_flashPos;
  uniform float u_burst;
  uniform float u_cloudStyle;
  uniform float u_cloudFeature;

  uniform vec3 u_zenith;
  uniform vec3 u_midSky;
  uniform vec3 u_horizon;
  uniform vec3 u_cloudLight;
  uniform vec3 u_cloudDarkCol;
  uniform vec3 u_accent;

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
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
    float amp = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.04 + vec2(11.3, 7.7);
      amp *= 0.5;
    }
    return v;
  }

  // Rounded billowing cumulus puff noise (Apple Weather volumetric cloud lobes)
  float billowFbm(vec2 p) {
    float v = 0.0;
    float amp = 0.54;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      float n = noise(p);
      float puff = 1.0 - abs(n * 2.0 - 1.0);
      v += amp * puff * puff;
      p = rot * p * 2.08 + vec2(5.2, 13.1);
      amp *= 0.48;
    }
    return v;
  }

  vec3 rainbowSpectrum(float t) {
    vec3 c = vec3(0.0);
    c.r = smoothstep(0.45, 0.78, t) * (1.0 - smoothstep(0.88, 1.0, t)) + smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.16, 0.30, t)) * 0.35;
    c.g = smoothstep(0.22, 0.52, t) * (1.0 - smoothstep(0.70, 0.92, t));
    c.b = smoothstep(0.02, 0.28, t) * (1.0 - smoothstep(0.44, 0.64, t));
    return c;
  }

  // Smooth organic bulbous lobe field for drooping Mammatus pouches (no hard Voronoi border lines)
  // Returns vec2(softBulb, depthShade)
  vec2 worleyPouch(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float bulb = 0.0;
    float upperShade = 0.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 cell = i + g;
        vec2 o = vec2(hash(cell), hash(cell + vec2(17.3, 41.7)));
        vec2 r = g + (0.16 + 0.68 * o) - f;
        // Slightly elongated sagging droplet pouch shape
        float d = length(r * vec2(1.02, 1.18));
        float lobe = pow(clamp(1.0 - d * 1.12, 0.0, 1.0), 1.85);
        // Bottom belly of each hanging pouch catches scattered storm light; upper neck sits in soft shadow
        float belly = clamp(0.55 - r.y * 0.72, 0.0, 1.0);
        if (lobe > bulb) {
          bulb = lobe;
          upperShade = belly;
        }
      }
    }
    return vec2(bulb, upperShade);
  }

  // Soft realistic mother-of-pearl thin-film interference spectrum for polar Nacreous clouds
  vec3 nacreousIridescence(float phase) {
    vec3 pastel = 0.68 + 0.32 * cos(6.28318 * (phase + vec3(0.04, 0.36, 0.68)));
    return mix(vec3(0.95, 0.98, 1.0), pastel, 0.74);
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_res.x / max(1.0, u_res.y);

    // 1. Base vertical atmospheric sky gradient
    vec3 sky = mix(u_horizon, u_midSky, smoothstep(0.0, 0.52, uv.y));
    sky = mix(sky, u_zenith, smoothstep(0.40, 1.0, uv.y));
    sky += u_horizon * pow(1.0 - uv.y, 2.8) * 0.12;

    // 2. Smooth physical Mie-scattering solar corona & atmospheric bloom
    if (u_sunStrength > 0.01) {
      vec2 dSun = (uv - u_sunPos) * vec2(aspect, 1.0);
      float dist = length(dSun);
      float core = exp(-dist * 10.5) * 0.85;
      float innerHalo = exp(-dist * 3.4) * 0.44;
      float outerWash = exp(-dist * 1.15) * 0.22;
      sky += u_accent * (core + innerHalo + outerWash) * u_sunStrength * (1.0 + u_burst * 0.22);
    }

    // 3. Soft atmospheric rainbow arc (Sun showers / Sun flurries prism)
    if (u_rainbow > 0.01) {
      vec2 bowCenter = vec2(0.42, -0.18);
      vec2 dBow = (uv - bowCenter) * vec2(aspect * 0.72, 1.0);
      float r = length(dBow);
      float bandT = (r - 0.78) / 0.14;
      if (bandT > 0.0 && bandT < 1.0) {
        float arcEnv = sin(bandT * 3.14159) * smoothstep(0.10, 0.55, uv.y);
        vec3 spec = rainbowSpectrum(bandT);
        sky += spec * arcEnv * u_rainbow * (0.28 + u_burst * 0.20);
      }
    }

    // 4. Meteorologically Authentic Cloud Genus Architecture (u_cloudStyle 0..9)
    float drift = u_time * (0.032 + u_cloudSpeed * 0.052);
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

    // For Hurricane & Tropical Storm: authentic curved feeder-band inflow shear
    if (u_cyclone > 0.02) {
      float bandCurve = sin(uv.x * 2.6 + uv.y * 1.8 - u_time * (0.12 + u_cyclone * 0.18)) * 0.14 * u_cyclone;
      float shearX = (uv.y - 0.5) * 0.52 * u_cyclone + bandCurve;
      p.x += shearX;
      p.y += (uv.x - 0.5) * 0.16 * u_cyclone;
    }

    vec2 warp = vec2(
      fbm(p * vec2(1.45, 2.15) + vec2(-drift * 0.72, 0.0)),
      fbm(p * vec2(1.45, 2.15) + vec2(drift * 0.48, 3.7))
    );

    vec3 col = sky;
    float upperPuff = 0.45;
    float crestLight = 0.5;
    float shelfMask = 0.0;

    if (u_cloudStyle > 8.5) {
      // STYLE 9: NACREOUS (Mother-of-Pearl Polar Stratospheric Clouds) + High CIRROCUMULUS Ice Ripples
      // Crisp high-altitude Cirrocumulus ice mackerel wisps across upper sky
      vec2 ccUv = p * vec2(4.2, 6.0) + vec2(-drift * 0.45, 0.0) + (warp - 0.5) * 0.52;
      float ccRipple = (0.5 + 0.5 * sin(ccUv.x * 8.8 + warp.y * 4.8)) * (0.5 + 0.5 * sin(ccUv.y * 6.8 + warp.x * 3.6));
      float ccPatch = smoothstep(0.36, 0.70, fbm(p * vec2(1.8, 2.8) + vec2(-drift * 0.3, 1.5)));
      float ccMask = ccPatch * smoothstep(0.20, 0.72, ccRipple) * smoothstep(0.36, 0.86, uv.y) * smoothstep(0.99, 0.84, uv.y) * 0.68;
      col = mix(col, mix(u_cloudLight, vec3(0.96, 0.99, 1.0), 0.55), ccMask);

      // Smooth elongated lenticular Nacreous stratospheric ribbons (blended directly onto sky — zero dark outer halo!)
      float skyLum = clamp(dot(u_midSky, vec3(0.299, 0.587, 0.114)) * 2.0 + 0.44, 0.42, 1.0);
      float nacreAccum = 0.0;
      for (int k = 0; k < 3; k++) {
        float fk = float(k);
        float cx = (k == 0) ? -0.44 : (k == 1 ? 0.18 : 0.46);
        float cy = (k == 0) ? 0.58 : (k == 1 ? 0.76 : 0.66);
        vec2 q = vec2(p.x - cx, uv.y - cy);
        float arch = sin(q.x * 3.0 + fk * 1.4) * 0.028;
        q.y -= arch;
        vec2 sc = vec2(q.x / (0.52 - fk * 0.05), q.y / (0.060 - fk * 0.007));
        float waveNoise = (fbm(vec2(p.x * 2.4 - drift * 0.22 + fk * 3.1, uv.y * 5.2)) - 0.5) * 0.38;
        float r = length(sc + vec2(0.0, waveNoise * 0.50));
        float body = smoothstep(1.16, 0.22, r);
        float rimBand = smoothstep(1.08, 0.50, r) * (1.0 - smoothstep(0.54, 0.12, r));
        float strata = sin(r * 7.2 - q.y * 18.0 + fk * 1.1) * 0.5 + 0.5;
        float iridPhase = r * 0.82 + fk * 0.24 + (uv.y - cy) * 2.2 + u_time * 0.018;
        vec3 irid = nacreousIridescence(iridPhase);
        vec3 ribbonCol = mix(irid * 1.05, vec3(0.98, 0.99, 1.0), smoothstep(0.38, 0.92, body) * 0.50);
        ribbonCol = mix(ribbonCol, irid * vec3(1.10, 1.04, 1.14), rimBand * (0.55 + 0.32 * strata));
        float alpha = body * (0.64 + 0.20 * u_cloudFeature);
        col = mix(col, ribbonCol * skyLum, clamp(alpha * 0.84, 0.0, 0.88));
        nacreAccum = max(nacreAccum, alpha);
      }
      upperPuff = nacreAccum;
    } else if (u_cloudStyle > 7.5) {
      // STYLE 8: CIRROCUMULUS (Cold, Crisp High-Altitude Ice "Mackerel Sky" Ripples)
      // Soft translucent cirrostratus/altostratus base wash
      float baseVeil = smoothstep(0.35, 0.82, fbm(p * vec2(1.4, 2.2) + vec2(-drift * 0.55, 0.8))) * smoothstep(0.10, 0.72, uv.y);
      col = mix(col, mix(u_midSky, u_cloudLight, 0.58), baseVeil * 0.38);

      // High crisp fine-grained mackerel rows of tiny ice cloudlets
      vec2 rotP = mat2(0.92, 0.38, -0.38, 0.92) * p;
      vec2 fineCoord = rotP * vec2(3.8, 5.6) + vec2(-drift * 0.85, 0.0) + (warp - 0.5) * 0.58;
      float waveX = 0.5 + 0.5 * sin(fineCoord.x * 8.6 + warp.x * 4.4);
      float waveY = 0.5 + 0.5 * sin(fineCoord.y * 6.4 + warp.y * 3.6);
      float grain = pow(waveX * waveY, 0.62) * (0.55 + 0.45 * billowFbm(fineCoord * 0.95));
      float patchMask = smoothstep(0.34, 0.72, fbm(p * vec2(1.65, 2.4) + vec2(-drift * 0.6, 2.4)));
      float ccMask = smoothstep(0.22, 0.68, grain) * patchMask * smoothstep(0.18, 0.65, uv.y) * (0.62 + u_cloudCov * 0.36);

      vec3 ccCol = mix(mix(u_cloudDarkCol, u_cloudLight, 0.68), u_cloudLight * 1.06, smoothstep(0.30, 0.80, grain));
      col = mix(col, ccCol, clamp(ccMask * 0.86, 0.0, 0.90));
      upperPuff = grain;
    } else if (u_cloudStyle > 5.5 && u_cloudStyle < 6.5) {
      // STYLE 6: MAMMATUS + CUMULONIMBUS (Soft Organic Hanging Cloud Pouches under Brooding Anvil)
      vec2 anvilCoord = p * vec2(1.6, 2.5) + vec2(-drift * 0.62, 0.0) + (warp - 0.5) * 0.55;
      upperPuff = billowFbm(anvilCoord);
      float anvilMask = smoothstep(0.14, 0.74, uv.y) * (0.74 + u_cloudCov * 0.26);
      vec3 anvilBase = mix(u_cloudDarkCol * 0.72, mix(u_cloudDarkCol, u_cloudLight, 0.38), upperPuff * 0.58);
      col = mix(col, anvilBase, clamp(anvilMask * 0.86, 0.0, 0.92));

      // Soft FBM-feathered drooping Mammatus cloud lobes (organic rounded pouches, zero polygonal lines)
      vec2 mamWarp = (warp - 0.5) * 0.68;
      vec2 mamUv1 = p * vec2(3.4, 4.4) + vec2(-drift * 0.85, 0.0) + mamWarp;
      vec2 mamUv2 = p * vec2(5.4, 6.8) + vec2(-drift * 1.15, 2.7) + mamWarp * 0.75;
      vec2 p1 = worleyPouch(mamUv1);
      vec2 p2 = worleyPouch(mamUv2);

      // Blend primary sagging bags with secondary cloud billows for photorealistic vaporous softness
      float puffTexture = billowFbm(p * vec2(3.8, 5.2) + vec2(-drift * 0.95, 1.3) + mamWarp * 0.5);
      float softBulb = clamp(p1.x * 0.64 + p2.x * 0.34 + puffTexture * 0.24, 0.0, 1.0);
      float bellyLit = clamp(p1.y * 0.58 + p2.y * 0.24 + puffTexture * 0.28, 0.0, 1.0);
      crestLight = clamp(softBulb * 0.65 + bellyLit * 0.45, 0.0, 1.0);

      // Natural clustering across upper-mid storm anvil ceiling
      float mamCluster = smoothstep(0.22, 0.74, fbm(p * vec2(1.35, 1.9) + vec2(-drift * 0.45, 5.1)));
      float mamMask = smoothstep(0.26, 0.58, uv.y) * smoothstep(1.02, 0.82, uv.y) * (0.56 + 0.44 * mamCluster) * u_cloudFeature;

      // Smooth moody shading: deep anvil trough -> billowing mid-slate -> luminous sagging pouch belly
      vec3 troughCol = u_cloudDarkCol * 0.56;
      vec3 midPouchCol = mix(u_cloudDarkCol * 0.92, u_cloudLight * 0.86, smoothstep(0.18, 0.76, softBulb));
      vec3 litBellyCol = mix(midPouchCol, mix(u_cloudLight, u_accent, 0.16) * 1.08, smoothstep(0.42, 0.92, softBulb * bellyLit) * 0.76);
      vec3 mamCol = mix(troughCol, litBellyCol, smoothstep(0.12, 0.78, softBulb));

      col = mix(col, mamCol, clamp(mamMask * 0.88, 0.0, 0.92));
      shelfMask = (1.0 - smoothstep(0.22, 0.78, softBulb)) * mamMask * 0.65;
    } else if (u_cloudStyle > 4.5 && u_cloudStyle < 5.5) {
      // STYLE 5: NIMBOSTRATUS (Thick Featureless Dark Rain/Snow Deck Merging into Precipitation Curtains)
      vec2 nimboCoord = p * vec2(1.45, 2.35) + vec2(-drift * 0.85, 0.0) + (warp - 0.5) * 0.42;
      float nimboSmooth = fbm(nimboCoord);
      float nimboUnder = fbm(p * vec2(2.3, 3.8) + vec2(-drift * 1.35, 3.1) + (warp - 0.5) * 0.35);
      upperPuff = mix(nimboSmooth, nimboUnder, 0.45);
      crestLight = clamp(upperPuff * 0.8 + 0.15, 0.0, 1.0);

      // Uniform heavy low-contrast blanket across upper 82%
      float deckMask = smoothstep(0.06, 0.52, uv.y) * (0.76 + u_cloudCov * 0.24);
      vec3 deckCol = mix(u_cloudDarkCol * 0.84, mix(u_cloudDarkCol, u_cloudLight, 0.46), upperPuff * 0.62);
      col = mix(col, deckCol, clamp(deckMask * 0.90, 0.0, 0.94));

      // Ragged lowering base dissolving into continuous vertical/slanted precipitation curtains
      vec2 curtainCoord = vec2((uv.x * aspect - uv.y * 0.18) * 3.4 - drift * 1.45, uv.y * 1.15);
      float curtain = fbm(curtainCoord);
      float curtainMask = smoothstep(0.68, 0.0, uv.y) * smoothstep(0.24, 0.76, curtain);
      col = mix(col, mix(u_midSky, u_horizon, 0.65), clamp(curtainMask * (0.44 + u_cloudFeature * 0.22), 0.0, 0.66));
    } else if (u_cloudStyle > 3.5 && u_cloudStyle < 4.5) {
      // STYLE 4: STRATUS (flat uniform ceiling) / STRATOCUMULUS (rolling honeycomb overcast with silver breaks)
      float isFlatStratus = smoothstep(0.84, 0.93, u_cloudFeature);
      vec2 scCoord = p * vec2(2.2, 3.8) + vec2(-drift * 0.85, 0.0) + (warp - 0.5) * 0.52;
      float scRolls = billowFbm(scCoord);
      float flatLayer = fbm(vec2(p.x * 1.15 - drift * 0.55, uv.y * 5.8) + (warp - 0.5) * 0.22);

      // Stratocumulus has lumpy dark bases with brighter narrow silver crevices between rolls
      float scCrevice = smoothstep(0.32, 0.72, 1.0 - scRolls);
      vec3 scCol = mix(u_cloudDarkCol * 0.85, u_cloudLight * 0.96, scCrevice * 0.72);
      vec3 stratusCol = mix(u_cloudDarkCol * 0.90, mix(u_cloudDarkCol, u_cloudLight, 0.56), flatLayer * 0.65);

      float coverMask = smoothstep(0.08, 0.54, uv.y) * (0.72 + u_cloudCov * 0.28);
      vec3 blended = mix(scCol, stratusCol, isFlatStratus);
      col = mix(col, blended, clamp(coverMask * 0.88, 0.0, 0.93));
      upperPuff = mix(scRolls, flatLayer, isFlatStratus);
    } else if (u_cloudStyle > 2.5 && u_cloudStyle < 3.5) {
      // STYLE 3: ALTOSTRATUS (watery diffused mid-grey sheet) + ALTOCUMULUS (banded cellular sheepback rows)
      float altoSheet = smoothstep(0.14, 0.76, uv.y) * (0.58 + 0.34 * fbm(p * vec2(1.5, 2.4) + vec2(-drift * 0.55, 0.0)));
      col = mix(col, mix(u_midSky, u_cloudLight, 0.52), clamp(altoSheet * 0.66, 0.0, 0.74));

      vec2 acCoord = p * vec2(2.8, 4.4) + vec2(-drift * 0.92, 1.1) + (warp - 0.5) * 0.55;
      float acBand = 0.5 + 0.5 * sin(acCoord.y * 5.4 + acCoord.x * 1.2 + warp.x * 3.8);
      float acCells = billowFbm(acCoord * 1.15) * (0.45 + 0.55 * acBand);
      float acMask = smoothstep(0.38, 0.74, acCells) * smoothstep(0.20, 0.78, uv.y);
      vec3 acCol = mix(u_cloudDarkCol * 0.92, u_cloudLight, smoothstep(0.42, 0.82, acCells));
      col = mix(col, acCol, clamp(acMask * 0.68, 0.0, 0.78));
      upperPuff = acCells;
    } else if (u_cloudStyle > 1.5 && u_cloudStyle < 2.5) {
      // STYLE 2: CIRROSTRATUS (milky high ice-crystal veil + 22° optical halo)
      vec2 csCoord = p * vec2(1.3, 3.6) + vec2(-drift * 0.45, 0.0) + (warp - 0.5) * 0.48;
      float veil = fbm(csCoord);
      float veilMask = smoothstep(0.18, 0.78, veil) * smoothstep(0.16, 0.72, uv.y) * (0.56 + u_cloudCov * 0.32);
      col = mix(col, mix(u_midSky, u_cloudLight, 0.74), clamp(veilMask * 0.72, 0.0, 0.78));

      // Subtle authentic 22° optical ice-crystal halo ring around the sun/moon
      vec2 dHalo = (uv - u_sunPos) * vec2(aspect, 1.0);
      float haloR = length(dHalo);
      float haloRing = exp(-pow((haloR - 0.24) * 18.0, 2.0)) * smoothstep(0.15, 0.60, uv.y);
      vec3 haloTint = mix(vec3(1.0, 0.86, 0.76), vec3(0.84, 0.94, 1.0), smoothstep(0.21, 0.27, haloR));
      col += haloTint * haloRing * (0.14 + u_sunStrength * 0.18) * u_cloudFeature;
      upperPuff = veil;
    } else if (u_cloudStyle > 0.5 && u_cloudStyle < 1.5) {
      // STYLE 1: CUMULUS (flat-bottomed sunlit fair-weather domes) + CIRRUS (high swept mare's tails)
      // High curved fibrous Cirrus wisps
      vec2 cirUv = vec2(p.x * 1.1 - drift * 0.38, p.y * 4.6 + sin(p.x * 2.2) * 0.32);
      float cirWarp = fbm(cirUv * vec2(0.8, 1.4) + vec2(2.1, -drift * 0.2));
      float cirFiber = fbm(cirUv + vec2(cirWarp * 1.35, cirWarp * 0.55));
      float cirMask = smoothstep(0.52, 0.80, cirFiber) * smoothstep(0.46, 0.82, uv.y) * smoothstep(0.99, 0.86, uv.y);
      col = mix(col, mix(u_cloudLight, vec3(1.0), 0.35), cirMask * 0.58);

      // Distinct flat-bottomed fair-weather Cumulus domes drifting across mid sky
      float baseLine = 0.28 + 0.04 * sin(p.x * 1.8 - drift * 0.4);
      vec2 cumUv = p * vec2(2.1, 2.8) + vec2(-drift * 0.85, 0.0) + (warp - 0.5) * 0.42;
      float cumTop = billowFbm(cumUv);
      float flatClip = smoothstep(baseLine - 0.015, baseLine + 0.045, uv.y);
      float topFade = smoothstep(0.86, 0.52, uv.y);
      float cumMask = smoothstep(0.56 - u_cloudCov * 0.28, 0.82, cumTop) * flatClip * topFade;

      float heightInCloud = smoothstep(baseLine, baseLine + 0.26, uv.y);
      float cumGrad = billowFbm(cumUv + vec2(-0.07, 0.14));
      float sunTop = clamp((cumTop - cumGrad) * 3.4 + 0.52, 0.0, 1.0);
      vec3 cumCol = mix(u_cloudDarkCol, u_cloudLight * 1.06, clamp(heightInCloud * 0.65 + sunTop * 0.45, 0.0, 1.0));
      if (u_sunStrength > 0.05) {
        cumCol += u_accent * smoothstep(0.48, 0.90, sunTop) * u_sunStrength * 0.26;
      }
      col = mix(col, cumCol, clamp(cumMask * 0.92, 0.0, 0.95));
      upperPuff = cumTop;
      crestLight = sunTop;
    } else {
      // STYLE 0: CUMULONIMBUS (Towering Sculpted Storm Anvil + Cyclonic Tempest Layers)
      vec2 upperCoord = p * vec2(1.65 - u_cyclone * 0.28, 2.65 + u_cyclone * 0.75) + vec2(-drift * 0.65, 0.0) + (warp - 0.5) * 0.54;
      upperPuff = billowFbm(upperCoord);
      float upperMask = smoothstep(0.56 - u_cloudCov * 0.42, 0.88, upperPuff) * smoothstep(0.08, 0.72, uv.y);

      vec2 midCoord = p * vec2(2.15 - u_cyclone * 0.42, 3.45 + u_cyclone * 1.05) + vec2(-drift * 1.18, 1.4) + (warp - 0.5) * 0.66;
      float midDensity = mix(fbm(midCoord), billowFbm(midCoord * 0.92), 0.56);
      float ridgeGrad = fbm(midCoord + vec2(-0.07, 0.13));
      crestLight = clamp((midDensity - ridgeGrad) * 3.8 + 0.45, 0.0, 1.0);

      float canopyEnv = smoothstep(0.04, 0.68, uv.y) * (0.58 + u_cloudCov * 0.42);
      float midMask = smoothstep(0.68 - u_cloudCov * 0.48, 0.88, midDensity) * canopyEnv;

      float shelfWeight = smoothstep(0.28, 0.85, u_cloudDark) * (0.65 + u_cyclone * 0.45);
      vec2 shelfCoord = p * vec2(2.65 - u_cyclone * 0.65, 4.4 + u_cyclone * 1.45) + vec2(-drift * (1.85 + u_cyclone * 1.35), 4.1) + (warp - 0.5) * 0.48;
      float shelfRaw = fbm(shelfCoord);
      shelfMask = smoothstep(0.58 - u_cloudCov * 0.26 - u_cyclone * 0.08, 0.85, shelfRaw) * smoothstep(0.24, 0.92, uv.y) * shelfWeight;

      col = mix(sky, mix(u_midSky, u_cloudLight, 0.64), upperMask * (0.42 + u_cloudCov * 0.16));

      // Subtle flanking Altocumulus wave lanes on isolated thunderstorms
      if (u_cloudFeature < 0.88 && u_cyclone < 0.05) {
        vec2 acFlank = p * vec2(3.2, 4.8) + vec2(-drift * 0.72, 0.6);
        float acBands = (0.5 + 0.5 * sin(acFlank.y * 5.2 + warp.x * 3.4)) * billowFbm(acFlank);
        float acMask = smoothstep(0.45, 0.78, acBands) * smoothstep(0.32, 0.76, uv.y) * (1.0 - midMask * 0.7);
        col = mix(col, mix(u_cloudDarkCol, u_cloudLight, 0.62), acMask * 0.36);
      }

      vec3 midCloudCol = mix(u_cloudDarkCol, u_cloudLight, pow(crestLight, 1.15) * (0.38 + (1.0 - u_cloudDark) * 0.42 + 0.25 * uv.y));
      midCloudCol = mix(midCloudCol, u_cloudDarkCol * 0.82, smoothstep(0.38, 0.80, midDensity) * (1.0 - crestLight) * (0.32 + u_cloudDark * 0.42));

      if (u_sunStrength > 0.05) {
        float rim = smoothstep(0.32, 0.78, crestLight) * (1.0 - smoothstep(0.66, 0.96, upperPuff));
        midCloudCol += u_accent * rim * u_sunStrength * 0.30;
      }

      col = mix(col, midCloudCol, clamp(midMask * (0.68 + u_cloudCov * 0.28), 0.0, 0.95));

      vec3 shelfCol = mix(u_cloudDarkCol * 0.74, mix(u_cloudDarkCol, u_cloudLight, 0.28), crestLight * 0.42);
      col = mix(col, shelfCol, clamp(shelfMask * 0.78, 0.0, 0.82));

      // Dedicated iOS Hurricane & Tropical Storm Tempest Layers
      if (u_cyclone > 0.12) {
        float cyc = smoothstep(0.12, 0.95, u_cyclone);
        float burstBoost = 1.0 + u_burst * 0.35;

        vec2 scudUv = vec2(p.x * 1.45 - u_time * (0.34 + cyc * 0.42) * burstBoost, p.y * 5.6 + p.x * 0.55);
        float scudRaw = fbm(scudUv + (warp - 0.5) * 0.42);
        float scudMask = smoothstep(0.46, 0.79, scudRaw) * smoothstep(0.18, 0.88, uv.y) * cyc;
        vec3 scudCol = mix(u_cloudDarkCol * 0.65, u_midSky * 0.78, smoothstep(0.50, 0.82, scudRaw) * 0.5);
        col = mix(col, scudCol, clamp(scudMask * 0.64, 0.0, 0.68));

        vec2 curtainUv = vec2((uv.x * aspect - uv.y * (0.36 + cyc * 0.24)) * 3.1 - u_time * (0.42 + cyc * 0.48), uv.y * 1.35);
        float curtain = fbm(curtainUv);
        float bandSurge = 0.62 + 0.38 * sin(uv.x * 4.5 - u_time * (0.75 + cyc * 0.65));
        float curtainMask = smoothstep(0.76, 0.0, uv.y) * smoothstep(0.28, 0.78, curtain) * bandSurge * cyc;
        vec3 mistCol = mix(u_midSky, u_horizon, 0.68) * (1.02 + u_burst * 0.08);
        col = mix(col, mistCol, clamp(curtainMask * (0.42 + cyc * 0.20), 0.0, 0.62));
      } else if (u_cloudDark > 0.48) {
        float rainMist = smoothstep(0.58, 0.0, uv.y) * (0.12 + 0.16 * upperPuff);
        col = mix(col, mix(u_midSky, u_horizon, 0.60), rainMist * 0.36);
      }
    }

    // 5. Signature iOS Weather Internal Subsurface Sheet Lightning
    // Illuminates cloud fissures & upper billows organically from WITHIN (no circular spotlight orb!)
    if (u_flash > 0.004) {
      vec2 delta = (uv - u_flashPos) * vec2(aspect * 0.72, 1.15);
      float fDist = length(delta);
      float core = exp(-fDist * fDist / 0.055);
      float halo = exp(-fDist / 0.48);
      float scatter = clamp(u_flash * (core * 0.72 + halo * 0.56), 0.0, 1.25);

      float cloudTexture = 0.22 + 0.95 * pow(upperPuff, 1.35) + 0.52 * pow(crestLight, 1.5);
      float internalGlow = cloudTexture * (1.0 - shelfMask * 0.68);
      float shelfRim = smoothstep(0.16, 0.54, shelfMask) * (1.0 - smoothstep(0.54, 0.85, shelfMask)) * 1.1;
      float ambientLift = u_flash * (0.05 + 0.07 * (1.0 - uv.y));
      col += vec3(0.74, 0.86, 1.0) * (scatter * (internalGlow * 0.52 + shelfRim * 0.44) + ambientLift);
    }

    // 6. Crystalline arctic horizon shimmer (Frigid / Freezing conditions)
    if (u_frostGlow > 0.01) {
      float horizonBand = exp(-pow((uv.y - 0.12) * 3.8, 2.0));
      col = mix(col, u_accent, horizonBand * u_frostGlow * 0.32);
    }

    // 7. Ground-level blowing snow / blizzard whiteout veil
    if (u_snowDrift > 0.01) {
      float driftNoise = fbm(vec2(uv.x * aspect * 2.2 - u_time * 0.55, uv.y * 2.6));
      float lowMask = smoothstep(0.62, 0.0, uv.y) * (0.45 + driftNoise * 0.55);
      col = mix(col, u_cloudLight * 1.06, clamp(lowMask * (u_snowDrift + u_burst * 0.25) * 0.78, 0.0, 0.88));
    }

    // Subtle atmospheric framing vignette for stormy/cyclonic scenes
    float vigStrength = clamp(u_cloudDark * 0.14 + u_cyclone * 0.10, 0.0, 0.20);
    vec2 vigUv = uv * (1.0 - uv);
    float vig = pow(clamp(vigUv.x * vigUv.y * 15.0, 0.0, 1.0), 0.16);
    col *= mix(1.0 - vigStrength, 1.0, vig);

    // Micro-dither to eliminate 8-bit banding
    float dither = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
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

export function ExtendedWeatherCanvas({
  mode,
  timeOfDay,
  intensity,
  uiVisible,
  manualTrigger,
  onLightningStrike,
  onGpuDetected,
}: ExtendedWeatherCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const modeRef = useRef<ExtendedWeatherMode>(mode);
  const todRef = useRef<TimeOfDay>(timeOfDay);
  const intensityRef = useRef<StormIntensity>(intensity);
  const uiVisibleRef = useRef<boolean>(uiVisible);
  const onStrikeRef = useRef(onLightningStrike);

  const burstStartRef = useRef<number>(-999);
  const flashStartRef = useRef<number>(-999);
  const flashPosRef = useRef<[number, number]>([0.55, 0.84]);
  const boltOriginPxRef = useRef<[number, number]>([640, 120]);
  const activeBoltRef = useRef<LightningSegment[] | null>(null);
  const nextAutoBoltRef = useRef<number>(0);
  const strikeIdRef = useRef<number>(100);

  const particlesRef = useRef<ExtendedParticle[]>([]);
  const bouncesRef = useRef<ExtendedBounceParticle[]>([]);
  const collidersRef = useRef<CardRimRect[]>([]);

  useEffect(() => {
    onStrikeRef.current = onLightningStrike;
  }, [onLightningStrike]);

  useEffect(() => {
    modeRef.current = mode;
    todRef.current = timeOfDay;
    intensityRef.current = intensity;

    const spec = getExtendedCondition(mode);
    const cfg = spec.getVisualConfig(intensity, timeOfDay);
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    particlesRef.current = generateExtendedParticles(cfg, w, h, 4099 + mode.length * 97);
    bouncesRef.current = [];
    nextAutoBoltRef.current = performance.now() / 1000 + Math.min(3.5, cfg.lightningIntervalSec * 0.55);
  }, [mode, timeOfDay, intensity]);

  useEffect(() => {
    uiVisibleRef.current = uiVisible;
  }, [uiVisible]);

  useEffect(() => {
    if (manualTrigger <= 0) return;
    const nowSec = performance.now() / 1000;
    burstStartRef.current = nowSec;

    const spec = getExtendedCondition(modeRef.current);
    const cfg = spec.getVisualConfig(intensityRef.current, todRef.current);
    if (cfg.lightningMode !== 'none') {
      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 800;
      const originX =
        cfg.lightningMode === 'isolated'
          ? 0.24 + Math.random() * 0.28
          : 0.16 + Math.random() * 0.68;
      const originYFrac = 0.09 + Math.random() * 0.08;
      flashStartRef.current = nowSec;
      flashPosRef.current = [originX, 1.0 - originYFrac];
      boltOriginPxRef.current = [w * originX, h * originYFrac];
      strikeIdRef.current += 1;
      activeBoltRef.current = generateLightningBolt(
        w * originX,
        h * originYFrac,
        h * (cfg.lightningMode === 'severe' ? 0.68 : 0.54),
        w * 0.14,
        Math.floor(nowSec * 1000) + strikeIdRef.current * 137
      );
      onStrikeRef.current?.({
        id: strikeIdRef.current,
        hasBolt: true,
        distanceMiles: cfg.lightningMode === 'isolated' ? 4.2 : 1.6,
        bearing: 'W',
      });
    }
  }, [manualTrigger]);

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
    let u: Record<string, WebGLUniformLocation | null> = {};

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

            u = {
              res: gl.getUniformLocation(program, 'u_res'),
              time: gl.getUniformLocation(program, 'u_time'),
              cloudCov: gl.getUniformLocation(program, 'u_cloudCov'),
              cloudSpeed: gl.getUniformLocation(program, 'u_cloudSpeed'),
              cloudDark: gl.getUniformLocation(program, 'u_cloudDark'),
              sunStrength: gl.getUniformLocation(program, 'u_sunStrength'),
              sunPos: gl.getUniformLocation(program, 'u_sunPos'),
              rainbow: gl.getUniformLocation(program, 'u_rainbow'),
              cyclone: gl.getUniformLocation(program, 'u_cyclone'),
              frostGlow: gl.getUniformLocation(program, 'u_frostGlow'),
              snowDrift: gl.getUniformLocation(program, 'u_snowDrift'),
              flash: gl.getUniformLocation(program, 'u_flash'),
              flashPos: gl.getUniformLocation(program, 'u_flashPos'),
              burst: gl.getUniformLocation(program, 'u_burst'),
              cloudStyle: gl.getUniformLocation(program, 'u_cloudStyle'),
              cloudFeature: gl.getUniformLocation(program, 'u_cloudFeature'),
              zenith: gl.getUniformLocation(program, 'u_zenith'),
              midSky: gl.getUniformLocation(program, 'u_midSky'),
              horizon: gl.getUniformLocation(program, 'u_horizon'),
              cloudLight: gl.getUniformLocation(program, 'u_cloudLight'),
              cloudDarkCol: gl.getUniformLocation(program, 'u_cloudDarkCol'),
              accent: gl.getUniformLocation(program, 'u_accent'),
            };
          }
        }
      }
    }

    let cssW = window.innerWidth;
    let cssH = window.innerHeight;
    let fxDpr = Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2);

    const refreshColliders = () => {
      if (!uiVisibleRef.current) {
        collidersRef.current = [];
        return;
      }
      const nodes = document.querySelectorAll<HTMLElement>('[data-rain-collider="true"]');
      const rects: CardRimRect[] = [];
      nodes.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 40 && r.top > 10 && r.top < cssH - 10) {
          rects.push({ left: r.left, right: r.right, top: r.top });
        }
      });
      collidersRef.current = rects;
    };

    const resize = () => {
      cssW = window.innerWidth;
      cssH = window.innerHeight;
      fxDpr = Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2);

      const glScale = isSoftware ? 0.36 : Math.min(window.devicePixelRatio || 1, 1.5);
      glCanvas.width = Math.max(240, Math.floor(cssW * glScale));
      glCanvas.height = Math.max(160, Math.floor(cssH * glScale));
      if (gl) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }

      fxCanvas.width = Math.floor(cssW * fxDpr);
      fxCanvas.height = Math.floor(cssH * fxDpr);
      fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);

      const spec = getExtendedCondition(modeRef.current);
      const cfg = spec.getVisualConfig(intensityRef.current, todRef.current);
      particlesRef.current = generateExtendedParticles(cfg, cssW, cssH, 4099 + modeRef.current.length * 97);
      refreshColliders();
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', refreshColliders, { passive: true });

    let colliderTick = 0;
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastSec = performance.now() / 1000;
    const startSec = lastSec;

    const drawFrame = () => {
      if (disposed) return;

      const nowSec = performance.now() / 1000;
      const dt = Math.min(0.055, Math.max(0.008, nowSec - lastSec));
      lastSec = nowSec;
      const elapsed = nowSec - startSec;

      colliderTick += dt;
      if (colliderTick > 0.65) {
        colliderTick = 0;
        refreshColliders();
      }

      const spec = getExtendedCondition(modeRef.current);
      const palette = spec.palettes[todRef.current];
      const cfg = spec.getVisualConfig(intensityRef.current, todRef.current);
      const burst = computeBurstEnvelope(nowSec - burstStartRef.current);

      // Autonomous lightning scheduler for thunder/cyclone modes
      if (cfg.lightningMode !== 'none' && nowSec >= nextAutoBoltRef.current) {
        nextAutoBoltRef.current = nowSec + cfg.lightningIntervalSec * (0.7 + Math.random() * 0.65);
        const originX =
          cfg.lightningMode === 'isolated'
            ? 0.22 + Math.random() * 0.30
            : 0.14 + Math.random() * 0.72;
        const originYFrac = 0.09 + Math.random() * 0.09;
        flashStartRef.current = nowSec;
        flashPosRef.current = [originX, 1.0 - originYFrac];
        boltOriginPxRef.current = [cssW * originX, cssH * originYFrac];
        const hasBolt =
          cfg.lightningMode === 'severe' ||
          (cfg.lightningMode === 'scattered' && Math.random() > 0.35) ||
          (cfg.lightningMode === 'isolated' && Math.random() > 0.48) ||
          (cfg.lightningMode === 'outer-band' && Math.random() > 0.68);
        strikeIdRef.current += 1;
        activeBoltRef.current = hasBolt
          ? generateLightningBolt(
              cssW * originX,
              cssH * originYFrac,
              cssH * (cfg.lightningMode === 'severe' ? 0.66 : 0.52),
              cssW * 0.14,
              Math.floor(nowSec * 1000) + strikeIdRef.current * 193
            )
          : null;
        onStrikeRef.current?.({
          id: strikeIdRef.current,
          hasBolt,
          distanceMiles: cfg.lightningMode === 'severe' ? 1.4 : cfg.lightningMode === 'isolated' ? 5.2 : 2.8,
          bearing: originX < 0.45 ? 'NW' : 'NE',
        });
      }

      const flashEnv = computeLightningEnvelope(nowSec - flashStartRef.current, 0.72, true);

      // 1. WebGL Atmospheric Sky Pass
      if (gl && program) {
        const cloudProfile = getCloudProfileForWeather(modeRef.current, intensityRef.current);
        gl.uniform2f(u.res, glCanvas.width, glCanvas.height);
        gl.uniform1f(u.time, elapsed);
        gl.uniform1f(u.cloudCov, cfg.cloudCoverage);
        gl.uniform1f(u.cloudSpeed, cfg.cloudSpeed);
        gl.uniform1f(u.cloudDark, cfg.cloudDarkness);
        gl.uniform1f(u.sunStrength, cfg.sunStrength);
        gl.uniform2f(u.sunPos, cfg.sunPos[0], cfg.sunPos[1]);
        gl.uniform1f(u.rainbow, cfg.rainbowStrength);
        gl.uniform1f(u.cyclone, cfg.cycloneSwirl);
        gl.uniform1f(u.frostGlow, cfg.frostGlow);
        gl.uniform1f(u.snowDrift, cfg.snowDriftFog);
        gl.uniform1f(u.flash, flashEnv);
        gl.uniform2f(u.flashPos, flashPosRef.current[0], flashPosRef.current[1]);
        gl.uniform1f(u.burst, burst);
        gl.uniform1f(u.cloudStyle, cloudProfile.shaderStyle);
        gl.uniform1f(u.cloudFeature, cloudProfile.featureStrength);
        gl.uniform3fv(u.zenith, palette.zenith);
        gl.uniform3fv(u.midSky, palette.midSky);
        gl.uniform3fv(u.horizon, palette.horizon);
        gl.uniform3fv(u.cloudLight, palette.cloudLight);
        gl.uniform3fv(u.cloudDarkCol, palette.cloudDark);
        gl.uniform3fv(u.accent, palette.accentGlow);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. 2D Precision Particles, Lightning Bolts, Card-Rim Ice Glaze & Bounces
      fxCtx.clearRect(0, 0, cssW, cssH);

      // Signature Apple iOS Weather additive cloud-embedded forked lightning bolt
      if (flashEnv > 0.14 && activeBoltRef.current) {
        const bolt = activeBoltRef.current;
        const boltAlpha = Math.min(1, flashEnv * 1.15) * 0.92;
        const [originPxX, originPxY] = boltOriginPxRef.current;

        fxCtx.save();
        fxCtx.globalCompositeOperation = 'lighter';
        fxCtx.lineCap = 'round';
        fxCtx.lineJoin = 'round';

        // 1. Subtle horizontal elliptical cloud-base glow (blends bolt exit seamlessly into dark cloud deck without round orb)
        fxCtx.save();
        fxCtx.translate(originPxX, originPxY);
        fxCtx.scale(1.65, 0.62);
        const pocketRadius = Math.min(cssW, cssH) * 0.16;
        const pocketGrad = fxCtx.createRadialGradient(0, 0, 2, 0, 0, pocketRadius);
        pocketGrad.addColorStop(0, `rgba(205, 228, 255, ${(boltAlpha * 0.22).toFixed(3)})`);
        pocketGrad.addColorStop(0.45, `rgba(145, 192, 255, ${(boltAlpha * 0.10).toFixed(3)})`);
        pocketGrad.addColorStop(1, 'rgba(115, 165, 240, 0)');
        fxCtx.fillStyle = pocketGrad;
        fxCtx.beginPath();
        fxCtx.arc(0, 0, pocketRadius, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.restore();

        // 2. Wide atmospheric scatter halo along main trunk
        fxCtx.beginPath();
        for (let s = 0; s < bolt.length; s++) {
          const seg = bolt[s];
          if (seg.isBranch) continue;
          fxCtx.moveTo(seg.x1, seg.y1);
          fxCtx.lineTo(seg.x2, seg.y2);
        }
        fxCtx.strokeStyle = `rgba(130, 186, 255, ${(boltAlpha * 0.12).toFixed(3)})`;
        fxCtx.lineWidth = 15;
        fxCtx.stroke();

        // 3. Electric blue-white plasma halo around main trunk
        fxCtx.strokeStyle = `rgba(154, 204, 255, ${(boltAlpha * 0.24).toFixed(3)})`;
        fxCtx.lineWidth = 8.0;
        fxCtx.stroke();

        // 4. Tight luminous blue-white sheath around main trunk
        fxCtx.strokeStyle = `rgba(204, 232, 255, ${(boltAlpha * 0.46).toFixed(3)})`;
        fxCtx.lineWidth = 3.4;
        fxCtx.stroke();

        // 5. Soft faint sheath around forked tendrils
        fxCtx.beginPath();
        for (let s = 0; s < bolt.length; s++) {
          const seg = bolt[s];
          if (!seg.isBranch) continue;
          fxCtx.moveTo(seg.x1, seg.y1);
          fxCtx.lineTo(seg.x2, seg.y2);
        }
        fxCtx.strokeStyle = `rgba(164, 208, 255, ${(boltAlpha * 0.20).toFixed(3)})`;
        fxCtx.lineWidth = 2.6;
        fxCtx.stroke();

        // 6. Per-segment tapered razor-sharp incandescent core & delicate forked tendrils
        for (let s = 0; s < bolt.length; s++) {
          const seg = bolt[s];
          const segAlpha = boltAlpha * seg.alpha;
          fxCtx.strokeStyle = seg.isBranch
            ? `rgba(212, 232, 255, ${(segAlpha * 0.78).toFixed(3)})`
            : `rgba(248, 252, 255, ${segAlpha.toFixed(3)})`;
          fxCtx.lineWidth = seg.width;
          fxCtx.beginPath();
          fxCtx.moveTo(seg.x1, seg.y1);
          fxCtx.lineTo(seg.x2, seg.y2);
          fxCtx.stroke();
        }
        fxCtx.restore();
      }

      const [pr, pg, pb] = palette.particleRgb;
      const particles = particlesRef.current;
      const bounces = bouncesRef.current;
      const colliders = uiVisibleRef.current ? collidersRef.current : [];

      fxCtx.lineCap = 'round';

      // Fast batched path for distant background rain streaks (keeps full torrential density at 60fps even on software GL)
      let hasFarRain = false;
      fxCtx.beginPath();
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const hit = stepExtendedParticle(p, dt, elapsed, burst, cssW, cssH, colliders, cfg.cardColliderMode);

        if (hit && bounces.length < 75) {
          if (hit.isIce) {
            // Natural single asymmetric ice-pellet rebound (no mirror-image V chevrons)
            const hash = Math.sin(hit.hitX * 12.9898 + elapsed * 78.233 + i) * 43758.5453;
            const frac = hash - Math.floor(hash);
            const dir = frac < 0.5 ? -1 : 1;
            const lateral = 24 + ((i * 19 + Math.floor(frac * 97)) % 72);
            const upward = 68 + ((i * 23 + Math.floor(frac * 113)) % 95);
            bounces.push({
              x: hit.hitX + dir * 1.5,
              y: hit.hitY - 1.0,
              vx: dir * lateral + cfg.rainSlant * 0.14,
              vy: -upward,
              radius: 1.0 + (frac * 0.65),
              life: 0,
              maxLife: 0.28 + frac * 0.16,
              isIce: true,
            });
          } else {
            for (let k = 0; k < 2; k++) {
              const dir = k === 0 ? -1 : 1;
              bounces.push({
                x: hit.hitX,
                y: hit.hitY - 0.5,
                vx: dir * (22 + ((i * 5) % 36)) + cfg.rainSlant * 0.08,
                vy: -(32 + ((i * 7) % 38)),
                radius: 0.85,
                life: 0,
                maxLife: 0.22,
                isIce: false,
              });
            }
          }
        }

        if (p.kind === 'rain' && p.layer < 0.48) {
          const len = p.length * (0.85 + burst * 0.22);
          const dx = (p.vx / Math.max(1, p.vy)) * len;
          fxCtx.moveTo(p.x - dx, p.y - len);
          fxCtx.lineTo(p.x, p.y);
          hasFarRain = true;
        }
      }
      if (hasFarRain) {
        const farAlpha = Math.min(0.28, (0.16 + burst * 0.06) * (1 + flashEnv * 0.45));
        fxCtx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${farAlpha.toFixed(3)})`;
        fxCtx.lineWidth = Math.max(0.65, cfg.rainWidth * 0.72);
        fxCtx.stroke();
      }

      // Detailed foreground & mid-plane particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.kind === 'rain') {
          if (p.layer < 0.48) continue;
          const len = p.length * (1 + burst * 0.28);
          const dx = (p.vx / Math.max(1, p.vy)) * len;
          const tx = p.x - dx;
          const ty = p.y - len;
          const alpha = Math.min(0.66, p.alpha * (0.9 + burst * 0.25) * (1 + flashEnv * 0.45));
          const grad = fxCtx.createLinearGradient(tx, ty, p.x, p.y);
          grad.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, 0)`);
          grad.addColorStop(0.55, `rgba(${pr}, ${pg}, ${pb}, ${(alpha * 0.42).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, ${alpha.toFixed(3)})`);
          fxCtx.strokeStyle = grad;
          fxCtx.lineWidth = p.size;
          fxCtx.beginPath();
          fxCtx.moveTo(tx, ty);
          fxCtx.lineTo(p.x, p.y);
          fxCtx.stroke();
        } else if (p.kind === 'snow') {
          const r = p.size * (1 + burst * 0.12);
          const alpha = Math.min(0.92, p.alpha * (0.9 + burst * 0.18));
          const rad = fxCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.45);
          rad.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, ${alpha.toFixed(3)})`);
          rad.addColorStop(0.55, `rgba(${pr}, ${pg}, ${pb}, ${(alpha * 0.55).toFixed(3)})`);
          rad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
          fxCtx.fillStyle = rad;
          fxCtx.beginPath();
          fxCtx.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2);
          fxCtx.fill();
        } else if (p.kind === 'hail') {
          // Photorealistic high-velocity motion-blurred translucent crystalline hailstones
          const speed = Math.hypot(p.vx, p.vy) || 1;
          const ux = p.vx / speed;
          const uy = p.vy / speed;
          const streakLen = p.length * (1 + burst * 0.22);
          const tailX = p.x - ux * streakLen;
          const tailY = p.y - uy * streakLen;
          const a = Math.min(0.86, p.alpha * (0.98 + burst * 0.18) * (1 + flashEnv * 0.38));

          // 1. Soft translucent icy motion-blur wake
          const wakeGrad = fxCtx.createLinearGradient(tailX, tailY, p.x, p.y);
          wakeGrad.addColorStop(0, 'rgba(190, 218, 236, 0)');
          wakeGrad.addColorStop(0.65, `rgba(206, 228, 244, ${(a * 0.28).toFixed(3)})`);
          wakeGrad.addColorStop(1, `rgba(226, 242, 252, ${(a * 0.54).toFixed(3)})`);
          fxCtx.strokeStyle = wakeGrad;
          fxCtx.lineWidth = Math.max(0.75, p.size * 0.88);
          fxCtx.beginPath();
          fxCtx.moveTo(tailX, tailY);
          fxCtx.lineTo(p.x, p.y);
          fxCtx.stroke();

          // 2. Velocity-stretched translucent ice stone core
          if (p.layer > 0.34) {
            const angle = Math.atan2(uy, ux);
            const rx = p.size * (1.72 + p.layer * 0.68);
            const ry = p.size * (0.74 + (p.phase % 0.28));
            fxCtx.save();
            fxCtx.translate(p.x, p.y);
            fxCtx.rotate(angle);

            const stoneGrad = fxCtx.createLinearGradient(-rx, -ry, rx * 0.6, ry);
            stoneGrad.addColorStop(0, `rgba(236, 247, 255, ${(a * 0.82).toFixed(3)})`);
            stoneGrad.addColorStop(0.55, `rgba(198, 222, 240, ${(a * 0.68).toFixed(3)})`);
            stoneGrad.addColorStop(1, `rgba(136, 168, 194, ${(a * 0.48).toFixed(3)})`);
            fxCtx.fillStyle = stoneGrad;
            fxCtx.beginPath();
            fxCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            fxCtx.fill();

            if (p.layer > 0.54) {
              fxCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, a * 0.98).toFixed(3)})`;
              fxCtx.beginPath();
              fxCtx.ellipse(rx * 0.16, -ry * 0.2, rx * 0.38, ry * 0.35, 0, 0, Math.PI * 2);
              fxCtx.fill();
            }
            fxCtx.restore();
          }
        } else if (p.kind === 'sleet') {
          const dx = (p.vx / Math.max(1, p.vy)) * p.length;
          fxCtx.strokeStyle = `rgba(222, 242, 255, ${p.alpha.toFixed(3)})`;
          fxCtx.lineWidth = p.size * 0.72;
          fxCtx.beginPath();
          fxCtx.moveTo(p.x - dx, p.y - p.length);
          fxCtx.lineTo(p.x, p.y);
          fxCtx.stroke();
          fxCtx.fillStyle = `rgba(244, 252, 255, ${(p.alpha * 0.95).toFixed(3)})`;
          fxCtx.beginPath();
          fxCtx.arc(p.x, p.y, p.size * 0.52, 0, Math.PI * 2);
          fxCtx.fill();
        } else if (p.kind === 'frost') {
          const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 2.6 + p.phase), 2);
          const a = p.alpha * twinkle * (1 + burst * 0.4);
          const rad = fxCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.1);
          rad.addColorStop(0, `rgba(240, 250, 255, ${Math.min(0.95, a).toFixed(3)})`);
          rad.addColorStop(0.45, `rgba(186, 230, 253, ${(a * 0.45).toFixed(3)})`);
          rad.addColorStop(1, 'rgba(186, 230, 253, 0)');
          fxCtx.fillStyle = rad;
          fxCtx.beginPath();
          fxCtx.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
          fxCtx.fill();
        } else if (p.kind === 'wind') {
          // Whisper-soft atmospheric wind-mist / sea-spray veil aligned cleanly with storm rain slant
          const slantRatio = cfg.rainSlant > 0 ? Math.min(0.38, cfg.rainSlant / Math.max(380, cfg.rainSpeed)) : 0.06;
          const slantY = p.length * slantRatio;
          const x0 = p.x - p.length;
          const y0 = p.y - slantY;
          const midX = (x0 + p.x) * 0.5;
          const midY = (y0 + p.y) * 0.5 + Math.sin(elapsed * 1.6 + p.phase) * 10;
          const a = Math.min(0.062, p.alpha * 0.30 * (0.85 + burst * 0.45));
          const wGrad = fxCtx.createLinearGradient(x0, y0, p.x, p.y);
          wGrad.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, 0)`);
          wGrad.addColorStop(0.5, `rgba(${pr}, ${pg}, ${pb}, ${a.toFixed(3)})`);
          wGrad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
          fxCtx.strokeStyle = wGrad;
          fxCtx.lineWidth = 10 + p.layer * 16;
          fxCtx.beginPath();
          fxCtx.moveTo(x0, y0);
          fxCtx.quadraticCurveTo(midX, midY, p.x, p.y);
          fxCtx.stroke();
        }
      }

      // Render natural asymmetric ice ricochet specks & subtle rain splash droplets off glass card rims
      for (let i = bounces.length - 1; i >= 0; i--) {
        const b = bounces[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          bounces.splice(i, 1);
          continue;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += (b.isIce ? 520 : 320) * dt;
        const fade = 1 - b.life / b.maxLife;
        if (b.isIce) {
          // Natural tumbling translucent icy pellet fleck (no artificial V chevrons)
          const r = b.radius * (0.55 + fade * 0.45);
          const ang = Math.atan2(b.vy, b.vx);
          fxCtx.save();
          fxCtx.translate(b.x, b.y);
          fxCtx.rotate(ang);
          fxCtx.fillStyle = `rgba(222, 240, 254, ${(fade * 0.74).toFixed(3)})`;
          fxCtx.beginPath();
          fxCtx.ellipse(0, 0, r * 1.45, r * 0.78, 0, 0, Math.PI * 2);
          fxCtx.fill();
          fxCtx.restore();
        } else {
          fxCtx.fillStyle = `rgba(${pr}, ${pg}, ${pb}, ${(fade * 0.50).toFixed(3)})`;
          fxCtx.beginPath();
          fxCtx.arc(b.x, b.y, b.radius * (0.65 + fade * 0.35), 0, Math.PI * 2);
          fxCtx.fill();
        }
      }

      // Shimmering ice glaze rim on top edges of glass cards during Freezing Drizzle / Freezing Rain
      if (cfg.cardColliderMode === 'ice-glaze' && colliders.length > 0) {
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          const glaze = fxCtx.createLinearGradient(c.left, c.top, c.right, c.top);
          glaze.addColorStop(0, 'rgba(186, 230, 253, 0)');
          glaze.addColorStop(0.25, 'rgba(224, 242, 254, 0.45)');
          glaze.addColorStop(0.5, 'rgba(255, 255, 255, 0.65)');
          glaze.addColorStop(0.75, 'rgba(186, 230, 253, 0.42)');
          glaze.addColorStop(1, 'rgba(186, 230, 253, 0)');
          fxCtx.strokeStyle = glaze;
          fxCtx.lineWidth = 2.2;
          fxCtx.beginPath();
          fxCtx.moveTo(c.left + 12, c.top + 0.5);
          fxCtx.lineTo(c.right - 12, c.top + 0.5);
          fxCtx.stroke();
        }
      }

      if (isSoftware) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(drawFrame);
        }, 46);
      } else {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', refreshColliders);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [onGpuDetected]);

  const fallbackGradient = getExtendedCondition(mode).palettes[timeOfDay].fallbackGradient;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none"
      style={{ background: fallbackGradient }}
      aria-hidden="true"
    >
      <canvas ref={glCanvasRef} className="absolute inset-0 w-full h-full block" />
      <canvas ref={fxCanvasRef} className="absolute inset-0 w-full h-full block" />
    </div>
  );
}

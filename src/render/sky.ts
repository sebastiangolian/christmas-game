import * as THREE from 'three';
import type { LandLook } from './lands';
import { shared } from './materials';

/** Direction to the moon in the sky, a little left of the flight. */
export const MOON = new THREE.Vector3(-0.38, 0.085, -1).normalize();

/** Everything beyond the fog: colour, stars, moon, aurora and far mountains, drawn by one shader. */
export class Sky {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  constructor() {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: shared.time,
        uZenith: { value: new THREE.Color() },
        uMiddle: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uMoonColor: { value: new THREE.Color() },
        uMoon: { value: MOON },
        uMoonSize: { value: 1 },
        uSun: { value: 0 },
        uAurora: { value: 0 },
        uAuroraLow: { value: new THREE.Color() },
        uAuroraHigh: { value: new THREE.Color() },
        uNear: { value: new THREE.Color() },
        uFar: { value: new THREE.Color() },
        uPeaks: { value: 0.1 },
        uShift: { value: 0 },
        uStorm: { value: 0 },
        uDawn: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          vec4 view = viewMatrix * vec4(cameraPosition + position, 1.0);
          gl_Position = projectionMatrix * view;
          gl_Position.z = gl_Position.w * 0.99999;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDirection;
        uniform float uTime, uSun, uMoonSize, uAurora, uPeaks, uShift, uStorm, uDawn;
        uniform vec3 uZenith, uMiddle, uHorizon, uMoonColor, uMoon, uAuroraLow, uAuroraHigh, uNear, uFar;
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p) {
          vec2 c = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(c), hash(c + vec2(1, 0)), f.x), mix(hash(c + vec2(0, 1)), hash(c + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
        // Mountains are rows of triangles. Returns the height of the ridge, the height of the peak it
        // belongs to and how far to the side of the peak this is.
        vec3 peaks(float x, float seed) {
          vec3 best = vec3(0.0);
          float cell = floor(x);
          for (float i = -2.0; i <= 2.0; i++) {
            float n = cell + i;
            float middle = n + 0.25 + hash(vec2(n, seed)) * 0.5;
            float top = 0.45 + hash(vec2(n, seed + 4.0)) * 0.55;
            float wide = 0.75 + hash(vec2(n, seed + 8.0)) * 0.35;
            float side = x - middle;
            // Broken edges instead of straight lines.
            float rough = (abs(fract(x * 5.0 + seed) - 0.5) - 0.25) * 0.09 + (abs(fract(x * 13.0) - 0.5) - 0.25) * 0.035;
            float height = top - abs(side) / wide * top + rough * smoothstep(0.0, 0.12, abs(side));
            if (height > best.x) best = vec3(height, top, side);
          }
          return best;
        }
        // Colour of a point on a chain of mountains: a lit side, a shaded side and snow with a jagged hem.
        vec3 rock(vec3 peak, float below, float x, vec3 tone, vec3 light) {
          // The edge between light and shade wanders down from the top like a real ridge.
          float depth = peak.y - peak.x + below;
          float crest = depth * 0.55 + (abs(fract(depth * 3.1) - 0.5) - 0.25) * 0.3 * smoothstep(0.0, 0.3, depth);
          float shade = smoothstep(-0.012, 0.012, peak.z - crest);
          vec3 stone = tone * mix(1.22, 0.8, shade);
          float hem = 0.2 + 0.1 * abs(fract(x * 7.0) - 0.5) * 2.0 + 0.07 * abs(fract(x * 17.0 + 0.3) - 0.5) * 2.0;
          float snow = smoothstep(0.012, -0.012, below - hem * peak.y);
          return mix(stone, light * mix(1.0, 0.66, shade), snow * 0.85);
        }
        void main() {
          vec3 dir = normalize(vDirection);
          // The world curves down, so its horizon is below eye level.
          float h = dir.y + 0.13;
          vec3 dawnLow = vec3(1.0, 0.62, 0.42), dawnMiddle = vec3(0.85, 0.5, 0.62);
          vec3 color = mix(mix(uHorizon, dawnLow, uDawn), mix(uMiddle, dawnMiddle, uDawn * 0.8), smoothstep(0.0, 0.24, h));
          color = mix(color, mix(uZenith, uMiddle, uDawn * 0.7), smoothstep(0.16, 0.62, h));
          float clear = (1.0 - uStorm) * (1.0 - uDawn * 0.8);

          // Stars in a grid over the sphere; the size of a star is the size of a cell.
          // Behind the player the sky is a mirror of the one in front. An angle that goes all around would leave a seam there.
          vec2 polar = vec2(asin(0.985 * dir.x / max(0.0001, length(dir.xz))), asin(clamp(dir.y, -1.0, 1.0)));
          for (int layer = 0; layer < 2; layer++) {
            float scale = layer == 0 ? 60.0 : 28.0;
            vec2 grid = polar * scale, cell = floor(grid);
            float roll = hash(cell + float(layer) * 17.0);
            vec2 at = fract(grid) - 0.5 - (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.7;
            float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + roll * 3.0) + roll * 50.0);
            float point = smoothstep(0.11, 0.0, length(at)) * step(0.72, roll) * twinkle;
            color += point * clear * smoothstep(0.1, 0.35, h) * (layer == 0 ? 0.7 : 1.3) * mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), hash(cell + 1.7));
          }
          // Milky way.
          float band = exp(-pow((dir.x * 0.55 + dir.y - 0.42) * 4.5, 2.0));
          color += band * fbm(polar * 5.0) * fbm(polar * 14.0) * vec3(0.5, 0.55, 0.9) * 0.55 * clear;

          // A shooting star every few seconds.
          float turn = floor(uTime / 5.0), age = fract(uTime / 5.0) * 5.0;
          vec2 from = vec2((hash(vec2(turn, 1.0)) - 0.5) * 1.4, 0.32 + hash(vec2(turn, 2.0)) * 0.25);
          vec2 way = normalize(vec2(hash(vec2(turn, 3.0)) > 0.5 ? 1.0 : -1.0, -0.42));
          vec2 rel = polar - from - way * age * 0.75;
          float along = dot(rel, -way), aside = abs(dot(rel, vec2(-way.y, way.x)));
          color += vec3(0.9, 0.95, 1.0) * smoothstep(0.0035, 0.0, aside) * step(0.0, along) * smoothstep(0.2, 0.0, along) * step(age, 0.75) * clear * 1.6;

          // Aurora: curtains with bright lower edges.
          if (uAurora > 0.0) {
            float curtain = 0.0; vec3 glow = vec3(0.0);
            for (int i = 0; i < 3; i++) {
              float n = float(i);
              float edge = 0.17 + n * 0.09 + (fbm(vec2(polar.x * 1.6 + uTime * 0.025 + n * 9.0, n)) - 0.5) * 0.4;
              float above = h - edge;
              float rays = 0.45 + 0.75 * noise(vec2(polar.x * 26.0 + sin(uTime * 0.2 + n) * 2.0, uTime * 0.22 + n * 5.0));
              float shape = smoothstep(0.0, 0.025, above) * exp(-max(0.0, above) * (6.5 + n)) * rays;
              glow += mix(uAuroraLow, uAuroraHigh, smoothstep(0.02, 0.3, above)) * shape * (1.0 - n * 0.2);
            }
            color += glow * uAurora * clear * 0.85;
          }

          // Moon.
          float angle = acos(clamp(dot(dir, uMoon), -1.0, 1.0));
          float radius = 0.058 * uMoonSize;
          vec3 side = normalize(cross(uMoon, vec3(0, 1, 0)));
          vec2 face = vec2(dot(dir, side), dot(dir, cross(side, uMoon))) / radius;
          float disc = smoothstep(radius, radius * 0.96, angle);
          float craters = 0.62 + 0.62 * smoothstep(0.3, 0.62, fbm(face * 1.9 + 4.0));
          vec3 moon = mix(uMoonColor * craters * (1.25 - 0.25 * length(face)), vec3(1.35, 1.12, 0.72), uSun);
          float haze = exp(-max(0.0, angle - radius) * 11.0) * 0.42 + exp(-max(0.0, angle - radius) * 3.2) * 0.2;
          color += uMoonColor * haze * (1.0 - uStorm * 0.6) * (1.0 - uDawn) * (1.0 - uSun * 0.35);
          // Rays around the rising sun.
          color += uMoonColor * uSun * exp(-angle * 3.4) * 0.1 * (0.5 + 0.5 * noise(vec2(atan(face.y, face.x) * 5.0, uTime * 0.12)));
          color = mix(color, moon * 0.95, disc * (1.0 - uStorm * 0.85) * (1.0 - uDawn * 0.85));

          // Thin clouds.
          float clouds = smoothstep(0.52, 0.85, fbm(vec2(polar.x * 2.4 + uTime * 0.006, h * 9.0 + 3.0)));
          color = mix(color, mix(uMiddle, uHorizon, 0.65), clouds * smoothstep(0.02, 0.12, h) * smoothstep(0.5, 0.2, h) * 0.5);

          // Two chains of mountains with snow on top.
          float a = polar.x + uShift;
          vec3 farPeak = peaks(a * 3.4, 2.0), nearPeak = peaks(a * 4.6 + 3.0, 8.0);
          float far = 0.01 + uPeaks * farPeak.x;
          float near = -0.014 + uPeaks * 0.62 * nearPeak.x;
          vec3 snowLight = mix(uHorizon, vec3(0.82, 0.88, 1.0), 0.45);
          vec3 farTone = rock(farPeak, (far - h) / uPeaks, a * 3.4, mix(uFar, uHorizon, 0.25), mix(uHorizon, snowLight, 0.75) * 1.12);
          vec3 nearTone = rock(nearPeak, (near - h) / (uPeaks * 0.62), a * 4.6 + 3.0, uNear, snowLight);
          float edge = fwidth(h) * 1.2;
          color = mix(color, mix(farTone, dawnMiddle, uDawn * 0.4), smoothstep(far + edge, far - edge, h) * (1.0 - uStorm * 0.7));
          color = mix(color, mix(nearTone, dawnMiddle * 0.8, uDawn * 0.35), smoothstep(near + edge, near - edge, h) * (1.0 - uStorm * 0.55));
          // Haze at the foot of the mountains.
          color = mix(color, uFar, smoothstep(0.045, -0.005, h) * 0.75);
          color = mix(color, uFar, smoothstep(0.02, -0.02, h));
          color = mix(color, uFar, uStorm * 0.6 * smoothstep(0.5, 0.0, h));
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 24), material);
    this.mesh.frustumCulled = false;
    // After everything solid, so only the visible part of the sky is calculated.
    this.mesh.renderOrder = 1;
  }

  apply(look: LandLook, storm: number): void {
    const { uniforms } = this.mesh.material;
    uniforms.uZenith!.value.set(look.sky.zenith);
    uniforms.uMiddle!.value.set(look.sky.middle);
    uniforms.uHorizon!.value.set(look.sky.horizon);
    uniforms.uMoonColor!.value.set(look.moon.color);
    uniforms.uMoonSize!.value = look.moon.size;
    uniforms.uSun!.value = look.moon.sun;
    uniforms.uAurora!.value = look.aurora.strength;
    uniforms.uAuroraLow!.value.set(look.aurora.low);
    uniforms.uAuroraHigh!.value.set(look.aurora.high);
    uniforms.uNear!.value.set(look.mountains.near);
    uniforms.uFar!.value.set(look.fog.color);
    uniforms.uPeaks!.value = look.mountains.height;
    uniforms.uStorm!.value = storm;
    uniforms.uDawn!.value = 0;
  }

  /** The far chains move a little when the sleigh steers. */
  shift(x: number): void {
    this.mesh.material.uniforms.uShift!.value = x * 0.0012;
  }

  set storm(value: number) {
    this.mesh.material.uniforms.uStorm!.value = value;
  }

  set dawn(value: number) {
    this.mesh.material.uniforms.uDawn!.value = value;
  }
}

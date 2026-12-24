import * as THREE from 'three';

/** Values every shader of the scene shares. */
export const shared = {
  time: { value: 0 },
  /** The world bends away from the camera: sideways and down. */
  bend: { value: new THREE.Vector2(0, 0.00052) },
  rim: { value: new THREE.Color('#7fa8ff') },
  snowColor: { value: new THREE.Color('#dfeaff') },
  wind: { value: 0 },
  /** Loose snow that a storm drives over the ground, 0 to 1. */
  blowing: { value: 0 },
  /** What a frozen lake mirrors: the sky at its foot and higher up, the aurora and the moon. */
  mirror: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()] },
};

export const BEND_GLSL = /* glsl */ `
uniform vec2 uBend;
vec4 bendView(vec4 view) {
  float far = max(0.0, -view.z - 12.0);
  view.xy += vec2(uBend.x, -uBend.y) * far * far;
  return view;
}
`;

const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise2(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(cell), hash21(cell + vec2(1, 0)), f.x), mix(hash21(cell + vec2(0, 1)), hash21(cell + vec2(1, 1)), f.x), f.y);
}
`;

const bindShared = (shader: { uniforms: Record<string, THREE.IUniform> }): void => {
  shader.uniforms.uTime = shared.time;
  shader.uniforms.uBend = shared.bend;
  shader.uniforms.uRim = shared.rim;
  shader.uniforms.uSnowColor = shared.snowColor;
  shader.uniforms.uWind = shared.wind;
  shader.uniforms.uMirror = shared.mirror;
  shader.uniforms.uBlowing = shared.blowing;
};

const PROJECT = /* glsl */ `
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec3 placed = (modelMatrix * mvPosition).xyz;
mvPosition = bendView(modelViewMatrix * mvPosition);
gl_Position = projectionMatrix * mvPosition;
`;

/** One plain colour that bends with the world. The basic materials of Three.js would drift away from their place in the distance. */
export const plainMaterial = (color: THREE.ColorRepresentation, side: THREE.Side = THREE.FrontSide): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uBend: shared.bend, uColor: { value: new THREE.Color(color) } },
    vertexShader: `${BEND_GLSL}\nvoid main() { gl_Position = projectionMatrix * bendView(modelViewMatrix * vec4(position, 1.0)); }`,
    fragmentShader: 'uniform vec3 uColor;\nvoid main() {\n  gl_FragColor = vec4(uColor, 1.0);\n  #include <colorspace_fragment>\n}',
    side,
  });

export interface SolidOptions {
  /** How much snow settles on surfaces that face up. */
  snow?: number;
  roughness?: number;
  metalness?: number;
  /** Strength of the moonlit edge. */
  rim?: number;
  side?: THREE.Side;
  /** Scales the own light of all parts; keep the object to change it later. */
  glow?: { value: number };
  /** Dissolves right in front of the camera, so an arch never covers the view on its way past. */
  dissolves?: boolean;
  /** Metres from the camera at which it is gone, and at which all of it is there. */
  fade?: readonly [gone: number, whole: number];
}

/** The one material of houses, trees, the sleigh and everything else made with Builder. */
export const solidMaterial = ({ snow = 1, roughness = 0.78, metalness = 0, rim = 0.5, side = THREE.FrontSide, glow = { value: 1 }, dissolves = false, fade = [5, 12] }: SolidOptions = {}): THREE.MeshStandardMaterial => {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side });
  material.onBeforeCompile = (shader) => {
    bindShared(shader);
    shader.uniforms.uSnow = { value: snow };
    shader.uniforms.uGlow = glow;
    shader.uniforms.uRimPower = { value: rim };
    shader.uniforms.uFade = { value: new THREE.Vector2(...fade) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 effect;\nattribute vec3 spin;\nvarying vec4 vEffect;\nvarying vec3 vUp;\nvarying vec3 vPlace;\nuniform float uTime;\nuniform float uWind;\n${BEND_GLSL}`)
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `#include <beginnormal_vertex>
        // Geometry without the attribute gets zeros, which means: does not turn.
        vec2 turnY = vec2(cos(spin.x * uTime), sin(spin.x * uTime)), turnZ = vec2(cos(spin.y * uTime), sin(spin.y * uTime));
        objectNormal.xy = mat2(turnZ.x, turnZ.y, -turnZ.y, turnZ.x) * objectNormal.xy;
        objectNormal.xz = mat2(turnY.x, turnY.y, -turnY.y, turnY.x) * objectNormal.xz;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        transformed.y -= spin.z;
        transformed.xy = mat2(turnZ.x, turnZ.y, -turnZ.y, turnZ.x) * transformed.xy;
        transformed.y += spin.z;
        transformed.xz = mat2(turnY.x, turnY.y, -turnY.y, turnY.x) * transformed.xz;
        vEffect = effect;
        vec3 root = vec3(0.0);
        #ifdef USE_INSTANCING
          root = instanceMatrix[3].xyz;
        #endif
        transformed.x += effect.z * (sin(uTime * 1.7 + root.x + root.z * 0.3) * 0.5 + uWind * 0.12);`,
      )
      .replace(
        '#include <project_vertex>',
        `${PROJECT}
        vPlace = placed;
        vec3 up = objectNormal;
        #ifdef USE_INSTANCING
          up = mat3(instanceMatrix) * up;
        #endif
        vUp = normalize(mat3(modelMatrix) * up);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec4 vEffect;\nvarying vec3 vUp;\nvarying vec3 vPlace;\nuniform float uTime;\nuniform float uSnow;\nuniform float uGlow;\nuniform float uRimPower;\nuniform vec2 uFade;\nuniform vec3 uRim;\nuniform vec3 uSnowColor;\n${NOISE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        ${dissolves ? 'if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(uFade.x, uFade.y, length(vViewPosition))) discard;' : ''}
        vec3 ownColor = diffuseColor.rgb;
        float settled = smoothstep(0.42, 0.72, normalize(vUp).y + (noise2(vPlace.xz * 2.2) - 0.5) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor, settled * uSnow * vEffect.w);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float blinking = vEffect.y > 0.0 ? 0.55 + 0.45 * sin(uTime * 3.2 + vEffect.y * 2.4) : 1.0;
        totalEmissiveRadiance += ownColor * vEffect.x * blinking * uGlow${dissolves ? ' * smoothstep(6.0, 20.0, length(vViewPosition))' : ''};
        float edge = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += uRim * edge * uRimPower * (0.35 + 0.65 * max(0.0, vUp.y * 0.5 + 0.5)) * (vEffect.x > 0.0 ? 0.0 : 1.0);`,
      );
  };
  material.customProgramCacheKey = () => (dissolves ? 'solid, dissolves' : 'solid');
  return material;
};

export interface GroundLook {
  snow: THREE.ColorRepresentation;
  shade: THREE.ColorRepresentation;
  road: THREE.ColorRepresentation;
  /** Width of the road in the middle, metres; 0 for none. */
  roadWidth: number;
  /** 0 snow, 1 a frozen lake between the shores. */
  ice: number;
  /** 1: the slopes are layers of cake and cream. */
  cake: number;
}

/** The next land shows through between two distances. */
export interface GroundChange {
  look: GroundLook;
  start: number;
  length: number;
  from: number;
  to: number;
}

export const groundMaterial = (look: GroundLook, change?: GroundChange): THREE.MeshStandardMaterial => {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    bindShared(shader);
    const next = change?.look ?? look;
    for (const [name, key] of [['uSnowTone', 'snow'], ['uShade', 'shade'], ['uRoad', 'road']] as const) {
      shader.uniforms[name] = { value: [new THREE.Color(look[key]), new THREE.Color(next[key])] };
    }
    shader.uniforms.uRoadWidth = { value: [look.roadWidth, next.roadWidth] };
    shader.uniforms.uIce = { value: [look.ice, next.ice] };
    shader.uniforms.uCake = { value: [look.cake, next.cake] };
    shader.uniforms.uChange = { value: new THREE.Vector4(change?.start ?? 0, change?.length ?? 1, change?.from ?? 0, change?.to ?? 0) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\n${BEND_GLSL}`)
      .replace('#include <project_vertex>', `${PROJECT}\nvPlace = placed;`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vPlace;\nuniform float uTime;\nuniform vec3 uSnowTone[2];\nuniform vec3 uShade[2];\nuniform vec3 uRoad[2];\nuniform float uRoadWidth[2];\nuniform float uIce[2];\nuniform float uCake[2];\nuniform vec4 uChange;\nuniform vec3 uMirror[4];\nuniform float uBlowing;\nuniform vec3 uRim;\n${NOISE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        vec2 spot = vPlace.xz;
        float drift = noise2(spot * 0.13) * 0.6 + noise2(spot * 0.5) * 0.4;
        float turned = clamp(mix(uChange.z, uChange.w, (-spot.y - uChange.x) / uChange.y), 0.0, 1.0);
        vec3 snowTone = mix(uSnowTone[0], uSnowTone[1], turned), shadeTone = mix(uShade[0], uShade[1], turned), roadTone = mix(uRoad[0], uRoad[1], turned);
        float roadWidth = mix(uRoadWidth[0], uRoadWidth[1], turned);
        vec3 tone = mix(shadeTone, snowTone, smoothstep(0.2, 0.75, drift));
        float middle = abs(spot.x + sin(spot.y * 0.03) * 1.2);
        float road = roadWidth > 0.2 ? 1.0 - smoothstep(roadWidth * 0.8, roadWidth * 1.15, middle + noise2(spot * 1.3) * 0.9) : 0.0;
        // Two tracks left by sleighs.
        float tracks = smoothstep(0.32, 0.1, abs(abs(middle) - 1.0)) * road;
        tone = mix(tone, roadTone * (0.85 + 0.3 * noise2(spot * 3.0)), road * 0.75);
        tone *= 1.0 - tracks * 0.22;
        float ice = mix(uIce[0], uIce[1], turned) * (1.0 - smoothstep(27.0, 33.0, abs(spot.x) + noise2(spot * 0.07) * 14.0));
        float crack = smoothstep(0.035, 0.0, abs(noise2(spot * 0.32) - 0.5)) + smoothstep(0.02, 0.0, abs(noise2(spot * 0.9 + 7.0) - 0.5)) * 0.5;
        // Wind keeps the ice clear in large patches; thin snow lies on the rest.
        ice *= 0.35 + 0.65 * smoothstep(0.3, 0.52, noise2(spot * 0.17 + 3.0) * 0.75 + noise2(spot * 0.8) * 0.25);
        vec3 iceTone = mix(vec3(0.012, 0.07, 0.13), vec3(0.05, 0.22, 0.32), noise2(spot * 0.11)) + crack * 0.3;
        tone = mix(tone, iceTone, ice);
        float cake = mix(uCake[0], uCake[1], turned) * smoothstep(1.6, 3.4, vPlace.y + noise2(spot * 0.35) * 1.4);
        if (cake > 0.01) {
          // Sponge, jam and cream one above the other; the cream runs down over the edge.
          float layer = vPlace.y * 0.19 + noise2(spot * 0.05) * 0.35;
          float part = fract(layer), wide = fwidth(layer) + 0.012;
          float drip = 0.16 * noise2(vec2(spot.y * 0.9, floor(layer) * 7.0)) + 0.06 * noise2(vec2(spot.y * 2.7, 3.0));
          vec3 sponge = mix(vec3(0.78, 0.42, 0.24), vec3(0.88, 0.36, 0.5), step(0.5, fract(floor(layer) * 0.5)));
          sponge *= 0.9 + 0.2 * noise2(spot * 4.0);
          vec3 slice = mix(sponge, vec3(1.0, 0.93, 0.88), smoothstep(0.74 - drip - wide, 0.74 - drip + wide, part));
          slice = mix(slice, vec3(0.72, 0.08, 0.2), smoothstep(wide, 0.0, abs(part - 0.3) - 0.035));
          tone = mix(tone, slice, cake);
        }
        diffuseColor.rgb = tone;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.28, ice);')
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        // Snow crystals catch the moon as the camera moves.
        vec2 grain = floor(spot * 9.0);
        float spark = step(0.985, hash21(grain)) * pow(max(0.0, sin(hash21(grain + 5.0) * 40.0 + (cameraPosition.x + cameraPosition.z) * 0.9)), 12.0);
        totalEmissiveRadiance += vec3(0.75, 0.88, 1.0) * spark * 0.9 * (1.0 - road) * (1.0 - ice) * (1.0 - cake * 0.7) * smoothstep(90.0, 20.0, length(vViewPosition));
        if (uBlowing > 0.01) {
          // Long veils close to the ground, two layers at different speeds.
          vec2 way = vec2(spot.x * 0.045 - uTime * 0.75, spot.y * 0.24 + sin(spot.x * 0.08 + uTime * 0.7) * 0.5);
          float veil = smoothstep(0.5, 0.85, noise2(way) * 0.65 + noise2(way * vec2(2.3, 2.9) - vec2(uTime * 0.9, 0.0)) * 0.35);
          totalEmissiveRadiance += uSnowTone[0] * veil * uBlowing * 0.34;
        }
        if (ice > 0.01) {
          vec3 back = normalize(vPlace - cameraPosition);
          back.y = abs(back.y);
          // The sheet is not quite flat, so the picture in it is broken a little.
          vec2 bump = vec2(noise2(spot * vec2(0.9, 0.22)), noise2(spot * vec2(0.7, 0.3) + 9.0)) - 0.5;
          float across = atan(back.x + bump.x * 0.12, -back.z), up = back.y + bump.y * 0.1;
          vec3 mirrored = mix(uMirror[0], uMirror[1], smoothstep(0.05, 0.6, up));
          float curtain = noise2(vec2(across * 7.0 + uTime * 0.03, 1.0)) * noise2(vec2(across * 26.0 + sin(uTime * 0.2) * 2.0, uTime * 0.2));
          mirrored += uMirror[2] * curtain * 2.4 * smoothstep(0.08, 0.3, up) * smoothstep(0.95, 0.4, up);
          mirrored += uMirror[3] * exp(-pow((across + 0.363) * 6.5, 2.0)) * (0.25 + 0.9 * noise2(spot * vec2(1.6, 0.35)));
          float glance = 0.16 + 0.84 * pow(1.0 - back.y, 3.0);
          totalEmissiveRadiance += mirrored * glance * ice * (1.0 - crack * 0.5);
        }`,
      );
  };
  material.customProgramCacheKey = () => 'ground';
  return material;
};

const GLOW_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vTint;
varying float vFar;
${BEND_GLSL}
void main() {
  vUv = uv;
  vTint = vec3(1.0);
  #ifdef USE_INSTANCING_COLOR
    vTint = instanceColor;
  #endif
  vec4 view = modelViewMatrix *
  #ifdef USE_INSTANCING
    instanceMatrix *
  #endif
    vec4(position, 1.0);
  vFar = -view.z;
  gl_Position = projectionMatrix * bendView(view);
}`;

/**
 * Additive light painted on a surface: a pool of light on snow. Its colour stays linear on purpose: without
 * the glow pass it is added to finished pixels, where an encoded colour would burn the snow white.
 */
export const poolMaterial = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uBend: shared.bend },
    vertexShader: GLOW_VERTEX,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vFar;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float light = pow(max(0.0, 1.0 - d), 2.0);
        gl_FragColor = vec4(vTint * light * smoothstep(260.0, 120.0, vFar), 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

/** Round additive points with their own size and colour. `size` is in metres. */
export const pointMaterial = (scale: { value: number }): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uBend: shared.bend, uScale: scale, uTime: shared.time },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute vec4 tint;
      varying vec4 vTint;
      uniform float uScale;
      ${BEND_GLSL}
      void main() {
        vTint = tint;
        vec4 view = bendView(modelViewMatrix * vec4(position, 1.0));
        // A light that passes right by the camera would fill half of the picture with haze.
        vTint.a *= smoothstep(2.0, 12.0, -view.z);
        gl_Position = projectionMatrix * view;
        gl_PointSize = min(256.0, size * uScale / max(1.0, -view.z));
        // A point goes out at once when its middle leaves the picture, so a large one fades before that.
        vec2 off = abs(gl_Position.xy / max(0.001, gl_Position.w));
        vTint.a *= 1.0 - smoothstep(0.72, 1.0, max(off.x, off.y)) * smoothstep(40.0, 140.0, gl_PointSize);
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vTint;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float light = pow(max(0.0, 1.0 - d), 2.2) + smoothstep(0.35, 0.0, d) * 0.6;
        gl_FragColor = vec4(vTint.rgb * vTint.a * light, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

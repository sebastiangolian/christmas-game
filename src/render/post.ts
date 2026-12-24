import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** Dark corners and a hint of warmth, applied before tone mapping. */
const VIGNETTE = {
  uniforms: { tDiffuse: { value: null }, uHurry: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uHurry;
    varying vec2 vUv;
    void main() {
      vec2 off = vUv - 0.5;
      vec4 color = texture2D(tDiffuse, vUv);
      // During a comet the picture stretches towards the edges.
      if (uHurry > 0.01) {
        for (int i = 1; i < 9; i++) color += texture2D(tDiffuse, vUv - off * float(i) * 0.009 * uHurry * smoothstep(0.08, 0.55, length(off)));
        color /= 9.0;
      }
      color.rgb *= 1.0 - smoothstep(0.35, 0.95, length(off * vec2(1.05, 1.0))) * 0.55;
      gl_FragColor = color;
    }`,
};

/**
 * Picks what glows out of the picture, which becomes six times smaller here. The filter that comes with
 * the glow looks at one spot of every 36 pixels, so a small light is hit in one frame and missed in the
 * next, and the whole picture flickers. This one looks at all of them, and lets lights in softly.
 */
const BRIGHT = /* glsl */ `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;
  void main() {
    vec2 texel = 1.0 / vec2(textureSize(tDiffuse, 0));
    vec3 sum = vec3(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      // Between four pixels, so every look is the average of them.
      vec3 color = clamp(texture2D(tDiffuse, vUv + vec2(x, y) * 2.0 * texel).rgb, 0.0, 12.0);
      sum += color * smoothstep(0.8, 1.5, dot(color, vec3(0.2126, 0.7152, 0.0722)));
    }
    gl_FragColor = vec4(sum / 9.0, 1.0);
  }`;

/** Glow around everything bright, then tone mapping. */
export class Post {
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly vignette: ShaderPass;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.5, 1);
    this.bloom.materialHighPassFilter.fragmentShader = BRIGHT;
    this.vignette = new ShaderPass(VIGNETTE);
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.vignette);
    this.composer.addPass(new OutputPass());
  }

  /** What the scene is drawn into; materials are compiled for it and not for the screen. */
  get target(): THREE.WebGLRenderTarget {
    return this.composer.readBuffer;
  }

  resize(width: number, height: number, ratio: number): void {
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(width, height);
    // Glow is soft; a third of the size looks the same and costs a ninth.
    this.bloom.setSize((width * ratio) / 3, (height * ratio) / 3);
  }

  render(hurry: number): void {
    this.vignette.uniforms.uHurry!.value = hurry;
    this.composer.render();
  }

  dispose(): void {
    this.composer.passes.forEach((pass) => pass.dispose());
    this.composer.dispose();
  }
}

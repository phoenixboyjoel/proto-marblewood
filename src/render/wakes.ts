import * as THREE from 'three';

/**
 * A wake behind every boat: a ribbon of foam from its stern back along where it has been,
 * widening and fading as it goes, and fainter the slower the boat. The whole fleet's wakes are one
 * mesh and one draw. Each ribbon lies on the waves where they are now, so it rides them as the
 * boats do. Water is not lit (rule 27), and neither is its foam.
 */

/**
 * Points along a wake and how far apart, how many seconds a point of it lasts, and how wide it
 * starts and spreads. Points are laid by distance, not time, so a slow frame does not stretch a
 * wake, and a boat going slowly leaves a short one: its points are close and fade as fast.
 */
const POINTS = 14;
const STEP = 0.3;
const LIFE = 1.8;
const START = 0.12;
const SPREAD = 0.55;

export class Wakes {
  private readonly xs: Float32Array;
  private readonly zs: Float32Array;
  private readonly at: Float32Array;
  private readonly positions: Float32Array;
  private readonly fade: Float32Array;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly count: number;
  private clock = 0;

  constructor(scene: THREE.Scene, count: number) {
    this.count = count;
    this.xs = new Float32Array(count * POINTS);
    this.zs = new Float32Array(count * POINTS);
    this.at = new Float32Array(count * POINTS).fill(-1e9);
    this.positions = new Float32Array(count * POINTS * 2 * 3);
    this.fade = new Float32Array(count * POINTS * 2 * 2);
    const index: number[] = [];
    for (let b = 0; b < count; b++) {
      for (let k = 0; k < POINTS - 1; k++) {
        const v = (b * POINTS + k) * 2;
        index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('aFade', new THREE.BufferAttribute(this.fade, 2).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec2 aFade; // how strong here, and which side of the ribbon (-1 to 1)
        varying vec2 vFade;
        varying vec3 vWorld;
        void main() {
          vFade = aFade;
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vFade;
        varying vec3 vWorld;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          // Strongest at the ribbon's two edges, as a wake's arms are, and broken up into foam.
          float side = abs(vFade.y);
          float arms = smoothstep(0.35, 0.9, side) * smoothstep(1.0, 0.85, side) + 0.25 * smoothstep(0.6, 0.0, side);
          float foam = smoothstep(0.3, 0.7, noise(vWorld.xz * 6.0));
          gl_FragColor = vec4(vec3(0.94, 0.98, 1.0), arms * (0.45 + 0.55 * foam) * vFade.x * 0.85);
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
  }

  /** Move the wakes' clock on. Called once a frame, before the boats are put. */
  tick(dt: number): void {
    this.clock += dt;
  }

  /**
   * Boat `b`'s stern is at x, z with the boat heading `heading`. `level` is still water's height
   * and `height` the waves' over a point.
   */
  put(b: number, x: number, z: number, heading: number, level: number, height: ((x: number, z: number) => number) | null): void {
    const base = b * POINTS;
    const moved = Math.hypot(x - this.xs[base + 1], z - this.zs[base + 1]);
    // A boat put somewhere new starts a new wake rather than drawing one across the water.
    if (moved > 3) this.at.fill(-1e9, base + 1, base + POINTS);
    // The newest point follows the stern; once it is a step from the one before, it is left there.
    if (moved >= STEP || this.at[base + 1] < -1e8) {
      this.xs.copyWithin(base + 1, base, base + POINTS - 1);
      this.zs.copyWithin(base + 1, base, base + POINTS - 1);
      this.at.copyWithin(base + 1, base, base + POINTS - 1);
    }
    this.xs[base] = x;
    this.zs[base] = z;
    this.at[base] = this.clock;
    for (let k = 0; k < POINTS; k++) {
      const i = base + k;
      // Which way the trail runs here: along it, or the boat's heading at its stern.
      let dx = Math.sin(heading);
      let dz = Math.cos(heading);
      if (k > 0) {
        const ax = this.xs[i - 1] - this.xs[i];
        const az = this.zs[i - 1] - this.zs[i];
        const d = Math.hypot(ax, az);
        if (d > 1e-4) {
          dx = ax / d;
          dz = az / d;
        }
      }
      const age = Math.min(1, (this.clock - this.at[i]) / LIFE);
      const alive = this.at[i] > -1e8 && k < POINTS - 1 ? 1 : 0;
      const half = START + SPREAD * age;
      const strength = alive * (1 - age) ** 1.3;
      for (const [s, side] of [
        [0, -1],
        [1, 1],
      ] as const) {
        const px = this.xs[i] + dz * half * side;
        const pz = this.zs[i] - dx * half * side;
        const v = (i * 2 + s) * 3;
        this.positions[v] = px;
        this.positions[v + 1] = level + 0.02 + (height ? height(px, pz) : 0);
        this.positions[v + 2] = pz;
        const f = (i * 2 + s) * 2;
        this.fade[f] = strength;
        this.fade[f + 1] = side;
      }
    }
  }

  /** After every boat has been put. */
  done(): void {
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aFade.needsUpdate = true;
  }

  get boats(): number {
    return this.count;
  }
}

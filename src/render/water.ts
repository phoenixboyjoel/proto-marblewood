import * as THREE from 'three';
import type { WaterMesh } from '../core/water.ts';

/**
 * How water looks. None of it is simulated: the surface is a picture carried along by the
 * current the simulation already uses, and the spray is specks thrown up where the simulation
 * says a marble went in or is ploughing through. It is here to be read at a glance from a stream:
 * which way the water runs, how fast, and who has just hit it.
 */

/** One clock for every stretch of water on the track. */
const time = { value: 0 };

const surface = new THREE.ShaderMaterial({
  uniforms: { uTime: time },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec4 aWater; // along the course, across it, the current, the depth
    attribute float aHalf;
    varying vec4 vWater;
    varying float vHalf;
    void main() {
      vWater = aWater;
      vHalf = aHalf;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec4 vWater;
    varying float vHalf;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    // The picture of the water, carried shift units down the course. Stretched along it, so it reads as streaks.
    float ripples(float shift) {
      vec2 p = vec2(vWater.y * 2.2, (vWater.x - shift) * 0.7) + vec2(sin(uTime * 0.7), cos(uTime * 0.5)) * 0.12;
      return noise(p) * 0.6 + noise(p * 2.3 + 7.1) * 0.4;
    }
    void main() {
      // The current differs from place to place, so a picture simply slid along would shear
      // without end. Two copies each slide for a while and start again, and each is faded out
      // while it does: what is seen is always moving and never stretched far.
      const float period = 1.6;
      float a = fract(uTime / period);
      float b = fract(uTime / period + 0.5);
      float flow = vWater.z;
      float n = mix(ripples(flow * a * period), ripples(flow * b * period + 3.7), abs(1.0 - 2.0 * a));

      float fast = smoothstep(2.0, 7.0, abs(flow));
      float edge = vHalf - abs(vWater.y);
      // Written as light, not as paint: the line below turns it into what a screen shows.
      vec3 colour = mix(vec3(0.03, 0.30, 0.62), vec3(0.01, 0.13, 0.40), smoothstep(0.15, 0.7, vWater.w));
      colour += vec3(0.10, 0.16, 0.18) * smoothstep(0.5, 0.85, n) * (0.4 + 0.6 * fast);
      // Foam where it runs fast, and along the walls.
      float foam = smoothstep(0.78 - 0.12 * fast, 0.92, n + 0.3 * smoothstep(0.35, 0.0, edge)) * (0.25 + 0.6 * fast);
      colour = mix(colour, vec3(0.9, 0.97, 1.0), foam);
      gl_FragColor = vec4(colour, mix(0.72, 0.92, foam));
      #include <colorspace_fragment>
    }
  `,
});

/** A stretch of water to draw. */
export function waterSurface(mesh: WaterMesh): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions, 3));
  const corners = mesh.flow.length / 5;
  const water = new Float32Array(corners * 4);
  const half = new Float32Array(corners);
  for (let i = 0; i < corners; i++) {
    water.set(mesh.flow.slice(i * 5, i * 5 + 4), i * 4);
    half[i] = mesh.flow[i * 5 + 4];
  }
  geometry.setAttribute('aWater', new THREE.BufferAttribute(water, 4));
  geometry.setAttribute('aHalf', new THREE.BufferAttribute(half, 1));
  geometry.setIndex(mesh.indices);
  return new THREE.Mesh(geometry, surface);
}

/** Move the water on by `dt` seconds. */
export function waterTick(dt: number): void {
  time.value += dt;
}

const DROP = 0;
const FOAM = 1;

/**
 * Spray: drops thrown up by a splash, which fly and fall, and foam left on the surface behind a
 * marble, which spreads and fades. One set of points, used round and round: the oldest speck is
 * the next one given out.
 */
export class Spray {
  readonly points: THREE.Points;
  private readonly most: number;
  private readonly at: Float32Array;
  private readonly size: Float32Array;
  private readonly alpha: Float32Array;
  private readonly vel: Float32Array;
  private readonly left: Float32Array;
  private readonly span: Float32Array;
  private readonly born: Float32Array;
  private readonly kind: Uint8Array;
  private next = 0;
  private readonly scale = { value: 1 };

  constructor(most = 4000) {
    this.most = most;
    this.at = new Float32Array(most * 3);
    this.size = new Float32Array(most);
    this.alpha = new Float32Array(most);
    this.vel = new Float32Array(most * 3);
    this.left = new Float32Array(most);
    this.span = new Float32Array(most).fill(1);
    this.born = new Float32Array(most);
    this.kind = new Uint8Array(most);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.at, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this.points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: { uScale: this.scale },
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          uniform float uScale;
          attribute float aSize;
          attribute float aAlpha;
          varying float vAlpha;
          void main() {
            vAlpha = aAlpha;
            vec4 seen = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * uScale / max(0.1, -seen.z);
            gl_Position = projectionMatrix * seen;
          }
        `,
        fragmentShader: /* glsl */ `
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5 || vAlpha <= 0.0) discard;
            gl_FragColor = vec4(1.0, 1.0, 1.0, vAlpha * smoothstep(0.5, 0.25, d));
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.points.frustumCulled = false;
    // Over the water it lies on.
    this.points.renderOrder = 3;
  }

  /** A speck's size is in the world's units: this is how many pixels one unit is, a unit from the camera. */
  resize(height: number, fovDegrees: number): void {
    this.scale.value = height / (2 * Math.tan((fovDegrees * Math.PI) / 360));
  }

  private add(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number): void {
    const i = this.next;
    this.next = (i + 1) % this.most;
    this.at.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.left[i] = life;
    this.span[i] = life;
    this.born[i] = size;
    this.kind[i] = kind;
  }

  /** A marble has gone in at this speed, here, moving this way. */
  splash(x: number, y: number, z: number, vx: number, vz: number, speed: number): void {
    const drops = Math.max(3, Math.min(12, Math.round(2 + speed * 1.2)));
    for (let k = 0; k < drops; k++) {
      const turn = Math.random() * Math.PI * 2;
      const out = 0.5 + Math.random() * 0.9;
      this.add(DROP, x, y, z, vx * 0.35 + Math.cos(turn) * out, 1.4 + Math.random() * (1.4 + 0.25 * speed), vz * 0.35 + Math.sin(turn) * out, 0.45 + Math.random() * 0.35, 0.06 + Math.random() * 0.05);
    }
    for (let k = 0; k < 3; k++) {
      const turn = Math.random() * Math.PI * 2;
      this.add(FOAM, x + Math.cos(turn) * 0.12, y + 0.01, z + Math.sin(turn) * 0.12, vx * 0.3 + Math.cos(turn) * 0.5, 0, vz * 0.3 + Math.sin(turn) * 0.5, 0.6, 0.22);
    }
  }

  /** A marble is ploughing through the surface here: a patch of foam is left behind it. */
  wake(x: number, y: number, z: number, vx: number, vz: number, speed: number): void {
    this.add(FOAM, x, y + 0.01, z, vx * 0.45, 0, vz * 0.45, 0.5, Math.min(0.3, 0.15 + 0.02 * speed));
  }

  update(dt: number): void {
    for (let i = 0; i < this.most; i++) {
      if (this.left[i] <= 0) continue;
      this.left[i] -= dt;
      const p = i * 3;
      if (this.left[i] <= 0) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      const age = 1 - this.left[i] / this.span[i];
      if (this.kind[i] === DROP) this.vel[p + 1] -= 9 * dt;
      this.at[p] += this.vel[p] * dt;
      this.at[p + 1] += this.vel[p + 1] * dt;
      this.at[p + 2] += this.vel[p + 2] * dt;
      // A drop holds its size and goes at the end; foam spreads and thins from the start.
      this.size[i] = this.kind[i] === DROP ? this.born[i] : this.born[i] * (1 + age * 0.9);
      this.alpha[i] = this.kind[i] === DROP ? Math.min(1, (1 - age) * 3) * 0.9 : (1 - age) * 0.55;
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  }
}

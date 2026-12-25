import * as THREE from 'three';
import type { SeaCourseData } from '../core/sea.ts';
import { TUNING } from '../core/tuning.ts';

/**
 * The geysers of a sea course, drawn from their state in the tick (`Regatta.ventStates`): a rocky
 * vent on the water with a faint ring round what it reaches; foam and bubbles while it warns; a
 * column of water and its spray when it erupts. Water is flat paint (rule 27): unlit, no shadow.
 * The rock round the vent is solid-looking and lit. It simulates nothing.
 */
const DROPS = 70;

interface Vent {
  x: number;
  /** The water's height there. */
  y: number;
  z: number;
  radius: number;
  /** How tall its column stands at the most, and how many times the usual width it is. */
  height: number;
  width: number;
  rim: THREE.Mesh;
  reach: THREE.Mesh;
  foam: THREE.Mesh;
  column: THREE.Mesh;
  drops: THREE.InstancedMesh;
  /** For each drop: the way out it flies, how fast, how far up, and a little of when. */
  seeds: Float32Array;
}

/**
 * The column's water: churned, not glass. Its surface is pushed in and out by lumps that rush up
 * it, white where they stand out and at its top, the blue of water between, and ragged at its
 * edges. Drawn as one smooth, pale tube it read as glass, and nobody could see it was water.
 */
function churn(clock: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: clock, uShown: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vLump;
      varying float vUp;
      varying vec3 vNormal;
      varying vec3 vView;
      float lumps(vec3 p) {
        float a = atan(p.z, p.x);
        return sin(a * 5.0 + p.y * 3.1 - uTime * 9.0) * 0.5 + sin(a * 9.0 - p.y * 5.3 - uTime * 13.0) * 0.3 + sin(a * 3.0 + p.y * 8.7 - uTime * 17.0) * 0.2;
      }
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float l = lumps(vec3(position.x, w.y, position.z));
        vLump = l;
        vUp = uv.y;
        // Pushed out more towards the top, where it breaks up.
        vec3 p = position + normal * l * (0.12 + 0.35 * uv.y);
        vec4 at = modelViewMatrix * vec4(p, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-at.xyz);
        gl_Position = projectionMatrix * at;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uShown;
      varying float vLump;
      varying float vUp;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float face = abs(dot(normalize(vNormal), normalize(vView)));
        float foam = smoothstep(0.05, 0.55, vLump) + smoothstep(0.55, 0.95, vUp) + smoothstep(0.5, 0.15, face) * 0.6;
        vec3 colour = mix(vec3(0.38, 0.72, 0.9), vec3(0.97, 0.99, 1.0), clamp(foam, 0.0, 1.0));
        // Ragged at its sides and its top: lumps that do not stand out there are left out.
        float edge = smoothstep(0.05, 0.3, face + vLump * 0.25) * smoothstep(1.0, 0.8, vUp + max(0.0, -vLump) * 0.2);
        gl_FragColor = vec4(colour, (0.55 + 0.4 * clamp(foam, 0.0, 1.0)) * edge * uShown);
        #include <colorspace_fragment>
      }
    `,
  });
}

export class SeaGeysers {
  private readonly vents: Vent[] = [];
  private state: number[] = [];
  private time = 0;
  private readonly clock = { value: 0 };
  private readonly dummy = new THREE.Object3D();
  private readonly level: number;
  /** On the river, where the ring round its reach pulses gently: at the sea's pulse it flashed white at the foot of the race camera. */
  private readonly river: boolean;

  /**
   * A sea course's geysers, on the lake's level; or, given `places`, geysers where those say,
   * each on the water at its own height (the river's, which runs downhill).
   */
  constructor(scene: THREE.Scene, data: SeaCourseData | null, origin: readonly number[], level: number, places: { x: number; y: number; z: number; radius: number; height?: number; width?: number }[] = []) {
    this.level = level;
    this.river = data === null;
    const [ox, , oz] = origin;
    const L = TUNING.geyserLook;
    let n = 0;
    const pieces = data ? data.pieces.flatMap((p) => (p.kind === 'geyser' ? [{ x: ox + p.at[0], y: level, z: oz + p.at[1], radius: p.radius, height: L.height as number, width: 1 }] : [])) : places;
    for (const piece of pieces) {
      const { x, z } = piece;
      level = piece.y;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(L.vent, L.vent * 0.35, 6, 14), new THREE.MeshStandardMaterial({ color: 0x6d6258, roughness: 0.9, flatShading: true }));
      rim.rotation.x = -Math.PI / 2;
      rim.castShadow = true;
      rim.receiveShadow = true;
      const reach = new THREE.Mesh(new THREE.RingGeometry(piece.radius - 0.12, piece.radius, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false }));
      reach.rotation.x = -Math.PI / 2;
      const foam = new THREE.Mesh(new THREE.CircleGeometry(piece.radius, 40), new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0, depthWrite: false }));
      foam.rotation.x = -Math.PI / 2;
      // A column wider at its foot, open at both ends; its height is its scale.
      const shape = new THREE.CylinderGeometry(L.top, L.foot, 1, 32, 24, true);
      shape.translate(0, 0.5, 0);
      const column = new THREE.Mesh(shape, churn(this.clock));
      const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }), DROPS);
      drops.frustumCulled = false;
      drops.count = 0;
      const seeds = new Float32Array(DROPS * 4);
      for (let k = 0; k < DROPS; k++) {
        const h = Math.sin((k + 1) * 12.9898 + n * 78.233) * 43758.5453;
        const r = h - Math.floor(h);
        const h2 = Math.sin((k + 1) * 39.346 + n * 11.135) * 24634.6345;
        const r2 = h2 - Math.floor(h2);
        seeds[k * 4] = (k / DROPS) * Math.PI * 2 + r;
        seeds[k * 4 + 1] = 0.4 + r2 * 0.8;
        seeds[k * 4 + 2] = 0.5 + r * 0.6;
        seeds[k * 4 + 3] = r2 * 0.25;
      }
      for (const thing of [rim, reach, foam, column, drops]) {
        thing.position.set(x, level, z);
        scene.add(thing);
      }
      column.visible = false;
      this.vents.push({ x, y: level, z, radius: piece.radius, height: piece.height ?? L.height, width: piece.width ?? 1, rim, reach, foam, column, drops, seeds });
      n++;
    }
  }

  /** The first geyser warning or erupting, for its shot: which, where, and its state (1 bubbling, 2 erupting). */
  focus(): { k: number; at: THREE.Vector3; radius: number; phase: number } | null {
    for (const [k, v] of this.vents.entries()) {
      const phase = this.state[k * 2] ?? 0;
      if (phase === 1 || phase === 2) return { k, at: new THREE.Vector3(v.x, v.y, v.z), radius: v.radius, phase };
    }
    return null;
  }

  /** Each geyser's state and how far through it, in pairs, from the tick. */
  setVents(state: number[]): void {
    this.state = state;
  }

  tick(dt: number, height: ((x: number, z: number) => number) | null): void {
    this.time += dt;
    this.clock.value = this.time;
    const L = TUNING.geyserLook;
    for (const [k, v] of this.vents.entries()) {
      const phase = this.state[k * 2] ?? 0;
      const p = this.state[k * 2 + 1] ?? 0;
      const y = v.y + (height ? height(v.x, v.z) : 0);
      v.rim.position.y = y + 0.05;
      v.reach.position.y = y + 0.06;
      v.foam.position.y = y + 0.04;
      v.column.position.y = y;
      v.drops.position.y = y;
      // The ring round its reach pulses while it warns, so a viewer sees whose boat is over it.
      const warn = phase === 1;
      const P = L.riverPulse;
      (v.reach.material as THREE.MeshBasicMaterial).opacity = warn ? (this.river ? P[0] + P[1] * Math.abs(Math.sin(this.time * P[2])) : 0.45 + 0.4 * Math.abs(Math.sin(this.time * (6 + 10 * p)))) : phase === 2 ? 0.2 : 0.22;
      const foam = warn ? 0.15 + 0.45 * p : phase === 2 ? 0.6 * (1 - p) : phase === 3 ? 0.3 * (1 - p) : 0;
      (v.foam.material as THREE.MeshBasicMaterial).opacity = foam;
      v.foam.scale.setScalar(warn ? 0.4 + 0.6 * p : 1);
      // The column shoots up, stands, and falls back.
      v.column.visible = phase === 2;
      let lit = 0;
      if (phase === 2) {
        const up = Math.min(1, p / 0.12);
        const down = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
        const tall = v.height * up * up * (3 - 2 * up) * Math.max(0, down);
        v.column.scale.set(v.width * (1 + 0.15 * Math.sin(this.time * 30)), Math.max(0.01, tall), v.width * (1 + 0.15 * Math.cos(this.time * 27)));
        (v.column.material as THREE.ShaderMaterial).uniforms.uShown.value = Math.min(1, down * 1.5);
      }
      if (phase === 1 || phase === 2) {
        for (let d = 0; d < DROPS; d++) {
          const a = v.seeds[d * 4];
          const out = v.seeds[d * 4 + 1];
          const lift = v.seeds[d * 4 + 2];
          const late = v.seeds[d * 4 + 3];
          if (phase === 1) {
            // Bubbles: rising a little and popping all over the foam, more as it nears.
            if (d / DROPS > p) continue;
            const t = (this.time * 1.7 + late * 4) % 1;
            const r = v.radius * 0.8 * out * 0.8;
            this.dummy.position.set(Math.cos(a) * r, t * 0.35, Math.sin(a) * r);
            this.dummy.scale.setScalar(L.bubble * (1 - t) * (0.6 + lift));
          } else {
            // Spray: thrown up and out in arcs, and falling back on the water round it.
            const t = Math.max(0, (p - late) / (1 - late));
            if (t <= 0 || t >= 1) continue;
            const r = v.radius * 1.1 * out * t;
            const h = v.height * lift * (4 * t * (1 - t));
            this.dummy.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
            this.dummy.scale.setScalar(L.drop * (1 - t * 0.5));
          }
          this.dummy.updateMatrix();
          v.drops.setMatrixAt(lit++, this.dummy.matrix);
        }
      }
      v.drops.count = lit;
      v.drops.instanceMatrix.needsUpdate = true;
    }
  }
}

import * as THREE from 'three';
import { seaWaves, waveHeight, type Wave } from '../core/waves.ts';
import { TUNING } from '../core/tuning.ts';

/**
 * A regatta's open water: a grid moved by the waves of `src/core/waves.ts`, coloured as water seen
 * from above in a bright room. The sky is reflected by how flat the camera looks across it
 * (fresnel), the sun glints, the crests whiten, and it is deeper in colour away from the walls.
 * Nothing is drawn twice: no reflection of the scene and no picture of the room (rule 18), so
 * it costs one grid and one pass. Like all water here it is not lit and takes no shadow (rule 27):
 * its light is worked out in the shader. The boats bob on the same waves (`height`).
 */

/** Grid points per unit: enough for the shortest wave in the list to have three or four across it. */
const PER_UNIT = 2;
/** The most gust patches drawn: `gustCount` in tuning.ts. */
const GUSTS = TUNING.gustCount;

export class SeaSurface {
  readonly mesh: THREE.Mesh;
  private readonly waves: Wave[];
  private readonly time = { value: 0 };

  constructor(minX: number, maxX: number, minZ: number, maxZ: number, level: number, sunFrom: THREE.Vector3, swell = 1) {
    this.waves = seaWaves(swell);
    const w = maxX - minX;
    const l = maxZ - minZ;
    const geometry = new THREE.PlaneGeometry(w, l, Math.ceil(w * PER_UNIT), Math.ceil(l * PER_UNIT));
    geometry.rotateX(-Math.PI / 2);
    geometry.translate((minX + maxX) / 2, level, (minZ + maxZ) / 2);
    const n = this.waves.length;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.time,
        uWave: { value: this.waves.map((v) => new THREE.Vector4(v.dx, v.dz, v.k, v.w)) },
        uShape: { value: this.waves.map((v) => new THREE.Vector2(v.a, v.q)) },
        uSun: { value: sunFrom.clone().normalize() },
        uBox: { value: new THREE.Vector4(minX, maxX, minZ, maxZ) },
        uWind: { value: new THREE.Vector2(0, 1) },
        uGusts: { value: Array.from({ length: GUSTS }, () => new THREE.Vector3()) },
        uGustRadius: { value: TUNING.gustRadius },
        uMark: { value: new THREE.Vector3(0, 0, 0) },
      },
      defines: { WAVES: n, GUSTS, LADDER: TUNING.seaLadder.toFixed(1) },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform vec4 uWave[WAVES];
        uniform vec2 uShape[WAVES];
        varying vec3 vWorld;
        varying vec3 vNormal;
        varying float vCrest;
        varying vec2 vStill;
        void main() {
          vec3 p = position;
          vec3 n = vec3(0.0, 1.0, 0.0);
          float crest = 0.0;
          for (int i = 0; i < WAVES; i++) {
            vec4 v = uWave[i];
            float a = uShape[i].x;
            float q = uShape[i].y;
            float th = v.z * dot(v.xy, position.xz) - v.w * uTime;
            float c = cos(th);
            float s = sin(th);
            p.x += q * a * v.x * c;
            p.z += q * a * v.y * c;
            p.y += a * s;
            n.x -= v.x * v.z * a * c;
            n.z -= v.y * v.z * a * c;
            n.y -= q * v.z * a * s;
            crest += q * v.z * a * s;
          }
          vStill = position.xz;
          vNormal = normalize(n);
          vCrest = crest;
          vec4 world = modelMatrix * vec4(p, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun;
        uniform vec4 uBox;
        uniform float uTime;
        uniform vec2 uWind;
        uniform vec3 uGusts[GUSTS];
        uniform float uGustRadius;
        uniform vec3 uMark; // x, z of the leader's next mark, and 1 while there is one
        varying vec3 vWorld;
        varying vec3 vNormal;
        varying float vCrest;
        varying vec2 vStill;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          // How hard the wind blows here: gusts and lulls drifting down the lake, as the race has them.
          float blow = 1.0;
          for (int i = 0; i < GUSTS; i++) {
            vec2 d = vWorld.xz - uGusts[i].xy;
            blow += uGusts[i].z * exp(-dot(d, d) / (uGustRadius * uGustRadius));
          }
          // The wind's own frame: along it and across it, so ripples and streaks run with it.
          vec2 across = vec2(uWind.y, -uWind.x);
          vec2 w = vec2(dot(vWorld.xz, across), dot(vWorld.xz, uWind) - uTime * 1.4);
          vec3 n = normalize(vNormal);
          // Fine ripples the grid is too coarse for, in the normal only: rougher in a gust, glassy in a lull.
          vec2 r = vec2(w.x * 3.0, w.y * 4.5);
          n = normalize(n + vec3(noise(r) - 0.5, 0.0, noise(r + 17.3) - 0.5) * 0.07 * clamp(blow, 0.2, 2.0) * clamp(blow, 0.2, 2.0));
          vec3 view = normalize(cameraPosition - vWorld);
          float facing = max(dot(n, view), 0.0);
          float fresnel = (0.02 + 0.98 * pow(1.0 - facing, 5.0)) * 0.8;
          // The room's sky: pale at the horizon, bluer overhead, as the light in tuning.ts has it.
          vec3 bounce = reflect(-view, n);
          vec3 sky = mix(vec3(0.66, 0.78, 0.88), vec3(0.45, 0.62, 0.85), clamp(bounce.y, 0.0, 1.0));
          // A pool's water: turquoise in the shallows by the walls, deeper blue in the middle.
          float edge = min(min(vWorld.x - uBox.x, uBox.y - vWorld.x), min(vWorld.z - uBox.z, uBox.w - vWorld.z));
          vec3 body = mix(vec3(0.10, 0.52, 0.62), vec3(0.04, 0.30, 0.52), smoothstep(0.5, 6.0, edge));
          // Light through the side of a crest, toward the sun.
          body += vec3(0.05, 0.16, 0.14) * clamp(vCrest * 6.0, 0.0, 1.0);
          // A gust darkens the water where it is (cat's paws); a lull is paler and smoother.
          body *= 1.0 - 0.3 * clamp(blow - 1.0, -0.6, 0.6);
          vec3 colour = mix(body, sky, fresnel);
          // Streaks along the wind: long thin lines, drifting downwind, plainer the harder it blows.
          float streak = smoothstep(0.88, 0.99, noise(vec2(w.x * 3.0, w.y * 0.25))) * smoothstep(0.75, 1.3, blow);
          colour = mix(colour, vec3(0.85, 0.93, 1.0), streak * 0.2);
          // Ladder lines: across the wind, every few units from the leader's next mark, as a race
          // on television draws them, so how far upwind or downwind of it each boat is can be read.
          float rung = dot(vWorld.xz - uMark.xy, uWind) / LADDER;
          float line = 1.0 - smoothstep(0.0, 0.035, abs(fract(rung + 0.5) - 0.5));
          colour = mix(colour, vec3(1.0, 0.98, 0.9), line * 0.16 * uMark.z * smoothstep(9.0, 3.0, abs(rung)));
          // The sun's glint.
          float glint = pow(max(dot(bounce, uSun), 0.0), 220.0);
          colour += vec3(1.0, 0.92, 0.80) * glint * 0.9;
          // White on the sharpest crests, broken up so it is not a band.
          float foam = smoothstep(0.32, 0.5, vCrest + (noise(vStill * 5.0 + uTime * 0.2) - 0.5) * 0.25);
          colour = mix(colour, vec3(0.93, 0.97, 1.0), foam * 0.75);
          // A rim of foam where the water meets the walls.
          colour = mix(colour, vec3(0.93, 0.97, 1.0), smoothstep(0.35, 0.0, edge) * (0.5 + 0.5 * noise(vStill * 4.0 + uTime)));
          gl_FragColor = vec4(colour, 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
  }

  /**
   * The wind going `wind` radians from +Z towards +X, and the gusts as the tick has them (x, z from
   * the lake's origin `ox`, `oz`, and strength, per patch).
   */
  setWind(wind: number, gusts: readonly number[], ox: number, oz: number): void {
    const u = (this.mesh.material as THREE.ShaderMaterial).uniforms;
    (u.uWind.value as THREE.Vector2).set(Math.sin(wind), Math.cos(wind));
    const patches = u.uGusts.value as THREE.Vector3[];
    for (let k = 0; k < GUSTS; k++) {
      if (k * 3 + 2 < gusts.length) patches[k].set(gusts[k * 3] + ox, gusts[k * 3 + 1] + oz, gusts[k * 3 + 2]);
      else patches[k].set(0, 0, 0);
    }
  }

  /** The leader's next mark, where the ladder lines are counted from, or null for none. */
  setMark(at: THREE.Vector3 | null): void {
    const u = (this.mesh.material as THREE.ShaderMaterial).uniforms;
    (u.uMark.value as THREE.Vector3).set(at?.x ?? 0, at?.z ?? 0, at ? 1 : 0);
  }

  /** Move the waves on by `dt` seconds. */
  tick(dt: number): void {
    this.time.value += dt;
  }

  /** Put the waves at `seconds` on their clock: afloat, the simulation's, so the boats ride what is drawn. */
  at(seconds: number): void {
    this.time.value = seconds;
  }

  /** How far the surface over x, z stands above or below still water now. */
  height(x: number, z: number): number {
    return waveHeight(this.waves, x, z, this.time.value);
  }
}

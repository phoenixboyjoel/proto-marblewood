import * as THREE from 'three';
import { seaWaves, waveHeight, type Wave } from '../core/waves.ts';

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

export class SeaSurface {
  readonly mesh: THREE.Mesh;
  private readonly waves: Wave[];
  private readonly time = { value: 0 };

  constructor(minX: number, maxX: number, minZ: number, maxZ: number, level: number, sunFrom: THREE.Vector3) {
    this.waves = seaWaves();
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
      },
      defines: { WAVES: n },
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
          vec3 n = normalize(vNormal);
          // Fine ripples the grid is too coarse for, in the normal only.
          vec2 r = vStill * 3.0 + vec2(uTime * 0.35, -uTime * 0.25);
          n = normalize(n + vec3(noise(r) - 0.5, 0.0, noise(r + 17.3) - 0.5) * 0.07);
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
          vec3 colour = mix(body, sky, fresnel);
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

  /** Move the waves on by `dt` seconds. */
  tick(dt: number): void {
    this.time.value += dt;
  }

  /** How far the surface over x, z stands above or below still water now. */
  height(x: number, z: number): number {
    return waveHeight(this.waves, x, z, this.time.value);
  }
}

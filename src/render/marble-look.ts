import * as THREE from 'three';
import { PATTERNS, type MarbleLook } from '../core/looks.ts';

/**
 * How marbles are drawn. Every marble in a field is one instance of one sphere, and its look
 * (src/core/looks.ts) is four numbers and three colours carried per instance, so three hundred
 * looks are still one draw. The pattern is worked out on the marble's own surface, before it is
 * turned and placed, so it rolls when the marble does.
 *
 * The room the glass reflects is a sketch drawn here: a pale ceiling, a warm floor, two windows.
 * A playroom of our own to reflect is TODO: generate.
 */

/** What the marbles reflect, as a picture wrapped right round them. */
function room(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext('2d')!;
  const wall = g.createLinearGradient(0, 0, 0, 128);
  wall.addColorStop(0, '#ffffff');
  wall.addColorStop(0.45, '#eadfca');
  wall.addColorStop(0.55, '#b99a6c');
  wall.addColorStop(1, '#6f5333');
  g.fillStyle = wall;
  g.fillRect(0, 0, 256, 128);
  // Two windows, which are what make glass look like glass.
  g.fillStyle = '#ffffff';
  g.fillRect(40, 22, 34, 30);
  g.fillRect(168, 18, 22, 34);
  g.fillStyle = '#4a3a26';
  g.fillRect(56, 22, 2, 30);
  g.fillRect(40, 36, 34, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const VERTEX_HEAD = /* glsl */ `
attribute vec3 aLookA;
attribute vec3 aLookB;
attribute vec3 aLookC;
attribute vec4 aLookP;
varying vec3 vLookA;
varying vec3 vLookB;
varying vec3 vLookC;
varying vec4 vLookP;
varying vec3 vLookAt;
`;

const VERTEX_BODY = /* glsl */ `
vLookAt = position;
vLookA = aLookA;
vLookB = aLookB;
vLookC = aLookC;
vLookP = aLookP;
`;

const FRAGMENT_HEAD = /* glsl */ `
varying vec3 vLookA;
varying vec3 vLookB;
varying vec3 vLookC;
varying vec4 vLookP;
varying vec3 vLookAt;
float lookHash(vec3 q) {
  return fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float lookNoise(vec3 q) {
  vec3 i = floor(q);
  vec3 f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(lookHash(i), lookHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(lookHash(i + vec3(0.0, 1.0, 0.0)), lookHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(lookHash(i + vec3(0.0, 0.0, 1.0)), lookHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(lookHash(i + vec3(0.0, 1.0, 1.0)), lookHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}
`;

// The order of the branches is the order of PATTERNS in looks.ts.
const FRAGMENT_BODY = /* glsl */ `
vec3 lookP = normalize(vLookAt);
float lookTwist = vLookP.y;
float lookScale = vLookP.z;
int lookKind = int(vLookP.x + 0.5);
float lookAng = atan(lookP.z, lookP.x);
vec3 lookCol = vLookA;
float lookRough = 0.14;
float lookMetal = 0.0;
if (lookKind == 0) {
  // Glass swirl: ribbons of two colours winding from pole to pole, a thread of the third between them.
  float lobes = floor(2.5 + lookScale * 4.0);
  float v = sin((lookAng + lookP.y * (0.6 + lookTwist * 4.0)) * lobes);
  lookCol = mix(vLookA, vLookB, smoothstep(-0.15, 0.15, v));
  lookCol = mix(lookCol, vLookC, 1.0 - smoothstep(0.0, 0.16, abs(v)));
  lookRough = 0.1;
} else if (lookKind == 1) {
  // Cat's-eye: clear glass with a few vanes of colour through the middle.
  float vanes = floor(3.5 + lookScale * 3.0);
  float v = abs(cos((lookAng + lookP.y * (0.4 + lookTwist * 3.0)) * vanes * 0.5)) * (0.45 + 0.55 * (1.0 - lookP.y * lookP.y));
  lookCol = mix(vLookA, vLookB, smoothstep(0.7, 0.86, v));
  lookCol = mix(lookCol, vLookC, smoothstep(0.93, 0.99, v));
  lookRough = 0.06;
} else if (lookKind == 2) {
  // Onionskin: many fine stripes, flecked with the third colour.
  float v = sin((lookAng + lookP.y * (0.5 + lookTwist * 3.0)) * floor(8.5 + lookScale * 12.0));
  lookCol = mix(vLookA, vLookB, smoothstep(-0.2, 0.2, v));
  lookCol = mix(lookCol, vLookC, step(0.8, lookNoise(lookP * 9.0)));
} else if (lookKind == 3) {
  // Banded: hoops of the three colours in turn.
  float v = (lookP.y + 0.18 * lookTwist * sin(lookAng * 2.0)) * (1.5 + lookScale * 4.0) + 50.0;
  float f = mod(floor(v), 3.0);
  lookCol = f < 0.5 ? vLookA : (f < 1.5 ? vLookB : vLookC);
  lookRough = 0.25;
} else if (lookKind == 4) {
  // Speckled: blots of the second colour and flecks of the third.
  float n = lookNoise(lookP * (4.0 + lookScale * 8.0));
  float n2 = lookNoise(lookP.zxy * (6.0 + lookScale * 10.0) + 11.0);
  lookCol = mix(vLookA, vLookB, smoothstep(0.58, 0.64, n));
  lookCol = mix(lookCol, vLookC, smoothstep(0.68, 0.72, n2));
  lookRough = 0.3;
} else if (lookKind == 5) {
  // Steelie: a ball bearing.
  lookMetal = 1.0;
  lookRough = 0.2;
} else if (lookKind == 6) {
  // Wooden bead: grain in rings, pulled about a little.
  float v = sin((lookP.y * 4.0 + lookNoise(lookP * 2.5) * (1.0 + lookTwist * 3.0)) * (4.0 + lookScale * 8.0));
  lookCol = mix(vLookA, vLookB, smoothstep(-0.4, 0.4, v));
  lookRough = 0.7;
} else {
  // Clay: one colour, mottled, with no shine.
  lookCol = vLookA * (0.88 + 0.24 * lookNoise(lookP * (3.0 + lookScale * 6.0)));
  lookRough = 0.9;
}
diffuseColor.rgb = lookCol;
`;

export class MarbleSkin {
  readonly geometry: THREE.SphereGeometry;
  readonly material: THREE.MeshStandardMaterial;
  private readonly a: THREE.InstancedBufferAttribute;
  private readonly b: THREE.InstancedBufferAttribute;
  private readonly c: THREE.InstancedBufferAttribute;
  private readonly p: THREE.InstancedBufferAttribute;
  private readonly looks: (MarbleLook | undefined)[];
  private readonly colour = new THREE.Color();

  /** `detail` is the sphere's segments round and down: a field's marbles are small, a marble shown on its own is not. */
  constructor(count: number, radius: number, detail: [number, number] = [20, 14]) {
    this.geometry = new THREE.SphereGeometry(radius, detail[0], detail[1]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.geometry.setAttribute('aLookA', this.a);
    this.geometry.setAttribute('aLookB', this.b);
    this.geometry.setAttribute('aLookC', this.c);
    this.geometry.setAttribute('aLookP', this.p);
    this.looks = new Array<MarbleLook | undefined>(count);

    this.material = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.05 });
    // Something for the glass and the steel to reflect. Only the marbles are lit by it.
    this.material.envMap = room();
    this.material.envMapIntensity = 0.6;
    this.material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_BODY}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = lookRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = lookMetal;');
    };
    this.material.customProgramCacheKey = () => 'marble-look';
  }

  /** Give one marble a look. */
  set(marble: number, look: MarbleLook): void {
    if (marble < 0 || marble >= this.looks.length) return;
    this.looks[marble] = look;
    [this.a, this.b, this.c].forEach((attribute, k) => {
      // A colour written as #rrggbb is in sRGB; the shader works in linear light, which is what Color holds.
      this.colour.set(look.colours[k]);
      attribute.setXYZ(marble, this.colour.r, this.colour.g, this.colour.b);
      attribute.needsUpdate = true;
    });
    this.p.setXYZW(marble, PATTERNS.indexOf(look.pattern), look.twist, look.scale, 0);
    this.p.needsUpdate = true;
  }

  /** The look a marble has on now, or null before it has been given one. */
  lookOf(marble: number): MarbleLook | null {
    return this.looks[marble] ?? null;
  }

  /** One colour to stand for a marble in a readout beside the race: its body's. */
  colourOf(marble: number): string {
    return this.looks[Math.min(this.looks.length - 1, Math.max(0, marble))]?.colours[0] ?? '#ffffff';
  }
}

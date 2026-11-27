import type * as THREE from 'three';
import { TUNING } from '../core/tuning.ts';

/**
 * Wood grain, drawn in the shader on what is already painted: long streaks along the wood, darker
 * and lighter by a few parts in a hundred. There is no picture of wood and nothing to load; the
 * grain is worked out from where a point of the surface is, so it needs no texture coordinates,
 * which the course's surface does not have.
 *
 * Two grains are laid over each other. A broad one, slow enough to be seen from across the room,
 * and a fine one that is only drawn where a streak is wider than a couple of the picture's dots:
 * finer than that it would not be seen as grain, only as the picture crawling.
 *
 * `boards` is the course: each face says which way its grain runs and which board it is of
 * (`aGrain` and `aPlank`, set in `paintedCourse`), so the grain runs along a board and does not
 * carry on into the next. `upright` is the kit's models that stand still: grain up and down,
 * placed by where the model stands, so two supports are not the same piece of wood. It is not
 * for anything that moves: the grain would stay where it was while the piece went through it.
 */
const G = TUNING.grain;
const n = (value: number): string => value.toFixed(4);

const NOISE = /* glsl */ `
varying vec3 vGrainAt;
varying vec3 vGrainDir;
varying float vGrainPlank;
float grainHash(vec3 q) {
  return fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float grainNoise(vec3 q) {
  vec3 i = floor(q);
  vec3 f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(grainHash(i), grainHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(grainHash(i + vec3(0.0, 1.0, 0.0)), grainHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(grainHash(i + vec3(0.0, 0.0, 1.0)), grainHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(grainHash(i + vec3(0.0, 1.0, 1.0)), grainHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}
`;

const PAINT = /* glsl */ `
vec3 grainQ = vGrainAt + vGrainPlank * vec3(7.3, 3.1, 5.7);
float grainAlong = dot(grainQ, vGrainDir);
vec3 grainAcross = grainQ - vGrainDir * grainAlong;
float grainBroad = grainNoise(grainAcross * ${n(G.fine * G.broadScale)} + vGrainDir * grainAlong * ${n(G.long * G.broadScale)} + 31.0);
vec3 grainP = grainAcross * ${n(G.fine)} + vGrainDir * grainAlong * ${n(G.long)};
float grainFine = grainNoise(grainP) * 0.65 + grainNoise(grainP * 2.9 + 11.0) * 0.35;
// How many of the fine grain's streaks one dot of the picture covers: past half of one, it is left out.
float grainSmall = length(fwidth(grainAcross)) * ${n(G.fine)};
float grainShown = 1.0 - smoothstep(0.25, 0.6, grainSmall);
diffuseColor.rgb *= 1.0 + (grainBroad - 0.5) * ${n(G.broad)} + (grainFine - 0.5) * ${n(G.depth)} * grainShown;
`;

const VERTEX = {
  boards: /* glsl */ `
vGrainAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
vGrainDir = aGrain;
vGrainPlank = aPlank;
`,
  upright: /* glsl */ `
vec4 grainWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
grainWorld = instanceMatrix * grainWorld;
#endif
vGrainAt = (modelMatrix * grainWorld).xyz;
vGrainDir = vec3(0.0, 1.0, 0.0);
vGrainPlank = 0.0;
`,
};

/** Have a material draw wood grain over its colour. */
export function grained(material: THREE.MeshStandardMaterial, how: 'boards' | 'upright'): void {
  material.onBeforeCompile = (shader) => {
    const attributes = how === 'boards' ? 'attribute vec3 aGrain;\nattribute float aPlank;\n' : '';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${attributes}varying vec3 vGrainAt;\nvarying vec3 vGrainDir;\nvarying float vGrainPlank;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX[how]}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`);
  };
  material.customProgramCacheKey = () => `grain-${how}`;
  material.needsUpdate = true;
}

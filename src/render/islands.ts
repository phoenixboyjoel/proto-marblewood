import * as THREE from 'three';
import { islandHalf, type Track } from '../core/track.ts';
import { TUNING } from '../core/tuning.ts';

/**
 * The islands in a course's floor (`island` in pieces.ts), drawn as islands: earth banks to the
 * shape of their collision, and a grassy top rounded a little over it. Lit, so each casts a
 * shadow and takes one (rule 27). Drawn as wood with the course, they read as boards.
 * Null where the course has none.
 */
export function islandMesh(track: Track): THREE.Mesh | null {
  if (track.islands.length === 0) return null;
  const I = TUNING.island;
  const L = TUNING.islandLook;
  const earth = new THREE.Color(L.earth);
  const grass = new THREE.Color(L.grass);
  const positions: number[] = [];
  const colours: number[] = [];
  const at = (d: number, across: number, up: number): THREE.Vector3 => {
    const k = Math.max(0, Math.min(track.samples.length - 1, Math.round(d / TUNING.sampleSpacing)));
    const s = track.samples[k];
    return new THREE.Vector3(s.pos[0] + s.side[0] * across + s.nrm[0] * up, s.pos[1] + s.side[1] * across + s.nrm[1] * up, s.pos[2] + s.side[2] * across + s.nrm[2] * up);
  };
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, colour: THREE.Color): void => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let n = 0; n < 3; n++) colours.push(colour.r, colour.g, colour.b);
  };
  for (const isle of track.islands) {
    // The same ring as its collision (pieces.ts), with the top raised to a low dome in the middle.
    const ring = (d: number): THREE.Vector3[] => {
      const w = islandHalf(isle, d);
      const h = I.height * Math.min(1, (w / isle.half) * I.rise);
      const top = h + L.dome * (w / isle.half);
      return [
        at(d, isle.across - w, -0.05),
        at(d, isle.across - w * I.shoulder, h),
        at(d, isle.across - w * L.crown, top),
        at(d, isle.across + w * L.crown, top),
        at(d, isle.across + w * I.shoulder, h),
        at(d, isle.across + w, -0.05),
      ];
    };
    const step = L.step;
    for (let d = isle.from; d < isle.to - 1e-6; d += step) {
      const a = ring(d);
      const b = ring(Math.min(isle.to, d + step));
      for (let j = 0; j < a.length - 1; j++) {
        // The banks are earth, the top grass.
        const colour = j === 0 || j === a.length - 2 ? earth : grass;
        tri(a[j], b[j], a[j + 1], colour);
        tri(a[j + 1], b[j], b[j + 1], colour);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, flatShading: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Where a tree stands on each island big enough for one, and how big: at its widest, `islandLook.tree` of its half-width. */
export function islandTrees(track: Track): { at: THREE.Vector3; size: number }[] {
  const L = TUNING.islandLook;
  return track.islands
    .filter((isle) => isle.half >= L.treeFrom)
    .map((isle) => {
      const d = (isle.from + isle.to) / 2;
      const k = Math.max(0, Math.min(track.samples.length - 1, Math.round(d / TUNING.sampleSpacing)));
      const s = track.samples[k];
      const up = TUNING.island.height + L.dome;
      return { at: new THREE.Vector3(s.pos[0] + s.side[0] * isle.across + s.nrm[0] * up, s.pos[1] + s.side[1] * isle.across + s.nrm[1] * up, s.pos[2] + s.side[2] * isle.across + s.nrm[2] * up), size: isle.half * L.tree };
    });
}

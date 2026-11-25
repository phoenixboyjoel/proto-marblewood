import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRNG } from '../core/rng.ts';
import type { Sample, Track } from '../core/track.ts';

/**
 * The look of the Kenney Marble Kit (public/kit, CC0), which is the look of the race for now. Its
 * own track pieces are one marble wide and a race floor is six or more, so the floor is ours,
 * painted in the kit's colours; what stands round it is the kit's own models: supports under the
 * track, banners over the start and the line, trees on the rug, bollards for pegs. They are the
 * kit's shapes at the kit's proportions, made larger by one number each so they fit a floor
 * this wide. None of it is collision: the simulation never sees it.
 */

/** Colours read off the kit's colormap, where its own models take them from. */
export const KIT = {
  /** The floor of a kit track piece. */
  floor: 0xffc044,
  /** Its walls and its outside. */
  wall: 0xa878e8,
  red: 0xcf534f,
  orange: 0xff7e44,
  green: 0x61cb8b,
  blue: 0x6794d9,
  violet: 0x6742bf,
  slate: 0x7f849b,
  white: 0xffffff,
} as const;

/**
 * The course's collision surface, painted as a kit track: yellow where it is floor, purple where
 * it is wall. A face is floor when it faces the way the track's own floor does there, so the
 * floor of a loop is floor all the way round.
 */
export function paintedCourse(track: Track): THREE.BufferGeometry {
  const { positions, indices } = track.collider;
  const floor = new THREE.Color(KIT.floor);
  const wall = new THREE.Color(KIT.wall);
  const at = new Float32Array(indices.length * 3);
  const colour = new Float32Array(indices.length * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const middle = new THREE.Vector3();
  for (let i = 0; i < indices.length; i += 3) {
    a.fromArray(positions, indices[i] * 3);
    b.fromArray(positions, indices[i + 1] * 3);
    c.fromArray(positions, indices[i + 2] * 3);
    normal.subVectors(b, a).cross(middle.subVectors(c, a)).normalize();
    middle.copy(a).add(b).add(c).divideScalar(3);
    // The track's own up at the nearest sample; plain up where no sample is near (the pad's back wall, the stands).
    let up: readonly number[] = [0, 1, 0];
    let best = Infinity;
    for (const k of track.near([middle.x, middle.y, middle.z])) {
      const s = track.samples[k];
      const d = (s.pos[0] - middle.x) ** 2 + (s.pos[1] - middle.y) ** 2 + (s.pos[2] - middle.z) ** 2;
      if (d < best) {
        best = d;
        up = s.nrm;
      }
    }
    const paint = Math.abs(normal.x * up[0] + normal.y * up[1] + normal.z * up[2]) > 0.7 ? floor : wall;
    [a, b, c].forEach((p, k) => {
      p.toArray(at, (i + k) * 3);
      paint.toArray(colour, (i + k) * 3);
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const loader = new GLTFLoader();
/** One model's mesh. Every kit model, and every model made to match, is a single mesh with the kit's one material. */
async function model(path: string): Promise<THREE.Mesh> {
  const gltf = await loader.loadAsync(path);
  let found: THREE.Mesh | null = null;
  gltf.scene.traverse((o) => {
    if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
  });
  if (!found) throw new Error(`The model ${path} has no mesh`);
  return found;
}
const kit = (name: string): Promise<THREE.Mesh> => model(`./kit/${name}.glb`);

/**
 * The pieces the kit does not have, made to match it (tools/make-models.py, public/models): the
 * gate and the four moving pieces. Each is the size of the collision shape it stands for, at the
 * tuning it was made at.
 */
export interface Made {
  gate: THREE.Mesh;
  spinner: THREE.Mesh;
  pendulum: THREE.Mesh;
  paddle: THREE.Mesh;
  bucket: THREE.Mesh;
}
export async function made(): Promise<Made> {
  const [gate, spinner, pendulum, paddle, bucket] = await Promise.all(['gate', 'spinner', 'pendulum', 'paddle', 'bucket'].map((name) => model(`./models/${name}.glb`)));
  return { gate, spinner, pendulum, paddle, bucket };
}

/**
 * A made model fitted to one moving piece, or null where it does not fit and the plain shapes
 * should stay. The ones that span the floor are one unit wide and are stretched to it; the
 * pendulum is not stretched, and is only used at the length it was made for.
 */
export function fitted(models: Made, mover: Track['movers'][number]): THREE.Mesh | null {
  const first = mover.parts[0];
  if (mover.kind === 'spinner') {
    const out = models.spinner.clone();
    out.scale.set(first.size[0] / 0.6, first.size[1] / 0.2, first.size[0] / 0.6);
    return out;
  }
  if (mover.kind === 'paddle') {
    const out = models.paddle.clone();
    out.scale.set(first.size[0] * 2, first.size[1] / 0.25, first.size[2] / 0.05);
    return out;
  }
  if (mover.kind === 'bucket') {
    const out = models.bucket.clone();
    out.scale.set(first.size[0] * 2, 1, (first.size[2] * 2) / 2.4);
    return out;
  }
  if (mover.kind === 'pendulum') {
    const bob = mover.parts.find((part) => part.shape === 'ball');
    if (!bob || Math.abs(bob.size[0] - 0.3) > 0.01 || Math.abs(bob.pos[1] + 2.86) > 0.02) return null;
    return models.pendulum.clone();
  }
  return null;
}

/** Many copies of one kit model, each placed by a matrix. */
function copies(model: THREE.Mesh, matrices: THREE.Matrix4[]): THREE.InstancedMesh {
  const out = new THREE.InstancedMesh(model.geometry, model.material, matrices.length);
  matrices.forEach((m, i) => out.setMatrixAt(i, m));
  out.frustumCulled = false;
  return out;
}

/** Whether any of the course lies under this point, between it and the rug: a column here would stand in the track. */
function overTrack(track: Track, x: number, top: number, z: number, reach: number, own: number): boolean {
  for (const s of track.samples) {
    if (Math.abs(s.remaining - own) < reach + 4 || s.pos[1] > top - 0.5) continue;
    if (Math.hypot(s.pos[0] - x, s.pos[2] - z) < s.half + reach) return true;
  }
  return false;
}

/**
 * Stand the kit round the course. Resolves once its models are loaded and placed; the race does
 * not wait for it, and a model that fails to load leaves the race as it was.
 */
export async function dress(scene: THREE.Scene, track: Track, seed: string): Promise<void> {
  const [top, middle, bottom, banner, tree, tallTree] = await Promise.all(['support-single-top', 'support-single-middle', 'support-single-bottom', 'banner-high', 'tree', 'tree-tall'].map(kit));
  const rug = track.killY;
  const up = new THREE.Vector3(0, 1, 0);
  const frame = (s: Sample): THREE.Quaternion => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...s.side), new THREE.Vector3(...s.nrm), new THREE.Vector3(...s.tan)));
  const yaw = (s: Sample): THREE.Quaternion => new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(s.tan[0], s.tan[2]));
  const place = (pos: THREE.Vector3, turn: THREE.Quaternion, x: number, y: number, z: number): THREE.Matrix4 => new THREE.Matrix4().compose(pos, turn, new THREE.Vector3(x, y, z));

  // Supports: the kit's one-post cradle under the floor, on a column of its middles and a foot on
  // the rug. A kit cradle takes a track one unit wide, so it is made as many times larger as the
  // floor is wide: the same support, for this floor. The four-post one was tried first and made
  // a forest of the course: sixty-odd columns behind every shot.
  const tops: THREE.Matrix4[] = [];
  const middles: THREE.Matrix4[] = [];
  const feet: THREE.Matrix4[] = [];
  const every = 11;
  let due = track.length - 6;
  for (const s of track.samples.slice().sort((p, q) => q.remaining - p.remaining)) {
    if (s.remaining > due) continue;
    const size = s.half * 2;
    // Not where the floor is far from level (a loop, a steep bank), not in a bowl, not where marbles are
    // carried along (a loop, or a jump, whose gap has no floor to hold up), and not over another stretch of track.
    const level = s.nrm[1] > 0.96;
    const roaming = track.free.some(([front, back]) => s.remaining >= front - 3 && s.remaining <= back + 3);
    if (!level || roaming || s.assist > 0 || overTrack(track, s.pos[0], s.pos[1], s.pos[2], size * 0.35, s.remaining)) {
      // Look a little further on for somewhere it can stand.
      due = s.remaining - 1;
      continue;
    }
    due = s.remaining - every;
    // The cradle's deck is half its own height up; it goes under the floor, turned and tilted with it.
    const turn = frame(s);
    const seat = new THREE.Vector3(...s.pos).addScaledVector(new THREE.Vector3(...s.nrm), -0.5 * size - 0.03);
    tops.push(place(seat, turn, size, size, size));
    // The column under it stands upright, from the rug to the cradle's feet.
    const foot = Math.min(0.5 * size, seat.y - rug);
    const tall = seat.y - rug - foot;
    const count = Math.max(0, Math.round(tall / (0.5 * size)));
    const upright = yaw(s);
    feet.push(place(new THREE.Vector3(seat.x, rug, seat.z), upright, size, foot / 0.5, size));
    for (let k = 0; k < count; k++) middles.push(place(new THREE.Vector3(seat.x, rug + foot + (tall / count) * k, seat.z), upright, size, tall / count / 0.5, size));
  }
  scene.add(copies(top, tops), copies(middle, middles), copies(bottom, feet));

  // Banners: the kit's banner over the front of the pad and over the line, wide enough to clear the walls.
  const banners: THREE.Matrix4[] = [];
  const over = (s: Sample): void => {
    // A kit banner's poles stand 0.78 apart.
    const size = (s.half * 2 + 0.8) / 0.78;
    banners.push(place(new THREE.Vector3(...s.pos), yaw(s), size, size * 0.7, size));
  };
  const nearest = (p: readonly number[]): Sample => track.samples.reduce((best, s) => (Math.hypot(s.pos[0] - p[0], s.pos[1] - p[1], s.pos[2] - p[2]) < Math.hypot(best.pos[0] - p[0], best.pos[1] - p[1], best.pos[2] - p[2]) ? s : best));
  over(nearest(track.spawn.origin));
  if (track.line) {
    // Eight units before the line, not over it: at the line it stood between the camera and the stands once the race was run.
    const line = nearest(track.line.pos);
    over(track.samples.reduce((best, s) => (Math.abs(s.remaining - line.remaining - 8) < Math.abs(best.remaining - line.remaining - 8) ? s : best)));
  }
  scene.add(copies(banner, banners));

  // Trees on the rug, clear of the course.
  const rng = new PRNG(`${seed}-trees`);
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const s of track.samples) {
    x0 = Math.min(x0, s.pos[0]);
    x1 = Math.max(x1, s.pos[0]);
    z0 = Math.min(z0, s.pos[2]);
    z1 = Math.max(z1, s.pos[2]);
  }
  const short: THREE.Matrix4[] = [];
  const long: THREE.Matrix4[] = [];
  for (let tries = 0; tries < 400 && short.length + long.length < 18; tries++) {
    const x = x0 - 14 + rng.next() * (x1 - x0 + 28);
    const z = z0 - 14 + rng.next() * (z1 - z0 + 28);
    // Well back from the floor: a tree beside the track stands between the camera and the race.
    if (track.samples.some((s) => Math.hypot(s.pos[0] - x, s.pos[2] - z) < s.half + 7)) continue;
    // Not round the stands either: that is where the camera ends up, looking at who is home.
    if (track.stand && Math.hypot(track.stand.origin[0] - x, track.stand.origin[2] - z) < 22) continue;
    const size = 2 + rng.next() * 1.5;
    (rng.next() < 0.5 ? short : long).push(place(new THREE.Vector3(x, rug, z), new THREE.Quaternion().setFromAxisAngle(up, rng.next() * Math.PI * 2), size, size, size));
  }
  scene.add(copies(tree, short), copies(tallTree, long));
}

/** The kit's bollard, which stands in for a peg: one for each, made to the peg's own size. */
export async function bollards(pegs: Track['pegs']): Promise<THREE.InstancedMesh> {
  const model = await kit('support-color-single-middle');
  // The kit's is 0.4 across and 0.5 tall, standing on its base.
  return copies(
    model,
    pegs.map((peg) => new THREE.Matrix4().compose(new THREE.Vector3(peg.pos[0], peg.pos[1] - peg.halfHeight, peg.pos[2]), new THREE.Quaternion(), new THREE.Vector3((peg.radius * 2) / 0.4, (peg.halfHeight * 2) / 0.5, (peg.radius * 2) / 0.4))),
  );
}

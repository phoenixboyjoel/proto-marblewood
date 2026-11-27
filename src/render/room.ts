import * as THREE from 'three';
import { PRNG } from '../core/rng.ts';
import type { Track } from '../core/track.ts';
import { TUNING } from '../core/tuning.ts';
import { KIT } from './dressing.ts';

/**
 * The room the playset stands in: floorboards, a rug under the course, four walls and a few toys
 * left out. All of it is made here, from numbers; the studio owns no playroom model it may put
 * on a website. Sizes are in `TUNING.room`, worked out from a marble: 0.4 across here and about
 * 16 mm in the hand, so a unit is about 4 cm.
 *
 * The room is as big as the course needs. A wall is drawn from inside only, so a camera that
 * stands back beyond one sees through it, into a room with a side cut away.
 */
const PAINT = {
  boards: '#8f6a4a',
  rug: 0x86aeb0,
  rugEdge: 0xf0e4cc,
  rugStripe: 0xd9785a,
  wall: 0xf4ecdc,
  wallLow: 0xb9d0c8,
  trim: 0xfbf7ee,
  blocks: [KIT.red, KIT.orange, KIT.green, KIT.blue, KIT.violet, 0xf2c94c],
} as const;

/** How bright each wall is beside the others, going round the room. */
const WALL_SHADE = [1, 0.93, 0.86, 0.93];

/** A rectangle with round corners, flat on the ground: the shape's y is the ground's z, the other way up. */
function rounded(x0: number, z0: number, x1: number, z1: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const [a, b] = [-z1, -z0];
  shape.moveTo(x0 + r, a);
  shape.lineTo(x1 - r, a);
  shape.absarc(x1 - r, a + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x1, b - r);
  shape.absarc(x1 - r, b - r, r, 0, Math.PI / 2, false);
  shape.lineTo(x0 + r, b);
  shape.absarc(x0 + r, b - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(x0, a + r);
  shape.absarc(x0 + r, a + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** Floorboards, as a picture that repeats: eight boards across, each cut at its own places, each a shade off the next. */
function boards(anisotropy: number): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const g = canvas.getContext('2d')!;
  const rng = new PRNG('floorboards');
  const base = new THREE.Color(PAINT.boards);
  const shade = new THREE.Color();
  const wide = canvas.width / 8;
  for (let board = 0; board < 8; board++) {
    // Two cuts along each board's run of the picture, so no two boards end side by side.
    const cuts = [rng.next() * 0.5, 0.5 + rng.next() * 0.5].map((at) => Math.floor(at * canvas.height));
    const ends = [cuts[0] - canvas.height, cuts[0], cuts[1], cuts[0] + canvas.height];
    for (let k = 0; k < 3; k++) {
      shade.copy(base).multiplyScalar(0.9 + rng.next() * 0.2);
      g.fillStyle = `#${shade.getHexString()}`;
      g.fillRect(board * wide, ends[k], wide, ends[k + 1] - ends[k]);
      // The cut itself.
      g.fillStyle = 'rgba(40, 24, 12, 0.35)';
      g.fillRect(board * wide, ends[k + 1] - 1, wide, 2);
    }
    // A little grain, along the board.
    for (let line = 0; line < 5; line++) {
      g.fillStyle = `rgba(40, 24, 12, ${0.04 + rng.next() * 0.05})`;
      g.fillRect(board * wide + 4 + rng.next() * (wide - 8), 0, 1 + rng.next() * 2, canvas.height);
    }
    // The gap between this board and the next.
    g.fillStyle = 'rgba(40, 24, 12, 0.4)';
    g.fillRect(board * wide, 0, 2, canvas.height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // Seen from low and far off, which is where a picture on a floor smears without this.
  texture.anisotropy = anisotropy;
  return texture;
}

/**
 * The room for this course. `anisotropy` is the most the card will do
 * (`renderer.capabilities.getMaxAnisotropy()`). Everything in it is also on layer 1, which the
 * photo of the finish sees.
 */
export function room(track: Track, seed: string, anisotropy: number): THREE.Group {
  const R = TUNING.room;
  const out = new THREE.Group();
  const top = track.killY;
  const floor = top - R.rugThick;

  // Where the course stands: its collision surface, and its path where it has no surface.
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  const reach = (x: number, z: number): void => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  };
  const p = track.collider.positions;
  for (let i = 0; i < p.length; i += 3) reach(p[i], p[i + 2]);
  for (const s of track.samples) reach(s.pos[0], s.pos[2]);
  if (!Number.isFinite(x0)) reach(0, 0);
  x0 -= R.rugMargin;
  x1 += R.rugMargin;
  z0 -= R.rugMargin;
  z1 += R.rugMargin;

  // The floor: boards, running the long way of the room, from wall to wall and no further. Boards
  // that went on beyond the walls showed over the top of the far ones from a high camera.
  const long = x1 - x0 > z1 - z0;
  const across = (long ? z1 - z0 : x1 - x0) + R.wallMargin * 2;
  const along = (long ? x1 - x0 : z1 - z0) + R.wallMargin * 2;
  const planks = boards(Math.min(anisotropy, R.anisotropy));
  planks.repeat.set(across / (R.board * 8), along / (R.board * 16));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(across, along), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.7 }));
  ground.rotation.x = -Math.PI / 2;
  ground.rotation.z = long ? Math.PI / 2 : 0;
  ground.position.set((x0 + x1) / 2, floor, (z0 + z1) / 2);
  out.add(ground);

  // The rug: an edge with some thickness, and inside it the field, a stripe and the field again,
  // all at one height and none over another, so nothing flickers where two meet.
  const corner = Math.min(R.rugCorner, (x1 - x0) / 4, (z1 - z0) / 4);
  const ring = (inset: number): THREE.Shape => rounded(x0 + inset, z0 + inset, x1 - inset, z1 - inset, Math.max(0.5, corner - inset));
  const band = (outer: number, inner: number | null): THREE.Shape => {
    const shape = ring(outer);
    if (inner !== null) shape.holes.push(ring(inner));
    return shape;
  };
  const flat = (shape: THREE.Shape, colour: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), new THREE.MeshStandardMaterial({ color: colour, roughness: 1 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = top;
    return mesh;
  };
  const stripeAt = R.rugBorder + R.rugStripeIn;
  const edge = new THREE.Mesh(new THREE.ExtrudeGeometry(band(0, R.rugBorder), { depth: R.rugThick, bevelEnabled: false, curveSegments: 8 }), new THREE.MeshStandardMaterial({ color: PAINT.rugEdge, roughness: 1 }));
  edge.rotation.x = -Math.PI / 2;
  edge.position.y = floor;
  out.add(edge, flat(band(R.rugBorder, stripeAt), PAINT.rug), flat(band(stripeAt, stripeAt + R.rugStripe), PAINT.rugStripe), flat(band(stripeAt + R.rugStripe, null), PAINT.rug));

  // The walls: a skirting board, paint to the rail, the rail, and paint above it. They are flat
  // paint, not lit: the sun is in the room with the course, so a lit wall would stand between
  // them and put half the floor in the dark, and one lit only by the sky came out grey. Each wall
  // is a shade off the next instead, which is what shows where two meet.
  const wx0 = x0 - R.wallMargin;
  const wx1 = x1 + R.wallMargin;
  const wz0 = z0 - R.wallMargin;
  const wz1 = z1 + R.wallMargin;
  const corners: [number, number][] = [
    [wx0, wz0],
    [wx1, wz0],
    [wx1, wz1],
    [wx0, wz1],
  ];
  const bands: [number, number, number][] = [
    [0, R.skirting, PAINT.trim],
    [R.skirting, R.rail, PAINT.wallLow],
    [R.rail, R.rail + R.railTall, PAINT.trim],
    [R.rail + R.railTall, R.wallTall, PAINT.wall],
  ];
  const at: number[] = [];
  const paint: number[] = [];
  const colour = new THREE.Color();
  corners.forEach(([ax, az], k) => {
    const [bx, bz] = corners[(k + 1) % 4];
    // Going round the room this way, each wall's front is the side the room is on.
    for (const [low, high, hex] of bands) {
      colour.set(hex).multiplyScalar(WALL_SHADE[k]);
      const quad = [
        [ax, low, az],
        [bx, low, bz],
        [bx, high, bz],
        [ax, low, az],
        [bx, high, bz],
        [ax, high, az],
      ];
      for (const corner of quad) {
        at.push(corner[0], floor + corner[1], corner[2]);
        paint.push(colour.r, colour.g, colour.b);
      }
    }
  });
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  walls.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3));
  out.add(new THREE.Mesh(walls, new THREE.MeshBasicMaterial({ vertexColors: true })));

  // Toys left out on the rug: building blocks in little heaps, clear of the course and of the
  // stands, where the camera ends up.
  const rng = new PRNG(`${seed}-blocks`);
  const placed: THREE.Matrix4[] = [];
  const tints: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const size = new THREE.Vector3(R.block, R.block, R.block);
  const put = (x: number, y: number, z: number): void => {
    placed.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, rng.next() * Math.PI), size));
    tints.push(PAINT.blocks[Math.floor(rng.next() * PAINT.blocks.length)]);
  };
  for (let tries = 0; tries < 300 && placed.length < R.blocks; tries++) {
    const inset = R.rugBorder + 3;
    const x = x0 + inset + rng.next() * (x1 - x0 - inset * 2);
    const z = z0 + inset + rng.next() * (z1 - z0 - inset * 2);
    if (track.samples.some((s) => Math.hypot(s.pos[0] - x, s.pos[2] - z) < s.half + 8)) continue;
    if (track.stand && Math.hypot(track.stand.origin[0] - x, track.stand.origin[2] - z) < 22) continue;
    // Two or three on the rug, close together, and sometimes one on top.
    const heap = 2 + Math.floor(rng.next() * 2);
    for (let k = 0; k < heap; k++) {
      const turn = rng.next() * Math.PI * 2;
      const off = k === 0 ? 0 : R.block * (1.1 + rng.next() * 0.5);
      put(x + Math.cos(turn) * off, top + R.block / 2, z + Math.sin(turn) * off);
    }
    if (rng.next() < 0.5) put(x, top + R.block * 1.5, z);
  }
  if (placed.length > 0) {
    const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), placed.length);
    placed.forEach((m, i) => {
      blocks.setMatrixAt(i, m);
      blocks.setColorAt(i, colour.set(tints[i]));
    });
    blocks.frustumCulled = false;
    out.add(blocks);
  }

  out.traverse((thing) => thing.layers.enable(1));
  return out;
}

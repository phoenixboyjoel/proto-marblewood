import * as THREE from 'three';

/**
 * What may stand between a camera and a marble: the course and the kit stood round it, kept so
 * that asking is cheap.
 *
 * The cameras ask "is anything on the line from here to that marble" several times a second, of
 * several marbles, from several places (`seen` and `shows` in stage.ts). Asked of the meshes
 * themselves, each line was tried against every triangle of the course and every copy of every
 * model: a quarter of a millisecond a line on the biggest course, and 14 to 20 ms when the race
 * camera tried all its places at once, which is a dropped frame. Nothing here moves, so its
 * triangles are put once into a grid of boxes, and a line is tried only against the triangles in
 * the boxes it passes through, stopping at the first it meets.
 *
 * Both faces of a triangle stop a line. The course is drawn from both sides; the kit's models are
 * closed, so a line from outside one meets a face that is drawn before any that is not.
 */
export class Solid {
  /** Every triangle, nine numbers each, where it stands in the room. */
  private corners: number[] = [];
  private grid: Grid | null = null;

  /** How many triangles there are: for the readout. */
  get triangles(): number {
    return this.corners.length / 9;
  }

  /** Take in a mesh, or the many copies of one, as it stands now. What is added later (the kit arrives when it has loaded) has the grid made again. */
  add(thing: THREE.Object3D): void {
    const mesh = thing as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.updateMatrixWorld();
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : position.count;
    const corner = new THREE.Vector3();
    const each = (matrix: THREE.Matrix4): void => {
      for (let k = 0; k + 2 < count; k += 3) {
        for (let c = 0; c < 3; c++) {
          corner.fromBufferAttribute(position, index ? index.getX(k + c) : k + c).applyMatrix4(matrix);
          this.corners.push(corner.x, corner.y, corner.z);
        }
      }
    };
    const many = thing as THREE.InstancedMesh;
    if (many.isInstancedMesh) {
      const m = new THREE.Matrix4();
      for (let i = 0; i < many.count; i++) {
        many.getMatrixAt(i, m);
        each(m.premultiply(mesh.matrixWorld));
      }
    } else each(mesh.matrixWorld);
    this.grid = null;
  }

  /** Whether anything stands on the straight line between two points. */
  between(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    if (this.corners.length === 0) return false;
    const g = (this.grid ??= build(this.corners));
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    // The part of the line inside the grid, as shares of the way along it.
    let t0 = 0;
    let t1 = 1;
    const a = [ax, ay, az];
    const d = [dx, dy, dz];
    for (let k = 0; k < 3; k++) {
      if (d[k] === 0) {
        if (a[k] < g.min[k] || a[k] > g.max[k]) return false;
        continue;
      }
      let near = (g.min[k] - a[k]) / d[k];
      let far = (g.max[k] - a[k]) / d[k];
      if (near > far) [near, far] = [far, near];
      if (near > t0) t0 = near;
      if (far < t1) t1 = far;
      if (t0 > t1) return false;
    }
    // Box by box along it (Amanatides and Woo): which box it starts in, and how far along the
    // line the next wall of boxes is each way.
    const at = [0, 0, 0];
    const step = [0, 0, 0];
    const next = [Infinity, Infinity, Infinity];
    const across = [Infinity, Infinity, Infinity];
    for (let k = 0; k < 3; k++) {
      const p = a[k] + d[k] * t0;
      at[k] = Math.max(0, Math.min(g.n[k] - 1, Math.floor((p - g.min[k]) / g.cell)));
      if (d[k] === 0) continue;
      step[k] = d[k] > 0 ? 1 : -1;
      const wall = g.min[k] + (at[k] + (d[k] > 0 ? 1 : 0)) * g.cell;
      next[k] = (wall - a[k]) / d[k];
      across[k] = g.cell / Math.abs(d[k]);
    }
    const c = g.corners;
    for (;;) {
      const box = at[0] + g.n[0] * (at[1] + g.n[1] * at[2]);
      for (let k = g.from[box]; k < g.from[box + 1]; k++) {
        // Möller and Trumbore, either face, anywhere along the line.
        const i = g.which[k] * 9;
        const e1x = c[i + 3] - c[i];
        const e1y = c[i + 4] - c[i + 1];
        const e1z = c[i + 5] - c[i + 2];
        const e2x = c[i + 6] - c[i];
        const e2y = c[i + 7] - c[i + 1];
        const e2z = c[i + 8] - c[i + 2];
        const px = dy * e2z - dz * e2y;
        const py = dz * e2x - dx * e2z;
        const pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const inv = 1 / det;
        const sx = ax - c[i];
        const sy = ay - c[i + 1];
        const sz = az - c[i + 2];
        const u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y;
        const qy = sz * e1x - sx * e1z;
        const qz = sx * e1y - sy * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (t >= 0 && t <= 1) return true;
      }
      const k = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
      if (next[k] > t1) return false;
      at[k] += step[k];
      if (at[k] < 0 || at[k] >= g.n[k]) return false;
      next[k] += across[k];
    }
  }
}

interface Grid {
  corners: Float32Array;
  min: number[];
  max: number[];
  cell: number;
  /** How many boxes each way. */
  n: number[];
  /** Box b holds the triangles `which[from[b]]` to `which[from[b + 1] - 1]`. */
  from: Uint32Array;
  which: Uint32Array;
}

/** Boxes no smaller than this, and no more of them than that: a course is a thin thing in a big room. */
const CELL = 2;
const MOST = 262144;

function build(list: number[]): Grid {
  const corners = new Float32Array(list);
  const count = corners.length / 9;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < corners.length; i++) {
    const k = i % 3;
    if (corners[i] < min[k]) min[k] = corners[i];
    if (corners[i] > max[k]) max[k] = corners[i];
  }
  // A little room all round, so that nothing lies in the grid's own wall.
  for (let k = 0; k < 3; k++) {
    min[k] -= 0.01;
    max[k] += 0.01;
  }
  const cell = Math.max(CELL, Math.cbrt(((max[0] - min[0]) * (max[1] - min[1]) * (max[2] - min[2])) / MOST));
  const n = [0, 1, 2].map((k) => Math.max(1, Math.ceil((max[k] - min[k]) / cell)));
  /** The boxes a triangle's own box touches, as lo and hi each way. */
  const span = (i: number, out: number[]): void => {
    for (let k = 0; k < 3; k++) {
      const lo = Math.min(corners[i + k], corners[i + 3 + k], corners[i + 6 + k]);
      const hi = Math.max(corners[i + k], corners[i + 3 + k], corners[i + 6 + k]);
      out[k] = Math.max(0, Math.min(n[k] - 1, Math.floor((lo - min[k]) / cell)));
      out[k + 3] = Math.max(0, Math.min(n[k] - 1, Math.floor((hi - min[k]) / cell)));
    }
  };
  const s = [0, 0, 0, 0, 0, 0];
  const from = new Uint32Array(n[0] * n[1] * n[2] + 1);
  const every = (visit: (box: number, triangle: number) => void): void => {
    for (let t = 0; t < count; t++) {
      span(t * 9, s);
      for (let z = s[2]; z <= s[5]; z++) for (let y = s[1]; y <= s[4]; y++) for (let x = s[0]; x <= s[3]; x++) visit(x + n[0] * (y + n[1] * z), t);
    }
  };
  // Counted, then placed: one list of triangles, and where each box's part of it begins.
  every((box) => from[box + 1]++);
  for (let b = 0; b < from.length - 1; b++) from[b + 1] += from[b];
  const which = new Uint32Array(from[from.length - 1]);
  const filled = new Uint32Array(from.length - 1);
  every((box, triangle) => {
    which[from[box] + filled[box]++] = triangle;
  });
  return { corners, min, max, cell, n, from, which };
}

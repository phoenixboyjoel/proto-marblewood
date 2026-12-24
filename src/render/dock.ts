import * as THREE from 'three';
import type { MarbleLook } from '../core/looks.ts';
import type { SeaCourseData } from '../core/sea.ts';
import { TUNING } from '../core/tuning.ts';
import { Fleet } from './boats.ts';

const D = TUNING.dock;
/** Where the marble's middle sits over the boat's, as on a racing boat. */
const SEAT_Y = TUNING.boatHalf[1] + TUNING.marbleRadius;

/** One viewer in the lobby at the dock: which berth, and when the boat set off for it. */
interface Berth {
  key: string;
  look: MarbleLook;
  since: number;
}

/**
 * The lobby at sea: a wooden pier across the foot of the lake, and a boat for each viewer in the
 * lobby, sailing in to a berth along it as they join and lying there head to wind, their marble
 * aboard. Drawn only, and only while a lobby is open: the race starts from its own grid, as it
 * always has. A berth is kept by viewer, so one leaving leaves a gap and nobody shuffles along.
 * The riders are painted in the look's three colours, as its swatch is; the race's marbles have
 * their pattern in the marble shader, which this does not use.
 */
export class Dock {
  private readonly fleet: Fleet;
  private readonly riders: THREE.InstancedMesh;
  private readonly paints: THREE.InstancedBufferAttribute[];
  private readonly pier = new THREE.Group();
  private readonly berths: (Berth | null)[];
  private readonly x0: number;
  private readonly oz: number;
  private readonly level: number;
  private readonly dummy = new THREE.Object3D();
  private readonly none = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly colour = new THREE.Color();
  private clock = 0;
  /** The berth that was filled last, for the lobby's camera to look at. */
  newest = -1;
  shown = false;

  constructor(scene: THREE.Scene, data: SeaCourseData, origin: readonly number[], level: number, ready: () => void) {
    this.level = level;
    this.oz = origin[2];
    const count = Math.max(1, Math.floor((2 * data.half - 2 * D.edge) / D.spacing));
    this.x0 = origin[0] - ((count - 1) * D.spacing) / 2;
    this.berths = new Array<Berth | null>(count).fill(null);
    this.fleet = new Fleet(scene, count, ready);

    // The pier: planks across it on two rails, on posts, a little longer than the row of berths.
    const wood = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true });
    const length = (count - 1) * D.spacing + 2 * D.edge;
    const planks = Math.ceil(length / D.plank);
    const deck = new THREE.InstancedMesh(new THREE.BoxGeometry(D.plank * 0.9, 0.12, D.depth), wood(0xd9b07a), planks);
    for (let k = 0; k < planks; k++) {
      // Each plank a shade apart from the next, as boards are.
      this.dummy.position.set(origin[0] - length / 2 + (k + 0.5) * D.plank, level + D.height, this.oz + D.z);
      this.dummy.updateMatrix();
      deck.setMatrixAt(k, this.dummy.matrix);
      deck.setColorAt(k, this.colour.set(0xd9b07a).offsetHSL(0, 0, ((k * 37) % 7) / 100 - 0.03));
    }
    this.pier.add(deck);
    const posts = Math.ceil(length / D.postEvery) + 1;
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.13, D.height + 0.9, 8), wood(0x9a6b3f), posts * 2);
    for (let k = 0; k < posts; k++) {
      for (const side of [-1, 1]) {
        this.dummy.position.set(origin[0] - length / 2 + Math.min(length, k * D.postEvery), level + D.height / 2 - 0.35, this.oz + D.z + (side * D.depth) / 2);
        this.dummy.updateMatrix();
        post.setMatrixAt(k * 2 + (side + 1) / 2, this.dummy.matrix);
      }
    }
    this.pier.add(post);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.14), wood(0x9a6b3f));
    rail.position.set(origin[0], level + D.height - 0.1, this.oz + D.z + D.depth / 2 - 0.07);
    this.pier.add(rail);
    this.pier.visible = false;
    scene.add(this.pier);

    // The riders: a ball in three colours by longitude, as the swatch's conic gradient has them.
    const ball = new THREE.SphereGeometry(TUNING.marbleRadius, 18, 12);
    const at = ball.attributes.position;
    const sector = new Float32Array(at.count);
    for (let k = 0; k < at.count; k++) {
      const turn = (Math.atan2(at.getX(k), at.getZ(k)) / (Math.PI * 2) + 1) % 1;
      sector[k] = turn < 0.4 ? 0 : turn < 0.78 ? 1 : 2;
    }
    ball.setAttribute('aSector', new THREE.BufferAttribute(sector, 1));
    this.paints = [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
    this.paints.forEach((paint, k) => ball.setAttribute(`aPaint${k}`, paint));
    const enamel = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0 });
    enamel.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', 'attribute float aSector;\nattribute vec3 aPaint0;\nattribute vec3 aPaint1;\nattribute vec3 aPaint2;\nvarying vec3 vPaint;\n#include <common>')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = aSector < 0.5 ? aPaint0 : aSector < 1.5 ? aPaint1 : aPaint2;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', 'varying vec3 vPaint;\n#include <common>')
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vPaint, opacity );');
    };
    this.riders = new THREE.InstancedMesh(ball, enamel, count);
    this.riders.frustumCulled = false;
    this.riders.visible = false;
    scene.add(this.riders);
  }

  /** How many boats the pier has room for. */
  get room(): number {
    return this.berths.length;
  }

  /** The first and last berths with a boat at them, or null when none has. */
  filled(): [number, number] | null {
    let first = -1;
    let last = -1;
    this.berths.forEach((b, k) => {
      if (!b) return;
      if (first < 0) first = k;
      last = k;
    });
    return first < 0 ? null : [first, last];
  }

  /** Where berth `k` is, in the world: its middle, at the water. */
  berthAt(k: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.x0 + k * D.spacing, this.level, this.oz + D.z + D.depth / 2 + TUNING.boatHalf[2] + D.gap);
  }

  /**
   * Who is in the lobby, oldest first: each keeps the berth it has, a newcomer takes the first
   * free one and sails in, and one no longer there leaves. Past the pier's room, the rest are in
   * the lobby's list and not at the dock.
   */
  set(entrants: { key: string; look: MarbleLook }[]): void {
    const wanted = new Map(entrants.map((e) => [e.key, e.look] as const));
    this.berths.forEach((berth, k) => {
      if (berth && !wanted.has(berth.key)) this.berths[k] = null;
    });
    const docked = new Set(this.berths.filter((b): b is Berth => b !== null).map((b) => b.key));
    for (const [key, look] of wanted) {
      if (docked.has(key)) continue;
      const free = this.berths.indexOf(null);
      if (free < 0) break;
      this.berths[free] = { key, look, since: this.clock };
      this.newest = free;
      for (let c = 0; c < 3; c++) {
        this.colour.set(look.colours[c] ?? look.colours[0]);
        this.paints[c].setXYZ(free, this.colour.r, this.colour.g, this.colour.b);
      }
    }
    for (const paint of this.paints) paint.needsUpdate = true;
  }

  /** Shown while a lobby is open at sea, and not otherwise. */
  show(on: boolean): void {
    this.shown = on;
    this.pier.visible = on;
    this.riders.visible = on;
    if (!on) {
      for (let k = 0; k < this.berths.length; k++) {
        this.fleet.set(k, this.none, 0, 0, 0, null);
        this.riders.setMatrixAt(k, this.none);
      }
      this.fleet.done();
      this.riders.instanceMatrix.needsUpdate = true;
    }
  }

  /** Once a frame while shown: each boat on its way in, or lying at its berth on the waves. */
  frame(dt: number, sea: ((x: number, z: number) => number) | null): void {
    if (!this.shown) return;
    this.clock += dt;
    this.fleet.tick(dt);
    const d = this.dummy;
    const berth = new THREE.Vector3();
    for (let k = 0; k < this.berths.length; k++) {
      const b = this.berths[k];
      if (!b) {
        this.fleet.set(k, this.none, 0, 0, 0, null);
        this.riders.setMatrixAt(k, this.none);
        continue;
      }
      // In from up the lake and a little to one side, bow first, slowing to a stop at the pier.
      const t = Math.min(1, (this.clock - b.since) / D.arriveSeconds);
      const left = 1 - (1 - (1 - t) ** 3);
      this.berthAt(k, berth);
      const side = k % 2 === 0 ? 1 : -1;
      d.position.set(berth.x + side * D.arriveFrom[0] * left, this.level, berth.z + D.arriveFrom[1] * left);
      // Head to wind at the berth, so the sail lies slack; running in before it, full.
      const heading = Math.PI + side * 0.25 * left;
      d.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, heading);
      d.scale.setScalar(1);
      d.updateMatrix();
      const wind = t < 1 ? heading : heading + Math.PI;
      this.fleet.set(k, d.matrix, heading, wind, dt, sea);
      d.position.set(d.position.x + this.fleet.lift[k * 3], d.position.y + SEAT_Y + this.fleet.lift[k * 3 + 1], d.position.z + this.fleet.lift[k * 3 + 2]);
      d.quaternion.identity();
      d.updateMatrix();
      this.riders.setMatrixAt(k, d.matrix);
    }
    this.fleet.done();
    this.riders.instanceMatrix.needsUpdate = true;
  }
}

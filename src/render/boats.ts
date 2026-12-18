import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TUNING } from '../core/tuning.ts';

/**
 * A regatta's fleet, drawn as the toy sailboat `public/models/boat.glb` (made by
 * `tools/make-boats.py`): its hull, its trim and its sail each one instanced draw for the whole
 * fleet. The hull is painted per boat; the trim is as the model has it; the sail is turned about
 * the mast to the side away from the wind, let out by how far aft the wind comes, and bellied by
 * the model's one shape key. All of it is for the eye: the wind acts on the boat in the
 * simulation (`src/core/regatta.ts`), and nothing here is read back.
 */

/** Hull paints, bright toy enamels, handed out by boat number. Never told apart by colour alone: the marble riding is the boat's name. */
const PAINT = [0xd8432f, 0x2f6fd8, 0xf2b630, 0x2f9e5a, 0xef7d2a, 0x8a4fc2, 0x1ea3a3, 0xe0597f, 0x5a6b7a, 0xf4ede0];

/** How far forward of the boat's middle its mast stands: `MAST_Z` in the script. */
const MAST_Z = 0.27;
/** Where the marble's middle sits over the boat's, as the worker puts it (`boatHalf[1] + marbleRadius`). */
const SEAT_Y = TUNING.boatHalf[1] + TUNING.marbleRadius;
/** How far over a boat is when the tick says it is all the way over (255): as far as a capsize goes, in radians. */
const KNOCK_ROLL = (Math.max(TUNING.weather.knockRoll, TUNING.weather.capsizeRoll) * Math.PI) / 180;
/** The most a boom is let out, and how close to the wind a sail fills. */
const BOOM_MOST = (85 * Math.PI) / 180;
const LUFF = (40 * Math.PI) / 180;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Fleet {
  /** Null until the model has arrived. */
  private hull: THREE.InstancedMesh | null = null;
  private trim: THREE.InstancedMesh | null = null;
  private sail: THREE.InstancedMesh | null = null;
  private readonly boom: number[] = [];
  private readonly full: number[] = [];
  private readonly turn = new THREE.Matrix4();
  private readonly at = new THREE.Matrix4();
  private readonly lean = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly tilt = new THREE.Matrix4();
  private readonly roll = new THREE.Matrix4();
  private readonly floated = new THREE.Matrix4();
  private readonly seat = new THREE.Vector3();
  private readonly seatWas = new THREE.Vector3();
  /** How far each boat's seat has been moved by the waves, xyz per boat, for the marble riding it. */
  readonly lift: Float32Array;
  /** How full each boat's sail is, -1 to 1, read by the sail's shader. */
  private filled: THREE.InstancedBufferAttribute | null = null;

  readonly count: number;

  constructor(scene: THREE.Scene, count: number, ready: () => void) {
    this.count = count;
    this.lift = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.boom.push(0);
      this.full.push(0);
    }
    void new GLTFLoader().loadAsync('./models/boat.glb').then((gltf) => {
      const part = (name: string): THREE.Mesh => {
        const found = gltf.scene.getObjectByName(name) as THREE.Mesh | undefined;
        if (!found?.isMesh) throw new Error(`boat.glb has no ${name}`);
        return found;
      };
      // Vertex colours carry the paint and the baked occlusion; the hull's are white, for its paint.
      const paint = (rough: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, flatShading: true });
      this.hull = new THREE.InstancedMesh(part('hull').geometry, paint(0.38), count);
      this.trim = new THREE.InstancedMesh(part('trim').geometry, paint(0.6), count);
      // The sail's shape key, `full`, is moved into the shader: its offsets become an attribute of
      // each point, and each boat says how far along them its sail is. An instanced mesh's own
      // shape keys go through a texture three.js keeps for them, which did not draw here.
      const cloth = part('sail').geometry.clone();
      const belly = cloth.morphAttributes.position?.[0];
      cloth.setAttribute('aBelly', belly ? belly.clone() : new THREE.BufferAttribute(new Float32Array(cloth.attributes.position.count * 3), 3));
      cloth.morphAttributes = {};
      this.filled = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
      this.filled.setUsage(THREE.DynamicDrawUsage);
      cloth.setAttribute('aFull', this.filled);
      const sailcloth = paint(0.85);
      sailcloth.side = THREE.DoubleSide;
      sailcloth.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', 'attribute vec3 aBelly;\nattribute float aFull;\n#include <common>')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aBelly * aFull;');
      };
      this.sail = new THREE.InstancedMesh(cloth, sailcloth, count);
      const colour = new THREE.Color();
      for (let i = 0; i < count; i++) this.hull.setColorAt(i, colour.set(PAINT[i % PAINT.length]));
      for (const mesh of [this.hull, this.trim, this.sail]) {
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      ready();
    });
  }

  /**
   * Pose boat `i` by its hull's matrix as the simulation has it, flat, with the wind going `wind`
   * radians from +Z towards +X, on the waves of `sea` if there is one.
   * The sail eases towards where it should be rather than snapping, so a tack swings the boom
   * across instead of teleporting it.
   */
  set(i: number, flat: THREE.Matrix4, heading: number, wind: number, dt: number, sea: ((x: number, z: number) => number) | null, knock = 0): void {
    if (!this.hull || !this.trim || !this.sail) return;
    let hull = flat;
    if (sea || knock > 0) {
      // Ride the waves: four points of the hull read the surface, and the boat heaves by their
      // mean, pitches by bow against stern and rolls by side against side. Drawn only.
      const x = flat.elements[12];
      const z = flat.elements[14];
      const fx = Math.sin(heading);
      const fz = Math.cos(heading);
      const [along, across] = TUNING.seaFeel;
      const height = sea ?? ((): number => 0);
      const bow = height(x + fx * along, z + fz * along);
      const stern = height(x - fx * along, z - fz * along);
      const starboard = height(x + fz * across, z - fx * across);
      const port = height(x - fz * across, z + fx * across);
      this.tilt.makeRotationX(-Math.atan2(bow - stern, 2 * along));
      // Knocked down by lightning or capsized: over on its side, mast and marble with it (`knockRoll`, `capsizeRoll`).
      this.roll.makeRotationZ(Math.atan2(starboard - port, 2 * across) + knock * KNOCK_ROLL);
      this.tilt.multiply(this.roll).setPosition(0, (bow + stern + starboard + port) / 4, 0);
      hull = this.floated.multiplyMatrices(flat, this.tilt);
      this.seat.set(0, SEAT_Y, 0).applyMatrix4(hull);
      this.seatWas.set(0, SEAT_Y, 0).applyMatrix4(flat);
      this.lift[i * 3] = this.seat.x - this.seatWas.x;
      this.lift[i * 3 + 1] = this.seat.y - this.seatWas.y;
      this.lift[i * 3 + 2] = this.seat.z - this.seatWas.z;
    } else this.lift.fill(0, i * 3, i * 3 + 3);
    this.hull.setMatrixAt(i, hull);
    this.trim.setMatrixAt(i, hull);
    // Where the wind comes from, from the bow: 0 is head to wind, positive from starboard.
    const from = wrap(wind + Math.PI - heading);
    const off = Math.abs(from);
    // Let out to about half the angle the wind comes from, as a sheet is trimmed; to leeward.
    const boom = Math.sign(from || 1) * Math.min(BOOM_MOST, off / 2);
    // Head to wind the sail does not fill; it fills to leeward, the belly the other way from the boom.
    const fill = Math.min(1, Math.max(0, (off - LUFF * 0.5) / LUFF));
    const full = -Math.sign(from || 1) * fill;
    const ease = 1 - Math.exp(-dt * 6);
    this.boom[i] += wrap(boom - this.boom[i]) * ease;
    this.full[i] += (full - this.full[i]) * ease;
    this.lean.setFromAxisAngle(this.up, this.boom[i]);
    this.turn.makeRotationFromQuaternion(this.lean).setPosition(0, 0, MAST_Z);
    this.sail.setMatrixAt(i, this.at.multiplyMatrices(hull, this.turn));
    this.filled!.setX(i, this.full[i]);
  }

  /** After every boat has been set. */
  done(): void {
    if (!this.hull || !this.trim || !this.sail) return;
    this.hull.instanceMatrix.needsUpdate = true;
    this.trim.instanceMatrix.needsUpdate = true;
    this.sail.instanceMatrix.needsUpdate = true;
    this.filled!.needsUpdate = true;
  }
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CreatureSky } from '../core/creatures.ts';
import { TUNING } from '../core/tuning.ts';

const L = TUNING.rareLook;
const B = L.bend;
/** The most points of its trail the serpent's body is drawn through, and how many sides it has. */
const RINGS = 64;
const SIDES = 9;

/**
 * The rare set pieces, drawn from what the simulation says (`Weather.sky().rare`) and simulating
 * nothing: the kraken's arms rising in a band across the course out of dark water, the white
 * whale's spout and then its back, the serpent's head and humps along its trail, the sirens on
 * their rock with their song spreading over the water, and the hurricane's wheel of cloud. The
 * creatures are toys made by `tools/make-creatures.py` (`public/models/creatures.glb`), lit and
 * solid (rule 27); the dark water, the song and the cloud are unlit.
 */
export class SeaCreatures {
  private readonly group = new THREE.Group();
  private readonly water: number;
  private parts: Record<string, THREE.BufferGeometry> | null = null;
  private readonly paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true });
  /** The clock the bends are drawn by, shared by every bent material and its shadow. */
  private readonly clock = { value: 0 };
  /** The whale's tail: how far it beats and how far the flukes are lifted (`bend` in tuning). */
  private readonly beat = { value: 0 };
  private readonly lift = { value: 0 };
  /** Each arm's curl, writhe and phase (`aArm`), eased towards what its state asks. */
  private armBend: THREE.InstancedBufferAttribute | null = null;
  private readonly curl = new Float32Array(L.arms);
  private readonly writhe = new Float32Array(L.arms);
  private arms: THREE.InstancedMesh | null = null;
  private whale: THREE.Mesh | null = null;
  private head: THREE.Mesh | null = null;
  /** The serpent's body: one tube through its trail, rebuilt each frame. */
  private readonly body: THREE.Mesh;
  private siren: THREE.Mesh | null = null;
  private readonly ink: THREE.Mesh;
  private readonly spout: THREE.Mesh;
  private readonly songs: THREE.Mesh[] = [];
  private readonly wheel: THREE.Mesh;
  private sky: CreatureSky | null = null;
  private time = 0;
  /** How far each arm has risen, 0 to 1, eased so they come up and go down rather than appear. */
  private rise = 0;
  private readonly dummy = new THREE.Object3D();
  /** The serpent's body points, xyz each, then each one's radius. */
  private readonly ring = new Float32Array(RINGS * 4);
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly v3 = new THREE.Vector3();
  /** What is heard: each change of a set piece's state, for the sound. */
  heard = { kraken: 0, krakenLet: 0, spout: 0, breach: 0, serpent: 0, sirens: 0, hurricane: 0 };
  private sungAt = 0;
  private was = { kraken: -1, whale: -1, serpent: false, sirens: -1, hurricane: -1 };

  /** How wide the kraken's band is drawn: the sea's `krakenSpan`, or a river's width. */
  private readonly span: number;

  constructor(scene: THREE.Scene, water: number, span: number = L.krakenSpan) {
    this.water = water;
    this.span = span;
    scene.add(this.group);
    // Dark water where the kraken rises: unlit, under everything else.
    this.ink = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x14182a, transparent: true, opacity: 0, depthWrite: false }));
    this.ink.rotation.x = -Math.PI / 2;
    this.ink.renderOrder = 2;
    this.ink.visible = false;
    this.group.add(this.ink);
    // The serpent's body: rings round its trail, joined side to side, its colours fixed: green on
    // the back, darker down the flanks, yellow underneath.
    {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const colour = new Float32Array(RINGS * SIDES * 3);
      for (let r = 0; r < RINGS; r++)
        for (let k = 0; k < SIDES; k++) {
          const up = Math.sin((2 * Math.PI * k) / SIDES);
          const c = up < -0.35 ? [0.98, 0.84, 0.34] : up > 0.55 ? [0.17, 0.55, 0.47] : [0.13, 0.46, 0.4];
          colour.set(c, (r * SIDES + k) * 3);
        }
      geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
      const index: number[] = [];
      for (let r = 0; r + 1 < RINGS; r++)
        for (let k = 0; k < SIDES; k++) {
          const a = r * SIDES + k;
          const b = r * SIDES + ((k + 1) % SIDES);
          // Wound to face outward: the other way, the near side was culled and the body read as a hollow ribbon.
          index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
        }
      geometry.setIndex(index);
      this.body = new THREE.Mesh(geometry, this.paint);
      this.body.castShadow = true;
      this.body.receiveShadow = true;
      this.body.frustumCulled = false;
      this.body.visible = false;
      this.group.add(this.body);
    }
    // The whale's spout: a white plume, puffing.
    this.spout = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.spout.rotation.x = Math.PI;
    this.spout.visible = false;
    this.group.add(this.spout);
    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 3;
      ring.visible = false;
      this.group.add(ring);
      this.songs.push(ring);
    }
    this.wheel = new THREE.Mesh(new THREE.CircleGeometry(1, 64), wheelMaterial());
    this.wheel.rotation.x = -Math.PI / 2;
    this.wheel.renderOrder = 4;
    this.wheel.visible = false;
    this.group.add(this.wheel);
    void new GLTFLoader().loadAsync('./models/creatures.glb').then((gltf) => {
      const parts: Record<string, THREE.BufferGeometry> = {};
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) parts[mesh.name] = mesh.geometry;
      });
      this.parts = parts;
      const solid = (mesh: THREE.Mesh | THREE.InstancedMesh): void => {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.visible = false;
        mesh.frustumCulled = false;
        this.group.add(mesh);
      };
      if (parts.tentacle) {
        const arm = parts.tentacle.clone();
        this.armBend = new THREE.InstancedBufferAttribute(new Float32Array(L.arms * 3), 3);
        this.armBend.setUsage(THREE.DynamicDrawUsage);
        for (let a = 0; a < L.arms; a++) this.armBend.setZ(a, a * 2.3);
        arm.setAttribute('aArm', this.armBend);
        const [paint, depth] = bent(this.paint, ARM_HEAD, ARM_BEND, { uTime: this.clock });
        solid((this.arms = new THREE.InstancedMesh(arm, paint, L.arms)));
        this.arms.customDepthMaterial = depth;
      }
      if (parts.whale) {
        const [paint, depth] = bent(this.paint, WHALE_HEAD, WHALE_BEND, { uTime: this.clock, uBeat: this.beat, uLift: this.lift });
        solid((this.whale = new THREE.Mesh(parts.whale, paint)));
        this.whale.customDepthMaterial = depth;
      }
      if (parts.head) solid((this.head = new THREE.Mesh(parts.head, this.paint)));
      if (parts.siren) solid((this.siren = new THREE.Mesh(parts.siren, this.paint)));
    });
  }

  setSky(sky: CreatureSky | undefined): void {
    this.sky = sky ?? null;
  }

  /**
   * Where a set piece is acting, how far round it a boat is near it (`size`), and how big a
   * picture its shot wants (`frame`); null when none is.
   */
  focus(): { name: string; at: THREE.Vector3; size: number; frame: number; throwing?: boolean } | null {
    const s = this.sky;
    if (!s) return null;
    const y = this.water;
    // The kraken's through the catch and the throw: cut away as it let go, the throw was missed.
    if (s.kraken && s.kraken[3] >= 1) return { name: 'kraken', at: new THREE.Vector3(s.kraken[0], y + 0.8, s.kraken[1]), size: this.span, frame: L.krakenFrame, throwing: s.kraken[3] === 2 };
    if (s.whale && s.whale[3] === 1) return { name: 'whale', at: new THREE.Vector3(s.whale[0], y + 0.4, s.whale[1]), size: 6, frame: 6 };
    if (s.serpent.length >= 4) {
      // Its body's middle, where it is among the boats, not its head, which reaches the far wall first.
      const m = Math.floor(s.serpent.length / 4) * 2;
      return { name: 'serpent', at: new THREE.Vector3(s.serpent[m], y + 0.3, s.serpent[m + 1]), size: 7, frame: 7 };
    }
    if (s.sirens && s.sirens[2] === 1) return { name: 'sirens', at: new THREE.Vector3(s.sirens[0], y + 0.8, s.sirens[1]), size: 6, frame: 6 };
    return null;
  }

  tick(dt: number, height: (x: number, z: number) => number): void {
    this.time += dt;
    this.clock.value = this.time;
    const s = this.sky;
    this.kraken(s, dt, height);
    this.whaleDraw(s, dt, height);
    this.serpent(s, height);
    this.sirens(s, height);
    // The hurricane: a wheel of cloud over the lake, turning, darker while it blows.
    const h = s?.hurricane ?? null;
    this.wheel.visible = h !== null;
    const m = this.wheel.material as THREE.ShaderMaterial;
    if (h) {
      this.wheel.position.set(h[0], this.water + 0.6, h[1]);
      this.wheel.scale.setScalar(h[2]);
      m.uniforms.time.value = this.time;
      m.uniforms.strength.value += ((h[3] > 0 ? 0.75 : 0.35) - m.uniforms.strength.value) * Math.min(1, dt * 1.5);
    } else m.uniforms.strength.value = 0;
    const hs = h ? h[3] : -1;
    if (hs !== this.was.hurricane && hs === 1) this.heard.hurricane++;
    this.was.hurricane = hs;
  }

  private kraken(s: CreatureSky | null, dt: number, height: (x: number, z: number) => number): void {
    const k = s?.kraken ?? null;
    const state = k ? k[3] : -1;
    if (state !== this.was.kraken) {
      if (state === 0) this.heard.kraken++;
      if (state === 2) this.heard.krakenLet++;
      this.was.kraken = state;
    }
    // Announced: the water darkens and the arms show a little; holding: up; letting go: down.
    const target = state === 1 ? 1 : state === 0 ? 0.25 : 0;
    this.rise += (target - this.rise) * Math.min(1, dt * (state === 2 ? 1.5 : 2.2));
    this.ink.visible = k !== null || this.rise > 0.02;
    const inkMat = this.ink.material as THREE.MeshBasicMaterial;
    inkMat.opacity += ((state === 0 || state === 1 ? 0.5 : 0) - inkMat.opacity) * Math.min(1, dt * 2);
    // A band of dark water across the course, under the arms.
    if (k) {
      this.ink.position.set(k[0], this.water + 0.04, k[1]);
      this.ink.rotation.set(-Math.PI / 2, 0, k[2]);
      this.ink.scale.set(this.span * 0.62, 2.8, 1);
    }
    if (!this.arms) return;
    if (s?.arms !== undefined) return this.riverArms(s.arms);
    this.arms.visible = this.rise > 0.02 && k !== null;
    if (!k || !this.arms.visible) return;
    // The arms stand in a line across the course, swaying, each leaning over the band.
    const across = k[2] + Math.PI / 2;
    for (let a = 0; a < L.arms; a++) {
      const t = (a + 0.5) / L.arms - 0.5;
      const x = k[0] + Math.sin(across) * t * this.span + Math.sin(k[2]) * (a % 2 === 0 ? 0.6 : -0.6);
      const z = k[1] + Math.cos(across) * t * this.span + Math.cos(k[2]) * (a % 2 === 0 ? 0.6 : -0.6);
      const sway = Math.sin(this.time * 1.3 + a * 1.9) * 0.25;
      const tall = L.armHeight * (0.75 + 0.25 * Math.sin(a * 2.7)) * this.rise;
      this.dummy.position.set(x, this.water + height(x, z) - 0.3, z);
      // Curling in across the course towards the band's middle, turned a little up or down the
      // course in turn: curled along the course, as they were, the race camera behind the fleet
      // looked along each hook and saw a straight horn.
      const inward = across + (t < 0 ? 0 : Math.PI) + (a % 2 === 0 ? 0.55 : -0.55);
      this.dummy.rotation.set(0, inward, 0);
      this.dummy.rotateX((a % 2 === 0 ? 1 : 1) * (0.25 + sway));
      this.dummy.rotateZ(Math.sin(this.time * 0.9 + a) * 0.15);
      this.dummy.scale.set(tall * L.armGirth, tall, tall * L.armGirth);
      this.dummy.updateMatrix();
      this.arms.setMatrixAt(a, this.dummy.matrix);
      // Rising, an arm writhes and starts to curl; holding, it is hooked over the band; letting go,
      // it whips back before it sinks. Each arm a little differently, so they do not move as one.
      const own = 0.85 + 0.15 * Math.sin(a * 1.7);
      const curl = (state === 1 ? B.hold : state === 2 ? B.toss : B.curl) * own;
      const writhe = B.writhe * (state === 1 ? 0.6 : state === 2 ? 0.4 : 1.6);
      const ease = Math.min(1, dt * (state === 2 ? 6 : 3));
      this.curl[a] += (curl - this.curl[a]) * ease;
      this.writhe[a] += (writhe - this.writhe[a]) * ease;
      this.armBend?.setXY(a, this.curl[a], this.writhe[a]);
    }
    this.arms.instanceMatrix.needsUpdate = true;
    if (this.armBend) this.armBend.needsUpdate = true;
  }

  /**
   * The river kraken's arms, each drawn where its body is in the race (`armSky` in rafts.ts):
   * along it from its base, as long as it is and as thick as its capsules, its curled tip turned
   * up out of the water as it lies. Nothing about them is made up here, so a boat is seen to
   * stop at an arm, or be hit by one, where it was.
   */
  private riverArms(arms: number[]): void {
    const mesh = this.arms!;
    const n = Math.min(L.arms, Math.floor(arms.length / 10));
    mesh.visible = n > 0;
    mesh.count = n;
    const g = TUNING.boatTrack.kraken.draw;
    const y = new THREE.Vector3();
    const z = new THREE.Vector3();
    const x = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const m = this.dummy.matrix;
    for (let a = 0; a < n; a++) {
      const o = a * 10;
      y.set(arms[o + 3], arms[o + 4], arms[o + 5]).normalize();
      // Its front, where the tip curls, is up, away from the water, and a little down the river,
      // so it turns smoothly as the arm falls from standing.
      z.copy(up).addScaledVector(y, -up.dot(y)).addScaledVector(new THREE.Vector3(arms[o + 6], arms[o + 7], arms[o + 8]), 0.3).normalize();
      x.crossVectors(y, z).normalize();
      z.crossVectors(x, y);
      m.makeBasis(x.multiplyScalar(g), y.clone().multiplyScalar(arms[o + 9]), z.multiplyScalar(g));
      m.setPosition(arms[o], arms[o + 1], arms[o + 2]);
      mesh.setMatrixAt(a, m);
      this.armBend?.setXY(a, 0, 0);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (this.armBend) this.armBend.needsUpdate = true;
  }

  private whaleDraw(s: CreatureSky | null, dt: number, height: (x: number, z: number) => number): void {
    const w = s?.whale ?? null;
    const state = w ? w[3] : -1;
    if (state !== this.was.whale) {
      if (state === 0) this.heard.spout++;
      if (state === 1) this.heard.breach++;
      this.was.whale = state;
    }
    this.spout.visible = w !== null && state === 0;
    if (w && state === 0) {
      // A spout where it will come up, puffing.
      const puff = 0.75 + 0.25 * Math.sin(this.time * 5);
      this.spout.position.set(w[0], this.water + 0.8 * puff, w[1]);
      this.spout.scale.set(puff, puff, puff);
    }
    if (!this.whale) return;
    this.whale.visible = w !== null && state > 0;
    if (!w || state <= 0) return;
    // Up from under the water, lying there breathing, then down nose first.
    const up = state === 1 ? w[4] : 1 - w[4];
    const sink = state === 2 ? w[4] : 0;
    const scale = L.whaleSize;
    this.whale.position.set(w[0], this.water + height(w[0], w[1]) - 0.75 * scale + up * 0.55 * scale + Math.sin(this.time * 1.5) * 0.04, w[1]);
    this.whale.rotation.set(sink * 0.5 - (state === 1 ? (1 - w[4]) * 0.3 : 0), w[2], 0, 'YXZ');
    this.whale.scale.setScalar(scale);
    // Lying there, its flukes are up out of the water, beating slowly; diving, they come up higher
    // as the head goes down.
    const ease = Math.min(1, dt * 3);
    this.beat.value += ((state === 1 ? B.beat : B.beat * 0.4) - this.beat.value) * ease;
    this.lift.value += ((state === 2 ? B.fluke * Math.min(1, w[4] * 1.6) : B.flukeUp) - this.lift.value) * ease;
  }

  private serpent(s: CreatureSky | null, height: (x: number, z: number) => number): void {
    const body = s?.serpent ?? [];
    const swimming = body.length >= 4;
    if (swimming && !this.was.serpent) this.heard.serpent++;
    this.was.serpent = swimming;
    this.body.visible = swimming;
    if (this.head) this.head.visible = swimming;
    if (!this.head) return;
    if (!swimming || !s) return;
    const y = (x: number, z: number): number => this.water + height(x, z);
    // The head bobs and casts from side to side as it swims; the humps rise and fall in a wave
    // that runs back along the body, so the body is seen to swim and not to slide.
    this.head.position.set(body[0], y(body[0], body[1]) + 0.1 + Math.sin(this.time * B.humpSpeed) * 0.06 * L.serpentSize, body[1]);
    const hx = body[0] - body[2];
    const hz = body[1] - body[3];
    this.head.rotation.set(Math.sin(this.time * B.humpSpeed + 0.8) * 0.12, Math.atan2(hx, hz) + Math.sin(this.time * B.humpSpeed * 0.5) * 0.18, 0);
    this.head.scale.setScalar(L.serpentSize);
    // The body: one tube through the trail behind the head, its back out of the water, rising and
    // falling in a wave that runs back along it, thinning to the tail. Drawn as separate humps it
    // read as loose strips.
    const n = Math.min(RINGS, body.length / 2 - 1);
    const pos = this.body.geometry.getAttribute('position') as THREE.BufferAttribute;
    const at = this.ring;
    let along = 0;
    for (let r = 0; r < n; r++) {
      const k = (r + 1) * 2;
      if (r > 0) along += Math.hypot(body[k] - body[k - 2], body[k + 1] - body[k - 1]);
      const t = n > 1 ? r / (n - 1) : 0;
      const radius = L.serpentSize * B.serpentGirth * (1 - 0.7 * t ** 1.4) * Math.min(1, 0.75 + r * 0.25);
      const wave = Math.sin(this.time * B.humpSpeed - along * B.humpLength);
      // Close behind the head the body is at the head's height, and the wave grows from there.
      // Its back always out of the water, so it is one body: let the wave take it under and it was
      // fins and strips again.
      const lift = L.serpentSize * (B.humpBase + B.humpRise * wave * Math.min(1, r / 3));
      at[r * 3] = body[k];
      at[r * 3 + 1] = y(body[k], body[k + 1]) + lift;
      at[r * 3 + 2] = body[k + 1];
      at[RINGS * 3 + r] = radius;
    }
    const t = this.v1;
    const side = this.v2;
    const up = this.v3;
    for (let r = 0; r < n; r++) {
      const a = Math.max(0, r - 1);
      const b = Math.min(n - 1, r + 1);
      t.set(at[b * 3] - at[a * 3], at[b * 3 + 1] - at[a * 3 + 1], at[b * 3 + 2] - at[a * 3 + 2]).normalize();
      side.set(t.z, 0, -t.x).normalize();
      up.crossVectors(t, side).normalize();
      if (up.y < 0) up.negate();
      const radius = at[RINGS * 3 + r];
      for (let k = 0; k < SIDES; k++) {
        const c = Math.cos((2 * Math.PI * k) / SIDES) * radius;
        const u = Math.sin((2 * Math.PI * k) / SIDES) * radius * 0.92;
        pos.setXYZ(r * SIDES + k, at[r * 3] + side.x * c + up.x * u, at[r * 3 + 1] + side.y * c + up.y * u, at[r * 3 + 2] + side.z * c + up.z * u);
      }
    }
    pos.needsUpdate = true;
    this.body.geometry.setDrawRange(0, Math.max(0, n - 1) * SIDES * 6);
  }

  private sirens(s: CreatureSky | null, height: (x: number, z: number) => number): void {
    const r = s?.sirens ?? null;
    const state = r ? r[2] : -1;
    if (state !== this.was.sirens) {
      if (state === 1) {
        this.heard.sirens++;
        this.sungAt = this.time;
      }
      this.was.sirens = state;
    } else if (state === 1 && this.time - this.sungAt > 3.2) {
      // Again while they sing.
      this.heard.sirens++;
      this.sungAt = this.time;
    }
    if (this.siren) {
      this.siren.visible = r !== null;
      if (r) {
        this.siren.position.set(r[0], this.water + height(r[0], r[1]) - 0.25, r[1]);
        this.siren.scale.setScalar(L.sirenSize);
        this.siren.rotation.y = this.time * 0.15;
      }
    }
    // The song: rings spreading from the rock while they sing.
    this.songs.forEach((ring, k) => {
      ring.visible = r !== null && state === 1;
      if (!r || state !== 1) return;
      const t = (this.time * 0.5 + k / this.songs.length) % 1;
      ring.position.set(r[0], this.water + 0.12, r[1]);
      ring.scale.setScalar(1 + t * TUNING.rare.sirenReach);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - t);
    });
  }
}

/** The hurricane's cloud seen from above: arms of cloud winding in to a clear eye, turning. Unlit. */
function wheelMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, strength: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform float strength;
      varying vec2 vAt;
      void main() {
        float r = length(vAt);
        float a = atan(vAt.y, vAt.x);
        // Four arms, wound in, turning against the clock as the wind does.
        float arms = 0.5 + 0.5 * sin(4.0 * a + 9.0 * r - time * 1.4);
        float eye = smoothstep(0.08, 0.2, r);
        float edge = 1.0 - smoothstep(0.75, 1.0, r);
        float alpha = strength * edge * eye * (0.3 + 0.7 * arms);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.16, 0.18, 0.24), vec3(0.78, 0.8, 0.85), arms * arms), alpha);
        #include <colorspace_fragment>
      }`,
  });
}

/** Declarations for an arm's bend: its own curl, writhe and phase. */
const ARM_HEAD = `attribute vec3 aArm;\nuniform float uTime;\n`;
/**
 * An arm stands 1 high up its own y: it sways from side to side more towards its tip, a wave going
 * up it, and curls towards its front (+z) by aArm.x radians over its height, as a bar bent round a
 * circle, each ring turning with the bend. Positions only: the creatures are flat shaded, so their
 * faces' slopes are worked out from where the points are drawn.
 */
const ARM_BEND = `
  float hArm = max(transformed.y, 0.0);
  transformed.x += aArm.y * hArm * hArm * sin(uTime * ${TUNING.rareLook.bend.writheSpeed.toFixed(3)} - hArm * 4.0 + aArm.z);
  if (abs(aArm.x) > 0.001) {
    // The curl grows towards the tip, as an arm's does: walk up the middle line in eight steps,
    // turning by more at each, and put the point off it as it was off the straight arm.
    float run = clamp(transformed.y, 0.0, 1.2);
    float ds = run / 8.0;
    vec2 mid = vec2(0.0);
    float turn = 0.0;
    for (int i = 0; i < 8; i++) {
      float s = (float(i) + 0.5) * ds;
      turn = aArm.x * (0.3 * s + 0.7 * s * s);
      mid += vec2(cos(turn), sin(turn)) * ds;
    }
    turn = aArm.x * (0.3 * run + 0.7 * run * run);
    vec2 off = vec2(-sin(turn), cos(turn)) * transformed.z;
    transformed.y = mid.x + off.x + min(transformed.y, 0.0);
    transformed.z = mid.y + off.y;
  }
`;
const WHALE_HEAD = `uniform float uTime;\nuniform float uBeat;\nuniform float uLift;\n`;
/** The whale lies along z, head forward: behind its middle the body flexes up and down, more towards the flukes. */
const WHALE_BEND = `
  float tail = smoothstep(-0.6, -3.0, transformed.z);
  transformed.y += tail * tail * (uBeat * sin(uTime * ${TUNING.rareLook.bend.beatSpeed.toFixed(3)} + transformed.z * 1.3) + uLift);
`;

/**
 * A creature's paint and its shadow's, both bent by `bend` after the point is read
 * (`begin_vertex`). The shadow must be bent the same way, or a curled arm casts a straight one.
 */
function bent(base: THREE.MeshStandardMaterial, head: string, bend: string, uniforms: Record<string, { value: number }>): [THREE.MeshStandardMaterial, THREE.MeshDepthMaterial] {
  const hook = (shader: THREE.WebGLProgramParametersWithUniforms): void => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `${head}#include <common>`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${bend}`);
  };
  // Programs are cached by the hook's source, which every creature shares: each bend is its own.
  const key = (): string => bend;
  const paint = base.clone();
  paint.onBeforeCompile = hook;
  paint.customProgramCacheKey = key;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = hook;
  depth.customProgramCacheKey = key;
  return [paint, depth];
}

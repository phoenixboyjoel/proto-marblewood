import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CreatureSky } from '../core/creatures.ts';
import { TUNING } from '../core/tuning.ts';

const L = TUNING.rareLook;
/** The most humps the serpent is drawn with. */
const COILS = 64;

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
  private arms: THREE.InstancedMesh | null = null;
  private whale: THREE.Mesh | null = null;
  private head: THREE.Mesh | null = null;
  private coils: THREE.InstancedMesh | null = null;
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
  /** What is heard: each change of a set piece's state, for the sound. */
  heard = { kraken: 0, krakenLet: 0, spout: 0, breach: 0, serpent: 0, sirens: 0, hurricane: 0 };
  private sungAt = 0;
  private was = { kraken: -1, whale: -1, serpent: false, sirens: -1, hurricane: -1 };

  constructor(scene: THREE.Scene, water: number) {
    this.water = water;
    scene.add(this.group);
    // Dark water where the kraken rises: unlit, under everything else.
    this.ink = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x14182a, transparent: true, opacity: 0, depthWrite: false }));
    this.ink.rotation.x = -Math.PI / 2;
    this.ink.renderOrder = 2;
    this.ink.visible = false;
    this.group.add(this.ink);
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
      if (parts.tentacle) solid((this.arms = new THREE.InstancedMesh(parts.tentacle, this.paint, L.arms)));
      if (parts.whale) solid((this.whale = new THREE.Mesh(parts.whale, this.paint)));
      if (parts.head) solid((this.head = new THREE.Mesh(parts.head, this.paint)));
      if (parts.coil) solid((this.coils = new THREE.InstancedMesh(parts.coil, this.paint, COILS)));
      if (parts.siren) solid((this.siren = new THREE.Mesh(parts.siren, this.paint)));
    });
  }

  setSky(sky: CreatureSky | undefined): void {
    this.sky = sky ?? null;
  }

  /** Where a set piece is acting and how big it is, for its own shot; null when none is. */
  focus(): { at: THREE.Vector3; size: number } | null {
    const s = this.sky;
    if (!s) return null;
    const y = this.water;
    if (s.kraken && s.kraken[3] === 1) return { at: new THREE.Vector3(s.kraken[0], y + 0.8, s.kraken[1]), size: L.krakenSpan };
    if (s.whale && s.whale[3] === 1) return { at: new THREE.Vector3(s.whale[0], y + 0.4, s.whale[1]), size: 6 };
    if (s.serpent.length >= 4) {
      // Its body's middle, where it is among the boats, not its head, which reaches the far wall first.
      const m = Math.floor(s.serpent.length / 4) * 2;
      return { at: new THREE.Vector3(s.serpent[m], y + 0.3, s.serpent[m + 1]), size: 7 };
    }
    if (s.sirens && s.sirens[2] === 1) return { at: new THREE.Vector3(s.sirens[0], y + 0.8, s.sirens[1]), size: 6 };
    return null;
  }

  tick(dt: number, height: (x: number, z: number) => number): void {
    this.time += dt;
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
    if (!this.arms) return;
    this.arms.visible = this.rise > 0.02 && k !== null;
    if (!k || !this.arms.visible) return;
    // A band of dark water across the course, under the arms.
    this.ink.position.set(k[0], this.water + 0.04, k[1]);
    this.ink.rotation.set(-Math.PI / 2, 0, k[2]);
    this.ink.scale.set(L.krakenSpan * 0.62, 2.8, 1);
    // The arms stand in a line across the course, swaying, each leaning over the band.
    const across = k[2] + Math.PI / 2;
    for (let a = 0; a < L.arms; a++) {
      const t = (a + 0.5) / L.arms - 0.5;
      const x = k[0] + Math.sin(across) * t * L.krakenSpan + Math.sin(k[2]) * (a % 2 === 0 ? 0.6 : -0.6);
      const z = k[1] + Math.cos(across) * t * L.krakenSpan + Math.cos(k[2]) * (a % 2 === 0 ? 0.6 : -0.6);
      const sway = Math.sin(this.time * 1.3 + a * 1.9) * 0.25;
      const tall = L.armHeight * (0.75 + 0.25 * Math.sin(a * 2.7)) * this.rise;
      this.dummy.position.set(x, this.water + height(x, z) - 0.3, z);
      // Facing the band's middle line, leaning over it.
      this.dummy.rotation.set(0, k[2] + (a % 2 === 0 ? Math.PI : 0), 0);
      this.dummy.rotateX((a % 2 === 0 ? 1 : 1) * (0.25 + sway));
      this.dummy.rotateZ(Math.sin(this.time * 0.9 + a) * 0.15);
      this.dummy.scale.set(tall * 0.9, tall, tall * 0.9);
      this.dummy.updateMatrix();
      this.arms.setMatrixAt(a, this.dummy.matrix);
    }
    this.arms.instanceMatrix.needsUpdate = true;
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
    void dt;
  }

  private serpent(s: CreatureSky | null, height: (x: number, z: number) => number): void {
    const body = s?.serpent ?? [];
    const swimming = body.length >= 4;
    if (swimming && !this.was.serpent) this.heard.serpent++;
    this.was.serpent = swimming;
    if (!this.head || !this.coils) return;
    this.head.visible = swimming;
    this.coils.visible = swimming;
    if (!swimming || !s) return;
    const y = (x: number, z: number): number => this.water + height(x, z);
    this.head.position.set(body[0], y(body[0], body[1]) + 0.1, body[1]);
    const hx = body[0] - body[2];
    const hz = body[1] - body[3];
    this.head.rotation.set(0, Math.atan2(hx, hz), 0);
    this.head.scale.setScalar(L.serpentSize);
    let n = 0;
    // A hump at every other point of its trail, each along the way the body runs there.
    for (let k = 4; k + 3 < body.length && n < COILS; k += 4) {
      const x = body[k];
      const z = body[k + 1];
      const dx = body[k - 2] - body[k + 2];
      const dz = body[k - 1] - body[k + 3];
      const fade = 1 - n / (COILS * 0.6);
      this.dummy.position.set(x, y(x, z) - 0.05, z);
      this.dummy.rotation.set(0, Math.atan2(dx, dz), 0);
      this.dummy.scale.setScalar(L.serpentSize * Math.max(0.45, Math.min(1, fade + 0.4)));
      this.dummy.updateMatrix();
      this.coils.setMatrixAt(n++, this.dummy.matrix);
    }
    this.coils.count = n;
    this.coils.instanceMatrix.needsUpdate = true;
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

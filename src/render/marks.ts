import * as THREE from 'three';
import type { SeaCourseData } from '../core/sea.ts';
import { TUNING } from '../core/tuning.ts';

/**
 * What a sea course is marked with, drawn in place of the pegs the simulation has for them: a
 * turning buoy is a red and white toy float, a gate is a pair of yellow floats with pennants and a
 * line of small floats between them, the finish is two chequered posts with their own line, a rock
 * is a rock. Floats bob on the waves. A whirlpool is a swirl on the water that shows only while it
 * is holding boats, and fades when it lets them go. All for the eye: the simulation has the marks.
 */

const RED = 0xd8432f;
const WHITE = 0xf4ede0;
const YELLOW = 0xf2b630;
const INK = 0x2a2522;

const lit = (color: number, roughness = 0.45): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });

/**
 * An island, as a toy: a beach of sand the size of the rock the boats steer round, a green mound
 * on it, a stone outcrop, and two palms. Flat paint, no grain (Joel's defaults). `seed` turns it,
 * so two islands are not the same way round.
 */
function island(radius: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const beach = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius, 0.35, 28), lit(0xe6cf9c, 0.95));
  beach.position.y = 0.12;
  group.add(beach);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.72, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lit(0x6fa64a, 0.8));
  mound.scale.y = 0.32;
  mound.position.y = 0.25;
  group.add(mound);
  const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.3, 0), lit(0x8d8a84, 0.9));
  stone.scale.y = 0.8;
  stone.position.set(radius * 0.35, radius * 0.2, -radius * 0.2);
  group.add(stone);
  for (const [x, z, lean, tall] of [[-0.25, 0.15, 0.25, 1], [0.05, 0.4, -0.2, 0.8]]) {
    const palm = new THREE.Group();
    const height = radius * 0.6 * tall;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, height, 7), lit(0x9a6b3f, 0.9));
    trunk.position.y = height / 2;
    palm.add(trunk);
    for (let k = 0; k < 5; k++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.35, radius * 0.38, 4), lit(0x3f8f3a, 0.8));
      leaf.position.y = height;
      leaf.rotation.set(Math.PI / 2 - 0.5, (k / 5) * Math.PI * 2, 0, 'YXZ');
      leaf.translateY(radius * 0.19);
      palm.add(leaf);
    }
    palm.position.set(x * radius, radius * 0.18, z * radius);
    palm.rotation.z = lean;
    group.add(palm);
  }
  group.rotation.y = seed;
  return group;
}

/** A toy float: a fat drum with a band round it and a round top. */
function float(radius: number, body: number, band: number): THREE.Group {
  const g = new THREE.Group();
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.9, radius * 0.7, 12), lit(body));
  lower.position.y = radius * 0.1;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 1.02, radius * 0.32, 12), lit(band));
  stripe.position.y = radius * 0.55;
  const top = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), lit(body));
  top.position.y = radius * 0.7;
  g.add(lower, stripe, top);
  return g;
}

/** A post with a pennant on top, the pennant the colour given; chequered for the finish. */
function post(colour: number, chequer: boolean): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), lit(WHITE, 0.6));
  pole.position.y = 1.1;
  g.add(pole);
  const flag = new THREE.Group();
  const cells = chequer ? 4 : 1;
  for (let r = 0; r < (chequer ? 3 : 1); r++) {
    for (let c = 0; c < cells; c++) {
      const cell = new THREE.Mesh(new THREE.PlaneGeometry(0.8 / cells, chequer ? 0.5 / 3 : 0.5), new THREE.MeshStandardMaterial({ color: chequer ? ((r + c) % 2 ? INK : WHITE) : colour, roughness: 0.8, side: THREE.DoubleSide }));
      cell.position.set(0.05 + (0.8 / cells) * (c + 0.5), (chequer ? 0.5 / 3 : 0.5) * (r + 0.5), 0);
      flag.add(cell);
    }
  }
  flag.position.y = 1.65;
  g.add(flag);
  g.userData.flag = flag;
  return g;
}

/**
 * The finish's banner: a chequered strip strung between the tops of its two posts, so the line
 * reads from post to post over the waves. The floats between them sit in the water, and on the
 * ocean's swell a crest hid them; from the race camera the line was a few dots and a flag.
 */
function banner(length: number): THREE.Mesh {
  const B = TUNING.finishBanner;
  const cells = Math.max(2, Math.round(length / B.tall));
  const canvas = document.createElement('canvas');
  canvas.width = cells * 8;
  canvas.height = 16;
  const ink = canvas.getContext('2d')!;
  for (let c = 0; c < cells; c++) {
    for (let r = 0; r < 2; r++) {
      ink.fillStyle = (c + r) % 2 ? '#262626' : '#ffffff';
      ink.fillRect(c * 8, r * 8, 8, 8);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(length, B.tall), new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide }));
  mesh.castShadow = true;
  return mesh;
}

export class SeaMarks {
  private readonly bobbing: { thing: THREE.Object3D; x: number; z: number; y: number }[] = [];
  private readonly flags: THREE.Object3D[] = [];
  private readonly swirls: { mesh: THREE.Mesh; shown: number }[] = [];
  private readonly time = { value: 0 };
  private state: number[] = [];
  /** Where each mark is, in the order the simulation counts them (buoys, gates and the finish). */
  readonly centres: THREE.Vector3[] = [];
  /** How big each mark's ring is drawn: 1 round a buoy, the half-width of a gate or the finish over the ring's own radius. */
  private readonly sizes: number[] = [];
  /** A ring round the mark the leader is sailing for, pulsing. */
  /** The ring round the mark the leader is sailing for: left out of the photo of the finish. */
  readonly next: THREE.Mesh;
  /** A column of light standing over that mark, so where the boats are going is seen from across the course. */
  readonly beacon: THREE.Mesh;
  /** The finish's chequered banner, if the course has a finish line: left out of the winner's shot. */
  banner: THREE.Mesh | null = null;
  private nextAt = -1;

  constructor(scene: THREE.Scene, data: SeaCourseData, origin: readonly number[], level: number) {
    const [ox, , oz] = origin;
    const put = (thing: THREE.Object3D, x: number, z: number, bob: boolean, y = level): void => {
      thing.position.set(ox + x, y, oz + z);
      scene.add(thing);
      if (bob) this.bobbing.push({ thing, x: ox + x, z: oz + z, y });
    };
    const line = (a: readonly number[], b: readonly number[], colour: number): void => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const count = Math.max(2, Math.floor(length / 0.7));
      for (let k = 1; k < count; k++) {
        const t = k / count;
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 5), lit(k % 2 ? colour : WHITE));
        put(bead, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, true);
      }
    };
    const r = TUNING.boatBuoy;
    for (const piece of data.pieces) {
      if (piece.kind === 'buoy') {
        this.centres.push(new THREE.Vector3(ox + piece.at[0], level, oz + piece.at[1]));
        this.sizes.push(1);
      } else if (piece.kind === 'gate' || piece.kind === 'finish') {
        this.centres.push(new THREE.Vector3(ox + (piece.from[0] + piece.to[0]) / 2, level, oz + (piece.from[1] + piece.to[1]) / 2));
        this.sizes.push(Math.max(1, Math.hypot(piece.to[0] - piece.from[0], piece.to[1] - piece.from[1]) / 2 / 1.6));
      }
    }
    // Flat paint over the water, not lit (rule 27): a marker, not a thing.
    this.next = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.75, 48), new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, depthWrite: false }));
    this.next.rotation.x = -Math.PI / 2;
    this.next.renderOrder = 1;
    this.next.visible = false;
    scene.add(this.next);
    const L = TUNING.nextBeacon;
    const column = new THREE.CylinderGeometry(L.wide, L.wide * 1.6, L.tall, 24, 1, true);
    column.translate(0, L.tall / 2, 0);
    this.beacon = new THREE.Mesh(column, new THREE.ShaderMaterial({
      uniforms: { uTime: this.time, uColour: { value: new THREE.Color(0xfff1b8) } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vUv = uv;
          vec4 at = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-at.xyz);
          gl_Position = projectionMatrix * at;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColour;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          // Brightest at its foot and its middle seen face on, fading upwards and to its edges.
          float face = pow(abs(dot(vNormal, vView)), 1.5);
          float rise = fract(vUv.y * 3.0 - uTime * 0.6);
          float bands = 0.75 + 0.25 * smoothstep(0.0, 0.2, rise) * smoothstep(0.6, 0.3, rise);
          float alpha = face * bands * pow(1.0 - vUv.y, 1.4) * ${L.bright.toFixed(2)};
          gl_FragColor = vec4(uColour, alpha);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.beacon.renderOrder = 1;
    this.beacon.visible = false;
    scene.add(this.beacon);
    for (const piece of data.pieces) {
      if (piece.kind === 'buoy') put(float(r, RED, WHITE), piece.at[0], piece.at[1], true);
      else if (piece.kind === 'gate' || piece.kind === 'finish') {
        const finish = piece.kind === 'finish';
        for (const end of [piece.from, piece.to]) {
          const f = float(r, finish ? WHITE : YELLOW, finish ? INK : WHITE);
          const p = post(YELLOW, finish);
          p.position.y = r * 1.2;
          f.add(p);
          this.flags.push(p.userData.flag as THREE.Object3D);
          put(f, end[0], end[1], true);
        }
        line(piece.from, piece.to, finish ? INK : YELLOW);
        if (finish) {
          const length = Math.hypot(piece.to[0] - piece.from[0], piece.to[1] - piece.from[1]);
          const strip = banner(length);
          this.banner = strip;
          strip.rotation.y = -Math.atan2(piece.to[1] - piece.from[1], piece.to[0] - piece.from[0]);
          put(strip, (piece.from[0] + piece.to[0]) / 2, (piece.from[1] + piece.to[1]) / 2, false, level + r * 1.2 + TUNING.finishBanner.up);
        }
      } else if (piece.kind === 'rock' && piece.radius >= TUNING.islandFrom) {
        put(island(piece.radius, piece.at[0] * 7.1 + piece.at[1] * 3.3), piece.at[0], piece.at[1], false, level - 0.1);
      } else if (piece.kind === 'rock') {
        const geometry = new THREE.IcosahedronGeometry(piece.radius, 1);
        const at = geometry.attributes.position;
        for (let k = 0; k < at.count; k++) {
          // Knocked about by where each point is, so the same rock comes out the same every race.
          const s = 0.8 + 0.25 * Math.abs(Math.sin(at.getX(k) * 7.1 + at.getZ(k) * 3.3));
          at.setXYZ(k, at.getX(k) * s, at.getY(k) * s * 0.7, at.getZ(k) * s);
        }
        geometry.computeVertexNormals();
        put(new THREE.Mesh(geometry, lit(0x8d8a84, 0.9)), piece.at[0], piece.at[1], false, level - 0.1);
      } else if (piece.kind === 'reef') {
        const mesh = new THREE.Mesh(new THREE.CircleGeometry(piece.radius * 1.1, 40), this.shallows(piece.radius));
        mesh.rotation.x = -Math.PI / 2;
        mesh.renderOrder = 1;
        put(mesh, piece.at[0], piece.at[1], false, level + 0.04);
      } else if (piece.kind === 'sandbar') {
        const dx = piece.to[0] - piece.from[0];
        const dz = piece.to[1] - piece.from[1];
        const length = Math.hypot(dx, dz);
        // A low bar of sand just breaking the surface, and a rim of surf round it.
        const bar = new THREE.Mesh(new THREE.CapsuleGeometry(piece.half, length, 4, 12), lit(0xe6cf9c, 0.95));
        // The capsule's length is its y: laid down along +z, then turned to run from `from` to `to`.
        bar.rotation.set(Math.PI / 2, Math.atan2(dx, dz), 0, 'YXZ');
        bar.scale.set(1, 1, 0.12);
        put(bar, (piece.from[0] + piece.to[0]) / 2, (piece.from[1] + piece.to[1]) / 2, false, level - 0.02);
        const surf = new THREE.Mesh(new THREE.CapsuleGeometry(piece.half + 0.45, length, 4, 12), new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.45, depthWrite: false }));
        surf.rotation.copy(bar.rotation);
        surf.scale.set(1, 1, 0.02);
        surf.renderOrder = 1;
        put(surf, (piece.from[0] + piece.to[0]) / 2, (piece.from[1] + piece.to[1]) / 2, false, level + 0.03);
      } else if (piece.kind === 'current') {
        const dx = piece.to[0] - piece.from[0];
        const dz = piece.to[1] - piece.from[1];
        const length = Math.hypot(dx, dz);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(piece.half * 2, length), this.stream(length, piece.half * 2, piece.speed));
        // Laid flat facing up, its +v (the way the chevrons run) turned to point from `from` to `to`.
        mesh.rotation.set(-Math.PI / 2, Math.atan2(dx, dz) + Math.PI, 0, 'YXZ');
        mesh.renderOrder = 1;
        put(mesh, (piece.from[0] + piece.to[0]) / 2, (piece.from[1] + piece.to[1]) / 2, false, level + 0.05);
      } else if (piece.kind === 'whirlpool') {
        const mesh = new THREE.Mesh(new THREE.CircleGeometry(piece.radius * TUNING.whirlDrawReach, 48), this.swirl(piece.radius * TUNING.whirlDrawReach));
        mesh.rotation.x = -Math.PI / 2;
        mesh.renderOrder = 1;
        put(mesh, piece.at[0], piece.at[1], false, level + 0.06);
        this.swirls.push({ mesh, shown: 0 });
      }
    }
  }

  /** A reef seen through shallow water: paler, greener, with darker heads of coral, its edge soft. */
  private shallows(radius: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uTime: this.time, uRadius: { value: radius } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vAt;
        void main() {
          vAt = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRadius;
        varying vec2 vAt;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          float d = length(vAt) / uRadius;
          float wobble = noise(vAt * 0.8) * 0.25;
          float inside = smoothstep(1.05, 0.85, d + wobble);
          float heads = smoothstep(0.55, 0.75, noise(vAt * 1.7 + 3.0));
          vec3 colour = mix(vec3(0.45, 0.85, 0.80), vec3(0.85, 0.45, 0.42), heads * 0.55);
          // Light playing on the bottom: brighter lines that wander.
          float caustic = smoothstep(0.7, 0.95, noise(vAt * 2.5 + vec2(uTime * 0.4, -uTime * 0.3)));
          colour += vec3(0.25) * caustic;
          gl_FragColor = vec4(colour, inside * 0.6);
          #include <colorspace_fragment>
        }
      `,
    });
  }

  /** Running water: chevrons pointing the way it runs, drifting at its speed, faint at its edges. */
  private stream(length: number, width: number, speed: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uTime: this.time, uSize: { value: new THREE.Vector2(width, length) }, uSpeed: { value: speed } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec2 uSize;
        uniform float uSpeed;
        varying vec2 vUv;
        void main() {
          // Across from -1 to 1, along in units, the way it runs being +v.
          float across = vUv.x * 2.0 - 1.0;
          float along = vUv.y * uSize.y;
          float chevron = fract((along - abs(across) * uSize.x * 0.25 - uTime * uSpeed * 1.5) / 2.5);
          float mark = smoothstep(0.0, 0.08, chevron) * smoothstep(0.3, 0.18, chevron);
          float edge = smoothstep(1.0, 0.6, abs(across)) * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
          gl_FragColor = vec4(vec3(0.92, 0.98, 1.0), mark * edge * 0.3);
          #include <colorspace_fragment>
        }
      `,
    });
  }

  private swirl(radius: number): THREE.ShaderMaterial {
    return swirlMaterial(this.time, radius);
  }

  /** Each whirlpool's state from the tick: 0 calm, 1 holding, 2 let go. */
  setWhirls(state: number[]): void {
    this.state = state;
  }

  /** The mark the leader is sailing for, or -1. */
  setNext(mark: number): void {
    if (mark === this.nextAt) return;
    this.nextAt = mark;
    // Made again at the mark's size, so its band is as narrow round a gate as round a buoy: scaled,
    // a gate's was two and a half units wide and covered a third of a near camera's picture.
    const wide = this.sizes[mark] ?? 1;
    this.next.geometry.dispose();
    this.next.geometry = new THREE.RingGeometry(1.75 * wide - 0.35, 1.75 * wide, Math.round(48 * Math.sqrt(wide)));
  }

  /** Where the leader is sailing for, or null. */
  get leaderMark(): THREE.Vector3 | null {
    return this.centres[this.nextAt] ?? null;
  }

  /** Bob the floats on the waves, flutter the pennants, turn and fade the whirlpools. */
  tick(dt: number, height: ((x: number, z: number) => number) | null): void {
    this.time.value += dt;
    for (const b of this.bobbing) b.thing.position.y = b.y + (height ? height(b.x, b.z) : 0);
    const at = this.leaderMark;
    this.next.visible = at !== null;
    this.beacon.visible = at !== null;
    if (at) {
      const wide = this.sizes[this.nextAt] ?? 1;
      this.beacon.position.set(at.x, at.y + (height ? height(at.x, at.z) : 0), at.z);
      this.beacon.scale.set(Math.sqrt(wide), 1, Math.sqrt(wide));
      // A gate or the finish is wider than a buoy: the ring is drawn round its middle, larger, and
      // pulses by as much as a buoy's does.
      const pulse = 1 + (0.12 * Math.sin(this.time.value * 4)) / (this.sizes[this.nextAt] ?? 1);
      this.next.position.set(at.x, at.y + 0.05 + (height ? height(at.x, at.z) : 0), at.z);
      this.next.scale.setScalar(pulse);
      (this.next.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.25 * Math.sin(this.time.value * 4);
    }
    for (const [k, f] of this.flags.entries()) f.rotation.y = 0.25 * Math.sin(this.time.value * 3.1 + k * 1.7);
    for (const [k, s] of this.swirls.entries()) {
      const want = this.state[k] === 1 ? 1 : 0;
      // Forms over a second and a half; fades over three when it lets go.
      s.shown += (want - s.shown) * (1 - Math.exp(-dt * (want ? 1.5 : 0.7)));
      (s.mesh.material as THREE.ShaderMaterial).uniforms.uShown.value = s.shown;
    }
  }
}

/** A whirlpool's water, turning: spiral arms of foam and a dark middle, faded by `uShown`. At sea and on the river. */
export function swirlMaterial(time: { value: number }, radius: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uTime: time, uShown: { value: 0 }, uRadius: { value: radius } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vAt;
        void main() {
          vAt = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uShown;
        uniform float uRadius;
        varying vec2 vAt;
        void main() {
          float d = length(vAt) / uRadius;
          float a = atan(vAt.y, vAt.x);
          // Each spiral turns as a whole: a turn that went faster nearer the middle wound the arms
          // tighter every second of the race, until they were finer than a dot and read as rings.
          float outer = sin(a * 3.0 + log(d + 0.03) * 5.0 + uTime * 2.2);
          float inner = sin(a * 2.0 + log(d + 0.03) * 3.5 + uTime * 4.5);
          float arms = mix(inner, outer, smoothstep(0.25, 0.6, d));
          float foam = smoothstep(0.35, 0.85, arms) * smoothstep(1.0, 0.7, d) * smoothstep(0.12, 0.3, d);
          // Foam broken up a little, so the arms are water and not paint.
          foam *= 0.8 + 0.2 * sin(vAt.x * 2.3 + uTime * 1.3) * sin(vAt.y * 2.9 - uTime * 1.1);
          // A white ring of churned water round its edge.
          float rim = smoothstep(0.12, 0.0, abs(d - 0.86)) * (0.6 + 0.4 * sin(a * 9.0 - uTime * 2.2));
          // The dip: dark to the middle, lit on its far side and shaded on its near one, as a hollow in the water is.
          float deep = smoothstep(0.75, 0.0, d);
          float side = 0.5 + 0.5 * (vAt.y / max(length(vAt), 1e-3));
          vec3 hollow = mix(vec3(0.0, 0.07, 0.16), vec3(0.06, 0.3, 0.45), side * smoothstep(0.0, 0.6, d));
          vec3 colour = mix(hollow, vec3(0.94, 0.98, 1.0), max(foam, rim));
          float alpha = max(max(foam * 0.9, rim * 0.85), deep * 0.9) * smoothstep(1.0, 0.92, d);
          gl_FragColor = vec4(colour, alpha * uShown);
          #include <colorspace_fragment>
        }
      `,
    });
  }

import * as THREE from 'three';
import type { Sky } from '../core/weather.ts';
import { TUNING } from '../core/tuning.ts';

/** How many rain streaks a storm has, how many puffs make a fog bank, and how long a bolt shows. */
const RAIN = 420;
const FOG_LAYERS = 5;
const BOLT_SECONDS = 0.18;
/** The most puffs of cannon smoke at once. */
const SMOKE = 240;
const G = TUNING.weather.cannonLook;

/** A soft disc: full in its middle, gone at its edge, with a little cloud in it. Unlit (rule 27). */
function softDisc(colour: THREE.Color, edge: number, cloud: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { colour: { value: colour }, strength: { value: 0 }, time: { value: 0 }, edge: { value: edge }, cloud: { value: cloud } },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 colour;
      uniform float strength;
      uniform float time;
      uniform float edge;
      uniform float cloud;
      varying vec2 vAt;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float r = length(vAt);
        float body = 1.0 - smoothstep(1.0 - edge, 1.0, r);
        float n = noise(vAt * 3.0 + vec2(time * 0.15, time * 0.1)) * 0.6 + noise(vAt * 7.0 - time * 0.2) * 0.4;
        float a = body * mix(1.0, 0.45 + 0.9 * n, cloud) * strength;
        if (a < 0.003) discard;
        gl_FragColor = vec4(colour, clamp(a, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * The big wave's crest: a hump of water across the course, its face to the way it runs, white
 * along the top where it breaks. `length` across, `depth` front to back. Unlit (rule 27).
 */
function crest(): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(1, 1, 48, 12);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { strength: { value: 0 }, time: { value: 0 }, high: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float time;
      uniform float high;
      varying vec2 vAt;
      void main() {
        vAt = position.xy + 0.5;
        // Across: full in the middle and down to nothing at the ends. Along: a steep face ahead, a long back.
        float across = sin(vAt.x * 3.14159);
        float along = vAt.y < 0.7 ? smoothstep(0.0, 0.7, vAt.y) : 1.0 - smoothstep(0.7, 1.0, vAt.y);
        float ripple = 0.08 * sin(vAt.x * 25.0 + time * 3.0);
        vec3 p = vec3(position.x, position.y, (along * (1.0 + ripple)) * high * across);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float strength;
      uniform float time;
      varying vec2 vAt;
      void main() {
        float across = sin(vAt.x * 3.14159);
        float along = vAt.y < 0.7 ? smoothstep(0.0, 0.7, vAt.y) : 1.0 - smoothstep(0.7, 1.0, vAt.y);
        float foam = smoothstep(0.55, 0.72, vAt.y) * (1.0 - smoothstep(0.78, 0.92, vAt.y));
        foam *= 0.7 + 0.3 * sin(vAt.x * 40.0 - time * 6.0);
        vec3 water = mix(vec3(0.16, 0.48, 0.62), vec3(0.55, 0.82, 0.88), along);
        vec3 colour = mix(water, vec3(1.0), clamp(foam, 0.0, 1.0));
        float a = strength * across * max(along * 0.9, foam);
        if (a < 0.01) discard;
        gl_FragColor = vec4(colour, clamp(a, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2;
  mesh.visible = false;
  return mesh;
}

/**
 * The crowd's weather at sea, drawn from what the simulation says (`Weather.sky`) and simulating
 * nothing: the storm's shadow on the water, its rain and its lightning, each strike marked where
 * it will land a moment first; the calm, glassy water; the fog bank, layers of mist; the cannons
 * on the shore, each shot's mark on the water, the ball's arc and the splash. All unlit, as the
 * rest of the sea is (rule 27), but the cannons, which are solid and cast a shadow.
 */
export class SeaWeather {
  private readonly group = new THREE.Group();
  private readonly water: number;
  private readonly storm: THREE.Mesh;
  private readonly rain: THREE.InstancedMesh;
  private readonly rainAt: Float32Array;
  private readonly calm: THREE.Mesh;
  private readonly fog: THREE.Mesh[] = [];
  private readonly bolt: THREE.LineSegments;
  private readonly flash: THREE.Mesh;
  private boltLeft = -1;
  private readonly marks: THREE.Mesh[] = [];
  private readonly balls: THREE.Mesh[] = [];
  private readonly splashes: THREE.Mesh[] = [];
  private readonly guns: THREE.Group[] = [];
  /** How far back each gun has kicked, 1 just fired, easing to 0. */
  private readonly kick: number[] = [];
  /** Cannon smoke: puffs at the muzzle when a gun fires and along each ball's path, one draw. */
  private readonly smoke: THREE.InstancedMesh;
  /** Each puff: where it is, how it drifts, when it was made, how long it lasts and how big it grows. */
  private readonly puffs = new Float32Array(SMOKE * 9);
  private puffNext = 0;
  /** The muzzle flash at each gun, a moment long. */
  private readonly flashes: THREE.Mesh[] = [];
  /** Since the last puff left on each ball's path, by ball. */
  private readonly trailed: number[] = [];
  /** The volley's shot, while it is up: the last ball it follows, the first ball's battery and where that landed. */
  private follow: { key: string; gun: THREE.Vector3; lands: THREE.Vector3 } | null = null;
  /** Balls fired since the cannons were called. */
  private volleyBalls = 0;
  private readonly at = new THREE.Vector3();
  private readonly wave: THREE.Mesh;
  /** The squall's line: a dark band of ruffled water across the course, rain falling over it. */
  private readonly squall: THREE.Mesh;
  private sky: Sky | null = null;
  private time = 0;
  private readonly dummy = new THREE.Object3D();
  /** Strikes and shots that have landed, so each is struck once: a key of its place. */
  private readonly landed = new Set<string>();
  /** What landed since it was last asked, for the sound: lightning and shots, and shots fired. */
  heard = { strikes: 0, shots: 0, fired: 0 };
  private readonly fired = new Set<string>();

  /** The middle of the lake across, for which way a battery on its shore faces. */
  private readonly middle: number;

  /** Where a gun stands and which way it faces, given: on a river's bank, towards the river. Without it a gun is afloat on the water's level. */
  private readonly ground: { height: (x: number, z: number) => number; yaw: (x: number, z: number) => number; size: number } | null;

  constructor(scene: THREE.Scene, water: number, middle: number, ground: { height: (x: number, z: number) => number; yaw: (x: number, z: number) => number; size: number } | null = null) {
    this.water = water;
    this.ground = ground;
    this.middle = middle;
    scene.add(this.group);
    const flat = (radius: number, material: THREE.Material, lift: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = water + lift;
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    };
    this.storm = flat(1, softDisc(new THREE.Color(0x1d2433), 0.35, 1), 0.12);
    this.calm = flat(1, softDisc(new THREE.Color(0xe8f4f6), 0.3, 0.25), 0.1);
    this.squall = flat(1, softDisc(new THREE.Color(0x1a2230), 0.4, 1), 0.13);
    for (let k = 0; k < FOG_LAYERS; k++) {
      const layer = flat(1, softDisc(new THREE.Color(0xf2f2ee), 0.55, 1), TUNING.weather.fogLook.lift + k * TUNING.weather.fogLook.step);
      layer.rotation.z = k * 1.7;
      this.fog.push(layer);
    }
    // Rain: thin streaks falling through the storm, one draw.
    const streak = new THREE.PlaneGeometry(0.025, 0.9);
    this.rain = new THREE.InstancedMesh(streak, new THREE.MeshBasicMaterial({ color: 0xc8d4e4, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), RAIN);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.group.add(this.rain);
    this.rainAt = new Float32Array(RAIN * 3);
    for (let k = 0; k < RAIN; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      this.rainAt.set([Math.sin(a) * r, Math.random() * 9, Math.cos(a) * r], k * 3);
    }
    // A bolt: a jagged line from the cloud to the water, made again for each strike.
    this.bolt = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xfffbe6, transparent: true }));
    this.bolt.visible = false;
    this.group.add(this.bolt);
    this.flash = flat(1.6, new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, depthWrite: false }), 0.15);
    this.wave = crest();
    this.group.add(this.wave);
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xe8e4dc, transparent: true, opacity: 0.8, depthWrite: false }), SMOKE);
    this.smoke.frustumCulled = false;
    this.smoke.count = 0;
    this.group.add(this.smoke);
    for (let k = 0; k < SMOKE; k++) this.puffs[k * 9 + 7] = -1;
  }

  /** A puff of smoke at x, y, z, drifting by vx, vy, vz, lasting `life` and growing to `size`. */
  private puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number): void {
    this.puffs.set([x, y, z, vx, vy, vz, this.time, life, size], this.puffNext * 9);
    this.puffNext = (this.puffNext + 1) % SMOKE;
  }

  /** Where the first ball of a volley is fired from and where it lands, while its shot is up; else null. */
  focus(): { gun: THREE.Vector3; lands: THREE.Vector3 } | null {
    return this.follow ? { gun: this.follow.gun, lands: this.follow.lands } : null;
  }

  setSky(sky: Sky | undefined): void {
    this.sky = sky ?? null;
  }

  /** A ring on the water where something will land, pulsing faster as it comes. */
  private mark(k: number): THREE.Mesh {
    while (this.marks.length <= k) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 3;
      this.group.add(ring);
      this.marks.push(ring);
    }
    return this.marks[k];
  }

  private ball(k: number): THREE.Mesh {
    while (this.balls.length <= k) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.5, metalness: 0.4 }));
      ball.castShadow = true;
      this.group.add(ball);
      this.balls.push(ball);
    }
    return this.balls[k];
  }

  private splash(k: number): THREE.Mesh {
    while (this.splashes.length <= k) {
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      this.group.add(column);
      this.splashes.push(column);
    }
    return this.splashes[k];
  }

  /** A cannon at the water's edge: a barrel on a block, pointed at the water. Lit and solid. */
  private gun(k: number): THREE.Group {
    while (this.guns.length <= k) {
      const g = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.8 });
      const iron = new THREE.MeshStandardMaterial({ color: 0x33363a, roughness: 0.45, metalness: 0.6 });
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 1.1), wood);
      block.position.y = 0.18;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.4, 16), iron);
      barrel.rotation.x = Math.PI / 2 - 0.25;
      barrel.position.set(0, 0.55, 0.15);
      const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 16), iron);
      muzzle.position.set(0, 0.72, 0.82);
      muzzle.rotation.x = -0.25;
      // A raft of planks under it, for a battery afloat on open water.
      const raft = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.9), wood);
      raft.position.y = 0.02;
      for (const part of [raft, block, barrel, muzzle]) {
        part.castShadow = true;
        part.receiveShadow = true;
        g.add(part);
      }
      // The flash out of the muzzle: unlit, there for a moment when it fires.
      const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshBasicMaterial({ color: 0xffd36b }));
      flash.position.set(0, 0.78, 1.05);
      flash.visible = false;
      g.add(flash);
      this.flashes.push(flash);
      g.visible = false;
      this.group.add(g);
      this.guns.push(g);
    }
    return this.guns[k];
  }

  /** Strike: a jagged bolt from high over the place down to the water, and a flash on it. */
  private strike(x: number, z: number): void {
    const points: number[] = [];
    let px = x + (Math.random() - 0.5) * 2;
    let pz = z + (Math.random() - 0.5) * 2;
    let py = this.water + 14;
    const steps = 9;
    for (let k = 0; k < steps; k++) {
      const ny = this.water + 14 * (1 - (k + 1) / steps);
      const nx = k === steps - 1 ? x : x + (px - x) * 0.5 + (Math.random() - 0.5) * 1.4;
      const nz = k === steps - 1 ? z : z + (pz - z) * 0.5 + (Math.random() - 0.5) * 1.4;
      points.push(px, py, pz, nx, ny, nz);
      px = nx;
      py = ny;
      pz = nz;
    }
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.BufferGeometry();
    this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.boltLeft = BOLT_SECONDS;
    this.flash.position.set(x, this.water + 0.15, z);
  }

  tick(dt: number, height: (x: number, z: number) => number, eye?: THREE.Vector3): void {
    this.time += dt;
    // Smoke and spray close to the camera are thinned away: low behind the boats, the race
    // camera passed through a shot's trail and splash, and for a moment they were all there was.
    const G0 = TUNING.weather.cannonLook;
    const clear = (x: number, y: number, z: number): number => {
      if (!eye) return 1;
      const d = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      const t = Math.max(0, Math.min(1, (d - G0.clearNear) / (G0.clearFar - G0.clearNear)));
      return t * t * (3 - 2 * t);
    };
    const sky = this.sky;
    const set = (mesh: THREE.Mesh, cell: [number, number, number, number] | null, full: number, announced: number): void => {
      mesh.visible = cell !== null;
      if (!cell) return;
      mesh.position.x = cell[0];
      mesh.position.z = cell[1];
      mesh.scale.setScalar(cell[2]);
      const m = mesh.material as THREE.ShaderMaterial;
      m.uniforms.strength.value += ((cell[3] > 0 ? full : announced) - m.uniforms.strength.value) * Math.min(1, dt * 2);
      m.uniforms.time.value = this.time;
    };
    set(this.storm, sky?.storm ?? null, 0.5, 0.22);
    // The wave: rising behind the last boat while it is announced, running along the course once it acts.
    const wave = sky?.wave ?? null;
    this.wave.visible = wave !== null;
    if (wave) {
      const [length, depth, high] = TUNING.weather.waveLook;
      const m = this.wave.material as THREE.ShaderMaterial;
      const target = wave[3] > 0 ? 1 : 0.75;
      m.uniforms.strength.value += (target - m.uniforms.strength.value) * Math.min(1, dt * 2);
      // As high as the simulation says it stands: afloat, the boats ride it (`crestHeight`).
      m.uniforms.high.value = wave[4];
      m.uniforms.time.value = this.time;
      // Lying flat on the water, its length across the course and its face (+y of the plane) the way it runs.
      this.wave.position.set(wave[0] - Math.sin(wave[2]) * depth * 0.2, this.water + 0.05, wave[1] - Math.cos(wave[2]) * depth * 0.2);
      this.wave.rotation.set(-Math.PI / 2, 0, wave[2] + Math.PI, 'YXZ');
      this.wave.scale.set(length, depth, 1);
    } else (this.wave.material as THREE.ShaderMaterial).uniforms.strength.value = 0;
    set(this.calm, sky?.calm ?? null, 0.55, 0.25);
    this.fog.forEach((layer, k) => {
      const f = sky?.fog ?? null;
      const look = TUNING.weather.fogLook;
      set(layer, f ? [f[0] + Math.sin(this.time * 0.2 + k) * 1.5, f[1] + Math.cos(this.time * 0.17 + k * 2) * 1.5, f[2] * (1 - k * 0.08), 1] : null, f ? f[3] * look.opacity * (1 - k * look.thin) : 0, 0);
    });
    // The squall: an ellipse of dark water lying across the course, darker once it acts.
    const squall = sky?.squall ?? null;
    const [across, deep] = TUNING.weather.squallLook;
    if (squall) {
      set(this.squall, [squall[0], squall[1], 1, squall[3]], 0.6, 0.3);
      this.squall.rotation.set(-Math.PI / 2, 0, squall[2], 'YXZ');
      this.squall.scale.set(across / 2, deep / 2, 1);
    } else this.squall.visible = false;
    // Rain in the storm or over the squall's line while it acts, falling and wrapping round.
    const storm = sky?.storm ?? null;
    const raining = storm !== null && storm[3] > 0 ? storm : squall !== null && squall[3] > 0 ? squall : null;
    this.rain.visible = raining !== null;
    if (raining) {
      // Spread over the storm's disc, or over the squall's band: across the course and along it.
      const [sx, sz] = raining === storm ? [raining[2], raining[2]] : [across / 2, deep / 2];
      const turn = raining === storm ? 0 : raining[2];
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      for (let k = 0; k < RAIN; k++) {
        let y = this.rainAt[k * 3 + 1] - dt * 14;
        if (y < 0) y += 9;
        this.rainAt[k * 3 + 1] = y;
        const a = this.rainAt[k * 3] * sx;
        const b = this.rainAt[k * 3 + 2] * sz;
        this.dummy.position.set(raining[0] + a * c + b * s, this.water + y, raining[1] - a * s + b * c);
        this.dummy.rotation.set(0, (k * 0.37) % Math.PI, 0.12);
        this.dummy.updateMatrix();
        this.rain.setMatrixAt(k, this.dummy.matrix);
      }
      this.rain.instanceMatrix.needsUpdate = true;
    }
    // The cannons beside the course, facing it, each kicking back when it fires.
    const guns = sky?.cannons ?? [];
    if (guns.length === 0) this.volleyBalls = 0;
    for (let c = 0; c < Math.max(this.guns.length, guns.length / 2); c++) {
      const gun = this.gun(c);
      gun.visible = c * 2 < guns.length;
      if (!gun.visible) continue;
      const [x, z] = [guns[c * 2], guns[c * 2 + 1]];
      // Afloat on its raft, facing the course, and big enough to read from high up.
      // Towards the other battery, across the course; one alone faces the middle of the lake.
      const o = (c ^ 1) * 2;
      const yaw = this.ground ? this.ground.yaw(x, z) : o + 1 < guns.length ? Math.atan2(guns[o] - x, guns[o + 1] - z) : x < this.middle ? Math.PI / 2 : -Math.PI / 2;
      this.kick[c] = Math.max(0, (this.kick[c] ?? 0) - dt * 2.5);
      const back = G.recoil * (this.ground?.size ?? TUNING.weather.cannonSize) * this.kick[c] * this.kick[c];
      gun.position.set(x - Math.sin(yaw) * back, this.ground ? this.ground.height(x, z) : this.water + 0.05, z - Math.cos(yaw) * back);
      gun.scale.setScalar((this.ground?.size ?? TUNING.weather.cannonSize));
      gun.rotation.y = yaw;
      gun.updateMatrixWorld();
      const flash = this.flashes[c];
      if (flash) {
        flash.visible = this.kick[c] > 0.8;
        flash.scale.setScalar(0.5 + (1 - this.kick[c]) * 4);
      }
    }
    // Marks where lightning and shots will land, and what happens when they do.
    let mk = 0;
    let shown = 0;
    let splashing = 0;
    const falls = (list: number[], shot: boolean): void => {
      for (let k = 0; k < list.length; k += 3) {
        const [x, z, phase] = [list[k], list[k + 1], list[k + 2]];
        const key = `${shot ? 's' : 'l'}${x.toFixed(2)},${z.toFixed(2)}`;
        const y = this.water + height(x, z);
        if (phase < 1) {
          const ring = this.mark(mk++);
          ring.visible = true;
          ring.position.set(x, y + 0.14, z);
          const pulse = 1 + 0.15 * Math.sin(this.time * (8 + phase * 16));
          ring.scale.setScalar((shot ? 1.6 : 1.3) * pulse);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.45 * phase;
          const firing = shot && !this.fired.has(key);
          if (firing) {
            this.fired.add(key);
            this.heard.fired++;
          }
          if (shot && sky && sky.cannons.length >= 2) {
            // The ball: from the nearer battery's muzzle, along an arc that lands when the shot does.
            let best = 0;
            for (let c = 2; c < sky.cannons.length; c += 2) if (Math.hypot(sky.cannons[c] - x, sky.cannons[c + 1] - z) < Math.hypot(sky.cannons[best] - x, sky.cannons[best + 1] - z)) best = c;
            const gun = this.gun(best / 2);
            const muzzle = gun.localToWorld(this.at.set(0, 0.74, 0.95));
            const [cx, cy, cz] = [muzzle.x, muzzle.y, muzzle.z];
            if (firing) {
              // The gun kicks, flashes and throws out a cloud of smoke towards the water, which
              // rises and drifts: seen over the edge of the picture when the battery is not.
              this.kick[best / 2] = 1;
              const [fx, fz] = [Math.sin(gun.rotation.y), Math.cos(gun.rotation.y)];
              for (let p = 0; p < G.puffs; p++) {
                const ahead = 1.6 + Math.random();
                const spread = (p / Math.max(1, G.puffs - 1) - 0.5) * 1.2 + (Math.random() - 0.5) * 0.4;
                this.puff(cx, cy, cz, fx * ahead - fz * spread, 0.5 + Math.random() * 0.8, fz * ahead + fx * spread, G.smokeSeconds * (0.7 + Math.random() * 0.5), G.smokeSize * (0.7 + Math.random() * 0.6));
              }
              // The first `followed` balls of a volley are seen from over the first one's battery.
              if (this.volleyBalls === 0) this.follow = { key, gun: new THREE.Vector3(cx, cy, cz), lands: new THREE.Vector3(x, y, z) };
              else if (this.follow && this.volleyBalls < G.followed) this.follow.key = key;
              this.volleyBalls++;
            }
            const ball = this.ball(shown);
            ball.visible = true;
            ball.position.set(cx + (x - cx) * phase, cy + (y - cy) * phase + Math.sin(phase * Math.PI) * 6, cz + (z - cz) * phase);
            // A puff left behind it as it flies: a line in the sky back to where it came from.
            this.trailed[shown] = (this.trailed[shown] ?? 0) + dt;
            if (this.trailed[shown] >= G.trailEvery) {
              this.trailed[shown] = 0;
              this.puff(ball.position.x, ball.position.y, ball.position.z, 0, 0.15, 0, G.trailSeconds, G.trailSize);
            }
            shown++;
          }
        } else if (!this.landed.has(key)) {
          this.landed.add(key);
          if (shot) this.heard.shots++;
          else {
            this.heard.strikes++;
            this.strike(x, z);
          }
        }
        if (shot && phase >= 1) {
          // The splash: a column of white that rises and falls away.
          const s = this.splash(splashing++);
          const age = Math.min(1, (phase - 1) * 0.9);
          const near = clear(x, y + 0.8, z);
          s.visible = age < 1 && near > 0.01;
          s.position.set(x, y + (1.6 * Math.sin(age * Math.PI)) / 2, z);
          const wide = G.splashSize * (1 + age * G.splashGrow);
          s.scale.set(wide, Math.max(0.01, 1.6 * Math.sin(age * Math.PI)), wide);
          (s.material as THREE.MeshBasicMaterial).opacity = G.splashOpacity * (1 - age) * near;
        }
      }
    };
    falls(sky?.strikes ?? [], false);
    falls(sky?.shots ?? [], true);
    if (this.follow) {
      // The shot stays up until the last ball it follows has splashed, or is gone.
      const list = sky?.shots ?? [];
      let phase = -1;
      for (let k = 0; k < list.length; k += 3) if (`s${list[k].toFixed(2)},${list[k + 1].toFixed(2)}` === this.follow.key) phase = list[k + 2];
      if (phase < 0 || phase > 1 + G.held) this.follow = null;
    }
    // The smoke: each puff grows quickly, drifts and slows, and shrinks away at the end of its life.
    let lit = 0;
    for (let k = 0; k < SMOKE; k++) {
      const o = k * 9;
      const life = this.puffs[o + 7];
      if (life <= 0) continue;
      // Its birth is kept to a float's precision, so it can read a hair after now in its first frame.
      const age = Math.max(0, (this.time - this.puffs[o + 6]) / life);
      if (age >= 1) {
        this.puffs[o + 7] = -1;
        continue;
      }
      const slow = 1 - Math.exp(-age * 3);
      const t = age * life;
      this.dummy.position.set(this.puffs[o] + this.puffs[o + 3] * slow * life / 3 + Math.sin(this.time * 0.6) * 0.1 * t, this.puffs[o + 1] + this.puffs[o + 4] * t, this.puffs[o + 2] + this.puffs[o + 5] * slow * life / 3);
      this.dummy.rotation.set(k, k * 2.1, 0);
      const away = clear(this.dummy.position.x, this.dummy.position.y, this.dummy.position.z);
      if (away <= 0.01) continue;
      this.dummy.scale.setScalar(this.puffs[o + 8] * Math.min(1, age * 8 + 0.3) * (1 + age * 1.5) * (1 - age * age) * away);
      this.dummy.updateMatrix();
      this.smoke.setMatrixAt(lit++, this.dummy.matrix);
    }
    this.smoke.count = lit;
    this.smoke.instanceMatrix.needsUpdate = true;
    for (let k = mk; k < this.marks.length; k++) this.marks[k].visible = false;
    for (let k = shown; k < this.balls.length; k++) this.balls[k].visible = false;
    for (let k = splashing; k < this.splashes.length; k++) this.splashes[k].visible = false;
    // Forget what has gone: a new strike at the same place is a new one.
    if (!sky || (sky.strikes.length === 0 && sky.shots.length === 0)) {
      this.landed.clear();
      this.fired.clear();
    }
    this.boltLeft -= dt;
    this.bolt.visible = this.boltLeft > 0;
    this.flash.visible = this.boltLeft > -0.1;
    (this.bolt.material as THREE.LineBasicMaterial).opacity = Math.max(0, this.boltLeft / BOLT_SECONDS);
    (this.flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (this.boltLeft + 0.1) / (BOLT_SECONDS + 0.1)) * 0.8;
  }
}

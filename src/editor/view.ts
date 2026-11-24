import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Laid } from '../core/course-data.ts';
import { seatAt, standRows } from '../core/stands.ts';
import type { Sample, Track } from '../core/track.ts';
import { TUNING } from '../core/tuning.ts';

/**
 * The editor's picture of a course: the same collision surface the Stage draws, with nothing
 * racing on it, a camera to fly round it, and the selected piece lit. It is rebuilt whole on
 * every edit; a course builds in under ten milliseconds.
 */
export class EditorView {
  /** Called with the index of the piece under a click. */
  onPick: (piece: number) => void = () => {};

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 600);
  private readonly controls: OrbitControls;
  private content = new THREE.Group();
  private highlight: THREE.Mesh | null = null;
  private surface: THREE.Mesh | null = null;
  private laid: Laid | null = null;
  /** Moving pieces that run on the race clock, to show them moving. */
  private moving: { group: THREE.Group; pose: Track['movers'][number]['pose'] }[] = [];
  private readonly labels: HTMLElement;
  private tags: { el: HTMLElement; at: THREE.Vector3 }[] = [];
  private framed = false;

  constructor(canvas: HTMLCanvasElement, labels: HTMLElement) {
    this.labels = labels;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.background = new THREE.Color(0xf3e9d8);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb89b72, 1.5));
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.2);
    sun.position.set(6, 14, -4);
    this.scene.add(sun);
    this.scene.add(this.content);
    this.camera.position.set(30, 45, -20);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 20, 20);

    // A click that was not a drag picks the piece under it.
    let down: [number, number] | null = null;
    canvas.addEventListener('pointerdown', (e) => {
      down = [e.clientX, e.clientY];
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
      const piece = this.pieceAt(e.clientX, e.clientY);
      if (piece >= 0) this.onPick(piece);
    });

    const start = performance.now();
    const frame = (): void => {
      const t = (performance.now() - start) / 1000;
      for (const m of this.moving) {
        const p = m.pose(t);
        m.group.position.set(p.pos[0], p.pos[1], p.pos[2]);
        m.group.quaternion.set(p.rot[0], p.rot[1], p.rot[2], p.rot[3]);
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.placeTags();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Draw a course as laid. `names` labels each piece that has track of its own. */
  show(laid: Laid, names: string[], selected: number): void {
    this.laid = laid;
    const track = laid.track;
    this.scene.remove(this.content);
    this.content.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
      }
    });
    this.content = new THREE.Group();
    this.scene.add(this.content);
    this.moving = [];
    this.highlight = null;

    const flat = (positions: ArrayLike<number>, indices: ArrayLike<number>, material: THREE.Material): THREE.Mesh => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from(positions), 3));
      g.setIndex(Array.from(indices));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, material);
      this.content.add(mesh);
      return mesh;
    };
    this.surface = flat(track.collider.positions, track.collider.indices, new THREE.MeshStandardMaterial({ color: 0xd9a86c, roughness: 0.75, side: THREE.DoubleSide, flatShading: true }));
    if (track.line) flat(track.line.strip.flat(), [0, 2, 1, 1, 2, 3], new THREE.MeshBasicMaterial({ color: 0x2c2118, side: THREE.DoubleSide }));
    for (const sheet of track.water) {
      flat(sheet.positions, sheet.indices, new THREE.MeshStandardMaterial({ color: 0x3aa0dc, roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    }
    const padPaint: Record<string, number> = { speed: 0xffd23f, felt: 0x3f7d4f, trampoline: 0xff5d8f, paint: 0x7b5cff };
    for (const pad of track.pads) flat(pad.corners.flat(), [0, 2, 1, 1, 2, 3], new THREE.MeshBasicMaterial({ color: padPaint[pad.kind], side: THREE.DoubleSide }));

    // Card markers: a pale line across the floor where armed cards fire.
    for (const remaining of track.markers) {
      const s = this.sampleAt(track.length - remaining);
      if (!s) continue;
      const lift = 0.03;
      const corner = (along: number, across: number): number[] => [0, 1, 2].map((k) => s.pos[k] + s.tan[k] * along + s.side[k] * across + s.nrm[k] * lift);
      flat([...corner(-0.07, -s.half), ...corner(-0.07, s.half), ...corner(0.07, -s.half), ...corner(0.07, s.half)], [0, 2, 1, 1, 2, 3], new THREE.MeshBasicMaterial({ color: 0xfff6d8, side: THREE.DoubleSide }));
    }

    if (track.pegs.length > 0) {
      const first = track.pegs[0];
      const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(first.radius, first.radius, first.halfHeight * 2, 14), new THREE.MeshStandardMaterial({ color: 0xc8553d, roughness: 0.6 }), track.pegs.length);
      const m = new THREE.Matrix4();
      track.pegs.forEach((peg, i) => posts.setMatrixAt(i, m.makeTranslation(peg.pos[0], peg.pos[1], peg.pos[2])));
      this.content.add(posts);
    }
    for (const gate of track.gates) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry((gate.half + 0.3) * 2, 1.2, 0.12), new THREE.MeshStandardMaterial({ color: 0x3d6fc8, roughness: 0.6 }));
      bar.position.set(gate.pos[0], gate.pos[1], gate.pos[2]);
      bar.rotation.y = gate.yaw;
      this.content.add(bar);
    }
    const paint: Record<string, number> = { spinner: 0x3d8f6a, pendulum: 0x7a4fb0, paddle: 0xe0a030, bucket: 0x3d6fc8 };
    for (const mover of track.movers) {
      const group = new THREE.Group();
      const material = new THREE.MeshStandardMaterial({ color: paint[mover.kind], roughness: 0.6 });
      for (const part of mover.parts) {
        const geometry =
          part.shape === 'box'
            ? new THREE.BoxGeometry(part.size[0] * 2, part.size[1] * 2, part.size[2] * 2)
            : part.shape === 'ball'
              ? new THREE.SphereGeometry(part.size[0], 20, 14)
              : new THREE.CylinderGeometry(part.size[0], part.size[0], part.size[1] * 2, 16);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(part.pos[0], part.pos[1], part.pos[2]);
        group.add(mesh);
      }
      const rest = mover.pose(0);
      group.position.set(rest.pos[0], rest.pos[1], rest.pos[2]);
      group.quaternion.set(rest.rot[0], rest.rot[1], rest.rot[2], rest.rot[3]);
      this.content.add(group);
      if (!mover.trigger) this.moving.push({ group, pose: mover.pose });
    }

    // The stands for a full field, see-through: a course must not run through where they go.
    if (track.stand) {
      const stand = track.stand;
      const rows = standRows(300);
      const a = seatAt(stand, 0);
      const wide = TUNING.standColumns * TUNING.standPitch + 0.3;
      const deep = rows * TUNING.standDepth;
      const tall = rows * TUNING.standRise + 0.6;
      const box = new THREE.Mesh(new THREE.BoxGeometry(wide, tall, deep), new THREE.MeshStandardMaterial({ color: 0xb98a54, transparent: true, opacity: 0.35, depthWrite: false }));
      box.position.set(a[0] + (stand.back[0] * deep) / 2, a[1] + tall / 2 - 0.6, a[2] + (stand.back[2] * deep) / 2);
      box.rotation.y = Math.atan2(stand.across[2], stand.across[0]) * -1;
      this.content.add(box);
    }

    // The floor the playset stands on; anything that reaches it is off the course.
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x9db8a4, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = track.killY;
    this.content.add(rug);

    // A tag over each piece that has track of its own.
    this.labels.replaceChildren();
    this.tags = [];
    laid.spans.forEach(([from, to], i) => {
      if (to - from < 0.5) return;
      const s = this.sampleAt((from + to) / 2);
      if (!s) return;
      const el = document.createElement('button');
      el.className = 'tag';
      el.textContent = names[i];
      el.addEventListener('click', () => this.onPick(i));
      this.labels.append(el);
      this.tags.push({ el, at: new THREE.Vector3(s.pos[0] + s.nrm[0] * 0.9, s.pos[1] + s.nrm[1] * 0.9, s.pos[2] + s.nrm[2] * 0.9) });
    });

    this.select(selected);
    if (!this.framed) {
      this.framed = true;
      this.fit();
    }
  }

  /** Light the selected piece: a strip over its stretch of floor, or over the pen for a piece with none. */
  select(piece: number): void {
    if (this.highlight) {
      this.content.remove(this.highlight);
      this.highlight.geometry.dispose();
      this.highlight = null;
    }
    this.tags.forEach((t, k) => t.el.classList.toggle('on', this.tagPiece(k) === piece));
    const stretch = this.stretch(piece);
    if (stretch.length < 2) return;
    const positions: number[] = [];
    const indices: number[] = [];
    stretch.forEach((s, i) => {
      for (const across of [-s.half, s.half]) positions.push(s.pos[0] + s.side[0] * across + s.nrm[0] * 0.05, s.pos[1] + s.side[1] * across + s.nrm[1] * 0.05, s.pos[2] + s.side[2] * across + s.nrm[2] * 0.05);
      if (i > 0) indices.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    this.highlight = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    this.highlight.renderOrder = 2;
    this.content.add(this.highlight);
  }

  /** Bring the whole course into view, or one piece of it. */
  fit(piece = -1): void {
    if (!this.laid) return;
    const samples = piece >= 0 ? this.stretch(piece) : this.laid.track.samples;
    if (samples.length === 0) return;
    const box = new THREE.Box3();
    for (const s of samples) box.expandByPoint(new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]));
    const centre = box.getCenter(new THREE.Vector3());
    const reach = Math.max(6, box.getSize(new THREE.Vector3()).length() * 0.5);
    // Keep the way the camera is looking; move it in or out along that.
    const away = this.camera.position.clone().sub(this.controls.target).normalize();
    this.controls.target.copy(centre);
    this.camera.position.copy(centre).addScaledVector(away, reach * 1.9);
  }

  /** The samples of a piece's stretch of track. A piece with none gets a short stretch at the pen. */
  private stretch(piece: number): Sample[] {
    const laid = this.laid;
    if (!laid || piece < 0 || piece >= laid.spans.length) return [];
    let [from, to] = laid.spans[piece];
    if (to - from < 0.5) [from, to] = [from - 0.4, from + 0.4];
    const length = laid.track.length;
    return laid.track.samples.filter((s) => {
      const d = length - s.remaining;
      return d >= from - 1e-6 && d <= to + 1e-6;
    });
  }

  private sampleAt(distance: number): Sample | null {
    const track = this.laid?.track;
    if (!track) return null;
    let best: Sample | null = null;
    let least = Infinity;
    for (const s of track.samples) {
      const off = Math.abs(track.length - s.remaining - distance);
      if (off < least) {
        least = off;
        best = s;
      }
    }
    return best;
  }

  /** Which piece the k-th tag belongs to: tags are only made for pieces with track of their own. */
  private tagPiece(k: number): number {
    if (!this.laid) return -1;
    let n = -1;
    for (let i = 0; i < this.laid.spans.length; i++) {
      if (this.laid.spans[i][1] - this.laid.spans[i][0] < 0.5) continue;
      if (++n === k) return i;
    }
    return -1;
  }

  private pieceAt(x: number, y: number): number {
    if (!this.laid || !this.surface) return -1;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1), this.camera);
    const hit = ray.intersectObject(this.surface)[0];
    if (!hit) return -1;
    const track = this.laid.track;
    let nearest = -1;
    let least = Infinity;
    for (const i of track.near([hit.point.x, hit.point.y, hit.point.z])) {
      const s = track.samples[i];
      const off = Math.hypot(s.pos[0] - hit.point.x, s.pos[1] - hit.point.y, s.pos[2] - hit.point.z);
      if (off < least) {
        least = off;
        nearest = i;
      }
    }
    if (nearest < 0) return -1;
    const d = track.length - track.samples[nearest].remaining;
    // The last piece whose stretch holds this distance and has track of its own.
    let found = -1;
    this.laid.spans.forEach(([from, to], i) => {
      if (to - from >= 0.5 && d >= from && d <= to) found = i;
    });
    return found;
  }

  private placeTags(): void {
    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    const p = new THREE.Vector3();
    for (const tag of this.tags) {
      p.copy(tag.at).project(this.camera);
      const seen = p.z > -1 && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05;
      tag.el.hidden = !seen;
      if (seen) tag.el.style.transform = `translate(-50%, -50%) translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px)`;
    }
  }
}

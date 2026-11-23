import * as THREE from 'three';
import { PRNG } from '../core/rng.ts';
import type { Track } from '../core/track.ts';
import { TUNING } from '../core/tuning.ts';

/** Draws a race: one instanced mesh for the field, the track's collision surface as the track. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  /** What the GPU driver calls itself, and whether it is a software renderer. */
  readonly gpu: { name: string; software: boolean };
  contextLost = false;

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 400);
  private readonly marbles: THREE.InstancedMesh;
  private readonly count: number;
  private readonly look = new THREE.Vector3();
  private readonly dummy = new THREE.Object3D();
  private readonly qa = new THREE.Quaternion();
  private readonly qb = new THREE.Quaternion();
  private readonly gates: THREE.Mesh[] = [];

  constructor(canvas: HTMLCanvasElement, track: Track, count: number, seed: string) {
    this.count = count;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    this.gpu = { name, software: /swiftshader|llvmpipe|software|basic render/i.test(name) };
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    this.scene.background = new THREE.Color(0xf3e9d8);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb89b72, 1.5));
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.2);
    sun.position.set(6, 14, -4);
    this.scene.add(sun);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(track.collider.positions, 3));
    geometry.setIndex(track.collider.indices);
    geometry.computeVertexNormals();
    const wood = new THREE.MeshStandardMaterial({ color: 0xd9a86c, roughness: 0.75, side: THREE.DoubleSide, flatShading: true });
    this.scene.add(new THREE.Mesh(geometry, wood));

    // The floor the playset stands on; anything that reaches it is off the course.
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x9db8a4, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = track.killY;
    this.scene.add(rug);

    this.marbles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(TUNING.marbleRadius, 20, 14),
      new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.05 }),
      count,
    );
    this.marbles.frustumCulled = false;
    const rng = new PRNG(`${seed}-colours`);
    const colour = new THREE.Color();
    for (let i = 0; i < count; i++) {
      colour.setHSL(rng.next(), 0.75, 0.45 + rng.next() * 0.2);
      this.marbles.setColorAt(i, colour);
    }
    this.scene.add(this.marbles);

    if (track.pegs.length > 0) {
      const first = track.pegs[0];
      const posts = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(first.radius, first.radius, first.halfHeight * 2, 14),
        new THREE.MeshStandardMaterial({ color: 0xc8553d, roughness: 0.6 }),
        track.pegs.length,
      );
      track.pegs.forEach((peg, i) => {
        this.dummy.position.set(peg.pos[0], peg.pos[1], peg.pos[2]);
        this.dummy.quaternion.identity();
        this.dummy.updateMatrix();
        posts.setMatrixAt(i, this.dummy.matrix);
      });
      this.scene.add(posts);
    }
    for (const gate of track.gates) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry((gate.half + 0.3) * 2, 1.2, 0.12), new THREE.MeshStandardMaterial({ color: 0x3d6fc8, roughness: 0.6 }));
      bar.position.set(gate.pos[0], gate.pos[1], gate.pos[2]);
      bar.rotation.y = gate.yaw;
      this.scene.add(bar);
      this.gates.push(bar);
    }

    const s = track.spawn.origin;
    this.look.set(s[0], s[1], s[2]);
    this.camera.position.set(s[0] + 8, s[1] + 7, s[2] + 9);
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Show each gate's bar while it is down. */
  setGates(open: boolean[]): void {
    this.gates.forEach((bar, i) => {
      bar.visible = !open[i];
    });
  }

  /** Draw a moment `alpha` of the way from the previous tick to the latest one. */
  draw(prevP: Float32Array, prevR: Float32Array, currP: Float32Array, currR: Float32Array, alpha: number, leaders: number[], dt: number): void {
    const d = this.dummy;
    for (let i = 0; i < this.count; i++) {
      const p = i * 3;
      const q = i * 4;
      d.position.set(
        prevP[p] + (currP[p] - prevP[p]) * alpha,
        prevP[p + 1] + (currP[p + 1] - prevP[p + 1]) * alpha,
        prevP[p + 2] + (currP[p + 2] - prevP[p + 2]) * alpha,
      );
      this.qa.set(prevR[q], prevR[q + 1], prevR[q + 2], prevR[q + 3]);
      this.qb.set(currR[q], currR[q + 1], currR[q + 2], currR[q + 3]);
      d.quaternion.slerpQuaternions(this.qa, this.qb, alpha);
      d.updateMatrix();
      this.marbles.setMatrixAt(i, d.matrix);
    }
    this.marbles.instanceMatrix.needsUpdate = true;

    if (leaders.length > 0) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (const i of leaders) {
        x += currP[i * 3];
        y += currP[i * 3 + 1];
        z += currP[i * 3 + 2];
      }
      const k = 1 - Math.exp(-dt * 2.5);
      this.look.lerp(new THREE.Vector3(x / leaders.length, y / leaders.length, z / leaders.length), k);
      // Ahead of the leaders and off to one side, looking back up the track at the field.
      this.camera.position.lerp(new THREE.Vector3(this.look.x + 8, this.look.y + 7, this.look.z + 9), k);
    }
    this.camera.lookAt(this.look);
    this.renderer.render(this.scene, this.camera);
  }
}

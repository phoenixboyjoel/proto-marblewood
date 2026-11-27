import * as THREE from 'three';
import { PATTERNS, PRESETS, randomLook, type MarbleLook, type Pattern } from './core/looks.ts';
import { PRNG, makeRandomSeedString } from './core/rng.ts';
import { TUNING } from './core/tuning.ts';
import { MarbleSkin } from './render/marble-look.ts';
import { loadLook, saveLook } from './yours.ts';

/**
 * The Your marble page: a visitor picks what their marble looks like, from a preset or by hand,
 * and it is kept in their browser (yours.ts). The races the front page starts put a marble with
 * that look in the field and mark it.
 *
 * Every word on the page is a working label: what a visitor reads is TODO(joel). The pattern
 * names are the ones in docs/design.md.
 */
const params = new URLSearchParams(location.search);
const home = params.get('look') === 'kit' ? './?look=kit' : './';
const WORDS: Record<Pattern, string> = {
  swirl: 'swirl',
  catseye: "cat's-eye",
  onionskin: 'onionskin',
  banded: 'banded',
  speckled: 'speckled',
  steelie: 'steelie',
  wood: 'wooden bead',
  clay: 'clay',
};
/** How many of its three colours a pattern shows, so the page offers no colour that does nothing. */
const COLOURS: Record<Pattern, number> = { swirl: 3, catseye: 3, onionskin: 3, banded: 3, speckled: 3, steelie: 1, wood: 2, clay: 1 };
/** Whether the two sliders do anything to a pattern. */
const SLIDERS: Record<Pattern, { twist: boolean; scale: boolean }> = {
  swirl: { twist: true, scale: true },
  catseye: { twist: true, scale: true },
  onionskin: { twist: true, scale: true },
  banded: { twist: true, scale: true },
  speckled: { twist: false, scale: true },
  steelie: { twist: false, scale: false },
  wood: { twist: true, scale: true },
  clay: { twist: false, scale: true },
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

let look: MarbleLook = loadLook();

// One marble, drawn as a race draws it, turning.
const SIZE = 300;
const canvas = el('canvas', { className: 'marble' });
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
// The race's light and its tone curve, so the marble here is the marble there.
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(TUNING.light.sky, TUNING.light.ground, TUNING.light.skyPower));
const sun = new THREE.DirectionalLight(TUNING.light.sun, TUNING.light.sunPower);
sun.position.set(6, 14, 8);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
camera.position.set(0, 0.5, 4.6);
camera.lookAt(0, 0, 0);
const skin = new MarbleSkin(1, 1, [64, 40]);
const marble = new THREE.InstancedMesh(skin.geometry, skin.material, 1);
marble.frustumCulled = false;
const pose = new THREE.Object3D();
scene.add(marble);
const draw = (turn: number): void => {
  pose.rotation.set(0.35 + turn * 0.23, turn, 0.2);
  pose.updateMatrix();
  marble.setMatrixAt(0, pose.matrix);
  marble.instanceMatrix.needsUpdate = true;
  renderer.render(scene, camera);
};

// A picture of each preset, taken with the same renderer before it is given to the big marble.
const THUMB = 96;
renderer.setPixelRatio(1);
renderer.setSize(THUMB, THUMB, false);
const presets = PRESETS.map((preset) => {
  const picture = el('canvas', { width: THUMB, height: THUMB });
  skin.set(0, preset.look);
  draw(0.6);
  picture.getContext('2d')?.drawImage(canvas, 0, 0);
  const button = el('button', { type: 'button', className: 'preset', title: preset.id }, picture);
  button.addEventListener('click', () => choose({ ...preset.look, colours: [...preset.look.colours] }));
  return { preset, button };
});
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(SIZE, SIZE, false);

const patterns = PATTERNS.map((pattern) => {
  const button = el('button', { type: 'button', className: 'pick' }, WORDS[pattern]);
  button.addEventListener('click', () => choose({ ...look, pattern }));
  return { pattern, button };
});
const colours = [0, 1, 2].map((k) => {
  const input = el('input', { type: 'color' });
  input.addEventListener('input', () => {
    const next: [string, string, string] = [...look.colours];
    next[k] = input.value;
    choose({ ...look, colours: next });
  });
  return input;
});
const slider = (key: 'twist' | 'scale', word: string): { row: HTMLLabelElement; input: HTMLInputElement } => {
  const input = el('input', { type: 'range', min: '0', max: '1', step: '0.01' });
  input.addEventListener('input', () => choose({ ...look, [key]: Number(input.value) }));
  return { row: el('label', { className: 'slide' }, el('span', {}, word), input), input };
};
const twist = slider('twist', 'twist');
const scale = slider('scale', 'fine');
const shuffle = el('button', { type: 'button', className: 'pick' }, 'Shuffle');
shuffle.addEventListener('click', () => choose(randomLook(new PRNG(makeRandomSeedString()))));

const same = (a: MarbleLook, b: MarbleLook): boolean => a.pattern === b.pattern && a.twist === b.twist && a.scale === b.scale && a.colours.every((c, k) => c.toLowerCase() === b.colours[k].toLowerCase());

/** Make this the look: on the marble, on the controls, and kept. */
function choose(next: MarbleLook): void {
  look = next;
  skin.set(0, look);
  saveLook(look);
  presets.forEach(({ preset, button }) => button.classList.toggle('on', same(preset.look, look)));
  patterns.forEach(({ pattern, button }) => button.classList.toggle('on', pattern === look.pattern));
  colours.forEach((input, k) => {
    input.value = look.colours[k];
    input.hidden = k >= COLOURS[look.pattern];
  });
  twist.input.value = String(look.twist);
  scale.input.value = String(look.scale);
  twist.row.hidden = !SLIDERS[look.pattern].twist;
  scale.row.hidden = !SLIDERS[look.pattern].scale;
}

const page = document.querySelector<HTMLElement>('#front')!;
document.querySelector<HTMLElement>('#stage')!.hidden = true;
document.documentElement.classList.add('front');
document.title = 'Your marble - Marblewood';
page.classList.add('locker');
page.append(
  el('a', { className: 'back', href: home }, '‹ Courses'),
  el('h1', {}, 'Your marble'),
  el('p', { className: 'lead' }, 'It races in every course you pick, with a ring round it.'),
  el(
    'div',
    { className: 'bench' },
    canvas,
    el(
      'div',
      { className: 'tools' },
      el('h2', {}, 'Presets'),
      el('div', { className: 'presets' }, ...presets.map((p) => p.button)),
      el('h2', {}, 'Make your own'),
      el('div', { className: 'picks' }, ...patterns.map((p) => p.button)),
      el('div', { className: 'paints' }, ...colours),
      twist.row,
      scale.row,
      el('div', { className: 'picks' }, shuffle, el('a', { className: 'pick go', href: home }, 'Race with it')),
    ),
  ),
);
page.hidden = false;
choose(look);

const began = performance.now();
const frame = (now: number): void => {
  draw(((now - began) / 1000) * 0.7);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// Debug hook, as on the Stage.
Object.assign(window, { game: { look: () => look, choose } });

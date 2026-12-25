import * as THREE from 'three';
import { SeaGeysers } from './geysers.ts';
import type { Sky } from '../core/weather.ts';
import { Fleet } from './boats.ts';
import { SeaSurface } from './sea.ts';
import { SeaWeather } from './weather.ts';
import { SeaMarks, swirlMaterial } from './marks.ts';
import { riverBattery, riverGeyser, riverKraken, riverWhirl } from '../core/river.ts';
import { SeaCreatures } from './creatures.ts';
import { Dock } from './dock.ts';
import { Wakes } from './wakes.ts';
import { buildSea, type SeaCourseData } from '../core/sea.ts';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EFFECT } from '../core/cards.ts';
import { PAINTED, fieldLooks, woodLook, type MarbleLook } from '../core/looks.ts';
import { seatAt, standRows } from '../core/stands.ts';
import type { FinishLine, Track } from '../core/track.ts';
import { TUNING } from '../core/tuning.ts';
import { KIT, PAINT, bollards, dress, fitted, made, paintedCourse, type Look } from './dressing.ts';
import { islandMesh } from './islands.ts';
import { MarbleSkin } from './marble-look.ts';
import { room } from './room.ts';
import { featureShots, helixes, type Helix, type Shot } from './shots.ts';
import { Solid } from './solid.ts';
import { grained } from './grain.ts';
import { Spray, riverSurface, waterSurface, waterTick } from './water.ts';

/**
 * Draws a race: one instanced mesh for the field, and the track's collision surface as the track,
 * painted and dressed as the Kenney kit (dressing.ts).
 */
/**
 * Where the race camera may stand: off to one of four sides of what it looks at and above it, and
 * the same four from twice as steep, all as far off. The first is where it stood before it could
 * change, and where every race opens. The steep ones are for a floor between tall walls: from
 * the low ones a wall hides whatever runs beside it, from any side.
 */
const SIDES: readonly (readonly [number, number, number])[] = [
  [8, 7, 9],
  [-8, 7, 9],
  [-8, 7, -9],
  [8, 7, -9],
  [4.6, 12, 5.2],
  [-4.6, 12, 5.2],
  [-4.6, 12, -5.2],
  [4.6, 12, -5.2],
];

/** The nearest anything is drawn to a camera. */
const NEAR = 0.1;

/** The first of the steep places in SIDES. */
const STEEP = 4;

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  /** What the GPU driver calls itself, and whether it is a software renderer. */
  readonly gpu: { name: string; software: boolean };
  contextLost = false;
  /**
   * How long each of the last frames took to draw, in milliseconds, when `timed` is on. The
   * graphics card is made to finish the frame before the clock is read, which a page does not
   * normally do and which costs something itself: it is for measuring, not for a race anyone is
   * watching. It says what a frame costs whether or not the window is in view, where the frame
   * rate says nothing: a page nobody is looking at is drawn a frame or two a second.
   */
  timed = false;
  /**
   * How many of the simulation's seconds go by in one real one (the pace: tuning's stageGravity).
   * The camera stands back by how fast the leaders go in the race's own time, as it was tuned,
   * and the water runs in it.
   */
  tempo = 1;
  /**
   * Afloat (`?float=1`), the sea's clock as the simulation has it, for the moment drawn: the sea
   * is drawn at it and not run on by the frame's time. Null for the sea's own clock.
   */
  seaClock: number | null = null;
  /** Afloat and racing: each boat is drawn as the simulation lies it on the water, with nothing added. */
  afloat = false;
  /** Whether the camera cuts to a showpiece's own shot when the race comes to it. Off, it stays with the leaders. */
  features = true;
  /** Whether the race camera changes side when the course hides the leaders from where it stands. Off, it keeps the one side. */
  sides = true;
  /** Whether the race camera stands nearer to a small field than to a pack. Off, it stands as far from twelve as from three hundred. */
  small = true;
  /** Whether the race camera, stood near a small field, keeps to its steep places. Off, it starts low and may stand in any of the eight. */
  steep = true;
  /** Whether a marble of a small field is drawn through whatever of the course hides it. */
  seeThrough = true;
  /** Whether the race camera leaves out of the picture what stands close in front of it. Off, a support it passes is drawn however much of the picture it takes. */
  cutaway = true;
  /** Whether the race camera, stood near a small field, stands in the middle of a helix while they go round it. Off, it stands beside them as anywhere else. */
  helixMiddle = true;
  /** Whether a showpiece's shot looks to see that it is showing the race. Off, a shot stands where it was worked out to and goes up whatever is in front of it. */
  looks = true;
  /**
   * How often the race camera was asked whether it could see the leaders, how often it could, how
   * often it moved to see them, and how often it looked for somewhere better and found nowhere.
   * And the same of the showpieces' shots: how often one that was up was asked what it showed
   * and how often that was the race; how often a shot waited to go up because it would have
   * shown none of it, and how often one was given up for showing none.
   */
  readonly views = { checks: 0, clear: 0, changes: 0, nowhere: 0, shots: { checks: 0, clear: 0, waited: 0, left: 0 } };
  /**
   * Where the looks that saw nothing were, for finding which stretch of a course hides the race:
   * how far round the course the first of those watched was each time the race camera could not
   * see them, and which place it stood in; and for each showpiece's shot, how often it was asked
   * and how often it was showing the race.
   */
  readonly unseen = { at: [] as number[], side: [] as number[], shots: {} as Record<string, [number, number]> };
  readonly drawTimes: number[] = [];
  /**
   * The same frames by the graphics card's own clock, where the browser has one: how long the
   * card worked on each, which the time above only bounds. A result comes a frame or more late.
   */
  readonly cardTimes: number[] = [];
  private cardClock: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null | undefined;
  private readonly cardAsked: WebGLQuery[] = [];

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 16 / 9, NEAR, 400);
  private readonly marbles: THREE.InstancedMesh;
  /** What each marble looks like: its pattern and colours (marble-look.ts). */
  private readonly skin: MarbleSkin;
  /**
   * The viewer's own marble, or -1: marked with a ring and a pointer that are drawn over
   * everything, so it can be found in a pack and behind a wall.
   */
  private yours = -1;
  private readonly yoursAt = new THREE.Vector3();
  /** Whether the camera goes with the viewer's own marble in place of the leaders. */
  private follow = false;
  /**
   * How the picture is taken. `race`: by the race camera and the showpieces' shots. `high`: from
   * high over the leaders and well back, with no cuts. `free`: from wherever the viewer has put
   * the camera by hand. Turned or brought nearer, it still goes along with the leaders, or the
   * race would be out of the picture in seconds; moved across, it stays where it was put, to
   * watch a place the field is coming to, until `rejoin`. Every race opens as it always has, and
   * the view is taken up after that.
   */
  view: 'race' | 'high' | 'free' = 'race';
  /** The final leg has been called (`src/caller.ts`): the race camera stands `cameraFinal` of its distance from the leaders. */
  finale = false;
  /** Cut to where the race camera wants to be on the next frame, rather than travel there: for the replay of a finish. */
  private cutting = false;
  /** The high view: what it looks at, and how far back it stands. 0 until it has stood somewhere. */
  private readonly highAt = new THREE.Vector3();
  private highBack = 0;
  /**
   * The free view: the hand's controls, made when first asked for; whether they have the camera
   * now; where the camera stood from what it looked at when they last had it, which it is given
   * back in the next race; and where the race camera was looking a frame ago.
   */
  private hand: OrbitControls | null = null;
  private handed = false;
  private readonly handFrom = new THREE.Vector3();
  private handSet = false;
  private readonly wentWith = new THREE.Vector3();
  /** Whether the hand has moved the free view across, and so left it standing where it is. */
  private parked = false;
  /** How many of the marbles are in the race being run. The rest are not drawn. */
  private active: number;
  /** Where each marble was last drawn. */
  private readonly drawn: Float32Array;
  /** Marbles pointed out for a while because their viewer asked (`!me`): the same ring and pointer. */
  private readonly pings: { group: THREE.Group; marble: number; until: number }[] = [];
  /** How far round the course the camera has gone while there is no race to watch. */
  private orbit = 0;
  private readonly marker = new THREE.Group();
  private readonly count: number;
  private readonly seed: string;
  private readonly look = new THREE.Vector3();
  /**
   * The camera's work. A race opens on the whole course, so a viewer sees how big it is, and
   * then goes to the leaders. From there it stands back by how fast they are going and how far
   * apart they are: close on a peg field or a hold, well back for a plunge, a jump or a loop.
   */
  private readonly whole = new THREE.Sphere();
  private readonly wholeFrom = new THREE.Vector3();
  private readonly leadersAt = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  /** When the first frame was drawn, by the clock on the wall: the opening is timed by that, not by frames. */
  private began = -1;
  private pace = 0;
  private back = 1;
  /** How far the race camera is leaving out what stands in front of it: nothing at 0, as while a race opens on the whole course. */
  private clip = 0;
  /** How small the field is, for the race camera: 1 for a small one, 0 for a pack. */
  private smallness = 0;
  /**
   * The course and the kit are not drawn on the camera's side of this: what stands close in
   * front of the race camera is left out of the picture. The marbles are drawn whatever it says.
   */
  private readonly cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6);
  /** How far in front of the camera the cut is now. 0 when nothing is being left out. */
  private cutAt = 0;
  /** How far under what it follows the race camera looks, in half-heights of the picture: for a small field only. */
  private lift = 0;
  /**
   * Where the race camera stands, going with the leaders, whether or not the picture is being
   * taken from there; and where the picture's camera is looking, which is not the leaders while
   * a showpiece's shot is up.
   */
  private readonly chase = new THREE.Vector3();
  private readonly sight = new THREE.Vector3();
  private readonly track: Track;
  private shots: Shot[] = [];
  private shot: Shot | null = null;
  private shotSince = 0;
  /** A shot that was held as long as one is, and is not to go up again this race. */
  private spent: Shot | null = null;
  /** What may stand between a camera and a marble: the course, and the kit stood round it. */
  private readonly solid = new Solid();
  private readonly rayTo = new THREE.Vector3();
  private readonly rayFrom = new THREE.Vector3();
  /** Where the race camera stands (which of SIDES), since when, and how long it has not been able to see the leaders. */
  private side = 0;
  private sideSince = 0;
  /** The course's helixes; the one whose middle the race camera is standing in; and one given up this race for showing nothing from there. */
  private helixes: Helix[] = [];
  private within: Helix | null = null;
  private helixOff: Helix | null = null;
  private hiddenFor = 0;
  private sightDue = 0;
  /** A camera to try a place with: what would be in the picture from there. */
  private readonly probe = new THREE.PerspectiveCamera();
  /** For the shot that is up: when it is next asked what it shows, and how long it has shown nothing of the race. */
  private shotDue = 0;
  private shotBlind = 0;
  /** A shot given up because it showed nothing of the race, and when: it is not tried again at once. */
  private gaveUp: Shot | null = null;
  private gaveUpAt = 0;
  /** Gates whose shot has been shown while they were shut. It is not shown again until the bar lifts. */
  private readonly waitedAt = new Set<Shot>();
  private readonly dummy = new THREE.Object3D();
  private readonly qa = new THREE.Quaternion();
  private readonly lifted = new THREE.Vector3();
  private readonly qb = new THREE.Quaternion();
  private readonly tint = new THREE.Color();
  private readonly gates: THREE.Mesh[] = [];
  private readonly movers: THREE.Group[] = [];
  /** The river's whirlpool, drawn from the race's word on it: turning (1) it forms, otherwise it fades. */
  private riverSwirl: { mesh: THREE.Mesh; time: { value: number }; shown: number; state: number } | null = null;
  /** The rafts in a raft race, made the first time any arrive. */
  private rafts: THREE.InstancedMesh | null = null;
  /** A regatta's boats, drawn as the toy sailboat (`boats.ts`), in place of the rafts' boxes. */
  private fleet: Fleet | null = null;
  /** How far over each boat is knocked (`setKnocked`). */
  private knocked: Uint8Array | null = null;
  private fleetAt = 0;
  /** The track's water as drawn, and in a regatta the open sea drawn in its place. */
  private readonly pools: THREE.Mesh[] = [];
  private sea: SeaSurface | null = null;
  private marks: SeaMarks | null = null;
  private geysers: SeaGeysers | null = null;
  /** A geyser's shot: where it stands and looks, which geyser it is, and those already seen this race. */
  private ventFrom: THREE.Vector3 | null = null;
  private ventAt = new THREE.Vector3();
  private ventOn = -1;
  private readonly ventsSeen = new Set<number>();
  /** When the first boat home was first seen, on the page's clock, for the winner's shot; -1 before. */
  private wonAt = -1;
  /** Each boat's geyser throws as last told, and when its toss began (page seconds; -1 none). */
  private tossCount = new Uint8Array(0);
  private landCount = new Uint8Array(0);
  /** On a boat river, until when the geyser's shot is held after its eruption: the boats it threw are still in the air. */
  /**
   * The river geyser's shot while it is up: where it stands, where it looks, when it went up, and
   * each boat it is following with that boat's landings when it was taken up; and when the last
   * one came down. Boats the race has just said are in the column wait in `newlyTossed`.
   */
  private riverToss: { from: THREE.Vector3; stood: THREE.Vector3; vent: THREE.Vector3; at: THREE.Vector3; since: number; boats: Map<number, number> } | null = null;
  private riverTossEnded = -Infinity;
  private newlyTossed: number[] = [];
  private landedAt = new Float64Array(0);
  private tossAt = new Float64Array(0);
  /** On a boat river, the boat each marble rides (the tick's `hullOf`); null where boat and marble are the same. */
  hullOf: Uint16Array | null = null;
  /** Where the winner's shot stands from the winner, set as it crosses. */
  private winFrom = new THREE.Vector3();
  /** Where the winner's shot is looking, eased after the winner. */
  private winAt = new THREE.Vector3();
  private weather: SeaWeather | null = null;
  /** On the river, the water's height under x, z where the cannons fire, for their shots. */
  private riverWater: ((x: number, z: number) => number) | null = null;
  /** Whether the river's race camera is on, and how far along the river it stands and looks. */
  private riverOn = false;
  private riverFrom = 0;
  private riverAhead = 0;
  /** How far the river's camera looks back towards the boats behind the leaders, so none is under the meter (`riverChase.tilt`). */
  private riverTilt = 0;
  /** How far across the river the race camera stands, eased (`riverChase.across`). */
  private riverAcross = 0;
  /** `?riverwater=0` keeps the course's water on the river. */
  riverWaterLook = true;
  /** `?rivercam=0` keeps the marbles' race camera on the river. */
  riverChase = true;
  /** On the river, the water's level where the kraken rises, which its drawing is measured from. */
  private riverLevel = 0;
  /** The rare set pieces at sea (`creatures.ts`). */
  private creatures: SeaCreatures | null = null;
  /** Where the cannons' shot stands for the volley, and the battery and the place it looks at. */
  private gunsFrom: THREE.Vector3 | null = null;
  private readonly gunsFor = new THREE.Vector3();
  private gunsAt = new THREE.Vector3();
  /** The lake's extent, for whether a place for a camera is over the water. */
  private readonly lakeBox = new THREE.Box3();
  /** Whether a set piece at sea has its own shot while it acts (`?pieces=0` keeps the race camera). */
  cameraPieces = true;
  /** Where the set piece's shot stands, chosen once when it goes up, and what it is looking at. */
  private pieceFrom: THREE.Vector3 | null = null;
  private readonly pieceFor = new THREE.Vector3();
  private pieceThrown = 0;
  /** On the river, how far back the kraken's shot has drawn and where it looks, eased (`fitMost` in `rareLook`). */
  private pieceScale = 1;
  private readonly pieceLook = new THREE.Vector3();
  private pieceFitted = false;
  /** The set piece's shot: where it stands from what it looks at, kept while it travels with a creature that swims. */
  private readonly pieceOff = new THREE.Vector3();
  /** How long the set piece's shot has been up, and has had no boat near what it looks at; and which piece it gave up on. */
  private pieceUp = 0;
  private pieceEmpty = 0;
  private pieceDone = '';
  /**
   * The race camera at sea stands low behind the boats, along the way they are going (`seaChase`,
   * `?seacam=0` for the old one, which stood at a corner over them and cut round behind).
   */
  seaChase = true;
  /** Which side the tower of the first ten stands on (`?tower=`): the sea's race camera keeps the boats off it. */
  tower: 'left' | 'right' | 'off' = 'right';
  /** Which way the leaders are going across the water, smoothed over a few seconds, for the sea's race camera. */
  private readonly seaDir = new THREE.Vector2(0, 1);
  private readonly seaLast = new THREE.Vector3();
  private seaLastSet = false;
  /** A shot that has just come down, eased out of at sea rather than cut from: where it stood, where it looked, and how much of it is left. */
  private readonly easeFrom = new THREE.Vector3();
  private readonly easeAt = new THREE.Vector3();
  private ease = 0;
  private wasShot = false;
  /** How far apart the boats the sea's race camera goes with are, smoothed. */
  private seaApart = 0;
  /**
   * The race camera at sea frames as many of the leaders as it can (`seaFit`): how far back it
   * stands for them and how far round it has swung from straight behind, both eased; which of
   * the leaders it is holding, and the middle of them; and when it last worked that out.
   */
  private seaBack = 0;
  private seaSwing = 0;
  private seaUp = 0;
  private seaHeld = 0;
  private readonly seaMid = new THREE.Vector3();
  private seaFitDue = 0;
  private seaWant = { back: 0, swing: 0, up: 0, held: 0 };
  /** How far to the right of the leaders the sea's race camera and its sight stand (`place`). */
  private readonly seaAside = new THREE.Vector3();
  private posts: THREE.Object3D | null = null;
  private wakes: Wakes | null = null;
  /** Where the race camera's boats were at its last look, and which way they are going, smoothed. */
  private readonly seaWas: [number, number] = [0, 0];
  private readonly seaGoing: [number, number] = [0, 0];
  private readonly seaHeight = (x: number, z: number): number => this.sea!.height(x, z);
  /** A see-through shell round each marble that has a card effect on it. */
  private readonly halos: THREE.InstancedMesh;
  /**
   * Each marble again, flat in its own colour, drawn only where something of the course stands in
   * front of it: a marble under a deck or behind a wall is seen through it. It is drawn after
   * the course and before the marbles, so one marble in front of another still hides it.
   */
  private readonly through: THREE.InstancedMesh;
  private effects: Uint8Array = new Uint8Array(0);
  /** How far under water each marble is, as the simulation last said, and whether it was a frame ago. */
  private wet: Uint8Array = new Uint8Array(0);
  private readonly wasWet: Uint8Array;
  private readonly wakeDue: Float32Array;
  private readonly spray: Spray | null;
  /** At sea, the splash of a boat a geyser tossed, coming down. */
  private splashes: Spray | null = null;
  /**
   * What the water did in the frame just drawn, for whoever makes the sound: marbles in it, how
   * many went in, and how fast the fastest of those was going.
   */
  readonly water = { wet: 0, splashes: 0, hardest: 0 };
  private readonly shown: Uint8Array;
  private readonly painted: Uint8Array;
  private readonly hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  private width = 1;
  private height = 1;
  /** Where the camera goes once nobody is left racing: in front of the stands. Null without stands. */
  private readonly standView: { look: THREE.Vector3; from: THREE.Vector3 } | null = null;
  /**
   * The photo finish: the field frozen at the moment the winner crossed, seen from straight
   * above the line. It is drawn on layer 1, which only the photo's camera sees, into a corner
   * of the same canvas, so whatever captures the Stage captures it.
   */
  private readonly line: FinishLine | null;
  private readonly photoMarbles: THREE.InstancedMesh;
  private readonly photoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  /** The sun, when it casts shadows, and which way it lies: towards it, and across and up as it sees the ground. */
  private sun: THREE.DirectionalLight | null = null;
  private readonly sunFrom = new THREE.Vector3();
  private readonly sunAcross = new THREE.Vector3();
  private readonly sunUp = new THREE.Vector3();
  private readonly rings: THREE.Mesh[] = [];
  private photoOn = false;
  /**
   * The photo of a regatta's finish: a still rendered from over the finish line as the Stage drew
   * the winner crossing it, kept, and shown in the photo's frame if the second was close behind.
   * Boats are drawn by the fleet as they are now, so a regatta's photo cannot be drawn later from
   * where they were, as the marbles' is.
   */
  private readonly still = new THREE.WebGLRenderTarget(768, 432, { samples: 4, type: THREE.HalfFloatType });
  private readonly stillScene = new THREE.Scene();
  private readonly stillCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly seaCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  private stillOn = false;
  /** The lobby at sea: the pier and the boats coming in to it. Null where there is no sea. */
  private dock: Dock | null = null;
  private readonly dockLook = new THREE.Vector3();
  private readonly dockFrom = new THREE.Vector3();
  private dockSince = 0;
  private dockNewest = -1;
  /** The ends of a sea course's finish line, in the world, and where each boat was last drawn. */
  private seaFinish: [THREE.Vector3, THREE.Vector3] | null = null;
  /** Each whirlpool as drawn, with its state from the tick and when that last changed (page seconds): the race camera holds one while it holds boats. */
  private seaPools: { at: THREE.Vector3; radius: number; state: number; since: number }[] = [];
  /** Where a sea course ends: the middle of its finish line, or its last buoy (the lake's). The boats home berth past it. */
  private seaEnd: THREE.Vector3 | null = null;
  /** At sea, the first three home, from the race: where the camera goes once nobody is left racing. */
  home: number[] = [];
  /**
   * The flyover at sea: a path from the start line through each mark in the order it is sailed,
   * flown while the start is held, before the race opens on the whole course. Off with
   * `?flyover=0`, and the page holds the start that much less (`flyover` in tuning).
   */
  private flight: THREE.CatmullRomCurve3 | null = null;
  flyover = true;
  /** The flyover goes round the fleet on the line (`flyoverRound` in tuning), not over the course. */
  flyoverRound = true;
  private flying = false;
  private boatAt = new Float32Array(0);
  /** The middle of the photo, on the line. */
  private readonly photoAt = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, track: Track, count: number, seed: string, stands = true, look: Look = 'wood', shadows = true, lit = true, playroom = true, grain = true) {
    this.count = count;
    this.active = count;
    this.track = track;
    this.drawn = new Float32Array(count * 3);
    this.seed = seed;
    this.line = track.line;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const lighting = lit ? TUNING.light : TUNING.lightBefore;
    // The curve that leaves a colour its hue. The film curves (ACES, AgX) turned the marbles grey,
    // and a marble's colours are how a viewer knows it.
    if (lighting.curve) this.renderer.toneMapping = THREE.NeutralToneMapping;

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
    const sky = new THREE.HemisphereLight(lighting.sky, lighting.ground, lighting.skyPower);
    sky.layers.enable(1);
    this.scene.add(sky);
    const sun = new THREE.DirectionalLight(lighting.sun, lighting.sunPower);
    sun.position.set(6, 14, -4);
    sun.layers.enable(1);
    this.scene.add(sun);
    if (shadows) {
      // The sun casts shadows; the sky's light does not, so a shadow is the sky's colour and not black.
      this.renderer.shadowMap.enabled = true;
      // Drawn once a frame, when `light` says: the photo of the finish is a second picture of the same frame.
      this.renderer.shadowMap.autoUpdate = false;
      sun.castShadow = true;
      sun.shadow.mapSize.set(TUNING.shadowMapSize, TUNING.shadowMapSize);
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = TUNING.shadowFrom * 2 + TUNING.shadowMost;
      // Enough that a floor does not shade itself in stripes, little enough that a marble's shadow still meets it.
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.03;
      sun.shadow.radius = 2;
      this.scene.add(sun.target);
      this.sunFrom.copy(sun.position).normalize();
      this.sunAcross.crossVectors(new THREE.Vector3(0, 1, 0), this.sunFrom).normalize();
      this.sunUp.crossVectors(this.sunFrom, this.sunAcross);
      this.sun = sun;
    }

    const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, flatShading: true });
    if (grain && look === 'wood') grained(wood, 'boards');
    const course = new THREE.Mesh(paintedCourse(track, look), wood);
    course.layers.enable(1);
    this.scene.add(course);
    this.solid.add(course);
    this.renderer.localClippingEnabled = true;
    this.cuttable(course);
    // Islands, drawn as islands and not as the course's wood.
    const isles = islandMesh(track);
    if (isles) {
      isles.layers.enable(1);
      this.scene.add(isles);
      this.solid.add(isles);
      this.cuttable(isles);
    }
    // The kit's own models, round the course. They arrive when they have loaded; the race does not wait.
    dress(this.scene, track, seed, look, grain)
      .then((stood) => {
        for (const thing of stood) {
          this.solid.add(thing);
          this.cuttable(thing);
        }
        this.shade();
      })
      .catch((error) => console.warn('The course is not dressed:', error));

    // The finish line, painted on the floor.
    if (track.line) {
      const strip = new THREE.BufferGeometry();
      strip.setAttribute('position', new THREE.Float32BufferAttribute(track.line.strip.flat(), 3));
      strip.setIndex([0, 2, 1, 1, 2, 3]);
      const painted = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ color: 0x2c2118, side: THREE.DoubleSide }));
      painted.layers.enable(1);
      this.scene.add(painted);
    }

    // The stands: one step for each row the field needs, behind the end of the track.
    if (stands && track.stand) {
      const stand = track.stand;
      const rows = standRows(count);
      const wide = TUNING.standColumns * TUNING.standPitch + 0.3;
      const foot = 0.6;
      const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: PAINT[look].block, roughness: 0.8 }), rows);
      const across = new THREE.Vector3(stand.across[0], stand.across[1], stand.across[2]);
      const back = new THREE.Vector3(stand.back[0], stand.back[1], stand.back[2]);
      const up = new THREE.Vector3(0, 1, 0);
      const turn = new THREE.Matrix4().makeBasis(across, up, back);
      for (let r = 0; r < rows; r++) {
        // The middle of row r: seats 0 and 1 of a row sit either side of it.
        const a = seatAt(stand, r * TUNING.standColumns);
        const b = seatAt(stand, r * TUNING.standColumns + 1);
        const tall = foot + r * TUNING.standRise;
        const m = new THREE.Matrix4().makeScale(wide, tall, TUNING.standDepth);
        m.premultiply(turn);
        m.setPosition((a[0] + b[0]) / 2, a[1] - TUNING.marbleRadius - tall / 2, (a[2] + b[2]) / 2);
        steps.setMatrixAt(r, m);
      }
      this.scene.add(steps);
      const middle = new THREE.Vector3(stand.origin[0], stand.origin[1], stand.origin[2]).addScaledVector(back, (rows * TUNING.standDepth) / 2);
      middle.y += (rows * TUNING.standRise) / 2;
      this.standView = { look: middle, from: middle.clone().addScaledVector(back, -(8 + rows * 0.3)).addScaledVector(across, 4).addScaledVector(up, 4 + rows * 0.15) };
    }

    // Water: a moving surface over each wet stretch, and the spray marbles throw up in it.
    for (const surface of track.water) {
      const mesh = waterSurface(surface);
      this.pools.push(mesh);
      this.scene.add(mesh);
    }
    this.wasWet = new Uint8Array(count);
    this.wakeDue = new Float32Array(count);
    this.spray = track.water.length > 0 ? new Spray() : null;
    if (this.spray) this.scene.add(this.spray.points);

    // Pickups: a patch of colour on the floor.
    const padPaint: Record<string, number> = { speed: 0xffd23f, felt: 0x3f7d4f, trampoline: 0xff5d8f, paint: 0x7b5cff };
    for (const pad of track.pads) {
      const patch = new THREE.BufferGeometry();
      patch.setAttribute('position', new THREE.Float32BufferAttribute(pad.corners.flat(), 3));
      patch.setIndex([0, 2, 1, 1, 2, 3]);
      this.scene.add(new THREE.Mesh(patch, new THREE.MeshBasicMaterial({ color: padPaint[pad.kind], side: THREE.DoubleSide })));
    }

    // What the playset stands on; anything that reaches it is off the course. A room with a rug
    // in it, or the one green sheet there was before there was a room.
    if (playroom) {
      this.scene.add(room(track, seed, this.renderer.capabilities.getMaxAnisotropy()));
    } else {
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x9db8a4, roughness: 1 }));
      rug.rotation.x = -Math.PI / 2;
      rug.position.y = track.killY;
      rug.layers.enable(1);
      this.scene.add(rug);
    }

    this.skin = new MarbleSkin(count, TUNING.marbleRadius);
    this.marbles = new THREE.InstancedMesh(this.skin.geometry, this.skin.material, count);
    this.marbles.frustumCulled = false;
    fieldLooks(seed, count).forEach((worn, i) => this.skin.set(i, worn));
    const colour = new THREE.Color();
    this.scene.add(this.marbles);

    // A marble where the course hides it: the same spheres in the same places, in a flat colour,
    // kept only where what is already drawn is nearer. After the course, before the marbles.
    this.through = new THREE.InstancedMesh(
      this.marbles.geometry,
      new THREE.ShaderMaterial({
        uniforms: { pale: { value: TUNING.throughPale } },
        vertexShader: /* glsl */ `
          attribute vec3 aLookA;
          varying vec3 vPaint;
          void main() {
            vPaint = aLookA;
            #include <begin_vertex>
            #include <project_vertex>
          }`,
        fragmentShader: /* glsl */ `
          uniform float pale;
          varying vec3 vPaint;
          void main() {
            gl_FragColor = vec4(mix(vPaint, vec3(1.0), pale), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        depthFunc: THREE.GreaterDepth,
        depthWrite: false,
      }),
      count,
    );
    this.through.instanceMatrix = this.marbles.instanceMatrix;
    this.through.frustumCulled = false;
    this.through.renderOrder = 1;
    this.marbles.renderOrder = 2;
    this.through.visible = false;
    this.scene.add(this.through);

    // The same sphere and the same looks: a marble in the photo is the marble in the race.
    this.photoMarbles = new THREE.InstancedMesh(this.marbles.geometry, this.marbles.material, count);
    this.photoMarbles.frustumCulled = false;
    this.photoMarbles.layers.set(1);
    this.photoMarbles.visible = false;
    this.scene.add(this.photoMarbles);

    // The marker on the viewer's own marble: a ring that faces the camera, and a pointer above it.
    const r = TUNING.marbleRadius;
    const over = { depthTest: false, depthWrite: false, transparent: true };
    const edge = new THREE.Mesh(new THREE.RingGeometry(r * TUNING.yoursRing[0] - 0.03, r * TUNING.yoursRing[1] + 0.03, 40), new THREE.MeshBasicMaterial({ color: 0x2c2118, ...over }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * TUNING.yoursRing[0], r * TUNING.yoursRing[1], 40), new THREE.MeshBasicMaterial({ color: 0xffffff, ...over }));
    const pointer = new THREE.Mesh(new THREE.ConeGeometry(r * 0.8, r * 1.6, 4), new THREE.MeshBasicMaterial({ color: 0xffc21a, ...over }));
    pointer.rotation.z = Math.PI;
    pointer.position.y = r * TUNING.yoursPointer;
    edge.renderOrder = 4;
    ring.renderOrder = 5;
    pointer.renderOrder = 5;
    this.marker.add(edge, ring, pointer);
    this.marker.visible = false;
    this.scene.add(this.marker);
    for (let k = 0; k < TUNING.pingMax; k++) {
      const group = this.marker.clone();
      this.scene.add(group);
      this.pings.push({ group, marble: -1, until: 0 });
    }
    this.photoCamera.layers.set(1);
    // A ring round the winner and one round the marble it beat, so the photo reads at a glance.
    for (const paint of [0xffc21a, 0xffffff]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(TUNING.marbleRadius * 1.25, TUNING.marbleRadius * 1.6, 32),
        new THREE.MeshBasicMaterial({ color: paint, side: THREE.DoubleSide, depthTest: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 2;
      ring.layers.set(1);
      ring.visible = false;
      this.rings.push(ring);
      this.scene.add(ring);
    }

    this.halos = new THREE.InstancedMesh(
      new THREE.SphereGeometry(TUNING.marbleRadius * 1.5, 16, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }),
      count,
    );
    this.halos.frustumCulled = false;
    this.shown = new Uint8Array(count);
    this.painted = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      this.halos.setMatrixAt(i, this.hidden);
      this.halos.setColorAt(i, colour.set(0xffffff));
    }
    this.scene.add(this.halos);

    if (track.pegs.length > 0) {
      // Pegs are the kit's bollards. Plain posts stand in if the model cannot be had.
      bollards(track.pegs, look)
        .then((posts) => {
          // At sea the marks are drawn as floats and posts (`marks.ts`), not the kit's bollards.
          posts.visible = !this.sea;
          this.posts = posts;
          this.scene.add(posts);
          this.shade();
        })
        .catch(() => {
          const first = track.pegs[0];
          const posts = new THREE.InstancedMesh(
            new THREE.CylinderGeometry(first.radius, first.radius, first.halfHeight * 2, 14),
            new THREE.MeshStandardMaterial({ color: KIT.red, roughness: 0.6 }),
            track.pegs.length,
          );
          const m = new THREE.Matrix4();
          track.pegs.forEach((peg, i) => posts.setMatrixAt(i, m.makeTranslation(peg.pos[0], peg.pos[1], peg.pos[2])));
          this.scene.add(posts);
          this.shade();
        });
    }
    for (const gate of track.gates) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry((gate.half + 0.3) * 2, 1.2, 0.12), new THREE.MeshStandardMaterial({ color: KIT.blue, roughness: 0.6 }));
      bar.position.set(gate.pos[0], gate.pos[1], gate.pos[2]);
      bar.rotation.y = gate.yaw;
      this.scene.add(bar);
      this.gates.push(bar);
    }

    // Moving pieces: one group each, posed every frame from what the simulation sends.
    const paint: Record<string, number> = { spinner: KIT.green, pendulum: KIT.violet, paddle: KIT.orange, bucket: KIT.blue };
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
      const start = mover.pose(0);
      group.position.set(start.pos[0], start.pos[1], start.pos[2]);
      group.quaternion.set(start.rot[0], start.rot[1], start.rot[2], start.rot[3]);
      this.scene.add(group);
      this.movers.push(group);
    }

    // The gate and the moving pieces are drawn as plain shapes until the models made for them arrive.
    made(look)
      .then((models) => {
        this.gates.forEach((bar, i) => {
          bar.geometry = models.gate.geometry;
          bar.material = models.gate.material;
          bar.scale.set((track.gates[i].half + 0.3) * 2, 1, 1);
        });
        this.movers.forEach((group, i) => {
          const piece = fitted(models, track.movers[i]);
          if (!piece) return;
          group.clear();
          group.add(piece);
        });
        this.shade();
      })
      .catch((error) => console.warn('The moving pieces keep their plain shapes:', error));

    const s = track.spawn.origin;
    this.look.set(s[0], s[1], s[2]);
    this.leadersAt.copy(this.look);
    // The ball the whole course fits in. Where the camera stands to see it depends on the window's shape: see resize.
    const box = new THREE.Box3();
    for (const sample of track.samples) box.expandByPoint(this.aim.set(sample.pos[0], sample.pos[1], sample.pos[2]));
    box.getBoundingSphere(this.whole);
    this.look.copy(this.whole.center);
    this.shade();
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.width = width;
    this.height = height;
    this.spray?.resize(height, this.camera.fov);
    this.splashes?.resize(height, this.camera.fov);
    // The whole course in the frame: far enough off, on the side the race camera stands, for its
    // ball to fit the narrower way of the window.
    const tall = (this.camera.fov * Math.PI) / 360;
    const narrow = Math.min(tall, Math.atan(Math.tan(tall) * this.camera.aspect));
    const reach = (this.whole.radius / Math.sin(narrow)) * 0.85;
    this.wholeFrom.copy(this.whole.center).add(new THREE.Vector3(8, 7, 9).normalize().multiplyScalar(reach));
    this.camera.far = Math.max(400, reach * 2.5);
    this.camera.updateProjectionMatrix();
    if (this.began < 0) this.chase.copy(this.wholeFrom);
    // How far off a showpiece's shot stands depends on the window's shape too.
    this.shots = featureShots(this.track, narrow);
    this.shot = null;
    this.helixes = helixes(this.track);
  }

  /** Which showpiece's shot is up: its name, or null while the camera is with the race. */
  get shotName(): string | null {
    return this.flying ? 'flyover' : (this.shot?.name ?? this.framed);
  }
  /** The shot put up this frame without a showpiece behind it (the winner's, a geyser's), or null. */
  private framed: string | null = null;

  /** A marble's colour, for a readout beside the race. */
  colourOf(marble: number): string {
    return this.skin.colourOf(marble);
  }

  /** The look a marble has on now, for its dot beside the race. Null before it has one. */
  lookOf(marble: number): MarbleLook | null {
    return this.skin.lookOf(marble);
  }

  /** Give one marble a look of its own, in place of the one it was dealt. */
  setLook(marble: number, look: MarbleLook): void {
    this.skin.set(marble, look);
  }

  /**
   * Make ready for another race, of `field` marbles: the rest are not drawn, nothing is left of
   * the race before, and the camera is back where a race opens. Looks are left as they are.
   */
  reset(field: number): void {
    this.active = Math.max(0, Math.min(this.count, field));
    this.marbles.count = this.active;
    this.through.count = this.active;
    this.photoMarbles.count = this.active;
    this.halos.count = this.active;
    this.painted.fill(0);
    this.shown.fill(0);
    this.wasWet.fill(0);
    this.wakeDue.fill(0);
    this.effects = new Uint8Array(0);
    this.wet = new Uint8Array(0);
    for (let i = 0; i < this.count; i++) this.halos.setMatrixAt(i, this.hidden);
    this.halos.instanceMatrix.needsUpdate = true;
    this.setPhoto(null);
    this.stillOn = false;
    this.setYours(-1);
    this.follow = false;
    for (const ping of this.pings) {
      ping.marble = -1;
      ping.group.visible = false;
    }
    this.began = -1;
    this.pace = 0;
    this.back = 1;
    this.clip = 0;
    this.smallness = 0;
    this.look.copy(this.whole.center);
    this.chase.copy(this.wholeFrom);
    this.shot = null;
    this.spent = null;
    this.waitedAt.clear();
    this.gaveUp = null;
    this.side = 0;
    this.sideSince = 0;
    this.hiddenFor = 0;
    this.within = null;
    this.ventsSeen.clear();
    this.wonAt = -1;
    this.ventFrom = null;
    this.ventOn = -1;
    this.helixOff = null;
    this.highBack = 0;
    this.letGo();
  }

  /** Point a marble out for a while: the ring and the pointer. The longest-standing one gives way when all are in use. */
  ping(marble: number, seconds: number): void {
    if (marble < 0 || marble >= this.active) return;
    const free = this.pings.find((p) => p.marble === marble) ?? this.pings.find((p) => p.marble < 0) ?? this.pings.reduce((a, b) => (b.until < a.until ? b : a));
    free.marble = marble;
    free.until = performance.now() + seconds * 1000;
  }

  /** Where a marble was last drawn, in pixels from the top left of the page. False if it is not in the picture. */
  screenOf(marble: number, out: { x: number; y: number }): boolean {
    if (marble < 0 || marble >= this.active) return false;
    const v = this.aim.fromArray(this.drawn, marble * 3).project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return false;
    out.x = (v.x * 0.5 + 0.5) * this.width;
    out.y = (-v.y * 0.5 + 0.5) * this.height;
    return true;
  }

  /** Draw the course with no race on it, the camera going slowly round: what a lobby is watched over. */
  /**
   * The lobby at sea: who is in it, oldest first, each to a boat at the dock; null when there is
   * no lobby, and the dock is put away. Nothing where there is no sea.
   */
  setDock(entrants: { key: string; look: MarbleLook }[] | null): void {
    if (!this.dock) return;
    if (entrants === null) {
      this.dock.show(false);
      return;
    }
    if (!this.dock.shown) {
      // Cut to the pier as the lobby opens.
      this.dockSince = -1;
      this.dock.show(true);
    }
    this.dock.set(entrants);
  }

  /** The lobby's camera at sea: up the lake from the pier, on the boat that came in last, or along those there. */
  private dockCamera(dt: number): void {
    const dock = this.dock!;
    dock.frame(dt, this.sea ? this.seaHeight : null);
    const D = TUNING.dock;
    const first = this.dockSince < 0;
    this.dockSince = first ? 0 : this.dockSince + dt;
    if (dock.newest !== this.dockNewest) {
      this.dockNewest = dock.newest;
      this.dockSince = 0;
    }
    const at = new THREE.Vector3();
    if (dock.newest >= 0 && this.dockSince < D.followSeconds) dock.berthAt(dock.newest, at);
    else {
      // Along the boats at the pier, from the first to the last, and back; the middle of the
      // pier while there are none.
      const sweep = Math.sin((this.dockSince / D.sweepSeconds) * Math.PI * 2);
      const [first, last] = dock.filled() ?? [(dock.room - 1) / 2, (dock.room - 1) / 2];
      const a = dock.berthAt(first, new THREE.Vector3());
      const b = dock.berthAt(last, new THREE.Vector3());
      at.lerpVectors(a, b, 0.5 + 0.5 * sweep);
    }
    const from = new THREE.Vector3(at.x + D.back * 0.35, at.y + D.up, at.z + D.back);
    const k = first ? 1 : 1 - Math.exp(-dt * 1.2);
    this.dockLook.lerp(at, k);
    this.dockFrom.lerp(from, k);
    if (first) {
      this.dockLook.copy(at);
      this.dockFrom.copy(from);
    }
    this.camera.position.copy(this.dockFrom);
    this.look.copy(this.dockLook);
    this.sight.copy(this.look);
    this.camera.lookAt(this.look);
  }

  idle(dt: number): void {
    if (this.dock?.shown) {
      // The sea goes on moving in the lobby, and the floats with it.
      this.sea?.tick(dt * this.tempo);
      this.marks?.tick(dt * this.tempo, this.sea ? this.seaHeight : null);
    this.geysers?.tick(dt * this.tempo, this.sea ? this.seaHeight : null);
      this.dockCamera(dt);
      this.cutAway(0);
      waterTick(dt);
      this.spray?.update(dt);
      this.present();
      return;
    }
    this.orbit += dt * TUNING.lobbyOrbit;
    const reach = this.wholeFrom.distanceTo(this.whole.center);
    const flat = Math.hypot(8, 9) / Math.hypot(8, 7, 9);
    const angle = Math.atan2(8, 9) + this.orbit;
    this.camera.position.set(this.whole.center.x + Math.sin(angle) * flat * reach, this.whole.center.y + (7 / Math.hypot(8, 7, 9)) * reach, this.whole.center.z + Math.cos(angle) * flat * reach);
    this.look.copy(this.whole.center);
    this.sight.copy(this.look);
    this.camera.lookAt(this.look);
    this.cutAway(0);
    waterTick(dt);
    this.spray?.update(dt);
    this.present();
  }

  /** Have the camera go with the viewer's own marble, in place of the leaders. Nothing without one. */
  setFollow(on: boolean): void {
    this.follow = on;
  }

  /** Which marble is the viewer's own, to be marked. -1 for none. */
  setYours(marble: number): void {
    this.yours = marble >= 0 && marble < this.count ? marble : -1;
    this.marker.visible = this.yours >= 0;
  }

  /** Where on the page the photo is drawn, in pixels from the top left. */
  photoRect(): { left: number; top: number; width: number; height: number } {
    // Under the tower when it is on this side, and clear of a visitor's result in the other corner.
    const width = Math.round(this.width * 0.3);
    const height = Math.round((width * 9) / 16);
    // 5% in from the right and from the foot, as everything the Stage puts up is, with room under it for its caption.
    return { left: Math.round(this.width * 0.95) - width, top: Math.round(this.height * 0.87) - height, width, height };
  }

  /**
   * Show the photo finish: where every marble was as the winner crossed the line, framed on the
   * winner and the marble it beat. Null takes it down.
   */
  setPhoto(positions: Float32Array | null, first = 0, second = 0): void {
    const line = this.line;
    this.photoOn = positions !== null && line !== null;
    this.photoMarbles.visible = this.photoOn;
    for (const ring of this.rings) ring.visible = this.photoOn;
    if (!positions || !line) return;
    const d = this.dummy;
    d.quaternion.identity();
    for (let i = 0; i < this.active; i++) {
      d.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      d.updateMatrix();
      this.photoMarbles.setMatrixAt(i, d.matrix);
    }
    this.photoMarbles.instanceMatrix.needsUpdate = true;
    // How far along the line each of the two is.
    const along = (m: number): number => (positions[m * 3] - line.pos[0]) * line.side[0] + (positions[m * 3 + 2] - line.pos[2]) * line.side[2];
    const a = along(first);
    const b = along(second);
    [first, second].forEach((m, k) => this.rings[k].position.set(positions[m * 3], positions[m * 3 + 1] + TUNING.marbleRadius * 1.1, positions[m * 3 + 2]));
    const middle = (a + b) / 2;
    const tall = Math.max(1.1, Math.abs(a - b) / 2 + 0.7);
    const wide = (tall * 16) / 9;
    const cam = this.photoCamera;
    cam.left = -wide;
    cam.right = wide;
    cam.top = tall;
    cam.bottom = -tall;
    cam.updateProjectionMatrix();
    const x = line.pos[0] + line.side[0] * middle;
    const z = line.pos[2] + line.side[2] * middle;
    cam.position.set(x, line.pos[1] + 3, z);
    // Looking straight down, with the race running left to right.
    cam.up.set(line.dir[2], 0, -line.dir[0]);
    cam.lookAt(x, line.pos[1], z);
    this.photoAt.set(x, line.pos[1], z);
  }

  /**
   * Take the photo of a regatta's finish as it is drawn now: from straight over the finish line,
   * the line up the middle of the picture, framed on the winner and the boat behind it, a ring
   * round each. False where there is no sea finish to take it at.
   */
  snapSea(first: number, second: number): boolean {
    const line = this.seaFinish;
    if (!line || !this.fleet || first * 3 + 2 >= this.boatAt.length || second * 3 + 2 >= this.boatAt.length) return false;
    const along = new THREE.Vector3().subVectors(line[1], line[0]).setY(0).normalize();
    const at = (b: number): THREE.Vector3 => new THREE.Vector3(this.boatAt[b * 3], line[0].y, this.boatAt[b * 3 + 2]);
    const a = at(first);
    const b = at(second);
    const middle = a.clone().add(b).multiplyScalar(0.5);
    // Centred on the line, level with the two of them along it.
    const centre = line[0].clone().addScaledVector(along, middle.clone().sub(line[0]).dot(along));
    const across = new THREE.Vector3(along.z, 0, -along.x);
    const spanAlong = Math.abs(a.clone().sub(b).dot(along)) / 2 + 1.4;
    const spanAcross = Math.max(Math.abs(a.clone().sub(centre).dot(across)), Math.abs(b.clone().sub(centre).dot(across))) + 1.4;
    const tall = Math.max(TUNING.photoSeaLeast, spanAlong, (spanAcross * 9) / 16);
    const cam = this.seaCamera;
    cam.left = (-tall * 16) / 9;
    cam.right = (tall * 16) / 9;
    cam.top = tall;
    cam.bottom = -tall;
    cam.updateProjectionMatrix();
    cam.position.set(centre.x, centre.y + 12, centre.z);
    cam.up.copy(along);
    cam.lookAt(centre);
    [first, second].forEach((boat, k) => {
      const ring = this.rings[k];
      ring.position.set(this.boatAt[boat * 3], line[0].y + 0.35, this.boatAt[boat * 3 + 2]);
      ring.scale.setScalar(TUNING.photoSeaRing);
      ring.visible = true;
    });
    this.cut.constant = 1e6;
    this.light(centre, 0);
    const ringed = this.marks?.next.visible ?? false;
    const lit = this.marks?.beacon.visible ?? false;
    if (this.marks) this.marks.next.visible = this.marks.beacon.visible = false;
    this.renderer.setRenderTarget(this.still);
    this.renderer.render(this.scene, cam);
    this.renderer.setRenderTarget(null);
    if (this.marks) {
      this.marks.next.visible = ringed;
      this.marks.beacon.visible = lit;
    }
    for (const ring of this.rings) {
      ring.visible = false;
      ring.scale.setScalar(1);
    }
    return true;
  }

  /** How far a boat, where it was last drawn, is from a sea course's finish line; Infinity where there is none. */
  fromFinish(boat: number): number {
    const line = this.seaFinish;
    if (!line || boat < 0 || boat * 3 + 2 >= this.boatAt.length) return Infinity;
    const [a, b] = line;
    const lx = b.x - a.x;
    const lz = b.z - a.z;
    const px = this.boatAt[boat * 3] - a.x;
    const pz = this.boatAt[boat * 3 + 2] - a.z;
    const t = Math.max(0, Math.min(1, (px * lx + pz * lz) / (lx * lx + lz * lz)));
    return Math.hypot(px - lx * t, pz - lz * t);
  }

  /** Show the regatta's photo, taken by `snapSea`, in the photo's frame, or take it down. */
  showSeaPhoto(on: boolean): void {
    this.stillOn = on;
  }

  /** The race camera cuts on the next frame to where it would be, instead of travelling there. */
  cutNow(): void {
    this.cutting = true;
  }

  /** Show each gate's bar while it is down. */
  setGates(open: boolean[]): void {
    this.gates.forEach((bar, i) => {
      bar.visible = !open[i];
    });
  }

  /**
   * Draw each marble as the entrant it is in this round. An entrant keeps one look through a
   * session, whichever race and whichever place on the pad it is given.
   */
  paint(entrants: number[], total: number): void {
    const looks = fieldLooks(this.seed, total);
    entrants.forEach((id, marble) => {
      if (marble < this.count && id < total) this.skin.set(marble, looks[id]);
    });
  }

  /** Draw the wooden marbles as wood. */
  setWood(wood: boolean[]): void {
    wood.forEach((is, i) => {
      if (is && i < this.count) this.skin.set(i, woodLook(i));
    });
  }

  /**
   * Draw the track's water as open sea with waves (`sea.ts`), for a regatta. Its bounds are the
   * water's own; the boats bob on it, and each marble with its boat.
   */
  openSea(data: SeaCourseData, swell = data.swell ?? 1): void {
    if (this.sea || this.pools.length === 0) return;
    const box = new THREE.Box3();
    for (const pool of this.pools) {
      pool.geometry.computeBoundingBox();
      box.union(pool.geometry.boundingBox!);
      pool.visible = false;
    }
    this.splashes = new Spray();
    this.splashes.resize(this.height > 1 ? this.height : 720, this.camera.fov);
    this.scene.add(this.splashes.points);
    this.sea = new SeaSurface(box.min.x, box.max.x, box.min.z, box.max.z, box.max.y, this.sunFrom.lengthSq() > 0 ? this.sunFrom : new THREE.Vector3(6, 14, -4), swell);
    this.scene.add(this.sea.mesh);
    this.marks = new SeaMarks(this.scene, data, this.track.samples[0].pos, this.track.samples[0].pos[1] + TUNING.lakeDepth);
    this.geysers = new SeaGeysers(this.scene, data, this.track.samples[0].pos, this.track.samples[0].pos[1] + TUNING.lakeDepth);
    const finish = data.pieces.find((p) => p.kind === 'finish');
    const [sx, sy, sz] = this.track.samples[0].pos;
    if (finish && finish.kind === 'finish') this.seaFinish = [new THREE.Vector3(sx + finish.from[0], sy + TUNING.lakeDepth, sz + finish.from[1]), new THREE.Vector3(sx + finish.to[0], sy + TUNING.lakeDepth, sz + finish.to[1])];
    this.seaPools = [];
    for (const p of data.pieces) if (p.kind === 'whirlpool') this.seaPools.push({ at: new THREE.Vector3(sx + p.at[0], sy + TUNING.lakeDepth, sz + p.at[1]), radius: p.radius * TUNING.whirlDrawReach, state: 0, since: 0 });
    const last = data.pieces.filter((p) => p.kind !== 'whirlpool').at(-1);
    if (this.seaFinish) this.seaEnd = this.seaFinish[0].clone().add(this.seaFinish[1]).multiplyScalar(0.5);
    else if (last && last.kind === 'buoy') this.seaEnd = new THREE.Vector3(sx + last.at[0], sy + TUNING.lakeDepth, sz + last.at[1]);
    this.stillScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: this.still.texture })));
    this.seaCamera.layers.enable(1);
    this.weather = new SeaWeather(this.scene, this.track.samples[0].pos[1] + TUNING.lakeDepth, (box.min.x + box.max.x) / 2);
    this.lakeBox.copy(box);
    this.creatures = new SeaCreatures(this.scene, this.track.samples[0].pos[1] + TUNING.lakeDepth);
    // The flyover's path: the middle of the start line, then each mark, a gate or the line by its middle.
    const level = sy + TUNING.lakeDepth;
    const way = [new THREE.Vector3(sx, level, sz + TUNING.flyover.from)];
    for (const mark of buildSea(data).marks) way.push(new THREE.Vector3(sx + (mark.a[0] + mark.b[0]) / 2, level, sz + (mark.a[1] + mark.b[1]) / 2));
    this.flight = way.length > 1 ? new THREE.CatmullRomCurve3(way, false, 'centripetal') : null;
    this.dock = new Dock(this.scene, data, this.track.samples[0].pos, this.track.samples[0].pos[1] + TUNING.lakeDepth, () => this.shade());
    if (this.posts) this.posts.visible = false;
    this.shade();
  }

  /** The crowd's weather at sea, from the tick (`Weather.sky`). */
  setSky(sky: Sky | undefined): void {
    // On the river: its cannons and its kraken, made the first time the race sends a sky. Their
    // shots and arms are on the water where the river is there, and the guns stand on its bank.
    if (!this.sea && !this.riverWater && sky) {
      const samples = this.track.samples;
      const nearest = (x: number, z: number) => {
        let k = 0;
        let d = Infinity;
        for (let j = 0; j < samples.length; j += 2) {
          const e = (samples[j].pos[0] - x) ** 2 + (samples[j].pos[2] - z) ** 2;
          if (e < d) {
            d = e;
            k = j;
          }
        }
        return samples[k];
      };
      this.riverWater = (x, z) => nearest(x, z).pos[1] + TUNING.raftWater;
      if (riverBattery(this.track)) {
        this.weather = new SeaWeather(this.scene, 0, 0, {
          height: (x, z) => nearest(x, z).pos[1] + TUNING.boatTrack.cannons.lift,
          yaw: (x, z) => {
            const s = nearest(x, z);
            return Math.atan2(s.pos[0] - x, s.pos[2] - z);
          },
          size: TUNING.boatTrack.cannons.size,
        });
      }
      const k = riverKraken(this.track);
      if (k) {
        const level = k.at[1] + TUNING.raftWater;
        this.creatures = new SeaCreatures(this.scene, level, TUNING.boatTrack.kraken.span);
        this.riverLevel = level;
      }
    }
    this.weather?.setSky(sky);
    this.creatures?.setSky(sky?.rare);
  }

  /** What of the weather landed since this was last asked: strikes, shots landed and shots fired, for the sound. */
  /** What the set pieces did since this was last asked, for the sound. */
  creaturesHeard(): SeaCreatures['heard'] | null {
    if (!this.creatures) return null;
    const heard = this.creatures.heard;
    this.creatures.heard = { kraken: 0, krakenLet: 0, spout: 0, breach: 0, serpent: 0, sirens: 0, hurricane: 0 };
    return heard;
  }

  weatherHeard(): { strikes: number; shots: number; fired: number } {
    if (!this.weather) return { strikes: 0, shots: 0, fired: 0 };
    const heard = this.weather.heard;
    this.weather.heard = { strikes: 0, shots: 0, fired: 0 };
    return heard;
  }

  /**
   * Where the flyover is, `u` of the way through it: behind and over a point on the path that
   * eases away from the start line and in to the finish, looking along the path ahead of it.
   */
  private flown(u: number): Shot | null {
    if (!this.flight) return null;
    const F = TUNING.flyover;
    // Round the fleet waiting on the line, from low along it to behind it looking up the course:
    // flown over the course itself, the opening was six seconds of empty water and the boats came
    // in only as the camera flew back to them. `?flyover=course` is that flight.
    const boats = Math.min(this.active, this.boatAt.length / 3);
    if (this.flyoverRound && boats > 0) {
      const R = TUNING.flyoverRound;
      let x = 0;
      let z = 0;
      for (let b = 0; b < boats; b++) {
        x += this.boatAt[b * 3];
        z += this.boatAt[b * 3 + 2];
      }
      const c = new THREE.Vector3(x / boats, this.flight.points[0].y, z / boats);
      const mark = this.flight.points[1];
      const d = new THREE.Vector3(mark.x - c.x, 0, mark.z - c.z);
      if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
      d.normalize();
      const side = new THREE.Vector3(d.z, 0, -d.x);
      const e = u * u * (3 - 2 * u);
      // A quarter turn and a little more: from beside the line to behind it.
      const a = R.turnFrom + (Math.PI - R.turnFrom) * e;
      const off = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      const far = R.near + (R.far - R.near) * e;
      const from = c.clone().addScaledVector(off, far);
      from.y += R.lowFrom + (R.up * far - R.lowFrom) * e;
      const at = c.clone().addScaledVector(d, R.ahead * e);
      return { name: 'flyover', a: 0, b: 0, from, at, places: [from] };
    }
    const e = u * u * (3 - 2 * u);
    const on = this.flight.getPointAt(e);
    const ahead = this.flight.getPointAt(Math.min(1, e + F.ahead / this.flight.getLength()));
    const going = this.flight.getTangentAt(e);
    going.y = 0;
    if (going.lengthSq() < 1e-6) going.set(0, 0, 1);
    going.normalize();
    const from = on.clone().addScaledVector(going, -F.back);
    from.y += F.up;
    return { name: 'flyover', a: 0, b: 0, from, at: ahead, places: [from] };
  }

  /** Each whirlpool's state, from the tick: 0 calm, 1 holding, 2 let go. */
  setWhirls(state: number[]): void {
    this.marks?.setWhirls(state);
    // On the river: its whirlpool, made the first time the race says there is one.
    if (!this.sea && state.length > 0) {
      if (!this.riverSwirl) {
        const w = riverWhirl(this.track);
        if (w) {
          const R = TUNING.boatTrack.whirl.reach;
          const time = { value: 0 };
          const mesh = new THREE.Mesh(new THREE.CircleGeometry(R, 48), swirlMaterial(time, R));
          const lift = TUNING.raftWater + 0.02;
          mesh.position.set(w.at[0] + w.up[0] * lift, w.at[1] + w.up[1] * lift, w.at[2] + w.up[2] * lift);
          mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(w.up[0], w.up[1], w.up[2]));
          mesh.renderOrder = 1;
          this.scene.add(mesh);
          this.riverSwirl = { mesh, time, shown: 0, state: 0 };
        }
      }
      if (this.riverSwirl) this.riverSwirl.state = state[0];
    }
    for (const [k, pool] of this.seaPools.entries()) {
      if (state[k] !== pool.state) pool.since = performance.now() / 1000;
      pool.state = state[k] ?? 0;
    }
  }

  /** Each geyser's state from the tick, in pairs (`Regatta.ventStates`). */
  setVents(state: number[]): void {
    // On the river: its geyser, and the splashes its tossed boats land with, made the first time
    // the race says there is one.
    if (!this.sea && !this.geysers && state.length > 0) {
      const g = riverGeyser(this.track);
      if (g) {
        const lift = TUNING.raftWater;
        // As tall and as wide as the column the boats meet (`erupt` in rafts.ts).
        const G = TUNING.boatTrack.geyser;
        this.geysers = new SeaGeysers(this.scene, null, [0, 0, 0], 0, [{ x: g.at[0] + g.up[0] * lift, y: g.at[1] + g.up[1] * lift, z: g.at[2] + g.up[2] * lift, radius: G.radius, height: G.high, width: G.radius / TUNING.geyserLook.top }]);
        this.splashes = new Spray();
        this.splashes.resize(this.height > 1 ? this.height : 720, this.camera.fov);
        this.scene.add(this.splashes.points);
      }
    }
    this.geysers?.setVents(state);
  }

  /** The mark the leader is sailing for, from the tick, or -1: ringed, and the ladder lines counted from it. */
  setNextMark(mark: number): void {
    if (!this.marks || !this.sea) return;
    // Once the winner is home the leader's mark is the finish, and its column of light lay
    // over the winner's shot like a haze: nothing is lit from then on.
    this.marks.setNext(this.home.length > 0 ? -1 : mark);
    this.sea.setMark(this.marks.leaderMark);
  }

  /** The wind, in degrees from +Z towards +X, and the gusts as the tick has them, drawn on the sea. */
  setWind(wind: number | null, gusts: readonly number[]): void {
    if (!this.sea || wind === null) return;
    const [ox, , oz] = this.track.samples[0].pos;
    this.sea.setWind((wind * Math.PI) / 180, gusts, ox, oz);
  }

  /**
   * Pose the rafts `alpha` of the way from the previous tick to the latest one. In a regatta
   * (`sails`) they are boats, and `wind` is the way it is going, in degrees from +Z towards +X.
   * With no wind (the boat track, where the current carries them), each sail is drawn filled by
   * a breeze from over its quarter.
   */
  setRafts(prev: Float32Array, curr: Float32Array, alpha: number, half: readonly number[], sails: boolean, wind: number | null = null): void {
    const n = curr.length / 7;
    if (n === 0 || prev.length !== curr.length) return;
    if (sails && !this.fleet) {
      this.fleet = new Fleet(this.scene, n, () => this.shade());
      // A boat river's water has the sea's look (`riverSurface`); `?riverwater=0` keeps the course's.
      if (!this.sea && this.riverWaterLook) {
        const look = riverSurface(this.sunFrom.lengthSq() > 0 ? this.sunFrom : new THREE.Vector3(6, 14, -4), this.track.pegs);
        for (const pool of this.pools) pool.material = look;
      }
    }
    if (!sails && !this.rafts) {
      const [hx, hy, hz] = half;
      this.rafts = new THREE.InstancedMesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.8 }), n);
      this.rafts.frustumCulled = false;
      this.scene.add(this.rafts);
      this.shade();
    }
    const now = performance.now();
    const dt = this.fleetAt > 0 ? Math.min(0.1, (now - this.fleetAt) / 1000) : 0;
    this.fleetAt = now;
    const blowing = ((wind ?? 0) * Math.PI) / 180;
    if (this.fleet && this.sea && !this.wakes) this.wakes = new Wakes(this.scene, n);
    this.wakes?.tick(dt);
    const level = this.track.samples[0].pos[1] + TUNING.lakeDepth;
    const d = this.dummy;
    if (this.boatAt.length !== n * 3) this.boatAt = new Float32Array(n * 3);
    this.fleet?.tick(dt);
    const T = TUNING.geyserToss;
    const wall = now / 1000;
    for (let r = 0; r < n; r++) {
      const i = r * 7;
      // A raft carried to a checkpoint was put there, not floated: do not draw it flying.
      const jumped = Math.hypot(curr[i] - prev[i], curr[i + 1] - prev[i + 1], curr[i + 2] - prev[i + 2]) > TUNING.moverJump;
      const a = jumped ? 1 : alpha;
      d.position.set(prev[i] + (curr[i] - prev[i]) * a, prev[i + 1] + (curr[i + 1] - prev[i + 1]) * a, prev[i + 2] + (curr[i + 2] - prev[i + 2]) * a);
      this.qa.set(prev[i + 3], prev[i + 4], prev[i + 5], prev[i + 6]);
      this.qb.set(curr[i + 3], curr[i + 4], curr[i + 5], curr[i + 6]);
      d.quaternion.slerpQuaternions(this.qa, this.qb, a);
      d.updateMatrix();
      // Which way the bow points across the water, however the boat is pitched and rolled.
      const { x: qx, y: qy, z: qz, w: qw } = d.quaternion;
      const heading = Math.atan2(2 * (qx * qz + qw * qy), 1 - 2 * (qx * qx + qy * qy));
      this.boatAt[r * 3] = d.position.x;
      this.boatAt[r * 3 + 1] = d.position.y;
      this.boatAt[r * 3 + 2] = d.position.z;
      // Tossed by a geyser at sea: up and over in an arc, a roll and a little more in the air, and
      // down with a splash. On a river nothing is added (Joel, 2026-12-25: "Remove the fake
      // hop"): the race throws the boat, it is drawn where the race has it, and it splashes where
      // the race says it came down (`setLanded`). Its time in the column is still kept, for the
      // geyser's shot.
      let up = 0;
      let spin = 0;
      const since = r < this.tossAt.length && this.tossAt[r] >= 0 ? (wall - this.tossAt[r]) / T.seconds : -1;
      if (since >= 0 && since < 1 && this.sea) {
        up = T.high * 4 * since * (1 - since);
        spin = (r % 2 ? 1 : -1) * T.turns * Math.PI * 2 * since * since * (3 - 2 * since);
      } else if (since >= 1) {
        this.tossAt[r] = -1;
        if (this.sea) this.splashes?.splash(d.position.x, level + 0.05, d.position.z, 0, 0, T.splash);
      }
      // Afloat, the water has already lifted and tipped the boat; only a knock-down is added.
      if (this.fleet) this.fleet.set(r, d.matrix, heading, wind === null ? heading + TUNING.boatTrack.breeze : blowing, dt, this.sea && !this.afloat ? this.seaHeight : null, this.knocked && r < this.knocked.length ? this.knocked[r] / 255 : 0, up, spin);
      this.boatAt[r * 3 + 1] += up;
      if (this.wakes) {
        const back = TUNING.boatHalf[2] * 0.9;
        this.wakes.put(r, d.position.x - Math.sin(heading) * back, d.position.z - Math.cos(heading) * back, heading, level, this.seaHeight);
      }
      else this.rafts?.setMatrixAt(r, d.matrix);
    }
    if (this.fleet) this.fleet.done();
    this.wakes?.done();
    if (this.rafts) this.rafts.instanceMatrix.needsUpdate = true;
  }

  /**
   * A geyser's throws, counted for each boat by the race: a boat whose count has gone up is
   * tossed, from now. Drawn only: the race has already thrown it on, and where it comes down is
   * where the race has it.
   */
  /**
   * On a boat river, each boat's landings after a flight, counted by the race: a boat whose count
   * has gone up has come down on the water, and splashes. Its flight is drawn as the race has it.
   */
  setLanded(counts: Uint8Array | undefined): void {
    if (!counts) return;
    if (this.landCount.length !== counts.length) {
      this.landCount = counts.slice();
      return;
    }
    if (this.landedAt.length !== counts.length) this.landedAt = new Float64Array(counts.length).fill(-1);
    for (let b = 0; b < counts.length; b++) {
      if (counts[b] > this.landCount[b]) this.landedAt[b] = performance.now() / 1000;
      if (counts[b] > this.landCount[b] && b * 3 + 2 < this.boatAt.length) this.splashes?.splash(this.boatAt[b * 3], this.boatAt[b * 3 + 1] - TUNING.boatHalf[1], this.boatAt[b * 3 + 2], 0, 0, TUNING.geyserToss.splash);
      this.landCount[b] = counts[b];
    }
  }

  setGeysered(counts: Uint8Array | undefined): void {
    if (!counts) return;
    if (this.tossCount.length !== counts.length) {
      this.tossCount = counts.slice();
      this.tossAt = new Float64Array(counts.length).fill(-1);
      return;
    }
    const now = performance.now() / 1000;
    for (let b = 0; b < counts.length; b++) {
      if (counts[b] > this.tossCount[b]) {
        this.tossAt[b] = now;
        this.newlyTossed.push(b);
      }
      this.tossCount[b] = counts[b];
    }
  }

  /** How far over each boat is knocked, 0 to 255, as the tick has it. */
  setKnocked(knocked: Uint8Array | undefined): void {
    this.knocked = knocked ?? null;
  }

  /** Which card effects each marble has on it now, as EFFECT bits. */
  setEffects(effects: Uint8Array): void {
    this.effects = effects;
  }

  /** How much of each marble is under water now, 0 dry to 255 right under. */
  setWet(wet: Uint8Array): void {
    this.wet = wet;
  }

  /** Pose the moving pieces `alpha` of the way from the previous tick to the latest one. */
  setMovers(prev: Float32Array, curr: Float32Array, alpha: number): void {
    this.movers.forEach((group, m) => {
      const i = m * 7;
      if (i + 7 > curr.length || prev.length !== curr.length) return;
      // A piece that jumped was put back at its start; do not draw it flying there.
      const jumped = Math.hypot(curr[i] - prev[i], curr[i + 1] - prev[i + 1], curr[i + 2] - prev[i + 2]) > TUNING.moverJump;
      const a = jumped ? 1 : alpha;
      group.position.set(prev[i] + (curr[i] - prev[i]) * a, prev[i + 1] + (curr[i + 1] - prev[i + 1]) * a, prev[i + 2] + (curr[i + 2] - prev[i + 2]) * a);
      this.qa.set(prev[i + 3], prev[i + 4], prev[i + 5], prev[i + 6]);
      this.qb.set(curr[i + 3], curr[i + 4], curr[i + 5], curr[i + 6]);
      group.quaternion.slerpQuaternions(this.qa, this.qb, a);
    });
  }

  /** Draw a moment `alpha` of the way from the previous tick to the latest one. */
  draw(prevP: Float32Array, prevR: Float32Array, currP: Float32Array, currR: Float32Array, alpha: number, leaders: number[], dt: number): void {
    this.countInView();
    const d = this.dummy;
    const water = this.water;
    water.wet = 0;
    water.splashes = 0;
    water.hardest = 0;
    for (let i = 0; i < this.active; i++) {
      const p = i * 3;
      const q = i * 4;
      // A marble put somewhere (back at a checkpoint, onto the pad for a new round) is not drawn flying there.
      const jumped = Math.hypot(currP[p] - prevP[p], currP[p + 1] - prevP[p + 1], currP[p + 2] - prevP[p + 2]) > TUNING.moverJump;
      const a = jumped ? 1 : alpha;
      d.position.set(prevP[p] + (currP[p] - prevP[p]) * a, prevP[p + 1] + (currP[p + 1] - prevP[p + 1]) * a, prevP[p + 2] + (currP[p + 2] - prevP[p + 2]) * a);
      // A marble riding a boat on the waves goes up and down with it.
      // On a river the marbles are dealt to the boats at random: marble 5's lift is the lift of the boat it rides.
      const rides = this.hullOf && i < this.hullOf.length ? this.hullOf[i] : i;
      if (this.fleet && rides < this.fleet.count) d.position.add(this.lifted.fromArray(this.fleet.lift, rides * 3));
      const under = this.spray && i < this.wet.length ? this.wet[i] : 0;
      if (under > 0 && this.spray && !jumped) {
        water.wet++;
        const vx = (currP[p] - prevP[p]) * TUNING.simHz;
        const vy = (currP[p + 1] - prevP[p + 1]) * TUNING.simHz;
        const vz = (currP[p + 2] - prevP[p + 2]) * TUNING.simHz;
        const speed = Math.hypot(vx, vy, vz);
        // Where the surface is on the marble: its lowest point, and up by as much of it as is under.
        const top = d.position.y + TUNING.marbleRadius * ((under / 255) * 2 - 1);
        if (!this.wasWet[i]) {
          // No more than a couple of dozen splashes drawn in one frame: a pack going in is one big splash.
          if (water.splashes < 24) this.spray.splash(d.position.x, top, d.position.z, vx, vz, speed);
          water.splashes++;
          water.hardest = Math.max(water.hardest, speed);
          this.wakeDue[i] = 0.1;
        } else if (under < 255 && speed > 0.8) {
          // Only a marble that breaks the surface leaves a wake: one right under leaves nothing to see.
          this.wakeDue[i] -= dt;
          if (this.wakeDue[i] <= 0) {
            this.wakeDue[i] = 0.09;
            this.spray.wake(d.position.x, top, d.position.z, vx, vz, speed);
          }
        }
      }
      this.wasWet[i] = under > 0 ? 1 : 0;
      this.qa.set(prevR[q], prevR[q + 1], prevR[q + 2], prevR[q + 3]);
      this.qb.set(currR[q], currR[q + 1], currR[q + 2], currR[q + 3]);
      d.quaternion.slerpQuaternions(this.qa, this.qb, a);
      d.updateMatrix();
      this.marbles.setMatrixAt(i, d.matrix);
      if (i === this.yours) this.yoursAt.copy(d.position);
      this.drawn[p] = d.position.x;
      this.drawn[p + 1] = d.position.y;
      this.drawn[p + 2] = d.position.z;
      const all = i < this.effects.length ? this.effects[i] : 0;
      if (all & EFFECT.paint && !this.painted[i]) {
        // Rolled through paint: the marble keeps the new colour for the race.
        this.painted[i] = 1;
        this.skin.set(i, PAINTED);
      }
      const flags = all & ~EFFECT.paint;
      this.halos.setMatrixAt(i, flags ? d.matrix : this.hidden);
      if (flags !== this.shown[i]) {
        this.shown[i] = flags;
        // One colour per effect; the one that says most about what happens next wins.
        const paint =
          flags & EFFECT.shield ? 0x4da3ff : flags & EFFECT.boost ? 0xff8a1f : flags & EFFECT.hop ? 0xffe14d : flags & EFFECT.heavy ? 0x30303a : flags & EFFECT.feather ? 0xffffff : 0x4dd08a;
        this.halos.setColorAt(i, this.tint.set(paint));
        if (this.halos.instanceColor) this.halos.instanceColor.needsUpdate = true;
      }
    }
    this.marbles.instanceMatrix.needsUpdate = true;
    this.halos.instanceMatrix.needsUpdate = true;
    // Only for a small field, where each marble is somebody's to follow: a pack seen through the course is a smear.
    this.through.visible = this.seeThrough && this.small && this.active <= TUNING.cameraSmall.upTo;

    if (this.began < 0) this.began = performance.now();
    // At sea the flyover is the opening: the race camera's clock starts where its own opening
    // would have ended, and the camera goes on from where the flyover left it. Held on the whole
    // course from where that stands, the room's beams were in front of the lake.
    const flying = this.flight && this.flyover ? TUNING.flyover.seconds : 0;
    const wall = (performance.now() - this.began) / 1000;
    const seconds = flying ? wall - flying + TUNING.cameraOpenSeconds + TUNING.cameraDescendSeconds : wall;
    let shot: Shot | null = null;
    if (leaders.length > 0) {
      // A small field's camera keeps to the steep places: the one over where it would have stood.
      if (this.side < STEEP && this.steepOnly()) this.side += STEEP;
      // In a small field the leaders may be a long way apart: three of twelve over a third of a
      // course. Held in one picture they are specks, so there the camera goes with the first and
      // whoever of them is near it; one further off counts for less, and then for nothing.
      const F = TUNING.cameraSmall;
      const few = this.small && this.active <= F.upTo;
      const first = leaders[0];
      // At sea a boat a little way off still counts: behind them, low, the camera held three or four
      // of twelve, the rest only somewhere behind it.
      const together = this.sea && this.seaChase ? TUNING.seaChase.together : F.together;
      const group: number[] = [];
      let x = 0;
      let y = 0;
      let z = 0;
      let weight = 0;
      for (const i of leaders) {
        const off = few ? Math.hypot(currP[i * 3] - currP[first * 3], currP[i * 3 + 1] - currP[first * 3 + 1], currP[i * 3 + 2] - currP[first * 3 + 2]) : 0;
        const w = Math.max(0, Math.min(1, (together[1] - off) / (together[1] - together[0])));
        if (w >= 0.5) group.push(i);
        x += currP[i * 3] * w;
        y += currP[i * 3 + 1] * w;
        z += currP[i * 3 + 2] * w;
        weight += w;
      }
      const middle = this.aim.set(x / weight, y / weight, z / weight);
      // With the viewer's own marble, if they asked: it is the middle, and nothing is apart from it.
      const own = this.follow && this.yours >= 0;
      // At sea it holds as many of the leaders as fit, in their order, and looks at their middle:
      // going by who was near the first, it held three or four of twelve once they were strung out.
      if (this.sea && this.seaChase && !own && leaders.length > 0) {
        this.seaFitDue -= dt;
        if (this.seaFitDue <= 0 || this.seaBack === 0) {
          this.seaFitDue = TUNING.seaChase.fitEvery;
          this.seaWant = this.seaFit(leaders, currP);
          if (this.seaBack === 0) {
            this.seaBack = this.seaWant.back;
            this.seaSwing = this.seaWant.swing;
            this.seaUp = this.seaWant.up;
          }
        }
        this.seaHeld = this.seaWant.held;
        this.seaMiddle(leaders.slice(0, this.seaHeld), currP, this.seaMid);
        middle.copy(this.seaMid);
        group.length = 0;
        group.push(...leaders.slice(0, this.seaHeld));
        const C = TUNING.seaChase;
        // Out faster than in, so one getting away is not lost first; round slowly, so it is not seen to swing.
        this.seaBack += (this.seaWant.back - this.seaBack) * (1 - Math.exp(-dt * (this.seaWant.back > this.seaBack ? C.outRate : C.inRate)));
        this.seaSwing += (this.seaWant.swing - this.seaSwing) * (1 - Math.exp(-dt * C.swingRate));
        this.seaUp += (this.seaWant.up - this.seaUp) * (1 - Math.exp(-dt * C.swingRate));
      }
      if (own) middle.copy(this.yoursAt);
      // How fast the leaders are going, smoothed: who the leaders are changes from tick to tick, and so does their middle.
      const moved = dt > 0 ? Math.min(25, middle.distanceTo(this.leadersAt) / dt / this.tempo) : 0;
      this.leadersAt.copy(middle);
      // Which way they are going at sea, over a few seconds: a beat's tacks average out to the way up the course.
      if (this.sea && dt > 0) {
        if (this.seaLastSet) {
          const vx = (middle.x - this.seaLast.x) / dt;
          const vz = (middle.z - this.seaLast.z) / dt;
          const speed = Math.hypot(vx, vz);
          if (speed > 0.3 && speed < 30) {
            const k = 1 - Math.exp(-dt / TUNING.seaChase.turn);
            this.seaDir.x += (vx / speed - this.seaDir.x) * k;
            this.seaDir.y += (vz / speed - this.seaDir.y) * k;
            if (this.seaDir.lengthSq() > 1e-6) this.seaDir.normalize();
          }
        }
        this.seaLast.copy(middle);
        this.seaLastSet = true;
      }
      this.pace += (moved - this.pace) * (1 - Math.exp(-dt * 1.5));
      let apart = 0;
      if (!own) for (const i of group) apart = Math.max(apart, Math.hypot(currP[i * 3] - middle.x, currP[i * 3 + 1] - middle.y, currP[i * 3 + 2] - middle.z));
      this.seaApart += (apart - this.seaApart) * (1 - Math.exp(-dt * 1.5));
      // Further back the faster they go and the further apart they are, to a little over twice as
      // far: at three times, as first tried, a marble was a speck. It comes in more slowly than it goes out.
      const pack = 1 + Math.min(0.8, this.pace / 12) + Math.min(0.5, apart / 10);
      // A small field is not a pack: as near as keeps those it goes with in the picture, and no further than a pack's distance.
      const many = this.small ? Math.max(0, Math.min(1, (this.active - F.upTo) / (F.packFrom - F.upTo))) : 1;
      const near = many < 1 && !own ? Math.min(pack, Math.max(F.least, this.fit(group))) : pack;
      const want = own ? pack * TUNING.cameraFollowClose : (near + (pack - near) * many) * (this.finale ? TUNING.cameraFinal : 1);
      // Not at sea, where it stands low behind them: looking under them put them at the top of the picture.
      this.lift = own || (this.sea && this.seaChase) ? 0 : F.lift * (1 - many);
      this.smallness = 1 - many;
      // Out more quickly for a small field: there it is as near as holds them, and one that gets away is at the picture's edge at once.
      this.back += (want - this.back) * (this.cutting ? 1 : 1 - Math.exp(-dt * (want > this.back ? 2 + (F.out - 2) * (1 - many) : 0.7)));
      // The opening: the whole course held for a moment, then down to the leaders.
      const opening = Math.max(0, Math.min(1, (seconds - TUNING.cameraOpenSeconds) / TUNING.cameraDescendSeconds));
      let k = this.cutting ? 1 : seconds < TUNING.cameraOpenSeconds ? 0 : (1 - Math.exp(-dt * (2.5 + (F.follow - 2.5) * (1 - many)))) * (0.25 + 0.75 * opening);
      // Behind boats at sea it keeps up more closely: at the usual rate it trailed them by four or
      // five units, twice as far as it meant to stand, and a boat thrown on outran it.
      if (this.sea && this.seaChase && opening >= 1 && !this.cutting) k = Math.max(k, 1 - Math.exp(-dt * TUNING.seaChase.follow));
      this.cutting = false;
      this.clip = opening;
      this.look.lerp(middle, k);
      // Ahead of the leaders and off to one side, looking back up the track at the field. In a
      // helix, a small field's camera stands in the middle of it instead: a cut in and a cut out.
      const turn = own ? null : this.helixFor(first);
      if (turn !== this.within) {
        this.within = turn;
        this.sideSince = seconds;
        this.hiddenFor = 0;
        if (turn) this.amid(turn, this.chase);
        else this.place(this.side, this.chase);
      } else this.chase.lerp(turn ? this.amid(turn, new THREE.Vector3()) : this.place(this.side, new THREE.Vector3()), k);
      if (this.fleet && !this.sea && this.riverChase && !own && this.view === 'race') this.chaseRiver(group.length > 0 ? group : [first], middle, dt);
      else this.riverOn = false;
      // A showpiece's own shot, when those being watched have come to one: the leaders, or the viewer's own marble.
      const places: number[] = [];
      for (const i of own ? [this.yours] : leaders) {
        const at = this.alongOf(this.drawn[i * 3], this.drawn[i * 3 + 1], this.drawn[i * 3 + 2]);
        if (at >= 0) places.push(at);
      }
      places.sort((p, q) => q - p);
      // Of eight leaders, the second and the sixth: the very first is often alone and well ahead,
      // and a shot that went up for it showed a loop with nothing in it until the others came.
      const n = places.length - 1;
      // Neither a shot nor a change of side while the picture is taken some other way: nobody would see it.
      if (this.view === 'race') {
        shot = this.direct(n < 0 ? -1 : places[Math.floor(n / 4)], n < 0 ? -1 : places[Math.floor((n * 3) / 4)], seconds, dt, own ? [this.yours] : leaders);
        if (!shot && !this.riverOn) this.keepInSight(own ? [this.yours] : group, seconds, dt);
      } else this.shot = null;
    } else if (this.seaEnd && this.home.length > 0 && this.home[0] * 3 + 2 < this.boatAt.length) {
      // Nobody left racing at sea: go and look at the first home in their berths past the line,
      // from over the course and low in the picture, under the podium that stands at its top.
      const at = new THREE.Vector3();
      for (const b of this.home) at.add(new THREE.Vector3(this.boatAt[b * 3], this.seaEnd.y, this.boatAt[b * 3 + 2]));
      at.divideScalar(this.home.length);
      const line = this.seaEnd;
      const past = new THREE.Vector3(at.x - line.x, 0, at.z - line.z);
      if (past.lengthSq() < 1e-4) past.set(0, 0, 1);
      past.normalize();
      const B = TUNING.berthView;
      const k = 1 - Math.exp(-dt * 1.5);
      this.look.lerp(at.clone().addScaledVector(past, B.beyond), k);
      this.clip *= 1 - k;
      this.lift = 0;
      this.chase.lerp(at.clone().addScaledVector(past, -B.back).setY(at.y + B.up), k);
      this.shot = null;
    } else if (this.standView) {
      // Nobody left racing: go and look at the stands.
      const k = 1 - Math.exp(-dt * 1.5);
      this.look.lerp(this.standView.look, k);
      this.clip *= 1 - k;
      this.lift = 0;
      this.chase.lerp(this.standView.from, k);
      this.shot = null;
    }
    // A rare set piece at sea has a shot of its own while it acts, from the side the camera was
    // already on, looking at it: a cut in and a cut out, as a showpiece's (rule 29).
    const asked = this.view === 'race' && this.cameraPieces ? (this.creatures?.focus() ?? null) : null;
    // Given up once its boats have gone: not put up again for the same piece.
    const piece = asked && asked.name !== this.pieceDone ? asked : null;
    if (!asked) this.pieceDone = '';
    if (piece) {
      if (!this.pieceFrom) {
        // From the side the race camera is on, so the boats go the same way across the picture.
        const off = new THREE.Vector3(this.chase.x - piece.at.x, 0, this.chase.z - piece.at.z);
        if (off.lengthSq() < 1e-4) off.set(0, 0, 1);
        this.pieceOff.copy(off.normalize().multiplyScalar(piece.frame * TUNING.rareLook.shot));
        this.pieceOff.y = piece.frame * TUNING.rareLook.shotUp;
        this.pieceFor.copy(piece.at);
        this.pieceFrom = new THREE.Vector3();
        this.pieceUp = 0;
        this.pieceEmpty = 0;
      }
      // It travels with a creature that swims, at the same offset, smoothly: placed afresh each
      // time the serpent had swum a shot's width, it jumped once a second.
      // Once the kraken throws them it goes with the boats thrown, for a moment: held on the arms,
      // the throw was boats going small in the distance.
      this.pieceThrown = piece.throwing ? this.pieceThrown + dt : 0;
      this.pieceFor.lerp(piece.throwing ? this.leadersAt : piece.at, 1 - Math.exp(-dt * (piece.throwing ? TUNING.rareLook.throwFollow : TUNING.rareLook.shotFollow)));
      this.pieceFrom.copy(this.pieceFor).add(this.pieceOff);
      if (!this.sea) this.fitPiece(dt);
      else this.pieceLook.copy(this.pieceFor);
      this.pieceUp += dt;
      // And comes down once no boat has been near what it looks at for a moment.
      let near = false;
      for (let r = 0; r < this.active && !near; r++) {
        if (Math.hypot(this.boatAt[r * 3] - piece.at.x, this.boatAt[r * 3 + 2] - piece.at.z) < piece.size * TUNING.rareLook.shotNear) near = true;
      }
      this.pieceEmpty = near ? 0 : this.pieceEmpty + dt;
      const over = piece.throwing ? this.pieceThrown > TUNING.rareLook.throwSeconds : this.pieceEmpty > TUNING.rareLook.shotEmpty;
      if (this.pieceUp > TUNING.rareLook.shotLeast && over) {
        this.pieceDone = piece.name;
        this.pieceFrom = null;
      } else shot = { name: 'set piece', a: 0, b: 0, from: this.pieceFrom, at: this.pieceLook, places: [this.pieceFrom] };
    } else {
      this.pieceFrom = null;
      this.pieceFitted = false;
    }
    // The first ball of a volley is seen from over the battery that fires it, out to where it
    // lands: from the race camera the batteries at the water's edge are out of the picture, and
    // the balls seemed to come from nowhere.
    // Beside the gun on the water, on the side the race camera was already on, and a little out
    // from it: behind it is the shore, which stands over the water and hides everything.
    const guns = !shot && this.view === 'race' && this.cameraPieces ? (this.weather?.focus() ?? null) : null;
    if (guns) {
      // Chosen once for the volley: worked out again each frame, it swung across when the race
      // camera, going on with the leaders, passed to the battery's other side.
      if (!this.gunsFrom || !this.gunsFor.equals(guns.gun)) {
        const C = TUNING.weather.cannonLook;
        const out = new THREE.Vector3(guns.lands.x - guns.gun.x, 0, guns.lands.z - guns.gun.z).normalize();
        const side = new THREE.Vector3(-out.z, 0, out.x);
        if (side.dot(new THREE.Vector3(this.chase.x - guns.gun.x, 0, this.chase.z - guns.gun.z)) < 0) side.negate();
        this.gunsFor.copy(guns.gun);
        // Over the gun's shoulder, out along its line of fire; where that would be over the shore
        // (a battery at the water's edge), beside it along the shore, which stands over the water.
        this.gunsFrom = guns.gun.clone().addScaledVector(out, -C.behind).addScaledVector(side, C.aside);
        const lake = this.lakeBox;
        if (this.gunsFrom.x < lake.min.x + 0.3 || this.gunsFrom.x > lake.max.x - 0.3 || this.gunsFrom.z < lake.min.z + 0.3 || this.gunsFrom.z > lake.max.z - 0.3) {
          this.gunsFrom = guns.gun.clone().addScaledVector(side, C.beside).addScaledVector(out, C.out);
        }
        this.gunsFrom.y = guns.gun.y + C.up;
        this.gunsAt = guns.gun.clone().lerp(guns.lands, C.toward);
      }
      shot = { name: 'cannons', a: 0, b: 0, from: this.gunsFrom, at: this.gunsAt, places: [this.gunsFrom] };
    } else this.gunsFrom = null;
    // A geyser's first eruption of the race is seen from the side the race camera is on, through
    // its warning and its column: from the race camera it was a speck at the picture's edge. Each
    // has one: with 300, a geyser goes off every few seconds while the fleet goes by.
    // The winner, at sea or on the river, from as it crosses for `winnerShot.seconds`: from behind it and above,
    // a little to the side towards the middle of the line, going with it on under the banner and
    // into its berth. Held still, the winner glided out of a close shot in about a second; put
    // ahead of it, the camera went on into the berths and stood among the boats there. Then the
    // race camera with the rest still racing, or the first three in their berths.
    if (!shot && (this.sea || (this.fleet && this.line)) && this.view === 'race' && this.cameraPieces && this.home.length > 0) {
      const W = TUNING.winnerShot;
      const b = this.home[0];
      if (b * 3 + 2 < this.drawn.length) {
        const at = new THREE.Vector3().fromArray(this.drawn, b * 3);
        if (this.wonAt < 0) {
          this.wonAt = wall;
          const line = this.seaFinish;
          const on = new THREE.Vector3(this.seaDir.x, 0, this.seaDir.y);
          const across = new THREE.Vector3(-on.z, 0, on.x);
          if (line) {
            const along = line[1].clone().sub(line[0]).setY(0).normalize();
            on.set(-along.z, 0, along.x);
            if (on.dot(new THREE.Vector3(this.seaDir.x, 0, this.seaDir.y)) < 0) on.negate();
            const middle = line[0].clone().add(line[1]).multiplyScalar(0.5);
            across.copy(along).multiplyScalar(Math.sign(middle.clone().sub(at).dot(along)) || 1);
          } else if (!this.sea && this.line) {
            // On the river: the way the line is crossed, and across it towards its middle.
            const L = this.line;
            on.set(L.dir[0], 0, L.dir[2]).normalize();
            const side = new THREE.Vector3(L.side[0], 0, L.side[2]).normalize();
            across.copy(side).multiplyScalar(Math.sign((L.pos[0] - at.x) * side.x + (L.pos[2] - at.z) * side.z) || 1);
          }
          // Where the camera stands from the winner, kept the same all the shot.
          this.winFrom.copy(on).multiplyScalar(-W.back).addScaledVector(across, W.aside).setY(W.up);
          this.winAt.copy(at);
        }
        if (wall - this.wonAt < W.seconds) {
          // Eased after the winner, so its glide and the waves do not shake the picture.
          this.winAt.lerp(at, 1 - Math.exp(-dt * W.follow));
          const from = this.winAt.clone().add(this.winFrom);
          const look = this.winAt.clone().setY(this.winAt.y + W.look);
          shot = { name: 'winner', a: 0, b: 0, from, at: look, places: [from] };
        }
      }
    }
    const river = this.sea ? null : riverGeyser(this.track);
    if (river) {
      const R = TUNING.boatTrack.geyserShot;
      const now = performance.now() / 1000;
      const tossed = this.newlyTossed;
      this.newlyTossed = [];
      // The first boat near the line: the geyser's shot is not up, so the winner is seen crossing it.
      let lead = -1;
      for (let b = 0; b * 3 + 2 < this.boatAt.length; b++) lead = Math.max(lead, this.alongOf(this.boatAt[b * 3], this.boatAt[b * 3 + 1], this.boatAt[b * 3 + 2]));
      const nearLine = this.track.marks.home !== undefined && lead >= this.track.marks.home - R.clear;
      if (shot || this.view !== 'race' || !this.cameraPieces || nearLine) {
        if (this.riverToss) this.riverTossEnded = wall;
        this.riverToss = null;
      }
      else {
        // Up only when the race says a boat is in the column, never for the geyser alone: on its
        // own clock it goes off with nobody near, and held for it the shot stood on an empty
        // geyser while the winner crossed the line.
        // And only for a boat among the first `leaders` racing: thrown at the back of the field,
        // it showed the last boats while the leaders were somewhere else.
        const home = new Set(Array.from(this.home, (m) => (this.hullOf && m < this.hullOf.length ? this.hullOf[m] : m)));
        const alongs: number[] = [];
        for (let b = 0; b * 3 + 2 < this.boatAt.length; b++) if (!home.has(b)) alongs.push(this.alongOf(this.boatAt[b * 3], this.boatAt[b * 3 + 1], this.boatAt[b * 3 + 2]));
        const leading = (b: number): boolean => {
          if (b * 3 + 2 >= this.boatAt.length) return false;
          const at = this.alongOf(this.boatAt[b * 3], this.boatAt[b * 3 + 1], this.boatAt[b * 3 + 2]);
          return alongs.filter((a) => a > at).length < R.leaders;
        };
        if (!this.riverToss && tossed.some(leading) && wall - this.riverTossEnded >= R.gap) {
          const k = Math.max(0, Math.min(this.track.samples.length - 1, Math.round(river.distance / TUNING.sampleSpacing)));
          const s = this.track.samples[k];
          const on = new THREE.Vector3(s.tan[0], 0, s.tan[2]).normalize();
          const side = new THREE.Vector3(s.side[0], 0, s.side[2]).normalize();
          // Towards the low bank, which the geyser stands nearer to: out past the lower deck and
          // above it, looking back across, so a boat thrown over the bank comes towards the camera.
          if ((river.at[0] - s.pos[0]) * side.x + (river.at[2] - s.pos[2]) * side.z < 0) side.negate();
          const at = new THREE.Vector3(...river.at);
          const from = at.clone().addScaledVector(on, -R.back).addScaledVector(side, R.aside);
          from.y += R.up;
          const look = at.clone().addScaledVector(on, R.ahead).addScaledVector(side, R.toward);
          look.y += R.look;
          this.riverToss = { from, stood: from.clone(), vent: at.clone(), at: look, since: wall, boats: new Map() };
        }
        const T = this.riverToss;
        if (T) {
          for (const b of tossed) if (leading(b) && !T.boats.has(b)) T.boats.set(b, b < this.landCount.length ? this.landCount[b] : 0);
          // Each boat it threw, until it has come down and a moment more, or could not have
          // stayed up any longer: it follows the one furthest from the column through the air to
          // wherever it lands, and goes along with it. Looking at the middle of them from where
          // it first stood, a boat thrown onto the lower deck came down under the picture.
          const mean = new THREE.Vector3();
          let up = 0;
          let far = -1;
          for (const [b, landings] of T.boats) {
            const landed = b < this.landCount.length && this.landCount[b] > landings;
            const done = landed ? now - this.landedAt[b] > R.after : now - (this.tossAt[b] ?? now) > R.most;
            if (done || b * 3 + 2 >= this.boatAt.length) continue;
            const x = this.boatAt[b * 3], y = this.boatAt[b * 3 + 1], z = this.boatAt[b * 3 + 2];
            const d = (x - T.vent.x) ** 2 + (z - T.vent.z) ** 2;
            if (d > far) {
              far = d;
              mean.set(x, y, z);
            }
            up++;
          }
          if (up === 0 || wall - T.since > R.longest) {
            this.riverToss = null;
            this.riverTossEnded = wall;
          } else {
            const ease = 1 - Math.exp(-dt * R.follow);
            T.at.lerp(mean, ease);
            T.from.lerp(T.stood.clone().add(new THREE.Vector3(mean.x - T.vent.x, 0, mean.z - T.vent.z).multiplyScalar(R.carry)), ease);
            shot = { name: 'geyser', a: 0, b: 0, from: T.from, at: T.at, places: [T.from] };
          }
        }
      }
    }
    const vent = !shot && !river && this.view === 'race' && this.cameraPieces ? (this.geysers?.focus() ?? null) : null;
    if (vent && !this.ventsSeen.has(vent.k)) {
      if (!this.ventFrom || this.ventOn !== vent.k) {
        const C = TUNING.geyserLook;
        // Three quarters from the side of the way the boats are going, so a boat it throws goes
        // up and over across the picture: from behind, the boats tossed went away from the
        // camera and were small by the time they came down.
        const on = new THREE.Vector3(vent.at.x - this.chase.x, 0, vent.at.z - this.chase.z);
        if (on.lengthSq() < 1e-4) on.set(0, 0, 1);
        on.normalize();
        const side = new THREE.Vector3(-on.z, 0, on.x).multiplyScalar(this.tower === 'left' ? 1 : -1);
        this.ventOn = vent.k;
        this.ventFrom = vent.at.clone().addScaledVector(side, C.shotBack * C.shotSide).addScaledVector(on, -C.shotBack * Math.sqrt(1 - C.shotSide * C.shotSide));
        this.ventFrom.y += C.shotUp;
        this.ventAt = vent.at.clone().addScaledVector(on, C.shotAhead);
        this.ventAt.y += C.shotLook;
      }
      shot = { name: 'geyser', a: 0, b: 0, from: this.ventFrom, at: this.ventAt, places: [this.ventFrom] };
    } else if (this.ventFrom && !shot && this.view === 'race' && this.tossAt.some((t) => t >= 0)) {
      // Up until every boat it tossed has come down: one thrown late in the eruption landed after it.
      shot = { name: 'geyser', a: 0, b: 0, from: this.ventFrom, at: this.ventAt, places: [this.ventFrom] };
    } else if (this.ventFrom) {
      // Down once it has erupted: latched, so it is not put up again for the same geyser.
      if (this.ventOn >= 0) this.ventsSeen.add(this.ventOn);
      this.ventFrom = null;
      this.ventOn = -1;
    }
    this.flying = wall < flying;
    if (this.flying) {
      shot = this.flown(wall / flying);
      if (shot) {
        this.chase.copy(shot.from);
        this.look.copy(shot.at);
      }
    }
    // A cut, both ways: the race camera has gone on with the leaders meanwhile, so it is where it
    // should be. At sea it eases back out of a shot instead: cut, the view turned a long way round
    // and the way the boats were going was lost.
    this.framed = shot && shot !== this.shot ? shot.name : null;
    if (shot) {
      this.easeFrom.copy(shot.from);
      this.easeAt.copy(shot.at);
      this.wasShot = true;
    } else if (this.wasShot) {
      this.wasShot = false;
      this.ease = this.sea && this.seaChase && !this.flying ? 1 : 0;
    }
    this.camera.position.copy(shot ? shot.from : this.chase);
    // The winner's shot goes with it under the finish's banner, which then lay across the picture.
    if (this.marks?.banner) this.marks.banner.visible = shot?.name !== 'winner';
    this.sight.copy(shot ? shot.at : this.look);
    if (!shot && this.sea && this.seaChase && !this.within) this.sight.add(this.seaAside);
    if (!shot && this.ease > 0) {
      const e = this.ease * this.ease * (3 - 2 * this.ease);
      this.camera.position.lerp(this.easeFrom, e);
      this.sight.lerp(this.easeAt, e);
      this.ease = Math.max(0, this.ease - dt / TUNING.seaChase.easeOut);
    }
    this.camera.lookAt(this.sight);
    if (!shot && this.lift > 0) {
      // Stood near a small field, the camera looks a little under it. The first of them is the
      // nearest to the camera and so the lowest in the picture, and the foot of the picture is
      // where the vote and the meter stand.
      const down = this.lift * this.camera.position.distanceTo(this.sight) * Math.tan((this.camera.fov * Math.PI) / 360);
      this.camera.lookAt(this.rayTo.set(0, 1, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(-down).add(this.sight));
    }
    // What stands close in front of the race camera is left out of the picture: stood near a
    // small field it goes by supports and under decks, and one a few units off is a third of
    // the picture wide.
    this.cutAway(!this.cutaway ? 0 : shot ? (shot.near ?? 0) : this.cutFor() * this.clip * this.smallness);
    // Another view, if the viewer has asked for one: once the race has opened as every race does.
    const view = seconds < TUNING.cameraOpenSeconds + TUNING.cameraDescendSeconds ? 'race' : this.view;
    if (view === 'high' && leaders.length > 0) this.fromHigh(leaders, currP, dt);
    else this.highBack = 0;
    if (view === 'free') this.fromHand();
    else this.letGo();
    this.wentWith.copy(this.look);
    if (this.yours >= 0) {
      // Facing the camera, and no smaller on the screen than it is from a pack's length away.
      this.marker.position.copy(this.yoursAt);
      this.marker.quaternion.copy(this.camera.quaternion);
      this.marker.scale.setScalar(Math.max(1, this.camera.position.distanceTo(this.yoursAt) / TUNING.yoursNear));
    }
    const clock = performance.now();
    // While the winner's shot is up nothing but the winner is pointed out: a viewer's `!me` or a
    // card ringed the boat in third beside it, and the ring read as the winner's.
    const winning = this.shotName === 'winner';
    for (const ping of this.pings) {
      if (ping.marble < 0) continue;
      if (winning && ping.marble !== this.home[0]) {
        ping.group.visible = false;
        continue;
      }
      if (clock > ping.until || ping.marble >= this.active) {
        ping.marble = -1;
        ping.group.visible = false;
        continue;
      }
      ping.group.position.fromArray(this.drawn, ping.marble * 3);
      ping.group.quaternion.copy(this.camera.quaternion);
      ping.group.scale.setScalar(Math.max(1, this.camera.position.distanceTo(ping.group.position) / TUNING.yoursNear));
      ping.group.visible = true;
    }
    // The water and its spray keep the race's time, not the wall's.
    waterTick(dt * this.tempo);
    if (this.seaClock !== null) this.sea?.at(this.seaClock);
    else this.sea?.tick(dt * this.tempo);
    this.marks?.tick(dt * this.tempo, this.sea ? this.seaHeight : null);
    this.geysers?.tick(dt * this.tempo, this.sea ? this.seaHeight : null);
    if (this.sea) this.weather?.tick(dt * this.tempo, this.seaHeight, this.camera.position);
    else if (this.riverWater) this.weather?.tick(dt * this.tempo, this.riverWater, this.camera.position);
    if (this.sea) this.creatures?.tick(dt * this.tempo, this.seaHeight);
    else if (this.riverWater) {
      const water = this.riverWater;
      const level = this.riverLevel;
      this.creatures?.tick(dt * this.tempo, (x, z) => water(x, z) - level);
    }
    this.spray?.update(dt * this.tempo);
    this.splashes?.update(dt * this.tempo);
    if (this.riverSwirl) {
      const sw = this.riverSwirl;
      sw.time.value += dt * this.tempo;
      const want = sw.state === 1 ? 1 : 0;
      // Forms over a second and a half; fades over three when it lets go, as at sea.
      sw.shown += (want - sw.shown) * (1 - Math.exp(-dt * (want ? 1.5 : 0.7)));
      (sw.mesh.material as THREE.ShaderMaterial).uniforms.uShown.value = sw.shown;
      sw.mesh.visible = sw.shown > 0.01;
    }
    this.present();
  }

  /** Draw the frame: the race, and over a corner of it the photo of the finish while that is up. */
  /**
   * Have everything solid cast a shadow and take one. Called again whenever a model arrives.
   * Solid is told by what a thing is drawn with: the course, the models, the marbles are lit
   * (MeshStandardMaterial). What is flat paint or drawn over the picture (the line, a pad's patch,
   * the rings and pointers, a card's shell, water) is not, and does neither.
   */
  private shade(): void {
    if (!this.sun) return;
    this.scene.traverse((thing) => {
      const mesh = thing as THREE.Mesh;
      if (!mesh.isMesh) return;
      const lit = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).every((m) => (m as THREE.MeshStandardMaterial).isMeshStandardMaterial && !m.transparent);
      mesh.castShadow = lit;
      mesh.receiveShadow = lit;
    });
  }

  /**
   * Lay the sun's shadow picture over the ground round `at`, wide enough for a camera standing
   * `off` from it. Its size goes up in steps and its middle moves a whole dot at a time: moved
   * smoothly, every shadow's edge would crawl. The shadows are then drawn afresh by the next
   * picture taken, with whatever that picture's camera can see.
   */
  private light(at: THREE.Vector3, off: number): void {
    const sun = this.sun;
    if (!sun) return;
    const want = Math.min(TUNING.shadowMost, Math.max(TUNING.shadowLeast, off * TUNING.shadowReach));
    const half = Math.min(TUNING.shadowMost, TUNING.shadowLeast * 1.25 ** Math.ceil(Math.log(want / TUNING.shadowLeast) / Math.log(1.25)));
    const picture = sun.shadow.camera;
    if (picture.right !== half) {
      picture.left = -half;
      picture.right = half;
      picture.top = half;
      picture.bottom = -half;
      picture.updateProjectionMatrix();
    }
    const dot = (half * 2) / TUNING.shadowMapSize;
    const across = Math.round(at.dot(this.sunAcross) / dot) * dot;
    const up = Math.round(at.dot(this.sunUp) / dot) * dot;
    sun.target.position.set(0, 0, 0).addScaledVector(this.sunAcross, across).addScaledVector(this.sunUp, up).addScaledVector(this.sunFrom, at.dot(this.sunFrom));
    sun.position.copy(sun.target.position).addScaledVector(this.sunFrom, TUNING.shadowFrom);
    sun.target.updateMatrixWorld();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /**
   * How far back the race camera need stand, on the side it is on, to have some marbles in the
   * picture: a number of its usual distance, as `back` is. Worked out from where it is looking
   * now, which is behind the leaders when they are going fast, so their speed is in it.
   */
  private fit(marbles: readonly number[]): number {
    const [sx, sy, sz] = SIDES[this.side];
    const far = Math.hypot(sx, sy, sz);
    // Looking from the side to the middle: forward, and the picture's across and up.
    const fx = -sx / far;
    const fy = -sy / far;
    const fz = -sz / far;
    const flat = Math.hypot(fx, fz);
    const ax = -fz / flat;
    const az = fx / flat;
    const ux = -az * fy;
    const uy = az * fx - ax * fz;
    const uz = ax * fy;
    const tall = Math.tan((this.camera.fov * Math.PI) / 360) * TUNING.cameraSmall.inside;
    const wide = tall * this.camera.aspect;
    let need = 0;
    for (const i of marbles) {
      const x = this.drawn[i * 3] - this.look.x;
      const y = this.drawn[i * 3 + 1] - this.look.y;
      const z = this.drawn[i * 3 + 2] - this.look.z;
      const across = Math.abs(x * ax + z * az);
      const up = Math.abs(x * ux + y * uy + z * uz);
      // One further off than the middle is in a wider part of the picture, and needs less.
      need = Math.max(need, Math.max(across / wide, up / tall) - (x * fx + y * fy + z * fz));
    }
    return need / far;
  }

  /**
   * How far in front of the race camera the scenery is left out: as far as the further of
   * `cameraNear`, but no nearer than `cameraNearClear` to a marble that is in the picture, so
   * that none is left with nothing under it; and never under the nearer of `cameraNear`.
   */
  private cutFor(): number {
    const [least, most] = TUNING.cameraNear;
    // Nothing to work out for a pack: the cut is not for one.
    if (this.smallness <= 0) return least;
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(this.rayFrom);
    let nearest = Infinity;
    for (let i = 0; i < this.active; i++) {
      const at = this.rayTo.fromArray(this.drawn, i * 3);
      const off = (at.x - this.camera.position.x) * this.rayFrom.x + (at.y - this.camera.position.y) * this.rayFrom.y + (at.z - this.camera.position.z) * this.rayFrom.z;
      if (off <= 0 || off >= nearest) continue;
      // In the picture, or just out of it.
      at.project(this.camera);
      if (Math.abs(at.x) <= 1.2 && Math.abs(at.y) <= 1.2) nearest = off;
    }
    return Math.max(least, Math.min(most, nearest - TUNING.cameraNearClear));
  }

  /** Have the course and the kit not drawn nearer the picture's camera than this, as it now stands and looks. 0 for all of them. */
  private cutAway(distance: number): void {
    this.cutAt = distance;
    if (distance <= 0) {
      this.cut.constant = 1e6;
      return;
    }
    this.camera.getWorldDirection(this.cut.normal);
    this.cut.constant = -this.cut.normal.dot(this.camera.position) - distance;
  }

  /** Mark something as scenery the race camera may leave out of the picture when it is close in front of it. */
  private cuttable(thing: THREE.Object3D): void {
    thing.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(part.material) ? part.material : [part.material]) (material as THREE.Material).clippingPlanes = [this.cut];
    });
  }

  /**
   * Whether the race camera keeps to its steep places: stood near a small field, where a wall
   * beside a marble hides it from every low one. Any one steep place, never left, saw the
   * leaders of twelve more often than all eight with the camera choosing among them.
   */
  private steepOnly(): boolean {
    return this.steep && this.small && this.active <= TUNING.cameraSmall.upTo && !(this.sea && this.seaChase);
  }

  /**
   * Where the race camera stands: at sea, low behind the leaders along the way they are going, so
   * the water reaches away to the far shore ahead of them; elsewhere, one of its places.
   */
  private place(side: number, out: THREE.Vector3): THREE.Vector3 {
    if (!this.sea || !this.seaChase) return this.beside(side, out);
    // As far back as holds those it goes with, not by how fast they go: by the pack's rule it stood
    // a dozen units off and a boat was a speck.
    const C = TUNING.seaChase;
    const back = this.seaBack > 0 ? this.seaBack : Math.min(C.most, C.back + C.apart * this.seaApart);
    return this.seaFrom(this.look, back, this.seaSwing, this.seaUp > 0 ? this.seaUp : C.up, out);
  }

  /** Which way, flat, the race camera at sea looks: the way the boats go, swung round by `swing` on the side away from the tower. */
  private seaFacing(swing: number): [number, number] {
    const turn = this.tower === 'left' ? -swing : swing;
    const c = Math.cos(turn);
    const n = Math.sin(turn);
    // Swung so it stands further to the right of the boats (the tower's side), looking across to the left.
    return [this.seaDir.x * c - this.seaDir.y * n, this.seaDir.x * n + this.seaDir.y * c];
  }

  /** Where the race camera at sea stands for a middle, a distance and a swing; sets `seaAside`, which its sight has too. */
  private seaFrom(at: THREE.Vector3, back: number, swing: number, up: number, out: THREE.Vector3): THREE.Vector3 {
    const C = TUNING.seaChase;
    const [fx, fz] = this.seaFacing(swing);
    // Stood a little to the right of them, so they are left of the middle, clear of the tower.
    // Camera and sight both, so it looks the same way.
    const aside = this.tower === 'right' ? back * C.aside : this.tower === 'left' ? -back * C.aside : 0;
    this.seaAside.set(-fz * aside, 0, fx * aside);
    return out.set(at.x - fx * back, at.y + back * up, at.z - fz * back).add(this.seaAside);
  }

  /** The middle of some boats at sea: halfway across what they cover, so the first and the last are as far from it. */
  private seaMiddle(boats: readonly number[], at: Float32Array, out: THREE.Vector3): THREE.Vector3 {
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    let y = 0;
    for (const i of boats) {
      x0 = Math.min(x0, at[i * 3]);
      x1 = Math.max(x1, at[i * 3]);
      z0 = Math.min(z0, at[i * 3 + 2]);
      z1 = Math.max(z1, at[i * 3 + 2]);
      y += at[i * 3 + 1];
    }
    return out.set((x0 + x1) / 2, y / Math.max(1, boats.length), (z0 + z1) / 2);
  }

  /**
   * How the race camera at sea holds the most of the leaders it can: the first k of them, for
   * k from all down to one, at the least distance up to `fitMost`, trying each swing round from
   * behind and each height, that has all k in the picture, clear of the tower and the strip
   * along the top. Tried with a camera of its own, as it would stand, so what counts is what the
   * picture shows. Allowed to stand back as far as held them all, strung out they were specks.
   */
  /**
   * What the race camera at sea holds with the leaders: a whirlpool's edge, four points round it,
   * while it holds boats and for `poolKeep` after it lets them go, once the first is within
   * `poolNear` of it; else the finish's posts once the first is within `finishNear`; else nothing.
   */
  private seaHeldToo(x: number, z: number): THREE.Vector3[] {
    const C = TUNING.seaChase;
    const now = performance.now() / 1000;
    for (const pool of this.seaPools) {
      const live = pool.state === 1 || (pool.state === 2 && now - pool.since < C.poolKeep);
      if (!live || Math.hypot(x - pool.at.x, z - pool.at.z) > C.poolNear) continue;
      const r = pool.radius * C.poolEdge;
      return [[r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => pool.at.clone().add(new THREE.Vector3(dx, 0, dz)));
    }
    if (this.seaFinish && this.seaEnd && Math.hypot(x - this.seaEnd.x, z - this.seaEnd.z) < C.finishNear) return this.seaFinish;
    return [];
  }

  private seaFit(leaders: readonly number[], at: Float32Array, withPosts = true): { back: number; swing: number; up: number; held: number } {
    const C = TUNING.seaChase;
    const probe = this.probe;
    probe.fov = this.camera.fov;
    probe.aspect = this.camera.aspect;
    probe.near = this.camera.near;
    probe.far = this.camera.far;
    probe.updateProjectionMatrix();
    const mid = new THREE.Vector3();
    const from = new THREE.Vector3();
    const p = new THREE.Vector3();
    const aside = this.seaAside.clone();
    let found: { back: number; swing: number; up: number; held: number } | null = null;
    for (let k = leaders.length; k >= 1 && !found; k--) {
      const boats = leaders.slice(0, k);
      this.seaMiddle(boats, at, mid);
      // Near the finish its posts are held too, and the middle moved to take them in: the line is what the race is now about.
      const posts = withPosts ? this.seaHeldToo(at[leaders[0] * 3], at[leaders[0] * 3 + 2]) : [];
      if (posts.length > 0) {
        const n = boats.length;
        mid.multiplyScalar(n);
        for (const q of posts) mid.add(q);
        mid.multiplyScalar(1 / (n + posts.length));
      }
      for (const [swing, up] of C.views) {
        for (let back = C.back; back <= C.fitMost + 1e-6; back += C.fitStep) {
          this.seaFrom(mid, back, swing, up, from);
          probe.position.copy(from);
          probe.lookAt(p.copy(mid).add(this.seaAside));
          probe.updateMatrixWorld();
          let all = true;
          for (let j = 0; j < boats.length + posts.length; j++) {
            if (j < boats.length) p.set(at[boats[j] * 3], at[boats[j] * 3 + 1], at[boats[j] * 3 + 2]);
            else p.copy(posts[j - boats.length]);
            p.project(probe);
            const x = this.tower === 'left' ? -p.x : p.x;
            const inside = p.z < 1 && Math.abs(p.x) < C.inside && p.y > -C.inside && p.y < C.top;
            const tower = this.tower !== 'off' && x > C.towerFrom && p.y > C.towerBelow;
            if (!inside || tower) {
              all = false;
              break;
            }
          }
          if (all) {
            // Swung round or stood higher only for a good deal nearer: each is a camera seen to move.
            if (!found || back < found.back - C.fitBetter) found = { back, swing, up, held: k };
            break;
          }
        }
      }
    }
    this.seaAside.copy(aside);
    // Where holding the posts leaves out more than half the leaders, the boats alone.
    if (withPosts && this.seaHeldToo(at[leaders[0] * 3], at[leaders[0] * 3 + 2]).length > 0 && (!found || found.held < Math.ceil(leaders.length / 2))) {
      const plain = this.seaFit(leaders, at, false);
      if (!found || plain.held > found.held) return plain;
    }
    return found ?? { back: C.back, swing: 0, up: C.up, held: 1 };
  }

  /**
   * How many boats still racing were in the last picture, and how many of those were clear of the
   * tower (`stats().inView`): for measuring the race camera at sea, which held three or four of a
   * strung-out twelve. A boat is in the picture when its middle is inside 95% of it.
   */
  readonly inView = { boats: 0, clear: 0, of: 0, under: 0 };
  private readonly viewAt = new THREE.Vector3();
  private countInView(): void {
    if (!this.fleet) return;
    const home = new Set(this.home);
    let boats = 0;
    let clear = 0;
    let of = 0;
    this.inView.under = 0;
    for (let i = 0; i < this.fleet.count; i++) {
      if (home.has(i)) continue;
      of++;
      const p = this.viewAt.fromArray(this.drawn, i * 3).project(this.camera);
      if (p.z > 1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.95) continue;
      boats++;
      // Under the meter and a vote, along the foot of the picture.
      if (p.y < TUNING.riverChase.foot && Math.abs(p.x) < 0.45) this.inView.under++;
      // The tower stands right of the middle, from the top to a little over halfway down (or left).
      const x = this.tower === 'left' ? -p.x : p.x;
      if (this.tower !== 'off' && x > 0.34 && x < 0.6 && p.y > 0.15) continue;
      clear++;
    }
    this.inView.boats = boats;
    this.inView.clear = clear;
    this.inView.of = of;
  }

  /** Where the race camera stands, for one of the places it may stand in. */
  private beside(side: number, out: THREE.Vector3): THREE.Vector3 {
    const [x, y, z] = SIDES[side];
    return out.set(this.look.x + x * this.back, this.look.y + y * this.back, this.look.z + z * this.back);
  }

  /**
   * The high view: from high over the middle of the leaders, far enough off to hold them all,
   * and further the more they are spread. It comes after them and never cuts.
   */
  private fromHigh(leaders: readonly number[], at: Float32Array, dt: number): void {
    const H = TUNING.cameraHigh;
    const middle = this.rayTo.set(0, 0, 0);
    for (const i of leaders) middle.add(this.rayFrom.fromArray(at, i * 3));
    middle.multiplyScalar(1 / leaders.length);
    let spread = 0;
    for (const i of leaders) spread = Math.max(spread, this.rayFrom.fromArray(at, i * 3).distanceTo(middle));
    const back = H.least + spread * H.per;
    if (this.highBack === 0) {
      this.highAt.copy(middle);
      this.highBack = back;
    } else {
      const k = 1 - Math.exp(-dt * H.follow);
      this.highAt.lerp(middle, k);
      this.highBack += (back - this.highBack) * k;
    }
    this.camera.position.copy(this.highAt).addScaledVector(this.rayFrom.set(H.from[0], H.from[1], H.from[2]).normalize(), this.highBack);
    this.sight.copy(this.highAt);
    this.camera.lookAt(this.sight);
    this.cutAway(0);
  }

  /**
   * The free view: the camera is the viewer's hand's. Taken from wherever the picture was being
   * taken, or from where the hand left it in the race before; then turned, moved and brought
   * nearer by the hand, and carried along with the leaders meanwhile.
   */
  private fromHand(): void {
    const F = TUNING.cameraFree;
    if (!this.hand) {
      this.hand = new OrbitControls(this.camera, this.renderer.domElement);
      this.hand.enableDamping = true;
      this.hand.minDistance = F.nearest;
      this.hand.maxDistance = F.furthest;
      this.hand.maxPolarAngle = ((90 - F.floor) * Math.PI) / 180;
    }
    const hand = this.hand;
    if (!this.handed) {
      hand.target.copy(this.sight);
      if (this.handSet) this.camera.position.copy(this.sight).add(this.handFrom);
      hand.enabled = true;
      this.handed = true;
    } else {
      if (!this.parked) hand.target.add(this.rayTo.copy(this.look).sub(this.wentWith));
      this.camera.position.copy(hand.target).add(this.handFrom);
    }
    // What it looks at moves only when the hand moves it across: from then it is left where it is put.
    this.rayTo.copy(hand.target);
    hand.update();
    if (hand.target.distanceToSquared(this.rayTo) > 1e-8) this.parked = true;
    this.sight.copy(hand.target);
    this.handFrom.copy(this.camera.position).sub(hand.target);
    this.handSet = true;
    this.cutAway(0);
  }

  /** The hand no longer has the camera. */
  private letGo(): void {
    this.handed = false;
    this.parked = false;
    if (this.hand) this.hand.enabled = false;
  }

  /** Have the free view go with the leaders again, from as far off and the same way round as the hand left it. */
  rejoin(): void {
    this.handed = false;
    this.parked = false;
  }

  /** Where the race camera stands in the middle of a helix: on the line it winds round, over those it goes with. */
  private amid(helix: Helix, out: THREE.Vector3): THREE.Vector3 {
    return out.set(helix.x, this.look.y + TUNING.cameraHelix.rise, helix.z);
  }

  /**
   * The helix a small field's camera is to stand in the middle of, if the first of those it goes
   * with is in one. Not one given up this race, and with some room at each end: who is first
   * changes from tick to tick, and a camera that cut in and out as two marbles traded the lead
   * at a helix's mouth would flicker.
   */
  private helixFor(first: number): Helix | null {
    if (!this.helixMiddle || !this.steepOnly()) return null;
    const H = TUNING.cameraHelix;
    const along = this.alongOf(this.drawn[first * 3], this.drawn[first * 3 + 1], this.drawn[first * 3 + 2]);
    // In the air a moment: where it was.
    if (along < 0) return this.within;
    if (this.within && this.within !== this.helixOff && along >= this.within.a - H.out && along <= this.within.b + H.in) return this.within;
    return this.helixes.find((h) => h !== this.helixOff && along >= h.a + H.in && along <= h.b - H.out) ?? null;
  }

  /** Whether a marble can be seen from a place: nothing of the course or the kit in the way. */
  private clearTo(from: THREE.Vector3, i: number, skip = 0.5): boolean {
    // The top of the marble: one whose upper half shows over a wall is seen.
    const to = this.rayTo.fromArray(this.drawn, i * 3).setY(this.drawn[i * 3 + 1] + TUNING.marbleRadius).sub(from);
    const far = to.length() - TUNING.marbleRadius;
    // Not from the camera's own place, nor into the marble: from half a unit out, or from as far out as the race camera draws nothing, to the marble's skin.
    if (far <= skip) return true;
    to.normalize();
    return !this.solid.between(from.x + to.x * skip, from.y + to.y * skip, from.z + to.z * skip, from.x + to.x * far, from.y + to.y * far, from.z + to.z * far);
  }

  /** The share of some marbles, the first four of them, that can be seen from a place. */
  private seen(from: THREE.Vector3, marbles: readonly number[]): number {
    // What the race camera leaves out of the picture is not in its way either: as far as it was leaving out when it last drew.
    const skip = Math.max(0.5, this.cutAt);
    let clear = 0;
    let asked = 0;
    for (const i of marbles) {
      if (asked === 4) break;
      asked++;
      if (this.clearTo(from, i, skip)) clear++;
    }
    return asked === 0 ? 1 : clear / asked;
  }

  /**
   * What a still camera shows of the race: nothing, or more the more of those being watched it
   * shows. A marble is shown when it is in the picture, not at the very edge of it nor at its
   * foot, with nothing in the way. One of those watched is enough; with none of them, a few of the rest of the
   * field are, since a shot of a gate the leaders have gone through is still a shot of the race
   * while the field comes through behind them. The race camera is always looking at those it
   * follows and need only ask what is in the way (`seen`); a shot looks at its showpiece, and
   * they may not have come to it, or may have left.
   */
  private shows(from: THREE.Vector3, at: THREE.Vector3, watched: readonly number[], skip = 0.5): number {
    const S = TUNING.shots;
    const probe = this.probe;
    probe.fov = this.camera.fov;
    probe.aspect = this.camera.aspect;
    probe.near = NEAR;
    probe.far = this.camera.far;
    probe.updateProjectionMatrix();
    probe.position.copy(from);
    probe.lookAt(at);
    probe.updateMatrixWorld();
    const inPicture = (i: number): boolean => {
      const p = this.rayFrom.fromArray(this.drawn, i * 3).project(probe);
      // Not at the foot: the vote and the meter stand there, and a marble that low in a shot from in front is on its way out under the camera.
      return Math.abs(p.x) <= S.inside && p.y <= S.inside && p.y >= -S.foot && Math.abs(p.z) <= 1;
    };
    let own = 0;
    for (const i of watched) if (inPicture(i) && this.clearTo(from, i, skip)) own++;
    if (own > 0) return own * 10;
    // No more than `ask` lines drawn: a corkscrew full of marbles is all in the picture and all hidden.
    let others = 0;
    let asked = 0;
    for (let i = 0; i < this.active && others < S.few && asked < S.ask; i++) {
      if (watched.includes(i) || !inPicture(i)) continue;
      asked++;
      if (this.clearTo(from, i, skip)) others++;
    }
    return others < S.few ? 0 : 1;
  }

  /**
   * The place of a shot's to show the race from, if any of them shows it at all. The first that
   * does, in the order they were worked out, clearest first: those places were chosen by eye, and
   * another is taken only for showing a good deal more of those watched (`gain` of them).
   */
  private placeFor(shot: Shot, watched: readonly number[]): THREE.Vector3 | null {
    const more = Math.max(1, Math.ceil(TUNING.cameraSides.gain * watched.length)) * 10;
    let best: THREE.Vector3 | null = null;
    let most = 0;
    for (const place of shot.places) {
      const score = this.shows(place, shot.at, watched, this.cutaway ? shot.near : undefined);
      // A place that shows only others of the field counts as showing none of those watched.
      if (score > 0 && (best === null || score >= Math.floor(most / 10) * 10 + more)) {
        most = score;
        best = place;
      }
    }
    return best;
  }

  /**
   * Keep those being watched in the race camera's sight. It stands on one side of them, and the
   * course may be in between. When it has not been able to see half of them for a while, it
   * cuts to whichever of the other sides shows them best.
   */
  private keepInSight(marbles: readonly number[], seconds: number, dt: number): void {
    if (seconds < TUNING.cameraOpenSeconds + TUNING.cameraDescendSeconds) return;
    const S = TUNING.cameraSides;
    this.sightDue -= dt;
    if (this.sightDue > 0) return;
    this.sightDue = S.every;
    if (this.sea && this.seaChase) return;
    if (this.sea && this.sides) {
      this.behindAtSea(marbles, seconds);
      return;
    }
    const share = this.seen(this.chase, marbles);
    this.views.checks++;
    if (share >= 0.5) {
      this.views.clear++;
      this.hiddenFor = 0;
      return;
    }
    this.hiddenFor += S.every;
    if (marbles.length > 0 && this.unseen.at.length < 4000) {
      const i = marbles[0];
      this.unseen.at.push(Math.round(this.alongOf(this.drawn[i * 3], this.drawn[i * 3 + 1], this.drawn[i * 3 + 2])));
      this.unseen.side.push(this.within ? SIDES.length : this.side);
    }
    if (!this.sides || this.hiddenFor < S.hidden || seconds - this.sideSince < S.hold) return;
    if (this.within) {
      // From the middle of this helix they are not to be seen: beside them again, for the rest of the race.
      this.helixOff = this.within;
      this.hiddenFor = 0;
      this.views.changes++;
      return;
    }
    // Not asked again at once, whatever is found: on a stretch hidden from every side the question would be put every time.
    this.hiddenFor = 0;
    let best = this.side;
    let most = share;
    for (let k = this.steepOnly() ? STEEP : 0; k < SIDES.length; k++) {
      if (k === this.side) continue;
      const from = this.seen(this.beside(k, this.rayFrom), marbles);
      if (from > most) {
        most = from;
        best = k;
      }
    }
    if (best === this.side || most < share + S.gain) {
      this.views.nowhere++;
      return;
    }
    this.side = best;
    this.sideSince = seconds;
    this.views.changes++;
    // A cut, as to a showpiece's shot: swung round, the camera would pass through what was in its way.
    this.beside(best, this.chase);
  }

  /**
   * At sea nothing stands between the camera and the boats, so it is placed by where they are
   * going instead: of its places, the one behind them, looking over them the way they sail. It
   * cuts there only once they have held a course for a while and it has stood where it is for
   * `seaCameraHold` seconds: boats tack, and a camera that followed every tack would cut each time.
   */
  private behindAtSea(marbles: readonly number[], seconds: number): void {
    let x = 0;
    let z = 0;
    for (const i of marbles) {
      x += this.drawn[i * 3];
      z += this.drawn[i * 3 + 2];
    }
    if (marbles.length === 0) return;
    x /= marbles.length;
    z /= marbles.length;
    const vx = x - this.seaWas[0];
    const vz = z - this.seaWas[1];
    this.seaWas[0] = x;
    this.seaWas[1] = z;
    // Smoothed over a few looks, so a tack does not swing it.
    const k = 0.35;
    this.seaGoing[0] += (vx - this.seaGoing[0]) * k;
    this.seaGoing[1] += (vz - this.seaGoing[1]) * k;
    const speed = Math.hypot(this.seaGoing[0], this.seaGoing[1]) / TUNING.cameraSides.every;
    if (speed < 0.5 || speed > 30 || seconds - this.sideSince < TUNING.seaCameraHold) return;
    let best = this.side;
    let most = -Infinity;
    for (let j = this.steepOnly() ? STEEP : 0; j < SIDES.length; j++) {
      const [sx, , sz] = SIDES[j];
      const behind = -(sx * this.seaGoing[0] + sz * this.seaGoing[1]) / Math.hypot(sx, sz);
      if (behind > most) {
        most = behind;
        best = j;
      }
    }
    if (best === this.side) return;
    this.side = best;
    this.sideSince = seconds;
    this.views.changes++;
    this.beside(best, this.chase);
  }

  /**
   * How far round the course a point is: the nearest of the path's samples. -1 where none is
   * near, as in the air over a jump.
   */
  /** A point on the river's line `distance` along it, `up` over its floor and `across` its middle. */
  private onRiver(distance: number, up: number, across: number, out: THREE.Vector3): THREE.Vector3 {
    const samples = this.track.samples;
    const f = Math.max(0, Math.min(samples.length - 1.001, distance / TUNING.sampleSpacing));
    const k = Math.floor(f);
    const t = f - k;
    const a = samples[k];
    const b = samples[k + 1];
    for (let j = 0; j < 3; j++) {
      const v = a.pos[j] + (b.pos[j] - a.pos[j]) * t + (a.nrm[j] + (b.nrm[j] - a.nrm[j]) * t) * up + (a.side[j] + (b.side[j] - a.side[j]) * t) * across;
      if (j === 0) out.x = v;
      else if (j === 1) out.y = v;
      else out.z = v;
    }
    return out;
  }

  /**
   * The river's race camera: low behind the leaders on the river's own line, looking down it past
   * them to the next bend (`riverChase` in tuning). It goes round the bends with the river, so a
   * bank is not between it and the boats, and stands behind them from the start: the opening
   * over the whole course missed them setting off.
   */
  private chaseRiver(group: number[], middle: THREE.Vector3, dt: number): void {
    const R = TUNING.riverChase;
    let front = -1;
    let tail = Infinity;
    for (const i of group) {
      const at = this.alongOf(this.drawn[i * 3], this.drawn[i * 3 + 1], this.drawn[i * 3 + 2]);
      if (at < 0) continue;
      front = Math.max(front, at);
      tail = Math.min(tail, at);
    }
    if (front < 0) return;
    const back = Math.min(R.most, R.back + (front - tail) * R.spread);
    const want = { from: tail - back, ahead: front + R.ahead };
    if (!this.riverOn) {
      this.riverFrom = want.from;
      this.riverAhead = want.ahead;
    }
    const k = this.riverOn ? 1 - Math.exp(-dt * R.follow) : 1;
    this.riverFrom += (want.from - this.riverFrom) * k;
    this.riverAhead += (want.ahead - this.riverAhead) * k;
    // Across towards the side those it goes with are on, where the river is wide: on its middle
    // line, an island in wide water stood in front of the camera and filled the picture.
    let across = 0;
    let counted = 0;
    for (const i of group) {
      const p = new THREE.Vector3().fromArray(this.drawn, i * 3);
      const at = this.alongOf(p.x, p.y, p.z);
      if (at < 0) continue;
      const s = this.track.samples[Math.max(0, Math.min(this.track.samples.length - 1, Math.round(at / TUNING.sampleSpacing)))];
      across += (p.x - s.pos[0]) * s.side[0] + (p.y - s.pos[1]) * s.side[1] + (p.z - s.pos[2]) * s.side[2];
      counted++;
    }
    const where = this.track.samples[Math.max(0, Math.min(this.track.samples.length - 1, Math.round(this.riverFrom / TUNING.sampleSpacing)))];
    const room = Math.max(0, where.half - R.margin);
    const wantAcross = counted > 0 ? Math.max(-room, Math.min(room, (across / counted) * R.across)) : 0;
    this.riverAcross += (wantAcross - this.riverAcross) * (this.riverOn ? 1 - Math.exp(-dt * R.acrossFollow) : 1);
    this.onRiver(this.riverFrom, R.up, R.aside + this.riverAcross, this.chase);
    const ahead = this.onRiver(this.riverAhead, TUNING.raftWater, 0, new THREE.Vector3());
    this.look.copy(middle).lerp(ahead, R.lookAhead);
    // Looking ahead down the river, but never so far that one it goes with is out of the picture:
    // just past the hairpin the camera stands round the bend from them, beside them, and looking
    // on down the run it showed empty water with the leaders off its edge.
    {
      const probe = this.probe;
      probe.fov = this.camera.fov;
      probe.aspect = this.camera.aspect;
      probe.near = this.camera.near;
      probe.far = this.camera.far;
      probe.updateProjectionMatrix();
      probe.position.copy(this.chase);
      const q = new THREE.Vector3();
      for (let f = R.lookAhead; f >= 0; f -= R.lookAhead / 4) {
        this.look.copy(middle).lerp(ahead, f);
        probe.lookAt(this.look);
        probe.updateMatrixWorld();
        let out = false;
        for (const i of group) {
          q.fromArray(this.drawn, i * 3).project(probe);
          if (q.z >= 1 || Math.abs(q.x) > R.side || q.y > R.top) out = true;
        }
        if (!out) break;
      }
    }
    // The boats close behind those it goes with come up the foot of the picture, where the hype
    // meter and a vote stand (rule 24), and were hidden under them. It looks back towards the
    // last of them as far as lifts them all clear of the foot, and no further than `tilt`.
    const base = this.look.clone();
    let last = -1;
    let lastAt = Infinity;
    const home = new Set(this.home);
    const near: number[] = [];
    // Wide anywhere between the camera and the leaders.
    let widest = 0;
    for (let d = Math.max(0, this.riverFrom); d <= front; d += 1) widest = Math.max(widest, this.track.samples[Math.min(this.track.samples.length - 1, Math.round(d / TUNING.sampleSpacing))].half);
    const under = widest >= R.wide ? R.under : 0;
    for (let i = 0; i < (this.fleet?.count ?? 0); i++) {
      if (home.has(i)) continue;
      const at = this.alongOf(this.drawn[i * 3], this.drawn[i * 3 + 1], this.drawn[i * 3 + 2]);
      // Not one nearly under the camera: looking down to lift it clear, the picture was the water at its feet.
      if (at < 0 || at < tail - R.reach || at < this.riverFrom + under || at > front + 1) continue;
      near.push(i);
      if (at < lastAt) {
        lastAt = at;
        last = i;
      }
    }
    let need = 0;
    // On the run to the line it looks at the leaders alone: looking back for the rest, the winner
    // was small at the top of the picture as it crossed.
    const finish = this.track.marks.home;
    if (finish !== undefined && front >= finish - R.finish) last = -1;
    if (last >= 0) {
      const probe = this.probe;
      probe.fov = this.camera.fov;
      probe.aspect = this.camera.aspect;
      probe.near = this.camera.near;
      probe.far = this.camera.far;
      probe.updateProjectionMatrix();
      probe.position.copy(this.chase);
      const to = new THREE.Vector3().fromArray(this.drawn, last * 3);
      const p = new THREE.Vector3();
      const steps = 8;
      for (let n = 0; n <= steps; n++) {
        need = (R.tilt * n) / steps;
        probe.lookAt(base.clone().lerp(to, need));
        probe.updateMatrixWorld();
        let low = Infinity;
        for (const i of near) {
          p.fromArray(this.drawn, i * 3).project(probe);
          if (p.z < 1 && Math.abs(p.x) < 1) low = Math.min(low, p.y);
        }
        if (low >= R.foot) break;
        // Never so far that one it goes with leaves the top of the picture: tilted all the way
        // back to the last boat close behind, the leaders ran off the top while the camera
        // looked at the 11th and 12th.
        // Nor out of either side: after the hairpin, looking back round it for the boats still
        // coming swung the leaders off the edge of the picture.
        let high = -Infinity;
        for (const i of group) {
          p.fromArray(this.drawn, i * 3).project(probe);
          if (p.z < 1) high = Math.max(high, p.y, Math.abs(p.x) * (R.top / R.side));
          else high = Infinity;
        }
        if (high > R.top) {
          need = Math.max(0, (R.tilt * (n - 1)) / steps);
          break;
        }
      }
    }
    // Eased back towards the boats behind, and quickly back to the leaders (`turnBack`): at one
    // rate, it went on looking back for half a second after that put the leaders out of the picture.
    this.riverTilt += (need - this.riverTilt) * (this.riverOn ? 1 - Math.exp(-dt * (need > this.riverTilt ? R.follow : R.turnBack)) : 1);
    if (last >= 0) this.look.lerp(new THREE.Vector3().fromArray(this.drawn, last * 3), this.riverTilt);
    this.lift = 0;
    this.clip = 1;
    this.riverOn = true;
  }

  /**
   * On the river, the kraken's shot: drawn back from where it stands and turned towards the boats
   * round what it looks at, just as far as keeps every one of them in the picture and over the
   * hype meter, eased. An arm's throw is followed out, and the back of the pile is not under the
   * meter.
   */
  private fitPiece(dt: number): void {
    const L = TUNING.rareLook;
    const near: THREE.Vector3[] = [];
    const mid = new THREE.Vector3();
    // Home boats are by the marble aboard; the boats drawn are by hull.
    const home = new Set(Array.from(this.home, (m) => (this.hullOf && m < this.hullOf.length ? this.hullOf[m] : m)));
    for (let b = 0; b * 3 + 2 < this.boatAt.length; b++) {
      if (home.has(b)) continue;
      const p = new THREE.Vector3(this.boatAt[b * 3], this.boatAt[b * 3 + 1], this.boatAt[b * 3 + 2]);
      if (Math.hypot(p.x - this.pieceFor.x, p.z - this.pieceFor.z) > L.fitNear) continue;
      near.push(p);
      mid.add(p);
    }
    const look = this.pieceFor.clone();
    if (near.length > 0) look.lerp(mid.divideScalar(near.length), L.fitTurn);
    const probe = this.probe;
    probe.fov = this.camera.fov;
    probe.aspect = this.camera.aspect;
    probe.near = this.camera.near;
    probe.far = this.camera.far;
    probe.updateProjectionMatrix();
    const foot = TUNING.riverChase.foot + L.fitAbove;
    const q = new THREE.Vector3();
    let k = 1;
    for (; k < L.fitMost; k += L.fitStep) {
      probe.position.copy(look).addScaledVector(this.pieceOff, k);
      probe.lookAt(look);
      probe.updateMatrixWorld();
      let fits = true;
      for (const p of near) {
        q.copy(p).project(probe);
        if (q.z > 1 || Math.abs(q.x) > L.fitSide || q.y > L.fitTop || q.y < foot) {
          fits = false;
          break;
        }
      }
      if (fits) break;
    }
    if (!this.pieceFitted) {
      this.pieceScale = k;
      this.pieceLook.copy(look);
      this.pieceFitted = true;
    }
    const ease = 1 - Math.exp(-dt * L.fitFollow);
    this.pieceScale += (k - this.pieceScale) * ease;
    this.pieceLook.lerp(look, ease);
    this.pieceFrom!.copy(this.pieceLook).addScaledVector(this.pieceOff, this.pieceScale);
  }

  private alongOf(x: number, y: number, z: number): number {
    let nearest = Infinity;
    let remaining = -1;
    for (const k of this.track.near([x, y, z])) {
      const s = this.track.samples[k];
      const d = (s.pos[0] - x) ** 2 + (s.pos[1] - y) ** 2 + (s.pos[2] - z) ** 2;
      if (d < nearest) {
        nearest = d;
        remaining = s.remaining;
      }
    }
    return remaining < 0 ? -1 : this.track.length - remaining;
  }

  /**
   * Which showpiece's shot to show, if any. `first` and `last` are how far round the course the
   * front and the back of those being watched are: the body of the leaders, or the viewer's own
   * marble, which is both. Not during the opening. A shot goes up as the front comes to its
   * piece and stays until the back has left it.
   *
   * And it looks. A shot is a place worked out from the course, and what is in front of it was
   * only guessed at; the piece may be under a deck, or those being watched not yet in the
   * picture. So it does not go up until one of its places shows the race (`shows`), and when it
   * has stopped showing it the race goes back to the race camera, which can go and look.
   */
  private direct(first: number, last: number, seconds: number, dt: number, watched: readonly number[]): Shot | null {
    if (!this.features || seconds < TUNING.cameraOpenSeconds + TUNING.cameraDescendSeconds) return (this.shot = null);
    if (first < 0) return this.shot;
    const S = TUNING.shots;
    const C = TUNING.cameraSides;
    this.shotDue -= dt;
    const due = this.shotDue <= 0;
    if (due) this.shotDue = C.every;
    /** Whether a shot may go up now: those watched have come to its piece, and it has not had its turn. */
    const open = (s: Shot): boolean =>
      s !== this.spent &&
      first >= s.a - S.lead &&
      first <= s.b &&
      !(this.waitedAt.has(s) && s.gate !== undefined && this.gates[s.gate]?.visible === true) &&
      !(s === this.gaveUp && seconds - this.gaveUpAt < C.hold);
    const was = this.shot;
    if (this.shot) {
      const held = seconds - this.shotSince;
      if (due) {
        this.views.shots.checks++;
        const tally = (this.unseen.shots[this.shot.name] ??= [0, 0]);
        tally[0]++;
        if (this.shows(this.shot.from, this.shot.at, watched, this.cutaway ? this.shot.near : undefined) > 0) {
          this.views.shots.clear++;
          tally[1]++;
          this.shotBlind = 0;
        } else this.shotBlind += C.every;
      }
      // Showing nothing of the race for a while, and held as long as any place is: the race
      // camera's turn, which can go and look. The shot may come back, from whichever of its
      // places then shows them. It does not change its place while it is up: tried, it changed
      // half a second before it came down.
      const blind = this.looks && this.shotBlind >= C.hidden && held >= (this.active <= S.few ? S.fewHold : C.hold);
      if (blind) {
        this.gaveUp = this.shot;
        this.gaveUpAt = seconds;
        this.views.shots.left++;
      }
      if (!blind) {
        if (held < S.seconds) return this.shot;
        // A shut gate is watched from in front for a while, and then the wait is the race camera's:
        // the shot comes back when the bar lifts. Half a minute of one still picture was too long.
        const shut = this.shot.gate !== undefined && this.gates[this.shot.gate]?.visible === true;
        if (shut && held > S.gateSeconds) this.waitedAt.add(this.shot);
        // Anything else has had its turn after a while, and does not get another.
        const over = this.shot.gate === undefined && held > S.longest;
        if (over) this.spent = this.shot;
        else if (!this.waitedAt.has(this.shot) || !shut) {
          if (first >= this.shot.a - S.lead - 2 && last <= this.shot.b + S.tail) return this.shot;
          // Not back to the race camera for a moment only: with the next showpiece that close, this
          // shot is held until it. But not held over a showpiece they have already come to: held
          // for the one after, a loop's shot stood through the whole of a corkscrew.
          const coming = this.shots.find((s) => s !== this.shot && s.a - S.lead > first);
          const here = this.looks && this.shots.some((s) => s !== this.shot && open(s));
          if (coming && !here && first > this.shot.b && (coming.a - S.lead - first) / Math.max(this.pace, 1) < S.rest) return this.shot;
        }
      }
      this.shot = null;
    }
    const next = this.shots.find(open);
    if (!next) return this.shot;
    if (this.looks) {
      // Asked as often as a shot that is up is asked, and no oftener: it is a line to every marble
      // watched, from each of its places. But at once when another shot has this moment come
      // down: left to wait its turn, there were a few frames of the race camera between the two.
      if (!due && !was) return this.shot;
      const place = this.placeFor(next, watched);
      if (!place) {
        this.views.shots.waited++;
        return this.shot;
      }
      next.from = place;
    }
    this.shot = next;
    this.shotSince = seconds;
    this.shotBlind = 0;
    return this.shot;
  }

  private present(): void {
    this.light(this.sight, this.camera.position.distanceTo(this.sight));
    const from = this.timed ? performance.now() : 0;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.timed && this.cardClock === undefined) this.cardClock = (gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.cardClock) ?? null;
    const clock = this.timed ? this.cardClock : null;
    let asked: WebGLQuery | null = null;
    if (clock) {
      // Answers to what was asked on earlier frames, oldest first. One taken while the card's clock jumped is thrown away.
      const jumped = gl.getParameter(clock.GPU_DISJOINT_EXT) as boolean;
      while (this.cardAsked.length > 0 && (gl.getQueryParameter(this.cardAsked[0], gl.QUERY_RESULT_AVAILABLE) as boolean)) {
        const query = this.cardAsked.shift()!;
        if (!jumped) this.cardTimes.push((gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6);
        gl.deleteQuery(query);
        if (this.cardTimes.length > 240) this.cardTimes.shift();
      }
      asked = gl.createQuery();
      if (asked) gl.beginQuery(clock.TIME_ELAPSED_EXT, asked);
    }
    this.renderer.render(this.scene, this.camera);
    if (this.photoOn) {
      // The photo is of an earlier moment, so it has shadows of its own: of its marbles where they
      // were, and not of the marbles going over the line now. And nothing is left out of it:
      // the cut is the race camera's.
      this.cut.constant = 1e6;
      this.light(this.photoAt, 0);
      const r = this.photoRect();
      const bottom = this.height - r.top - r.height;
      this.renderer.setScissorTest(true);
      this.renderer.setScissor(r.left, bottom, r.width, r.height);
      this.renderer.setViewport(r.left, bottom, r.width, r.height);
      this.renderer.render(this.scene, this.photoCamera);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, this.width, this.height);
    } else if (this.stillOn) {
      const r = this.photoRect();
      const bottom = this.height - r.top - r.height;
      this.renderer.setScissorTest(true);
      this.renderer.setScissor(r.left, bottom, r.width, r.height);
      this.renderer.setViewport(r.left, bottom, r.width, r.height);
      this.renderer.render(this.stillScene, this.stillCamera);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, this.width, this.height);
    }
    if (clock && asked) {
      gl.endQuery(clock.TIME_ELAPSED_EXT);
      this.cardAsked.push(asked);
    }
    if (this.timed) {
      gl.finish();
      this.drawTimes.push(performance.now() - from);
      if (this.drawTimes.length > 240) this.drawTimes.shift();
    }
  }
}

import type { Call } from './caller.ts';
import { TUNING } from './core/tuning.ts';

const S = TUNING.sound;

/**
 * Everything the Stage sounds like, made in Web Audio from noise and oscillators: no recording,
 * so nothing to license and nothing for Twitch to match. Three buses into one master and a
 * compressor, since the Stage is one source in OBS under a streamer's voice: beds that follow the
 * race, one-shots for what happens in it, and the stingers, which are music and can be turned
 * off alone (`?music=0`). `?sound=0` is silence, `?volume=0.5` half as loud.
 *
 * It decides nothing about the race: the page tells it what is on (`frame`), and the caller's
 * moments (`src/caller.ts`) are played by `play`.
 */
export class Sound {
  readonly ctx: AudioContext;
  private readonly noise: AudioBuffer;
  private readonly master: GainNode;
  private readonly meter: AnalyserNode;
  private readonly heard = new Float32Array(2048);
  private readonly sfx: GainNode;
  private readonly music: GainNode;
  /** Beds, each a level that `frame` moves. */
  private readonly roll: GainNode;
  private readonly stream: GainNode;
  private readonly sea: GainNode;
  private readonly wind: GainNode;
  private readonly windTone: BiquadFilterNode;
  private readonly drone: GainNode;
  private readonly rain: GainNode;
  private splashAt = 0;
  private lapAt = 0;
  private creakAt = 0;
  private flapAt = 0;
  private windDrift = 0;
  private sailing = false;

  constructor(params: URLSearchParams) {
    this.ctx = new AudioContext();
    const ctx = this.ctx;
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = noise;

    // A compressor last, so a gun over the sea bed does not clip and the beds do not vanish
    // under a stream's own compression.
    const squeeze = ctx.createDynamicsCompressor();
    squeeze.threshold.value = S.squeeze[0];
    squeeze.ratio.value = S.squeeze[1];
    squeeze.attack.value = 0.004;
    squeeze.release.value = 0.25;
    this.master = ctx.createGain();
    const volume = params.get('sound') === '0' ? 0 : Math.max(0, Math.min(1, Number(params.get('volume') ?? 1) || 0));
    this.master.gain.value = volume * S.master;
    this.master.connect(squeeze).connect(ctx.destination);
    // What reaches the speakers, for `stats().sound`: whether there is any, and whether it clips.
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    squeeze.connect(this.meter);
    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = params.get('music') === '0' ? 0 : S.music;
    this.music.connect(this.master);

    // The marbles rolling: a band of noise whose loudness follows the field's speed.
    this.roll = this.bed(this.loop(1), this.band('bandpass', 420, 1));
    // Water on a marble course: a hiss with a slow swell in its pitch, so it burbles.
    const streamTone = this.band('bandpass', 1500, 0.6);
    this.stream = this.bed(this.loop(1.31), streamTone);
    this.lfo(0.6, 420, streamTone.frequency);

    // The sea: a low wash that rises and falls with two slow swells that never line up, and a
    // brighter hush over it. Laps against the hulls are struck one at a time by `frame`.
    this.sea = ctx.createGain();
    this.sea.gain.value = 0;
    this.sea.connect(this.sfx);
    const swell = ctx.createGain();
    swell.gain.value = 0.55;
    this.lfo(S.swellHz[0], 0.25, swell.gain);
    this.lfo(S.swellHz[1], 0.18, swell.gain);
    this.loop(0.9).connect(this.band('lowpass', 420, 0.7)).connect(swell).connect(this.sea);
    const hush = ctx.createGain();
    hush.gain.value = 0.16;
    this.lfo(S.swellHz[0] * 1.7, 0.07, hush.gain);
    this.loop(1.13).connect(this.band('bandpass', 1300, 0.5)).connect(hush).connect(this.sea);

    // Wind in the rigging: a narrow whistle that wanders in pitch over a broad hush.
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    this.wind.connect(this.sfx);
    this.windTone = this.band('bandpass', S.windHz, 9);
    const whistle = ctx.createGain();
    whistle.gain.value = 0.5;
    this.loop(0.77).connect(this.windTone).connect(whistle).connect(this.wind);
    this.lfo(0.07, 120, this.windTone.frequency);
    const rush = ctx.createGain();
    rush.gain.value = 0.35;
    this.loop(0.61).connect(this.band('lowpass', 260, 0.5)).connect(rush).connect(this.wind);

    // A whirlpool holding: a low turning drone, a band of noise swept round by a slow wobble.
    this.drone = ctx.createGain();
    this.drone.gain.value = 0;
    this.drone.connect(this.sfx);
    const swirl = this.band('bandpass', 160, 3);
    this.lfo(0.45, 70, swirl.frequency);
    this.loop(0.5).connect(swirl).connect(this.drone);
    const hum = ctx.createOscillator();
    hum.frequency.value = 55;
    const humLevel = ctx.createGain();
    humLevel.gain.value = 0.25;
    hum.connect(humLevel).connect(this.drone);
    hum.start();

    // Rain on the water in a storm: a bright hiss with a slow wobble in it.
    const patter = this.band('highpass', 2600, 0.5);
    this.rain = this.bed(this.loop(1.7), patter);
    this.lfo(0.3, 400, patter.frequency);

    window.addEventListener('pointerdown', () => void this.ctx.resume());
  }

  get state(): AudioContextState {
    return this.ctx.state;
  }

  /** The loudness of the last few hundredths of a second as it leaves, in dB of full scale: its mean and its peak. */
  level(): { rms: number; peak: number } {
    this.meter.getFloatTimeDomainData(this.heard);
    let sum = 0;
    let peak = 0;
    for (const v of this.heard) {
      sum += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    const db = (x: number): number => Math.round(20 * Math.log10(Math.max(1e-6, x)));
    return { rms: db(Math.sqrt(sum / this.heard.length)), peak: db(peak) };
  }

  private get now(): number {
    return this.ctx.currentTime;
  }

  private get on(): boolean {
    return this.ctx.state === 'running';
  }

  /** The noise, looping, at a rate of its own so no two beds are the same stretch of it. */
  private loop(rate: number): AudioBufferSourceNode {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    source.playbackRate.value = rate;
    source.start(0, Math.random() * 2);
    return source;
  }

  private band(type: BiquadFilterType, hz: number, q: number): BiquadFilterNode {
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    return filter;
  }

  /** A slow wobble added to a parameter. */
  private lfo(hz: number, depth: number, param: AudioParam): void {
    const wobble = this.ctx.createOscillator();
    wobble.frequency.value = hz;
    const amount = this.ctx.createGain();
    amount.gain.value = depth;
    wobble.connect(amount).connect(param);
    wobble.start();
  }

  /** A bed: a source through a filter to a level that starts silent. */
  private bed(source: AudioNode, filter: BiquadFilterNode): GainNode {
    const level = this.ctx.createGain();
    level.gain.value = 0;
    source.connect(filter).connect(level).connect(this.sfx);
    return level;
  }

  /** A burst of the noise through a filter, struck at `at` and let ring for `long`. */
  private burst(at: number, filter: BiquadFilterNode, peak: number, rise: number, long: number, rate = 1, to: AudioNode = this.sfx): GainNode {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = rate;
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + rise);
    level.gain.exponentialRampToValueAtTime(0.0001, at + rise + long);
    source.connect(filter).connect(level).connect(to);
    source.start(at, Math.random() * 1.5, rise + long + 0.05);
    return level;
  }

  /** A tone, struck at `at`: sine, triangle and so on, with a fall in pitch if `fall` is under 1. */
  private tone(at: number, type: OscillatorType, hz: number, peak: number, rise: number, long: number, to: AudioNode = this.sfx, fall = 1): void {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    if (fall !== 1) osc.frequency.exponentialRampToValueAtTime(hz * fall, at + rise + long);
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + rise);
    level.gain.exponentialRampToValueAtTime(0.0001, at + rise + long);
    osc.connect(level).connect(to);
    osc.start(at);
    osc.stop(at + rise + long + 0.05);
  }

  /**
   * The beds for this frame. `rolling` is the marbles' mean speed, `wet` the share of the field
   * in water; `sea` is whether the race is at sea, `fleet` how many boats, `wind` 0 to 1 and
   * `whirl` whether a whirlpool is holding. With no race on, call it with nothing.
   */
  frame(dt: number, now: { rolling: number; wet: number; sea: boolean; fleet: number; wind: number; whirl: boolean; rain?: boolean } | null): void {
    const t = this.now;
    const set = (level: GainNode, value: number, ease: number): void => {
      level.gain.setTargetAtTime(value, t, ease);
    };
    this.sailing = now?.sea ?? false;
    if (!now) {
      for (const level of [this.roll, this.stream, this.sea, this.wind, this.drone, this.rain]) set(level, 0, 0.3);
      return;
    }
    set(this.roll, now.sea ? 0 : Math.min(S.roll, now.rolling * 0.03), 0.1);
    set(this.stream, now.wet > 0 && !now.sea ? Math.min(S.stream, 0.02 + 0.2 * Math.sqrt(now.wet)) : 0, 0.25);
    set(this.sea, now.sea ? S.sea : 0, 0.6);
    // The wind wanders on its own between what the race says, so the whistle is never one note.
    this.windDrift = Math.max(-1, Math.min(1, this.windDrift + (Math.random() - 0.5) * dt * 1.5));
    set(this.wind, now.sea ? S.wind * (0.55 + 0.45 * now.wind) * (0.85 + 0.15 * this.windDrift) : 0, 0.5);
    this.windTone.frequency.setTargetAtTime(S.windHz * (0.9 + 0.25 * now.wind + 0.08 * this.windDrift), t, 0.8);
    set(this.drone, now.sea && now.whirl ? S.drone : 0, 0.8);
    set(this.rain, now.sea && now.rain ? S.rain : 0, 1.2);
    if (!now.sea || !this.on) return;
    // Water lapping on the hulls, more often with more boats, never all at once.
    const crowd = Math.min(1, Math.log2(1 + now.fleet) / 8);
    if (t >= this.lapAt) {
      this.lapAt = t + (0.12 + Math.random() * 0.5) / (0.4 + crowd);
      const rate = 0.6 + Math.random() * 0.5;
      this.burst(t, this.band('bandpass', 380 + Math.random() * 520, 1.4), S.lap * (0.4 + 0.6 * Math.random()), 0.03, 0.12 + Math.random() * 0.15, rate);
    }
    // A hull or a mast creaks now and then.
    if (t >= this.creakAt) {
      this.creakAt = t + (1.2 + Math.random() * 3) / (0.5 + crowd);
      this.creak(t);
    }
  }

  /** Wood under strain: a slipping, sticking buzz through a narrow band, gliding a little in pitch. */
  private creak(at: number): void {
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const from = 28 + Math.random() * 30;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.linearRampToValueAtTime(from * (0.7 + Math.random() * 0.8), at + 0.4);
    const ring = this.band('bandpass', 700 + Math.random() * 900, 7);
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(S.creak * (0.4 + 0.6 * Math.random()), at + 0.08);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
    osc.connect(ring).connect(level).connect(this.sfx);
    osc.start(at);
    osc.stop(at + 0.5);
  }

  /** A sail flapping as boats go about: a rough band of noise shaken a dozen times a second. */
  flap(boats: number): void {
    if (!this.on || this.now < this.flapAt) return;
    const at = this.now;
    this.flapAt = at + 0.15;
    const level = this.burst(at, this.band('bandpass', 260 + Math.random() * 200, 0.9), S.flap * Math.min(1, 0.35 + Math.log2(1 + boats) / 5), 0.02, 0.35, 0.8);
    // Shaken: a square wobble on the level.
    const shake = this.ctx.createOscillator();
    shake.type = 'square';
    shake.frequency.value = 10 + Math.random() * 6;
    const depth = this.ctx.createGain();
    depth.gain.value = S.flap * 0.5;
    shake.connect(depth).connect(level.gain);
    shake.start(at);
    shake.stop(at + 0.4);
  }

  /** Marbles going into water: louder for a harder entry or more of them. A pack is one sound. */
  splash(strength: number): void {
    if (!this.on || this.now < this.splashAt) return;
    this.splashAt = this.now + 0.07;
    this.burst(this.now, this.band('bandpass', 900 + Math.random() * 900, 0.8), Math.min(0.3, 0.05 + 0.25 * strength), 0.012, 0.29, 0.7 + Math.random() * 0.6);
  }

  /** An event is announced. */
  chime(): void {
    if (!this.on) return;
    this.tone(this.now, 'sine', 660, 0.2, 0.005, 0.35);
  }

  /**
   * A ship's bell: the partials of a struck bell, which are not a harmonic series, each dying at
   * its own rate. `times` strikes, a third of a second apart.
   */
  bell(times = 1, level = 1): void {
    if (!this.on) return;
    const partials: [number, number, number][] = [[1, 1, 2.2], [2.0, 0.55, 1.6], [2.76, 0.4, 1.1], [4.07, 0.22, 0.8], [5.4, 0.12, 0.5]];
    for (let k = 0; k < times; k++) {
      const at = this.now + k * 0.32;
      for (const [ratio, amp, long] of partials) this.tone(at, 'sine', S.bellHz * ratio, S.bell * amp * level, 0.003, long);
    }
  }

  /** A boat runs aground: a dull knock on the hull and the scrape of sand. */
  thud(): void {
    if (!this.on) return;
    const at = this.now;
    this.tone(at, 'sine', 90, S.thud, 0.004, 0.22, this.sfx, 0.45);
    this.burst(at + 0.02, this.band('lowpass', 900, 0.7), S.thud * 0.5, 0.03, 0.35, 0.5);
  }

  /** Thunder: the crack of the strike, then the roll of it, low and long. */
  thunder(): void {
    if (!this.on) return;
    const at = this.now;
    this.burst(at, this.band('highpass', 1800, 0.6), S.thunder * 0.6, 0.002, 0.12, 1.4);
    const roll = this.burst(at + 0.12, this.band('lowpass', 180, 0.7), S.thunder, 0.08, 2.6, 0.45);
    // The roll comes and goes as it rumbles away.
    const wobble = this.ctx.createOscillator();
    wobble.frequency.value = 3 + Math.random() * 3;
    const depth = this.ctx.createGain();
    depth.gain.value = S.thunder * 0.4;
    wobble.connect(depth).connect(roll.gain);
    wobble.start(at);
    wobble.stop(at + 2.8);
  }

  /** A cannon from the shore: a low boom and the bark of the powder. */
  cannon(): void {
    if (!this.on) return;
    const at = this.now;
    this.tone(at, 'sine', 62, S.cannon, 0.003, 0.5, this.sfx, 0.5);
    this.burst(at, this.band('lowpass', 700, 0.8), S.cannon * 0.7, 0.004, 0.6, 0.7);
  }

  /** A foghorn, as fog is called: two low notes, long. */
  foghorn(): void {
    if (!this.on) return;
    const at = this.now;
    const tone = this.band('lowpass', 520, 1.5);
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(S.foghorn, at + 0.25);
    level.gain.setValueAtTime(S.foghorn, at + 1.6);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 2.3);
    tone.connect(level).connect(this.sfx);
    for (const [hz, from] of [
      [110, 0],
      [111.3, 0],
      [82.4, 0.9],
    ] as const) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      osc.connect(tone);
      osc.start(at + from);
      osc.stop(at + 2.35);
    }
  }

  /** The kraken rising: a rumble from under the water, and a low minor chord on the music's bus. */
  krakenRise(): void {
    if (!this.on) return;
    const at = this.now;
    this.burst(at, this.band('lowpass', 140, 0.8), S.kraken, 0.6, 2.6, 0.5);
    this.tone(at, 'sine', 46, S.kraken * 0.8, 0.5, 2.8, this.sfx, 0.8);
    for (const hz of [98, 116.5, 146.8]) this.tone(at + 0.3, 'triangle', hz, S.stinger * 0.8, 0.4, 2.4, this.music);
  }

  /** The kraken letting go: the water thrown up, and a last groan. */
  krakenLet(): void {
    if (!this.on) return;
    const at = this.now;
    this.burst(at, this.band('bandpass', 900, 0.6), S.kraken * 0.8, 0.02, 1.1, 0.9);
    this.tone(at, 'sawtooth', 70, S.kraken * 0.25, 0.1, 1.2, this.sfx, 0.6);
  }

  /** The whale's spout: a breath of spray. */
  spout(): void {
    if (!this.on) return;
    this.burst(this.now, this.band('bandpass', 1300, 0.7), S.whale * 0.6, 0.05, 0.7, 1.2);
  }

  /** The whale breaching: the water parting and its long low call, wavering. */
  whaleCall(): void {
    if (!this.on) return;
    const at = this.now;
    this.burst(at, this.band('lowpass', 1200, 0.6), S.whale, 0.02, 1.2, 0.8);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, at + 0.3);
    osc.frequency.exponentialRampToValueAtTime(260, at + 1.1);
    osc.frequency.exponentialRampToValueAtTime(120, at + 2.6);
    const vibrato = this.ctx.createOscillator();
    vibrato.frequency.value = 5;
    const depth = this.ctx.createGain();
    depth.gain.value = 6;
    vibrato.connect(depth).connect(osc.frequency);
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(0.0001, at + 0.3);
    level.gain.exponentialRampToValueAtTime(S.whale, at + 0.8);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 2.8);
    osc.connect(level).connect(this.sfx);
    for (const node of [osc, vibrato]) {
      node.start(at + 0.3);
      node.stop(at + 2.9);
    }
  }

  /** The serpent: a long hiss. */
  hiss(): void {
    if (!this.on) return;
    this.burst(this.now, this.band('highpass', 3200, 0.7), S.hiss, 0.15, 1.4, 1.1);
  }

  /** The sirens' song: a few notes, wavering, on the music's bus. */
  sirenSong(): void {
    if (!this.on) return;
    const at = this.now;
    [659, 784, 880, 784, 659, 587].forEach((hz, k) => {
      const t = at + k * 0.42;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = hz;
      const vibrato = this.ctx.createOscillator();
      vibrato.frequency.value = 5.5;
      const depth = this.ctx.createGain();
      depth.gain.value = hz * 0.012;
      vibrato.connect(depth).connect(osc.frequency);
      const level = this.ctx.createGain();
      level.gain.setValueAtTime(0.0001, t);
      level.gain.exponentialRampToValueAtTime(S.siren, t + 0.12);
      level.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      osc.connect(level).connect(this.music);
      for (const node of [osc, vibrato]) {
        node.start(t);
        node.stop(t + 0.65);
      }
    });
  }

  /** The hurricane coming on: a howl that rises and falls. */
  howl(): void {
    if (!this.on) return;
    const at = this.now;
    const filter = this.band('bandpass', 480, 3);
    filter.frequency.setValueAtTime(380, at);
    filter.frequency.linearRampToValueAtTime(720, at + 1.8);
    filter.frequency.linearRampToValueAtTime(420, at + 4);
    this.burst(at, filter, S.howl, 1.2, 3, 0.8);
  }

  /** A count before the start: a short pip, higher for the last. */
  pip(last: boolean): void {
    if (!this.on) return;
    this.tone(this.now, 'triangle', last ? 1320 : 880, S.pip, 0.004, last ? 0.5 : 0.18);
  }

  /** The start: a horn at sea, as a sailing race starts, over a crack of the gun. */
  gun(): void {
    if (!this.on) return;
    const at = this.now;
    this.burst(at, this.band('lowpass', 2400, 0.7), S.gun, 0.003, 0.55, 0.9);
    this.tone(at, 'sine', 70, S.gun * 0.8, 0.004, 0.4, this.sfx, 0.5);
    if (!this.sailing) return;
    const horn = this.band('lowpass', 1100, 1.2);
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(S.horn, at + 0.06);
    level.gain.setValueAtTime(S.horn, at + 0.9);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
    horn.connect(level).connect(this.sfx);
    for (const hz of [146.8, 147.9, 220.5]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      osc.connect(horn);
      osc.start(at);
      osc.stop(at + 1.35);
    }
  }

  /**
   * A stinger: a few notes of our own, on the music bus. `final` for the last leg, `win` as the
   * first is home, `place` as each of the podium lands (`step` 0, 1, 2 for third, second, first).
   */
  stinger(kind: 'final' | 'win' | 'place', step = 0): void {
    if (!this.on) return;
    const at = this.now;
    const root = S.stingerHz;
    const note = (k: number, semis: number, long: number, peak: number = S.stinger): void => {
      const hz = root * 2 ** (semis / 12);
      this.tone(at + k, 'triangle', hz, peak, 0.01, long, this.music);
      this.tone(at + k, 'sine', hz * 2, peak * 0.3, 0.01, long * 0.7, this.music);
    };
    if (kind === 'final') {
      note(0, 7, 0.18);
      note(0.16, 7, 0.18);
      note(0.32, 12, 0.6);
    } else if (kind === 'win') {
      [0, 4, 7, 12].forEach((semis, k) => note(k * 0.13, semis, k === 3 ? 1.2 : 0.25));
      note(0.39, 16, 1.2, S.stinger * 0.6);
    } else {
      note(0, [0, 4, 7][step] ?? 0, 0.45);
      this.tone(at, 'sine', 200, S.stinger * 0.8, 0.002, 0.08, this.music, 0.5);
    }
  }

  /** A moment the caller heard: a bell for a new leader, the drone's bells, a knock, a flap, the stingers. */
  play(call: Call): void {
    if (call.kind === 'lead') this.bell(1);
    else if (call.kind === 'final') this.stinger('final');
    else if (call.kind === 'whirl') this.bell(call.holding ? 1 : 2, 0.7);
    else if (call.kind === 'aground') this.thud();
    else if (call.kind === 'tack') this.flap(call.boats);
    // An event has the signboard's chime, and the weather its own sounds.
    else if (call.kind === 'event') return;
    else if (call.place === 1) this.stinger('win');
    else this.bell(1, 0.8);
  }
}

import { backgroundMusicManager } from "./musicManager";

export const DEFAULT_EFFECTS_VOLUME = 0.65;
const MAX_UNLOCK_DELAY_MS = 200;

type Instrument = {
  context: AudioContext;
  master: GainNode;
  paper: AudioBuffer;
};

let instrument: Instrument | undefined;
let enabled = true;
let volume = DEFAULT_EFFECTS_VOLUME;
let lastClick = -Infinity;
let latestCue = 0;
let readingAloud = false;

function effectsLevel() {
  if (!enabled) return 0;
  return readingAloud ? volume * 0.18 : volume;
}

export function setReadingAloud(reading: boolean) {
  readingAloud = reading;
  backgroundMusicManager.setSpeechMuted(reading);
  setLevel();
}

function setLevel() {
  if (!instrument) return;
  const { context, master } = instrument;
  const now = context.currentTime;
  master.gain.cancelScheduledValues(now);
  if (context.state === "running" && now > 0) master.gain.setTargetAtTime(effectsLevel(), now, 0.008);
  else master.gain.value = effectsLevel();
}

export function setSoundEffectsEnabled(value: boolean) {
  if (!value) latestCue++;
  enabled = value;
  setLevel();
}

export function setSoundEffectsVolume(value: number) {
  if (!Number.isFinite(value)) return;
  volume = Math.min(1, Math.max(0, value));
  setLevel();
}

function createInstrument(): Instrument {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = effectsLevel();
  master.connect(context.destination);
  const paper = context.createBuffer(1, Math.ceil(context.sampleRate * 0.32), context.sampleRate);
  const samples = paper.getChannelData(0);
  let seed = 1719;
  for (let i = 0; i < samples.length; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    samples[i] = seed / 2147483648;
  }
  return { context, master, paper };
}

async function play(perform: (instrument: Instrument, start: number) => void, duckMs = 0) {
  if (!enabled || volume === 0 || typeof AudioContext === "undefined") return;
  try {
    if (!instrument || instrument.context.state === "closed") instrument = createInstrument();
    const voice = instrument;
    const { context } = voice;
    const cue = ++latestCue;
    if (context.state === "suspended") {
      const requested = performance.now();
      await context.resume();
      if (cue !== latestCue || performance.now() - requested > MAX_UNLOCK_DELAY_MS || volume === 0) return;
    }
    perform(voice, context.currentTime + 0.004);
    if (duckMs) backgroundMusicManager.duckForFeedback(duckMs);
  } catch {
    return;
  }
}

function pluck({ context, master }: Instrument, at: number, pitch: number, seconds: number, level: number) {
  for (const [multiple, strength, decay] of [[1, 1, 1], [2.01, 0.25, 0.55], [3.98, 0.085, 0.25]]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const end = at + seconds * decay;
    oscillator.frequency.setValueAtTime(pitch * multiple, at);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level * strength, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(level * strength * 0.18, at + seconds * decay * 0.44);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain).connect(master);
    oscillator.start(at);
    oscillator.stop(end + 0.005);
  }
}

function brush({ context, master, paper }: Instrument, at: number, length: number, level: number) {
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = paper;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(2500, at);
  filter.frequency.exponentialRampToValueAtTime(540, at + length);
  filter.Q.value = 0.9;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + length * 0.23);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(master);
  source.start(at);
  source.stop(at + length);
}

export function playClick() {
  const now = performance.now();
  if (now - lastClick < 65) return;
  lastClick = now;
  play((voice, at) => {
    brush(voice, at, 0.052, 0.085);
    pluck(voice, at, 587.33, 0.13, 0.115);
  });
}

export function playTransition() {
  play((voice, at) => {
    brush(voice, at, 0.29, 0.135);
    brush(voice, at + 0.084, 0.21, 0.085);
    pluck(voice, at + 0.048, 392, 0.42, 0.103);
    pluck(voice, at + 0.133, 587.33, 0.55, 0.13);
  });
}

export function playCorrect() {
  play((voice, at) => {
    pluck(voice, at, 392, 0.5, 0.165);
    pluck(voice, at + 0.073, 587.33, 0.53, 0.16);
    pluck(voice, at + 0.155, 783.99, 0.72, 0.155);
    pluck(voice, at + 0.18, 987.77, 0.62, 0.073);
  }, 500);
}

export function playWrong() {
  play((voice, at) => {
    pluck(voice, at, 329.63, 0.29, 0.137);
    pluck(voice, at + 0.104, 293.66, 0.42, 0.111);
  }, 300);
}

function winterChimes(voice: Instrument, at: number) {
  for (const [delay, pitch] of [[0, 587.33], [0.23, 880], [0.36, 659.25], [0.6, 739.99]]) {
    pluck(voice, at + delay, pitch, 0.9, 0.14);
  }
  pluck(voice, at, 293.66, 1.12, 0.135);
  pluck(voice, at + 0.36, 220, 0.94, 0.11);
  [293.66, 440, 587.33, 739.99, 1174.66].forEach((pitch, i) => {
    pluck(voice, at + 0.86 + i * 0.058, pitch, 1.25, i === 4 ? 0.071 : 0.105);
  });
}

function stationBells(voice: Instrument, at: number) {
  for (const [delay, pitch] of [[0, 392], [0.19, 493.88], [0.29, 440], [0.46, 392], [0.66, 587.33]]) {
    pluck(voice, at + delay, pitch, 0.42, 0.157);
  }
  for (const [delay, pitch] of [[0, 196], [0.29, 293.66], [0.58, 246.94]]) {
    pluck(voice, at + delay, pitch, 0.39, 0.14);
  }
  [196, 392, 493.88, 587.33].forEach((pitch, i) => {
    pluck(voice, at + 0.86 + i * 0.014, pitch, 1.2, 0.076);
  });
  pluck(voice, at + 0.91, 783.99, 1.35, 0.158);
}

export function playFanfare(world?: string) {
  if (world === "Winter Lights") return void play(winterChimes, 1500);
  if (world === "Christmas Express") return void play(stationBells, 1400);
  play((voice, at) => {
    for (const [delay, pitch] of [[0, 392], [0.125, 493.88], [0.25, 587.33], [0.45, 880], [0.61, 739.99], [0.8, 783.99]]) {
      pluck(voice, at + delay, pitch, delay < 0.8 ? 0.62 : 1.35, 0.17);
    }
    pluck(voice, at, 196, 0.9, 0.145);
    pluck(voice, at + 0.45, 293.66, 0.65, 0.14);
    for (const pitch of [196, 392, 493.88, 587.33]) pluck(voice, at + 0.8, pitch, 1.25, 0.075);
  }, 1300);
}

import assert from "node:assert/strict";
import { after, afterEach, beforeEach, test } from "node:test";
import { registerHooks } from "node:module";

const loader = registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith("/musicLibrary.ts")) {
      return { format: "module", shortCircuit: true, source: "export const MUSIC_LIBRARY = [];" };
    }
    return nextLoad(url, context);
  },
});
const { BackgroundMusicManager } = await import("../../src/lib/musicManager.ts");
loader.deregister();

class Clock {
  now = 0;
  sequence = 0;
  timers = new Map<number, { at: number; every: number; run: () => void }>();

  schedule(run: () => void, delay: number, every = 0) {
    const id = ++this.sequence;
    this.timers.set(id, { at: this.now + delay, every, run });
    return id;
  }

  async advance(ms: number) {
    const until = this.now + ms;
    for (let step = 0; step < 10000; step += 1) {
      await Promise.resolve();
      await Promise.resolve();
      const next = [...this.timers.entries()]
        .filter(([, timer]) => timer.at <= until)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) {
        this.now = until;
        return;
      }
      const [id, timer] = next;
      this.now = timer.at;
      if (timer.every) timer.at += timer.every;
      else this.timers.delete(id);
      timer.run();
    }
    throw new Error("Timer loop did not finish");
  }
}

class FakeAudio extends EventTarget {
  static all: FakeAudio[] = [];
  static delayPlay = false;
  static failPlay = false;
  src: string;
  originalSource: string;
  preload = "";
  volume = 1;
  paused = true;
  ended = false;
  duration = 100;
  currentTime = 0;
  loadCount = 0;
  resolvePlay?: () => void;
  rejectPlay?: (error: Error) => void;

  constructor(src: string) {
    super();
    this.src = src;
    this.originalSource = src;
    FakeAudio.all.push(this);
  }

  play() {
    if (FakeAudio.failPlay) return Promise.reject(new Error("Broken track"));
    if (!FakeAudio.delayPlay) {
      this.paused = false;
      return Promise.resolve();
    }
    return new Promise<void>((resolve, reject) => {
      this.resolvePlay = () => { this.paused = false; resolve(); };
      this.rejectPlay = reject;
    });
  }

  pause() { this.paused = true; }
  removeAttribute(name: string) { if (name === "src") this.src = ""; }
  load() { this.loadCount += 1; }
  emit(name: string) {
    if (name === "ended") { this.ended = true; this.paused = true; }
    this.dispatchEvent(new Event(name));
  }
}

const tracks = ["forest", "castle", "moon"].map((id) => ({ id, title: id, url: `/${id}.mp3` }));
const originals = new Map(["window", "Audio", "performance"].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
let clock: Clock;
let manager: InstanceType<typeof BackgroundMusicManager>;
beforeEach(() => {
  clock = new Clock();
  FakeAudio.all = [];
  FakeAudio.delayPlay = false;
  FakeAudio.failPlay = false;
  Object.defineProperty(globalThis, "window", { configurable: true, value: {
    setTimeout: (run: () => void, delay: number) => clock.schedule(run, delay),
    clearTimeout: (id: number) => clock.timers.delete(id),
    setInterval: (run: () => void, delay: number) => clock.schedule(run, delay, delay),
    clearInterval: (id: number) => clock.timers.delete(id),
  } });
  Object.defineProperty(globalThis, "Audio", { configurable: true, value: FakeAudio });
  Object.defineProperty(globalThis, "performance", { configurable: true, value: { now: () => clock.now } });
  manager = new BackgroundMusicManager(tracks);
});
afterEach(async () => {
  manager.stop();
  await clock.advance(1500);
  assert.equal(clock.timers.size, 0, "stopped playback leaves no timers");
});
after(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

function firstAudio() { return FakeAudio.all[0]; }

test("music waits for a gesture and fades to the default 50 percent", async () => {
  manager.setEnabled(true);
  manager.setSpeechMuted(false);
  await clock.advance(1000);
  assert.equal(FakeAudio.all.length, 0);
  manager.unlock();
  await clock.advance(1000);
  assert.equal(FakeAudio.all.length, 1);
  assert.equal(firstAudio().paused, false);
  assert.equal(firstAudio().volume, 0.5);
});

test("new volume and speech settings replace an in-flight fade", async () => {
  manager.unlock();
  await clock.advance(300);
  manager.setVolume(0.8);
  await clock.advance(40);
  manager.setVolume(0.2);
  await clock.advance(1000);
  assert.equal(firstAudio().volume, 0.2);
  manager.setSpeechMuted(true);
  await clock.advance(400);
  assert.equal(firstAudio().volume, 0);
  manager.setSpeechMuted(false);
  await clock.advance(400);
  assert.equal(firstAudio().volume, 0.2);
});

test("a delayed play cannot restart audio after stop", async () => {
  FakeAudio.delayPlay = true;
  manager.unlock();
  manager.stop();
  await clock.advance(1200);
  firstAudio().resolvePlay?.();
  await clock.advance(1000);
  assert.equal(firstAudio().paused, true);
  assert.equal(firstAudio().src, "");
  assert.equal(firstAudio().volume, 0);
  assert.equal(FakeAudio.all.length, 1);
});

test("disabling during a delayed play stays silent until enabled again", async () => {
  FakeAudio.delayPlay = true;
  manager.unlock();
  manager.setEnabled(false);
  firstAudio().resolvePlay?.();
  await clock.advance(1200);
  assert.equal(firstAudio().paused, true);
  assert.equal(firstAudio().volume, 0);
  FakeAudio.delayPlay = false;
  manager.setEnabled(true);
  await clock.advance(1000);
  assert.equal(FakeAudio.all.length, 2);
  assert.equal(FakeAudio.all[1].volume, 0.5);
});

test("a delayed play respects speech mute", async () => {
  FakeAudio.delayPlay = true;
  manager.unlock();
  manager.setSpeechMuted(true);
  firstAudio().resolvePlay?.();
  await clock.advance(1200);
  assert.equal(firstAudio().volume, 0);
  manager.setSpeechMuted(false);
  await clock.advance(400);
  assert.equal(firstAudio().volume, 0.5);
});

test("tracks overlap before the ending and release the outgoing media", async () => {
  manager.unlock();
  await clock.advance(1000);
  const outgoing = firstAudio();
  outgoing.currentTime = 98.8;
  outgoing.emit("timeupdate");
  outgoing.emit("timeupdate");
  await clock.advance(600);
  assert.equal(FakeAudio.all.length, 2);
  const incoming = FakeAudio.all[1];
  assert.notEqual(outgoing.originalSource, incoming.originalSource);
  assert.equal(outgoing.paused, false);
  assert.equal(incoming.paused, false);
  assert.ok(outgoing.volume > 0 && outgoing.volume < 0.5);
  assert.ok(incoming.volume > 0 && incoming.volume < 0.5);
  manager.setSpeechMuted(true);
  await clock.advance(400);
  assert.equal(outgoing.paused, true);
  assert.equal(outgoing.src, "");
  assert.equal(incoming.volume, 0);
});

test("stop cancels pending error retries and speech cleanup cannot restart them", async () => {
  manager.unlock();
  await clock.advance(1000);
  firstAudio().emit("error");
  manager.stop();
  manager.setSpeechMuted(false);
  await clock.advance(2000);
  assert.equal(FakeAudio.all.length, 1);
  assert.equal(firstAudio().paused, true);
});

test("all failed tracks stop retrying after one attempt each", async () => {
  FakeAudio.failPlay = true;
  manager.unlock();
  await clock.advance(5000);
  assert.equal(FakeAudio.all.length, tracks.length);
  assert.equal(new Set(FakeAudio.all.map((audio) => audio.originalSource)).size, tracks.length);
  assert.ok(FakeAudio.all.every((audio) => audio.paused && audio.src === ""));
  assert.equal(clock.timers.size, 0);
});

test("the shuffled playlist uses every track and avoids repeats between cycles", async () => {
  manager.unlock();
  await clock.advance(1000);
  for (let index = 0; index < 6; index += 1) {
    FakeAudio.all.at(-1)?.emit("ended");
    await clock.advance(1000);
  }
  const played = FakeAudio.all.map((audio) => audio.originalSource);
  assert.equal(new Set(played.slice(0, 3)).size, 3);
  assert.equal(new Set(played.slice(3, 6)).size, 3);
  for (let i = 1; i < played.length; i += 1) assert.notEqual(played[i], played[i - 1]);
});

test("volume clamps finite input and ignores invalid numbers", async () => {
  manager.unlock();
  manager.setVolume(2);
  await clock.advance(1000);
  assert.equal(firstAudio().volume, 1);
  manager.setVolume(Number.NaN);
  await clock.advance(400);
  assert.equal(firstAudio().volume, 1);
  manager.setVolume(-1);
  await clock.advance(400);
  assert.equal(firstAudio().volume, 0);
});

test("an empty music library still accepts all controls", async () => {
  manager = new BackgroundMusicManager([]);
  manager.unlock();
  manager.setVolume(0.3);
  manager.setSpeechMuted(true);
  manager.setEnabled(false);
  await clock.advance(1000);
  assert.equal(manager.trackCount, 0);
  assert.equal(FakeAudio.all.length, 0);
});

test("browser playback denial waits for a fresh gesture without trying every track", async () => {
  FakeAudio.delayPlay = true;
  manager.unlock();
  firstAudio().rejectPlay?.(new DOMException("Gesture required", "NotAllowedError"));
  await clock.advance(5000);
  assert.equal(FakeAudio.all.length, 1);
  assert.equal(firstAudio().paused, true);
  FakeAudio.delayPlay = false;
  manager.unlock();
  await clock.advance(1000);
  assert.equal(FakeAudio.all.length, 2);
  assert.equal(FakeAudio.all[1].volume, 0.5);
});

test("a failed incoming track keeps the outgoing music and moves to another track", async () => {
  manager.unlock();
  await clock.advance(1000);
  const outgoing = firstAudio();
  outgoing.currentTime = 98.7;
  FakeAudio.delayPlay = true;
  outgoing.emit("timeupdate");
  const failed = FakeAudio.all[1];
  failed.rejectPlay?.(new Error("Unavailable"));
  await clock.advance(200);
  assert.equal(outgoing.paused, false);
  assert.equal(failed.paused, true);
  assert.equal(failed.src, "");
  outgoing.emit("timeupdate");
  assert.equal(FakeAudio.all.length, 2, "an existing retry prevents duplicate transitions");
  FakeAudio.delayPlay = false;
  await clock.advance(1800);
  assert.equal(FakeAudio.all.length, 3);
  assert.equal(outgoing.paused, true);
  assert.equal(FakeAudio.all[2].volume, 0.5);
});

test("ending while the next play is pending releases both tracks after stop", async () => {
  manager.unlock();
  await clock.advance(1000);
  const outgoing = firstAudio();
  outgoing.currentTime = 98.8;
  FakeAudio.delayPlay = true;
  outgoing.emit("timeupdate");
  outgoing.emit("ended");
  assert.equal(outgoing.src, "");
  manager.stop();
  FakeAudio.all[1].resolvePlay?.();
  await clock.advance(1800);
  assert.ok(FakeAudio.all.every((audio) => audio.paused && audio.src === ""));
  assert.equal(FakeAudio.all.length, 2);
});

test("stopping in a crossfade releases every playing element", async () => {
  manager.unlock();
  await clock.advance(1000);
  firstAudio().currentTime = 98.8;
  firstAudio().emit("timeupdate");
  await clock.advance(400);
  manager.stop();
  await clock.advance(1000);
  assert.equal(FakeAudio.all.length, 2);
  assert.ok(FakeAudio.all.every((audio) => audio.paused && audio.src === "" && audio.volume === 0));
});

test("lowering the volume to zero also silences the outgoing crossfade", async () => {
  manager.unlock();
  await clock.advance(1000);
  firstAudio().currentTime = 98.8;
  firstAudio().emit("timeupdate");
  await clock.advance(400);
  manager.setVolume(0);
  await clock.advance(300);
  assert.ok(FakeAudio.all.every((audio) => audio.volume === 0));
  assert.equal(firstAudio().paused, true);
});

test("feedback makes space in the music, then restores the latest volume", async () => {
  manager.unlock();
  await clock.advance(1000);
  manager.duckForFeedback(500);
  await clock.advance(120);
  assert.ok(firstAudio().volume > 0 && firstAudio().volume < 0.3);
  manager.setVolume(0.7);
  await clock.advance(300);
  assert.ok(firstAudio().volume < 0.4);
  await clock.advance(480);
  assert.equal(firstAudio().volume, 0.7);
});

test("overlapping feedback cannot undo speech mute or restart a stopped quest", async () => {
  manager.unlock();
  await clock.advance(1000);
  manager.duckForFeedback(300);
  await clock.advance(180);
  manager.duckForFeedback(1300);
  await clock.advance(500);
  assert.ok(firstAudio().volume < 0.3);
  manager.setSpeechMuted(true);
  await clock.advance(1400);
  assert.equal(firstAudio().volume, 0);
  manager.setSpeechMuted(false);
  await clock.advance(500);
  assert.equal(firstAudio().volume, 0.5);
  manager.duckForFeedback(1300);
  manager.stop();
  await clock.advance(1600);
  assert.equal(firstAudio().paused, true);
  assert.equal(firstAudio().volume, 0);
  assert.equal(FakeAudio.all.length, 1);
});

test("a browser without HTML audio still permits a quest", () => {
  Reflect.deleteProperty(globalThis, "Audio");
  manager.unlock();
  assert.equal(FakeAudio.all.length, 0);
});

const winter = { id: "winter", url: "/winter.mp3", title: "Chimes", world: "Winter Lights" };
const christmas = { id: "train", url: "/train.mp3", title: "Train", world: "Christmas Express" };
const library = [...tracks, winter, christmas];

test("seasonal scores play first only in the chosen world, then yield to the ordinary shuffle", async () => {
  for (const { world, url } of [winter, christmas]) {
    manager = new BackgroundMusicManager(library);
    manager.unlock(world);
    await clock.advance(1000);
    assert.equal(FakeAudio.all.at(-1)?.src, url);
    manager.unlock(world);
    const start = FakeAudio.all.length;
    for (let i = 0; i < tracks.length * 2; i++) {
      FakeAudio.all.at(-1)?.emit("ended");
      await clock.advance(1000);
      assert.ok(tracks.some(track => track.url === FakeAudio.all.at(-1)?.src));
    }
    assert.equal(FakeAudio.all.length, start + 2 * tracks.length);
    manager.stop();
    await clock.advance(1000);
  }
});

test("choosing a holiday during setup crossfades once and keeps both channels under speech mute", async () => {
  manager = new BackgroundMusicManager(library);
  manager.unlock();
  await clock.advance(1000);
  const menu = firstAudio();
  assert.ok(tracks.some(track => track.url === menu.src));
  manager.unlock(christmas.world);
  await clock.advance(500);
  const incoming = FakeAudio.all[1];
  assert.equal(incoming.src, christmas.url);
  assert.ok(menu.volume > 0 && incoming.volume > 0);
  manager.setSpeechMuted(true);
  await clock.advance(300);
  assert.equal(menu.paused, true);
  assert.equal(incoming.volume, 0);
  manager.setSpeechMuted(false);
  await clock.advance(400);
  assert.equal(incoming.volume, 0.5);
  assert.equal(FakeAudio.all.length, 2);
});

test("a muted start remembers the chosen score, pauses immediately and forgets it on leaving", async () => {
  manager = new BackgroundMusicManager(library);
  manager.setEnabled(false);
  manager.unlock(winter.world);
  await clock.advance(1200);
  assert.equal(FakeAudio.all.length, 0);
  manager.unlock();
  manager.setEnabled(true);
  await clock.advance(1000);
  assert.equal(firstAudio().src, winter.url);
  firstAudio().currentTime = 18.75;
  manager.setEnabled(false);
  assert.equal(firstAudio().paused, true);
  assert.equal(firstAudio().volume, 0);
  manager.setEnabled(true);
  await clock.advance(1000);
  const resumed = FakeAudio.all.at(-1)!;
  assert.equal(resumed.src, winter.url);
  assert.equal(resumed.currentTime, 18.75);
  manager.setEnabled(false);
  manager.stop();
  manager.setEnabled(true);
  manager.unlock("Space Adventure");
  await clock.advance(1000);
  const next = FakeAudio.all.at(-1)!;
  assert.ok(tracks.some(track => track.url === next.src));
  assert.equal(next.currentTime, 0);
});

test("a missing holiday score uses the regular library and never requests another holiday", async () => {
  manager = new BackgroundMusicManager(library);
  manager.unlock(winter.world);
  await clock.advance(1000);
  firstAudio().emit("error");
  await clock.advance(1400);
  assert.equal(firstAudio().originalSource, winter.url);
  assert.ok(tracks.some(track => track.url === FakeAudio.all.at(-1)?.src));
  assert.equal(FakeAudio.all.length, 2);
});

test("mute cuts both sides of a crossfade without waiting for another animation tick", async () => {
  manager.unlock();
  await clock.advance(1000);
  firstAudio().currentTime = 98.8;
  firstAudio().emit("timeupdate");
  await clock.advance(500);
  manager.setEnabled(false);
  assert.equal(FakeAudio.all.length, 2);
  assert.ok(FakeAudio.all.every(audio => audio.volume === 0 && audio.paused));
});

test("an unresponsive track yields to a working track, even if its play call completes late", async () => {
  FakeAudio.delayPlay = true;
  manager.unlock();
  const stalled = firstAudio();
  await clock.advance(14000);
  assert.equal(FakeAudio.all.length, 1);
  FakeAudio.delayPlay = false;
  await clock.advance(2400);
  const working = FakeAudio.all.at(-1)!;
  assert.notEqual(working.originalSource, stalled.originalSource);
  assert.equal(stalled.src, "");
  assert.equal(working.volume, 0.5);
  stalled.resolvePlay?.();
  await clock.advance(2000);
  assert.equal(stalled.paused, true);
  assert.equal(working.paused, false);
  assert.equal(FakeAudio.all.length, 2);
  assert.equal(clock.timers.size, 0);
});

test("a library of stalled media stops after one attempt per track", async () => {
  FakeAudio.delayPlay = true;
  manager.unlock();
  await clock.advance(80000);
  assert.equal(FakeAudio.all.length, tracks.length);
  assert.ok(FakeAudio.all.every(track => track.src === "" && track.paused));
  assert.equal(clock.timers.size, 0);
});

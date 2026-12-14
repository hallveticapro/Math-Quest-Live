import { MUSIC_LIBRARY, type MusicTrack } from "./musicLibrary";

const FADE_MS = 900;
const CROSSFADE_MS = 1400;
const TICK_MS = 40;
const START_TIMEOUT_MS = 15000;

type Playback = {
  fadeTimer?: number;
  removeListeners: () => void;
};

function shuffleTracks(tracks: MusicTrack[], previousId: string | null) {
  const shuffled = [...tracks];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (shuffled.length > 1 && shuffled[0]?.id === previousId) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return shuffled;
}

export class BackgroundMusicManager {
  private enabled = true;
  private requested = false;
  private targetVolume = 0.5;
  private speechMuted = false;
  private playlist: MusicTrack[] = [];
  private failedTracks = new Set<string>();
  private currentTrack: MusicTrack | null = null;
  private queued?: { track: MusicTrack; position: number };
  private currentAudio: HTMLAudioElement | null = null;
  private playback = new Map<HTMLAudioElement, Playback>();
  private retryTimer: number | undefined;
  private feedbackTimer: number | undefined;

  constructor(private readonly tracks: MusicTrack[] = MUSIC_LIBRARY) {}

  get trackCount() {
    return this.tracks.length;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (enabled) {
      this.playIfReady();
      return;
    }
    if (this.currentTrack && this.currentAudio) {
      this.queued = { track: this.currentTrack, position: this.currentAudio.currentTime };
    }
    this.stopPlayback(true);
  }

  setVolume(volume: number) {
    if (!Number.isFinite(volume)) return;
    this.targetVolume = Math.max(0, Math.min(1, volume));
    this.updateLevels(250);
  }

  setSpeechMuted(muted: boolean) {
    this.speechMuted = muted;
    if (muted || this.currentAudio) this.updateLevels(muted ? 150 : 300);
    else this.playIfReady();
  }

  duckForFeedback(duration: number) {
    if (!this.currentAudio || !this.enabled || this.speechMuted) return;
    window.clearTimeout(this.feedbackTimer);
    this.feedbackTimer = window.setTimeout(() => {
      this.feedbackTimer = undefined;
      this.updateLevels(360);
    }, duration);
    this.updateLevels(80);
  }

  private updateLevels(duration: number) {
    if (!this.enabled) return;
    for (const audio of this.playback.keys()) {
      if (audio === this.currentAudio) {
        this.fadeTo(audio, this.getEffectiveVolume(), duration);
      } else {
        this.fadeTo(audio, 0, duration, () => this.release(audio));
      }
    }
  }

  unlock(world?: string) {
    if (!this.requested) this.failedTracks.clear();
    this.requested = true;
    const theme = world && this.tracks.find(track => track.world === world);
    if (theme && !this.failedTracks.has(theme.id)) {
      if (this.currentAudio && this.currentTrack === theme) return;
      if (this.queued?.track !== theme) this.queued = { track: theme, position: 0 };
      this.playNextTrack();
      return;
    }
    this.playIfReady();
  }

  stop() {
    this.requested = false;
    this.queued = undefined;
    this.stopPlayback(false);
  }

  private playIfReady() {
    if (!this.enabled || !this.requested || this.currentAudio || this.retryTimer !== undefined) return;
    this.playNextTrack();
  }

  private getEffectiveVolume() {
    if (this.speechMuted) return 0;
    return this.feedbackTimer === undefined ? this.targetVolume : this.targetVolume * 0.46;
  }

  private getNextTrack() {
    const available = this.tracks.filter(track => !track.world && !this.failedTracks.has(track.id));
    if (available.length === 0) return null;
    this.playlist = this.playlist.filter((track) => !this.failedTracks.has(track.id));
    if (this.playlist.length === 0) {
      this.playlist = shuffleTracks(available, this.currentTrack?.id ?? null);
    }
    return this.playlist.shift() ?? null;
  }

  private async playNextTrack() {
    if (!this.enabled || !this.requested || this.retryTimer !== undefined || typeof Audio === "undefined") return;
    const queued = this.queued;
    this.queued = undefined;
    const nextTrack = queued?.track ?? this.getNextTrack();
    if (!nextTrack) return;

    const previousTrack = this.currentTrack;
    const previousAudio = this.currentAudio;
    let audio: HTMLAudioElement;
    try {
      audio = new Audio(nextTrack.url);
      audio.preload = "auto";
      audio.volume = 0;
      if (queued && queued.position > 0) audio.currentTime = queued.position;
    } catch {
      return;
    }

    const ended = () => {
      if (this.currentAudio !== audio) {
        this.release(audio);
        return;
      }
      this.release(audio);
      this.currentAudio = null;
      this.playNextTrack();
    };
    const nearingEnd = () => {
      if (
        this.currentAudio === audio &&
        !audio.paused &&
        Number.isFinite(audio.duration) &&
        audio.duration > CROSSFADE_MS / 1000 &&
        audio.duration - audio.currentTime <= CROSSFADE_MS / 1000
      ) {
        this.playNextTrack();
      }
    };
    const failed = () => {
      if (this.currentAudio !== audio) {
        this.release(audio);
        return;
      }
      this.failedTracks.add(nextTrack.id);
      this.release(audio);
      this.currentAudio =
        previousAudio && this.playback.has(previousAudio) && !previousAudio.ended
          ? previousAudio
          : null;
      if (this.currentAudio) {
        this.currentTrack = previousTrack;
        this.fadeTo(this.currentAudio, this.getEffectiveVolume(), 250);
      }
      if (!this.queued && this.tracks.every(track => track.world || this.failedTracks.has(track.id))) return;
      this.retryTimer = window.setTimeout(() => {
        this.retryTimer = undefined;
        this.playNextTrack();
      }, 250);
    };

    const startTimer = window.setTimeout(failed, START_TIMEOUT_MS);
    audio.addEventListener("ended", ended);
    audio.addEventListener("timeupdate", nearingEnd);
    audio.addEventListener("error", failed);
    this.playback.set(audio, {
      removeListeners: () => {
        window.clearTimeout(startTimer);
        audio.removeEventListener("ended", ended);
        audio.removeEventListener("timeupdate", nearingEnd);
        audio.removeEventListener("error", failed);
      },
    });
    this.currentAudio = audio;
    this.currentTrack = nextTrack;

    try {
      await audio.play();
      window.clearTimeout(startTimer);
      if (this.currentAudio !== audio || !this.requested || !this.enabled) {
        this.release(audio);
        return;
      }
      this.fadeTo(audio, this.getEffectiveVolume(), previousAudio ? CROSSFADE_MS : FADE_MS);
      if (previousAudio && this.playback.has(previousAudio)) {
        this.fadeTo(previousAudio, 0, CROSSFADE_MS, () => this.release(previousAudio));
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        if (this.currentAudio === audio) this.stop();
        else this.release(audio);
        return;
      }
      failed();
    }
  }

  private stopPlayback(immediate: boolean) {
    window.clearTimeout(this.feedbackTimer);
    this.feedbackTimer = undefined;
    if (this.retryTimer !== undefined) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = undefined;
    }
    this.currentAudio = null;
    for (const audio of this.playback.keys()) {
      if (immediate) {
        audio.volume = 0;
        this.release(audio);
      } else {
        this.fadeTo(audio, 0, FADE_MS, () => this.release(audio));
      }
    }
  }

  private release(audio: HTMLAudioElement) {
    const playback = this.playback.get(audio);
    if (playback?.fadeTimer !== undefined) window.clearInterval(playback.fadeTimer);
    playback?.removeListeners();
    this.playback.delete(audio);
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }

  private fadeTo(audio: HTMLAudioElement, target: number, durationMs: number, onDone?: () => void) {
    const playback = this.playback.get(audio);
    if (!playback) return;
    if (playback.fadeTimer !== undefined) window.clearInterval(playback.fadeTimer);
    const start = audio.volume;
    const startedAt = performance.now();
    playback.fadeTimer = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / durationMs);
      audio.volume = start + (target - start) * progress;
      if (progress >= 1) {
        window.clearInterval(playback.fadeTimer);
        playback.fadeTimer = undefined;
        audio.volume = target;
        onDone?.();
      }
    }, TICK_MS);
  }
}

export const backgroundMusicManager = new BackgroundMusicManager();

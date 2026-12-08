// src/audio/AudioManager.ts
// Synthesized audio service: WebAudio oscillators and noise bursts, gated
// behind a user gesture, with persisted mute. Lazily creates a single
// AudioContext; never throws so audio can never break the game.
import { BrowserStore, type KeyValueStore, loadJson, saveJson } from '../core/storage';
import { soundSpec, type SoundKind } from './soundSpec';

const STORAGE_KEY = 'sargassum:v1:audio';
const MAX_VOICES = 8;
const RAMP_FLOOR = 0.0001;

interface PersistedAudio {
  readonly v: 1;
  readonly muted: boolean;
}

function isPersistedAudio(raw: unknown): raw is PersistedAudio {
  return (
    raw !== null &&
    typeof raw === 'object' &&
    (raw as PersistedAudio).v === 1 &&
    typeof (raw as PersistedAudio).muted === 'boolean'
  );
}

export interface AudioDeps {
  readonly storage?: KeyValueStore;
  readonly storageKey?: string;
}

/**
 * Manages synthesized game audio (WebAudio). One lazily created AudioContext;
 * `unlock()` must be called from a user gesture before sound is audible.
 * Playback is a no-op when muted, locked, unavailable or over the voice cap.
 */
export class AudioManager {
  private readonly storage: KeyValueStore;
  private readonly storageKey: string;
  private context: AudioContext | null = null;
  private muted_ = false;
  private unlocked_ = false;
  private readonly voices = new Set<OscillatorNode>();

  constructor(deps?: AudioDeps) {
    this.storage = deps?.storage ?? new BrowserStore();
    this.storageKey = deps?.storageKey ?? STORAGE_KEY;
    const persisted = loadJson(this.storage, this.storageKey, isPersistedAudio, {
      v: 1,
      muted: false,
    });
    this.muted_ = persisted.muted;
  }

  get muted(): boolean {
    return this.muted_;
  }

  /** Must be called from a user gesture handler (pointerdown/keydown). */
  unlock(): void {
    const ctx = this.ensureContext();
    this.unlocked_ = true;
    if (ctx !== null && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Resume failures are non-fatal: audio stays silent.
      });
    }
  }

  play(kind: SoundKind, variant?: number): void {
    if (this.muted_ || !this.unlocked_) {
      return;
    }
    const ctx = this.ensureContext();
    if (ctx === null) {
      return;
    }
    if (this.voices.size >= MAX_VOICES) {
      return; // Drop new sounds beyond the voice cap.
    }
    const spec = soundSpec(kind, variant);
    const now = ctx.currentTime;
    const gainNode = ctx.createGain();
    const osc = ctx.createOscillator();
    osc.type = spec.wave as OscillatorType;
    osc.frequency.setValueAtTime(spec.freqStart, now);
    osc.frequency.linearRampToValueAtTime(spec.freqEnd, now + spec.durationMs / 1000);
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(spec.gain, now + spec.attackMs / 1000);
    gainNode.gain.exponentialRampToValueAtTime(RAMP_FLOOR, now + spec.durationMs / 1000);
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + spec.durationMs / 1000 + 0.05);
    const release = (): void => {
      try {
        osc.disconnect();
      } catch {
        // Ignore: node may already be disconnected.
      }
      try {
        gainNode.disconnect();
      } catch {
        // Ignore: node may already be disconnected.
      }
      this.voices.delete(osc);
    };
    osc.onended = release;
    this.voices.add(osc);
  }

  setMuted(muted: boolean): void {
    this.muted_ = muted;
    this.persist();
  }

  toggleMute(): boolean {
    this.muted_ = !this.muted_;
    this.persist();
    return this.muted_;
  }

  /** Persists mute and closes the AudioContext. */
  destroy(): void {
    this.persist();
    for (const osc of this.voices) {
      try {
        osc.stop();
      } catch {
        // Ignore.
      }
      try {
        osc.disconnect();
      } catch {
        // Ignore.
      }
    }
    this.voices.clear();
    const ctx = this.context;
    if (ctx !== null) {
      this.context = null;
      void ctx.close().catch(() => {
        // Ignore close failures.
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.context !== null) {
      return this.context;
    }
    if (typeof AudioContext === 'undefined') {
      return null; // No WebAudio (Node/SSR/unsupported browser): silent.
    }
    try {
      this.context = new AudioContext();
    } catch {
      return null;
    }
    return this.context;
  }

  private persist(): void {
    saveJson(this.storage, this.storageKey, { v: 1, muted: this.muted_ });
  }
}

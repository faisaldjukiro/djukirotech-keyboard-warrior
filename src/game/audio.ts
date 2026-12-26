import { getMuted, saveMuted } from '../utils/storage';
import type { CombatStyle, GameStatus } from './engine';

export type Sound =
  | 'swing'
  | 'punch'
  | 'punchHeavy'
  | 'shot'
  | 'shotHeavy'
  | 'impact'
  | 'error'
  | 'dodge'
  | 'defeat'
  | 'ultimate';
export const AUDIO_FILES = {
  punch: new URL('../../sound/tonjok.mp3', import.meta.url).href,
  shot: new URL('../../sound/tembak.mp3', import.meta.url).href,
  dodge: new URL('../../sound/menghindar.mp3', import.meta.url).href,
  defeat: new URL('../../sound/kalah.mp3', import.meta.url).href,
  ultimate: new URL('../../sound/ulti.mp3', import.meta.url).href,
};
// Include every supplied battle track in dev and production, including new files.
export const BATTLE_MUSIC = Object.values(
  import.meta.glob<string>('../../sound/perang*.mp3', {
    eager: true,
    query: '?url',
    import: 'default',
  })
);
type Clip = keyof typeof AUDIO_FILES;
const EFFECTS: Partial<
  Record<Sound, { clip: Clip; volume: number; rate: number }>
> = {
  punch: { clip: 'punch', volume: 0.95, rate: 1 },
  punchHeavy: { clip: 'punch', volume: 1.15, rate: 0.88 },
  shot: { clip: 'shot', volume: 0.55, rate: 1 },
  shotHeavy: { clip: 'shot', volume: 0.72, rate: 0.94 },
  impact: { clip: 'punch', volume: 0.4, rate: 1.08 },
  dodge: { clip: 'dodge', volume: 1.1, rate: 1 },
  defeat: { clip: 'defeat', volume: 1.2, rate: 1 },
  ultimate: { clip: 'ultimate', volume: 1.2, rate: 1 },
};

// Remove quiet padding from effects so each hit is heard as soon as it happens.
function trimEffect(context: BaseAudioContext, buffer: AudioBuffer) {
  let first = buffer.length;
  let last = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      if (Math.abs(samples[i]) > 0.01) {
        first = Math.min(first, i);
        last = Math.max(last, i);
      }
    }
  }
  if (first >= last) return buffer;
  const start = Math.max(0, first - Math.round(buffer.sampleRate * 0.005));
  const end = Math.min(
    buffer.length,
    last + Math.round(buffer.sampleRate * 0.08)
  );
  const trimmed = context.createBuffer(
    buffer.numberOfChannels,
    end - start,
    buffer.sampleRate
  );
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    trimmed.copyToChannel(
      buffer.getChannelData(channel).subarray(start, end),
      channel
    );
  }
  return trimmed;
}

class GameAudio {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private loads = new Map<string, Promise<AudioBuffer | null>>();
  private effects = new Set<AudioBufferSourceNode>();
  private ambience: AudioBufferSourceNode | null = null;
  private ambienceOffset = 0;
  private ambienceStarted = 0;
  private ambienceTrack: string | null = null;
  private previousTrack: string | null = null;
  private ambienceGeneration = 0;
  private failedMusic = new Set<string>();
  private status: GameStatus = 'ready';
  private style: CombatStyle = 'shooting';
  private generation = 0;
  muted = getMuted();
  private get battleActive() {
    return (
      this.status === 'playing' ||
      this.status === 'paused' ||
      this.status === 'levelComplete'
    );
  }

  unlock() {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        const limiter = this.context.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 12;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.12;
        this.output = this.context.createGain();
        this.output.gain.value = 0.8;
        this.output.connect(limiter);
        limiter.connect(this.context.destination);
      }
      if (this.context.state === 'suspended')
        void this.context
          .resume()
          .then(() => this.syncAmbience())
          .catch(() => {});
      for (const url of Object.values(AUDIO_FILES)) void this.load(url);
      for (const url of BATTLE_MUSIC) void this.load(url, true);
      void this.syncAmbience();
    } catch {
      /* Gameplay remains available when audio is unavailable. */
    }
  }

  private load(url: string, music = false): Promise<AudioBuffer | null> {
    if (!this.context) return Promise.resolve(null);
    const existing = this.loads.get(url);
    if (existing) return existing;
    const context = this.context;
    const loading = (async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) return null;
        const buffer = await context.decodeAudioData(
          await response.arrayBuffer()
        );
        return music ? buffer : trimEffect(context, buffer);
      } catch {
        return null;
      }
    })();
    this.loads.set(url, loading);
    return loading;
  }

  setScene(status: GameStatus, style: CombatStyle) {
    if (status === this.status && style === this.style) return;
    const defeated = status === 'over' && this.status !== 'over';
    this.generation++;
    this.stopEffects();
    if (style !== this.style) {
      this.stopAmbience();
      this.ambienceOffset = 0;
      this.ambienceTrack = null;
    }
    this.status = status;
    this.style = style;
    if (!this.battleActive) {
      this.stopAmbience();
      this.ambienceOffset = 0;
      this.ambienceTrack = null;
    } else void this.syncAmbience();
    if (defeated) this.play('defeat');
  }

  toggle() {
    this.muted = !this.muted;
    this.generation++;
    saveMuted(this.muted);
    if (this.muted) {
      this.stopEffects();
      this.stopAmbience();
    } else this.unlock();
    return this.muted;
  }

  stopCombatEffects() {
    // Also invalidate effects still loading; the battle music keeps its source.
    this.generation++;
    this.stopEffects();
  }

  play(kind: Sound) {
    const effect = EFFECTS[kind];
    const context = this.context;
    const output = this.output;
    const requiredStatus = kind === 'defeat' ? 'over' : 'playing';
    if (
      !effect ||
      this.muted ||
      !context ||
      !output ||
      this.status !== requiredStatus ||
      context.state !== 'running'
    )
      return;
    const generation = this.generation;
    void this.load(AUDIO_FILES[effect.clip]).then((buffer) => {
      if (
        !buffer ||
        this.muted ||
        this.status !== requiredStatus ||
        generation !== this.generation ||
        context.state !== 'running'
      )
        return;
      // Bound overlapping effects when the player types an entire word very quickly.
      if (this.effects.size >= 8) {
        const oldest = this.effects.values().next().value!;
        this.effects.delete(oldest);
        oldest.stop();
      }
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = effect.rate;
      gain.gain.setValueAtTime(effect.volume, context.currentTime);
      gain.gain.linearRampToValueAtTime(
        0,
        context.currentTime + buffer.duration / effect.rate
      );
      source.connect(gain);
      gain.connect(output);
      this.effects.add(source);
      source.onended = () => {
        this.effects.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      source.start();
    });
  }

  private async syncAmbience() {
    if (
      this.muted ||
      !this.battleActive ||
      !this.context ||
      !this.output ||
      this.context.state !== 'running' ||
      this.ambience
    )
      return;
    if (!this.ambienceTrack) {
      const available = BATTLE_MUSIC.filter(
        (url) => !this.failedMusic.has(url)
      );
      const alternatives = available.filter(
        (url) => url !== this.previousTrack
      );
      const choices = alternatives.length ? alternatives : available;
      this.ambienceTrack =
        choices[Math.floor(Math.random() * choices.length)] ?? null;
    }
    const track = this.ambienceTrack;
    if (!track) return;
    const generation = this.ambienceGeneration;
    const buffer = await this.load(track, true);
    if (
      generation !== this.ambienceGeneration ||
      this.ambienceTrack !== track ||
      this.muted ||
      !this.battleActive ||
      !this.context ||
      !this.output ||
      this.context.state !== 'running' ||
      this.ambience
    )
      return;
    if (!buffer) {
      this.failedMusic.add(track);
      this.ambienceTrack = null;
      this.ambienceOffset = 0;
      void this.syncAmbience();
      return;
    }
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    gain.gain.value = 0.1;
    source.connect(gain);
    gain.connect(this.output);
    this.ambienceStarted = this.context.currentTime;
    this.ambience = source;
    this.previousTrack = track;
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      // A manual stop (mute/menu) must not advance the playlist.
      if (this.ambience !== source) return;
      this.ambience = null;
      this.ambienceTrack = null;
      this.ambienceOffset = 0;
      void this.syncAmbience();
    };
    source.start(0, this.ambienceOffset % buffer.duration);
  }

  private stopAmbience() {
    this.ambienceGeneration++;
    if (!this.ambience || !this.context) return;
    this.ambienceOffset += this.context.currentTime - this.ambienceStarted;
    const source = this.ambience;
    this.ambience = null;
    source.stop();
  }

  private stopEffects() {
    for (const source of this.effects) source.stop();
    this.effects.clear();
  }
}

export const gameAudio = new GameAudio();

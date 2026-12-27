import { JOURNEY_CONFIG } from "@/journey/journeyConfig";
import { AUDIO_TRACK_CONFIG } from "@/data/memories";

export type AudioTrackKey = "mulaqat" | "maahiVe";

/**
 * Gesture-gated Web Audio & multi-track crossfading soundscape manager:
 * 1. Can opening: crisp metallic tab crack + pressurized CO2 hiss + fizz.
 * 2. Cosmic Galaxy Journey: soft celestial pad + whoosh + golden sunrise shimmer.
 * 3. Named configurable tracks (`mulaqat` for journey/field, `maahiVe` for montage)
 *    with smooth crossfades, play/pause, mute persistence, and subtle ambient fallback
 *    when licensed local audio files are not yet supplied.
 */
class CanAudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private musicPaused = false;
  private videoDucked = false;
  private trackUrls: Record<AudioTrackKey, string | null> = {
    mulaqat: AUDIO_TRACK_CONFIG.mulaqat ?? JOURNEY_CONFIG.destinationTrackUrl,
    maahiVe: AUDIO_TRACK_CONFIG.maahiVe,
  };
  private trackEls: Partial<Record<AudioTrackKey, HTMLAudioElement>> = {};
  private primedTracks: Partial<Record<AudioTrackKey, boolean>> = {};
  private currentTrackKey: AudioTrackKey | null = null;
  private fadeRafId: number | null = null;
  private activeNodes: AudioNode[] = [];
  private montageAmbientGain: GainNode | null = null;
  private montageAmbientNodes: AudioNode[] = [];

  public unlock(): void {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    // Silently prime the Mulaqat HTMLAudioElement inside the user's tap gesture
    // so iOS Safari allows smooth playback when the camera enters the sunflower field later
    this.primeTrack("mulaqat");
  }

  private primeTrack(key: AudioTrackKey): void {
    if (typeof window === "undefined") return;
    const url = this.trackUrls[key];
    if (!url || this.primedTracks[key]) return;
    this.primedTracks[key] = true;
    try {
      let el = this.trackEls[key];
      if (!el) {
        el = new Audio(url);
        el.loop = true;
        el.preload = "auto";
        this.trackEls[key] = el;
      }
      if (!el.paused) return;
      el.muted = true;
      el.volume = 0;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === "function") {
        void playPromise
          .then(() => {
            if (this.currentTrackKey !== key) {
              el!.pause();
              el!.currentTime = 0;
            }
            el!.muted = this.muted;
          })
          .catch(() => {
            this.primedTracks[key] = false;
            el!.muted = this.muted;
          });
      }
    } catch {
      this.primedTracks[key] = false;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyOutputGain();
    (Object.values(this.trackEls) as HTMLAudioElement[]).forEach((el) => {
      el.muted = muted;
    });
  }

  /** Softly ducks ambient sunrise audio whenever a personal video memory plays with sound */
  public setVideoDucking(ducked: boolean): void {
    if (this.videoDucked === ducked) return;
    this.videoDucked = ducked;
    this.applyOutputGain();
    const activeEl = this.currentTrackKey ? this.trackEls[this.currentTrackKey] : null;
    if (activeEl) {
      activeEl.volume = ducked ? 0.08 : 0.45;
    }
  }

  private applyOutputGain(): void {
    if (this.ctx && this.masterGain) {
      const target =
        this.muted || this.musicPaused ? 0 : this.videoDucked ? 0.14 : 0.72;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicPaused(): boolean {
    return this.musicPaused;
  }

  public pauseMusic(): void {
    this.musicPaused = true;
    const activeEl = this.currentTrackKey ? this.trackEls[this.currentTrackKey] : null;
    if (activeEl && !activeEl.paused) {
      activeEl.pause();
    }
    this.applyOutputGain();
  }

  public resumeMusic(): void {
    this.musicPaused = false;
    this.applyOutputGain();
    const activeEl = this.currentTrackKey ? this.trackEls[this.currentTrackKey] : null;
    if (activeEl && !this.muted && activeEl.paused) {
      void activeEl.play().catch(() => {
        // Ignore browser policy errors
      });
    }
  }

  public configureTrack(key: AudioTrackKey, url: string | null): void {
    this.trackUrls[key] = url;
  }

  public configureBackgroundMusic(url: string | null): void {
    this.trackUrls.mulaqat = url;
  }

  public stopMontageAmbience(fadeSec = 0.9): void {
    if (this.ctx && this.montageAmbientGain) {
      try {
        const now = this.ctx.currentTime;
        this.montageAmbientGain.gain.cancelScheduledValues(now);
        this.montageAmbientGain.gain.setTargetAtTime(0.0001, now, fadeSec * 0.35);
      } catch {
        // Ignore audio scheduling errors
      }
    }
    const nodesToClean = this.montageAmbientNodes;
    this.montageAmbientNodes = [];
    this.montageAmbientGain = null;
    if (typeof window !== "undefined" && nodesToClean.length > 0) {
      window.setTimeout(() => {
        for (const node of nodesToClean) {
          try {
            if ("stop" in node && typeof (node as OscillatorNode).stop === "function") {
              (node as OscillatorNode).stop();
            }
            node.disconnect();
          } catch {
            // Ignore already stopped nodes
          }
        }
      }, Math.round(fadeSec * 1100));
    }
  }

  public stopJourneyAmbience(): void {
    if (this.fadeRafId !== null && typeof window !== "undefined") {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    this.stopMontageAmbience(0.2);
    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as OscillatorNode).stop === "function") {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeNodes = [];
    (Object.values(this.trackEls) as HTMLAudioElement[]).forEach((el) => {
      el.pause();
      el.currentTime = 0;
    });
    this.currentTrackKey = null;
    this.musicPaused = false;
  }

  /** Step 2-4 of can opening: metallic tab snap + pressurized CO2 hiss + fizz */
  public playCanOpenSound(): void {
    if (this.muted || typeof window === "undefined") return;
    this.unlock();
    const ctx = this.ctx;
    const dest = this.masterGain;
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const crackTime = now + 0.055;

    // Metallic tab engagement & pressurized crack
    this.triggerMetallicPing(ctx, dest, now, 3450, 0.032, 0.22);
    this.triggerMetallicPing(ctx, dest, crackTime, 2280, 0.07, 0.45);
    this.triggerMetallicPing(ctx, dest, crackTime, 4920, 0.055, 0.36);
    this.triggerMetallicPing(ctx, dest, crackTime + 0.008, 6850, 0.04, 0.24);

    // Pressurized CO2 hiss
    const noiseBuffer = this.createNoiseBuffer(ctx, 1.5, false);
    const hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuffer;

    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = "bandpass";
    hissFilter.frequency.setValueAtTime(5200, crackTime);
    hissFilter.frequency.exponentialRampToValueAtTime(2800, crackTime + 0.3);
    hissFilter.frequency.exponentialRampToValueAtTime(6200, crackTime + 1.15);
    hissFilter.Q.setValueAtTime(1.15, crackTime);

    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.0001, crackTime);
    hissGain.gain.linearRampToValueAtTime(0.54, crackTime + 0.025);
    hissGain.gain.exponentialRampToValueAtTime(0.22, crackTime + 0.28);
    hissGain.gain.exponentialRampToValueAtTime(0.0001, crackTime + 1.35);

    hiss.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(dest);
    hiss.start(crackTime);
    hiss.stop(crackTime + 1.4);

    // Delicate effervescent fizz
    const fizzBuffer = this.createNoiseBuffer(ctx, 1.5, true);
    const fizz = ctx.createBufferSource();
    fizz.buffer = fizzBuffer;

    const fizzFilter = ctx.createBiquadFilter();
    fizzFilter.type = "highpass";
    fizzFilter.frequency.setValueAtTime(5800, crackTime + 0.14);

    const fizzGain = ctx.createGain();
    fizzGain.gain.setValueAtTime(0.0001, crackTime + 0.14);
    fizzGain.gain.linearRampToValueAtTime(0.2, crackTime + 0.28);
    fizzGain.gain.exponentialRampToValueAtTime(0.0001, crackTime + 1.45);

    fizz.connect(fizzFilter);
    fizzFilter.connect(fizzGain);
    fizzGain.connect(dest);
    fizz.start(crackTime + 0.14);
    fizz.stop(crackTime + 1.48);
  }

  /**
   * Scene 02 continuous cosmic galaxy -> sunflower universe audio progression (~8.8s):
   * - 0.0s..1.8s: Can fizz fades away; soft celestial cosmic ambience begins
   * - 1.6s..5.5s: Gentle cinematic space-travel whoosh accompanies spiral galaxy flight
   * - 5.2s..8.2s: Atmospheric golden transition shimmer blooms warmly
   * - 7.0s+: Warm sunrise dawn ambience (or user-supplied licensed destination track)
   */
  public startJourneyAudio(timeScale = 1.0): void {
    if (this.muted || typeof window === "undefined") return;
    this.unlock();
    const ctx = this.ctx;
    const dest = this.masterGain;
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const s = timeScale;

    // 1. Gentle cinematic space-travel air whoosh (0.4s -> 7.6s)
    const whooshNoise = ctx.createBufferSource();
    whooshNoise.buffer = this.createNoiseBuffer(ctx, 8.5 * s, false);
    const whooshFilter = ctx.createBiquadFilter();
    whooshFilter.type = "bandpass";
    whooshFilter.Q.setValueAtTime(1.4, now);
    whooshFilter.frequency.setValueAtTime(140, now);
    whooshFilter.frequency.exponentialRampToValueAtTime(520, now + 2.4 * s);
    whooshFilter.frequency.exponentialRampToValueAtTime(980, now + 5.2 * s);
    whooshFilter.frequency.exponentialRampToValueAtTime(280, now + 7.8 * s);

    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.0001, now);
    whooshGain.gain.linearRampToValueAtTime(0.18, now + 1.8 * s);
    whooshGain.gain.linearRampToValueAtTime(0.28, now + 4.8 * s);
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 8.0 * s);

    whooshNoise.connect(whooshFilter);
    whooshFilter.connect(whooshGain);
    whooshGain.connect(dest);
    whooshNoise.start(now);
    whooshNoise.stop(now + 8.2 * s);
    this.activeNodes.push(whooshNoise, whooshFilter, whooshGain);

    // 2. Soft vast cosmic space ambience (celestial D2 + A2 + E3 shimmering pad)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.setValueAtTime(360, now + 0.5 * s);
    padFilter.frequency.exponentialRampToValueAtTime(1950, now + 6.4 * s);
    padFilter.frequency.exponentialRampToValueAtTime(980, now + 9.5 * s);

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now + 0.5 * s);
    padGain.gain.linearRampToValueAtTime(0.19, now + 2.4 * s);
    padGain.gain.linearRampToValueAtTime(0.27, now + 6.4 * s);
    padGain.gain.linearRampToValueAtTime(0.14, now + 9.0 * s);
    padGain.gain.exponentialRampToValueAtTime(0.0001, now + 16.5 * s);

    padFilter.connect(padGain);
    padGain.connect(dest);
    this.activeNodes.push(padFilter, padGain);

    const cosmicFreqs = [73.42, 146.83, 220.0, 329.63]; // D2, D3, A3, E4 celestial open fifth/ninth
    for (const freq of cosmicFreqs) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + 0.5 * s);
      osc.connect(padFilter);
      osc.start(now + 0.5 * s);
      osc.stop(now + 16.6 * s);
      this.activeNodes.push(osc);
    }

    // 3. Warm golden transition shimmer & sunrise ambience blooming into the Sunflower Universe
    const warmFreqs = [369.99, 440.0, 554.37, 659.25]; // F#4, A4, C#5, E5 warm radiant Dmaj9
    const warmGain = ctx.createGain();
    warmGain.gain.setValueAtTime(0.0001, now + 4.8 * s);
    warmGain.gain.linearRampToValueAtTime(0.11, now + 6.9 * s);
    warmGain.gain.exponentialRampToValueAtTime(0.0001, now + 16.5 * s);
    warmGain.connect(padFilter);
    this.activeNodes.push(warmGain);

    for (const freq of warmFreqs) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + 4.8 * s);
      osc.connect(warmGain);
      osc.start(now + 4.8 * s);
      osc.stop(now + 16.6 * s);
      this.activeNodes.push(osc);
    }
  }

  /** Crossfades in the `mulaqat` soundtrack when entering the Sunflower Universe */
  public startDestinationMusic(): void {
    this.crossfadeToTrack("mulaqat", 2600);
  }

  /** Starts `mulaqat` gently if not already playing (useful after unmute or direct field entry) */
  public ensureDestinationMusicPlaying(): void {
    if (this.muted || this.musicPaused) return;
    const activeEl = this.trackEls.mulaqat;
    if (this.currentTrackKey === "mulaqat" && activeEl && !activeEl.paused) {
      return;
    }
    this.crossfadeToTrack("mulaqat", 1800);
  }

  /**
   * Smoothly crossfades to a named soundtrack (`mulaqat` or `maahiVe`).
   * If `maahiVe` is not configured while `mulaqat` is already playing, keeps `mulaqat`
   * playing seamlessly so the music never abruptly cuts out.
   */
  public crossfadeToTrack(key: AudioTrackKey, fadeMs = 2200): void {
    if (typeof window === "undefined") return;
    const prevKey = this.currentTrackKey;
    const prevEl = prevKey && prevKey !== key ? this.trackEls[prevKey] ?? null : null;
    const targetUrl = this.trackUrls[key];

    // If `maahiVe` is not supplied and `mulaqat` is already playing, preserve `mulaqat` smoothly
    if (!targetUrl && key === "maahiVe" && this.trackUrls.mulaqat) {
      if (prevKey === "mulaqat" && prevEl && !prevEl.paused) {
        return;
      }
      this.crossfadeToTrack("mulaqat", fadeMs);
      return;
    }

    if (this.fadeRafId !== null) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }

    // Stop any previous synthetic montage pad if leaving montage
    if (key !== "maahiVe") {
      this.stopMontageAmbience(1.1);
    }

    // Case 1: Local audio file supplied -> smooth HTMLAudio crossfade
    if (targetUrl) {
      try {
        let nextEl = this.trackEls[key];
        if (!nextEl) {
          nextEl = new Audio(targetUrl);
          nextEl.loop = true;
          nextEl.preload = "auto";
          this.trackEls[key] = nextEl;
        }
        const alreadyPlayingSame = prevKey === key && !nextEl.paused && nextEl.volume > 0.05;
        if (alreadyPlayingSame) {
          nextEl.muted = this.muted;
          return;
        }
        nextEl.muted = this.muted;
        const targetVol = this.videoDucked ? 0.08 : 0.48;
        const startPrevVol = prevEl ? prevEl.volume : 0;
        const startNextVol = nextEl.paused ? 0.005 : Math.max(0.005, nextEl.volume);
        nextEl.volume = startNextVol;
        this.currentTrackKey = key;
        this.musicPaused = false;

        if (!this.muted) {
          void nextEl.play().catch(() => {
            // Gracefully stay silent if browser blocks playback or file is missing
          });
        }

        const startMs = performance.now();
        const step = (now: number) => {
          const frac = Math.min(1, (now - startMs) / Math.max(200, fadeMs));
          const smooth = frac * frac * (3 - 2 * frac);
          if (nextEl) {
            nextEl.volume = startNextVol + smooth * (targetVol - startNextVol);
          }
          if (prevEl) {
            prevEl.volume = Math.max(0, startPrevVol * (1 - smooth));
          }
          if (frac < 1) {
            this.fadeRafId = requestAnimationFrame(step);
          } else {
            this.fadeRafId = null;
            if (prevEl) {
              prevEl.pause();
            }
          }
        };
        this.fadeRafId = requestAnimationFrame(step);
        return;
      } catch {
        // Fall through cleanly to subtle ambient fallback
      }
    }

    // Case 2: No local track configured -> fade out any previous track cleanly
    if (prevEl) {
      const startPrevVol = prevEl.volume;
      const startMs = performance.now();
      const stepOut = (now: number) => {
        const frac = Math.min(1, (now - startMs) / Math.max(200, fadeMs));
        prevEl.volume = Math.max(0, startPrevVol * (1 - frac));
        if (frac < 1) {
          this.fadeRafId = requestAnimationFrame(stepOut);
        } else {
          this.fadeRafId = null;
          prevEl.pause();
        }
      };
      this.fadeRafId = requestAnimationFrame(stepOut);
    }
    this.currentTrackKey = key;
    this.musicPaused = false;

    // Optional whisper-soft golden ambient chord pad for montage when `maahiVe` is not yet supplied
    if (key === "maahiVe") {
      this.startMontageAmbience();
    }
  }

  /** Subtle warm golden-hour ambient chord fallback when `maahiVe` audio file is not yet supplied */
  private startMontageAmbience(): void {
    if (typeof window === "undefined") return;
    this.stopMontageAmbience(0.25);
    this.unlock();
    const ctx = this.ctx;
    const dest = this.masterGain;
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(640, now);
    filter.frequency.exponentialRampToValueAtTime(1180, now + 6.0);

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.095, now + 2.8);

    filter.connect(padGain);
    padGain.connect(dest);

    this.montageAmbientGain = padGain;
    this.montageAmbientNodes = [filter, padGain];

    // Warm, calm Fmaj9 nostalgic sunlit voicing (F2, C3, G3, A3, E4)
    const freqs = [87.31, 130.81, 196.0, 220.0, 329.63];
    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(filter);
      osc.start(now);
      this.montageAmbientNodes.push(osc);
    }
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    durationSec: number,
    crackle: boolean
  ): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      if (crackle) {
        const r = Math.random();
        data[i] = r > 0.965 ? (Math.random() * 2 - 1) * 0.9 : (Math.random() * 2 - 1) * 0.08;
      } else {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return buf;
  }

  private triggerMetallicPing(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    duration: number,
    gainPeak: number
  ): void {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.86, time + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gainPeak, time + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }
}

export const canAudio = new CanAudioController();

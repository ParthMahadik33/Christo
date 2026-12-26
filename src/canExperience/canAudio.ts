import { JOURNEY_CONFIG } from "@/journey/journeyConfig";

/**
 * Gesture-gated Web Audio soundscape controller:
 * 1. Can opening: crisp metallic tab crack + pressurized CO2 hiss + fizz.
 * 2. Shot 01 -> 03 (Tunnel Journey): fizz fades out, atmospheric entry whoosh sweeps into
 *    a resonant metallic cobalt ambience that gradually warms into radiant harmonics.
 * 3. Shot 04 -> 05 (Portal Reveal -> Sunflower Universe): warm golden transition shimmer
 *    crossfading into optional licensed destination track (e.g. Mulaqat by Prateek Kuhad
 *    if supplied locally) or an original warm sunrise harmonic pad.
 */
class CanAudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private bgTrackUrl: string | null = JOURNEY_CONFIG.destinationTrackUrl;
  private bgAudioEl: HTMLAudioElement | null = null;
  private activeNodes: AudioNode[] = [];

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
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
    if (this.bgAudioEl) {
      this.bgAudioEl.muted = muted;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public configureBackgroundMusic(url: string | null): void {
    this.bgTrackUrl = url;
  }

  public stopJourneyAmbience(): void {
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
    if (this.bgAudioEl) {
      this.bgAudioEl.pause();
      this.bgAudioEl.currentTime = 0;
    }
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

  /** Crossfades in optional licensed destination track (e.g. Mulaqat by Prateek Kuhad) when configured */
  public startDestinationMusic(): void {
    if (this.muted || !this.bgTrackUrl || typeof window === "undefined") return;
    try {
      if (!this.bgAudioEl) {
        this.bgAudioEl = new Audio(this.bgTrackUrl);
        this.bgAudioEl.loop = true;
      }
      this.bgAudioEl.muted = this.muted;
      this.bgAudioEl.volume = 0.01;
      void this.bgAudioEl
        .play()
        .then(() => {
          // Gentle 2.4s fade-in
          const start = performance.now();
          const step = () => {
            if (!this.bgAudioEl) return;
            const frac = Math.min(1, (performance.now() - start) / 2400);
            this.bgAudioEl.volume = 0.01 + frac * 0.44;
            if (frac < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        })
        .catch(() => {
          // Gracefully ignore if browser policy or missing file blocks playback
        });
    } catch {
      // Ignore audio errors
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

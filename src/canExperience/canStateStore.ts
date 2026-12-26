export type CanExperiencePhase =
  | "loading"
  | "ready"
  | "opening"
  | "journey"
  | "sunflower";

interface CanPlaybackSnapshot {
  phase: CanExperiencePhase;
  loaderCompleted: boolean;
  muted: boolean;
  progress: number;
  error: string | null;
}

type Listener = () => void;

/**
 * Module-scoped state store for Loader -> Red Bull Can -> Scene 02 Tunnel Journey -> Sunflower Universe.
 * - On every full page reload, starts cleanly at phase = "loading".
 * - Never replays the loader, can opening, or tunnel journey on ordinary React re-renders.
 * - Preserves completed "sunflower" destination state until full page reload or explicit restart().
 */
class CanStateStore {
  private snapshot: CanPlaybackSnapshot = {
    phase: "loading",
    loaderCompleted: false,
    muted: false,
    progress: 0,
    error: null,
  };

  private listeners = new Set<Listener>();

  public getSnapshot = (): CanPlaybackSnapshot => this.snapshot;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  public setProgress(progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));
    if (Math.abs(clamped - this.snapshot.progress) < 0.005) return;
    this.snapshot = { ...this.snapshot, progress: clamped };
    this.emit();
  }

  public setError(error: string | null): void {
    this.snapshot = { ...this.snapshot, error };
    this.emit();
  }

  public markLoaded(): void {
    if (this.snapshot.loaderCompleted) return;
    this.snapshot = {
      ...this.snapshot,
      loaderCompleted: true,
      progress: 1,
      phase: this.snapshot.phase === "loading" ? "ready" : this.snapshot.phase,
      error: null,
    };
    this.emit();
  }

  public startOpening(): boolean {
    if (this.snapshot.phase !== "ready") return false;
    this.snapshot = { ...this.snapshot, phase: "opening" };
    this.emit();
    return true;
  }

  /** Triggered strictly AFTER pull-tab opening completes cleanly */
  public startJourney(): boolean {
    if (this.snapshot.phase !== "opening") return false;
    this.snapshot = { ...this.snapshot, phase: "journey" };
    this.emit();
    return true;
  }

  public enterSunflowerUniverse(): void {
    if (this.snapshot.phase === "sunflower") return;
    this.snapshot = { ...this.snapshot, phase: "sunflower" };
    this.emit();
  }

  public toggleMute(): boolean {
    const next = !this.snapshot.muted;
    this.snapshot = { ...this.snapshot, muted: next };
    this.emit();
    return next;
  }

  public restartExperience(): void {
    this.snapshot = {
      ...this.snapshot,
      phase: "ready",
      error: null,
    };
    this.emit();
  }
}

export const canStateStore = new CanStateStore();

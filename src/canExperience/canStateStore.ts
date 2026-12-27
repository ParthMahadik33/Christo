import { PHOTO_MEMORIES, VIDEO_MEMORIES } from "@/data/memories";
import { getMemoryFlowerById } from "@/data/memoryFlowers";
import type { FinalResponseChoiceId } from "@/data/finalQuestion";

export type CanExperiencePhase =
  | "loading"
  | "ready"
  | "opening"
  | "journey"
  | "field_entry"
  | "field_settled"
  | "sunflower"
  | "montage"
  | "montage_settled"
  | "letter"
  | "final_question"
  | "response";

export function isInSunflowerField(phase: CanExperiencePhase): boolean {
  return (
    phase === "field_entry" ||
    phase === "field_settled" ||
    phase === "sunflower" ||
    phase === "montage" ||
    phase === "montage_settled" ||
    phase === "letter" ||
    phase === "final_question" ||
    phase === "response"
  );
}

interface CanPlaybackSnapshot {
  phase: CanExperiencePhase;
  loaderCompleted: boolean;
  fieldEntryCompleted: boolean;
  montageCompleted: boolean;
  letterCompleted: boolean;
  /** Strictly local in-memory response choice — never persisted, tracked, or sent to any server */
  finalResponseId: FinalResponseChoiceId | null;
  /** Currently visited clearing index during sunflower field exploration (0..N-1) */
  currentStationIndex: number;
  /** Single active open video memory station ID (guarantees at most one video plays at a time) */
  activeVideoMemoryId: string | null;
  /** Single active open Polaroid photo memory ID */
  activePhotoMemoryId: string | null;
  /** Currently tapped/focused Memory Sunflower ID during the sunflower field walk */
  focusedMemoryFlowerId: string | null;
  /** Whether the visitor has manually paused the guided sunflower field walk */
  memoryWalkPaused: boolean;
  /** IDs of memory stations (video, photo, or memory flowers) already opened during this session */
  visitedMemoryIds: readonly string[];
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
    fieldEntryCompleted: false,
    montageCompleted: false,
    letterCompleted: false,
    finalResponseId: null,
    currentStationIndex: 0,
    activeVideoMemoryId: null,
    activePhotoMemoryId: null,
    focusedMemoryFlowerId: null,
    memoryWalkPaused: false,
    visitedMemoryIds: [],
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

  /** Triggered when the galaxy exit reaches the sunflower meadow threshold -> begins guided field walk */
  public enterSunflowerUniverse(): void {
    if (isInSunflowerField(this.snapshot.phase)) return;
    this.snapshot = { ...this.snapshot, phase: "field_entry" };
    this.emit();
  }

  /** Triggered once the guided walk smoothly settles inside the open clearing */
  public completeFieldEntry(): void {
    if (this.snapshot.phase !== "field_entry") return;
    this.snapshot = {
      ...this.snapshot,
      phase: "field_settled",
      fieldEntryCompleted: true,
    };
    this.emit();
  }

  /** Triggered when the visitor activates the settled Explore affordance */
  public beginFieldExploration(): void {
    if (this.snapshot.phase !== "field_settled") return;
    this.snapshot = {
      ...this.snapshot,
      phase: "sunflower",
      fieldEntryCompleted: true,
      currentStationIndex: 0,
      activeVideoMemoryId: null,
      activePhotoMemoryId: null,
      focusedMemoryFlowerId: null,
      memoryWalkPaused: false,
    };
    this.emit();
  }

  /** Pauses the guided walk and smoothly focuses on the tapped Memory Sunflower */
  public focusMemoryFlower(id: string): void {
    if (!getMemoryFlowerById(id)) return;
    const alreadyVisited = this.snapshot.visitedMemoryIds.includes(id);
    this.snapshot = {
      ...this.snapshot,
      phase: "sunflower",
      fieldEntryCompleted: true,
      focusedMemoryFlowerId: id,
      activeVideoMemoryId: null,
      activePhotoMemoryId: null,
      visitedMemoryIds: alreadyVisited
        ? this.snapshot.visitedMemoryIds
        : [...this.snapshot.visitedMemoryIds, id],
    };
    this.emit();
  }

  /** Returns smoothly from a focused Memory Sunflower back onto the guided walking path */
  public closeMemoryFlower(): void {
    if (this.snapshot.focusedMemoryFlowerId === null) return;
    this.snapshot = {
      ...this.snapshot,
      focusedMemoryFlowerId: null,
    };
    this.emit();
  }

  public setMemoryWalkPaused(paused: boolean): void {
    if (this.snapshot.memoryWalkPaused === paused) return;
    this.snapshot = {
      ...this.snapshot,
      memoryWalkPaused: paused,
    };
    this.emit();
  }

  /** Moves exploration focus to a specific clearing along the meadow route (closes any open media) */
  public setCurrentStationIndex(index: number): void {
    const clamped = Math.max(0, Math.min(VIDEO_MEMORIES.length - 1, index));
    if (
      this.snapshot.currentStationIndex === clamped &&
      this.snapshot.activeVideoMemoryId === null &&
      this.snapshot.activePhotoMemoryId === null
    ) {
      return;
    }
    this.snapshot = {
      ...this.snapshot,
      currentStationIndex: clamped,
      activeVideoMemoryId: null,
      activePhotoMemoryId: null,
    };
    this.emit();
  }

  /** Opens a specific video memory station (guarantees only one video station can ever be active) */
  public openVideoMemory(id: string): void {
    const idx = VIDEO_MEMORIES.findIndex((m) => m.id === id);
    if (idx === -1) return;
    const alreadyVisited = this.snapshot.visitedMemoryIds.includes(id);
    this.snapshot = {
      ...this.snapshot,
      phase: "sunflower",
      fieldEntryCompleted: true,
      currentStationIndex: idx,
      activeVideoMemoryId: id,
      activePhotoMemoryId: null,
      visitedMemoryIds: alreadyVisited
        ? this.snapshot.visitedMemoryIds
        : [...this.snapshot.visitedMemoryIds, id],
    };
    this.emit();
  }

  /** Closes the currently active video memory and returns cleanly to the clearing exploration state */
  public closeVideoMemory(): void {
    if (this.snapshot.activeVideoMemoryId === null) return;
    this.snapshot = {
      ...this.snapshot,
      activeVideoMemoryId: null,
    };
    this.emit();
  }

  /** Opens a Polaroid photo keepsake while preserving currentStationIndex so close restores exact state */
  public openPhotoMemory(id: string): void {
    const exists = PHOTO_MEMORIES.some((p) => p.id === id);
    if (!exists) return;
    const alreadyVisited = this.snapshot.visitedMemoryIds.includes(id);
    this.snapshot = {
      ...this.snapshot,
      phase: "sunflower",
      fieldEntryCompleted: true,
      activeVideoMemoryId: null,
      activePhotoMemoryId: id,
      visitedMemoryIds: alreadyVisited
        ? this.snapshot.visitedMemoryIds
        : [...this.snapshot.visitedMemoryIds, id],
    };
    this.emit();
  }

  /** Closes the Polaroid photo viewer and restores the exact clearing & camera state */
  public closePhotoMemory(): void {
    if (this.snapshot.activePhotoMemoryId === null) return;
    this.snapshot = {
      ...this.snapshot,
      activePhotoMemoryId: null,
    };
    this.emit();
  }

  /** Enters the choreographed Memory Montage after exploring the sunflower field */
  public startMontage(): void {
    if (
      this.snapshot.phase !== "sunflower" &&
      this.snapshot.phase !== "montage_settled"
    ) {
      return;
    }
    this.snapshot = {
      ...this.snapshot,
      phase: "montage",
      activeVideoMemoryId: null,
      activePhotoMemoryId: null,
      focusedMemoryFlowerId: null,
    };
    this.emit();
  }

  /** Marks the Memory Montage complete and holds the calm finale composition ready for the letter */
  public completeMontage(): void {
    if (this.snapshot.phase !== "montage") return;
    this.snapshot = {
      ...this.snapshot,
      phase: "montage_settled",
      montageCompleted: true,
    };
    this.emit();
  }

  /** Returns gently from montage back into sunflower field exploration at the preserved clearing */
  public returnToFieldFromMontage(): void {
    if (
      this.snapshot.phase !== "montage" &&
      this.snapshot.phase !== "montage_settled"
    ) {
      return;
    }
    this.snapshot = {
      ...this.snapshot,
      phase: "sunflower",
      activeVideoMemoryId: null,
      activePhotoMemoryId: null,
    };
    this.emit();
  }

  /** Transitions calmly from the settled montage into the Personal Letter clearing */
  public enterLetter(): void {
    if (
      this.snapshot.phase !== "montage_settled" &&
      this.snapshot.phase !== "montage" &&
      this.snapshot.phase !== "final_question"
    ) {
      return;
    }
    this.snapshot = {
      ...this.snapshot,
      phase: "letter",
      montageCompleted: true,
      activeVideoMemoryId: null,
      activePhotoMemoryId: null,
    };
    this.emit();
  }

  /** Triggered when the visitor taps Continue after reading the letter -> enters Final Question */
  public completeLetter(): void {
    if (this.snapshot.phase !== "letter") return;
    this.snapshot = {
      ...this.snapshot,
      phase: "final_question",
      letterCompleted: true,
    };
    this.emit();
  }

  /** Records the visitor's response strictly locally in page memory (no storage or network calls) */
  public selectFinalResponse(choiceId: FinalResponseChoiceId): void {
    if (this.snapshot.phase !== "final_question") return;
    this.snapshot = {
      ...this.snapshot,
      phase: "response",
      finalResponseId: choiceId,
    };
    this.emit();
  }

  /** Returns gently from the letter back to the settled montage finale */
  public returnToMontageFromLetter(): void {
    if (this.snapshot.phase !== "letter") {
      return;
    }
    this.snapshot = {
      ...this.snapshot,
      phase: "montage_settled",
    };
    this.emit();
  }

  /** Returns gently from the unanswered final question back to the letter */
  public returnToLetterFromQuestion(): void {
    if (this.snapshot.phase !== "final_question") return;
    this.snapshot = {
      ...this.snapshot,
      phase: "letter",
    };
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
      fieldEntryCompleted: false,
      montageCompleted: false,
      letterCompleted: false,
      finalResponseId: null,
      currentStationIndex: 0,
      activeVideoMemoryId: null,
      activePhotoMemoryId: null,
      focusedMemoryFlowerId: null,
      memoryWalkPaused: false,
      visitedMemoryIds: [],
      error: null,
    };
    this.emit();
  }
}

export const canStateStore = new CanStateStore();

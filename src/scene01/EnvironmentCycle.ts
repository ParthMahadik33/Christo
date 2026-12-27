import * as THREE from "three";
import { SCENE_01_CONFIG, type EnvironmentKeyframe } from "@/config/scene01Config";

export interface InterpolatedEnvironment {
  /** Progress in [0, 1) */
  progress: number;
  /** Elapsed time in seconds on the shared continuous clock */
  elapsedSeconds: number;
  phaseLabel: string;
  skyZenith: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  skyGlow: THREE.Color;
  fogColor: THREE.Color;
  fogNear: number;
  fogFar: number;
  sunDirection: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunDiscOpacity: number;
  moonDirection: THREE.Vector3;
  moonColor: THREE.Color;
  moonIntensity: number;
  moonVisibility: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
  translucencyStrength: number;
  cloudColor: THREE.Color;
  cloudShadowColor: THREE.Color;
  cloudRimColor: THREE.Color;
  cloudOpacity: number;
  starVisibility: number;
  fireflyVisibility: number;
  pollenVisibility: number;
  exposure: number;
  /** DOM overlay styling tokens */
  titleColor: THREE.Color;
  titleGlowColor: THREE.Color;
  titleGlowAlpha: number;
  buttonBg: THREE.Color;
  buttonBgAlpha: number;
  buttonText: THREE.Color;
  buttonBorder: THREE.Color;
  buttonBorderAlpha: number;
}

interface ParsedKeyframe extends EnvironmentKeyframe {
  cSkyZenith: THREE.Color;
  cSkyMid: THREE.Color;
  cSkyHorizon: THREE.Color;
  cSkyGlow: THREE.Color;
  cFogColor: THREE.Color;
  cSunColor: THREE.Color;
  cMoonColor: THREE.Color;
  cHemiSkyColor: THREE.Color;
  cHemiGroundColor: THREE.Color;
  cFillColor: THREE.Color;
  cCloudColor: THREE.Color;
  cCloudShadowColor: THREE.Color;
  cCloudRimColor: THREE.Color;
  cTitleColor: THREE.Color;
  cTitleGlowColor: THREE.Color;
  cButtonBg: THREE.Color;
  cButtonText: THREE.Color;
  cButtonBorder: THREE.Color;
}

const PARSED_KEYFRAMES: ParsedKeyframe[] = SCENE_01_CONFIG.keyframes.map((kf) => ({
  ...kf,
  cSkyZenith: new THREE.Color(kf.skyZenith),
  cSkyMid: new THREE.Color(kf.skyMid),
  cSkyHorizon: new THREE.Color(kf.skyHorizon),
  cSkyGlow: new THREE.Color(kf.skyGlow),
  cFogColor: new THREE.Color(kf.fogColor),
  cSunColor: new THREE.Color(kf.sunColor),
  cMoonColor: new THREE.Color(kf.moonColor),
  cHemiSkyColor: new THREE.Color(kf.hemiSkyColor),
  cHemiGroundColor: new THREE.Color(kf.hemiGroundColor),
  cFillColor: new THREE.Color(kf.fillColor),
  cCloudColor: new THREE.Color(kf.cloudColor),
  cCloudShadowColor: new THREE.Color(kf.cloudShadowColor),
  cCloudRimColor: new THREE.Color(kf.cloudRimColor),
  cTitleColor: new THREE.Color(kf.titleColor),
  cTitleGlowColor: new THREE.Color(kf.titleGlowColor),
  cButtonBg: new THREE.Color(kf.buttonBg),
  cButtonText: new THREE.Color(kf.buttonText),
  cButtonBorder: new THREE.Color(kf.buttonBorder),
}));

/** Smooth cosine easing between adjacent keyframes (C1 continuous across segment boundaries) */
function smoothStepCosine(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function setDirectionFromAltAz(out: THREE.Vector3, elevationDeg: number, azimuthDeg: number): void {
  const elev = degToRad(elevationDeg);
  const az = degToRad(azimuthDeg);
  const cosE = Math.cos(elev);
  // Looking toward -Z; azimuth=0 is straight ahead (-Z), negative is left (-X), positive is right (+X)
  out.set(Math.sin(az) * cosE, Math.sin(elev), -Math.cos(az) * cosE).normalize();
}

export function createInterpolatedEnvironment(): InterpolatedEnvironment {
  return {
    progress: 0,
    elapsedSeconds: 0,
    phaseLabel: "Dawn",
    skyZenith: new THREE.Color(),
    skyMid: new THREE.Color(),
    skyHorizon: new THREE.Color(),
    skyGlow: new THREE.Color(),
    fogColor: new THREE.Color(),
    fogNear: 12,
    fogFar: 62,
    sunDirection: new THREE.Vector3(0, 0.2, -1),
    sunColor: new THREE.Color(),
    sunIntensity: 2,
    sunDiscOpacity: 1,
    moonDirection: new THREE.Vector3(0, 0.3, -1),
    moonColor: new THREE.Color(),
    moonIntensity: 0,
    moonVisibility: 0,
    hemiSkyColor: new THREE.Color(),
    hemiGroundColor: new THREE.Color(),
    hemiIntensity: 1,
    fillColor: new THREE.Color(),
    fillIntensity: 0.6,
    translucencyStrength: 0.8,
    cloudColor: new THREE.Color(),
    cloudShadowColor: new THREE.Color(),
    cloudRimColor: new THREE.Color(),
    cloudOpacity: 0.7,
    starVisibility: 0,
    fireflyVisibility: 0,
    pollenVisibility: 0.5,
    exposure: 1,
    titleColor: new THREE.Color(),
    titleGlowColor: new THREE.Color(),
    titleGlowAlpha: 0.5,
    buttonBg: new THREE.Color(),
    buttonBgAlpha: 0.85,
    buttonText: new THREE.Color(),
    buttonBorder: new THREE.Color(),
    buttonBorderAlpha: 0.25,
  };
}

/**
 * Evaluates the circular 120-second day/night cycle into `out` without allocations.
 * Progress wraps cleanly modulo 1.0 so t=0 and t=1 evaluate to the exact same Dawn state.
 */
export function evaluateEnvironmentCycle(
  elapsedSeconds: number,
  cycleDurationSeconds: number,
  out: InterpolatedEnvironment
): InterpolatedEnvironment {
  const duration = Math.max(1, cycleDurationSeconds);
  const rawProgress = (elapsedSeconds % duration) / duration;
  const progress = rawProgress < 0 ? rawProgress + 1 : rawProgress;

  const frames = PARSED_KEYFRAMES;
  const count = frames.length;

  let idxA = count - 1;
  let idxB = 0;
  let spanStart = frames[idxA].t;
  let spanEnd = 1.0;

  for (let i = 0; i < count; i++) {
    const nextIdx = (i + 1) % count;
    const t0 = frames[i].t;
    const t1 = nextIdx === 0 ? 1.0 : frames[nextIdx].t;
    if (progress >= t0 && progress < t1) {
      idxA = i;
      idxB = nextIdx;
      spanStart = t0;
      spanEnd = t1;
      break;
    }
  }

  const a = frames[idxA];
  const b = frames[idxB];
  const localT = spanEnd > spanStart ? (progress - spanStart) / (spanEnd - spanStart) : 0;
  const k = smoothStepCosine(localT);

  out.progress = progress;
  out.elapsedSeconds = elapsedSeconds;
  out.phaseLabel = localT < 0.5 ? a.label : b.label;

  out.skyZenith.copy(a.cSkyZenith).lerp(b.cSkyZenith, k);
  out.skyMid.copy(a.cSkyMid).lerp(b.cSkyMid, k);
  out.skyHorizon.copy(a.cSkyHorizon).lerp(b.cSkyHorizon, k);
  out.skyGlow.copy(a.cSkyGlow).lerp(b.cSkyGlow, k);

  out.fogColor.copy(a.cFogColor).lerp(b.cFogColor, k);
  out.fogNear = lerpNum(a.fogNear, b.fogNear, k);
  out.fogFar = lerpNum(a.fogFar, b.fogFar, k);

  // Shortest-angle azimuth interpolation so sun/moon never snap across the sky
  let dSunAz = b.sunAzimuthDeg - a.sunAzimuthDeg;
  if (dSunAz > 180) dSunAz -= 360;
  if (dSunAz < -180) dSunAz += 360;
  const sunElev = lerpNum(a.sunElevationDeg, b.sunElevationDeg, k);
  const sunAz = a.sunAzimuthDeg + dSunAz * k;
  setDirectionFromAltAz(out.sunDirection, sunElev, sunAz);

  out.sunColor.copy(a.cSunColor).lerp(b.cSunColor, k);
  out.sunIntensity = lerpNum(a.sunIntensity, b.sunIntensity, k);
  out.sunDiscOpacity = lerpNum(a.sunDiscOpacity, b.sunDiscOpacity, k);

  let dMoonAz = b.moonAzimuthDeg - a.moonAzimuthDeg;
  if (dMoonAz > 180) dMoonAz -= 360;
  if (dMoonAz < -180) dMoonAz += 360;
  const moonElev = lerpNum(a.moonElevationDeg, b.moonElevationDeg, k);
  const moonAz = a.moonAzimuthDeg + dMoonAz * k;
  setDirectionFromAltAz(out.moonDirection, moonElev, moonAz);

  out.moonColor.copy(a.cMoonColor).lerp(b.cMoonColor, k);
  out.moonIntensity = lerpNum(a.moonIntensity, b.moonIntensity, k);
  out.moonVisibility = lerpNum(a.moonVisibility, b.moonVisibility, k);

  out.hemiSkyColor.copy(a.cHemiSkyColor).lerp(b.cHemiSkyColor, k);
  out.hemiGroundColor.copy(a.cHemiGroundColor).lerp(b.cHemiGroundColor, k);
  out.hemiIntensity = lerpNum(a.hemiIntensity, b.hemiIntensity, k);

  out.fillColor.copy(a.cFillColor).lerp(b.cFillColor, k);
  out.fillIntensity = lerpNum(a.fillIntensity, b.fillIntensity, k);

  out.translucencyStrength = lerpNum(a.translucencyStrength, b.translucencyStrength, k);

  out.cloudColor.copy(a.cCloudColor).lerp(b.cCloudColor, k);
  out.cloudShadowColor.copy(a.cCloudShadowColor).lerp(b.cCloudShadowColor, k);
  out.cloudRimColor.copy(a.cCloudRimColor).lerp(b.cCloudRimColor, k);
  out.cloudOpacity = lerpNum(a.cloudOpacity, b.cloudOpacity, k);

  out.starVisibility = lerpNum(a.starVisibility, b.starVisibility, k);
  out.fireflyVisibility = lerpNum(a.fireflyVisibility, b.fireflyVisibility, k);
  out.pollenVisibility = lerpNum(a.pollenVisibility, b.pollenVisibility, k);
  out.exposure = lerpNum(a.exposure, b.exposure, k);

  out.titleColor.copy(a.cTitleColor).lerp(b.cTitleColor, k);
  out.titleGlowColor.copy(a.cTitleGlowColor).lerp(b.cTitleGlowColor, k);
  out.titleGlowAlpha = lerpNum(a.titleGlowAlpha, b.titleGlowAlpha, k);
  out.buttonBg.copy(a.cButtonBg).lerp(b.cButtonBg, k);
  out.buttonBgAlpha = lerpNum(a.buttonBgAlpha, b.buttonBgAlpha, k);
  out.buttonText.copy(a.cButtonText).lerp(b.cButtonText, k);
  out.buttonBorder.copy(a.cButtonBorder).lerp(b.cButtonBorder, k);
  out.buttonBorderAlpha = lerpNum(a.buttonBorderAlpha, b.buttonBorderAlpha, k);

  return out;
}

/**
 * Single module-scoped shared clock so the 120-second cycle NEVER restarts on React re-renders
 * and pauses cleanly when document.visibilityState === "hidden".
 */
class SharedSceneClock {
  private elapsedSeconds = 0;
  private lastNowMs: number | null = null;
  private paused = false;
  private goldenHourLocked = false;
  private speedMultiplier = 1;
  private initializedFromUrl = false;
  public readonly state: InterpolatedEnvironment = createInterpolatedEnvironment();

  constructor() {
    evaluateEnvironmentCycle(0, SCENE_01_CONFIG.cycleDurationSeconds, this.state);
  }

  private maybeApplyDevUrlParams(): void {
    if (this.initializedFromUrl || typeof window === "undefined") return;
    this.initializedFromUrl = true;
    const params = new URLSearchParams(window.location.search);
    const startSec = params.get("t");
    if (startSec !== null) {
      const parsed = Number(startSec);
      if (Number.isFinite(parsed) && parsed >= 0) {
        this.elapsedSeconds = parsed;
      }
    }
    const speed = params.get("speed");
    if (speed !== null) {
      const parsed = Number(speed);
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 30) {
        this.speedMultiplier = parsed;
      }
    }
    evaluateEnvironmentCycle(
      this.elapsedSeconds,
      SCENE_01_CONFIG.cycleDurationSeconds,
      this.state
    );
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.lastNowMs = null;
    } else if (typeof performance !== "undefined") {
      this.lastNowMs = performance.now();
    }
  }

  /** Gently settles and holds the existing cycle at warm Golden Hour (t = 0.60) for the Final Question */
  public setGoldenHourLock(locked: boolean): void {
    this.goldenHourLocked = locked;
  }

  public tick(nowMs: number, reducedMotion: boolean): InterpolatedEnvironment {
    this.maybeApplyDevUrlParams();
    if (this.paused) {
      return this.state;
    }
    if (this.lastNowMs === null) {
      this.lastNowMs = nowMs;
      return this.state;
    }
    // Clamp delta to avoid sudden jumps after background tab throttle
    const rawDeltaSec = Math.min(0.1, Math.max(0, (nowMs - this.lastNowMs) / 1000));
    this.lastNowMs = nowMs;

    if (this.goldenHourLocked) {
      const duration = SCENE_01_CONFIG.cycleDurationSeconds;
      const targetSec = duration * 0.6; // Exact approved Golden Hour keyframe
      const curMod = ((this.elapsedSeconds % duration) + duration) % duration;
      let diff = targetSec - curMod;
      if (diff > duration * 0.5) diff -= duration;
      if (diff < -duration * 0.5) diff += duration;
      const k = 1 - Math.exp(-rawDeltaSec * (reducedMotion ? 8 : 2.6));
      this.elapsedSeconds += diff * k;
    } else {
      const motionFactor = reducedMotion ? 0.25 : 1.0;
      this.elapsedSeconds += rawDeltaSec * this.speedMultiplier * motionFactor;
    }

    return evaluateEnvironmentCycle(
      this.elapsedSeconds,
      SCENE_01_CONFIG.cycleDurationSeconds,
      this.state
    );
  }

  public getElapsedSeconds(): number {
    this.maybeApplyDevUrlParams();
    return this.elapsedSeconds;
  }
}

export const sharedSceneClock = new SharedSceneClock();

/** Formats a THREE.Color + alpha into an rgba(...) string for direct DOM style updates */
export function colorToRgba(c: THREE.Color, alpha: number): string {
  const r = Math.round(Math.max(0, Math.min(1, c.r)) * 255);
  const g = Math.round(Math.max(0, Math.min(1, c.g)) * 255);
  const b = Math.round(Math.max(0, Math.min(1, c.b)) * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

export function colorToRgb(c: THREE.Color): string {
  const r = Math.round(Math.max(0, Math.min(1, c.r)) * 255);
  const g = Math.round(Math.max(0, Math.min(1, c.g)) * 255);
  const b = Math.round(Math.max(0, Math.min(1, c.b)) * 255);
  return `rgb(${r}, ${g}, ${b})`;
}

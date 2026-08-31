export interface BlinkDetectorState {
  count: number;
  eyesClosed: boolean;
  lastBlinkAt: number;
  openEyeAspectRatio: number | null;
  openLeftEyeAspectRatio: number | null;
  openRightEyeAspectRatio: number | null;
  /** Typical blink-blendshape level while eyes are open (usually near 0). */
  openBlendBaseline: number | null;
  /** Rolling peak openness used to catch micro-blinks on noisy cameras. */
  recentOpenPeak: number;
  framesSincePeak: number;
  countedThisClosure: boolean;
}

export interface BlinkFrame {
  leftBlendshape: number;
  rightBlendshape: number;
  eyeAspectRatio: number;
  leftEyeAspectRatio?: number;
  rightEyeAspectRatio?: number;
  /** False when head angle/perspective makes eyelid geometry unreliable. */
  trackingReliable?: boolean;
  timestamp: number;
}

export interface BlinkUpdate {
  count: number;
  detected: boolean;
  eyesClosed: boolean;
}

/** Minimum gap between counted blinks (ms). */
const BLINK_REFRACTORY_MS = 110;
/** Soft absolute close — tuned for soft/webcam blendshapes. */
const ABS_CLOSE_BLEND = 0.30;
const ABS_CLOSE_BLEND_STRONG_EYE = 0.38;
/** Relative rise from open blend baseline (bad cameras rarely reach 0.5+). */
const REL_BLEND_RISE = 0.14;
const REL_EAR_CLOSE = 0.74;
const REL_EAR_OPEN = 0.82;
const ABS_OPEN_BLEND = 0.20;
/** Micro-blink: openness falls this far from a recent peak. */
const VALLEY_DROP = 0.18;

export function createBlinkDetectorState(): BlinkDetectorState {
  return {
    count: 0,
    eyesClosed: false,
    lastBlinkAt: 0,
    openEyeAspectRatio: null,
    openLeftEyeAspectRatio: null,
    openRightEyeAspectRatio: null,
    openBlendBaseline: null,
    recentOpenPeak: 1,
    framesSincePeak: 0,
    countedThisClosure: false,
  };
}

/**
 * Adaptive blink detector for low-quality webcams.
 * Uses blendshapes, eye-aspect-ratio vs open baseline, per-eye peaks, and
 * short valley detection so partial/fast blinks still count once per closure.
 */
export function updateBlinkDetector(state: BlinkDetectorState, frame: BlinkFrame): BlinkUpdate {
  // A profile view can visually squash one eye and spike MediaPipe's blink
  // blendshape. Do not let those frames alter calibration or create a blink.
  if (frame.trackingReliable === false) {
    state.eyesClosed = false;
    state.countedThisClosure = false;
    state.recentOpenPeak = 1;
    state.framesSincePeak = 0;
    return { count: state.count, detected: false, eyesClosed: false };
  }

  const left = clamp01(frame.leftBlendshape);
  const right = clamp01(frame.rightBlendshape);
  const blendStrength = (left + right) / 2;
  const maxEye = Math.max(left, right);
  const minEye = Math.min(left, right);
  const blendSymmetry = minEye / Math.max(maxEye, 0.0001);
  const ear = Number.isFinite(frame.eyeAspectRatio) ? Math.max(0, frame.eyeAspectRatio) : 0;
  const leftEar = validAspectRatio(frame.leftEyeAspectRatio) ?? ear;
  const rightEar = validAspectRatio(frame.rightEyeAspectRatio) ?? ear;

  if (!state.eyesClosed && blendStrength < 0.18 && ear > 0) {
    state.openEyeAspectRatio = ema(state.openEyeAspectRatio, ear, 0.08);
    state.openLeftEyeAspectRatio = ema(state.openLeftEyeAspectRatio, leftEar, 0.08);
    state.openRightEyeAspectRatio = ema(state.openRightEyeAspectRatio, rightEar, 0.08);
    state.openBlendBaseline = ema(state.openBlendBaseline, blendStrength, 0.08);
  }

  const earRatio = state.openEyeAspectRatio && state.openEyeAspectRatio > 1e-5
    ? ear / state.openEyeAspectRatio
    : 1;
  const leftEarRatio = ratioToBaseline(leftEar, state.openLeftEyeAspectRatio);
  const rightEarRatio = ratioToBaseline(rightEar, state.openRightEyeAspectRatio);
  const bothEyesCompressed = leftEarRatio <= REL_EAR_CLOSE && rightEarRatio <= REL_EAR_CLOSE;
  const blendBaseline = state.openBlendBaseline ?? 0.05;
  const balancedBlendClosure = minEye >= 0.10 && blendSymmetry >= 0.45;
  const openness = clamp01((1 - blendStrength) * 0.55 + clamp01(earRatio) * 0.45);

  if (openness >= state.recentOpenPeak || state.framesSincePeak > 12) {
    state.recentOpenPeak = openness;
    state.framesSincePeak = 0;
  } else {
    state.framesSincePeak += 1;
  }

  const closedByAbsolute =
    (blendStrength >= ABS_CLOSE_BLEND && (balancedBlendClosure || bothEyesCompressed))
    || (maxEye >= ABS_CLOSE_BLEND_STRONG_EYE && minEye >= 0.12 && bothEyesCompressed);
  const closedByRelativeBlend =
    blendStrength >= blendBaseline + REL_BLEND_RISE
    && blendStrength >= 0.12
    && (
      (balancedBlendClosure && minEye >= Math.max(0.08, blendBaseline + 0.04))
      || bothEyesCompressed
    );
  const closedByEar =
    state.openLeftEyeAspectRatio !== null
    && state.openRightEyeAspectRatio !== null
    && bothEyesCompressed;
  const closedByValley =
    !state.eyesClosed
    && state.framesSincePeak > 0
    && state.framesSincePeak <= 10
    && state.recentOpenPeak - openness >= VALLEY_DROP
    && openness <= 0.82
    && bothEyesCompressed;

  const shouldClose =
    closedByAbsolute
    || closedByRelativeBlend
    || closedByEar
    || closedByValley;

  const shouldOpen =
    blendStrength <= Math.max(ABS_OPEN_BLEND, blendBaseline + 0.06)
    && (
      state.openEyeAspectRatio === null
      || (leftEarRatio >= REL_EAR_OPEN && rightEarRatio >= REL_EAR_OPEN)
    );

  let detected = false;

  if (!state.eyesClosed && shouldClose) {
    state.eyesClosed = true;
    state.countedThisClosure = false;
    if (frame.timestamp - state.lastBlinkAt >= BLINK_REFRACTORY_MS) {
      state.count += 1;
      state.lastBlinkAt = frame.timestamp;
      state.countedThisClosure = true;
      detected = true;
    }
  } else if (state.eyesClosed && shouldOpen) {
    state.eyesClosed = false;
    state.recentOpenPeak = openness;
    state.framesSincePeak = 0;
    state.countedThisClosure = false;
  }

  return { count: state.count, detected, eyesClosed: state.eyesClosed };
}

function ema(previous: number | null, sample: number, alpha: number): number {
  if (previous === null || !Number.isFinite(previous)) return sample;
  return previous * (1 - alpha) + sample * alpha;
}

function validAspectRatio(value: number | undefined): number | null {
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : null;
}

function ratioToBaseline(value: number, baseline: number | null): number {
  return baseline !== null && baseline > 1e-5 ? value / baseline : 1;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

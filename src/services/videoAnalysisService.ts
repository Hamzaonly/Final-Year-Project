import {
  FaceLandmarker,
  FilesetResolver,
  type Category,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import { createBlinkDetectorState, updateBlinkDetector } from '@/src/services/blinkDetectionService';

export interface FaceAnalysisResult {
  dominantEmotion: string;
  emotionBreakdown: Record<string, number>;
  confidenceScore: number;
  attentionLevel: number;
  eyeContactScore: number;
  headPoseScore: number;
  mouthOpenness: number;
  blinkCount: number;
  blinkDetected: boolean;
  eyesClosed: boolean;
  faceDetected: boolean;
}

interface TrackingState {
  smoothedAttention: number | null;
  smoothedConfidence: number | null;
  smoothedEyeContact: number | null;
  smoothedHeadPose: number | null;
  expressionHistory: string[];
}

const MODEL_PATH = `${import.meta.env.BASE_URL}models/face_landmarker.task`;
const WASM_PATH = `${import.meta.env.BASE_URL}models/wasm`;
const EXPRESSION_WINDOW = 12;
/** Minimum gap between MediaPipe VIDEO-mode calls (ms). */
const MIN_FRAME_GAP_MS = 33;

let faceLandmarker: FaceLandmarker | null = null;
let loadPromise: Promise<void> | null = null;
let lastInferenceAt = 0;
let lastMediaPipeTimestamp = -1;

const tracking: TrackingState = {
  smoothedAttention: null,
  smoothedConfidence: null,
  smoothedEyeContact: null,
  smoothedHeadPose: null,
  expressionHistory: [],
};
let blinkDetector = createBlinkDetectorState();

/** Loads the local MediaPipe Face Landmarker model and its local WASM runtime. */
export function loadFaceAnalysisModels(): Promise<void> {
  if (faceLandmarker) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
    // Slightly lower confidence helps dim / soft webcams keep a lock on the face.
    const options = {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' as const },
      runningMode: 'VIDEO' as const,
      numFaces: 1,
      minFaceDetectionConfidence: 0.4,
      minFacePresenceConfidence: 0.4,
      minTrackingConfidence: 0.4,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: false,
    };

    try {
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, options);
    } catch (gpuError) {
      console.warn('GPU face analysis unavailable; using CPU inference.', gpuError);
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        ...options,
        baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
      });
    }
  })().catch((error) => {
    loadPromise = null;
    throw error;
  });

  return loadPromise;
}

export function resetFaceAnalysisSession(): void {
  blinkDetector = createBlinkDetectorState();
  tracking.smoothedAttention = null;
  tracking.smoothedConfidence = null;
  tracking.smoothedEyeContact = null;
  tracking.smoothedHeadPose = null;
  tracking.expressionHistory = [];
  lastInferenceAt = 0;
  lastMediaPipeTimestamp = -1;
}

/**
 * Analyzes one camera frame with MediaPipe's 478 facial landmarks and
 * blendshapes. Scores describe observable behavior, not a psychological
 * diagnosis: gaze alignment, head alignment, eye state, and expression.
 */
export async function analyzeVideoFrame(video: HTMLVideoElement): Promise<FaceAnalysisResult> {
  if (!faceLandmarker || !isVideoReady(video)) return createEmptyResult();

  const now = performance.now();
  // Rate-limit by wall clock instead of video.currentTime — live MediaStreams
  // often reuse the same currentTime across ticks and would skip blink frames.
  if (now - lastInferenceAt < MIN_FRAME_GAP_MS) {
    return createEmptyResult(false);
  }
  lastInferenceAt = now;

  try {
    // MediaPipe VIDEO mode requires strictly increasing timestamps.
    const timestamp = now <= lastMediaPipeTimestamp ? lastMediaPipeTimestamp + 1 : now;
    lastMediaPipeTimestamp = timestamp;

    const result = faceLandmarker.detectForVideo(video, timestamp);
    const landmarks = result.faceLandmarks[0];
    const categories = result.faceBlendshapes[0]?.categories ?? [];
    if (!landmarks || landmarks.length < 478) return createEmptyResult(false);

    const shapes = Object.fromEntries(categories.map((category) => [category.categoryName, category.score]));
    const blinkLeft = score(shapes, 'eyeBlinkLeft');
    const blinkRight = score(shapes, 'eyeBlinkRight');
    const eyeAspectRatios = calculateEyeAspectRatios(landmarks);
    const blink = updateBlinkDetector(blinkDetector, {
      leftBlendshape: blinkLeft,
      rightBlendshape: blinkRight,
      eyeAspectRatio: eyeAspectRatios.average,
      leftEyeAspectRatio: eyeAspectRatios.left,
      rightEyeAspectRatio: eyeAspectRatios.right,
      trackingReliable: isBlinkTrackingReliable(landmarks),
      timestamp: now,
    });

    const eyeContactRaw = calculateEyeContact(landmarks, blink.eyesClosed);
    const headPoseRaw = calculateHeadPose(landmarks);
    const mouthOpenness = calculateMouthOpenness(landmarks, shapes);
    const expression = classifyExpression(categories);
    tracking.expressionHistory.push(expression.label);
    if (tracking.expressionHistory.length > EXPRESSION_WINDOW) tracking.expressionHistory.shift();

    const dominantEmotion = mode(tracking.expressionHistory) ?? expression.label;
    const eyeOpenScore = blink.eyesClosed ? 20 : 100;
    const attentionRaw = blink.eyesClosed
      ? Math.min(35, eyeContactRaw * 0.65 + headPoseRaw * 0.35)
      : eyeContactRaw * 0.7 + headPoseRaw * 0.3;
    const confidenceRaw =
      eyeContactRaw * 0.42 +
      headPoseRaw * 0.28 +
      expression.composure * 0.18 +
      eyeOpenScore * 0.12;

    // Slightly faster EMA so attention/eye-contact stay responsive on noisy cams.
    const eyeContactScore = smooth('smoothedEyeContact', eyeContactRaw, 0.34);
    const headPoseScore = smooth('smoothedHeadPose', headPoseRaw, 0.34);
    const attentionLevel = smooth('smoothedAttention', attentionRaw, 0.34);
    const confidenceScore = smooth('smoothedConfidence', confidenceRaw, 0.3);

    return {
      dominantEmotion,
      emotionBreakdown: expression.breakdown,
      confidenceScore,
      attentionLevel,
      eyeContactScore,
      headPoseScore,
      mouthOpenness,
      blinkCount: blink.count,
      blinkDetected: blink.detected,
      eyesClosed: blink.eyesClosed,
      faceDetected: true,
    };
  } catch (error) {
    console.warn('Face Landmarker frame analysis failed:', error);
    return createEmptyResult();
  }
}

function isVideoReady(video: HTMLVideoElement | null): video is HTMLVideoElement {
  return Boolean(video && !video.paused && !video.ended && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA);
}

function score(shapes: Record<string, number>, name: string): number {
  return shapes[name] ?? 0;
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

function distance(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function projectedRatio(point: NormalizedLandmark, start: NormalizedLandmark, end: NormalizedLandmark): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared < 1e-8) return 0.5;
  return ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared;
}

function calculateEyeContact(landmarks: NormalizedLandmark[], eyesClosed: boolean): number {
  if (eyesClosed) return 20;

  // Prefer iris centers; fall back to eyelid midpoints when iris tracking is soft.
  const rightIris = landmarks[468];
  const leftIris = landmarks[473];
  const rightFallback = midpoint(landmarks[159], landmarks[145]);
  const leftFallback = midpoint(landmarks[386], landmarks[374]);

  const rightPoint = isUsableIris(rightIris) ? rightIris : rightFallback;
  const leftPoint = isUsableIris(leftIris) ? leftIris : leftFallback;

  const rightHorizontal = projectedRatio(rightPoint, landmarks[33], landmarks[133]);
  const leftHorizontal = projectedRatio(leftPoint, landmarks[362], landmarks[263]);
  const rightVertical = projectedRatio(rightPoint, landmarks[159], landmarks[145]);
  const leftVertical = projectedRatio(leftPoint, landmarks[386], landmarks[374]);

  const horizontalDeviation = (Math.abs(rightHorizontal - 0.5) + Math.abs(leftHorizontal - 0.5)) / 2;
  const verticalDeviation = (Math.abs(rightVertical - 0.5) + Math.abs(leftVertical - 0.5)) / 2;
  // Slightly more tolerant of webcam distortion / off-axis seating.
  const horizontalScore = 100 - horizontalDeviation * 240;
  const verticalScore = 100 - verticalDeviation * 180;
  return clamp(horizontalScore * 0.7 + verticalScore * 0.3);
}

/**
 * Eye aspect ratio with extra lid pairs so small blinks still move the metric
 * on soft / low-resolution faces.
 */
function calculateEyeAspectRatios(landmarks: NormalizedLandmark[]): {
  left: number;
  right: number;
  average: number;
} {
  const rightWidth = Math.max(distance(landmarks[33], landmarks[133]), 0.0001);
  const leftWidth = Math.max(distance(landmarks[263], landmarks[362]), 0.0001);

  // Use vertically corresponding points on each lid. The previous final pair
  // crossed diagonally toward the eye corner and barely moved during a blink.
  const rightOpening = (
    distance(landmarks[160], landmarks[144]) +
    distance(landmarks[159], landmarks[145]) +
    distance(landmarks[158], landmarks[153]) +
    distance(landmarks[157], landmarks[154])
  ) / (4 * rightWidth);

  const leftOpening = (
    distance(landmarks[385], landmarks[380]) +
    distance(landmarks[386], landmarks[374]) +
    distance(landmarks[387], landmarks[373]) +
    distance(landmarks[388], landmarks[390])
  ) / (4 * leftWidth);

  return {
    left: leftOpening,
    right: rightOpening,
    average: (rightOpening + leftOpening) / 2,
  };
}

/** Reject profile/poor-perspective frames before they can look like a blink. */
function isBlinkTrackingReliable(landmarks: NormalizedLandmark[]): boolean {
  const leftFace = landmarks[234];
  const rightFace = landmarks[454];
  const nose = landmarks[1];
  const rightOuterEye = landmarks[33];
  const rightInnerEye = landmarks[133];
  const leftInnerEye = landmarks[362];
  const leftOuterEye = landmarks[263];
  const faceWidth = distance(leftFace, rightFace);
  const faceHeight = distance(landmarks[10], landmarks[152]);

  // Very small faces do not contain enough pixels for a dependable eyelid
  // measurement, even if the face model still returns landmarks.
  if (faceWidth < 0.08 || faceHeight < 0.10) return false;

  const eyeMidX = (rightOuterEye.x + leftOuterEye.x) / 2;
  const yawDeviation = Math.abs(nose.x - eyeMidX) / Math.max(faceWidth, 0.001);
  if (yawDeviation > 0.105) return false;

  const rightEyeWidth = distance(rightOuterEye, rightInnerEye);
  const leftEyeWidth = distance(leftInnerEye, leftOuterEye);
  const eyeWidthSymmetry = Math.min(rightEyeWidth, leftEyeWidth)
    / Math.max(rightEyeWidth, leftEyeWidth, 0.0001);
  if (eyeWidthSymmetry < 0.52) return false;

  const rollDegrees = Math.abs(
    Math.atan2(leftOuterEye.y - rightOuterEye.y, leftOuterEye.x - rightOuterEye.x) * 180 / Math.PI,
  );
  return rollDegrees <= 24;
}

function midpoint(a: NormalizedLandmark, b: NormalizedLandmark): NormalizedLandmark {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: ((a.z ?? 0) + (b.z ?? 0)) / 2,
    visibility: ((a.visibility ?? 1) + (b.visibility ?? 1)) / 2,
  };
}

function isUsableIris(point: NormalizedLandmark | undefined): point is NormalizedLandmark {
  if (!point) return false;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  // Reject obviously invalid / unset iris points on weak detections.
  return point.x > 0.02 && point.x < 0.98 && point.y > 0.02 && point.y < 0.98;
}

/** Mouth aperture from lip landmarks + jaw blendshape (0–100). Used for speech–face sync. */
function calculateMouthOpenness(
  landmarks: NormalizedLandmark[],
  shapes: Record<string, number>,
): number {
  const faceHeight = Math.max(distance(landmarks[10], landmarks[152]), 0.001);
  const lipGap = distance(landmarks[13], landmarks[14]) / faceHeight;
  const geometric = clamp(lipGap * 520);
  const jawOpen = score(shapes, 'jawOpen') * 100;
  const mouthFunnel = score(shapes, 'mouthFunnel') * 70;
  const mouthClose = score(shapes, 'mouthClose') * 100;
  return Math.round(clamp(geometric * 0.45 + jawOpen * 0.4 + mouthFunnel * 0.15 - mouthClose * 0.35));
}

function calculateHeadPose(landmarks: NormalizedLandmark[]): number {
  const leftFace = landmarks[234];
  const rightFace = landmarks[454];
  const forehead = landmarks[10];
  const chin = landmarks[152];
  const nose = landmarks[1];
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const faceWidth = Math.max(distance(leftFace, rightFace), 0.001);
  const faceHeight = Math.max(distance(forehead, chin), 0.001);
  const eyeMidX = (leftEye.x + rightEye.x) / 2;
  const yawDeviation = Math.abs(nose.x - eyeMidX) / faceWidth;
  const noseVerticalRatio = (nose.y - forehead.y) / faceHeight;
  const pitchDeviation = Math.abs(noseVerticalRatio - 0.55);
  const rollDegrees = Math.abs(Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * 180 / Math.PI);

  // More forgiving yaw/pitch for laptop cams aimed slightly upward.
  const yawScore = 100 - yawDeviation * 460;
  const pitchScore = 100 - pitchDeviation * 220;
  const rollScore = 100 - rollDegrees * 2.6;
  return clamp(yawScore * 0.5 + pitchScore * 0.3 + rollScore * 0.2);
}

function classifyExpression(categories: Category[]) {
  const shapes = Object.fromEntries(categories.map((category) => [category.categoryName, category.score]));
  const smile = (score(shapes, 'mouthSmileLeft') + score(shapes, 'mouthSmileRight')) / 2;
  const frown = (score(shapes, 'mouthFrownLeft') + score(shapes, 'mouthFrownRight')) / 2;
  const browTension = (score(shapes, 'browDownLeft') + score(shapes, 'browDownRight')) / 2;
  const eyeWide = (score(shapes, 'eyeWideLeft') + score(shapes, 'eyeWideRight')) / 2;
  const jawOpen = score(shapes, 'jawOpen');
  const mouthPress = (score(shapes, 'mouthPressLeft') + score(shapes, 'mouthPressRight')) / 2;

  const positive = clamp(smile * 120, 0, 100);
  const surprised = clamp((jawOpen * 0.65 + eyeWide * 0.35) * 115, 0, 100);
  const tense = clamp((browTension * 0.45 + frown * 0.35 + mouthPress * 0.2) * 120, 0, 100);
  const neutral = clamp(100 - Math.max(positive, surprised, tense) * 0.85, 0, 100);

  let label = 'neutral';
  if (positive >= 38) label = 'positive';
  else if (surprised >= 48) label = 'surprised';
  else if (tense >= 42) label = 'focused';

  const composure = clamp(88 + positive * 0.08 - surprised * 0.18 - tense * 0.12, 45, 100);
  return {
    label,
    composure,
    breakdown: {
      neutral: Math.round(neutral),
      positive: Math.round(positive),
      focused: Math.round(tense),
      surprised: Math.round(surprised),
    },
  };
}

function smooth(
  key: 'smoothedAttention' | 'smoothedConfidence' | 'smoothedEyeContact' | 'smoothedHeadPose',
  raw: number,
  alpha = 0.28,
): number {
  const previous = tracking[key];
  const next = previous === null ? raw : previous * (1 - alpha) + raw * alpha;
  tracking[key] = next;
  return Math.round(clamp(next));
}

function mode(values: string[]): string | undefined {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

function createEmptyResult(resetSmoothing = true): FaceAnalysisResult {
  if (resetSmoothing) {
    tracking.smoothedAttention = null;
    tracking.smoothedConfidence = null;
    tracking.smoothedEyeContact = null;
    tracking.smoothedHeadPose = null;
  }
  return {
    dominantEmotion: 'No Face Detected',
    emotionBreakdown: { neutral: 0, positive: 0, focused: 0, surprised: 0 },
    confidenceScore: 0,
    attentionLevel: 0,
    eyeContactScore: 0,
    headPoseScore: 0,
    mouthOpenness: 0,
    blinkCount: blinkDetector.count,
    blinkDetected: false,
    eyesClosed: false,
    faceDetected: false,
  };
}

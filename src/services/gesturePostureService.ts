// Gesture & Posture Service using MediaPipe Hands and Pose loaded dynamically via CDN.

export interface GesturePostureResult {
  gesture: 'none' | 'palm' | 'fist' | 'swipe_left' | 'swipe_right';
  slouching: boolean;
  fidgeting: boolean;
  handDetected: boolean;
  poseDetected: boolean;
  feedback: string[];
}

let handsInstance: any = null;
let poseInstance: any = null;
let isLoaded = false;

// Dynamic loader for MediaPipe scripts
export async function loadMediaPipe(): Promise<boolean> {
  if (isLoaded) return true;

  try {
    
    // Load Hands
    await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js');
    // Load Pose
    await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js');

    isLoaded = true;
    return true;
  } catch (error) {
    console.error('Failed to load MediaPipe scripts:', error);
    return false;
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = (err) => reject(err);
    document.head.appendChild(script);
  });
}

// State tracking for swipe gestures
const handHistory: { x: number; y: number; time: number }[] = [];
let lastSwipeTime = 0;
const SWIPE_COOLDOWN = 1500; // ms
const SWIPE_THRESHOLD_X = 0.22; // normalized width displacement
const SWIPE_MAX_Y = 0.12; // vertical tolerance

// State tracking for fidgeting (hands velocity)
interface WristPosition { x: number; y: number; time: number }
const leftWristHistory: WristPosition[] = [];
const rightWristHistory: WristPosition[] = [];
const FIDGET_WINDOW_MS = 1500;
const FIDGET_THRESHOLD = 0.25; // cumulative displacement over window

// Reference shoulder parameters for slouching calibration
let baselineHeadHeight = 0.45; // default normalized head height (shoulder-to-nose / shoulder-width)
let calibrationFrames = 0;
const CALIBRATION_REQUIRED = 20;

export async function initializeModels(): Promise<void> {
  await loadMediaPipe();

  const mpHands = (window as any).Hands;
  const mpPose = (window as any).Pose;

  if (!mpHands || !mpPose) {
    throw new Error('MediaPipe libraries are not available on window object.');
  }

  // Initialize Hands
  if (!handsInstance) {
    handsInstance = new mpHands({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });
    handsInstance.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.55,
      minTrackingConfidence: 0.55,
    });
  }

  // Initialize Pose
  if (!poseInstance) {
    poseInstance = new mpPose({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
    });
    poseInstance.setOptions({
      modelComplexity: 1,
      smoothLandmarks: true,
      minDetectionConfidence: 0.55,
      minTrackingConfidence: 0.55,
    });
  }
}

// Distance helper
function distance(p1: { x: number; y: number }, p2: { x: number; y: number }): number {
  return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
}

// Extract gesture from hand landmarks
function detectGesture(landmarks: any[]): 'none' | 'palm' | 'fist' | 'swipe_left' | 'swipe_right' {
  if (!landmarks || landmarks.length < 21) return 'none';

  const wrist = landmarks[0];
  const indexKnuckle = landmarks[5];
  const indexPip = landmarks[6];
  const indexTip = landmarks[8];
  
  const middleKnuckle = landmarks[9];
  const middlePip = landmarks[10];
  const middleTip = landmarks[12];
  
  const ringKnuckle = landmarks[13];
  const ringPip = landmarks[14];
  const ringTip = landmarks[16];
  
  const pinkyKnuckle = landmarks[17];
  const pinkyPip = landmarks[18];
  const pinkyTip = landmarks[20];

  // Helper to determine if a finger is extended (robust to hand tilt/rotation)
  const isExtended = (tip: any, pip: any, knuckle: any) => {
    return distance(tip, knuckle) > distance(pip, knuckle);
  };

  const indexExt = isExtended(indexTip, indexPip, indexKnuckle);
  const middleExt = isExtended(middleTip, middlePip, middleKnuckle);
  const ringExt = isExtended(ringTip, ringPip, ringKnuckle);
  const pinkyExt = isExtended(pinkyTip, pinkyPip, pinkyKnuckle);

  // Swipe gesture tracking (uses wrist position)
  const now = Date.now();
  handHistory.push({ x: wrist.x, y: wrist.y, time: now });
  
  // Keep only last 400ms of history
  while (handHistory.length > 0 && now - handHistory[0].time > 400) {
    handHistory.shift();
  }

  let detectedGesture: 'none' | 'palm' | 'fist' | 'swipe_left' | 'swipe_right' = 'none';

  // Check swipe first if cooldown has passed
  if (now - lastSwipeTime > SWIPE_COOLDOWN && handHistory.length >= 3) {
    const start = handHistory[0];
    const end = handHistory[handHistory.length - 1];
    
    const dx = end.x - start.x;
    const dy = Math.abs(end.y - start.y);

    if (Math.abs(dx) > SWIPE_THRESHOLD_X && dy < SWIPE_MAX_Y) {
      lastSwipeTime = now;
      handHistory.length = 0; // reset history after detection
      return dx > 0 ? 'swipe_left' : 'swipe_right'; // Note: camera is mirrored, so dx > 0 means swiping left in mirror view
    }
  }

  // Check palm: all fingers extended
  if (indexExt && middleExt && ringExt && pinkyExt) {
    detectedGesture = 'palm';
  }
  // Check fist: all fingers curled
  else if (!indexExt && !middleExt && !ringExt && !pinkyExt) {
    detectedGesture = 'fist';
  }

  return detectedGesture;
}

// Track wrist position for fidgeting
function trackFidget(wrist: { x: number; y: number }, history: WristPosition[]): boolean {
  const now = Date.now();
  history.push({ x: wrist.x, y: wrist.y, time: now });

  // Filter older than sliding window
  while (history.length > 0 && now - history[0].time > FIDGET_WINDOW_MS) {
    history.shift();
  }

  if (history.length < 5) return false;

  // Calculate cumulative displacement
  let totalDisplacement = 0;
  for (let i = 1; i < history.length; i++) {
    totalDisplacement += distance(history[i], history[i - 1]);
  }

  return totalDisplacement > FIDGET_THRESHOLD;
}

// High level analysis function
export async function analyzeFrame(videoElement: HTMLVideoElement): Promise<GesturePostureResult> {
  const result: GesturePostureResult = {
    gesture: 'none',
    slouching: false,
    fidgeting: false,
    handDetected: false,
    poseDetected: false,
    feedback: [],
  };

  if (!isLoaded || !handsInstance || !poseInstance) {
    return result;
  }

  try {
    let handsResultPromise = new Promise<any>((resolve) => {
      handsInstance.onResults((res: any) => resolve(res));
    });
    let poseResultPromise = new Promise<any>((resolve) => {
      poseInstance.onResults((res: any) => resolve(res));
    });

    // Run both models in parallel on the frame
    await Promise.all([
      handsInstance.send({ image: videoElement }),
      poseInstance.send({ image: videoElement }),
    ]);

    const handsResults = await handsResultPromise;
    const poseResults = await poseResultPromise;

    // 1. Process Hands for Gestures
    if (handsResults && handsResults.multiHandLandmarks && handsResults.multiHandLandmarks.length > 0) {
      result.handDetected = true;
      const landmarks = handsResults.multiHandLandmarks[0];
      result.gesture = detectGesture(landmarks);
    }

    // 2. Process Pose for Posture & Fidgeting
    if (poseResults && poseResults.poseLandmarks) {
      result.poseDetected = true;
      const landmarks = poseResults.poseLandmarks;

      const nose = landmarks[0];
      const leftShoulder = landmarks[11];
      const rightShoulder = landmarks[12];
      const leftWrist = landmarks[15];
      const rightWrist = landmarks[16];

      // Slouching Detection
      // Check if shoulders are visible in frame (visibility usually > 0.5)
      const shouldersVisible = leftShoulder.visibility > 0.5 && rightShoulder.visibility > 0.5;
      if (shouldersVisible && nose.visibility > 0.5) {
        const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
        const shoulderWidth = distance(leftShoulder, rightShoulder);

        if (shoulderWidth > 0.05) {
          const headHeight = (shoulderY - nose.y) / shoulderWidth;

          // Simple dynamic calibration for the first few frames
          if (calibrationFrames < CALIBRATION_REQUIRED) {
            calibrationFrames++;
            baselineHeadHeight = (baselineHeadHeight * (calibrationFrames - 1) + headHeight) / calibrationFrames;
          }

          // Slouching if head drops 20% below calibrated baseline or if shoulders are severely uneven
          const slouchThreshold = baselineHeadHeight * 0.8;
          const isSlouchingHeight = headHeight < slouchThreshold;
          const isUnevenShoulders = Math.abs(leftShoulder.y - rightShoulder.y) > 0.07;

          if (isSlouchingHeight || isUnevenShoulders) {
            result.slouching = true;
            if (isSlouchingHeight) result.feedback.push('Slouching detected. Keep your back straight.');
            if (isUnevenShoulders) result.feedback.push('Shoulders uneven. Align your posture.');
          }
        }
      }

      // Wrist Fidgeting Detection (Pose-based wrist displacement)
      let leftFidget = false;
      let rightFidget = false;

      if (leftWrist && leftWrist.visibility > 0.5) {
        leftFidget = trackFidget(leftWrist, leftWristHistory);
      }
      if (rightWrist && rightWrist.visibility > 0.5) {
        rightFidget = trackFidget(rightWrist, rightWristHistory);
      }

      if (leftFidget || rightFidget) {
        result.fidgeting = true;
        result.feedback.push('Nervous hand fidgeting detected. Keep your hands relaxed.');
      }
    }
  } catch (error) {
    console.error('Error analyzing gesture/posture:', error);
  }

  return result;
}

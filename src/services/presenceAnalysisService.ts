/**
 * On-device interview presence analysis: speaking–face sync, listen vs answer
 * presence, and timestamped coaching moments. Uses observable signals only
 * (mouth activity, gaze, vocal energy) — not clinical emotion detection.
 */

export type InterviewPhase = 'asking' | 'listening' | 'evaluating' | 'other';

export type CoachingCategory =
  | 'eye_contact'
  | 'speech_face_sync'
  | 'pause'
  | 'presence'
  | 'prosody'
  | 'posture';

export type CoachingSeverity = 'info' | 'watch' | 'focus';

export interface CoachingMoment {
  timestamp: number;
  durationSec: number;
  category: CoachingCategory;
  severity: CoachingSeverity;
  title: string;
  tip: string;
  phase?: InterviewPhase;
}

export interface PresenceSample {
  timestamp: number;
  phase: InterviewPhase;
  eyeContact: number;
  attention: number;
  headPose: number;
  mouthOpenness: number;
  vocalEnergy: number;
  faceDetected: boolean;
}

export interface PresenceAnalysisSummary {
  speechFaceSync: number;
  listeningPresence: number;
  answeringPresence: number;
  coachingMoments: CoachingMoment[];
  sampleCount: number;
  answeringSampleCount: number;
  listeningSampleCount: number;
}

interface Streak {
  active: boolean;
  startTs: number;
  lastTs: number;
  phase: InterviewPhase;
}

export interface PresenceTrackerState {
  samples: PresenceSample[];
  syncScores: number[];
  smoothedSync: number | null;
  lastSampleSecond: number;
  eyeDropStreak: Streak;
  desyncStreak: Streak;
  silenceStreak: Streak;
  moments: CoachingMoment[];
}

const MAX_SAMPLES = 1800;
const MAX_MOMENTS = 12;
const ENERGY_ACTIVE = 28;
const MOUTH_ACTIVE = 22;

export function createPresenceTracker(): PresenceTrackerState {
  return {
    samples: [],
    syncScores: [],
    smoothedSync: null,
    lastSampleSecond: -1,
    eyeDropStreak: idleStreak(),
    desyncStreak: idleStreak(),
    silenceStreak: idleStreak(),
    moments: [],
  };
}

export function resetPresenceTracker(state: PresenceTrackerState): void {
  state.samples.length = 0;
  state.syncScores.length = 0;
  state.smoothedSync = null;
  state.lastSampleSecond = -1;
  state.eyeDropStreak = idleStreak();
  state.desyncStreak = idleStreak();
  state.silenceStreak = idleStreak();
  state.moments.length = 0;
}

/** Scores how well mouth motion aligns with mic energy (0–100). */
export function scoreSpeechFaceSync(mouthOpenness: number, vocalEnergy: number): number {
  const mouth = clamp(mouthOpenness);
  const energy = clamp(vocalEnergy);
  const activity = Math.max(mouth, energy);

  // Both quiet is normal between phrases — do not punish stillness.
  if (activity < 18) return 94;

  const gap = Math.abs(mouth - energy);
  // Penalize hard mismatches more when one channel is clearly active.
  const weight = 0.55 + Math.min(activity, 100) / 250;
  return clamp(Math.round(100 - gap * weight));
}

export function updatePresenceTracker(
  state: PresenceTrackerState,
  sample: PresenceSample,
): { speechFaceSync: number } {
  const syncRaw = sample.faceDetected
    ? scoreSpeechFaceSync(sample.mouthOpenness, sample.vocalEnergy)
    : (state.smoothedSync ?? 0);
  const sync = sample.faceDetected ? smoothSync(state, syncRaw) : Math.round(state.smoothedSync ?? 0);

  // Keep roughly one sample per session second for phase averages / moments.
  if (sample.faceDetected && sample.timestamp !== state.lastSampleSecond) {
    state.lastSampleSecond = sample.timestamp;
    state.samples.push({ ...sample });
    if (state.samples.length > MAX_SAMPLES) state.samples.shift();
    state.syncScores.push(sync);
    if (state.syncScores.length > MAX_SAMPLES) state.syncScores.shift();
    maybeRecordMoments(state, sample, sync);
  }

  return { speechFaceSync: sync };
}

export function finalizePresenceAnalysis(state: PresenceTrackerState): PresenceAnalysisSummary {
  const answering = state.samples.filter((sample) => sample.phase === 'listening' && sample.faceDetected);
  const listening = state.samples.filter((sample) => sample.phase === 'asking' && sample.faceDetected);
  const syncValues = state.syncScores.filter((value) => value > 0);

  const speechFaceSync = syncValues.length > 0
    ? Math.round(average(syncValues))
    : 0;
  const answeringPresence = answering.length > 0
    ? Math.round(average(answering.map((sample) => presenceScore(sample))))
    : 0;
  const listeningPresence = listening.length > 0
    ? Math.round(average(listening.map((sample) => presenceScore(sample))))
    : 0;

  // Close any open streaks at end of session.
  closeStreak(state, state.eyeDropStreak, 'eye_contact', 'focus',
    'Eye contact dipped while answering',
    'When finishing a point, look back at the camera for a beat so presence stays steady.');
  closeStreak(state, state.desyncStreak, 'speech_face_sync', 'watch',
    'Speech and face motion drifted apart',
    'If the mic is live, let your mouth and energy move together — avoid frozen-face delivery or muted talking.');
  closeStreak(state, state.silenceStreak, 'pause', 'watch',
    'Long silent gap while answering',
    'Narrate your thinking out loud, or take a short structured pause then continue.');

  if (listeningPresence > 0 && answeringPresence > 0 && answeringPresence + 18 < listeningPresence) {
    pushMoment(state, {
      timestamp: state.samples[state.samples.length - 1]?.timestamp ?? 0,
      durationSec: 0,
      category: 'presence',
      severity: 'watch',
      title: 'Presence dropped while answering',
      tip: 'You looked more engaged while the interviewer spoke than while you answered. Keep camera-facing posture through your full response.',
      phase: 'listening',
    });
  }

  if (listeningPresence > 0 && answeringPresence > 0 && listeningPresence + 18 < answeringPresence) {
    pushMoment(state, {
      timestamp: state.samples[0]?.timestamp ?? 0,
      durationSec: 0,
      category: 'presence',
      severity: 'info',
      title: 'Stay engaged while listening',
      tip: 'Hold soft eye contact toward the camera while the question is asked — it reads as attentive in video interviews.',
      phase: 'asking',
    });
  }

  return {
    speechFaceSync,
    listeningPresence,
    answeringPresence,
    coachingMoments: state.moments.slice(0, MAX_MOMENTS),
    sampleCount: state.samples.length,
    answeringSampleCount: answering.length,
    listeningSampleCount: listening.length,
  };
}

function presenceScore(sample: PresenceSample): number {
  return sample.eyeContact * 0.5 + sample.attention * 0.3 + sample.headPose * 0.2;
}

function maybeRecordMoments(state: PresenceTrackerState, sample: PresenceSample, sync: number): void {
  const answering = sample.phase === 'listening';

  updateStreak(
    state.eyeDropStreak,
    answering && sample.faceDetected && sample.eyeContact < 45,
    sample,
    () => closeStreak(state, state.eyeDropStreak, 'eye_contact', 'focus',
      'Eye contact dipped while answering',
      'When finishing a point, look back at the camera for a beat so presence stays steady.'),
  );

  const desynced = answering
    && sample.faceDetected
    && ((sample.vocalEnergy >= ENERGY_ACTIVE && sample.mouthOpenness < MOUTH_ACTIVE)
      || (sample.mouthOpenness >= MOUTH_ACTIVE + 15 && sample.vocalEnergy < 12));
  updateStreak(
    state.desyncStreak,
    desynced && sync < 55,
    sample,
    () => closeStreak(state, state.desyncStreak, 'speech_face_sync', 'watch',
      'Speech and face motion drifted apart',
      'If the mic is live, let your mouth and energy move together — avoid frozen-face delivery or muted talking.'),
  );

  updateStreak(
    state.silenceStreak,
    answering && sample.vocalEnergy < ENERGY_ACTIVE,
    sample,
    () => closeStreak(state, state.silenceStreak, 'pause', 'watch',
      'Long silent gap while answering',
      'Narrate your thinking out loud, or take a short structured pause then continue.'),
  );
}

function updateStreak(
  streak: Streak,
  condition: boolean,
  sample: PresenceSample,
  onEnd: () => void,
): void {
  if (condition) {
    if (!streak.active) {
      streak.active = true;
      streak.startTs = sample.timestamp;
      streak.phase = sample.phase;
    }
    streak.lastTs = sample.timestamp;
    return;
  }
  if (streak.active) onEnd();
}

function closeStreak(
  state: PresenceTrackerState,
  streak: Streak,
  category: CoachingCategory,
  severity: CoachingSeverity,
  title: string,
  tip: string,
): void {
  if (!streak.active) return;
  const durationSec = Math.max(1, streak.lastTs - streak.startTs + 1);
  const minDuration = category === 'pause' ? 4 : category === 'eye_contact' ? 3 : 2;
  streak.active = false;
  if (durationSec < minDuration) return;

  pushMoment(state, {
    timestamp: streak.startTs,
    durationSec,
    category,
    severity,
    title,
    tip,
    phase: streak.phase,
  });
}

function pushMoment(state: PresenceTrackerState, moment: CoachingMoment): void {
  if (state.moments.length >= MAX_MOMENTS) return;
  const duplicate = state.moments.some((existing) =>
    existing.category === moment.category
    && Math.abs(existing.timestamp - moment.timestamp) < 8,
  );
  if (duplicate) return;
  state.moments.push(moment);
}

function smoothSync(state: PresenceTrackerState, raw: number): number {
  const next = state.smoothedSync === null ? raw : state.smoothedSync * 0.7 + raw * 0.3;
  state.smoothedSync = next;
  return Math.round(clamp(next));
}

function idleStreak(): Streak {
  return { active: false, startTs: 0, lastTs: 0, phase: 'other' };
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Lightweight on-device prosody estimates from Web Audio time-domain samples:
 * pitch variation, pause ratio, and speaking continuity. Heuristic only —
 * not a full speech-science pitch tracker.
 */

export interface ProsodySummary {
  pitchVariation: number;
  pauseRatio: number;
  speakingContinuity: number;
  prosodyScore: number;
  sampleCount: number;
}

export interface ProsodyTrackerState {
  pitchHzSamples: number[];
  voicedFrames: number;
  silentFrames: number;
  pauseRun: number;
  longPauseCount: number;
  energyHistory: number[];
}

const MIN_HZ = 70;
const MAX_HZ = 320;
const SILENCE_RMS = 0.018;
const VOICED_RMS = 0.03;
const MAX_PITCH_SAMPLES = 400;

export function createProsodyTracker(): ProsodyTrackerState {
  return {
    pitchHzSamples: [],
    voicedFrames: 0,
    silentFrames: 0,
    pauseRun: 0,
    longPauseCount: 0,
    energyHistory: [],
  };
}

export function resetProsodyTracker(state: ProsodyTrackerState): void {
  state.pitchHzSamples.length = 0;
  state.voicedFrames = 0;
  state.silentFrames = 0;
  state.pauseRun = 0;
  state.longPauseCount = 0;
  state.energyHistory.length = 0;
}

/**
 * Ingest one AnalyserNode time-domain buffer (byte 0–255 centered at 128).
 * Call from the live energy RAF while the candidate is answering.
 */
export function updateProsodyFromByteTimeDomain(
  state: ProsodyTrackerState,
  data: Uint8Array,
  sampleRate: number,
): void {
  if (data.length < 256 || sampleRate <= 0) return;

  let sumSquares = 0;
  for (let i = 0; i < data.length; i++) {
    const normalized = (data[i] - 128) / 128;
    sumSquares += normalized * normalized;
  }
  const rms = Math.sqrt(sumSquares / data.length);
  state.energyHistory.push(rms);
  if (state.energyHistory.length > 120) state.energyHistory.shift();

  if (rms < SILENCE_RMS) {
    state.silentFrames += 1;
    state.pauseRun += 1;
    // ~100ms updates in the live loop → 8 frames ≈ 0.8s; count longer holds.
    if (state.pauseRun === 12) state.longPauseCount += 1;
    return;
  }

  state.pauseRun = 0;

  if (rms < VOICED_RMS) return;

  state.voicedFrames += 1;
  const pitch = estimatePitchHz(data, sampleRate);
  if (pitch === null) return;

  state.pitchHzSamples.push(pitch);
  if (state.pitchHzSamples.length > MAX_PITCH_SAMPLES) state.pitchHzSamples.shift();
}

export function finalizeProsody(state: ProsodyTrackerState): ProsodySummary {
  const total = state.voicedFrames + state.silentFrames;
  const pauseRatio = total > 0 ? Math.round((state.silentFrames / total) * 100) : 0;
  const pitchVariation = scorePitchVariation(state.pitchHzSamples);
  const speakingContinuity = scoreContinuity(pauseRatio, state.longPauseCount, state.voicedFrames);

  const prosodyScore = total < 8
    ? 0
    : Math.round(
      pitchVariation * 0.4 +
      speakingContinuity * 0.35 +
      clamp(100 - Math.max(0, pauseRatio - 35) * 1.4) * 0.25,
    );

  return {
    pitchVariation,
    pauseRatio,
    speakingContinuity,
    prosodyScore: clamp(prosodyScore),
    sampleCount: total,
  };
}

function scorePitchVariation(pitches: number[]): number {
  if (pitches.length < 6) return 70;

  const mean = pitches.reduce((sum, value) => sum + value, 0) / pitches.length;
  if (mean <= 0) return 60;

  const variance = pitches.reduce((sum, value) => sum + (value - mean) ** 2, 0) / pitches.length;
  const cv = Math.sqrt(variance) / mean;

  // Flat monotone → low; conversational variation (~0.04–0.12 CV) → high;
  // extreme jitter → mild penalty.
  if (cv < 0.02) return Math.round(45 + cv * 800);
  if (cv <= 0.12) return Math.round(78 + (cv - 0.02) * 180);
  if (cv <= 0.22) return Math.round(96 - (cv - 0.12) * 120);
  return Math.round(clamp(70 - (cv - 0.22) * 80, 40, 75));
}

function scoreContinuity(pauseRatio: number, longPauses: number, voicedFrames: number): number {
  if (voicedFrames < 4) return 65;
  let score = 92;
  if (pauseRatio > 40) score -= (pauseRatio - 40) * 1.1;
  if (longPauses > 2) score -= (longPauses - 2) * 6;
  if (pauseRatio < 8 && voicedFrames > 20) score -= 8; // almost no breathing room
  return clamp(Math.round(score));
}

/** Autocorrelation pitch estimate on a short mono buffer. */
function estimatePitchHz(data: Uint8Array, sampleRate: number): number | null {
  const size = data.length;
  const minLag = Math.floor(sampleRate / MAX_HZ);
  const maxLag = Math.min(Math.floor(sampleRate / MIN_HZ), size - 1);
  if (maxLag <= minLag + 2) return null;

  let bestLag = -1;
  let bestCorr = 0;
  let rms = 0;

  for (let i = 0; i < size; i++) {
    const x = (data[i] - 128) / 128;
    rms += x * x;
  }
  rms = Math.sqrt(rms / size);
  if (rms < VOICED_RMS) return null;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    for (let i = 0; i < size - lag; i++) {
      const a = (data[i] - 128) / 128;
      const b = (data[i + lag] - 128) / 128;
      corr += a * b;
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  if (bestLag < 0 || bestCorr < 0.15) return null;
  const hz = sampleRate / bestLag;
  if (hz < MIN_HZ || hz > MAX_HZ) return null;
  return hz;
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

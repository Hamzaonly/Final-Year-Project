import type {
  CoachingMoment,
  EvaluationEntry,
  FaceTimelineEntry,
  InterviewSettings,
  SessionData,
} from '@/src/types';

interface BuildSessionInput {
  userId: string;
  settings: InterviewSettings;
  evaluations: EvaluationEntry[];
  questionCount: number;
  faceTimeline: FaceTimelineEntry[];
  cameraEnabled: boolean;
  clarity: number;
  fillerWords: number;
  energy: number;
  slouchingCount: number;
  fidgetingCount: number;
  analysisFrameCount: number;
  blinkCount?: number;
  faceDetectedFrameCount?: number;
  faceAnalysisFrameCount?: number;
  speechFaceSync?: number;
  listeningPresence?: number;
  answeringPresence?: number;
  pitchVariation?: number;
  pauseRatio?: number;
  prosodyScore?: number;
  coachingMoments?: CoachingMoment[];
  duration: number;
  createdAt: unknown;
}

function percentage(count: number, total: number) {
  return total > 0 ? Math.round((count / total) * 100) : 0;
}

function average(values: number[]) {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
}

function calculatePaceScore(wordsPerMinute: number) {
  if (wordsPerMinute === 0) return 0;
  // No soft floor — very slow or rushed speech should score low.
  if (wordsPerMinute < 105) return clampScore(100 - (105 - wordsPerMinute) * 1.5);
  if (wordsPerMinute > 155) return clampScore(100 - (wordsPerMinute - 155) * 1.2);
  return 100;
}

function calculateBlinkScore(blinksPerMinute: number, observedSeconds: number): number | null {
  // Too little camera time to invent a “good enough” blink score.
  if (observedSeconds < 15) return null;
  if (blinksPerMinute < 4) return clampScore(Math.round(40 + blinksPerMinute * 7.5));
  if (blinksPerMinute <= 30) return 100;
  return clampScore(Math.round(100 - (blinksPerMinute - 30) * 2.5));
}

/** Weighted average of only the signals that have evidence (weights renormalize). */
function weightedAverage(parts: Array<{ value: number; weight: number }>) {
  const usable = parts.filter((part) => part.weight > 0 && Number.isFinite(part.value));
  const totalWeight = usable.reduce((sum, part) => sum + part.weight, 0);
  if (totalWeight <= 0) return 0;
  return Math.round(usable.reduce((sum, part) => sum + part.value * part.weight, 0) / totalWeight);
}

/** Overall blend when content, speech, and camera evidence are all available. */
export const OVERALL_SCORE_WEIGHTS = {
  content: 0.6,
  verbal: 0.25,
  visual: 0.15,
} as const;

export function buildInterviewSession(input: BuildSessionInput): SessionData {
  const totalQuestions = Math.max(input.questionCount, 1);
  const answered = input.evaluations.filter((evaluation) => !evaluation.skipped);
  const answeredCount = answered.length;
  const skippedCount = Math.max(0, input.questionCount - answeredCount);
  const spokenAnswers = answered.filter((evaluation) => evaluation.userAnswer.trim().length > 0);
  const hasSpoken = spokenAnswers.length > 0;
  const hasCamera = input.cameraEnabled && input.faceTimeline.length > 0;

  const averageRelevance = Math.round(
    input.evaluations.reduce((sum, evaluation) => (
      sum + (evaluation.skipped ? 0 : clampScore(evaluation.metrics?.relevance ?? evaluation.score))
    ), 0) / totalQuestions,
  );
  const averageAnswerQuality = Math.round(
    input.evaluations.reduce((sum, evaluation) => (
      sum + (evaluation.skipped ? 0 : clampScore(evaluation.score))
    ), 0) / totalQuestions,
  );
  const averageProfessionalism = Math.round(
    input.evaluations.reduce((sum, evaluation) => (
      sum + (evaluation.skipped ? 0 : clampScore(evaluation.metrics?.professionalism ?? evaluation.score))
    ), 0) / totalQuestions,
  );
  const averageWpm = Math.round(average(spokenAnswers.map((evaluation) => evaluation.wpm)));
  const faceConfidence = Math.round(average(input.faceTimeline.map((entry) => entry.confidence)));
  const attention = Math.round(average(input.faceTimeline.map((entry) => entry.attention)));
  const eyeContact = Math.round(average(input.faceTimeline.map((entry) => entry.eyeContact ?? entry.attention)));
  const headStability = Math.round(average(input.faceTimeline.map((entry) => entry.headPose ?? entry.attention)));
  const slouchingPercent = percentage(input.slouchingCount, input.analysisFrameCount);
  const fidgetScore = percentage(input.fidgetingCount, input.analysisFrameCount);
  const facePresence = input.faceAnalysisFrameCount
    ? percentage(input.faceDetectedFrameCount ?? 0, input.faceAnalysisFrameCount)
    : (hasCamera ? 100 : 0);
  const blinkCount = hasCamera ? Math.max(0, input.blinkCount ?? 0) : 0;
  const observedSeconds = input.faceAnalysisFrameCount
    ? input.duration * (facePresence / 100)
    : input.duration;
  const blinkRate = observedSeconds > 0 ? Math.round((blinkCount / observedSeconds) * 60) : 0;
  const blinkScore = calculateBlinkScore(blinkRate, observedSeconds);

  const emotionCounts = input.faceTimeline.reduce<Record<string, number>>((counts, entry) => {
    counts[entry.emotion] = (counts[entry.emotion] ?? 0) + 1;
    return counts;
  }, {});
  const emotionBreakdown = Object.fromEntries(
    Object.entries(emotionCounts).map(([emotion, count]) => [emotion, percentage(count, input.faceTimeline.length)]),
  );
  const dominantEmotion = hasCamera
    ? Object.entries(emotionCounts).sort(([, a], [, b]) => b - a)[0]?.[0] ?? 'No Face Detected'
    : 'No Face Detected';

  const hasPerAnswerSpeechEvidence = spokenAnswers.some((evaluation) =>
    evaluation.fillerWords !== undefined ||
    evaluation.speechClarity !== undefined ||
    evaluation.vocalEnergy !== undefined
  );
  const clarity = hasSpoken
    ? Math.round(hasPerAnswerSpeechEvidence
      ? average(spokenAnswers.map((evaluation) => evaluation.speechClarity ?? evaluation.metrics?.clarity ?? 0))
      : input.clarity)
    : 0;
  const fillerWords = hasSpoken
    ? (hasPerAnswerSpeechEvidence
      ? spokenAnswers.reduce((sum, evaluation) => sum + (evaluation.fillerWords ?? 0), 0)
      : input.fillerWords)
    : 0;
  const energy = hasSpoken
    ? Math.round(hasPerAnswerSpeechEvidence
      ? average(spokenAnswers.map((evaluation) => evaluation.vocalEnergy ?? 0))
      : input.energy)
    : 0;
  // Answer quality leads the score, while relevance and professionalism keep
  // a fluent but off-topic response from receiving an inflated result.
  const textualScore = Math.round(
    averageAnswerQuality * 0.55 + averageRelevance * 0.3 + averageProfessionalism * 0.15,
  );
  const hasPostureEvidence = input.analysisFrameCount > 0;
  const postureScore = hasPostureEvidence ? 100 - slouchingPercent : null;
  const movementScore = hasPostureEvidence ? 100 - fidgetScore : null;
  const fillerControlScore = hasSpoken
    ? clampScore(100 - (fillerWords / spokenAnswers.length) * 12.5)
    : 0;
  const prosodyScore = hasSpoken ? clampScore(input.prosodyScore ?? 0) : 0;
  const audioScore = hasSpoken
    ? weightedAverage([
      { value: clarity, weight: 0.4 },
      { value: fillerControlScore, weight: 0.2 },
      { value: energy, weight: 0.15 },
      { value: calculatePaceScore(averageWpm), weight: 0.2 },
      ...(prosodyScore > 0 ? [{ value: prosodyScore, weight: 0.12 }] : []),
    ])
    : 0;
  const speechFaceSync = hasCamera ? clampScore(input.speechFaceSync ?? average(input.faceTimeline.map((entry) => entry.speechFaceSync ?? 0))) : 0;
  const listeningPresence = hasCamera ? clampScore(input.listeningPresence ?? 0) : 0;
  const answeringPresence = hasCamera ? clampScore(input.answeringPresence ?? 0) : 0;
  const hasPhasePresence = listeningPresence > 0 || answeringPresence > 0;
  const phasePresence = hasPhasePresence
    ? Math.round(
      (listeningPresence > 0 && answeringPresence > 0)
        ? listeningPresence * 0.35 + answeringPresence * 0.65
        : Math.max(listeningPresence, answeringPresence),
    )
    : 0;
  const pitchVariation = hasSpoken ? clampScore(input.pitchVariation ?? 0) : 0;
  const pauseRatio = hasSpoken ? clampScore(input.pauseRatio ?? 0) : 0;
  const videoScore = hasCamera
    ? weightedAverage([
      { value: faceConfidence, weight: 0.18 },
      { value: attention, weight: 0.16 },
      { value: eyeContact, weight: 0.18 },
      { value: headStability, weight: 0.12 },
      { value: facePresence, weight: 0.1 },
      ...(postureScore !== null ? [{ value: postureScore, weight: 0.08 }] : []),
      ...(movementScore !== null ? [{ value: movementScore, weight: 0.08 }] : []),
      ...(blinkScore !== null ? [{ value: blinkScore, weight: 0.05 }] : []),
      ...(speechFaceSync > 0 ? [{ value: speechFaceSync, weight: 0.12 }] : []),
      ...(phasePresence > 0 ? [{ value: phasePresence, weight: 0.1 }] : []),
    ])
    : 0;

  // Content leads. Verbal delivery supports it. Visual presence is a small
  // supporting signal (blinks, attention, posture, face confidence) so it
  // cannot rescue a weak or incomplete set of answers.
  const availableWeight =
    OVERALL_SCORE_WEIGHTS.content +
    (hasSpoken ? OVERALL_SCORE_WEIGHTS.verbal : 0) +
    (hasCamera ? OVERALL_SCORE_WEIGHTS.visual : 0);
  const overallScore = answeredCount > 0
    ? Math.round((
      textualScore * OVERALL_SCORE_WEIGHTS.content +
      (hasSpoken ? audioScore * OVERALL_SCORE_WEIGHTS.verbal : 0) +
      (hasCamera ? videoScore * OVERALL_SCORE_WEIGHTS.visual : 0)
    ) / availableWeight)
    : 0;

  return {
    userId: input.userId,
    role: input.settings.jobRole,
    industry: input.settings.industry,
    keySkills: input.settings.keySkills,
    difficulty: input.settings.difficulty,
    persona: input.settings.persona,
    voiceTone: input.settings.voiceTone,
    category: input.settings.category,
    date: new Date().toLocaleDateString(),
    score: clampScore(overallScore),
    coverageScore: percentage(answeredCount, input.questionCount),
    skippedCount,
    answeredCount,
    averageRelevance,
    metrics: {
      clarity,
      fillerWords,
      energy,
      faceConfidence: hasCamera ? faceConfidence : 0,
      attention: hasCamera ? attention : 0,
      dominantEmotion,
      emotionBreakdown,
      wpm: averageWpm,
      slouchingPercent,
      fidgetScore,
      blinkCount,
      blinkRate,
      facePresence,
      eyeContact: hasCamera ? eyeContact : 0,
      headStability: hasCamera ? headStability : 0,
      speechFaceSync: hasCamera ? Math.round(speechFaceSync) : 0,
      listeningPresence: hasCamera ? listeningPresence : 0,
      answeringPresence: hasCamera ? answeringPresence : 0,
      pitchVariation,
      pauseRatio,
      prosodyScore,
      textualScore,
      audioScore,
      videoScore,
    },
    faceTimeline: input.faceTimeline,
    coachingMoments: input.coachingMoments ?? [],
    evaluations: input.evaluations,
    duration: input.duration,
    createdAt: input.createdAt,
  };
}

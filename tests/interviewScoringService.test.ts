import assert from 'node:assert/strict';
import test from 'node:test';

import { buildInterviewSession } from '../src/services/interviewScoringService';
import {
  analyzeFillerWords,
  chooseBestTranscript,
  chooseRecognitionAlternative,
  chooseSafeTranscriptRefinement,
  joinTranscriptParts,
  mergeTranscriptWithOverlap,
} from '../src/services/speechAnalysisService';
import { createBlinkDetectorState, updateBlinkDetector } from '../src/services/blinkDetectionService';

const settings = {
  jobRole: 'Frontend Engineer',
  industry: 'Technology',
  keySkills: 'React',
  difficulty: 'medium',
  numQuestions: '4',
  persona: 'Friendly Recruiter',
  voiceTone: 'Warm',
  category: 'technical',
};

test('session scoring does not award audio or video points when no evidence exists', () => {
  const session = buildInterviewSession({
    userId: 'user-1',
    settings,
    evaluations: [],
    questionCount: 4,
    faceTimeline: [],
    cameraEnabled: false,
    clarity: 90,
    fillerWords: 0,
    energy: 90,
    slouchingCount: 0,
    fidgetingCount: 0,
    analysisFrameCount: 0,
    duration: 30,
    createdAt: 'timestamp',
  });

  assert.equal(session.score, 0);
  assert.equal(session.metrics.audioScore, 0);
  assert.equal(session.metrics.videoScore, 0);
  assert.equal(session.skippedCount, 4);
});

test('session scoring produces one consistent schema for completed interviews', () => {
  const session = buildInterviewSession({
    userId: 'user-1',
    settings,
    evaluations: [{
      questionText: 'Explain React state.',
      score: 80,
      feedback: 'Good answer',
      skipped: false,
      userAnswer: 'State stores component data.',
      wpm: 125,
      metrics: { relevance: 80, clarity: 85, professionalism: 90 },
    }],
    questionCount: 1,
    faceTimeline: [{ timestamp: 1, emotion: 'neutral', confidence: 80, attention: 90 }],
    cameraEnabled: true,
    clarity: 85,
    fillerWords: 1,
    energy: 80,
    slouchingCount: 1,
    fidgetingCount: 0,
    analysisFrameCount: 10,
    duration: 60,
    createdAt: 'timestamp',
  });

  assert.equal(session.coverageScore, 100);
  assert.equal(session.metrics.wpm, 125);
  assert.equal(session.metrics.slouchingPercent, 10);
  assert.ok(session.score > 0);
});

test('filler analysis detects single and multi-word hesitation phrases', () => {
  const result = analyzeFillerWords('Um, I mean, it was kind of difficult, you know, like really difficult.');

  assert.equal(result.total, 5);
  assert.equal(result.breakdown['you know'], 1);
  assert.equal(result.breakdown['kind of'], 1);
});

test('speech transcript segments survive browser recognition restarts', () => {
  assert.equal(
    joinTranscriptParts('My first point is React.', 'The second point is TypeScript.'),
    'My first point is React. The second point is TypeScript.',
  );
  assert.equal(
    chooseBestTranscript('I used React hooks to manage state', 'The audio file contains no speech.'),
    'I used React hooks to manage state',
  );
  assert.equal(
    chooseBestTranscript('I use react hook manage state', 'I used React hooks to manage the component state.'),
    'I used React hooks to manage the component state.',
  );
});

test('live recognition uses interview vocabulary to resolve close alternatives', () => {
  const selected = chooseRecognitionAlternative([
    { transcript: 'I manage state with wrecked hooks', confidence: 0.81 },
    { transcript: 'I manage state with React hooks', confidence: 0.78 },
  ], ['Frontend Engineer', 'React, TypeScript', 'How do you manage component state?']);

  assert.equal(selected.transcript, 'I manage state with React hooks');
});

test('live recognition confidence stays stronger than unrelated context', () => {
  const selected = chooseRecognitionAlternative([
    { transcript: 'I solved it with a queue', confidence: 0.91 },
    { transcript: 'I solved it with React', confidence: 0.42 },
  ], ['React']);

  assert.equal(selected.transcript, 'I solved it with a queue');
});

test('speech transcript restart overlap is not duplicated', () => {
  assert.equal(
    mergeTranscriptWithOverlap(
      'I used React hooks to manage state',
      'hooks to manage state in the component',
    ),
    'I used React hooks to manage state in the component',
  );
});

test('transcript cleanup accepts recognition corrections without rewriting the answer', () => {
  assert.equal(
    chooseSafeTranscriptRefinement(
      'Um I used reack hooks to manag the component state',
      'Um, I used React hooks to manage the component state.',
    ),
    'Um, I used React hooks to manage the component state.',
  );

  assert.equal(
    chooseSafeTranscriptRefinement(
      'I used React hooks to manage state',
      'React provides a scalable architecture, so I would use Redux and write comprehensive tests.',
    ),
    'I used React hooks to manage state',
  );

  assert.equal(
    chooseSafeTranscriptRefinement(
      'Um I used React and like hooks for state',
      'I used React hooks for state.',
    ),
    'Um I used React and like hooks for state',
  );
});

test('blink detector counts a closed-eye event once and rearms after reopening', () => {
  const state = createBlinkDetectorState();
  updateBlinkDetector(state, { leftBlendshape: 0.05, rightBlendshape: 0.04, eyeAspectRatio: 0.3, timestamp: 0 });
  const firstBlink = updateBlinkDetector(state, { leftBlendshape: 0.7, rightBlendshape: 0.65, eyeAspectRatio: 0.12, timestamp: 200 });
  const heldClosed = updateBlinkDetector(state, { leftBlendshape: 0.8, rightBlendshape: 0.75, eyeAspectRatio: 0.11, timestamp: 300 });
  updateBlinkDetector(state, { leftBlendshape: 0.04, rightBlendshape: 0.05, eyeAspectRatio: 0.3, timestamp: 400 });
  const secondBlink = updateBlinkDetector(state, { leftBlendshape: 0.62, rightBlendshape: 0.58, eyeAspectRatio: 0.13, timestamp: 600 });

  assert.equal(firstBlink.detected, true);
  assert.equal(heldClosed.count, 1);
  assert.equal(secondBlink.count, 2);
});

test('blink detector catches soft webcam blinks below the old absolute threshold', () => {
  const state = createBlinkDetectorState();
  // Establish open-eye baseline on a soft camera.
  for (let i = 0; i < 8; i++) {
    updateBlinkDetector(state, {
      leftBlendshape: 0.04,
      rightBlendshape: 0.05,
      eyeAspectRatio: 0.28,
      timestamp: i * 40,
    });
  }

  const softClose = updateBlinkDetector(state, {
    leftBlendshape: 0.24,
    rightBlendshape: 0.22,
    eyeAspectRatio: 0.17,
    timestamp: 400,
  });
  updateBlinkDetector(state, {
    leftBlendshape: 0.05,
    rightBlendshape: 0.04,
    eyeAspectRatio: 0.28,
    timestamp: 520,
  });

  assert.equal(softClose.detected, true);
  assert.equal(softClose.count, 1);
});

test('blink detector counts a micro-blink valley without a strong blendshape peak', () => {
  const state = createBlinkDetectorState();
  for (let i = 0; i < 6; i++) {
    updateBlinkDetector(state, {
      leftBlendshape: 0.03,
      rightBlendshape: 0.03,
      eyeAspectRatio: 0.3,
      timestamp: i * 33,
    });
  }

  // Fast partial closure (EAR drops hard, blendshapes stay mild).
  const valley = updateBlinkDetector(state, {
    leftBlendshape: 0.12,
    rightBlendshape: 0.1,
    eyeAspectRatio: 0.16,
    timestamp: 250,
  });

  assert.equal(valley.detected, true);
  assert.equal(valley.count, 1);
});

test('blink detector ignores side-face frames with unreliable tracking', () => {
  const state = createBlinkDetectorState();
  for (let i = 0; i < 6; i++) {
    updateBlinkDetector(state, {
      leftBlendshape: 0.03,
      rightBlendshape: 0.04,
      eyeAspectRatio: 0.29,
      leftEyeAspectRatio: 0.28,
      rightEyeAspectRatio: 0.3,
      timestamp: i * 40,
    });
  }

  const sideFace = updateBlinkDetector(state, {
    leftBlendshape: 0.58,
    rightBlendshape: 0.2,
    eyeAspectRatio: 0.16,
    leftEyeAspectRatio: 0.08,
    rightEyeAspectRatio: 0.24,
    trackingReliable: false,
    timestamp: 300,
  });

  assert.equal(sideFace.detected, false);
  assert.equal(sideFace.count, 0);
  assert.equal(sideFace.eyesClosed, false);
});

test('blink detector requires both eyes to compress for geometry-only blinks', () => {
  const state = createBlinkDetectorState();
  for (let i = 0; i < 6; i++) {
    updateBlinkDetector(state, {
      leftBlendshape: 0.03,
      rightBlendshape: 0.03,
      eyeAspectRatio: 0.3,
      leftEyeAspectRatio: 0.3,
      rightEyeAspectRatio: 0.3,
      timestamp: i * 40,
    });
  }

  const perspectiveCollapse = updateBlinkDetector(state, {
    leftBlendshape: 0.58,
    rightBlendshape: 0.2,
    eyeAspectRatio: 0.16,
    leftEyeAspectRatio: 0.08,
    rightEyeAspectRatio: 0.24,
    timestamp: 300,
  });

  assert.equal(perspectiveCollapse.detected, false);
  assert.equal(perspectiveCollapse.count, 0);
});

test('session scoring aggregates speech and face evidence across the interview', () => {
  const session = buildInterviewSession({
    userId: 'user-1',
    settings,
    evaluations: [
      {
        questionText: 'Question one', score: 80, feedback: '', skipped: false, userAnswer: 'Answer one', wpm: 120,
        fillerWords: 2, speechClarity: 80, vocalEnergy: 70,
        metrics: { relevance: 80, clarity: 80, professionalism: 80 },
      },
      {
        questionText: 'Question two', score: 90, feedback: '', skipped: false, userAnswer: 'Answer two', wpm: 130,
        fillerWords: 3, speechClarity: 90, vocalEnergy: 80,
        metrics: { relevance: 90, clarity: 90, professionalism: 90 },
      },
    ],
    questionCount: 2,
    faceTimeline: [
      { timestamp: 1, emotion: 'neutral', confidence: 82, attention: 84, eyeContact: 86, headPose: 88, blinkCount: 1 },
      { timestamp: 2, emotion: 'positive', confidence: 86, attention: 88, eyeContact: 90, headPose: 92, blinkCount: 2 },
    ],
    cameraEnabled: true,
    clarity: 0,
    fillerWords: 0,
    energy: 0,
    slouchingCount: 1,
    fidgetingCount: 1,
    analysisFrameCount: 10,
    blinkCount: 12,
    faceDetectedFrameCount: 90,
    faceAnalysisFrameCount: 100,
    duration: 60,
    createdAt: 'timestamp',
  });

  assert.equal(session.metrics.fillerWords, 5);
  assert.equal(session.metrics.clarity, 85);
  assert.equal(session.metrics.energy, 75);
  assert.equal(session.metrics.facePresence, 90);
  assert.equal(session.metrics.eyeContact, 88);
  assert.equal(session.metrics.headStability, 90);
  assert.equal(session.metrics.blinkCount, 12);
  assert.equal(session.metrics.blinkRate, 13);
});

test('session scoring reweights unavailable camera evidence instead of unfairly capping the score', () => {
  const session = buildInterviewSession({
    userId: 'user-1',
    settings,
    evaluations: [{
      questionText: 'Explain component state.',
      score: 80,
      feedback: 'Strong response.',
      skipped: false,
      userAnswer: 'Component state stores data that changes over time.',
      wpm: 125,
      fillerWords: 1,
      speechClarity: 85,
      vocalEnergy: 80,
      metrics: { relevance: 80, clarity: 85, professionalism: 90 },
    }],
    questionCount: 1,
    faceTimeline: [],
    cameraEnabled: false,
    clarity: 0,
    fillerWords: 0,
    energy: 0,
    slouchingCount: 0,
    fidgetingCount: 0,
    analysisFrameCount: 0,
    duration: 60,
    createdAt: 'timestamp',
  });

  assert.equal(session.metrics.textualScore, 82);
  assert.equal(session.metrics.audioScore, 88);
  assert.equal(session.metrics.videoScore, 0);
  assert.equal(session.score, 84);
});

test('speech-face sync rewards aligned mouth and energy activity', async () => {
  const { scoreSpeechFaceSync, createPresenceTracker, updatePresenceTracker, finalizePresenceAnalysis } = await import('../src/services/presenceAnalysisService');

  assert.ok(scoreSpeechFaceSync(70, 75) >= 85);
  assert.ok(scoreSpeechFaceSync(10, 80) < 55);
  assert.ok(scoreSpeechFaceSync(5, 5) >= 90);

  const tracker = createPresenceTracker();
  for (let second = 0; second < 5; second++) {
    updatePresenceTracker(tracker, {
      timestamp: second,
      phase: 'listening',
      eyeContact: 80,
      attention: 82,
      headPose: 85,
      mouthOpenness: 60,
      vocalEnergy: 65,
      faceDetected: true,
    });
  }
  const summary = finalizePresenceAnalysis(tracker);
  assert.ok(summary.speechFaceSync >= 80);
  assert.ok(summary.answeringPresence >= 80);
});

test('prosody tracker reports pause share and a delivery score', async () => {
  const {
    createProsodyTracker,
    updateProsodyFromByteTimeDomain,
    finalizeProsody,
  } = await import('../src/services/prosodyAnalysisService');

  const tracker = createProsodyTracker();
  const silent = Uint8Array.from({ length: 1024 }, () => 128);
  const voiced = Uint8Array.from({ length: 1024 }, (_, index) => {
    const wave = Math.sin((2 * Math.PI * 140 * index) / 16000);
    return Math.max(0, Math.min(255, Math.round(128 + wave * 40)));
  });

  for (let i = 0; i < 20; i++) updateProsodyFromByteTimeDomain(tracker, voiced, 16000);
  for (let i = 0; i < 10; i++) updateProsodyFromByteTimeDomain(tracker, silent, 16000);

  const summary = finalizeProsody(tracker);
  assert.ok(summary.sampleCount > 0);
  assert.ok(summary.pauseRatio >= 0);
  assert.ok(summary.prosodyScore >= 0);
});

test('session scoring includes speech-face and prosody metrics when provided', () => {
  const session = buildInterviewSession({
    userId: 'user-1',
    settings,
    evaluations: [{
      questionText: 'Explain hooks.',
      score: 80,
      feedback: 'Good',
      skipped: false,
      userAnswer: 'Hooks let you use state in function components.',
      wpm: 120,
      fillerWords: 1,
      speechClarity: 85,
      vocalEnergy: 80,
      metrics: { relevance: 80, clarity: 85, professionalism: 85 },
    }],
    questionCount: 1,
    faceTimeline: [
      { timestamp: 1, emotion: 'neutral', confidence: 80, attention: 82, eyeContact: 84, headPose: 86, speechFaceSync: 88 },
    ],
    cameraEnabled: true,
    clarity: 0,
    fillerWords: 0,
    energy: 0,
    slouchingCount: 0,
    fidgetingCount: 0,
    analysisFrameCount: 10,
    blinkCount: 10,
    faceDetectedFrameCount: 100,
    faceAnalysisFrameCount: 100,
    speechFaceSync: 88,
    listeningPresence: 82,
    answeringPresence: 86,
    pitchVariation: 78,
    pauseRatio: 30,
    prosodyScore: 80,
    coachingMoments: [{
      timestamp: 12,
      durationSec: 3,
      category: 'eye_contact',
      severity: 'watch',
      title: 'Eye contact dipped',
      tip: 'Look back at the camera.',
      phase: 'listening',
    }],
    duration: 60,
    createdAt: 'timestamp',
  });

  assert.equal(session.metrics.speechFaceSync, 88);
  assert.equal(session.metrics.listeningPresence, 82);
  assert.equal(session.metrics.answeringPresence, 86);
  assert.equal(session.metrics.prosodyScore, 80);
  assert.equal(session.coachingMoments?.length, 1);
  assert.ok(session.metrics.videoScore > 0);
  assert.ok(session.metrics.audioScore > 0);
});

test('answer quality remains the primary signal even when delivery evidence is strong', () => {
  const session = buildInterviewSession({
    userId: 'user-1',
    settings,
    evaluations: [{
      questionText: 'Explain component state.',
      score: 30,
      feedback: 'The answer is incomplete.',
      skipped: false,
      userAnswer: 'It stores things.',
      wpm: 125,
      fillerWords: 0,
      speechClarity: 95,
      vocalEnergy: 90,
      metrics: { relevance: 30, clarity: 95, professionalism: 40 },
    }],
    questionCount: 1,
    faceTimeline: [
      { timestamp: 1, emotion: 'neutral', confidence: 95, attention: 95, eyeContact: 95, headPose: 95 },
    ],
    cameraEnabled: true,
    clarity: 0,
    fillerWords: 0,
    energy: 0,
    slouchingCount: 0,
    fidgetingCount: 0,
    analysisFrameCount: 10,
    blinkCount: 12,
    faceDetectedFrameCount: 100,
    faceAnalysisFrameCount: 100,
    duration: 60,
    createdAt: 'timestamp',
  });

  assert.equal(session.metrics.textualScore, 32);
  assert.ok(session.metrics.audioScore >= 90);
  assert.ok(session.metrics.videoScore >= 90);
  assert.ok(session.score < 60);
});

test('skipped questions pull content down instead of padding with optimistic defaults', () => {
  const session = buildInterviewSession({
    userId: 'user-1',
    settings,
    evaluations: [
      {
        questionText: 'Q1',
        score: 90,
        feedback: '',
        skipped: false,
        userAnswer: 'A detailed answer about React state and hooks.',
        wpm: 130,
        fillerWords: 0,
        speechClarity: 90,
        vocalEnergy: 85,
        metrics: { relevance: 90, clarity: 90, professionalism: 90 },
      },
      { questionText: 'Q2', score: 0, feedback: '', skipped: true, userAnswer: '', wpm: 0 },
      { questionText: 'Q3', score: 0, feedback: '', skipped: true, userAnswer: '', wpm: 0 },
      { questionText: 'Q4', score: 0, feedback: '', skipped: true, userAnswer: '', wpm: 0 },
    ],
    questionCount: 4,
    faceTimeline: [
      { timestamp: 1, emotion: 'neutral', confidence: 90, attention: 90, eyeContact: 90, headPose: 90 },
    ],
    cameraEnabled: true,
    clarity: 0,
    fillerWords: 0,
    energy: 0,
    slouchingCount: 0,
    fidgetingCount: 0,
    analysisFrameCount: 10,
    blinkCount: 10,
    faceDetectedFrameCount: 100,
    faceAnalysisFrameCount: 100,
    duration: 60,
    createdAt: 'timestamp',
  });

  assert.equal(session.answeredCount, 1);
  assert.equal(session.skippedCount, 3);
  assert.equal(session.coverageScore, 25);
  assert.equal(session.averageRelevance, 23);
  assert.ok(session.metrics.textualScore < 30);
  assert.ok(session.score < 55, `one strong answer + three skips should stay under 55, got ${session.score}`);
});

test('strong complete interviews are not dragged down by missing optional signals', () => {
  const session = buildInterviewSession({
    userId: 'user-1',
    settings,
    evaluations: [{
      questionText: 'Explain hooks.',
      score: 92,
      feedback: 'Excellent',
      skipped: false,
      userAnswer: 'Hooks let function components manage state and side effects.',
      wpm: 128,
      fillerWords: 0,
      speechClarity: 94,
      vocalEnergy: 88,
      metrics: { relevance: 94, clarity: 94, professionalism: 90 },
    }],
    questionCount: 1,
    faceTimeline: [
      { timestamp: 1, emotion: 'neutral', confidence: 92, attention: 94, eyeContact: 93, headPose: 91 },
    ],
    cameraEnabled: true,
    clarity: 0,
    fillerWords: 0,
    energy: 0,
    slouchingCount: 0,
    fidgetingCount: 0,
    analysisFrameCount: 0,
    blinkCount: 0,
    faceDetectedFrameCount: 100,
    faceAnalysisFrameCount: 100,
    duration: 10,
    createdAt: 'timestamp',
  });

  assert.ok(session.metrics.textualScore >= 90);
  assert.ok(session.score >= 85, `strong complete session should stay high, got ${session.score}`);
});

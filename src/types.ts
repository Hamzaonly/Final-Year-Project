
import { LucideIcon } from 'lucide-react';

// ===== Core Models =====

export interface Question {
  id: string;
  interviewId: string;
  questionNumber: number;
  questionText: string;
  userAnswer?: string;
  audioTranscript?: string;
  score?: number;
  feedback?: string;
}

// ===== Interview Session Types =====

export interface InterviewSettings {
  jobRole: string;
  industry: string;
  keySkills: string;
  difficulty: string;
  numQuestions: string;
  persona: string;
  voiceTone: string;
  category: string;
}

export interface EvaluationEntry {
  questionText: string;
  score: number;
  feedback: string;
  skipped: boolean;
  userAnswer: string;
  wpm: number;
  fillerWords?: number;
  speechClarity?: number;
  vocalEnergy?: number;
  codeSolution?: string;
  codeLanguage?: string;
  metrics?: {
    relevance: number;
    clarity: number;
    professionalism: number;
  };
  strengths?: string[];
  weaknesses?: string[];
}

export interface FaceTimelineEntry {
  timestamp: number;
  emotion: string;
  confidence: number;
  attention: number;
  eyeContact?: number;
  headPose?: number;
  blinkCount?: number;
  mouthOpenness?: number;
  speechFaceSync?: number;
  phase?: 'asking' | 'listening' | 'evaluating' | 'other';
}

export interface CoachingMoment {
  timestamp: number;
  durationSec: number;
  category: 'eye_contact' | 'speech_face_sync' | 'pause' | 'presence' | 'prosody' | 'posture';
  severity: 'info' | 'watch' | 'focus';
  title: string;
  tip: string;
  phase?: 'asking' | 'listening' | 'evaluating' | 'other';
}

export interface SessionMetrics {
  clarity: number;
  fillerWords: number;
  energy: number;
  faceConfidence: number;
  attention: number;
  dominantEmotion: string;
  emotionBreakdown: Record<string, number>;
  wpm: number;
  slouchingPercent: number;
  fidgetScore: number;
  blinkCount: number;
  blinkRate: number;
  facePresence: number;
  eyeContact: number;
  headStability: number;
  /** Mouth motion vs mic energy alignment (0–100). */
  speechFaceSync: number;
  /** Gaze/posture while the interviewer is speaking (0–100). */
  listeningPresence: number;
  /** Gaze/posture while the candidate is answering (0–100). */
  answeringPresence: number;
  /** Pitch variation estimate while answering (0–100). */
  pitchVariation: number;
  /** Share of answering time spent in low-energy pauses (0–100). */
  pauseRatio: number;
  /** Delivery continuity from pauses + pitch (0–100). */
  prosodyScore: number;
  textualScore: number;
  audioScore: number;
  videoScore: number;
}

export interface SessionData {
  userId: string;
  role: string;
  industry: string;
  keySkills: string;
  difficulty: string;
  persona: string;
  voiceTone: string;
  category?: string;
  date: string;
  score: number;
  coverageScore: number;
  skippedCount: number;
  answeredCount: number;
  averageRelevance: number;
  metrics: SessionMetrics;
  faceTimeline: FaceTimelineEntry[];
  coachingMoments?: CoachingMoment[];
  evaluations: EvaluationEntry[];
  duration: number;
  createdAt: unknown;
}

export interface DashboardInterview {
  id: string;
  role: string;
  industry?: string;
  difficulty?: string;
  persona?: string;
  date: string;
  score: number;
  duration?: number;
  coverageScore?: number;
  answeredCount?: number;
  skippedCount?: number;
  averageRelevance?: number;
  metrics?: Partial<SessionMetrics>;
  evaluations?: EvaluationEntry[];
  createdAt?: unknown;
}

// ===== Persona Types =====

export interface Persona {
  id: string;
  name: string;
  description: string;
  longDescription: string;
  icon: LucideIcon;
  color: string;
  tone: string;
}

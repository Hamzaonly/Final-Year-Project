import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate, useParams } from 'react-router-dom';
import {
  VideoOff,
  Smile,
  Zap,
  Activity,
  Scan,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { serverTimestamp } from 'firebase/firestore';
import { authorizedFetch } from '@/src/services/apiClient';

import { INTERVIEWER_PERSONAS } from '@/src/constants/personas';
import { useAuth } from '@/src/lib/auth';
import { geminiService } from '@/src/services/geminiService';
import { saveInterview } from '@/src/services/interviewRepository';
import { buildInterviewSession } from '@/src/services/interviewScoringService';
import { consumeCredits, startCreditSession } from '@/src/services/creditsApi';
import { InterviewComplete } from '@/src/components/interview/InterviewComplete';
import { InterviewPreflight } from '@/src/components/interview/InterviewPreflight';
import { InterviewSettingsModal } from '@/src/components/interview/InterviewSettingsModal';
import { MediaPermissionGuide } from '@/src/components/interview/MediaPermissionGuide';
import { CodeEditor } from '@/src/components/interview/CodeEditor';
import { InterviewControlDock } from '@/src/components/interview/InterviewControlDock';
import { Question, EvaluationEntry, FaceTimelineEntry } from '@/src/types';
import { analyzeVideoFrame, loadFaceAnalysisModels, resetFaceAnalysisSession } from '@/src/services/videoAnalysisService';
import { initializeModels, analyzeFrame } from '@/src/services/gesturePostureService';
import {
  analyzeFillerWords,
  chooseBestTranscript,
  chooseRecognitionAlternative,
  joinTranscriptParts,
  mergeTranscriptWithOverlap,
} from '@/src/services/speechAnalysisService';
import {
  createPresenceTracker,
  finalizePresenceAnalysis,
  resetPresenceTracker,
  updatePresenceTracker,
  type InterviewPhase,
} from '@/src/services/presenceAnalysisService';
import {
  createProsodyTracker,
  finalizeProsody,
  resetProsodyTracker,
  updateProsodyFromByteTimeDomain,
} from '@/src/services/prosodyAnalysisService';

type InterviewStatus = 'asking' | 'listening' | 'thinking' | 'finished';

function getQuestionText(question: unknown): string {
  if (typeof question === 'string') return question;
  if (!question || typeof question !== 'object') return '';
  const candidate = question as Record<string, unknown>;
  return [candidate.questionText, candidate.question, candidate.text]
    .find((value): value is string => typeof value === 'string') ?? '';
}

type QuestionTargetSettings = {
  jobRole: string;
  industry: string;
  keySkills: string;
  difficulty: string;
  category: string;
};

function getQuestionHistoryKey(userId: string, settings: QuestionTargetSettings): string {
  const normalizedSkills = settings.keySkills
    .split(/[,;\n|]+/)
    .map((skill) => skill.trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join(',');
  const signature = [
    settings.jobRole,
    settings.industry,
    normalizedSkills,
    settings.difficulty,
    settings.category,
  ].join('|').toLowerCase();
  let hash = 2166136261;
  for (let index = 0; index < signature.length; index += 1) {
    hash ^= signature.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `aura_question_history_${userId}_${(hash >>> 0).toString(36)}`;
}

function readQuestionHistory(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, 60)
      : [];
  } catch {
    localStorage.removeItem(key);
    return [];
  }
}

function saveQuestionHistory(key: string, questionTexts: string[]): void {
  const unique = Array.from(new Set(questionTexts.map((text) => text.trim()).filter(Boolean)));
  localStorage.setItem(key, JSON.stringify(unique.slice(0, 60)));
}

function getPreferredRecordingMimeType(): string | undefined {
  return [
    'audio/webm;codecs=opus',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/webm',
    'audio/ogg',
  ].find((mimeType) => MediaRecorder.isTypeSupported(mimeType));
}

function finishMediaRecording(recorder: MediaRecorder | null, chunks: Blob[]): Promise<Blob | null> {
  if (!recorder) return Promise.resolve(null);
  const mimeType = recorder.mimeType || chunks[0]?.type || 'audio/webm';
  if (recorder.state === 'inactive') {
    return Promise.resolve(chunks.length > 0 ? new Blob(chunks, { type: mimeType }) : null);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(chunks.length > 0 ? new Blob(chunks, { type: mimeType }) : null);
    };
    recorder.addEventListener('stop', finish, { once: true });
    try {
      recorder.requestData();
      recorder.stop();
    } catch {
      finish();
    }
    window.setTimeout(finish, 2000);
  });
}

export default function InterviewLive() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [isStarted, setIsStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [creditError, setCreditError] = useState('');
  const [videoReady, setVideoReady] = useState(false);
  const [showPermissionGuide, setShowPermissionGuide] = useState(false);
  const [permissionErrorType, setPermissionErrorType] = useState<'insecure' | 'denied' | 'other' | null>(null);
  const [activeGuideTab, setActiveGuideTab] = useState('desktop-browsers');

  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [persona, setPersona] = useState(INTERVIEWER_PERSONAS[0].name);
  const [voiceTone, setVoiceTone] = useState('Neutral');
  const [jobRole, setJobRole] = useState('');
  const [industry, setIndustry] = useState('');
  const [keySkills, setKeySkills] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [category, setCategory] = useState('technical');
  const [codeText, setCodeText] = useState('// Write your JS solution here...\nfunction solve() {\n  \n}');
  const [codeLanguage, setCodeLanguage] = useState('javascript');
  const [showSettings, setShowSettings] = useState(false);
  const [showLiveHud, setShowLiveHud] = useState(true);
  const [silenceHint, setSilenceHint] = useState('');
  const silenceTimeRef = useRef(0);
  const energyRef = useRef(30);
  const answerEnergySamplesRef = useRef({ sum: 0, count: 0 });

  const [transcript, setTranscript] = useState('');
  const [feedback, setFeedback] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [creditsRemaining, setCreditsRemaining] = useState<number | null>(null);
  const [status, setStatus] = useState<InterviewStatus>('asking');
  const maxCreditSecondsRef = useRef<number | null>(null);
  const secondsPerCreditRef = useRef(30);
  const creditsConsumedRef = useRef(false);
  const finishingRef = useRef(false);

  const [evaluations, setEvaluations] = useState<EvaluationEntry[]>([]);

  // New gesture, posture, and blink tracking states/refs
  const [gestureStats, setGestureStats] = useState({
    currentGesture: 'none',
    isSlouching: false,
    isFidgeting: false,
  });

  const [slouchingCount, setSlouchingCount] = useState(0);
  const [fidgetingCount, setFidgetingCount] = useState(0);
  const [totalAnalysisFrames, setTotalAnalysisFrames] = useState(0);

  const listeningStartRef = useRef<number>(0);

  // Refs to avoid stale closures in the frame analysis loop
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const transcriptRef = useRef(transcript);
  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const [metrics, setMetrics] = useState({
    energy: 0,
    clarity: 0,
    fillerWords: 0,
  });


  const [faceStats, setFaceStats] = useState({
    dominantEmotion: 'No Face Detected',
    confidenceScore: 0,
    attentionLevel: 0,
    eyeContactScore: 0,
    headPoseScore: 0,
    blinkCount: 0,
    speechFaceSync: 0,
    faceDetected: false
  });
  const [faceTimeline, setFaceTimeline] = useState<FaceTimelineEntry[]>([]);
  const [faceAnalysisFrames, setFaceAnalysisFrames] = useState(0);
  const [faceDetectedFrames, setFaceDetectedFrames] = useState(0);
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const secondsRef = useRef(0);
  const presenceTrackerRef = useRef(createPresenceTracker());
  const prosodyTrackerRef = useRef(createProsodyTracker());

  const mobileVideoRef = useRef<HTMLVideoElement>(null);
  const desktopVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const recognitionBaseTranscriptRef = useRef('');
  const recognitionCycleTranscriptRef = useRef('');
  const recognitionRestartTimerRef = useRef<number | null>(null);
  const speechContextRef = useRef<string[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const personaData = INTERVIEWER_PERSONAS.find((p) => p.name === persona) || INTERVIEWER_PERSONAS[0];

  const personaColorMap: Record<string, string> = {
    emerald: 'text-emerald-500 bg-emerald-500/20',
    red: 'text-red-500 bg-red-500/20',
    teal: 'text-teal-500 bg-teal-500/20',
    amber: 'text-amber-500 bg-amber-500/20',
    pink: 'text-pink-500 bg-pink-500/20',
    blue: 'text-blue-500 bg-blue-500/20',
  };

  const personaColors = personaColorMap[personaData.color] || 'text-teal-500 bg-teal-500/20';

  const getStoredSettings = () => {
    const fallback = {
      jobRole: 'Professional',
      industry: '',
      keySkills: '',
      difficulty: 'medium',
      numQuestions: '4',
      persona: INTERVIEWER_PERSONAS[0].name,
      voiceTone: 'Neutral',
      category: 'technical',
    };

    try {
      const stored = sessionStorage.getItem(`interview_settings_${id}`);
      if (!stored) return fallback;
      const parsed = JSON.parse(stored);
      return parsed && typeof parsed === 'object' ? { ...fallback, ...parsed } : fallback;
    } catch {
      sessionStorage.removeItem(`interview_settings_${id}`);
      return fallback;
    }
  };

  const clarityRef = useRef(metrics.clarity);
  useEffect(() => {
    clarityRef.current = metrics.clarity;
  }, [metrics.clarity]);

  useEffect(() => {
    speechContextRef.current = [
      jobRole,
      keySkills,
      getQuestionText(questions[currentQuestionIdx]),
    ];
  }, [jobRole, keySkills, questions, currentQuestionIdx]);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 5;

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = '';
      let totalConfidence = 0;
      let resultCount = 0;

      // Reconstruct the exact transcript of the current session
      for (let i = 0; i < event.results.length; ++i) {
        const result = event.results[i];
        const alternatives = Array.from(
          { length: Math.min(result.length ?? 1, 5) },
          (_, index) => ({
            transcript: String(result[index]?.transcript ?? ''),
            confidence: Number(result[index]?.confidence ?? 0),
          }),
        );
        const selected = chooseRecognitionAlternative(alternatives, speechContextRef.current);

        if (result.isFinal) {
          finalTranscript = joinTranscriptParts(finalTranscript, selected.transcript);
          totalConfidence += selected.confidence ?? 0;
          resultCount++;
        } else {
          interimTranscript = joinTranscriptParts(interimTranscript, selected.transcript);
        }
      }

      const cycleTranscript = joinTranscriptParts(finalTranscript, interimTranscript);
      recognitionCycleTranscriptRef.current = cycleTranscript;
      const displayTranscript = mergeTranscriptWithOverlap(
        recognitionBaseTranscriptRef.current,
        cycleTranscript,
      );
      transcriptRef.current = displayTranscript;
      setTranscript(displayTranscript);

      const fillerCount = analyzeFillerWords(displayTranscript).total;

      let clarityValue = clarityRef.current;
      if (resultCount > 0) {
        clarityValue = Math.round((totalConfidence / resultCount) * 100);
      }

      setMetrics((prev) => ({
        ...prev,
        clarity: Math.round(clarityValue),
        fillerWords: fillerCount,
      }));
    };

    recognition.onerror = (event: any) => {
      console.warn('Speech recognition error event:', event.error);

      if (event.error === 'network') {
        setFeedback('Speech recognition network issue. Trying to reconnect...');
      }
      if (event.error === 'not-allowed') {
        setFeedback('Microphone permission denied. Please allow microphone access.');
      }
    };

    recognition.onend = () => {
      if (statusRef.current !== 'listening') return;
      recognitionBaseTranscriptRef.current = mergeTranscriptWithOverlap(
        recognitionBaseTranscriptRef.current,
        recognitionCycleTranscriptRef.current,
      );
      transcriptRef.current = recognitionBaseTranscriptRef.current;
      setTranscript(recognitionBaseTranscriptRef.current);
      recognitionCycleTranscriptRef.current = '';
      recognitionRestartTimerRef.current = window.setTimeout(() => {
        if (statusRef.current !== 'listening') return;
        try {
          recognition.start();
        } catch (error) {
          console.warn('Could not restart browser speech recognition:', error);
        }
      }, 150);
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.abort();
      } catch (e) { }
      if (recognitionRestartTimerRef.current !== null) {
        window.clearTimeout(recognitionRestartTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isStarted && status === 'listening' && streamRef.current) {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      const audioContext = audioContextRef.current;
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      analyserRef.current = analyser;

      const source = audioContext.createMediaStreamSource(streamRef.current);
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.fftSize);
      let lastUpdate = 0;

      const updateEnergy = (time: number) => {
        if (!analyserRef.current) return;

        analyserRef.current.getByteTimeDomainData(dataArray);
        let sumSquares = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const normalized = (dataArray[i] - 128) / 128;
          sumSquares += normalized * normalized;
        }
        const rms = Math.sqrt(sumSquares / dataArray.length);
        const decibels = 20 * Math.log10(Math.max(rms, 0.0001));
        const energyValue = Math.round(Math.min(100, Math.max(0, ((decibels + 55) / 43) * 100)));

        if (statusRef.current === 'listening') {
          updateProsodyFromByteTimeDomain(
            prosodyTrackerRef.current,
            dataArray,
            audioContext.sampleRate,
          );
        }

        if (time - lastUpdate > 100) {
          if (energyValue > 3) {
            answerEnergySamplesRef.current.sum += energyValue;
            answerEnergySamplesRef.current.count += 1;
          }
          setMetrics((prev) => ({
            ...prev,
            energy: energyValue,
          }));
          lastUpdate = time;
        }

        animationFrameRef.current = requestAnimationFrame(updateEnergy);
      };

      animationFrameRef.current = requestAnimationFrame(updateEnergy);
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (isStarted && status !== 'listening') {
        setMetrics((prev) => ({ ...prev, energy: 0 }));
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isStarted, status]);

  useEffect(() => {
    if (status === 'listening') {
      // 1. Web Speech API for real-time visual text feedback in the UI
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition && recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          console.warn('Recognition already started or error:', e);
        }
      } else {
        console.error('Local SpeechRecognition is not supported in this browser.');
      }

      // 2. MediaRecorder to capture high-quality raw audio for advanced backend transcription
      if (streamRef.current) {
        try {
          audioChunksRef.current = [];
          const audioStream = new MediaStream(streamRef.current.getAudioTracks());
          const preferredMimeType = getPreferredRecordingMimeType();
          const options: MediaRecorderOptions = {
            audioBitsPerSecond: 128_000,
            ...(preferredMimeType ? { mimeType: preferredMimeType } : {}),
          };

          const mediaRecorder = new MediaRecorder(audioStream, options);
          mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
              audioChunksRef.current.push(event.data);
            }
          };

          mediaRecorderRef.current = mediaRecorder;
          mediaRecorder.start(250);
        } catch (err) {
          console.error('Failed to initialize MediaRecorder:', err);
        }
      }
    } else {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) { }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch (e) { }
      }
    }
  }, [status]);

  useEffect(() => {
    async function loadQuestions() {
      const settings = getStoredSettings();
      const requestedCount = Math.min(10, Math.max(1, parseInt(settings.numQuestions, 10) || 4));
      const historyKey = getQuestionHistoryKey(user?.uid || 'anonymous', settings);
      const recentQuestions = readQuestionHistory(historyKey);

      setPersona(settings.persona);
      setVoiceTone(settings.voiceTone || 'Neutral');
      setDifficulty(settings.difficulty || 'medium');
      setCategory(settings.category || 'technical');

      const { correctSetupFieldsLocally, sanitizeGeneratedQuestions } = await import('@/src/services/setupTextCorrection');
      const originalSetup = {
        jobRole: settings.jobRole || '',
        industry: settings.industry || '',
        keySkills: settings.keySkills || '',
      };
      const cleanedSetup = correctSetupFieldsLocally(originalSetup);
      setJobRole(cleanedSetup.jobRole);
      setIndustry(cleanedSetup.industry);
      setKeySkills(cleanedSetup.keySkills);

      try {
        const q = await geminiService.generateQuestions(
          cleanedSetup.jobRole,
          cleanedSetup.industry,
          settings.difficulty,
          requestedCount,
          settings.persona,
          settings.voiceTone || 'Neutral',
          cleanedSetup.keySkills,
          settings.category || 'technical',
          recentQuestions,
        );

        let normalizedQuestions = Array.isArray(q)
          ? q
            .map((item: any, index: number) => {
              const questionText = getQuestionText(item);
              if (!questionText) return null;
              return {
                id: String(item?.id ?? `q-${index + 1}`),
                interviewId: String(id ?? 'live-session'),
                questionNumber: Number(item?.questionNumber ?? index + 1),
                questionText,
              } as Question;
            })
            .filter((item): item is Question => Boolean(item))
          : [];

        if (normalizedQuestions.length === 0) {
          console.error('No remote questions generated - using targeted offline generation');
          const { localAiService } = await import('@/src/services/localAiService');
          normalizedQuestions = localAiService.generateQuestions(
            cleanedSetup.jobRole,
            cleanedSetup.industry,
            settings.difficulty,
            requestedCount,
            settings.persona,
            settings.voiceTone || 'Neutral',
            cleanedSetup.keySkills,
            settings.category || 'technical',
            recentQuestions,
          ).map((question, index) => ({
            ...question,
            interviewId: String(id ?? 'live-session'),
            questionNumber: index + 1,
          }));
        }

        normalizedQuestions = sanitizeGeneratedQuestions(
          normalizedQuestions,
          cleanedSetup,
          originalSetup,
        );

        setQuestions(normalizedQuestions);
        saveQuestionHistory(historyKey, [
          ...normalizedQuestions.map((question) => question.questionText),
          ...recentQuestions,
        ]);
      } catch (error) {
        console.error('Error loading questions:', error);
        setFeedback('Questions could not be generated. Please return to setup and try again.');
      } finally {
        setIsLoading(false);
      }
    }

    loadQuestions();

    return () => {
      stopSpeech();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [id, user?.uid]);

  useEffect(() => {
    if (isStarted && status === 'asking' && questions[currentQuestionIdx]) {
      const questionText = getQuestionText(questions[currentQuestionIdx]);
      if (questionText) {
        speak(questionText);
      }
    }
  }, [currentQuestionIdx, questions, status, isStarted]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isStarted && status !== 'finished') {
      interval = setInterval(() => {
        setSeconds((s) => {
          const next = s + 1;
          const max = maxCreditSecondsRef.current;
          if (max != null) {
            const left = Math.max(0, max - next);
            const perCredit = Math.max(1, secondsPerCreditRef.current);
            setCreditsRemaining(left > 0 ? Math.ceil(left / perCredit) : 0);
          }
          return next;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isStarted, status]);

  useEffect(() => {
    secondsRef.current = seconds;
  }, [seconds]);

  useEffect(() => {
    energyRef.current = metrics.energy;
  }, [metrics.energy]);

  // Load the local Face Landmarker and the posture models independently.
  useEffect(() => {
    let isMounted = true;
    async function initAllModels() {
      try {
        await loadFaceAnalysisModels();
        if (isMounted) setIsModelsLoaded(true);
      } catch (err) {
        console.error('Error loading the Face Landmarker model:', err);
      }

      initializeModels().catch((err) => {
        console.warn('Posture/gesture models are unavailable; facial analysis will continue.', err);
      });
    }
    initAllModels();
    return () => {
      isMounted = false;
    };
  }, []);

  // 1. Real-time face, iris gaze, expression, head pose, and blink analysis.
  // Prefer requestVideoFrameCallback so every new camera frame is analyzed —
  // setInterval alone easily misses 100–150 ms blinks on soft webcams.
  useEffect(() => {
    if (!isStarted || isCameraOff || !isModelsLoaded || status === 'finished') return;

    let cancelled = false;
    let isAnalyzing = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let rafId = 0;
    let videoCallbackId: number | null = null;

    const runFaceAnalysis = async () => {
      if (cancelled || isAnalyzing) return;

      const videoEl = desktopVideoRef.current || mobileVideoRef.current;
      if (!videoEl || videoEl.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

      try {
        isAnalyzing = true;
        const result = await analyzeVideoFrame(videoEl);
        if (cancelled) return;

        setFaceAnalysisFrames((prev) => prev + 1);
        if (result.faceDetected) setFaceDetectedFrames((prev) => prev + 1);

        const phase: InterviewPhase =
          statusRef.current === 'asking' || statusRef.current === 'listening' || statusRef.current === 'thinking'
            ? (statusRef.current === 'thinking' ? 'evaluating' : statusRef.current)
            : 'other';
        const { speechFaceSync } = updatePresenceTracker(presenceTrackerRef.current, {
          timestamp: secondsRef.current,
          phase,
          eyeContact: result.eyeContactScore,
          attention: result.attentionLevel,
          headPose: result.headPoseScore,
          mouthOpenness: result.mouthOpenness,
          vocalEnergy: energyRef.current,
          faceDetected: result.faceDetected,
        });

        setFaceStats({
          dominantEmotion: result.dominantEmotion,
          confidenceScore: result.confidenceScore,
          attentionLevel: result.attentionLevel,
          eyeContactScore: result.eyeContactScore,
          headPoseScore: result.headPoseScore,
          blinkCount: result.blinkCount,
          speechFaceSync,
          faceDetected: result.faceDetected
        });

        if (result.faceDetected) {
          setFaceTimeline((prev) => {
            const currentSecond = secondsRef.current;
            if (prev.length > 0 && prev[prev.length - 1].timestamp === currentSecond) {
              return prev;
            }
            return [
              ...prev,
              {
                timestamp: currentSecond,
                emotion: result.dominantEmotion,
                confidence: result.confidenceScore,
                attention: result.attentionLevel,
                eyeContact: result.eyeContactScore,
                headPose: result.headPoseScore,
                blinkCount: result.blinkCount,
                mouthOpenness: result.mouthOpenness,
                speechFaceSync,
                phase,
              }
            ];
          });
        }

        const currentStatus = statusRef.current;
        if (currentStatus === 'listening') {
          if (energyRef.current < 28) {
            silenceTimeRef.current += 0.05;
            if (silenceTimeRef.current >= 3) {
              setSilenceHint('💡 AI Coach: Describe your thought process or state assumptions out loud to avoid silence!');
            }
          } else {
            silenceTimeRef.current = 0;
            setSilenceHint('');
          }
        } else {
          silenceTimeRef.current = 0;
          setSilenceHint('');
        }
      } catch (err) {
        console.warn("Error in live face analysis loop:", err);
      } finally {
        isAnalyzing = false;
      }
    };

    const videoEl = desktopVideoRef.current || mobileVideoRef.current;
    const canUseFrameCallback = Boolean(
      videoEl
      && typeof (videoEl as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback === 'function',
    );

    if (canUseFrameCallback && videoEl) {
      const video = videoEl as HTMLVideoElement & {
        requestVideoFrameCallback: (cb: (now: number, meta: unknown) => void) => number;
        cancelVideoFrameCallback: (id: number) => void;
      };
      const onFrame = () => {
        if (cancelled) return;
        void runFaceAnalysis();
        videoCallbackId = video.requestVideoFrameCallback(onFrame);
      };
      videoCallbackId = video.requestVideoFrameCallback(onFrame);
    } else {
      const tick = () => {
        if (cancelled) return;
        void runFaceAnalysis();
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
      // Fallback cadence if rAF stalls while tab is busy.
      intervalId = setInterval(() => { void runFaceAnalysis(); }, 50);
    }

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (videoCallbackId != null && videoEl && 'cancelVideoFrameCallback' in videoEl) {
        (videoEl as HTMLVideoElement & { cancelVideoFrameCallback: (id: number) => void })
          .cancelVideoFrameCallback(videoCallbackId);
      }
    };
  }, [isStarted, isCameraOff, isModelsLoaded]);

  // 2. Real-time Gesture and Posture Analysis Loop (Slower/Balanced: 450ms)
  useEffect(() => {
    if (!isStarted || isCameraOff || !isModelsLoaded || status === 'finished') return;

    let intervalId: any;
    let isAnalyzing = false;

    const runGestureAnalysis = async () => {
      if (isAnalyzing) return;

      const videoEl = desktopVideoRef.current || mobileVideoRef.current;
      if (!videoEl) return;

      try {
        isAnalyzing = true;
        const gestureResult = await analyzeFrame(videoEl);

        setGestureStats({
          currentGesture: gestureResult.gesture,
          isSlouching: gestureResult.slouching,
          isFidgeting: gestureResult.fidgeting,
        });

        if (gestureResult.poseDetected) {
          setTotalAnalysisFrames((prev) => prev + 1);
          if (gestureResult.slouching) {
            setSlouchingCount((prev) => prev + 1);
          }
          if (gestureResult.fidgeting) {
            setFidgetingCount((prev) => prev + 1);
          }
        }

        // Gesture Actions Router disabled per user request
      } catch (err) {
        console.warn("Error in live gesture analysis loop:", err);
      } finally {
        isAnalyzing = false;
      }
    };

    intervalId = setInterval(runGestureAnalysis, 450);

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [isStarted, isCameraOff, isModelsLoaded]);

  useEffect(() => {
    if (!isStarted || !streamRef.current) return;

    if (isCameraOff) {
      setVideoReady(false);
      return;
    }

    const previewElements = [mobileVideoRef.current, desktopVideoRef.current].filter(
      (el): el is HTMLVideoElement => Boolean(el)
    );

    if (previewElements.length === 0) return;

    previewElements.forEach((videoEl) => {
      videoEl.srcObject = streamRef.current;
      videoEl
        .play()
        .then(() => setVideoReady(true))
        .catch((playErr) => {
          console.error('Video play error:', playErr);
          setCameraError('Camera stream connected, but video playback failed.');
        });
    });
  }, [isStarted, isCameraOff]);

  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;

    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(text);

    // Dynamic local voice selection matching the persona
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const enVoices = voices.filter(v => v.lang.startsWith('en'));
      if (enVoices.length > 0) {
        if (persona.includes('Strict') || persona.includes('Tough')) {
          const maleVoice = enVoices.find(v => v.name.toLowerCase().includes('david') || v.name.toLowerCase().includes('male'));
          if (maleVoice) utterance.voice = maleVoice;
        } else if (persona.includes('Friendly') || persona.includes('Warm')) {
          const femaleVoice = enVoices.find(v => v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('hazel'));
          if (femaleVoice) utterance.voice = femaleVoice;
        } else {
          utterance.voice = enVoices[0];
        }
      }
    }

    switch (voiceTone) {
      case 'Warm':
        utterance.rate = 0.95;
        utterance.pitch = 1.1;
        break;
      case 'Formal':
        utterance.rate = 1.0;
        utterance.pitch = 0.9;
        break;
      case 'Assertive':
        utterance.rate = 1.05;
        utterance.pitch = 1.0;
        break;
      default:
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
    }

    window.speechSynthesis.speak(utterance);
  };

  const startInterview = async () => {
    setCameraError('');
    setCreditError('');
    setVideoReady(false);
    setPermissionErrorType(null);
    resetFaceAnalysisSession();
    resetPresenceTracker(presenceTrackerRef.current);
    resetProsodyTracker(prosodyTrackerRef.current);
    setFaceTimeline([]);
    setFaceAnalysisFrames(0);
    setFaceDetectedFrames(0);
    setSlouchingCount(0);
    setFidgetingCount(0);
    setTotalAnalysisFrames(0);
    creditsConsumedRef.current = false;
    finishingRef.current = false;

    try {
      const creditSession = await startCreditSession();
      maxCreditSecondsRef.current = creditSession.maxSeconds;
      secondsPerCreditRef.current = creditSession.secondsPerCredit || 30;
      setCreditsRemaining(creditSession.credits);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not verify practice credits.';
      const needsRestart = /404|Failed to fetch|NetworkError|credits service|not configured/i.test(message);
      setCreditError(
        needsRestart
          ? `${message} Restart the app server (stop npm run dev, then start it again), refresh this page, and retry.`
          : message,
      );
      return;
    }

    // Detect browser and OS to pre-select correct instructions tab
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    const isAndroid = /Android/i.test(navigator.userAgent);

    if (window.isSecureContext === false || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const isHTTP = window.isSecureContext === false;
      const errorMsg = isHTTP
        ? 'Camera/Microphone access requires a secure connection (HTTPS). Since this page is loaded over HTTP, the browser blocked access.'
        : 'Your browser or device does not support camera/microphone recording. Please try a modern browser like Chrome or Safari.';

      setCameraError(errorMsg);
      setPermissionErrorType(isHTTP ? 'insecure' : 'other');
      setActiveGuideTab(isHTTP ? 'local-dev' : (isIOS ? 'ios-safari' : (isAndroid ? 'android-chrome' : 'desktop-browsers')));
      setShowPermissionGuide(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, min: 15 },
          facingMode: 'user',
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: { ideal: 1 },
          sampleRate: { ideal: 48_000 },
        },
      });
      streamRef.current = stream;
      setIsStarted(true);
      setStatus('asking');
    } catch (err: any) {
      console.error('Camera/Mic error:', err);
      let errorMsg = 'Unable to access camera and microphone.';
      let errType: 'insecure' | 'denied' | 'other' = 'other';

      if (err.name === 'NotAllowedError' || err.message?.includes('Permission denied')) {
        errorMsg = 'Camera/Microphone permission was denied. Click "How to Allow" below for step-by-step instructions.';
        errType = 'denied';
        setActiveGuideTab(isIOS ? 'ios-safari' : (isAndroid ? 'android-chrome' : 'desktop-browsers'));
        setShowPermissionGuide(true);
      } else if (err.name === 'NotFoundError') {
        errorMsg = 'No camera or microphone found. Please connect your devices and try again.';
      } else if (err.name === 'NotReadableError') {
        errorMsg = 'Camera or microphone is being used by another application. Please close other apps and retry.';
      } else if (err.name === 'OverconstrainedError') {
        errorMsg = 'Your camera settings are incompatible with this application.';
      }

      setCameraError(errorMsg);
      setPermissionErrorType(errType);
    }
  };

  const toggleMicrophone = () => {
    const muted = !isMuted;
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
    setIsMuted(muted);
  };

  const toggleCamera = () => {
    const cameraOff = !isCameraOff;
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !cameraOff;
    });
    setIsCameraOff(cameraOff);
  };

  const finishInterview = async (completedEvaluations: EvaluationEntry[]) => {
    if (!id || !user || finishingRef.current) return;
    finishingRef.current = true;

    setStatus('finished');
    const sessionSeconds = secondsRef.current || seconds;

    if (!creditsConsumedRef.current) {
      creditsConsumedRef.current = true;
      try {
        await consumeCredits(sessionSeconds, id);
      } catch (err) {
        console.warn('Could not consume interview credits:', err);
      }
    }

    const storedSettings = getStoredSettings();
    const presenceSummary = finalizePresenceAnalysis(presenceTrackerRef.current);
    const prosodySummary = finalizeProsody(prosodyTrackerRef.current);

    const session = buildInterviewSession({
      userId: user.uid,
      settings: { ...storedSettings, persona, voiceTone, category },
      evaluations: completedEvaluations,
      questionCount: questions.length,
      faceTimeline,
      cameraEnabled: !isCameraOff,
      clarity: metrics.clarity,
      fillerWords: metrics.fillerWords,
      energy: metrics.energy,
      slouchingCount,
      fidgetingCount,
      analysisFrameCount: totalAnalysisFrames,
      blinkCount: faceStats.blinkCount,
      faceDetectedFrameCount: faceDetectedFrames,
      faceAnalysisFrameCount: faceAnalysisFrames,
      speechFaceSync: presenceSummary.speechFaceSync,
      listeningPresence: presenceSummary.listeningPresence,
      answeringPresence: presenceSummary.answeringPresence,
      pitchVariation: prosodySummary.pitchVariation,
      pauseRatio: prosodySummary.pauseRatio,
      prosodyScore: prosodySummary.prosodyScore,
      coachingMoments: [
        ...presenceSummary.coachingMoments,
        ...(prosodySummary.pitchVariation > 0 && prosodySummary.pitchVariation < 55
          ? [{
            timestamp: Math.max(0, sessionSeconds - 1),
            durationSec: 0,
            category: 'prosody' as const,
            severity: 'watch' as const,
            title: 'Delivery sounded flat',
            tip: 'Vary pitch slightly on key phrases so answers sound engaged rather than monotone.',
            phase: 'listening' as const,
          }]
          : []),
        ...(prosodySummary.pauseRatio > 48
          ? [{
            timestamp: Math.max(0, sessionSeconds - 1),
            durationSec: 0,
            category: 'prosody' as const,
            severity: 'info' as const,
            title: 'Frequent pauses while answering',
            tip: 'Short thinking pauses are fine; fill longer gaps by outlining your structure out loud.',
            phase: 'listening' as const,
          }]
          : []),
      ],
      duration: sessionSeconds,
      createdAt: serverTimestamp(),
    });

    // The complete report is cached synchronously inside saveInterview before
    // the cloud write begins. Do not hold the results screen behind network
    // latency; Firestore synchronization can finish in the background.
    void saveInterview(id, session);
    navigate(`/results/${id}`);
  };

  useEffect(() => {
    const max = maxCreditSecondsRef.current;
    if (!isStarted || status === 'finished' || max == null) return;
    if (seconds >= max) {
      void finishInterview(evaluations);
    }
    // finishInterview closes over latest evaluations; only trigger on seconds boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds, isStarted, status]);

  const handleNextQuestion = async (evaluation?: {
    score: number;
    feedback: string;
    userAnswer: string;
    strengths?: string[];
    weaknesses?: string[];
    wpm?: number;
    fillerWords?: number;
    speechClarity?: number;
    vocalEnergy?: number;
    codeSolution?: string;
    codeLanguage?: string;
    metrics?: { relevance: number; clarity: number; professionalism: number };
  }) => {
    stopSpeech();
    const activeQuestionText =
      getQuestionText(questions[currentQuestionIdx]) || `Question ${currentQuestionIdx + 1}`;

    const currentResult = evaluation
      ? {
        questionText: activeQuestionText,
        score: evaluation.score,
        feedback: evaluation.feedback,
        strengths: evaluation.strengths,
        weaknesses: evaluation.weaknesses,
        userAnswer: evaluation.userAnswer,
        skipped: false,
        wpm: evaluation.wpm || 0,
        fillerWords: evaluation.fillerWords ?? 0,
        speechClarity: evaluation.speechClarity ?? evaluation.metrics?.clarity ?? 0,
        vocalEnergy: evaluation.vocalEnergy ?? 0,
        codeSolution: evaluation.codeSolution || '',
        codeLanguage: evaluation.codeLanguage || '',
        metrics: evaluation.metrics || {
          relevance: Math.max(60, evaluation.score),
          clarity: Math.max(60, evaluation.score),
          professionalism: Math.max(60, evaluation.score),
        },
      }
      : {
        questionText: activeQuestionText,
        score: 0,
        feedback: 'You skipped this question. Even a 30-second answer with one example would improve your score — try stating the main idea first, then one supporting detail.',
        userAnswer: '',
        skipped: true,
        wpm: 0,
        fillerWords: 0,
        speechClarity: 0,
        vocalEnergy: 0,
        codeSolution: '',
        codeLanguage: '',
        metrics: {
          relevance: 0,
          clarity: 0,
          professionalism: 0,
        },
      };

    const updatedEvaluations = [...evaluations, currentResult];
    setEvaluations(updatedEvaluations);

    if (currentQuestionIdx < questions.length - 1) {
      setCurrentQuestionIdx((prev) => prev + 1);
      setTranscript('');
      setFeedback('');
      setMetrics({ energy: 0, clarity: 0, fillerWords: 0 });
      setCodeText('// Write your JS solution here...\nfunction solve() {\n  \n}');
      setCodeLanguage('javascript');
      setStatus('asking');
      return;
    }

    await finishInterview(updatedEvaluations);
  };

  const handlePrimaryAction = async () => {
    if (status === 'asking') {
      stopSpeech();
      answerEnergySamplesRef.current = { sum: 0, count: 0 };
      recognitionBaseTranscriptRef.current = '';
      recognitionCycleTranscriptRef.current = '';
      listeningStartRef.current = Date.now();
      setMetrics({ energy: 0, clarity: 0, fillerWords: 0 });
      setStatus('listening');
      return;
    }

    if (status === 'listening') {
      const latestBrowserTranscript = mergeTranscriptWithOverlap(
        recognitionBaseTranscriptRef.current,
        recognitionCycleTranscriptRef.current,
      ) || transcriptRef.current;
      const hasCodingAnswer = category === 'coding' && codeText.trim().length > 40;
      if (!latestBrowserTranscript.trim() && !hasCodingAnswer) {
        setFeedback('No answer detected. If you continue, this question will be marked as skipped.');
        return;
      }

      const answerEnergy = answerEnergySamplesRef.current.count > 0
        ? Math.round(answerEnergySamplesRef.current.sum / answerEnergySamplesRef.current.count)
        : 0;
      const answerDurationMs = Date.now() - listeningStartRef.current;
      const activeQuestionText =
        getQuestionText(questions[currentQuestionIdx]) || `Question ${currentQuestionIdx + 1}`;
      statusRef.current = 'thinking';
      const completedAudio = finishMediaRecording(mediaRecorderRef.current, audioChunksRef.current);
      setFeedback('');
      setStatus('thinking');
      setIsTranscribing(true);

      let finalAnswerText = latestBrowserTranscript;
      transcriptRef.current = finalAnswerText;
      setTranscript(finalAnswerText);

      // Query advanced backend STT model (Gemini-2.5 Multimodal) for high-accuracy text conversion
      try {
        const audioBlob = await completedAudio;
        if (audioBlob && audioBlob.size > 0) {
          const encodeContext = (value: string, maxLength: number) => encodeURIComponent(value.slice(0, maxLength));

          const response = await authorizedFetch('/api/audio/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': audioBlob.type || 'audio/webm',
              'X-Interview-Question': encodeContext(activeQuestionText, 500),
              'X-Transcript-Draft': encodeContext(finalAnswerText, 2000),
              'X-Job-Role': encodeContext(jobRole, 100),
              'X-Key-Skills': encodeContext(keySkills, 500),
            },
            body: audioBlob,
          });

          if (response.ok) {
            const result = await response.json();
            finalAnswerText = chooseBestTranscript(finalAnswerText, typeof result.text === 'string' ? result.text : '');
            transcriptRef.current = finalAnswerText;
            setTranscript(finalAnswerText);
          }
        }
      } catch (err) {
        console.warn('Backend Speech-to-Text transcription failed, using local browser transcription:', err);
      }

      // Clean likely speech-recognition mistakes using the active question as
      // context. The service preserves meaning, grammar, repetitions, and fillers.
      finalAnswerText = await geminiService.refineTranscript(
        activeQuestionText,
        finalAnswerText,
        jobRole,
        keySkills,
      );
      transcriptRef.current = finalAnswerText;
      setTranscript(finalAnswerText);
      setIsTranscribing(false);

      const evaluationResult = await geminiService.evaluateAnswer(
        activeQuestionText,
        finalAnswerText,
        persona,
        voiceTone,
        jobRole,
        industry,
        difficulty,
        keySkills,
        category,
        category === 'coding' ? codeText : undefined,
        category === 'coding' ? codeLanguage : undefined
      );

      const evaluation = {
        ...evaluationResult,
        userAnswer: finalAnswerText,
        wpm: answerDurationMs > 3000
          ? Math.round(finalAnswerText.trim().split(/\s+/).filter(Boolean).length / (answerDurationMs / 60000))
          : 0,
        fillerWords: analyzeFillerWords(finalAnswerText).total,
        speechClarity: metrics.clarity || evaluationResult.metrics?.clarity || 0,
        vocalEnergy: answerEnergy,
        codeSolution: category === 'coding' ? codeText : undefined,
        codeLanguage: category === 'coding' ? codeLanguage : undefined,
      };

      await handleNextQuestion(evaluation);
      return;
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-teal-400 border-t-transparent shadow-lg shadow-teal-500/20" />
        <p className="animate-pulse font-medium text-neutral-500">Initializing AI Interview Coach...</p>
      </div>
    );
  }

  if (!isStarted) {
    return (
      <InterviewPreflight
        cameraError={cameraError}
        creditError={creditError}
        onStart={startInterview}
        onOpenPermissionGuide={() => {
          const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
          const isAndroid = /Android/i.test(navigator.userAgent);
          if (!permissionErrorType) setPermissionErrorType(window.isSecureContext === false ? 'insecure' : 'denied');
          setActiveGuideTab(window.isSecureContext === false ? 'local-dev' : (isIOS ? 'ios-safari' : (isAndroid ? 'android-chrome' : 'desktop-browsers')));
          setShowPermissionGuide(true);
        }}
      />
    );
  }

  // Show completion screen when interview is finished
  if (status === 'finished') {
    return <InterviewComplete />;
  }

  const currentQuestion = questions[currentQuestionIdx];
  const currentQuestionText = getQuestionText(currentQuestion);

  const getQuestionFontSizeClass = (text?: string) => {
    if (!text) return 'text-lg sm:text-2xl lg:text-3xl';
    const length = text.length;
    if (length <= 90) return 'text-xl sm:text-3xl lg:text-4xl';
    if (length <= 150) return 'text-lg sm:text-2xl lg:text-3xl';
    if (length <= 220) return 'text-base sm:text-xl lg:text-2xl';
    if (length <= 320) return 'text-sm sm:text-lg lg:text-xl';
    return 'text-sm sm:text-base lg:text-lg';
  };

  const getCameraBorderClass = () => {
    if (isCameraOff) return 'border-white/10 shadow-black/40';
    if (!faceStats.faceDetected) return 'border-2 border-red-500/60 shadow-[0_0_25px_rgba(239,68,68,0.35)] animate-pulse';
    if (faceStats.attentionLevel < 65) return 'border-2 border-amber-500/60 shadow-[0_0_25px_rgba(245,158,11,0.35)]';
    if (faceStats.confidenceScore >= 80) return 'border-2 border-emerald-500/60 shadow-[0_0_25px_rgba(16,185,129,0.35)]';
    return 'border-2 border-teal-500/40 shadow-[0_0_20px_rgba(45, 212, 191,0.25)]';
  };

  return (
    <div className="fixed inset-0 h-[100dvh] w-full overflow-y-auto overscroll-contain bg-neutral-950 lg:overflow-hidden">
      {/* Dynamic gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-950" />

      {/* Animated background glows */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{
            scale: status === 'asking' ? [1, 1.08, 1] : 1,
            opacity: status === 'asking' ? [0.25, 0.4, 0.25] : 0.15,
          }}
          transition={{ duration: 3, repeat: Infinity }}
          className="absolute -top-1/4 left-1/4 w-[600px] h-[600px] rounded-full bg-teal-600/40 blur-3xl"
        />
        <motion.div
          animate={{
            scale: status === 'listening' ? [1, 1.08, 1] : 1,
            opacity: status === 'listening' ? [0.15, 0.25, 0.15] : 0.08,
          }}
          transition={{ duration: 3, repeat: Infinity, delay: 1 }}
          className="absolute -bottom-1/4 right-1/4 w-[600px] h-[600px] rounded-full bg-emerald-600/30 blur-3xl"
        />
      </div>

      {/* GOOGLE MEET STYLE 2-COLUMN LAYOUT */}
      <div className="relative z-10 flex min-h-full flex-col gap-2 px-2 pb-[calc(9.5rem+env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] sm:gap-4 sm:px-4 sm:pb-28 sm:pt-6 lg:h-full lg:min-h-0 lg:flex-row">

        {/* LEFT SIDE (50%) - USER CAMERA - FULLSCREEN VIDEO */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
          className={`relative flex h-[clamp(9.5rem,32dvh,16rem)] min-h-0 w-full flex-none items-center justify-center overflow-hidden rounded-[16px] bg-black shadow-2xl transition-all duration-500 sm:rounded-[28px] lg:h-full ${getCameraBorderClass()} ${category === 'coding' ? 'lg:w-[30%] lg:flex-none' : 'lg:flex-1'}`}
        >
          {!isCameraOff ? (
            <>
              <video
                ref={desktopVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => setVideoReady(true)}
                onError={(e) => {
                  console.error('Video error:', e);
                  setCameraError('Camera stream failed');
                }}
                className="w-full h-full object-cover scale-x-[-1]"
              />

              {!videoReady && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                    className="w-12 h-12 border-3 border-teal-500/30 border-t-teal-500 rounded-full"
                  />
                  <p className="text-sm text-neutral-400 mt-4">Initializing your camera...</p>
                </div>
              )}

              {/* AI Live Analysis HUD Overlay — compact on mobile, full on sm+ */}
              {showLiveHud && isModelsLoaded && videoReady && (
                <>
                  <div className="absolute left-2 right-2 top-2 z-20 flex items-center gap-2 rounded-xl border border-white/15 bg-zinc-950/85 px-2.5 py-2 text-white shadow-lg backdrop-blur-xl sm:hidden">
                    <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                    <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto text-[10px] font-semibold">
                      <span className={`shrink-0 ${faceStats.faceDetected ? 'text-emerald-300' : 'text-red-300'}`}>
                        {faceStats.faceDetected ? 'Face OK' : 'No face'}
                      </span>
                      <span className="shrink-0 text-white/30">·</span>
                      <span className="shrink-0 text-neutral-300">Att {faceStats.attentionLevel}%</span>
                      <span className="shrink-0 text-white/30">·</span>
                      <span className="shrink-0 text-neutral-300">Conf {faceStats.confidenceScore}%</span>
                      <span className="shrink-0 text-white/30">·</span>
                      <span className="shrink-0 uppercase text-neutral-300">{faceStats.dominantEmotion}</span>
                      {creditsRemaining != null && (
                        <>
                          <span className="shrink-0 text-white/30">·</span>
                          <span className={`shrink-0 ${creditsRemaining <= 10 ? 'text-amber-300' : 'text-neutral-300'}`}>
                            {creditsRemaining} cr
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLiveHud(false)}
                      className="shrink-0 rounded p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white"
                      title="Hide HUD"
                      aria-label="Hide Live AI HUD"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="absolute right-3 top-3 z-20 hidden w-64 flex-col gap-3.5 rounded-[22px] border border-white/15 bg-zinc-950/85 p-5 text-left text-white shadow-[0_0_30px_rgba(0,0,0,0.6)] backdrop-blur-xl transition-all duration-300 sm:flex sm:right-6 sm:top-6">
                    {creditsRemaining != null && (
                      <div className={`rounded-xl px-3 py-2 text-xs font-semibold ${creditsRemaining <= 10 ? 'bg-amber-500/20 text-amber-200' : 'bg-white/10 text-white/80'}`}>
                        Credits left: {creditsRemaining}
                      </div>
                    )}
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-400">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                        Live AI Analysis
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded border border-teal-500/30 bg-teal-500/20 px-2 py-0.5 font-mono text-[8px] font-bold text-teal-300">
                          local_net
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowLiveHud(false)}
                          className="cursor-pointer rounded p-0.5 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
                          title="Hide HUD"
                          aria-label="Hide Live AI HUD"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-medium text-neutral-300">
                      <span className="flex items-center gap-2">
                        <Scan className="h-3.5 w-3.5 text-teal-400" />
                        Face Tracker
                      </span>
                      <span className={`font-bold ${faceStats.faceDetected ? 'text-emerald-400' : 'animate-pulse text-red-400'}`}>
                        {faceStats.faceDetected ? 'Detected' : 'Missing'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[10px] font-semibold">
                      <div className="rounded-lg bg-white/5 px-2 py-1.5 text-neutral-400">
                        Eye contact
                        <span className="mt-0.5 block text-xs font-bold text-white">{faceStats.eyeContactScore}%</span>
                      </div>
                      <div className="rounded-lg bg-white/5 px-2 py-1.5 text-neutral-400">
                        Speech–face
                        <span className="mt-0.5 block text-xs font-bold text-white">{faceStats.speechFaceSync}%</span>
                      </div>
                      <div className="rounded-lg bg-white/5 px-2 py-1.5 text-neutral-400">
                        Blinks
                        <span className="mt-0.5 block text-xs font-bold text-white">{faceStats.blinkCount}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-medium text-neutral-300">
                      <span className="flex items-center gap-2">
                        <Smile className="h-3.5 w-3.5 text-teal-400" />
                        Expression
                      </span>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-tight text-white">
                        {faceStats.dominantEmotion}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[10px] font-medium text-neutral-300">
                        <span className="flex items-center gap-2">
                          <Activity className="h-3.5 w-3.5 text-teal-400" />
                          Attention Level
                        </span>
                        <span className={`font-bold ${faceStats.attentionLevel >= 75 ? 'text-emerald-400' : faceStats.attentionLevel >= 50 ? 'text-teal-400' : 'text-red-400'}`}>
                          {faceStats.attentionLevel}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full shadow-[0_0_8px] transition-all duration-300 ${faceStats.attentionLevel >= 75
                              ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-emerald-500/50'
                              : faceStats.attentionLevel >= 50
                                ? 'bg-gradient-to-r from-teal-500 to-teal-400 shadow-teal-500/50'
                                : 'bg-gradient-to-r from-red-500 to-orange-400 shadow-red-500/50'
                            }`}
                          style={{ width: `${faceStats.attentionLevel}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[10px] font-medium text-neutral-300">
                        <span className="flex items-center gap-2">
                          <Zap className="h-3.5 w-3.5 text-teal-400" />
                          Visual Confidence
                        </span>
                        <span className="font-bold text-teal-300">{faceStats.confidenceScore}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-400 shadow-[0_0_8px_rgba(45, 212, 191,0.5)] transition-all duration-300"
                          style={{ width: `${faceStats.confidenceScore}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-neutral-800 to-black flex flex-col items-center justify-center gap-4">
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <VideoOff className="w-20 h-20 text-neutral-600" />
              </motion.div>
              <span className="text-xl font-semibold text-neutral-500">Camera Off</span>
            </div>
          )}

          {/* Posture Slouching Alert */}
          {gestureStats.isSlouching && (
            <div className="absolute left-1/2 top-20 z-30 flex max-w-xs -translate-x-1/2 animate-pulse items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-950/95 px-4 py-2 text-center text-xs font-bold text-amber-200 shadow-2xl backdrop-blur sm:top-24 sm:px-5 sm:py-2.5">
              <Activity className="h-3.5 w-3.5 shrink-0" />
              <span>Posture: sit upright and center in frame.</span>
            </div>
          )}

          {/* Fidgeting Alert */}
          {gestureStats.isFidgeting && (
            <div className="absolute left-1/2 top-32 z-30 flex max-w-xs -translate-x-1/2 animate-pulse items-center gap-2 rounded-xl border border-red-500/50 bg-red-950/95 px-4 py-2 text-center text-xs font-bold text-red-200 shadow-2xl backdrop-blur sm:top-36 sm:px-5 sm:py-2.5">
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span>Presence: reduce excess hand movement.</span>
            </div>
          )}



          {/* Your name - bottom left corner */}
          <div className="absolute bottom-3 left-3 z-20 sm:bottom-6 sm:left-6">
            <div className="rounded-full bg-black/60 px-3 py-1.5 backdrop-blur sm:px-4 sm:py-2">
              <p className="text-white font-semibold">You</p>
            </div>
          </div>

          {/* Silence Tip overlay */}
          {silenceHint && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 bg-teal-950/90 border border-teal-500/40 rounded-xl px-4 py-2 text-teal-200 text-xs font-semibold shadow-lg backdrop-blur text-center max-w-xs animate-bounce">
              {silenceHint}
            </div>
          )}
        </motion.div>

        {/* RIGHT SIDE (50%) - AI INTERVIEWER PANEL */}
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
          className={`flex min-h-0 w-full flex-1 flex-col items-center justify-start gap-3 overflow-y-auto overscroll-contain rounded-[16px] border border-white/10 bg-gradient-to-b from-neutral-900 via-neutral-950 to-black p-3 shadow-2xl shadow-black/40 sm:gap-4 sm:rounded-[28px] sm:p-6 lg:p-8 ${category === 'coding' ? 'max-lg:max-h-[42dvh] lg:w-[35%] lg:flex-none' : 'lg:flex-1'}`}
        >
          {/* AI INTERVIEWER SECTION */}
          <div className="flex min-h-0 w-full flex-col items-center gap-3 sm:gap-4 lg:h-full lg:justify-between">

            {/* BIG QUESTION PANEL */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`${currentQuestionIdx}-${currentQuestionText || 'empty'}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.5 }}
                className="w-full max-w-[760px] shrink-0"
              >
                <div className={`rounded-[20px] p-4 sm:rounded-[28px] sm:p-6 lg:p-7 backdrop-blur-2xl border-2 shadow-xl transition-all ${status === 'asking'
                    ? 'bg-teal-950/30 border-teal-500/50 shadow-teal-500/30'
                    : status === 'listening'
                      ? 'bg-emerald-950/30 border-emerald-500/50 shadow-emerald-500/30'
                      : status === 'thinking'
                        ? 'bg-amber-950/30 border-amber-500/50 shadow-amber-500/30'
                        : 'bg-neutral-900/40 border-neutral-700/50 shadow-neutral-500/20'
                  }`}>
                  {/* Question Header */}
                  <div className="mb-3 flex items-center justify-between sm:mb-4">
                    <Badge className={`border-0 px-3 py-1 text-xs font-bold sm:px-4 sm:py-2 sm:text-sm ${personaColors}`}>
                      Q{currentQuestionIdx + 1}/{Math.max(questions.length, 1)}
                    </Badge>
                  </div>

                  {/* Main Question Text - LARGE & PROMINENT */}
                  <h2 className={`${getQuestionFontSizeClass(currentQuestionText)} mb-3 break-words font-bold leading-tight text-white sm:mb-5`}>
                    {status === 'thinking' && feedback ? (
                      <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="text-emerald-300"
                      >
                        {feedback}
                      </motion.span>
                    ) : (
                      currentQuestionText || 'Preparing your interview question...'
                    )}
                  </h2>

                  {/* Live Transcript Section */}
                  {status === 'listening' && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="pt-6 border-t border-white/20"
                    >
                      <p className="text-xs uppercase tracking-widest text-neutral-400 font-semibold mb-3">
                        Your Answer
                      </p>
                      <motion.p
                        animate={{ opacity: [0.7, 1, 0.7] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                        className="text-base text-white italic"
                      >
                        {transcript ? (
                          <>"{transcript.substring(0, 150)}{transcript.length > 150 ? '...' : ''}"</>
                        ) : (
                          <span className="text-neutral-400">
                            {((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
                              ? 'Listening…'
                              : 'Recording — speak now, then tap Finish Answer'}
                          </span>
                        )}
                      </motion.p>

                      {/* CSS Animated Soundwave */}
                      <div className="flex items-center justify-start gap-1 h-6 mt-4">
                        {[...Array(12)].map((_, i) => (
                          <motion.div
                            key={i}
                            animate={{
                              scaleY: transcript ? [1, 2.8, 1] : [1, 1.3, 1],
                            }}
                            transition={{
                              duration: 0.4 + (i % 3) * 0.15,
                              repeat: Infinity,
                              ease: "easeInOut",
                              delay: i * 0.04
                            }}
                            className="w-1 bg-emerald-500 rounded-full origin-center"
                            style={{ height: '8px' }}
                          />
                        ))}
                        <span className="text-[11px] text-emerald-400 font-semibold ml-2">Audio processing active</span>
                      </div>
                    </motion.div>
                  )}

                  <div className="mt-3 border-t border-white/10 pt-2 sm:mt-5 sm:pt-3" />
                </div>
              </motion.div>
            </AnimatePresence>

            {/* AI Holographic Visualizer Orb */}
            <div className="relative my-3 hidden h-28 w-28 items-center justify-center sm:flex">
              {/* Outer Ripple 1 */}
              <motion.div
                animate={{
                  scale: status === 'asking' ? [1, 1.4, 1] : status === 'listening' ? [1, 1.15, 1] : [1, 1.3, 1],
                  opacity: status === 'asking' ? [0.15, 0.4, 0.15] : status === 'listening' ? [0.1, 0.25, 0.1] : [0.2, 0.5, 0.2],
                }}
                transition={{ duration: status === 'asking' ? 1.5 : 2.5, repeat: Infinity, ease: "easeInOut" }}
                className={`absolute inset-0 rounded-full blur-xl transition-colors duration-500 ${status === 'asking' ? 'bg-teal-500' : status === 'listening' ? 'bg-emerald-500' : status === 'thinking' ? 'bg-amber-500' : 'bg-neutral-500'
                  }`}
              />
              {/* Outer Ripple 2 */}
              <motion.div
                animate={{
                  scale: status === 'asking' ? [1.1, 1.6, 1.1] : [1, 1.2, 1],
                  opacity: status === 'asking' ? [0.1, 0.3, 0.1] : [0.05, 0.15, 0.05],
                }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                className={`absolute inset-0 rounded-full blur-2xl transition-colors duration-500 ${status === 'asking' ? 'bg-teal-600' : 'bg-emerald-600'
                  }`}
              />
              {/* Central Core Orb */}
              <motion.div
                animate={{
                  scale: status === 'thinking' ? [0.95, 1.05, 0.95] : [1, 1.02, 1],
                  boxShadow: status === 'asking'
                    ? '0 0 30px rgba(45, 212, 191,0.6)'
                    : status === 'listening'
                      ? '0 0 30px rgba(16,185,129,0.6)'
                      : '0 0 30px rgba(245,158,11,0.6)',
                }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                className={`w-16 h-16 rounded-full border-2 flex items-center justify-center relative z-10 transition-colors duration-500 ${status === 'asking'
                    ? 'bg-teal-950/80 border-teal-400'
                    : status === 'listening'
                      ? 'bg-emerald-950/80 border-emerald-400'
                      : 'bg-amber-950/80 border-amber-400'
                  }`}
              >
                {/* Visualizer bars inside the core (pulsing) */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((bar) => (
                    <motion.div
                      key={bar}
                      animate={{
                        height: status === 'asking'
                          ? [6, 22, 6]
                          : status === 'listening'
                            ? [4, 10, 4]
                            : [8, 18, 8],
                      }}
                      transition={{
                        duration: 0.6 + bar * 0.1,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: bar * 0.05
                      }}
                      className={`w-0.5 rounded-full transition-colors duration-500 ${status === 'asking' ? 'bg-teal-400' : status === 'listening' ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      style={{ height: '8px' }}
                    />
                  ))}
                </div>
              </motion.div>
            </div>

            {/* Interviewer info */}
            <div className="hidden pt-1 text-center sm:block">
              <motion.p
                animate={{ opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="text-base lg:text-lg font-bold text-white mb-2"
              >
                {personaData.name}
              </motion.p>
              <motion.div
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="flex items-center justify-center gap-2"
              >
                <div className={`w-2.5 h-2.5 rounded-full ${status === 'asking'
                    ? 'bg-teal-400'
                    : status === 'listening'
                      ? 'bg-emerald-400'
                      : status === 'thinking'
                        ? 'bg-amber-400'
                        : 'bg-neutral-500'
                  }`} />
                <p className="text-sm font-semibold text-neutral-400">
                  {status === 'asking' ? 'Asking' : status === 'listening' ? 'Listening' : status === 'thinking' ? (isTranscribing ? 'Transcribing' : 'Evaluating') : 'Ready'}
                </p>
              </motion.div>
            </div>
          </div>
        </motion.div>

        {category === 'coding' && (
          <CodeEditor
            code={codeText}
            language={codeLanguage}
            onCodeChange={setCodeText}
            onLanguageChange={(language, template) => {
              setCodeLanguage(language);
              setCodeText(template);
            }}
          />
        )}
      </div>

      <InterviewControlDock
        status={status}
        muted={isMuted}
        cameraOff={isCameraOff}
        showLiveHud={showLiveHud}
        onToggleMute={toggleMicrophone}
        onToggleCamera={toggleCamera}
        onToggleLiveHud={() => setShowLiveHud((visible) => !visible)}
        onOpenSettings={() => setShowSettings(true)}
        onPrimaryAction={() => void handlePrimaryAction()}
        onSkip={() => {
          stopSpeech();
          void handleNextQuestion();
        }}
        onFinish={() => void finishInterview(evaluations)}
      />

      <InterviewSettingsModal
        open={showSettings}
        persona={persona}
        voiceTone={voiceTone}
        onClose={() => setShowSettings(false)}
        onPersonaChange={setPersona}
        onVoiceToneChange={setVoiceTone}
      />
      <MediaPermissionGuide
        open={showPermissionGuide}
        activeTab={activeGuideTab}
        onTabChange={setActiveGuideTab}
        onClose={() => setShowPermissionGuide(false)}
        onRetry={() => {
          setShowPermissionGuide(false);
          startInterview();
        }}
      />
    </div>
  );
}

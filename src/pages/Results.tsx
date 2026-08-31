import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useParams, Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft, RotateCcw, LayoutDashboard,
  BarChart3,
  Download, Loader2, ListChecks
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';
import { useAuth } from '@/src/lib/auth';
import { getOwnedLocalInterview } from '@/src/services/interviewRepository';
import { CollapsibleQuestionResponse } from '@/src/components/results/CollapsibleQuestionResponse';
import { QuestionAnalyticsSummary, QuestionHighlightCards } from '@/src/components/results/QuestionAnalyticsSummary';
import { QuestionScoreChart } from '@/src/components/results/QuestionScoreChart';
import { DeepDiveSection } from '@/src/components/results/DeepDiveSection';
import { AtAGlanceSection } from '@/src/components/results/AtAGlanceSection';
import { clampFeedbackSentences } from '@/src/services/localAiService';
import { downloadInterviewPdf } from '@/src/services/pdfReportService';
import type { SessionData } from '@/src/types';



export default function Results() {
  const { id } = useParams();
  const { user } = useAuth();
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'glance' | 'details' | 'questions'>('glance');
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const pdfReportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function fetchSession() {
      if (!id || !user) {
        setLoading(false);
        return;
      }

      const loadOwnedLocalSession = () => getOwnedLocalInterview(id, user.uid);

      // A newly completed interview already has a fully generated local
      // report. Render it immediately instead of waiting for the background
      // Firestore synchronization to be acknowledged by the server.
      const localSession = loadOwnedLocalSession();
      if (localSession) {
        setSession(localSession);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const docRef = doc(db, 'interviews', id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setSession(docSnap.data() as SessionData);
        } else {
          setSession(loadOwnedLocalSession());
        }
      } catch (err) {
        console.error("Error fetching session:", err);
        setSession(loadOwnedLocalSession());
      } finally {
        setLoading(false);
      }
    }
    fetchSession();
  }, [id, user]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-12 h-12 border-4 border-teal-400 border-t-transparent rounded-full animate-spin shadow-lg shadow-teal-900/40" />
        <p className="text-white/50 font-medium animate-pulse">Loading analysis report...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <Card className="mx-auto my-16 max-w-lg space-y-4 border-white/10 bg-[#151b24] p-8 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">Interview result not found</h1>
        <p className="text-sm text-white/50">This result does not exist or does not belong to your account.</p>
        <Link to="/dashboard">
          <Button>Return to dashboard</Button>
        </Link>
      </Card>
    );
  }

  const clarity = session.metrics.clarity;
  const fillerWords = session.metrics.fillerWords;
  const energy = session.metrics.energy;

  // Custom video analysis metrics loaded from session (default to 0 if not captured)
  const faceConfidence = session.metrics.faceConfidence;
  const attention = session.metrics.attention;
  const dominantEmotion = session.metrics.dominantEmotion || 'No Face Detected';
  const emotionBreakdown = session.metrics.emotionBreakdown;
  const faceTimeline = session.faceTimeline;

  const persona = session.persona || 'Friendly Recruiter';
  const voiceTone = session.voiceTone || 'Neutral';
  const industry = session.industry || 'General';
  const difficulty = session.difficulty || 'medium';
  const keySkills = session.keySkills;

  const totalQuestions = session.evaluations.length;
  const answeredCount = session.answeredCount ?? session.evaluations.filter((evaluation) => !evaluation.skipped).length;
  const skippedCount = session.skippedCount ?? session.evaluations.filter((evaluation) => evaluation.skipped).length;
  const coverageScore = session.coverageScore ?? Math.round((answeredCount / Math.max(totalQuestions, 1)) * 100);
  const averageRelevance = session.averageRelevance ?? Math.round(
    session.evaluations.reduce((sum, evaluation) => (
      sum + (evaluation.skipped ? 0 : (evaluation.metrics?.relevance ?? evaluation.score ?? 0))
    ), 0) / Math.max(totalQuestions, 1)
  );

  // New visual/verbal metrics from gesture/posture/blink analysis
  const wpm = session.metrics.wpm;
  const slouchingPercent = session.metrics.slouchingPercent;
  const fidgetScore = session.metrics.fidgetScore;
  const blinkCount = session.metrics.blinkCount ?? 0;
  const blinkRate = session.metrics.blinkRate ?? 0;
  const facePresence = session.metrics.facePresence ?? (faceTimeline.length > 0 ? 100 : 0);
  const eyeContact = session.metrics.eyeContact ?? attention;
  const headStability = session.metrics.headStability ?? attention;
  const speechFaceSync = session.metrics.speechFaceSync ?? 0;
  const listeningPresence = session.metrics.listeningPresence ?? 0;
  const answeringPresence = session.metrics.answeringPresence ?? 0;
  const pitchVariation = session.metrics.pitchVariation ?? 0;
  const pauseRatio = session.metrics.pauseRatio ?? 0;
  const prosodyScore = session.metrics.prosodyScore ?? 0;
  const coachingMoments = session.coachingMoments ?? [];

  // Pillars match session scoring: content-first, verbal support, small visual share
  const techPillar = session.metrics.textualScore ?? Math.round(averageRelevance);
  const verbalPillar = session.metrics.audioScore ?? Math.round(clarity * 0.6 + (100 - Math.min(fillerWords * 10, 80)) * 0.4);
  const visualPillar = session.metrics.videoScore ?? Math.round(attention * 0.6 + faceConfidence * 0.4);

  const score = session.score ?? Math.round(techPillar * 0.6 + verbalPillar * 0.25 + visualPillar * 0.15);

  const mockRadarData = [
    { subject: 'Technical', A: totalQuestions > 0 ? session.evaluations.reduce((sum, evaluation) => sum + evaluation.score, 0) / totalQuestions : 0, fullMark: 100 },
    { subject: 'Clarity', A: clarity, fullMark: 100 },
    { subject: 'Professionalism', A: totalQuestions > 0 ? session.evaluations.reduce((sum, evaluation) => sum + (evaluation.metrics?.professionalism ?? 0), 0) / totalQuestions : 0, fullMark: 100 },
    { subject: 'Relevance', A: averageRelevance, fullMark: 100 },
    { subject: 'Confidence', A: Math.round((energy + faceConfidence) / 2), fullMark: 100 },
  ];

  const feedbackPoints: Array<{ type: 'strength' | 'improvement'; text: string }> = [
    { type: 'strength', text: answeredCount > 0 ? `Your answers were ${averageRelevance}% relevant to the topic.` : 'Your interview session was recorded for analysis.' },
    { type: 'strength', text: slouchingPercent < 20 ? 'Excellent physical posture. You maintained a straight and confident back.' : 'Slouching posture was detected; try to sit up straight and align your shoulders.' },
    { type: 'strength', text: fidgetScore < 15 ? 'Great non-verbal stability: very little hand fidgeting or pacing detected.' : 'Frequent hand fidgeting was detected. Focus on staying relaxed and keeping hands still.' },
    { type: 'strength', text: facePresence >= 85 ? `Your face remained visible for ${facePresence}% of the analyzed camera frames.` : `Your face was visible for ${facePresence}% of analyzed frames. Keep the camera at eye level with even lighting.` },
    { type: 'strength', text: clarity >= 80 ? 'Your speech was clear and easy to follow.' : 'You maintained good engagement throughout the session.' },
    { type: 'improvement', text: skippedCount > 0 ? `You skipped ${skippedCount} ${skippedCount === 1 ? 'question' : 'questions'}. Even a short answer can improve your final score.` : totalQuestions === 0 ? 'Complete an interview to see detailed feedback.' : 'No skipped questions. Great discipline in attempting every prompt.' },
    { type: 'improvement', text: fillerWords > 5 ? `Detected ${fillerWords} filler words. Focus on pausing and phrasing answers more deliberately.` : fillerWords === 0 ? 'Excellent control of filler words.' : 'Good control of filler words overall.' },
    { type: 'improvement', text: wpm < 110 && wpm > 0 ? `Your speech rate of ${wpm} WPM was slightly slow. Try to speak closer to the professional 110-150 WPM range.` : wpm > 155 ? `Your speech rate of ${wpm} WPM was slightly fast. Try to pace yourself closer to the professional 110-150 WPM range.` : `Excellent speaking pace: average of ${wpm} WPM.` },
    ...(speechFaceSync > 0
      ? [{ type: speechFaceSync >= 75 ? 'strength' as const : 'improvement' as const, text: speechFaceSync >= 75
        ? `Strong speech–face sync (${speechFaceSync}%): mouth activity aligned with your voice.`
        : `Speech–face sync was ${speechFaceSync}%. Keep facial motion aligned with speaking so delivery feels natural on camera.` }]
      : []),
    ...(answeringPresence > 0 || listeningPresence > 0
      ? [{ type: 'improvement' as const, text: `Phase presence — listening ${listeningPresence || '—'}% / answering ${answeringPresence || '—'}%. Aim for steady camera engagement in both phases.` }]
      : []),
  ];

  // Executive AI Summary feedback paragraph
  const getExecutiveVerdict = () => {
    let text = "";
    if (score >= 90) {
      text = `Outstanding performance! You demonstrated exceptional technical competency (${techPillar}%) and superb communication structure. You maintained excellent eye contact (${attention}%) and visual confidence (${faceConfidence}%), conveying an engaging presence. With minimal filler words and a highly relevant approach to questions, you are fully prepared for actual interviews in this domain.`;
    } else if (score >= 80) {
      text = `Strong performance overall. You showed a solid command of the technical concepts with good clarity (${clarity}%) and relevance. You maintained steady attention (${attention}%) and general visual confidence, with a dominant emotion of "${dominantEmotion}". To push into the elite tier, work on further eliminating filler words and deepening your coverage of secondary technical points.`;
    } else if (score >= 70) {
      text = `Proficient performance with some room for polish. Your technical explanations were relevant, but you should structure them more deliberately (using the STAR method). Your attention rate was ${attention}% and speaking clarity was ${clarity}%. Work on minimizing pauses, reducing filler words, and maintaining a steady gaze toward the camera.`;
    } else {
      text = `Good practice start, but requires further refinement. Several answers were either too brief or skipped, which reduced your overall coverage score. Additionally, eye contact (${attention}%) and speaking clarity (${clarity}%) could be improved to build stronger rapport. Re-examine the key terms in the feedback and practice again to build confidence.`;
    }

    if (slouchingPercent > 20) {
      text += ` Slouching posture was detected for ${slouchingPercent}% of the interview duration.`;
    }
    if (fidgetScore > 15) {
      text += ` Nervous hand fidgeting was detected for ${fidgetScore}% of the session.`;
    }
    if (wpm > 0) {
      text += ` Your speech rate was ${wpm} WPM.`;
    }
    if (speechFaceSync > 0) {
      text += ` Speech–face alignment averaged ${speechFaceSync}%.`;
    }
    if (prosodyScore > 0) {
      text += ` Delivery prosody scored ${prosodyScore}% (pitch variation ${pitchVariation}%, pause share ${pauseRatio}%).`;
    }
    return text;
  };

  const handleDownloadPdf = async () => {
    if (generatingPdf) return;

    setGeneratingPdf(true);
    setPdfError('');
    try {
      const safeRole = (session.role || 'interview-report')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      await downloadInterviewPdf({
        filename: `aura-${safeRole || 'interview'}-report.pdf`,
        role: session.role,
        industry,
        date: session.date,
        score,
        answeredCount,
        totalQuestions,
        skippedCount,
        coverageScore,
        executiveVerdict: getExecutiveVerdict(),
        pillars: [
          { label: 'Answer quality', value: `${techPillar}%` },
          { label: 'Verbal delivery', value: `${verbalPillar}%` },
          { label: 'Visual presence', value: `${visualPillar}%` },
        ],
        metrics: [
          { label: 'Coverage', value: `${coverageScore}%` },
          { label: 'Relevance', value: `${averageRelevance}%` },
          { label: 'Speech clarity', value: `${clarity}%` },
          { label: 'Speaking pace', value: `${wpm} WPM` },
          { label: 'Eye contact', value: `${eyeContact}%` },
          { label: 'Face presence', value: `${facePresence}%` },
          { label: 'Speech-face sync', value: speechFaceSync > 0 ? `${speechFaceSync}%` : '-' },
          { label: 'Prosody', value: prosodyScore > 0 ? `${prosodyScore}%` : '-' },
          { label: 'Posture stability', value: `${100 - slouchingPercent}%` },
          { label: 'Filler words', value: String(fillerWords) },
          { label: 'Listen presence', value: listeningPresence > 0 ? `${listeningPresence}%` : '-' },
          { label: 'Answer presence', value: answeringPresence > 0 ? `${answeringPresence}%` : '-' },
        ],
        strengths: feedbackPoints.filter((point) => point.type === 'strength').map((point) => point.text),
        focusAreas: feedbackPoints.filter((point) => point.type === 'improvement').map((point) => point.text),
        questions: session.evaluations.map((evaluation) => ({
          question: evaluation.questionText,
          score: evaluation.score,
          skipped: Boolean(evaluation.skipped),
          answer: evaluation.userAnswer || '',
          feedback: clampFeedbackSentences(evaluation.feedback || 'No feedback available.', 3),
          codeSolution: evaluation.codeSolution,
          codeLanguage: evaluation.codeLanguage,
          strengths: evaluation.strengths,
          weaknesses: evaluation.weaknesses,
        })),
      });
    } catch (error) {
      console.error('Could not generate PDF report:', error);
      setPdfError('The PDF could not be generated. Please try again.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 pb-10 sm:gap-6 sm:pb-12">
      {/* Header */}
      <header className="flex flex-col items-stretch justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Link to="/dashboard">
            <Button variant="outline" size="icon" className="rounded-xl border-white/15 bg-transparent text-white/70 shadow-sm shadow-black/40 hover:bg-white/10">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl md:text-3xl">
            Performance <span className="text-teal-400 italic">Report</span>
          </h1>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-3">
          <Button
            variant="outline"
            onClick={() => void handleDownloadPdf()}
            disabled={generatingPdf}
            className="h-10 gap-2 rounded-xl border-white/15 bg-transparent text-xs font-bold text-white/70 shadow-sm shadow-black/40 hover:bg-white/10"
          >
            {generatingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="truncate">{generatingPdf ? 'Generating…' : 'Download PDF'}</span>
          </Button>
          <Link to="/interview/setup" className="min-w-0">
            <Button className="h-10 w-full gap-2 rounded-xl bg-teal-400 text-xs font-bold text-slate-950 shadow-lg shadow-teal-900/40 hover:bg-teal-300">
              <RotateCcw className="h-4 w-4" />
              Retake
            </Button>
          </Link>
        </div>
      </header>

      {pdfError && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-400">
          {pdfError}
        </div>
      )}

      {/* Tab Switcher */}
      <div className="mb-2 flex justify-center">
        <div className="flex w-full max-w-2xl gap-1 rounded-2xl border border-white/10 bg-white/5 p-1 shadow-inner">
          <button
            type="button"
            onClick={() => setActiveTab('glance')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all duration-300 sm:px-4 ${
              activeTab === 'glance'
                ? 'bg-teal-400 text-slate-950 shadow-sm'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            At a Glance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all duration-300 sm:px-4 ${
              activeTab === 'details'
                ? 'bg-teal-400 text-slate-950 shadow-sm'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Deep-Dive
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all duration-300 sm:px-4 ${
              activeTab === 'questions'
                ? 'bg-teal-400 text-slate-950 shadow-sm'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Question Analytics
          </button>
        </div>
      </div>

      {/* Main Tab Content */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {activeTab === 'glance' && (
          <AtAGlanceSection
            score={score}
            coverageScore={coverageScore}
            answeredCount={answeredCount}
            skippedCount={skippedCount}
            totalQuestions={totalQuestions}
            averageRelevance={averageRelevance}
            techPillar={techPillar}
            verbalPillar={verbalPillar}
            visualPillar={visualPillar}
            executiveVerdict={getExecutiveVerdict()}
            feedbackPoints={feedbackPoints}
            role={session.role}
            industry={industry}
            difficulty={difficulty}
            persona={persona}
            voiceTone={voiceTone}
            keySkills={keySkills}
          />
        )}

        {activeTab === 'details' && (
          <DeepDiveSection
            techPillar={techPillar}
            verbalPillar={verbalPillar}
            visualPillar={visualPillar}
            coverageScore={coverageScore}
            averageRelevance={averageRelevance}
            skippedCount={skippedCount}
            mockRadarData={mockRadarData}
            dominantEmotion={dominantEmotion}
            emotionBreakdown={(emotionBreakdown || {}) as Record<string, number>}
            faceTimeline={faceTimeline}
            clarity={clarity}
            eyeContact={eyeContact}
            faceConfidence={faceConfidence}
            headStability={headStability}
            facePresence={facePresence}
            fillerWords={fillerWords}
            speechFaceSync={speechFaceSync}
            prosodyScore={prosodyScore}
            wpm={wpm}
            blinkCount={blinkCount}
            blinkRate={blinkRate}
            slouchingPercent={slouchingPercent}
            fidgetScore={fidgetScore}
            listeningPresence={listeningPresence}
            answeringPresence={answeringPresence}
            coachingMoments={coachingMoments}
          />
        )}

        {activeTab === 'questions' && (
          <div className="flex flex-col gap-5">
            {session.evaluations.length > 0 ? (
              <>
                {/* Compact 4-stat strip + strong/weak highlights */}
                <QuestionAnalyticsSummary
                  evaluations={session.evaluations}
                  answeredCount={answeredCount}
                  skippedCount={skippedCount}
                />

                {/* Chart left · question breakdown right */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-5">
                    <QuestionScoreChart evaluations={session.evaluations} />
                    <QuestionHighlightCards evaluations={session.evaluations} />
                  </div>

                  <section className="flex flex-col gap-3 lg:col-span-7">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                        <ListChecks className="h-4 w-4 text-teal-400" />
                        Question breakdown
                      </h2>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
                        {answeredCount} answered · {skippedCount} skipped
                      </span>
                    </div>
                    <div className="aura-scroll max-h-[520px] space-y-3 overflow-y-auto pr-1.5">
                      {session.evaluations.map((evaluation, index) => (
                        <CollapsibleQuestionResponse
                          key={index}
                          num={index + 1}
                          evaluation={evaluation}
                        />
                      ))}
                    </div>
                  </section>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.04] p-12 text-center font-medium text-white/40">
                Detailed question breakdown is only available for newer interview sessions.
              </div>
            )}
          </div>
        )}
      </motion.div>

      {/* Dedicated export layout so the PDF always contains the complete
          report, regardless of which interactive tab is currently open. */}
      <div
        ref={pdfReportRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-10000px',
          top: 0,
          zIndex: -1,
          width: '794px',
          padding: '42px',
          background: '#ffffff',
          color: '#111827',
          fontFamily: 'Arial, sans-serif',
          fontSize: '13px',
          lineHeight: 1.5,
        }}
      >
        <div style={{ borderBottom: '3px solid #0d9488', paddingBottom: '18px', marginBottom: '24px' }}>
          <div style={{ color: '#0d9488', fontSize: '12px', fontWeight: 800, letterSpacing: '1.6px', textTransform: 'uppercase' }}>Aura AI Interview Coach</div>
          <h1 style={{ margin: '6px 0 4px', fontSize: '28px', lineHeight: 1.15 }}>Candidate Performance Report</h1>
          <div style={{ color: '#6b7280' }}>{session.role} · {industry} · {session.date}</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: '22px', marginBottom: '24px', breakInside: 'avoid' }}>
          <div style={{ border: '1px solid #99f6e4', borderRadius: '16px', background: '#f0fdfa', padding: '20px', textAlign: 'center' }}>
            <div style={{ color: '#0d9488', fontSize: '48px', lineHeight: 1, fontWeight: 900 }}>{score}</div>
            <div style={{ marginTop: '7px', color: '#4b5563', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>Overall score</div>
          </div>
          <div style={{ border: '1px solid #e5e7eb', borderRadius: '16px', padding: '18px' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: '16px' }}>Executive assessment</h2>
            <p style={{ margin: '0 0 10px', color: '#374151' }}>{getExecutiveVerdict()}</p>
            <p style={{ margin: 0, color: '#6b7280', fontSize: '12px' }}>
              Answered {answeredCount} of {Math.max(totalQuestions, 1)}
              {skippedCount > 0 ? ` · ${skippedCount} skipped` : ''}
              {' '}· Coverage {coverageScore}% · Overall mix: content 60% · verbal 25% · visual 15%
            </p>
          </div>
        </div>

        <div style={{ marginBottom: '24px', breakInside: 'avoid' }}>
          <h2 style={{ margin: '0 0 10px', fontSize: '17px' }}>Evaluation pillars</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            {[
              ['Answer quality', techPillar, '60% weight'],
              ['Verbal delivery', verbalPillar, '25% weight'],
              ['Visual presence', visualPillar, '15% weight'],
            ].map(([label, value, weight]) => (
              <div key={String(label)} style={{ border: '1px solid #e5e7eb', borderRadius: '12px', padding: '14px' }}>
                <div style={{ color: '#6b7280', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>{label}</div>
                <div style={{ margin: '3px 0', fontSize: '24px', fontWeight: 800 }}>{value}%</div>
                <div style={{ color: '#9ca3af', fontSize: '10px' }}>{weight}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: '24px', breakInside: 'avoid' }}>
          <h2 style={{ margin: '0 0 10px', fontSize: '17px' }}>Measured performance</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            {[
              ['Coverage', `${coverageScore}%`],
              ['Relevance', `${averageRelevance}%`],
              ['Speech clarity', `${clarity}%`],
              ['Speaking pace', `${wpm} WPM`],
              ['Eye contact', `${eyeContact}%`],
              ['Face presence', `${facePresence}%`],
              ['Speech–face sync', speechFaceSync > 0 ? `${speechFaceSync}%` : '—'],
              ['Prosody', prosodyScore > 0 ? `${prosodyScore}%` : '—'],
              ['Posture stability', `${100 - slouchingPercent}%`],
              ['Filler words', String(fillerWords)],
              ['Listen presence', listeningPresence > 0 ? `${listeningPresence}%` : '—'],
              ['Answer presence', answeringPresence > 0 ? `${answeringPresence}%` : '—'],
            ].map(([label, value]) => (
              <div key={label} style={{ borderRadius: '10px', background: '#f9fafb', padding: '11px' }}>
                <div style={{ color: '#6b7280', fontSize: '9px', fontWeight: 700, textTransform: 'uppercase' }}>{label}</div>
                <div style={{ marginTop: '2px', fontSize: '15px', fontWeight: 800 }}>{value}</div>
              </div>
            ))}
          </div>
        </div>

        {coachingMoments.length > 0 && (
          <div style={{ marginBottom: '24px', breakInside: 'avoid' }}>
            <h2 style={{ margin: '0 0 10px', fontSize: '17px' }}>Coaching moments</h2>
            {coachingMoments.slice(0, 5).map((moment, index) => (
              <p key={index} style={{ margin: '6px 0', color: '#374151' }}>
                <strong>@{moment.timestamp}s</strong> — {moment.title}: {moment.tip}
              </p>
            ))}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '26px', breakInside: 'avoid' }}>
          <div style={{ border: '1px solid #d1fae5', borderRadius: '12px', background: '#ecfdf5', padding: '15px' }}>
            <h2 style={{ margin: '0 0 8px', color: '#047857', fontSize: '15px' }}>Key strengths</h2>
            {feedbackPoints.filter((point) => point.type === 'strength').slice(0, 3).map((point, index) => (
              <p key={index} style={{ margin: '5px 0', color: '#374151' }}>• {point.text}</p>
            ))}
          </div>
          <div style={{ border: '1px solid #fde68a', borderRadius: '12px', background: '#fffbeb', padding: '15px' }}>
            <h2 style={{ margin: '0 0 8px', color: '#b45309', fontSize: '15px' }}>Focus areas</h2>
            {feedbackPoints.filter((point) => point.type === 'improvement').slice(0, 3).map((point, index) => (
              <p key={index} style={{ margin: '5px 0', color: '#374151' }}>• {point.text}</p>
            ))}
          </div>
        </div>

        <h2 style={{ margin: '0 0 12px', fontSize: '18px' }}>Question-by-question assessment</h2>
        {session.evaluations.map((evaluation, index) => (
          <div
            key={`${evaluation.questionText}-${index}`}
            style={{ border: '1px solid #e5e7eb', borderRadius: '12px', padding: '16px', marginBottom: '12px', breakInside: 'avoid', pageBreakInside: 'avoid' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', marginBottom: '8px' }}>
              <strong>Question {index + 1}: {evaluation.questionText}</strong>
              <strong style={{ color: evaluation.skipped ? '#dc2626' : '#0d9488', whiteSpace: 'nowrap' }}>{evaluation.skipped ? 'Skipped' : `${evaluation.score}%`}</strong>
            </div>
            {!evaluation.skipped && evaluation.metrics && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '10px' }}>
                {[['Relevance', evaluation.metrics.relevance], ['Clarity', evaluation.metrics.clarity], ['Professionalism', evaluation.metrics.professionalism]].map(([label, value]) => (
                  <div key={String(label)} style={{ background: '#f9fafb', borderRadius: '8px', padding: '8px' }}>
                    <div style={{ color: '#6b7280', fontSize: '9px', fontWeight: 700, textTransform: 'uppercase' }}>{label}</div>
                    <div style={{ fontSize: '14px', fontWeight: 800 }}>{value}%</div>
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginBottom: '7px' }}><strong>Candidate answer:</strong> {evaluation.userAnswer || 'No answer recorded.'}</div>
            {evaluation.codeSolution && (
              <div style={{ marginBottom: '7px' }}>
                <strong>Code solution{evaluation.codeLanguage ? ` (${evaluation.codeLanguage})` : ''}:</strong>
                <pre style={{ margin: '6px 0 0', padding: '10px', background: '#f3f4f6', borderRadius: '8px', fontSize: '11px', overflow: 'auto', whiteSpace: 'pre-wrap' }}>{evaluation.codeSolution}</pre>
              </div>
            )}
            <div style={{ color: '#4b5563', marginBottom: '6px' }}>
              <strong>How to improve:</strong> {clampFeedbackSentences(evaluation.feedback || 'No feedback available.', 3)}
            </div>
            {evaluation.strengths && evaluation.strengths.length > 0 && (
              <div style={{ marginBottom: '4px', color: '#047857', fontSize: '12px' }}>
                <strong>Worked well:</strong> {evaluation.strengths.join(' · ')}
              </div>
            )}
            {evaluation.weaknesses && evaluation.weaknesses.length > 0 && (
              <div style={{ color: '#b45309', fontSize: '12px' }}>
                <strong>Fix next time:</strong> {evaluation.weaknesses.join(' · ')}
              </div>
            )}
          </div>
        ))}

        <div style={{ borderTop: '1px solid #e5e7eb', marginTop: '24px', paddingTop: '12px', color: '#9ca3af', fontSize: '10px', textAlign: 'center' }}>
          Generated by Aura AI Interview Coach · Overall score = content 60% + verbal 25% + visual 15% (visual is a small supporting signal). Skipped questions count as 0% toward content.
        </div>
      </div>

    </div>
  );
}

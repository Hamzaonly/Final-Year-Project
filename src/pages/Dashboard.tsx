import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Link } from 'react-router-dom';
import { Plus, History, TrendingUp, Award, Clock, ArrowRight, Sparkles, Trash2, Coins } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';
import { useAuth } from '@/src/lib/auth';
import { fetchMyCredits } from '@/src/services/creditsApi';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import type { EvaluationEntry } from '@/src/types';
import { useInterviews } from '@/src/hooks/useInterviews';

export default function Dashboard() {
  const [profile, setProfile] = useState<{ fullName?: string } | null>(null);
  const [creditsLeft, setCreditsLeft] = useState<number | null>(null);
  const { user } = useAuth();
  const { interviews, loading, removeInterview } = useInterviews(user?.uid);
  
  useEffect(() => {
    if (!user) return;

    async function fetchProfile() {
      try {
        const profileDoc = await getDoc(doc(db, 'users', user.uid));
        if (profileDoc.exists()) {
          setProfile(profileDoc.data() as { fullName?: string });
        }
      } catch (err) {
        console.error('Could not load profile:', err);
      }
    }

    async function loadCredits() {
      try {
        const balance = await fetchMyCredits();
        setCreditsLeft(balance.credits);
      } catch (err) {
        console.warn('Could not load credits:', err);
      }
    }

    fetchProfile();
    loadCredits();
  }, [user]);

  const handleDelete = async (interviewId: string) => {
    try {
      await removeInterview(interviewId);
    } catch (err) {
      console.error('Could not delete interview:', err);
      return;
    }
  };

  const totalTimeHours = (interviews.reduce((acc, curr) => acc + (curr.duration || 0), 0) / 3600).toFixed(1);
  const avgScore = interviews.length > 0 
    ? Math.round(interviews.reduce((acc, curr) => acc + curr.score, 0) / interviews.length) 
    : 0;

  let improvement = '0%';
  if (interviews.length >= 2) {
    const latestScore = interviews[0].score || 0;
    const previousScore = interviews[1].score || 0;
    const diff = latestScore - previousScore;
    improvement = diff >= 0 ? `+${diff}%` : `${diff}%`;
  } else if (interviews.length === 1) {
    improvement = '0%';
  } else {
    improvement = '--';
  }

  const stats = [
    { label: 'Credits left', value: creditsLeft == null ? '—' : String(creditsLeft), icon: <Coins className="w-4 h-4" /> },
    { label: 'Interviews Completed', value: interviews.length.toString(), icon: <History className="w-4 h-4" /> },
    { label: 'Average Score', value: `${avgScore}%`, icon: <Award className="w-4 h-4" /> },
    { label: 'Improvement', value: improvement, icon: <TrendingUp className="w-4 h-4" /> },
    { label: 'Practice Time', value: `${totalTimeHours}h`, icon: <Clock className="w-4 h-4" /> },
  ];

  // Calculate real skill stats based on user interviews
  let technicalScore = 0;
  let communicationScore = 0;
  let confidenceScore = 0;
  let problemSolvingScore = 0;
  let professionalismScore = 0;

  if (interviews.length > 0) {
    let totalTech = 0;
    let totalComm = 0;
    let totalConf = 0;
    let totalProb = 0;
    let totalProf = 0;

    interviews.forEach((interview) => {
      const tech = interview.averageRelevance ?? 
                   ((interview.evaluations && interview.evaluations.length > 0)
                     ? (interview.evaluations.reduce((acc: number, curr: EvaluationEntry) => acc + (curr.score ?? 0), 0) / interview.evaluations.length)
                     : interview.score ?? 0);
      totalTech += tech;

      const comm = interview.metrics?.clarity ?? 
                   ((interview.evaluations && interview.evaluations.length > 0)
                     ? (interview.evaluations.reduce((acc: number, curr: EvaluationEntry) => acc + (curr.metrics?.clarity ?? 0), 0) / interview.evaluations.length)
                     : 0);
      totalComm += comm;

      const energy = interview.metrics?.energy ?? 0;
      const faceConfidence = interview.metrics?.faceConfidence ?? 0;
      const conf = Math.round((energy + faceConfidence) / 2);
      totalConf += conf;

      const coverage = interview.coverageScore ?? 0;
      const prob = Math.round(tech * 0.7 + coverage * 0.3);
      totalProb += prob;

      const evalLength = interview.evaluations?.length || 0;
      const totalProfSum = interview.evaluations?.reduce((acc: number, curr) => acc + (curr.metrics?.professionalism ?? 0), 0) ?? 0;
      const prof = evalLength > 0 ? (totalProfSum / evalLength) : (interview.score ?? 0);
      totalProf += prof;
    });

    technicalScore = Math.round(totalTech / interviews.length);
    communicationScore = Math.round(totalComm / interviews.length);
    confidenceScore = Math.round(totalConf / interviews.length);
    problemSolvingScore = Math.round(totalProb / interviews.length);
    professionalismScore = Math.round(totalProf / interviews.length);
  }

  const skills = [
    { name: 'Technical Knowledge', score: technicalScore, tip: 'Focus on technical depth and question relevance in your next session to boost your overall score.' },
    { name: 'Communication', score: communicationScore, tip: 'Your speaking clarity is key. Try reducing filler words and structure your answers using the STAR method.' },
    { name: 'Confidence', score: confidenceScore, tip: 'Work on maintaining visual engagement, steady gaze at the camera, and confident energy.' },
    { name: 'Problem Solving', score: problemSolvingScore, tip: 'Try to address every prompt completely. Even brief answers are better than skipping questions entirely.' },
    { name: 'Professionalism', score: professionalismScore, tip: 'Aim for a structured, formal delivery to elevate the professional impression of your responses.' },
  ];

  // Find the lowest scoring skill
  const lowestSkill = interviews.length > 0 
    ? [...skills].sort((a, b) => a.score - b.score)[0] 
    : null;

  const coachTip = lowestSkill 
    ? lowestSkill.tip 
    : 'Welcome to Aura! Start your first practice session to receive personalized performance breakdown and tips from your AI coach.';

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <header className="flex flex-col items-stretch justify-between gap-4 sm:items-start md:flex-row md:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight break-words text-white sm:text-3xl">
            Welcome back, <span className="text-teal-400">{profile?.fullName || user?.displayName || 'User'}</span>
          </h1>
          <p className="mt-1 text-sm text-white/50 sm:text-base">Here's an overview of your interview performance.</p>
        </div>
        <Link to="/interview/setup" className="w-full shrink-0 sm:w-auto">
          <Button className="h-11 w-full gap-2 bg-teal-400 px-6 text-slate-950 shadow-lg shadow-teal-900/40 hover:bg-teal-300 sm:w-auto" aria-label="Start new practice session">
            <Plus className="h-4 w-4" />
            Start New Practice
          </Button>
        </Link>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {loading ? (
          Array.from({ length: 5 }).map((_, idx) => (
            <Card key={idx} className={`border-white/10 bg-[#151b24] p-4 shadow-sm shadow-black/40 animate-pulse sm:p-6 ${idx === 4 ? 'col-span-2 lg:col-span-1' : ''}`}>
              <div className="mb-3 flex items-center justify-between">
                <div className="h-3 w-16 rounded bg-white/10 sm:w-24" />
                <div className="h-8 w-8 rounded-lg bg-white/5" />
              </div>
              <div className="h-7 w-12 rounded bg-white/10 sm:w-16" />
            </Card>
          ))
        ) : (
          stats.map((stat, idx) => (
            <Card key={idx} className={`border-white/10 bg-[#151b24] p-4 shadow-sm shadow-black/40 sm:p-6 ${idx === 4 ? 'col-span-2 lg:col-span-1' : ''}`}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-white/50 sm:text-sm">{stat.label}</span>
                <div className="rounded-lg bg-teal-400/10 p-1.5 text-teal-400 sm:p-2">
                  {stat.icon}
                </div>
              </div>
              <div className="text-xl font-bold text-white sm:text-2xl">{stat.value}</div>
            </Card>
          ))
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Activity */}
        <Card className="lg:col-span-2 bg-[#151b24] border-white/10 flex flex-col shadow-sm shadow-black/40">
          <div className="p-6 border-b border-white/10 flex justify-between items-center">
            <h2 className="font-semibold text-lg text-white">Recent Interviews</h2>
            <Link to="/history">
              <Button variant="ghost" size="sm" className="text-teal-400 hover:text-teal-300 hover:bg-teal-400/10">View All</Button>
            </Link>
          </div>
          <div className="flex-1">
            {loading ? (
              <div className="space-y-0">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="p-6 flex items-center justify-between border-b border-white/10 animate-pulse">
                    <div className="flex flex-col gap-2 flex-1">
                      <div className="h-4 bg-white/10 rounded w-48" />
                      <div className="h-3 bg-white/5 rounded w-24" />
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="h-4 bg-white/10 rounded w-12" />
                      <div className="h-8 w-8 bg-white/5 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : interviews.length === 0 ? (
              <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-400/10 text-teal-400">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-white">No interviews yet</p>
                  <p className="mt-1 max-w-sm text-sm text-white/50">
                    Run your first practice session to unlock scores, skill trends, and coach tips here.
                  </p>
                </div>
                <Link to="/interview/setup">
                  <Button className="gap-2 bg-teal-400 text-slate-950 hover:bg-teal-300">
                    <Plus className="h-4 w-4" />
                    Start first practice
                  </Button>
                </Link>
              </div>
            ) : (
              interviews.slice(0, 5).map((interview, idx) => (
                <div key={interview.id} className={`flex flex-col gap-3 p-4 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-6 ${idx !== Math.min(interviews.length, 5) - 1 ? 'border-b border-white/10' : ''}`}>
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="truncate font-medium text-white">{interview.role}</span>
                    <span className="text-xs text-white/50">{interview.date}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end sm:gap-4">
                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      <span className="text-sm font-semibold text-white/65">{interview.score}%</span>
                      <Progress value={interview.score} className="h-1 w-24 bg-white/5 sm:w-20" />
                    </div>
                    <div className="flex items-center gap-1">
                      <Link to={`/results/${interview.id}`}>
                        <Button variant="ghost" size="icon" className="text-white/35 hover:bg-white/5 hover:text-white" aria-label="View interview results">
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                      <AlertDialog>
                        <AlertDialogTrigger render={
                          <Button variant="ghost" size="icon" className="text-white/35 hover:bg-red-500/10 hover:text-red-400" aria-label="Delete interview">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        } />
                        <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-[#151b24] text-white sm:max-w-sm">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-lg font-bold text-white">Delete Interview</AlertDialogTitle>
                            <AlertDialogDescription className="text-sm text-white/50">
                              This will permanently delete this interview result.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter className="mt-4 gap-3 sm:gap-3">
                            <AlertDialogCancel className="cursor-pointer border-white/10 bg-white/5 text-white/65 hover:bg-white/10">Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDelete(interview.id)} className="cursor-pointer border-0 bg-red-600 text-white hover:bg-red-700">Delete</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Skill Breakdown */}
        <Card className="bg-[#151b24] border-white/10 p-6 shadow-sm shadow-black/40">
          <h2 className="font-semibold text-lg mb-6 text-white">Skill Breakdown</h2>
          {interviews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.04] px-4 py-8 text-center">
              <p className="text-sm font-medium text-white/65">Skills unlock after your first session</p>
              <p className="mt-1 text-xs text-white/50">Complete a practice interview to see technical, communication, and presence scores.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <SkillStat label="Technical Knowledge" value={technicalScore} />
              <SkillStat label="Communication" value={communicationScore} />
              <SkillStat label="Confidence" value={confidenceScore} />
              <SkillStat label="Problem Solving" value={problemSolvingScore} />
              <SkillStat label="Professionalism" value={professionalismScore} />
            </div>
          )}
          
          <div className="mt-8 pt-6 border-t border-white/10">
            <div className="bg-teal-400/10 border border-teal-400/20 rounded-xl p-4 flex gap-4 items-start">
              <div className="p-2 bg-teal-400 rounded-lg text-slate-950 shadow-md shadow-teal-900/40">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="text-sm">
                <div className="font-semibold text-teal-300 mb-1">AI Coach Tip</div>
                <p className="text-white/65">{coachTip}</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function SkillStat({ label, value }: { label: string, value: number }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs font-medium uppercase tracking-wider">
        <span className="text-white/50">{label}</span>
        <span className="text-white">{value}%</span>
      </div>
      <Progress value={value} className="h-1.5 bg-white/5" />
    </div>
  );
}

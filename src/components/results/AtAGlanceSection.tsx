import {
  Brain, CheckCircle2, AlertTriangle, Gauge, Target, SkipForward,
  BarChart3, Sparkles,
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Badge } from '@/components/ui/badge';

interface FeedbackPoint {
  type: 'strength' | 'improvement';
  text: string;
}

interface Props {
  score: number;
  coverageScore: number;
  answeredCount: number;
  skippedCount: number;
  totalQuestions: number;
  averageRelevance: number;
  techPillar: number;
  verbalPillar: number;
  visualPillar: number;
  executiveVerdict: string;
  feedbackPoints: FeedbackPoint[];
  role: string;
  industry: string;
  difficulty: string;
  persona: string;
  voiceTone: string;
  keySkills?: string;
}

function StatStrip({
  label, value, suffix = '', accent, icon: Icon, iconColor,
}: {
  label: string;
  value: string | number;
  suffix?: string;
  accent: string;
  icon: typeof Brain;
  iconColor: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#151b24] bg-gradient-to-br ${accent} px-4 py-3.5`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-white/45">{label}</span>
        <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
      </div>
      <p className="mt-1.5 text-2xl font-black tracking-tight text-white">
        {value}{suffix}
      </p>
    </div>
  );
}

function gradeLabel(score: number) {
  if (score >= 90) return 'Outstanding';
  if (score >= 80) return 'Excellent';
  if (score >= 70) return 'Proficient';
  return 'Needs practice';
}

function PillarBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wide text-white/45">{label}</span>
        <span className="text-sm font-black text-white">{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function AtAGlanceSection({
  score,
  coverageScore,
  answeredCount,
  skippedCount,
  totalQuestions,
  averageRelevance,
  techPillar,
  verbalPillar,
  visualPillar,
  executiveVerdict,
  feedbackPoints,
  role,
  industry,
  difficulty,
  persona,
  voiceTone,
  keySkills,
}: Props) {
  const strengths = feedbackPoints.filter((p) => p.type === 'strength').slice(0, 2);
  const improvements = feedbackPoints.filter((p) => p.type === 'improvement').slice(0, 2);

  return (
    <div className="flex flex-col gap-5">
      {/* Top 4 stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatStrip label="Overall score" value={score} suffix="%" accent="from-teal-500/20 to-transparent" icon={Gauge} iconColor="text-teal-400" />
        <StatStrip label="Coverage" value={coverageScore} suffix="%" accent="from-emerald-500/20 to-transparent" icon={BarChart3} iconColor="text-emerald-400" />
        <StatStrip label="Answered" value={answeredCount} suffix={`/${Math.max(totalQuestions, 1)}`} accent="from-sky-500/20 to-transparent" icon={Target} iconColor="text-sky-400" />
        <StatStrip label="Relevance" value={averageRelevance} suffix="%" accent="from-violet-500/20 to-transparent" icon={Sparkles} iconColor="text-violet-400" />
      </div>

      {/* Score + verdict */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="relative flex flex-col items-center overflow-hidden rounded-3xl border border-white/10 bg-[#151b24] p-5 lg:col-span-4">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,212,191,0.12),transparent_60%)]" />
          <div className="relative mb-2 self-start">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-white/40">Overall grade</h3>
            <p className="text-xs text-white/55">{role} · {industry}</p>
          </div>
          <div className="relative my-2 flex h-36 w-36 items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[{ value: score }, { value: 100 - score }]}
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={62}
                  paddingAngle={3}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                >
                  <Cell fill="#2dd4bf" />
                  <Cell fill="#1e293b" />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-black text-white">{score}</span>
              <span className="text-[8px] font-bold uppercase tracking-widest text-white/40">Score</span>
            </div>
          </div>
          <Badge className="relative mb-4 rounded-full border-teal-400/20 bg-teal-400/10 px-3 py-1 text-xs font-bold text-teal-300">
            {gradeLabel(score)}
          </Badge>
          <div className="relative flex w-full flex-wrap gap-1.5">
            <Badge variant="outline" className="rounded-lg border-white/10 bg-white/[0.04] text-[9px] capitalize">{difficulty}</Badge>
            <Badge variant="outline" className="rounded-lg border-white/10 bg-white/[0.04] text-[9px]">{persona}</Badge>
            <Badge variant="outline" className="rounded-lg border-white/10 bg-white/[0.04] text-[9px]">{voiceTone}</Badge>
            {keySkills && (
              <Badge variant="outline" className="max-w-full truncate rounded-lg border-teal-400/20 bg-teal-400/10 text-[9px] text-teal-300">
                {keySkills}
              </Badge>
            )}
          </div>
          {skippedCount > 0 && (
            <p className="relative mt-3 flex items-center gap-1.5 text-[11px] text-amber-300/80">
              <SkipForward className="h-3 w-3" />
              {skippedCount} question{skippedCount === 1 ? '' : 's'} skipped
            </p>
          )}
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#151b24] p-5 lg:col-span-8">
          <div className="mb-3 flex items-center gap-2">
            <Brain className="h-4 w-4 text-teal-400" />
            <div>
              <h3 className="text-sm font-bold text-white">AI recruiter verdict</h3>
              <p className="text-xs text-white/45">Executive summary of your session</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-white/70">{executiveVerdict}</p>

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
            <PillarBar label="Content · 60%" value={techPillar} color="bg-teal-400" />
            <PillarBar label="Verbal · 25%" value={verbalPillar} color="bg-sky-400" />
            <PillarBar label="Visual · 15%" value={visualPillar} color="bg-emerald-500" />
          </div>
        </div>
      </div>

      {/* Strengths & focus */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4">
          <h4 className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Key strengths
          </h4>
          <ul className="space-y-2">
            {strengths.map((point, idx) => (
              <li key={idx} className="flex gap-2 text-xs leading-relaxed text-white/65">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
                {point.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-4">
          <h4 className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-amber-400">
            <AlertTriangle className="h-3.5 w-3.5" />
            Focus areas
          </h4>
          <ul className="space-y-2">
            {improvements.map((point, idx) => (
              <li key={idx} className="flex gap-2 text-xs leading-relaxed text-white/65">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" />
                {point.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

import { Trophy, TrendingDown, MessageSquare, CheckCircle2, SkipForward, Gauge } from 'lucide-react';
import type { EvaluationEntry } from '@/src/types';

interface Props {
  evaluations: EvaluationEntry[];
  answeredCount: number;
  skippedCount: number;
}

export function QuestionAnalyticsSummary({
  evaluations,
  answeredCount,
  skippedCount,
}: Props) {
  const total = evaluations.length;
  const answered = evaluations.filter((e) => !e.skipped);
  const avgScore = answered.length > 0
    ? Math.round(answered.reduce((sum, e) => sum + e.score, 0) / answered.length)
    : 0;

  const stats = [
    { label: 'Questions', value: String(total), icon: MessageSquare, accent: 'from-teal-500/20 to-transparent', iconColor: 'text-teal-400' },
    { label: 'Answered', value: String(answeredCount), icon: CheckCircle2, accent: 'from-emerald-500/20 to-transparent', iconColor: 'text-emerald-400' },
    { label: 'Skipped', value: String(skippedCount), icon: SkipForward, accent: 'from-amber-500/20 to-transparent', iconColor: 'text-amber-400' },
    { label: 'Avg Score', value: `${avgScore}%`, icon: Gauge, accent: 'from-sky-500/20 to-transparent', iconColor: 'text-sky-400' },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stats.map(({ label, value, icon: Icon, accent, iconColor }) => (
        <div
          key={label}
          className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#151b24] bg-gradient-to-br ${accent} px-4 py-3.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/45">{label}</span>
            <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
          </div>
          <p className="mt-1.5 text-2xl font-black tracking-tight text-white">{value}</p>
        </div>
      ))}
    </div>
  );
}

export function QuestionHighlightCards({ evaluations }: { evaluations: EvaluationEntry[] }) {
  const answered = evaluations.filter((e) => !e.skipped);
  const best = answered.length > 0
    ? answered.reduce((top, e) => (e.score > top.score ? e : top), answered[0])
    : null;
  const worst = answered.length > 1
    ? answered.reduce((low, e) => (e.score < low.score ? e : low), answered[0])
    : null;

  if (!best) return null;

  return (
    <div className="mt-4 grid grid-cols-1 gap-2.5">
      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Strongest</span>
          <span className="ml-auto text-sm font-black text-emerald-200">{best.score}%</span>
        </div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-white/60">{best.questionText}</p>
      </div>
      {worst && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.08] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Needs practice</span>
            <span className="ml-auto text-sm font-black text-amber-200">{worst.score}%</span>
          </div>
          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-white/60">{worst.questionText}</p>
        </div>
      )}
    </div>
  );
}

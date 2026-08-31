import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell,
} from 'recharts';
import type { EvaluationEntry } from '@/src/types';

interface Props {
  evaluations: EvaluationEntry[];
}

function scoreColor(score: number, skipped: boolean) {
  if (skipped) return '#475569';
  if (score >= 80) return '#34d399';
  if (score >= 50) return '#2dd4bf';
  return '#f87171';
}

export function QuestionScoreChart({ evaluations }: Props) {
  const data = evaluations.map((evaluation, index) => ({
    label: `Q${index + 1}`,
    score: evaluation.skipped ? 0 : evaluation.score,
    skipped: evaluation.skipped,
  }));

  if (data.length === 0) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center rounded-3xl border border-white/10 bg-[#151b24]">
        <p className="text-sm text-white/40">No question data available.</p>
      </div>
    );
  }

  return (
    <div className="relative h-full overflow-hidden rounded-3xl border border-white/10 bg-[#151b24] p-5">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(45,212,191,0.08),transparent_55%)]" />
      <div className="relative mb-3 flex items-end justify-between gap-3">
        <div>
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-white/40">Score curve</h3>
          <p className="mt-0.5 text-sm font-semibold text-white/80">How each answer scored</p>
        </div>
        <div className="flex items-center gap-3 text-[9px] font-bold uppercase tracking-wide text-white/40">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" /> 80+</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-teal-400" /> 50–79</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-400" /> &lt;50</span>
        </div>
      </div>
      <div className="relative h-48 w-full sm:h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <XAxis
              dataKey="label"
              tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: '#64748b', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const item = payload[0].payload as { label: string; score: number; skipped: boolean };
                return (
                  <div className="rounded-lg border border-white/10 bg-[#1e293b] px-3 py-2 text-xs shadow-lg">
                    <p className="font-bold text-white">{item.label}</p>
                    <p className="text-white/70">
                      {item.skipped ? 'Skipped' : `${item.score}%`}
                    </p>
                  </div>
                );
              }}
            />
            <Bar dataKey="score" radius={[8, 8, 0, 0]} maxBarSize={36}>
              {data.map((entry, index) => (
                <Cell key={index} fill={scoreColor(entry.score, entry.skipped)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

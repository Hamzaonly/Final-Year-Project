import { useState } from 'react';
import { Code2, Lightbulb } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { clampFeedbackSentences } from '@/src/services/localAiService';
import type { EvaluationEntry } from '@/src/types';

interface Props {
  key?: string | number;
  num: number;
  evaluation: EvaluationEntry;
}

function scoreTextClass(score: number) {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 50) return 'text-teal-400';
  return 'text-red-400';
}

export function CollapsibleQuestionResponse({ num, evaluation }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const {
    questionText,
    score,
    feedback,
    skipped,
    userAnswer,
    metrics,
    codeSolution,
    codeLanguage,
  } = evaluation;

  const improvementFeedback = clampFeedbackSentences(feedback || '', 3);

  return (
    <Card className={`overflow-hidden rounded-2xl border-white/10 bg-[#151b24] shadow-sm shadow-black/40 transition-colors hover:border-white/20 ${skipped ? 'opacity-75' : ''}`}>
      <button
        type="button"
        onClick={() => !skipped && setIsOpen((open) => !open)}
        className={`flex w-full items-center justify-between gap-4 p-4 text-left ${!skipped ? 'cursor-pointer hover:bg-white/[0.04]' : 'cursor-default'}`}
      >
        <span className="flex items-start gap-3">
          <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xs font-bold text-teal-400">
            {num}
          </span>
          <span>
            <span className="block text-sm font-bold leading-snug text-white">{questionText}</span>
            {skipped && (
              <Badge variant="outline" className="mt-1 border-red-500/20 bg-red-500/10 px-1.5 py-0 text-[8px] font-bold uppercase text-red-400">
                Skipped
              </Badge>
            )}
            {!skipped && metrics && (
              <span className="mt-1.5 flex flex-wrap gap-1.5">
                <Badge variant="outline" className="border-white/10 bg-white/5 px-1.5 py-0 text-[8px] font-bold text-white/50">
                  Rel {metrics.relevance}%
                </Badge>
                <Badge variant="outline" className="border-white/10 bg-white/5 px-1.5 py-0 text-[8px] font-bold text-white/50">
                  Clr {metrics.clarity}%
                </Badge>
              </span>
            )}
          </span>
        </span>
        <span className="flex items-center gap-3">
          <span className="flex-shrink-0 text-right">
            <span className={`block text-base font-black leading-none ${skipped ? 'text-white/40' : scoreTextClass(score)}`}>
              {skipped ? '-' : `${score}%`}
            </span>
            <span className="mt-1 block text-[8px] font-bold uppercase tracking-widest text-white/40">Accuracy</span>
          </span>
          {!skipped && <span className={`text-white/40 transition-transform ${isOpen ? 'rotate-180' : ''}`}>⌄</span>}
        </span>
      </button>

      {isOpen && !skipped && (
        <div className="space-y-4 border-t border-white/10 bg-white/[0.03] p-4 text-xs">
          {metrics && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {([
                ['Relevance', metrics.relevance],
                ['Clarity', metrics.clarity],
                ['Professionalism', metrics.professionalism],
              ] as const).map(([label, value]) => (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-bold text-white/50">{label}</span>
                    <span className="font-black text-white">{value}%</span>
                  </div>
                  <Progress value={value} className="h-1.5 bg-white/10" />
                </div>
              ))}
            </div>
          )}

          {userAnswer && (
            <div>
              <span className="mb-1 block font-bold text-white/50">Your Spoken Answer:</span>
              <p className="rounded-xl border border-white/10 bg-white/[0.04] p-3 font-semibold italic text-white/70">&ldquo;{userAnswer}&rdquo;</p>
            </div>
          )}

          {codeSolution && (
            <div>
              <span className="mb-1 flex items-center gap-1.5 font-bold text-white/50">
                <Code2 className="h-3.5 w-3.5" />
                Code Solution{codeLanguage ? ` (${codeLanguage})` : ''}:
              </span>
              <pre className="overflow-x-auto rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-[11px] leading-relaxed text-teal-200">
                {codeSolution}
              </pre>
            </div>
          )}

          <div>
            <span className="mb-1 flex items-center gap-1.5 font-bold text-amber-300">
              <Lightbulb className="h-3.5 w-3.5" />
              How to improve your answer
            </span>
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-3">
              <p className="text-xs font-medium leading-relaxed text-white/75">
                {improvementFeedback || 'No feedback available.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

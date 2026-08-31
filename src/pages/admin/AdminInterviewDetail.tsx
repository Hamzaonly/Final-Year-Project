import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { fetchAdminInterviewDetail, type AdminInterviewRow } from '@/src/services/adminApi';

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

export default function AdminInterviewDetail() {
  const { id } = useParams();
  const [interview, setInterview] = useState<AdminInterviewRow | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const result = await fetchAdminInterviewDetail(id);
        if (!cancelled) setInterview(result.interview);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load interview');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-400 border-t-transparent" />
      </div>
    );
  }

  if (error || !interview) {
    return <Card className="rounded-3xl border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-200">{error || 'Interview not found'}</Card>;
  }

  return (
    <div className="space-y-6">
      <Link to="/admin/interviews" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-400 hover:text-teal-300">
        <ArrowLeft className="h-4 w-4" />
        All interviews
      </Link>

      <Card className="rounded-3xl border-white/10 bg-[#151b24] p-6 shadow-sm shadow-black/40">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-black text-white">{interview.role}</h2>
            <p className="mt-1 text-sm text-white/50">
              {interview.userName} · {interview.userEmail || 'No email'}
            </p>
          </div>
          <div className="rounded-2xl border border-teal-400/20 bg-teal-400/10 px-4 py-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-teal-400">Score</p>
            <p className="text-3xl font-black text-teal-300">{interview.score}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Industry', interview.industry || 'General'],
            ['Difficulty', interview.difficulty],
            ['Persona', interview.persona || '—'],
            ['Category', interview.category || '—'],
            ['Coverage', `${interview.coverageScore}%`],
            ['Answered / skipped', `${interview.answeredCount} / ${interview.skippedCount}`],
            ['Created', formatDate(interview.createdAt)],
            ['Candidate', interview.userId],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-[#0c1117]/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">{label}</p>
              <p className="mt-1 truncate text-sm font-bold text-white">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to={`/admin/users/${interview.userId}`}
            className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-white/70 hover:bg-white/5 hover:text-white"
          >
            View candidate
          </Link>
        </div>
      </Card>

      <Card className="rounded-3xl border-white/10 bg-[#151b24] p-6 shadow-sm shadow-black/40">
        <h3 className="text-sm font-bold text-white">Pillar scores</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ['Answer quality', interview.textualScore],
            ['Verbal delivery', interview.audioScore],
            ['Visual presence', interview.videoScore],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl border border-white/10 bg-[#0c1117]/60 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">{label}</p>
              <p className="mt-1 text-2xl font-black text-white">{value}%</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="rounded-3xl border-white/10 bg-[#151b24] p-6 shadow-sm shadow-black/40">
        <h3 className="text-sm font-bold text-white">Question responses</h3>
        <div className="mt-4 space-y-3">
          {(interview.evaluations || []).length === 0 ? (
            <p className="text-sm text-white/50">No evaluation breakdown stored for this session.</p>
          ) : (
            interview.evaluations?.map((evaluation, index) => (
              <div key={index} className="rounded-2xl border border-white/10 bg-[#0c1117]/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-white">Q{index + 1}. {evaluation.questionText}</p>
                  <span className="shrink-0 text-sm font-black text-teal-400">
                    {evaluation.skipped ? 'Skipped' : `${evaluation.score}%`}
                  </span>
                </div>
                {!evaluation.skipped && (
                  <>
                    <p className="mt-2 text-xs leading-relaxed text-white/60">
                      <span className="font-bold text-white/80">Answer: </span>
                      {evaluation.userAnswer || '—'}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-white/60">
                      <span className="font-bold text-white/80">Feedback: </span>
                      {evaluation.feedback || '—'}
                    </p>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

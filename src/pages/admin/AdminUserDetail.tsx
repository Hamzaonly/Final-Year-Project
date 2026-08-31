import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { adminSetUserCredits } from '@/src/services/creditsApi';
import { fetchAdminUserDetail, type AdminInterviewRow, type AdminUserRow } from '@/src/services/adminApi';

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

function formatDuration(seconds: number) {
  if (!seconds) return '0m';
  const mins = Math.round(seconds / 60);
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
}

export default function AdminUserDetail() {
  const { uid } = useParams();
  const [user, setUser] = useState<AdminUserRow | null>(null);
  const [interviews, setInterviews] = useState<AdminInterviewRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [creditDraft, setCreditDraft] = useState('');
  const [creditSaving, setCreditSaving] = useState(false);
  const [creditMessage, setCreditMessage] = useState('');

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const result = await fetchAdminUserDetail(uid);
        if (!cancelled) {
          setUser(result.user);
          setInterviews(result.interviews);
          setCreditDraft(String(result.user.credits ?? 100));
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load user');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const saveCredits = async (event: FormEvent) => {
    event.preventDefault();
    if (!uid || !user) return;
    const next = Math.floor(Number(creditDraft));
    if (!Number.isFinite(next) || next < 0) {
      setCreditMessage('Enter a valid credit amount (0 or more).');
      return;
    }

    setCreditSaving(true);
    setCreditMessage('');
    try {
      const result = await adminSetUserCredits(uid, next);
      setUser({ ...user, credits: result.credits, creditsUsed: result.creditsUsed });
      setCreditDraft(String(result.credits));
      setCreditMessage('Credits updated.');
    } catch (err) {
      setCreditMessage(err instanceof Error ? err.message : 'Failed to update credits');
    } finally {
      setCreditSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-400 border-t-transparent" />
      </div>
    );
  }

  if (error || !user) {
    return <Card className="rounded-3xl border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-200">{error || 'User not found'}</Card>;
  }

  return (
    <div className="space-y-6">
      <Link to="/admin/users" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-400 hover:text-teal-300">
        <ArrowLeft className="h-4 w-4" />
        All users
      </Link>

      <Card className="rounded-3xl border-white/10 bg-[#151b24] p-6 shadow-sm shadow-black/40">
        <h2 className="text-xl font-black text-white">{user.fullName}</h2>
        <p className="mt-1 text-sm text-white/50">{user.email}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-[#0c1117]/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Joined</p>
            <p className="mt-1 text-sm font-bold text-white">{formatDate(user.createdAt)}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0c1117]/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Interviews</p>
            <p className="mt-1 text-sm font-bold text-white">{user.interviewCount}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0c1117]/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Avg score</p>
            <p className="mt-1 text-sm font-bold text-white">{user.averageScore}%</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0c1117]/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Credits</p>
            <p className="mt-1 text-sm font-bold text-white">{user.credits ?? '—'}</p>
            <p className="mt-0.5 text-[11px] text-white/50">Used: {user.creditsUsed ?? 0}</p>
          </div>
        </div>

        <form onSubmit={saveCredits} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-white/40">Set credits</label>
            <Input
              type="number"
              min={0}
              value={creditDraft}
              onChange={(event) => setCreditDraft(event.target.value)}
              className="mt-1 rounded-xl border-white/10 bg-[#0c1117] text-white"
            />
          </div>
          <Button type="submit" disabled={creditSaving} className="rounded-xl bg-teal-400 text-slate-950 hover:bg-teal-300">
            {creditSaving ? 'Saving…' : 'Update credits'}
          </Button>
        </form>
        {creditMessage && <p className="mt-2 text-sm text-white/60">{creditMessage}</p>}
        <p className="mt-2 text-xs text-white/40">1 credit = 30 seconds of live interview time (100 credits ≈ 50 minutes).</p>
      </Card>

      <Card className="overflow-hidden rounded-3xl border-white/10 bg-[#151b24] shadow-sm shadow-black/40">
        <div className="border-b border-white/10 px-5 py-4">
          <h3 className="text-sm font-bold text-white">Interview history</h3>
        </div>
        {interviews.length === 0 ? (
          <div className="p-8 text-center text-sm text-white/50">No cloud-synced interviews for this user yet.</div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="min-w-[42rem] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] uppercase tracking-wider text-white/40">
                <tr>
                  <th className="px-4 py-3 font-bold">Role</th>
                  <th className="px-4 py-3 font-bold">Difficulty</th>
                  <th className="px-4 py-3 font-bold">Score</th>
                  <th className="px-4 py-3 font-bold">Duration</th>
                  <th className="px-4 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 font-bold" />
                </tr>
              </thead>
              <tbody>
                {interviews.map((interview) => (
                  <tr key={interview.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{interview.role}</div>
                      <div className="text-xs text-white/50">{interview.industry || 'General'}</div>
                    </td>
                    <td className="px-4 py-3 capitalize text-white/60">{interview.difficulty}</td>
                    <td className="px-4 py-3 font-bold text-white">{interview.score}%</td>
                    <td className="px-4 py-3 text-white/60">{formatDuration(interview.duration)}</td>
                    <td className="px-4 py-3 text-white/60">{formatDate(interview.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/admin/interviews/${interview.id}`} className="font-semibold text-teal-400 hover:text-teal-300">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

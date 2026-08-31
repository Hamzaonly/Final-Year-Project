import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  ADMIN_CACHE_KEYS,
  fetchAdminUsers,
  isAdminCacheFresh,
  peekAdminCache,
  type AdminUserRow,
} from '@/src/services/adminApi';

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

export default function AdminUsers() {
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const cached = peekAdminCache<{ users: AdminUserRow[]; total: number }>(ADMIN_CACHE_KEYS.users(search));
  const [users, setUsers] = useState<AdminUserRow[]>(cached?.users ?? []);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let cancelled = false;
    const key = ADMIN_CACHE_KEYS.users(search);
    const existing = peekAdminCache<{ users: AdminUserRow[]; total: number }>(key);
    const fresh = isAdminCacheFresh(key);

    if (existing) {
      setUsers(existing.users);
      setLoading(false);
    } else {
      setLoading(true);
    }

    (async () => {
      setError('');
      try {
        const result = await fetchAdminUsers(search, { force: !fresh });
        if (!cancelled) setUsers(result.users);
      } catch (err) {
        if (!cancelled && !existing) {
          setError(err instanceof Error ? err.message : 'Failed to load users');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [search]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSearch(draft.trim());
  };

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search by name, email, or user id"
            className="rounded-xl border-white/10 bg-[#151b24] pl-9 text-white placeholder:text-white/40"
          />
        </div>
        <Button type="submit" className="rounded-xl bg-teal-400 text-slate-950 hover:bg-teal-300">Search</Button>
      </form>

      <Card className="overflow-hidden rounded-3xl border-white/10 bg-[#151b24] shadow-sm shadow-black/40">
        {loading ? (
          <div className="flex min-h-[30vh] items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-400 border-t-transparent" />
          </div>
        ) : error ? (
          <div className="p-6 text-sm text-amber-300">{error}</div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-sm text-white/50">No users matched this search.</div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="min-w-[48rem] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] uppercase tracking-wider text-white/40">
                <tr>
                  <th className="px-4 py-3 font-bold">Candidate</th>
                  <th className="px-4 py-3 font-bold">Joined</th>
                  <th className="px-4 py-3 font-bold">Credits</th>
                  <th className="px-4 py-3 font-bold">Interviews</th>
                  <th className="px-4 py-3 font-bold">Avg score</th>
                  <th className="px-4 py-3 font-bold">Last practice</th>
                  <th className="px-4 py-3 font-bold" />
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{user.fullName}</div>
                      <div className="text-xs text-white/50">{user.email}</div>
                    </td>
                    <td className="px-4 py-3 text-white/60">{formatDate(user.createdAt)}</td>
                    <td className="px-4 py-3 font-semibold text-white">{user.credits ?? '—'}</td>
                    <td className="px-4 py-3 font-semibold text-white">{user.interviewCount}</td>
                    <td className="px-4 py-3 font-semibold text-white">{user.averageScore}%</td>
                    <td className="px-4 py-3 text-white/60">{formatDate(user.lastInterviewAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/admin/users/${user.id}`} className="font-semibold text-teal-400 hover:text-teal-300">
                        View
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

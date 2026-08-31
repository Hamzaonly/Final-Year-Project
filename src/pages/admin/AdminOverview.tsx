import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, History, Award, Clock, TrendingUp, Activity } from 'lucide-react';
import { Card } from '@/components/ui/card';
import {
  ADMIN_CACHE_KEYS,
  fetchAdminOverview,
  isAdminCacheFresh,
  peekAdminCache,
  type AdminOverview as OverviewData,
} from '@/src/services/adminApi';

export default function AdminOverview() {
  const cached = peekAdminCache<OverviewData>(ADMIN_CACHE_KEYS.overview);
  const [data, setData] = useState<OverviewData | null>(cached);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const hasFreshCache = isAdminCacheFresh(ADMIN_CACHE_KEYS.overview);

    (async () => {
      if (cached && hasFreshCache) {
        // Soft refresh in background without spinner.
        setRefreshing(true);
        try {
          const overview = await fetchAdminOverview({ force: true });
          if (!cancelled) setData(overview);
        } catch {
          // Keep cached data on soft refresh failure.
        } finally {
          if (!cancelled) setRefreshing(false);
        }
        return;
      }

      if (!cached) setLoading(true);
      else setRefreshing(true);

      try {
        const overview = await fetchAdminOverview({ force: !hasFreshCache });
        if (!cancelled) {
          setData(overview);
          setError('');
        }
      } catch (err) {
        if (!cancelled && !cached) {
          setError(err instanceof Error ? err.message : 'Failed to load overview');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-400 border-t-transparent" />
      </div>
    );
  }

  if (error) {
    const needsFirestoreApi = /Cloud Firestore API has not been used|SERVICE_DISABLED|firestore\.googleapis\.com/i.test(error);
    return (
      <Card className="rounded-3xl border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-200">
        <p className="font-bold">Admin data unavailable</p>
        <p className="mt-2 leading-relaxed break-words text-amber-100/80">{error}</p>
        {needsFirestoreApi ? (
          <div className="mt-3 space-y-2 text-amber-100/70">
            <p>
              Your service account is working, but the <strong>Cloud Firestore API</strong> is disabled for this Google Cloud project.
            </p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Open{' '}
                <a
                  className="font-semibold text-teal-400 underline"
                  href="https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=ai-interviewer-bbd0f"
                  target="_blank"
                  rel="noreferrer"
                >
                  Enable Cloud Firestore API
                </a>
              </li>
              <li>Click <strong>Enable</strong> and wait 1–2 minutes</li>
              <li>Refresh this admin page</li>
            </ol>
          </div>
        ) : (
          <p className="mt-3 text-amber-100/60">
            Check <code className="font-mono">FIREBASE_SERVICE_ACCOUNT_PATH</code>,{' '}
            <code className="font-mono">ADMIN_EMAILS</code>, then restart the server.
          </p>
        )}
      </Card>
    );
  }

  if (!data) return null;

  const cards = [
    { label: 'Total users', value: data.totalUsers, icon: Users, hint: `+${data.newUsers7d} this week` },
    { label: 'Interviews', value: data.totalInterviews, icon: History, hint: `+${data.interviews7d} this week` },
    { label: 'Average score', value: `${data.averageScore}%`, icon: Award, hint: 'Completed sessions' },
    { label: 'Practice time', value: `${data.totalPracticeHours}h`, icon: Clock, hint: 'All candidates' },
    { label: 'Active (30d)', value: data.activeUsers30d, icon: Activity, hint: 'Practiced recently' },
    { label: 'New users (30d)', value: data.newUsers30d, icon: TrendingUp, hint: 'Joined this month' },
  ];

  return (
    <div className="space-y-6">
      {refreshing && (
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/35">Updating…</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, icon: Icon, hint }) => (
          <Card key={label} className="rounded-3xl border-white/10 bg-[#151b24] p-5 shadow-sm shadow-black/40">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/40">{label}</p>
                <p className="mt-2 text-3xl font-black text-white">{value}</p>
                <p className="mt-1 text-xs text-white/50">{hint}</p>
              </div>
              <div className="rounded-2xl bg-teal-400/10 p-2.5 text-teal-400">
                <Icon className="h-5 w-5" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="rounded-3xl border-white/10 bg-[#151b24] p-6 shadow-sm shadow-black/40">
        <h2 className="text-sm font-bold text-white">Quick actions</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/admin/users" className="rounded-xl bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-teal-300">
            Browse users
          </Link>
          <Link to="/admin/interviews" className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-white/70 hover:bg-white/5 hover:text-white">
            Browse interviews
          </Link>
        </div>
      </Card>
    </div>
  );
}

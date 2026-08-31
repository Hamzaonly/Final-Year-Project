import type { Express, NextFunction, Request, Response } from 'express';
import { getAdminFirestore, getAdminInitError, getFirebaseAdmin } from './firebaseAdmin';

type AuthPayload = {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  admin?: boolean;
};

function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminPayload(payload: AuthPayload | undefined): boolean {
  if (!payload) return false;
  if (payload.admin === true) return true;
  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  return Boolean(email) && adminEmails().has(email);
}

export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  const payload = res.locals.user as AuthPayload | undefined;
  if (!isAdminPayload(payload)) {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  next();
}

function serializeTimestamp(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const maybe = value as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof maybe.toDate === 'function') return maybe.toDate().toISOString();
    if (typeof maybe.seconds === 'number') return new Date(maybe.seconds * 1000).toISOString();
    if (typeof maybe._seconds === 'number') return new Date(maybe._seconds * 1000).toISOString();
  }
  return null;
}

function interviewSummary(id: string, data: Record<string, unknown>) {
  const metrics = (data.metrics || {}) as Record<string, unknown>;
  return {
    id,
    userId: String(data.userId || ''),
    role: String(data.role || ''),
    industry: String(data.industry || ''),
    difficulty: String(data.difficulty || ''),
    persona: String(data.persona || ''),
    category: data.category ? String(data.category) : '',
    date: String(data.date || ''),
    score: Number(data.score || 0),
    coverageScore: Number(data.coverageScore || 0),
    answeredCount: Number(data.answeredCount || 0),
    skippedCount: Number(data.skippedCount || 0),
    duration: Number(data.duration || 0),
    averageRelevance: Number(data.averageRelevance || 0),
    textualScore: Number(metrics.textualScore || 0),
    audioScore: Number(metrics.audioScore || 0),
    videoScore: Number(metrics.videoScore || 0),
    createdAt: serializeTimestamp(data.createdAt),
  };
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function requireAdminDb(res: Response) {
  const db = getAdminFirestore();
  if (!db) {
    res.status(503).json({
      error: 'Firebase Admin is not configured',
      detail: getAdminInitError() || 'Set FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_PATH, then restart the server.',
    });
    return null;
  }
  return db;
}

export function registerAdminRoutes(app: Express, requireAuth: (req: Request, res: Response, next: NextFunction) => void) {
  app.get('/api/admin/me', requireAuth, (_req, res) => {
    const payload = res.locals.user as AuthPayload;
    res.json({
      isAdmin: isAdminPayload(payload),
      uid: payload.sub || null,
      email: payload.email || null,
      adminConfigured: Boolean(getFirebaseAdmin()),
    });
  });

  app.use('/api/admin', requireAuth, requireAdmin);

  app.get('/api/admin/overview', async (_req, res) => {
    const db = requireAdminDb(res);
    if (!db) return;

    try {
      const [usersSnap, interviewsSnap] = await Promise.all([
        db.collection('users').get(),
        db.collection('interviews').get(),
      ]);

      const users = usersSnap.docs.map((doc) => {
        const data = doc.data() as Record<string, unknown>;
        return { id: doc.id, createdAt: data.createdAt };
      });
      const interviews = interviewsSnap.docs.map((doc) => interviewSummary(doc.id, doc.data() as Record<string, unknown>));

      const weekCutoff = daysAgo(7).getTime();
      const monthCutoff = daysAgo(30).getTime();

      const createdMs = (value: unknown) => {
        const iso = serializeTimestamp(value);
        return iso ? new Date(iso).getTime() : 0;
      };

      const newUsers7d = users.filter((user) => createdMs(user.createdAt) >= weekCutoff).length;
      const newUsers30d = users.filter((user) => createdMs(user.createdAt) >= monthCutoff).length;
      const interviews7d = interviews.filter((item) => {
        const ts = item.createdAt ? new Date(item.createdAt).getTime() : 0;
        return ts >= weekCutoff;
      }).length;

      const scored = interviews.filter((item) => item.score > 0);
      const averageScore = scored.length
        ? Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length)
        : 0;
      const totalPracticeSeconds = interviews.reduce((sum, item) => sum + item.duration, 0);

      const activeUserIds = new Set(
        interviews
          .filter((item) => item.createdAt && new Date(item.createdAt).getTime() >= monthCutoff)
          .map((item) => item.userId),
      );

      res.json({
        totalUsers: users.length,
        newUsers7d,
        newUsers30d,
        totalInterviews: interviews.length,
        interviews7d,
        averageScore,
        totalPracticeHours: Math.round((totalPracticeSeconds / 3600) * 10) / 10,
        activeUsers30d: activeUserIds.size,
      });
    } catch (error) {
      console.error('Admin overview failed:', error);
      const detail = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({
        error: 'Failed to load admin overview',
        detail,
      });
    }
  });

  app.get('/api/admin/users', async (req, res) => {
    const db = requireAdminDb(res);
    if (!db) return;

    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const [usersSnap, interviewsSnap] = await Promise.all([
        db.collection('users').get(),
        db.collection('interviews').select('userId', 'score', 'createdAt', 'duration').get(),
      ]);

      const interviewStats = new Map<string, { count: number; scoreSum: number; lastAt: number; practiceSeconds: number }>();
      interviewsSnap.docs.forEach((doc) => {
        const data = doc.data();
        const userId = String(data.userId || '');
        if (!userId) return;
        const current = interviewStats.get(userId) || { count: 0, scoreSum: 0, lastAt: 0, practiceSeconds: 0 };
        current.count += 1;
        current.scoreSum += Number(data.score || 0);
        current.practiceSeconds += Number(data.duration || 0);
        const created = serializeTimestamp(data.createdAt);
        const ms = created ? new Date(created).getTime() : 0;
        if (ms > current.lastAt) current.lastAt = ms;
        interviewStats.set(userId, current);
      });

      let users = usersSnap.docs.map((doc) => {
        const data = doc.data();
        const stats = interviewStats.get(doc.id);
        return {
          id: doc.id,
          fullName: String(data.fullName || 'Unnamed user'),
          email: String(data.email || ''),
          createdAt: serializeTimestamp(data.createdAt),
          interviewCount: stats?.count || 0,
          averageScore: stats && stats.count > 0 ? Math.round(stats.scoreSum / stats.count) : 0,
          lastInterviewAt: stats?.lastAt ? new Date(stats.lastAt).toISOString() : null,
          practiceHours: stats ? Math.round((stats.practiceSeconds / 3600) * 10) / 10 : 0,
          credits: typeof data.credits === 'number' ? Math.max(0, Math.floor(data.credits)) : null,
          creditsUsed: typeof data.creditsUsed === 'number' ? Math.max(0, Math.floor(data.creditsUsed)) : 0,
        };
      });

      if (q) {
        users = users.filter((user) =>
          user.fullName.toLowerCase().includes(q)
          || user.email.toLowerCase().includes(q)
          || user.id.toLowerCase().includes(q),
        );
      }

      users.sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      });

      res.json({ users, total: users.length });
    } catch (error) {
      console.error('Admin users list failed:', error);
      res.status(500).json({ error: 'Failed to load users' });
    }
  });

  app.get('/api/admin/users/:uid', async (req, res) => {
    const db = requireAdminDb(res);
    if (!db) return;

    try {
      const uid = String(req.params.uid || '').trim();
      if (!uid) {
        res.status(400).json({ error: 'User id is required' });
        return;
      }

      const userDoc = await db.collection('users').doc(uid).get();
      if (!userDoc.exists) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const data = userDoc.data() || {};
      const interviewsSnap = await db.collection('interviews').where('userId', '==', uid).get();
      const interviews = interviewsSnap.docs
        .map((doc) => interviewSummary(doc.id, doc.data()))
        .sort((a, b) => {
          const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return bTime - aTime;
        });

      const averageScore = interviews.length
        ? Math.round(interviews.reduce((sum, item) => sum + item.score, 0) / interviews.length)
        : 0;

      res.json({
        user: {
          id: userDoc.id,
          fullName: String(data.fullName || 'Unnamed user'),
          email: String(data.email || ''),
          createdAt: serializeTimestamp(data.createdAt),
          interviewCount: interviews.length,
          averageScore,
          credits: typeof data.credits === 'number' ? Math.max(0, Math.floor(data.credits)) : null,
          creditsUsed: typeof data.creditsUsed === 'number' ? Math.max(0, Math.floor(data.creditsUsed)) : 0,
          practiceHours: Math.round((interviews.reduce((sum, item) => sum + item.duration, 0) / 3600) * 10) / 10,
          lastInterviewAt: interviews[0]?.createdAt || null,
        },
        interviews,
      });
    } catch (error) {
      console.error('Admin user detail failed:', error);
      res.status(500).json({ error: 'Failed to load user detail' });
    }
  });

  app.post('/api/admin/users/:uid/credits', async (req, res) => {
    const db = requireAdminDb(res);
    if (!db) return;

    try {
      const uid = String(req.params.uid || '').trim();
      if (!uid) {
        res.status(400).json({ error: 'User id is required' });
        return;
      }

      const credits = Math.floor(Number(req.body?.credits));
      if (!Number.isFinite(credits) || credits < 0 || credits > 1_000_000) {
        res.status(400).json({ error: 'credits must be a number between 0 and 1000000' });
        return;
      }

      const ref = db.collection('users').doc(uid);
      const snap = await ref.get();
      if (!snap.exists) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const data = snap.data() || {};
      await ref.set({ credits }, { merge: true });
      res.json({
        ok: true,
        credits,
        creditsUsed: Math.max(0, Math.floor(Number(data.creditsUsed) || 0)),
      });
    } catch (error) {
      console.error('Admin set credits failed:', error);
      res.status(500).json({ error: 'Failed to update credits' });
    }
  });

  app.get('/api/admin/interviews', async (req, res) => {
    const db = requireAdminDb(res);
    if (!db) return;

    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const [interviewsSnap, usersSnap] = await Promise.all([
        db.collection('interviews').get(),
        db.collection('users').get(),
      ]);

      const userMap = new Map<string, { fullName: string; email: string }>(
        usersSnap.docs.map((doc) => {
          const data = doc.data() as Record<string, unknown>;
          return [doc.id, {
            fullName: String(data.fullName || 'Unnamed user'),
            email: String(data.email || ''),
          }];
        }),
      );

      let interviews = interviewsSnap.docs.map((doc) => {
        const summary = interviewSummary(doc.id, doc.data() as Record<string, unknown>);
        const owner = userMap.get(summary.userId);
        return {
          ...summary,
          userName: owner?.fullName || 'Unknown user',
          userEmail: owner?.email || '',
        };
      });

      if (q) {
        interviews = interviews.filter((item) =>
          item.role.toLowerCase().includes(q)
          || item.industry.toLowerCase().includes(q)
          || item.difficulty.toLowerCase().includes(q)
          || item.userName.toLowerCase().includes(q)
          || item.userEmail.toLowerCase().includes(q)
          || item.id.toLowerCase().includes(q),
        );
      }

      interviews.sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      });

      res.json({ interviews, total: interviews.length });
    } catch (error) {
      console.error('Admin interviews list failed:', error);
      res.status(500).json({ error: 'Failed to load interviews' });
    }
  });

  app.get('/api/admin/interviews/:id', async (req, res) => {
    const db = requireAdminDb(res);
    if (!db) return;

    try {
      const id = String(req.params.id || '').trim();
      const doc = await db.collection('interviews').doc(id).get();
      if (!doc.exists) {
        res.status(404).json({ error: 'Interview not found' });
        return;
      }

      const data = doc.data() || {};
      const summary = interviewSummary(doc.id, data);
      let userName = 'Unknown user';
      let userEmail = '';
      if (summary.userId) {
        const userDoc = await db.collection('users').doc(summary.userId).get();
        if (userDoc.exists) {
          const userData = userDoc.data() || {};
          userName = String(userData.fullName || userName);
          userEmail = String(userData.email || '');
        }
      }

      const evaluations = Array.isArray(data.evaluations)
        ? data.evaluations.map((evaluation: Record<string, unknown>) => ({
          questionText: String(evaluation.questionText || ''),
          score: Number(evaluation.score || 0),
          skipped: Boolean(evaluation.skipped),
          feedback: String(evaluation.feedback || '').slice(0, 500),
          userAnswer: String(evaluation.userAnswer || '').slice(0, 800),
        }))
        : [];

      res.json({
        interview: {
          ...summary,
          userName,
          userEmail,
          keySkills: String(data.keySkills || ''),
          voiceTone: String(data.voiceTone || ''),
          metrics: data.metrics || {},
          evaluations,
          coachingMoments: Array.isArray(data.coachingMoments) ? data.coachingMoments.slice(0, 12) : [],
        },
      });
    } catch (error) {
      console.error('Admin interview detail failed:', error);
      res.status(500).json({ error: 'Failed to load interview' });
    }
  });
}

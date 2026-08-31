import type { Express, NextFunction, Request, Response } from 'express';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { getAdminFirestore, getAdminInitError } from './firebaseAdmin';
import { creditsForDuration, defaultCredits, maxSecondsForCredits, secondsPerCredit } from './creditsConfig';

type AuthPayload = {
  sub?: string;
  email?: string;
};

function requireDb(res: Response) {
  const db = getAdminFirestore();
  if (!db) {
    res.status(503).json({
      error: 'Firebase Admin is not configured',
      detail: getAdminInitError() || 'Set FIREBASE_SERVICE_ACCOUNT_PATH, then restart the server.',
    });
    return null;
  }
  return db;
}

async function ensureUserCredits(
  db: Firestore,
  uid: string,
  email?: string,
) {
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  const starter = defaultCredits();

  if (!snap.exists) {
    await ref.set({
      fullName: email?.split('@')[0] || 'User',
      email: email || '',
      credits: starter,
      creditsUsed: 0,
      createdAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return { credits: starter, creditsUsed: 0 };
  }

  const data = snap.data() || {};
  if (typeof data.credits !== 'number') {
    await ref.set({ credits: starter, creditsUsed: Number(data.creditsUsed) || 0 }, { merge: true });
    return { credits: starter, creditsUsed: Number(data.creditsUsed) || 0 };
  }

  return {
    credits: Math.max(0, Math.floor(data.credits)),
    creditsUsed: Math.max(0, Math.floor(Number(data.creditsUsed) || 0)),
  };
}

export function registerCreditRoutes(
  app: Express,
  requireAuth: (req: Request, res: Response, next: NextFunction) => void,
) {
  app.get('/api/credits/me', requireAuth, async (_req, res) => {
    const db = requireDb(res);
    if (!db) return;

    try {
      const user = res.locals.user as AuthPayload;
      const uid = String(user.sub || '');
      if (!uid) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const balance = await ensureUserCredits(db, uid, user.email);
      res.json({
        credits: balance.credits,
        creditsUsed: balance.creditsUsed,
        secondsPerCredit: secondsPerCredit(),
        minutesRemaining: Math.round((maxSecondsForCredits(balance.credits) / 60) * 10) / 10,
        defaultCredits: defaultCredits(),
      });
    } catch (error) {
      console.error('Credits me failed:', error);
      res.status(500).json({ error: 'Failed to load credits' });
    }
  });

  app.post('/api/credits/start', requireAuth, async (_req, res) => {
    const db = requireDb(res);
    if (!db) return;

    try {
      const user = res.locals.user as AuthPayload;
      const uid = String(user.sub || '');
      if (!uid) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const balance = await ensureUserCredits(db, uid, user.email);
      if (balance.credits <= 0) {
        res.status(402).json({
          error: 'No credits remaining',
          detail: 'Your free practice time is used up. Ask an admin to add credits.',
          credits: 0,
          maxSeconds: 0,
        });
        return;
      }

      res.json({
        ok: true,
        credits: balance.credits,
        maxSeconds: maxSecondsForCredits(balance.credits),
        secondsPerCredit: secondsPerCredit(),
      });
    } catch (error) {
      console.error('Credits start failed:', error);
      res.status(500).json({ error: 'Failed to start credit session' });
    }
  });

  app.post('/api/credits/consume', requireAuth, async (req, res) => {
    const db = requireDb(res);
    if (!db) return;

    try {
      const user = res.locals.user as AuthPayload;
      const uid = String(user.sub || '');
      if (!uid) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const durationSeconds = Math.max(0, Math.floor(Number(req.body?.durationSeconds) || 0));
      const charge = creditsForDuration(durationSeconds);

      if (charge <= 0) {
        const balance = await ensureUserCredits(db, uid, user.email);
        res.json({
          ok: true,
          charged: 0,
          credits: balance.credits,
          creditsUsed: balance.creditsUsed,
          durationSeconds,
        });
        return;
      }

      const ref = db.collection('users').doc(uid);
      const result = await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const starter = defaultCredits();
        const data = snap.exists ? (snap.data() || {}) : {};
        const current = typeof data.credits === 'number' ? Math.max(0, Math.floor(data.credits)) : starter;
        const used = Math.max(0, Math.floor(Number(data.creditsUsed) || 0));
        const charged = Math.min(charge, current);
        const nextCredits = current - charged;
        const nextUsed = used + charged;

        const payload: Record<string, unknown> = {
          credits: nextCredits,
          creditsUsed: nextUsed,
        };
        if (!snap.exists) {
          payload.fullName = user.email?.split('@')[0] || 'User';
          payload.email = user.email || '';
          payload.createdAt = FieldValue.serverTimestamp();
        }

        tx.set(ref, payload, { merge: true });
        return { charged, credits: nextCredits, creditsUsed: nextUsed };
      });

      res.json({
        ok: true,
        ...result,
        durationSeconds,
        secondsPerCredit: secondsPerCredit(),
      });
    } catch (error) {
      console.error('Credits consume failed:', error);
      res.status(500).json({ error: 'Failed to consume credits' });
    }
  });
}

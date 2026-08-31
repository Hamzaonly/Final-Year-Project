import { readFileSync } from 'node:fs';
import { applicationDefault, cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let initAttempted = false;
let initError: string | null = null;
let app: App | null = null;

function parseServiceAccount(): ServiceAccount | null {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) {
    return JSON.parse(inlineJson) as ServiceAccount;
  }

  const accountPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (!accountPath) return null;

  const raw = readFileSync(accountPath, 'utf8');
  return JSON.parse(raw) as ServiceAccount;
}

/** Initializes Firebase Admin once. Returns null when credentials are missing. */
export function getFirebaseAdminApp(): App | null {
  if (app) return app;
  if (getApps().length > 0) {
    app = getApps()[0]!;
    return app;
  }
  if (initAttempted) return null;
  initAttempted = true;

  try {
    const serviceAccount = parseServiceAccount();
    const projectId =
      process.env.FIREBASE_PROJECT_ID ||
      process.env.GCLOUD_PROJECT ||
      process.env.GOOGLE_CLOUD_PROJECT ||
      (serviceAccount as ServiceAccount & { project_id?: string } | null)?.projectId ||
      (serviceAccount as ServiceAccount & { project_id?: string } | null)?.project_id ||
      'ai-interviewer-bbd0f';

    app = serviceAccount
      ? initializeApp({
        credential: cert(serviceAccount),
        projectId,
      })
      : initializeApp({
        credential: applicationDefault(),
        projectId,
      });
    initError = null;
    return app;
  } catch (error) {
    initError = error instanceof Error ? error.message : 'Firebase Admin failed to initialize';
    console.warn('Firebase Admin unavailable:', initError);
    app = null;
    return null;
  }
}

export function getFirebaseAdmin(): App | null {
  return getFirebaseAdminApp();
}

export function getAdminInitError(): string | null {
  getFirebaseAdminApp();
  return initError;
}

export function getAdminFirestore(): Firestore | null {
  const instance = getFirebaseAdminApp();
  return instance ? getFirestore(instance) : null;
}

export function getAdminAuth(): Auth | null {
  const instance = getFirebaseAdminApp();
  return instance ? getAuth(instance) : null;
}

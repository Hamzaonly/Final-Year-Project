/**
 * Grant or revoke the Firebase Auth custom claim `admin: true`.
 *
 * Usage:
 *   npx tsx scripts/grantAdmin.ts user@example.com
 *   npx tsx scripts/grantAdmin.ts user@example.com --revoke
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_PATH
 * (path to a Firebase service-account JSON key).
 */
import dotenv from 'dotenv';
dotenv.config();

import { getAdminAuth, getFirebaseAdminApp, getAdminInitError } from '../src/server/firebaseAdmin';

async function main() {
  const email = process.argv[2]?.trim();
  const revoke = process.argv.includes('--revoke');

  if (!email || email.startsWith('-')) {
    console.error('Usage: npx tsx scripts/grantAdmin.ts <email> [--revoke]');
    process.exit(1);
  }

  if (!getFirebaseAdminApp()) {
    console.error('Firebase Admin failed to initialize.');
    console.error(getAdminInitError() || 'Set FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON in .env');
    process.exit(1);
  }

  const auth = getAdminAuth();
  if (!auth) {
    console.error('Firebase Auth admin client unavailable.');
    process.exit(1);
  }

  const user = await auth.getUserByEmail(email);
  const nextClaims: Record<string, unknown> = { ...(user.customClaims || {}) };
  if (revoke) {
    delete nextClaims.admin;
  } else {
    nextClaims.admin = true;
  }

  await auth.setCustomUserClaims(user.uid, nextClaims);
  console.log(revoke
    ? `Revoked admin claim for ${email} (${user.uid})`
    : `Granted admin claim for ${email} (${user.uid})`);
  console.log('Ask the user to sign out/in (or refresh their ID token) so the claim appears in the client.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

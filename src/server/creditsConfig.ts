/** Starter balance for every new user (100 credits ≈ 50 minutes). */
export function defaultCredits(): number {
  const raw = Number(process.env.FREE_CREDITS_DEFAULT ?? 100);
  return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 100;
}

/** 1 credit = 30 seconds (half a minute) of live interview time. */
export function secondsPerCredit(): number {
  const raw = Number(process.env.CREDIT_SECONDS ?? 30);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 30;
}

export function creditsForDuration(durationSeconds: number): number {
  const seconds = Math.max(0, Math.floor(Number(durationSeconds) || 0));
  if (seconds <= 0) return 0;
  return Math.ceil(seconds / secondsPerCredit());
}

export function maxSecondsForCredits(credits: number): number {
  const balance = Math.max(0, Math.floor(Number(credits) || 0));
  return balance * secondsPerCredit();
}

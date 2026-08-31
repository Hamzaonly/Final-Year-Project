import { authorizedFetch } from '@/src/services/apiClient';

export interface CreditBalance {
  credits: number;
  creditsUsed: number;
  secondsPerCredit: number;
  minutesRemaining: number;
  defaultCredits: number;
}

async function readJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof body?.error === 'string'
      ? body.error
      : `Request failed (${response.status})`;
    const detail = typeof body?.detail === 'string' ? ` ${body.detail}` : '';
    throw new Error(`${message}${detail}`);
  }
  return body as T;
}

export async function fetchMyCredits() {
  const response = await authorizedFetch('/api/credits/me');
  return readJson<CreditBalance>(response);
}

export async function startCreditSession() {
  const response = await authorizedFetch('/api/credits/start', { method: 'POST' });
  return readJson<{
    ok: boolean;
    credits: number;
    maxSeconds: number;
    secondsPerCredit: number;
  }>(response);
}

export async function consumeCredits(durationSeconds: number, interviewId?: string) {
  const response = await authorizedFetch('/api/credits/consume', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ durationSeconds, interviewId }),
  });
  return readJson<{
    ok: boolean;
    charged: number;
    credits: number;
    creditsUsed: number;
    durationSeconds: number;
  }>(response);
}

export async function adminSetUserCredits(uid: string, credits: number) {
  const response = await authorizedFetch(`/api/admin/users/${encodeURIComponent(uid)}/credits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credits }),
  });
  return readJson<{ ok: boolean; credits: number; creditsUsed: number }>(response);
}

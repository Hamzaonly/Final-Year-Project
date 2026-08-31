import { authorizedFetch } from '@/src/services/apiClient';

export interface AdminOverview {
  totalUsers: number;
  newUsers7d: number;
  newUsers30d: number;
  totalInterviews: number;
  interviews7d: number;
  averageScore: number;
  totalPracticeHours: number;
  activeUsers30d: number;
}

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  createdAt: string | null;
  interviewCount: number;
  averageScore: number;
  lastInterviewAt: string | null;
  practiceHours: number;
  credits?: number | null;
  creditsUsed?: number;
}

export interface AdminInterviewRow {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  role: string;
  industry: string;
  difficulty: string;
  persona: string;
  category: string;
  date: string;
  score: number;
  coverageScore: number;
  answeredCount: number;
  skippedCount: number;
  duration: number;
  averageRelevance: number;
  textualScore: number;
  audioScore: number;
  videoScore: number;
  createdAt: string | null;
  keySkills?: string;
  voiceTone?: string;
  metrics?: Record<string, unknown>;
  evaluations?: Array<{
    questionText: string;
    score: number;
    skipped: boolean;
    feedback: string;
    userAnswer: string;
  }>;
  coachingMoments?: unknown[];
}

type CacheEntry<T> = { data: T; fetchedAt: number };

const MEMORY_CACHE = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 2 * 60 * 1000; // serve instantly for 2 minutes
const STORAGE_PREFIX = 'aura_admin_cache_v1:';

function storageKey(key: string) {
  return `${STORAGE_PREFIX}${key}`;
}

function readStorage<T>(key: string): CacheEntry<T> | null {
  try {
    const raw = sessionStorage.getItem(storageKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.fetchedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStorage<T>(key: string, entry: CacheEntry<T>) {
  try {
    sessionStorage.setItem(storageKey(key), JSON.stringify(entry));
  } catch {
    // Ignore quota / private-mode failures.
  }
}

function getCacheEntry<T>(key: string): CacheEntry<T> | null {
  const memory = MEMORY_CACHE.get(key) as CacheEntry<T> | undefined;
  if (memory) return memory;
  const stored = readStorage<T>(key);
  if (stored) {
    MEMORY_CACHE.set(key, stored);
    return stored;
  }
  return null;
}

function setCacheEntry<T>(key: string, data: T) {
  const entry: CacheEntry<T> = { data, fetchedAt: Date.now() };
  MEMORY_CACHE.set(key, entry);
  writeStorage(key, entry);
  return entry;
}

export function peekAdminCache<T>(key: string): T | null {
  return getCacheEntry<T>(key)?.data ?? null;
}

export function isAdminCacheFresh(key: string, ttlMs = CACHE_TTL_MS): boolean {
  const entry = getCacheEntry(key);
  return Boolean(entry && Date.now() - entry.fetchedAt < ttlMs);
}

export function clearAdminCache() {
  MEMORY_CACHE.clear();
  try {
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // ignore
  }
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

async function cachedFetch<T>(
  key: string,
  loader: () => Promise<T>,
  options?: { force?: boolean; ttlMs?: number },
): Promise<T> {
  const ttlMs = options?.ttlMs ?? CACHE_TTL_MS;
  const cached = getCacheEntry<T>(key);
  if (!options?.force && cached && Date.now() - cached.fetchedAt < ttlMs) {
    return cached.data;
  }

  const data = await loader();
  setCacheEntry(key, data);
  return data;
}

export async function fetchAdminMe() {
  const response = await authorizedFetch('/api/admin/me');
  return readJson<{ isAdmin: boolean; uid: string | null; email: string | null; adminConfigured: boolean }>(response);
}

export const ADMIN_CACHE_KEYS = {
  overview: 'overview',
  users: (search = '') => `users:${search.trim().toLowerCase()}`,
  interviews: (search = '') => `interviews:${search.trim().toLowerCase()}`,
} as const;

export async function fetchAdminOverview(options?: { force?: boolean }) {
  return cachedFetch(ADMIN_CACHE_KEYS.overview, async () => {
    const response = await authorizedFetch('/api/admin/overview');
    return readJson<AdminOverview>(response);
  }, options);
}

export async function fetchAdminUsers(search = '', options?: { force?: boolean }) {
  const key = ADMIN_CACHE_KEYS.users(search);
  return cachedFetch(key, async () => {
    const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    const response = await authorizedFetch(`/api/admin/users${query}`);
    return readJson<{ users: AdminUserRow[]; total: number }>(response);
  }, options);
}

export async function fetchAdminUserDetail(uid: string) {
  const response = await authorizedFetch(`/api/admin/users/${encodeURIComponent(uid)}`);
  return readJson<{ user: AdminUserRow; interviews: AdminInterviewRow[] }>(response);
}

export async function fetchAdminInterviews(search = '', options?: { force?: boolean }) {
  const key = ADMIN_CACHE_KEYS.interviews(search);
  return cachedFetch(key, async () => {
    const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    const response = await authorizedFetch(`/api/admin/interviews${query}`);
    return readJson<{ interviews: AdminInterviewRow[]; total: number }>(response);
  }, options);
}

export async function fetchAdminInterviewDetail(id: string) {
  const response = await authorizedFetch(`/api/admin/interviews/${encodeURIComponent(id)}`);
  return readJson<{ interview: AdminInterviewRow }>(response);
}

let prefetchInFlight: Promise<void> | null = null;

/** Warm overview + default list caches in the background. */
export function prefetchAdminDashboard() {
  if (prefetchInFlight) return prefetchInFlight;

  prefetchInFlight = (async () => {
    try {
      await Promise.allSettled([
        fetchAdminOverview(),
        fetchAdminUsers(),
        fetchAdminInterviews(),
      ]);
    } finally {
      prefetchInFlight = null;
    }
  })();

  return prefetchInFlight;
}

/** Prefetch lazy admin route chunks so navigation isn't blocked on JS download. */
export function prefetchAdminRouteChunks() {
  void import('@/src/pages/admin/AdminLayout');
  void import('@/src/pages/admin/AdminOverview');
  void import('@/src/pages/admin/AdminUsers');
  void import('@/src/pages/admin/AdminInterviews');
}

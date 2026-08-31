import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';

import { db } from '@/src/lib/firebase';
import type { DashboardInterview, SessionData } from '@/src/types';

const RESULT_PREFIX = 'interview_results_';

function getTimestamp(interview: DashboardInterview) {
  const createdAt = interview.createdAt as { seconds?: number; toDate?: () => Date } | string | undefined;
  if (typeof createdAt === 'object' && typeof createdAt?.seconds === 'number') return createdAt.seconds * 1000;
  if (typeof createdAt === 'object' && typeof createdAt?.toDate === 'function') return createdAt.toDate().getTime();
  if (typeof createdAt === 'string') return new Date(createdAt).getTime();
  return interview.date ? new Date(interview.date).getTime() : 0;
}

function sortNewestFirst(interviews: DashboardInterview[]) {
  return interviews.sort((a, b) => getTimestamp(b) - getTimestamp(a));
}

export function getOwnedLocalInterview(interviewId: string, userId: string): SessionData | null {
  const key = `${RESULT_PREFIX}${interviewId}`;
  const stored = localStorage.getItem(key);
  if (!stored) return null;

  try {
    const parsed = JSON.parse(stored) as SessionData;
    return parsed?.userId === userId ? parsed : null;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}

export function getLocalInterviews(userId: string): DashboardInterview[] {
  const interviews: DashboardInterview[] = [];

  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key?.startsWith(RESULT_PREFIX)) continue;

    const interviewId = key.slice(RESULT_PREFIX.length);
    const interview = getOwnedLocalInterview(interviewId, userId);
    if (interview) interviews.push({ id: interviewId, ...interview });
  }

  return sortNewestFirst(interviews);
}

export async function getMergedInterviews(userId: string): Promise<DashboardInterview[]> {
  let cloudInterviews: DashboardInterview[] = [];
  try {
    const snapshot = await getDocs(query(
      collection(db, 'interviews'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
    ));
    cloudInterviews = snapshot.docs.map((snapshotDoc) => ({
      id: snapshotDoc.id,
      ...snapshotDoc.data(),
    })) as DashboardInterview[];
  } catch (error) {
    console.warn('Could not load cloud interviews:', error);
  }

  const merged = new Map<string, DashboardInterview>();
  getLocalInterviews(userId).forEach((interview) => merged.set(interview.id, interview));
  cloudInterviews.forEach((interview) => merged.set(interview.id, interview));
  return sortNewestFirst([...merged.values()]);
}

export async function saveInterview(interviewId: string, session: SessionData) {
  const storageKey = `${RESULT_PREFIX}${interviewId}`;
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      ...session,
      createdAt: new Date().toISOString(),
    }));
  } catch (error) {
    console.warn('Could not cache interview results locally:', error);
  }

  try {
    await setDoc(doc(db, 'interviews', interviewId), session);
  } catch (error) {
    console.warn('Could not sync interview results to Firestore; using the local copy.', error);
  }
}

export async function deleteInterview(interviewId: string) {
  try {
    await deleteDoc(doc(db, 'interviews', interviewId));
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code !== 'permission-denied') throw error;
    // A local-only result has no cloud document, so owner-only rules reject the delete.
  }

  localStorage.removeItem(`${RESULT_PREFIX}${interviewId}`);
}

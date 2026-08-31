import { useEffect, useState } from 'react';

import { deleteInterview, getLocalInterviews, getMergedInterviews } from '@/src/services/interviewRepository';
import type { DashboardInterview } from '@/src/types';

export function useInterviews(userId?: string) {
  const [interviews, setInterviews] = useState<DashboardInterview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    const localInterviews = getLocalInterviews(userId);
    if (localInterviews.length > 0) {
      setInterviews(localInterviews);
      setLoading(false);
    }

    getMergedInterviews(userId)
      .then((merged) => {
        if (!cancelled) setInterviews(merged);
      })
      .catch((error) => console.error('Could not load interviews:', error))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const removeInterview = async (interviewId: string) => {
    await deleteInterview(interviewId);
    setInterviews((current) => current.filter((interview) => interview.id !== interviewId));
  };

  return { interviews, loading, removeInterview };
}

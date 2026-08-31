export type InterviewDifficulty = 'easy' | 'medium' | 'hard';

/** Normalize UI difficulty values. */
export function normalizeDifficulty(difficulty: string | undefined | null): InterviewDifficulty {
  const value = String(difficulty || '').trim().toLowerCase();
  if (value === 'easy' || value === 'hard') return value;
  return 'medium';
}

export function isFriendlyRecruiter(persona: string | undefined | null): boolean {
  const value = String(persona || '').trim().toLowerCase();
  return value.includes('friendly') && value.includes('recruiter');
}

/**
 * Question difficulty used for generation:
 * - Medium + Friendly Recruiter → easy (warm, approachable interview)
 * - Otherwise → the user's selected difficulty
 */
export function resolveQuestionDifficulty(
  difficulty: string | undefined | null,
  persona: string | undefined | null,
): InterviewDifficulty {
  const selected = normalizeDifficulty(difficulty);
  if (selected === 'medium' && isFriendlyRecruiter(persona)) {
    return 'easy';
  }
  return selected;
}

export function difficultyGuidance(difficulty: InterviewDifficulty): string {
  if (difficulty === 'easy') {
    return 'EASY means fundamentals, clear wording, straightforward practical use, and simple examples. Avoid advanced architecture, scale, or deep system design.';
  }
  if (difficulty === 'hard') {
    return 'HARD means ambiguous production scenarios, architecture/implementation trade-offs, scale, failure modes, security, performance, and justified decisions.';
  }
  return 'MEDIUM means applied production work, debugging, integration, testing, realistic edge cases, and justified trade-offs.';
}

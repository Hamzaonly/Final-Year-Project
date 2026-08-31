export const MAX_INTERVIEW_QUESTION_WORDS = 28;

const IMPERATIVE_QUESTION_OPENERS = /^(write|implement|design|describe|explain|compare|debug|tell|walk|give|show|create|build)\b/i;
const META_OR_PERSONA_PREFIX = /^(question\s*\d+|warm-?up|final question|technical deep-?dive|be precise|from an engineering perspective|explain your reasoning|i(?:'d| would) love to hear|let(?:'s| us) explore|please walk me through this|i(?:'m| am) curious|please give a structured answer|focus on measurable impact|consider the business outcome|take a strategic view|take your time|use this to demonstrate|let(?:'s| us) work through|use a practical production approach|focus on real-world trade-offs|assume a normal delivery deadline)\s*[:.]/i;

export function countQuestionWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Reject generated prompts that do not sound like something an interviewer
 * would ask aloud. This is intentionally strict: the local generator can fill
 * any rejected slots with concise questions.
 */
export function isRealisticInterviewQuestion(value: unknown): value is string {
  if (typeof value !== 'string') return false;

  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length < 8 || text.length > 240) return false;
  if (countQuestionWords(text) > MAX_INTERVIEW_QUESTION_WORDS) return false;
  if (META_OR_PERSONA_PREFIX.test(text)) return false;

  const questionMarks = (text.match(/\?/g) || []).length;
  if (questionMarks > 2) return false;

  return questionMarks > 0 || IMPERATIVE_QUESTION_OPENERS.test(text);
}

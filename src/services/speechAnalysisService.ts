export interface FillerWordAnalysis {
  total: number;
  breakdown: Record<string, number>;
}

export interface RecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

const META_TRANSCRIPT_PATTERN = /\b(?:audio (?:file|clip)|transcription|unable to transcribe|no (?:audible )?speech|as an ai)\b/i;

const FILLER_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'um/uh', pattern: /\b(?:um+|uh+|erm+|hmm+)\b/gi },
  { label: 'you know', pattern: /\byou\s+know\b/gi },
  { label: 'I mean', pattern: /\bi\s+mean\b/gi },
  { label: 'kind of', pattern: /\bkind\s+of\b/gi },
  { label: 'sort of', pattern: /\bsort\s+of\b/gi },
  { label: 'basically', pattern: /\bbasically\b/gi },
  { label: 'actually', pattern: /\bactually\b/gi },
  { label: 'literally', pattern: /\bliterally\b/gi },
  { label: 'like', pattern: /\blike\b/gi },
];

export function analyzeFillerWords(transcript: string): FillerWordAnalysis {
  const breakdown: Record<string, number> = {};
  let total = 0;

  for (const { label, pattern } of FILLER_PATTERNS) {
    const count = transcript.match(pattern)?.length ?? 0;
    if (count > 0) breakdown[label] = count;
    total += count;
  }

  return { total, breakdown };
}

export function joinTranscriptParts(...parts: Array<string | null | undefined>): string {
  return parts
    .map((part) => part?.trim() ?? '')
    .filter(Boolean)
    .join(' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Pick the browser recognition hypothesis that best balances acoustic
 * confidence with vocabulary from the active interview. Context is a small
 * tie-breaker only, so it cannot manufacture an answer that was not spoken.
 */
export function chooseRecognitionAlternative(
  alternatives: RecognitionAlternativeLike[],
  contextValues: string[],
): RecognitionAlternativeLike {
  const usable = alternatives
    .map((alternative) => ({
      transcript: alternative.transcript?.trim() ?? '',
      confidence: normalizeConfidence(alternative.confidence),
    }))
    .filter((alternative) => alternative.transcript.length > 0);
  if (usable.length === 0) return { transcript: '', confidence: 0 };

  const contextTerms = new Set(
    contextValues.flatMap((value) => tokens(value)).filter(isUsefulContextTerm),
  );

  return usable.reduce((best, candidate) => {
    const candidateScore = recognitionAlternativeScore(candidate, contextTerms);
    const bestScore = recognitionAlternativeScore(best, contextTerms);
    return candidateScore > bestScore ? candidate : best;
  });
}

/** Join recognition restarts without duplicating the overlapping phrase. */
export function mergeTranscriptWithOverlap(existing: string, incoming: string): string {
  const left = existing.trim();
  const right = incoming.trim();
  if (!left) return right;
  if (!right) return left;

  const leftWords = left.split(/\s+/);
  const rightWords = right.split(/\s+/);
  const maximumOverlap = Math.min(leftWords.length, rightWords.length, 24);
  let overlap = 0;

  for (let size = maximumOverlap; size >= 1; size -= 1) {
    const leftTail = leftWords.slice(-size).map(normalizeRecognitionWord);
    const rightHead = rightWords.slice(0, size).map(normalizeRecognitionWord);
    if (leftTail.every((word, index) => word.length > 0 && word === rightHead[index])) {
      // A single short word is too common to be reliable overlap.
      if (size > 1 || leftTail[0].length >= 5) overlap = size;
      break;
    }
  }

  return joinTranscriptParts(left, rightWords.slice(overlap).join(' '));
}

/**
 * Gemini is normally more accurate on the completed recording, but a malformed
 * or hallucinated response must not replace a usable browser transcript.
 */
export function chooseBestTranscript(browserDraft: string, modelTranscript: string): string {
  const local = browserDraft.trim();
  const remote = modelTranscript.trim().replace(/^```(?:text)?\s*|\s*```$/gi, '').trim();
  if (!remote || META_TRANSCRIPT_PATTERN.test(remote)) return local;
  if (!local) return remote;

  const localTokens = tokens(local);
  const remoteTokens = tokens(remote);
  if (remoteTokens.length < Math.max(2, Math.floor(localTokens.length * 0.35))) return local;

  if (localTokens.length >= 5) {
    const localSet = new Set(localTokens);
    const overlap = new Set(remoteTokens.filter((token) => localSet.has(token))).size;
    const requiredOverlap = Math.max(2, Math.floor(Math.min(localSet.size, 12) * 0.25));
    if (overlap < requiredOverlap) return local;
  }

  return remote;
}

/**
 * Accept an AI-cleaned transcript only when it remains a close, ordered match
 * to the captured speech. This prevents a cleanup model from answering the
 * interview question, paraphrasing the candidate, or removing hesitations.
 */
export function chooseSafeTranscriptRefinement(originalTranscript: string, refinedTranscript: string): string {
  const original = originalTranscript.trim();
  const refined = refinedTranscript
    .trim()
    .replace(/^```(?:text)?\s*|\s*```$/gi, '')
    .replace(/^["']|["']$/g, '')
    .trim();

  if (!original || !refined || META_TRANSCRIPT_PATTERN.test(refined)) return original;

  const originalTokens = tokens(original);
  const refinedTokens = tokens(refined);
  if (originalTokens.length === 0 || refinedTokens.length === 0) return original;

  const lengthRatio = refinedTokens.length / originalTokens.length;
  if (lengthRatio < 0.7 || lengthRatio > 1.3) return original;

  const matchedInOrder = fuzzyOrderedMatches(originalTokens, refinedTokens);
  const requiredCoverage = Math.min(originalTokens.length, refinedTokens.length) < 5 ? 0.4 : 0.58;
  const coverage = matchedInOrder / Math.max(originalTokens.length, refinedTokens.length);
  if (coverage < requiredCoverage) return original;

  // Filler words are evidence used by fluency scoring and must not be polished away.
  if (analyzeFillerWords(original).total !== analyzeFillerWords(refined).total) return original;

  return refined;
}

function tokens(value: string): string[] {
  return value.toLowerCase().match(/[a-z0-9+#.-]+/g) ?? [];
}

const CONTEXT_STOP_WORDS = new Set([
  'about', 'after', 'also', 'and', 'are', 'can', 'could', 'describe', 'explain',
  'for', 'from', 'have', 'how', 'interview', 'into', 'its', 'role', 'should',
  'that', 'the', 'their', 'then', 'this', 'use', 'using', 'was', 'what', 'when',
  'where', 'which', 'why', 'with', 'would', 'you', 'your',
]);

function isUsefulContextTerm(term: string): boolean {
  return term.length >= 3 && !CONTEXT_STOP_WORDS.has(term);
}

function normalizeConfidence(confidence: number | undefined): number {
  return Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence ?? 0)) : 0;
}

function recognitionAlternativeScore(
  alternative: RecognitionAlternativeLike,
  contextTerms: Set<string>,
): number {
  const alternativeTokens = tokens(alternative.transcript);
  const contextMatches = new Set(alternativeTokens.filter((token) => contextTerms.has(token))).size;
  // Confidence remains dominant. Context can resolve close hypotheses such as
  // "react" vs "wrecked", but cannot rescue a very unlikely alternative.
  return normalizeConfidence(alternative.confidence) * 100 + Math.min(3, contextMatches) * 4;
}

function normalizeRecognitionWord(word: string): string {
  return word.toLowerCase().replace(/^[^a-z0-9+#.-]+|[^a-z0-9+#.-]+$/g, '');
}

function fuzzyOrderedMatches(left: string[], right: string[]): number {
  const rows = left.length + 1;
  const columns = right.length + 1;
  const table = Array.from({ length: rows }, () => Array<number>(columns).fill(0));

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < columns; j++) {
      table[i][j] = tokensAreClose(left[i - 1], right[j - 1])
        ? table[i - 1][j - 1] + 1
        : Math.max(table[i - 1][j], table[i][j - 1]);
    }
  }

  return table[left.length][right.length];
}

function tokensAreClose(left: string, right: string): boolean {
  if (left === right) return true;
  const longestLength = Math.max(left.length, right.length);
  if (longestLength < 4) return false;
  return levenshteinDistance(left, right) / longestLength <= 0.34;
}

function levenshteinDistance(left: string, right: string): number {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let i = 1; i <= left.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;

    for (let j = 1; j <= right.length; j++) {
      const above = previous[j];
      previous[j] = left[i - 1] === right[j - 1]
        ? diagonal
        : Math.min(diagonal, previous[j - 1], above) + 1;
      diagonal = above;
    }
  }

  return previous[right.length];
}

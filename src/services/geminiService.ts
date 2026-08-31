import { authorizedFetch } from './apiClient';
import type { Question } from '@/src/types';
import type { EvaluationResult } from './localAiService';
import { chooseSafeTranscriptRefinement } from './speechAnalysisService';
import { isRealisticInterviewQuestion } from './interviewQuestionQuality';

class GeminiService {
  async generateQuestions(
    jobRole: string,
    industry: string,
    difficulty: string,
    count: number,
    persona: string = "Friendly Recruiter",
    voiceTone: string = "Neutral",
    keySkills: string = "",
    category: string = "technical",
    excludeQuestions: string[] = [],
  ): Promise<Question[]> {
    const { correctSetupFieldsLocally, sanitizeGeneratedQuestions } = await import('./setupTextCorrection');
    const original = { jobRole, industry, keySkills };
    const cleaned = correctSetupFieldsLocally(original);

    try {
      const response = await authorizedFetch('/api/ai/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobRole: cleaned.jobRole,
          industry: cleaned.industry,
          difficulty,
          count,
          persona,
          voiceTone,
          keySkills: cleaned.keySkills,
          category,
          excludeQuestions,
        })
      });
      if (!response.ok) throw new Error('API request failed');
      const questions = await response.json() as Question[];
      const validQuestions = sanitizeGeneratedQuestions(questions, cleaned, original)
        .filter((question) => isRealisticInterviewQuestion(question.questionText))
        .slice(0, count);

      if (validQuestions.length < count) {
        const { localAiService } = await import('./localAiService');
        const supplemental = localAiService.generateQuestions(
          cleaned.jobRole,
          cleaned.industry,
          difficulty,
          count - validQuestions.length,
          persona,
          voiceTone,
          cleaned.keySkills,
          category,
          [...excludeQuestions, ...validQuestions.map((question) => question.questionText)],
        );
        return [...validQuestions, ...supplemental].map((question, index) => ({
          ...question,
          questionNumber: index + 1,
        }));
      }

      return validQuestions.map((question, index) => ({
        ...question,
        questionNumber: index + 1,
      }));
    } catch (error) {
      console.error('Error fetching questions from backend:', error);
      const { localAiService } = await import('./localAiService');
      const questions = localAiService.generateQuestions(
        cleaned.jobRole,
        cleaned.industry,
        difficulty,
        count,
        persona,
        voiceTone,
        cleaned.keySkills,
        category,
        excludeQuestions,
      );
      return sanitizeGeneratedQuestions(questions, cleaned, original);
    }
  }

  async evaluateAnswer(
    questionText: string,
    userAnswer: string,
    persona: string = "Friendly Recruiter",
    voiceTone: string = "Neutral",
    jobRole: string = '',
    industry: string = '',
    difficulty: string = 'medium',
    keySkills: string = '',
    category: string = 'technical',
    codeSolution?: string,
    codeLanguage?: string
  ): Promise<EvaluationResult> {
    try {
      const response = await authorizedFetch('/api/ai/evaluate-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionText, userAnswer, persona, voiceTone, jobRole, industry, difficulty, keySkills, category, codeSolution, codeLanguage })
      });
      if (!response.ok) throw new Error('API request failed');
      return await response.json() as EvaluationResult;
    } catch (error) {
      console.error('Error evaluating answer via backend:', error);
      const { localAiService } = await import('./localAiService');
      return localAiService.evaluateAnswer(
        questionText,
        userAnswer,
        persona,
        voiceTone,
        jobRole,
        difficulty,
        keySkills,
        category,
        codeSolution,
      );
    }
  }

  async refineTranscript(
    questionText: string,
    transcript: string,
    jobRole: string = '',
    keySkills: string = '',
  ): Promise<string> {
    const original = transcript.trim();
    if (!original) return original;

    try {
      const response = await authorizedFetch('/api/ai/refine-transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionText, transcript: original, jobRole, keySkills }),
      });
      if (!response.ok) return original;

      const result = await response.json() as { text?: unknown };
      return chooseSafeTranscriptRefinement(
        original,
        typeof result.text === 'string' ? result.text : '',
      );
    } catch (error) {
      console.warn('Transcript cleanup failed; preserving the captured transcript:', error);
      return original;
    }
  }

  async correctSetupFields(fields: {
    jobRole: string;
    industry: string;
    keySkills: string;
  }): Promise<{ jobRole: string; industry: string; keySkills: string }> {
    const { correctSetupFieldsLocally, mergeSetupCorrection } = await import('./setupTextCorrection');
    try {
      const response = await authorizedFetch('/api/ai/correct-setup-fields', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
      if (!response.ok) throw new Error('API request failed');
      const data = await response.json() as Partial<typeof fields>;
      return mergeSetupCorrection(fields, data);
    } catch (error) {
      console.warn('Setup field correction failed; using local corrections:', error);
      return correctSetupFieldsLocally(fields);
    }
  }
}

export const geminiService = new GeminiService();

import assert from 'node:assert/strict';
import test from 'node:test';

import { localAiService } from '../src/services/localAiService';
import {
  MAX_INTERVIEW_QUESTION_WORDS,
  countQuestionWords,
  isRealisticInterviewQuestion,
} from '../src/services/interviewQuestionQuality';

test('offline generation produces concise, natural questions for the selected field', () => {
  const questions = localAiService.generateQuestions(
    'Frontend Engineer',
    'Financial Technology',
    'medium',
    10,
    'Friendly Recruiter',
    'Warm',
    'React, TypeScript',
    'technical',
  );

  assert.equal(questions.length, 10);
  assert.equal(new Set(questions.map((question) => question.id)).size, 10);
  assert.equal(new Set(questions.map((question) => question.questionText)).size, 10);
  assert.ok(questions.some((question) => /react|typescript/i.test(question.questionText)));
  assert.ok(questions.some((question) => /state|props|component|virtual dom|frontend engineer/i.test(question.questionText)));
  questions.forEach((question) => {
    assert.equal(isRealisticInterviewQuestion(question.questionText), true);
    assert.ok(countQuestionWords(question.questionText) <= MAX_INTERVIEW_QUESTION_WORDS);
    assert.doesNotMatch(question.questionText, /As a Frontend Engineer in the Financial Technology industry/i);
    assert.doesNotMatch(question.questionText, /Technical deep-dive:|I'd love to hear your approach/i);
  });
});

test('offline generation avoids questions used in an earlier interview', () => {
  const settings = [
    'Backend Engineer',
    'Healthcare',
    'hard',
    10,
    'Strict Technical Lead',
    'Assertive',
    'Node.js, PostgreSQL',
    'system-design',
  ] as const;
  const firstInterview = localAiService.generateQuestions(...settings);
  const secondInterview = localAiService.generateQuestions(
    ...settings,
    firstInterview.map((question) => question.questionText),
  );
  const firstTexts = new Set(firstInterview.map((question) => question.questionText));

  assert.equal(secondInterview.length, 10);
  assert.equal(secondInterview.some((question) => firstTexts.has(question.questionText)), false);
  secondInterview.forEach((question) => {
    const text = question.questionText.toLowerCase();
    assert.equal(isRealisticInterviewQuestion(question.questionText), true);
    assert.match(text, /design|scale|fail|load|reliable|components|trade-offs|monitor/);
  });
});

test('software developer questions resemble real company interviews', () => {
  const questions = localAiService.generateQuestions(
    'Software Developer',
    'Technology',
    'medium',
    10,
    'Strict Technical Lead',
    'Neutral',
    'JavaScript, SQL',
    'technical',
  );

  assert.equal(questions.length, 10);
  assert.ok(questions.some((question) => /production|api|refactor|javascript|sql/i.test(question.questionText)));
  questions.forEach((question) => {
    assert.equal(isRealisticInterviewQuestion(question.questionText), true);
    assert.ok(countQuestionWords(question.questionText) <= 28);
    assert.doesNotMatch(question.questionText, /As a Software Developer in the Technology industry/i);
  });
});

test('question quality guard rejects long and scripted AI prompts', () => {
  assert.equal(isRealisticInterviewQuestion('How would you debug a production issue?'), true);
  assert.equal(
    isRealisticInterviewQuestion('Technical deep-dive: How would you debug a production issue?'),
    false,
  );
  assert.equal(
    isRealisticInterviewQuestion('As a software developer in the technology industry, explain how you would build a feature, test every edge case, discuss security, compare several alternatives, justify all trade-offs, and describe monitoring after release?'),
    false,
  );
});

test('offline coding evaluation considers the submitted solution', () => {
  const result = localAiService.evaluateAnswer(
    'Write a function to check if a given word is a palindrome.',
    '',
    'Strict Technical Lead',
    'Assertive',
    'Software Engineer',
    'easy',
    '',
    'coding',
    'function isPalindrome(value) { return value === value.split(\'\').reverse().join(\'\'); }',
  );

  assert.ok(result.score > 0);
  assert.ok(result.metrics.relevance > 10);
});

test('weak brief answers score low without free baseline points', () => {
  const result = localAiService.evaluateAnswer(
    'Explain how React state works in a frontend engineer role.',
    'I dunno, stuff changes.',
    'Strict Technical Lead',
    'Assertive',
    'Frontend Engineer',
    'medium',
    'React',
    'technical',
  );

  assert.ok(result.score < 40, `expected weak answer under 40, got ${result.score}`);
  assert.ok(result.metrics.relevance < 35);
  assert.ok(result.metrics.professionalism < 40);
});

test('strong detailed answers can still earn high scores', () => {
  const result = localAiService.evaluateAnswer(
    'Explain how React state works in a frontend engineer role.',
    [
      'Firstly, I design component state to store data that changes over time.',
      'I implement useState and useReducer, then debug stale closures carefully.',
      'In one situation the task was to optimize re-renders; the action was memoization,',
      'and the result was faster UI for React and TypeScript screens.',
      'Finally I collaborate with the team to analyse trade-offs before production.',
    ].join(' '),
    'Friendly Recruiter',
    'Warm',
    'Frontend Engineer',
    'medium',
    'React, TypeScript',
    'technical',
  );

  assert.ok(result.score >= 70, `expected strong answer at least 70, got ${result.score}`);
  assert.ok(result.metrics.relevance >= 60);
  assert.ok(result.metrics.clarity >= 60);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { createInterviewPdf } from '../src/services/pdfReportService';

test('creates a valid, multi-page interview report PDF', async () => {
  const pdf = await createInterviewPdf({
    filename: 'aura-test-report.pdf',
    role: 'Frontend Engineer',
    industry: 'Technology',
    date: '2026-07-28',
    score: 82,
    answeredCount: 12,
    totalQuestions: 12,
    skippedCount: 0,
    coverageScore: 100,
    executiveVerdict: 'Strong performance with clear and relevant answers.',
    pillars: [
      { label: 'Answer quality', value: '84%' },
      { label: 'Verbal delivery', value: '80%' },
      { label: 'Visual presence', value: '78%' },
    ],
    metrics: [
      { label: 'Coverage', value: '100%' },
      { label: 'Clarity', value: '82%' },
    ],
    strengths: ['Clear explanations'],
    focusAreas: ['Add more concrete examples'],
    questions: Array.from({ length: 12 }, (_, index) => ({
      question: `How would you solve scenario ${index + 1}?`,
      score: 80,
      skipped: false,
      answer: 'I would analyze the requirements, compare options, implement the solution, and monitor the result.',
      feedback: 'Include a concrete example and describe the tradeoffs.',
    })),
  });

  const bytes = new Uint8Array(pdf.output('arraybuffer'));
  const signature = String.fromCharCode(...bytes.slice(0, 5));

  assert.equal(signature, '%PDF-');
  assert.ok(bytes.length > 10_000);
  assert.ok(pdf.getNumberOfPages() > 1);
});

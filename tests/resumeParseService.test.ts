import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseResumeProfileLocally } from '../src/services/resumeProfileParser';

describe('parseResumeProfileLocally', () => {
  it('extracts role, industry, and skills from resume text', () => {
    const text = `
Jane Doe
Frontend Developer
Technology / SaaS

Skills: React, TypeScript, Next.js, Tailwind, Node.js
Experience building fintech dashboards.
`;
    const profile = parseResumeProfileLocally(text, 'jane-frontend.pdf');
    assert.match(profile.jobRole, /Frontend|Developer/i);
    assert.equal(profile.industry, 'Finance');
    assert.match(profile.keySkills, /React/i);
    assert.match(profile.keySkills, /TypeScript/i);
  });
});

export interface ResumeProfile {
  jobRole: string;
  industry: string;
  keySkills: string;
}

const SKILL_CATALOG = [
  'React', 'Next.js', 'Angular', 'Vue', 'Svelte', 'TypeScript', 'JavaScript', 'HTML', 'CSS', 'Tailwind',
  'Node.js', 'Express', 'NestJS', 'Python', 'Django', 'Flask', 'FastAPI', 'Java', 'Spring', 'Kotlin',
  'C#', '.NET', 'Go', 'Rust', 'PHP', 'Laravel', 'Ruby', 'Rails', 'Swift', 'Flutter', 'Dart',
  'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Firebase', 'Firestore', 'GraphQL', 'REST',
  'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'CI/CD', 'Git', 'Linux',
  'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'Pandas', 'NumPy', 'NLP',
  'Figma', 'UI/UX', 'Product Management', 'Agile', 'Scrum', 'Jira', 'Communication',
];

const ROLE_HINTS: Array<{ match: RegExp; role: string; industry?: string }> = [
  { match: /\b(frontend|front-end|react developer|ui developer)\b/i, role: 'Frontend Developer' },
  { match: /\b(backend|back-end|server-side|api developer)\b/i, role: 'Backend Developer' },
  { match: /\b(full[\s-]?stack)\b/i, role: 'Full Stack Developer' },
  { match: /\b(data scientist|machine learning|ml engineer|ai engineer)\b/i, role: 'Data Scientist' },
  { match: /\b(data analyst|business intelligence|bi analyst)\b/i, role: 'Data Analyst' },
  { match: /\b(devops|sre|site reliability|cloud engineer)\b/i, role: 'DevOps Engineer' },
  { match: /\b(mobile|android|ios|flutter|react native)\b/i, role: 'Mobile Developer' },
  { match: /\b(product manager|product owner)\b/i, role: 'Product Manager', industry: 'Product Management' },
  { match: /\b(project manager|scrum master)\b/i, role: 'Project Manager', industry: 'Technology' },
  { match: /\b(ui\/ux|ux designer|product designer)\b/i, role: 'UI/UX Designer' },
  { match: /\b(qa|quality assurance|test engineer|sdet)\b/i, role: 'QA Engineer' },
  { match: /\b(software engineer|software developer|programmer)\b/i, role: 'Software Engineer' },
];

const INDUSTRY_HINTS: Array<{ match: RegExp; industry: string }> = [
  { match: /\b(fintech|finance|banking|trading)\b/i, industry: 'Finance' },
  { match: /\b(healthcare|hospital|medical|pharma)\b/i, industry: 'Healthcare' },
  { match: /\b(edtech|education|e-learning)\b/i, industry: 'Education' },
  { match: /\b(ecommerce|e-commerce|retail)\b/i, industry: 'E-commerce' },
  { match: /\b(cybersecurity|security)\b/i, industry: 'Cybersecurity' },
  { match: /\b(game|gaming)\b/i, industry: 'Gaming' },
  { match: /\b(saas|software|technology|information technology)\b/i, industry: 'Technology' },
];

/** Heuristic profile fill from resume text (works without Gemini). */
export function parseResumeProfileLocally(text: string, fileName = ''): ResumeProfile {
  const haystack = `${fileName}\n${text}`.replace(/\u0000/g, ' ');
  const lower = haystack.toLowerCase();

  let jobRole = 'Software Engineer';
  let industry = 'Technology';

  for (const hint of ROLE_HINTS) {
    if (hint.match.test(haystack)) {
      jobRole = hint.role;
      if (hint.industry) industry = hint.industry;
      break;
    }
  }

  const topLines = haystack
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 12);
  for (const line of topLines) {
    if (line.length < 4 || line.length > 80) continue;
    if (/@|http|linkedin|github|phone|\d{3}[-.\s]?\d{3}/i.test(line)) continue;
    if (/\b(developer|engineer|designer|manager|analyst|scientist|architect|lead|intern)\b/i.test(line)) {
      jobRole = line.replace(/\s{2,}/g, ' ').trim();
      break;
    }
  }

  for (const hint of INDUSTRY_HINTS) {
    if (hint.match.test(haystack)) {
      industry = hint.industry;
      break;
    }
  }

  const foundSkills: string[] = [];
  for (const skill of SKILL_CATALOG) {
    const pattern = new RegExp(`\\b${escapeRegExp(skill).replace(/\s+/g, '\\s+')}\\b`, 'i');
    if (pattern.test(haystack) && !foundSkills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
      foundSkills.push(skill);
    }
  }

  const skillsSection = haystack.match(/(?:skills|technical skills|tech stack)\s*[:\-]\s*([^\n]{10,400})/i);
  if (skillsSection?.[1]) {
    skillsSection[1]
      .split(/[,|•·/]+/)
      .map((part) => part.trim())
      .filter((part) => part.length >= 2 && part.length <= 40)
      .slice(0, 16)
      .forEach((part) => {
        if (!foundSkills.some((s) => s.toLowerCase() === part.toLowerCase())) {
          foundSkills.push(part);
        }
      });
  }

  let keySkills = foundSkills.slice(0, 12).join(', ');
  if (!keySkills) {
    if (lower.includes('frontend') || lower.includes('react')) {
      keySkills = 'React, TypeScript, JavaScript, CSS, HTML';
    } else if (lower.includes('backend') || lower.includes('node')) {
      keySkills = 'Node.js, Express, SQL, MongoDB, REST';
    } else if (lower.includes('data') || lower.includes('python')) {
      keySkills = 'Python, SQL, Machine Learning, Data Analysis';
    } else {
      keySkills = 'Communication, Problem Solving, Teamwork';
    }
  }

  return { jobRole, industry, keySkills };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

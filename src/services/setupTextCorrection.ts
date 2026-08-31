/** Spelling fixes for interview setup fields (local + fuzzy fallback). */

const TERM_MAP: Record<string, string> = {
  // Roles / titles
  technsation: 'Technician',
  technition: 'Technician',
  techician: 'Technician',
  technican: 'Technician',
  tecnition: 'Technician',
  tecncian: 'Technician',
  technecian: 'Technician',
  techincal: 'Technical',
  tecnical: 'Technical',
  fronend: 'Frontend',
  frontned: 'Frontend',
  frontent: 'Frontend',
  frontedn: 'Frontend',
  backned: 'Backend',
  backent: 'Backend',
  fulstack: 'Fullstack',
  fullstak: 'Fullstack',
  fullsatck: 'Fullstack',
  sofware: 'Software',
  softwar: 'Software',
  enginer: 'Engineer',
  engeneer: 'Engineer',
  engiener: 'Engineer',
  enginner: 'Engineer',
  develper: 'Developer',
  developr: 'Developer',
  developper: 'Developer',
  progrmer: 'Programmer',
  programer: 'Programmer',
  analist: 'Analyst',
  anaylst: 'Analyst',
  architct: 'Architect',
  architecht: 'Architect',
  maneger: 'Manager',
  mangager: 'Manager',
  desinger: 'Designer',
  desginer: 'Designer',
  consultnt: 'Consultant',
  consultent: 'Consultant',
  intership: 'Internship',
  interniship: 'Internship',
  // Industries
  tecnology: 'Technology',
  tehcnology: 'Technology',
  techology: 'Technology',
  tecnlogy: 'Technology',
  finace: 'Finance',
  finnance: 'Finance',
  healtcare: 'Healthcare',
  healhcare: 'Healthcare',
  educaton: 'Education',
  educaiton: 'Education',
  manufactoring: 'Manufacturing',
  manufactring: 'Manufacturing',
  // Tech skills
  reat: 'React',
  reactjs: 'React',
  reactt: 'React',
  vuejs: 'Vue',
  anglar: 'Angular',
  angualr: 'Angular',
  typescipt: 'TypeScript',
  typescrit: 'TypeScript',
  javascrpt: 'JavaScript',
  javascrit: 'JavaScript',
  nodejs: 'Node.js',
  nodjs: 'Node.js',
  expres: 'Express',
  mongdb: 'MongoDB',
  mongoodb: 'MongoDB',
  postgress: 'PostgreSQL',
  postgres: 'PostgreSQL',
  postresql: 'PostgreSQL',
  mysl: 'MySQL',
  pyton: 'Python',
  pythn: 'Python',
  dajngo: 'Django',
  flsk: 'Flask',
  dockr: 'Docker',
  kubernets: 'Kubernetes',
  kuberntes: 'Kubernetes',
  machinelearing: 'Machine Learning',
  machne: 'Machine',
  learing: 'Learning',
  artifical: 'Artificial',
  inteligence: 'Intelligence',
  interveiw: 'Interview',
  intervew: 'Interview',
  senoir: 'Senior',
  juior: 'Junior',
  midle: 'Middle',
  analitics: 'Analytics',
  anaytics: 'Analytics',
  databse: 'Database',
  datbase: 'Database',
  algorthm: 'Algorithm',
  algoritm: 'Algorithm',
  fabricaton: 'Fabrication',
  fabricashon: 'Fabrication',
  fabication: 'Fabrication',
};

/** Canonical vocabulary for fuzzy matching unknown typos. */
const VOCAB = [
  'Technician', 'Technical', 'Technology', 'Engineer', 'Engineering', 'Developer', 'Development',
  'Software', 'Frontend', 'Backend', 'Fullstack', 'Full-Stack', 'Programmer', 'Analyst', 'Architect',
  'Manager', 'Designer', 'Consultant', 'Specialist', 'Administrator', 'Scientist', 'Intern', 'Internship',
  'Senior', 'Junior', 'Lead', 'Principal', 'Associate',
  'Finance', 'Healthcare', 'Education', 'Manufacturing', 'Retail', 'Marketing', 'Sales', 'Operations',
  'React', 'Angular', 'Vue', 'TypeScript', 'JavaScript', 'Python', 'Java', 'Node.js', 'Express',
  'MongoDB', 'PostgreSQL', 'MySQL', 'Docker', 'Kubernetes', 'AWS', 'Azure', 'SQL', 'HTML', 'CSS',
  'Machine', 'Learning', 'Artificial', 'Intelligence', 'Analytics', 'Database', 'Algorithm',
  'Fabrication', 'Interview', 'Product', 'Project', 'Quality', 'Support', 'Security', 'Network',
  'Cloud', 'DevOps', 'Mobile', 'Web', 'Data', 'Business', 'System', 'Systems',
];

const BRANDS = [
  'React', 'Node.js', 'TypeScript', 'JavaScript', 'MongoDB', 'PostgreSQL', 'MySQL',
  'AWS', 'SQL', 'HTML', 'CSS', 'API', 'UI', 'UX', 'DevOps',
];

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9.+#]/g, '');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

function fuzzyCorrect(token: string): string | null {
  const key = normalizeKey(token);
  if (key.length < 4) return null;

  let best: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const word of VOCAB) {
    const candidateKey = normalizeKey(word);
    // Length gate keeps "tech" from becoming "Technician"
    if (Math.abs(candidateKey.length - key.length) > 3) continue;
    const distance = levenshtein(key, candidateKey);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = word;
    }
  }

  if (!best) return null;

  // Allow more edits for longer words (technsation → technician is distance ~3–4)
  const maxDistance = key.length >= 9 ? 3 : key.length >= 6 ? 2 : 1;
  if (bestDistance === 0 || bestDistance > maxDistance) return null;
  return best;
}

function titleCaseWord(word: string): string {
  if (!word) return word;
  if (/^[A-Z0-9.+#/-]+$/.test(word) && word.length <= 6) return word;
  if (word.includes('.')) return word;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function correctToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;

  const leading = trimmed.match(/^[^A-Za-z0-9]*/)?.[0] ?? '';
  const trailing = trimmed.match(/[^A-Za-z0-9]*$/)?.[0] ?? '';
  const core = trimmed.slice(leading.length, trimmed.length - trailing.length);
  if (!core) return trimmed;

  const key = normalizeKey(core);
  const mapped = TERM_MAP[key];
  if (mapped) return `${leading}${mapped}${trailing}`;

  const brandHit = BRANDS.find((b) => normalizeKey(b) === key);
  if (brandHit) return `${leading}${brandHit}${trailing}`;

  const fuzzy = fuzzyCorrect(core);
  if (fuzzy) return `${leading}${fuzzy}${trailing}`;

  return `${leading}${titleCaseWord(core)}${trailing}`;
}

function correctPhrase(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map(correctToken)
    .join(' ')
    .trim();
}

function correctSkillsList(text: string): string {
  if (!text.trim()) return '';
  return text
    .split(',')
    .map((part) => correctPhrase(part))
    .filter(Boolean)
    .join(', ');
}

export interface SetupFields {
  jobRole: string;
  industry: string;
  keySkills: string;
}

export function correctSetupFieldsLocally(fields: SetupFields): SetupFields {
  return {
    jobRole: correctPhrase(fields.jobRole),
    industry: correctPhrase(fields.industry),
    keySkills: correctSkillsList(fields.keySkills),
  };
}

/** Prefer AI correction when sensible, then always polish with local/fuzzy fixes. */
export function mergeSetupCorrection(original: SetupFields, corrected: Partial<SetupFields>): SetupFields {
  const pick = (key: keyof SetupFields, maxLen: number) => {
    const next = String(corrected[key] ?? '').trim().slice(0, maxLen);
    const prev = original[key].trim();
    if (!next) return prev;
    if (prev && next.length > Math.max(prev.length * 2.5, prev.length + 40)) return prev;
    return next;
  };

  const merged: SetupFields = {
    jobRole: pick('jobRole', 120),
    industry: pick('industry', 120),
    keySkills: pick('keySkills', 500),
  };

  // Local fuzzy pass catches typos Gemini missed (e.g. technsation → Technician)
  return correctSetupFieldsLocally(merged);
}

/** @deprecated use mergeSetupCorrection */
export function sanitizeSetupCorrection(original: SetupFields, corrected: Partial<SetupFields>): SetupFields {
  return mergeSetupCorrection(original, corrected);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function correctTokenIfMisspelled(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;

  const leading = trimmed.match(/^[^A-Za-z0-9]*/)?.[0] ?? '';
  const trailing = trimmed.match(/[^A-Za-z0-9]*$/)?.[0] ?? '';
  const core = trimmed.slice(leading.length, trimmed.length - trailing.length);
  if (!core) return trimmed;

  const key = normalizeKey(core);
  const mapped = TERM_MAP[key];
  if (mapped) {
    // Preserve original casing style for mid-sentence replacements when possible
    if (core[0] === core[0].toLowerCase()) {
      return `${leading}${mapped.charAt(0).toLowerCase()}${mapped.slice(1)}${trailing}`;
    }
    return `${leading}${mapped}${trailing}`;
  }

  const brandHit = BRANDS.find((b) => normalizeKey(b) === key);
  if (brandHit) return `${leading}${brandHit}${trailing}`;

  const fuzzy = fuzzyCorrect(core);
  if (fuzzy) {
    if (core[0] === core[0].toLowerCase()) {
      return `${leading}${fuzzy.charAt(0).toLowerCase()}${fuzzy.slice(1)}${trailing}`;
    }
    return `${leading}${fuzzy}${trailing}`;
  }

  return trimmed;
}

/**
 * Strip mistyped setup words from AI question text so interviews stay professional.
 * Replaces known typos + fuzzy-corrects role/skill vocabulary tokens in the question.
 */
export function sanitizeQuestionText(
  questionText: string,
  cleanedSetup: SetupFields,
  originalSetup?: Partial<SetupFields>,
): string {
  if (!questionText.trim()) return questionText;

  let text = questionText;

  const phrasePairs: Array<[string, string]> = [];
  const addPair = (from: string, to: string) => {
    const dirty = from.trim();
    const clean = to.trim();
    if (!dirty || !clean) return;
    if (normalizeKey(dirty) === normalizeKey(clean)) return;
    phrasePairs.push([dirty, clean]);
  };

  if (originalSetup?.jobRole && cleanedSetup.jobRole) {
    addPair(originalSetup.jobRole, cleanedSetup.jobRole);
  }
  if (originalSetup?.industry && cleanedSetup.industry) {
    addPair(originalSetup.industry, cleanedSetup.industry);
  }

  const originalSkills = String(originalSetup?.keySkills || '').split(',').map((s) => s.trim()).filter(Boolean);
  const cleanedSkills = cleanedSetup.keySkills.split(',').map((s) => s.trim()).filter(Boolean);
  originalSkills.forEach((skill, index) => {
    addPair(skill, cleanedSkills[index] || correctPhrase(skill));
  });

  // Longer phrases first so "senior technsation" wins over single tokens
  phrasePairs.sort((a, b) => b[0].length - a[0].length);
  for (const [dirty, clean] of phrasePairs) {
    text = text.replace(new RegExp(`\\b${escapeRegExp(dirty)}\\b`, 'gi'), clean);
  }

  // Token-level cleanup only for known misspellings (never rewrite normal English)
  text = text.replace(/[A-Za-z][A-Za-z0-9.+#/-]*/g, (token) => correctTokenIfMisspelled(token));

  return text.replace(/\s+/g, ' ').trim();
}

export function sanitizeGeneratedQuestions<T extends { questionText?: string }>(
  questions: T[],
  cleanedSetup: SetupFields,
  originalSetup?: Partial<SetupFields>,
): T[] {
  return questions.map((question) => {
    if (!question?.questionText) return question;
    return {
      ...question,
      questionText: sanitizeQuestionText(question.questionText, cleanedSetup, originalSetup),
    };
  });
}

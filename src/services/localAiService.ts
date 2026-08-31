import { Question } from '@/src/types';
import { resolveQuestionDifficulty } from '@/src/services/questionDifficulty';
import { correctSetupFieldsLocally } from '@/src/services/setupTextCorrection';
import { isRealisticInterviewQuestion } from '@/src/services/interviewQuestionQuality';

export interface EvaluationResult {
  score: number;
  feedback: string;
  strengths: string[];
  weaknesses: string[];
  metrics: {
    relevance: number;
    clarity: number;
    professionalism: number;
  };
}

/** Keep feedback readable: max 3 sentences for per-question coaching. */
export function clampFeedbackSentences(text: string, maxSentences = 3): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  const sentences = trimmed.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g);
  if (!sentences) return trimmed;
  return sentences.slice(0, maxSentences).join(' ').trim();
}

interface ActionableFeedbackInput {
  overallScore: number;
  matchedList: string[];
  missingList: string[];
  wordCount: number;
  fillerRatio: number;
  starMatches: number;
  category: string;
}

function buildActionableFeedback({
  overallScore,
  matchedList,
  missingList,
  wordCount,
  fillerRatio,
  starMatches,
  category,
}: ActionableFeedbackInput): string {
  const lines: string[] = [];
  const missingTerms = missingList.slice(0, 2).join(' and ') || 'the core concept';
  const matchedTerms = matchedList.slice(0, 2).join(' and ');

  if (overallScore >= 80) {
    if (matchedTerms) {
      lines.push(`You explained ${matchedTerms} well and stayed on topic.`);
    } else {
      lines.push('Your answer was clear and stayed relevant to the question.');
    }
    if (wordCount < 55) {
      lines.push(`Add one concrete example or metric to make "${missingTerms}" more memorable for the interviewer.`);
    } else if (missingList.length > 0) {
      lines.push(`To reach an excellent score, briefly mention ${missingTerms} and tie it to a real outcome.`);
    } else {
      lines.push('Keep this structure — open with your main point, then support it with one brief example.');
    }
  } else if (overallScore >= 55) {
    if (matchedTerms) {
      lines.push(`You touched on ${matchedTerms}, but the answer did not go deep enough.`);
    } else {
      lines.push('You started in the right direction, but key details were missing.');
    }
    if (category === 'coding') {
      lines.push(`Walk through time/space complexity, edge cases, and why your approach handles ${missingTerms}.`);
    } else if (wordCount < 40) {
      lines.push(`Expand with a STAR-style example: situation, what you did, and the result — include ${missingTerms}.`);
    } else {
      lines.push(`Name ${missingTerms} explicitly and explain how you applied them in a real scenario.`);
    }
  } else {
    lines.push(`The answer did not fully address the question — important ideas like ${missingTerms} were missing.`);
    if (category === 'coding') {
      lines.push('State your approach first, then code step by step, and mention at least one edge case you handle.');
    } else if (starMatches === 0) {
      lines.push('Use STAR: one sentence each for situation, task, action, and result — stay under 60 seconds.');
    } else {
      lines.push(`Rebuild the answer around ${missingTerms}, with one specific example from your experience.`);
    }
  }

  if (fillerRatio >= 0.06 && lines.length < 3) {
    lines.push('Replace filler words with a short pause — it will sound more confident.');
  }

  return clampFeedbackSentences(lines.join(' '), 3);
}

interface LocalQuestion {
  id: string;
  questionText: string;
  idealKeywords: string[];
}

const QUESTION_BANK: Record<string, Record<string, LocalQuestion[]>> = {
  coding: {
    easy: [
      {
        id: 'code-easy-1',
        questionText: 'Write a function to check if a given word is a palindrome.',
        idealKeywords: ['palindrome', 'reverse', 'string', 'two pointers', 'equal', 'split', 'join'],
      },
      {
        id: 'code-easy-2',
        questionText: 'Write a FizzBuzz function: print numbers 1 to N, but for multiples of 3 print "Fizz" and for multiples of 5 print "Buzz".',
        idealKeywords: ['fizzbuzz', 'modulo', 'multiple', 'loop', 'conditional', 'remainder'],
      }
    ],
    medium: [
      {
        id: 'code-med-1',
        questionText: 'Write a function to find the first non-repeating character in a string.',
        idealKeywords: ['non-repeating', 'hash map', 'frequency', 'char', 'index', 'lookup', 'count'],
      },
      {
        id: 'code-med-2',
        questionText: 'Write a function to reverse words in a given string (e.g. "hello world" becomes "world hello").',
        idealKeywords: ['reverse words', 'split', 'reverse', 'join', 'spaces', 'array'],
      }
    ],
    hard: [
      {
        id: 'code-hard-1',
        questionText: 'Write an optimized function to find the longest substring without repeating characters.',
        idealKeywords: ['sliding window', 'longest substring', 'hash set', 'two pointers', 'map', 'unique', 'max length'],
      },
      {
        id: 'code-hard-2',
        questionText: 'Write a function to merge overlapping intervals (e.g. [[1,3],[2,6]] becomes [[1,6]]).',
        idealKeywords: ['merge intervals', 'sort', 'start', 'end', 'overlap', 'compare', 'push'],
      }
    ]
  },
  'system-design': {
    easy: [
      {
        id: 'sys-easy-1',
        questionText: 'Explain how a client request reaches a backend server through DNS resolving and routing.',
        idealKeywords: ['dns', 'ip address', 'router', 'request', 'browser', 'client', 'server', 'http', 'handshake'],
      }
    ],
    medium: [
      {
        id: 'sys-med-1',
        questionText: 'Design a simple URL shortening service like Bit.ly.',
        idealKeywords: ['bit.ly', 'url shortener', 'hash function', 'base62', 'redirect', 'database', 'caching', 'unique key'],
      },
      {
        id: 'sys-med-2',
        questionText: 'Design a rate limiter for microservices to prevent api abuse.',
        idealKeywords: ['rate limit', 'token bucket', 'leaky bucket', 'redis', 'sliding window', 'middleware', '429'],
      }
    ],
    hard: [
      {
        id: 'sys-hard-1',
        questionText: 'Design a horizontally scalable real-time chat application like WhatsApp.',
        idealKeywords: ['websocket', 'horizontal scaling', 'redis pub/sub', 'message queue', 'database sharding', 'stateless servers', 'polling', 'push notifications'],
      }
    ]
  },
  behavioral: {
    easy: [
      {
        id: 'beh-easy-1',
        questionText: 'Tell me about yourself and your career goals.',
        idealKeywords: ['goals', 'background', 'software', 'experience', 'projects', 'career', 'education'],
      }
    ],
    medium: [
      {
        id: 'beh-med-1',
        questionText: 'Describe a challenging technical problem you solved recently and how you handled it.',
        idealKeywords: ['challenging', 'star method', 'problem', 'solution', 'approach', 'results', 'debugging', 'learned'],
      },
      {
        id: 'beh-med-2',
        questionText: 'Describe a situation where you had a disagreement with a team member. How did you resolve it?',
        idealKeywords: ['disagreement', 'conflict', 'communication', 'listening', 'compromise', 'resolution', 'professional'],
      }
    ],
    hard: [
      {
        id: 'beh-hard-1',
        questionText: 'Tell me about a time when a major project failed or missed its release date. What did you learn and pivot?',
        idealKeywords: ['failure', 'deadline', 'missed', 'post-mortem', 'root cause', 'pivot', 'learning', 'accountability'],
      }
    ]
  },
  frontend: {
    easy: [
      {
        id: 'fe-easy-1',
        questionText: 'What is the difference between state and props in React?',
        idealKeywords: ['state', 'props', 'immutable', 'mutable', 'component', 'pass', 'parent', 'child', 'local'],
      },
      {
        id: 'fe-easy-2',
        questionText: 'Explain the difference between class-based and functional React components.',
        idealKeywords: ['functional', 'class', 'hooks', 'lifecycle', 'render', 'state', 'this', 'simpler'],
      },
      {
        id: 'fe-easy-3',
        questionText: 'What is the Virtual DOM and how does React use it to render pages efficiently?',
        idealKeywords: ['virtual dom', 'reconciliation', 'diffing', 'render', 'memory', 'real dom', 'updates', 'batch'],
      },
    ],
    medium: [
      {
        id: 'fe-med-1',
        questionText: 'How does the useEffect hook work and when does its clean-up function run?',
        idealKeywords: ['useeffect', 'dependency', 'mount', 'unmount', 'cleanup', 'side effect', 'render', 'subscription'],
      },
      {
        id: 'fe-med-2',
        questionText: 'Explain how you would handle global state management in a medium-to-large React application.',
        idealKeywords: ['redux', 'context api', 'zustand', 'state', 'reducer', 'provider', 'actions', 'store', 'prop drilling'],
      },
      {
        id: 'fe-med-3',
        questionText: 'Describe how client-side routing works, and contrast it with traditional server-side routing.',
        idealKeywords: ['routing', 'single page', 'spa', 'browser history', 'client', 'server', 'preventdefault', 'bundle'],
      },
    ],
    hard: [
      {
        id: 'fe-hard-1',
        questionText: 'What is React Fiber and how does it improve performance for complex UI renders?',
        idealKeywords: ['fiber', 'reconciliation', 'concurrency', 'scheduler', 'interruptible', 'priority', 'frames', 'render phase'],
      },
      {
        id: 'fe-hard-2',
        questionText: 'Explain how you would profile and optimize a React application that is experiencing slow rendering performance.',
        idealKeywords: ['profiler', 'memo', 'usememo', 'usecallack', 're-render', 'lazy loading', 'code splitting', 'virtualization', 'lighthouse'],
      },
      {
        id: 'fe-hard-3',
        questionText: 'How would you design a secure front-end authentication flow using JWT, and where would you store the tokens?',
        idealKeywords: ['jwt', 'localstorage', 'cookies', 'httponly', 'xss', 'xsrf', 'refresh token', 'interceptor', 'auth state'],
      },
    ],
  },
  backend: {
    easy: [
      {
        id: 'be-easy-1',
        questionText: 'What is the difference between a GET request and a POST request in REST APIs?',
        idealKeywords: ['get', 'post', 'body', 'url', 'idempotent', 'safe', 'parameters', 'headers', 'payload'],
      },
      {
        id: 'be-easy-2',
        questionText: 'What is a database index and why is it useful?',
        idealKeywords: ['index', 'search', 'query', 'speed', 'b-tree', 'lookup', 'write performance', 'scan'],
      },
      {
        id: 'be-easy-3',
        questionText: 'What is HTTP middleware and how is it used in Node/Express servers?',
        idealKeywords: ['middleware', 'request', 'response', 'next', 'routing', 'auth', 'logging', 'parsing'],
      },
    ],
    medium: [
      {
        id: 'be-med-1',
        questionText: 'Explain the difference between SQL and NoSQL databases, and when you would choose one over the other.',
        idealKeywords: ['sql', 'nosql', 'relational', 'document', 'schema', 'scaling', 'joins', 'acid', 'mongodb', 'postgres'],
      },
      {
        id: 'be-med-2',
        questionText: 'How does caching work, and what caching strategies would you use to optimize database loads?',
        idealKeywords: ['caching', 'redis', 'memcached', 'cache aside', 'write through', 'ttl', 'in-memory', 'hit rate', 'invalidation'],
      },
      {
        id: 'be-med-3',
        questionText: 'Describe how JWT (JSON Web Tokens) authentication works between a client and a backend server.',
        idealKeywords: ['jwt', 'signature', 'payload', 'secret key', 'header', 'stateless', 'verify', 'claims', 'bearer token'],
      },
    ],
    hard: [
      {
        id: 'be-hard-1',
        questionText: 'How do you handle database race conditions and maintain ACID properties in a highly concurrent environment?',
        idealKeywords: ['race conditions', 'acid', 'locking', 'optimistic', 'pessimistic', 'isolation level', 'transactions', 'deadlock'],
      },
      {
        id: 'be-hard-2',
        questionText: 'How would you design a rate limiter to protect your backend microservices from DDOS attacks and API abuse?',
        idealKeywords: ['rate limit', 'token bucket', 'leaky bucket', 'redis', 'sliding window', 'middleware', '429', 'ip filtering'],
      },
      {
        id: 'be-hard-3',
        questionText: 'Describe how you would design a horizontally scalable backend server that serves millions of requests daily.',
        idealKeywords: ['horizontal scaling', 'load balancer', 'stateless', 'auto-scaling', 'replication', 'sharding', 'message queue', 'cdn'],
      },
    ],
  },
  fullstack: {
    easy: [
      {
        id: 'fs-easy-1',
        questionText: 'What is the difference between client-side rendering (CSR) and server-side rendering (SSR)?',
        idealKeywords: ['client', 'server', 'rendering', 'csr', 'ssr', 'seo', 'load time', 'hydration'],
      },
      {
        id: 'fs-easy-2',
        questionText: 'How do you establish connection and communicate between a React frontend and an Express backend?',
        idealKeywords: ['cors', 'fetch', 'axios', 'express', 'port', 'api', 'json', 'headers'],
      },
    ],
    medium: [
      {
        id: 'fs-med-1',
        questionText: 'Describe how you would manage user authentication state across both the frontend and the backend.',
        idealKeywords: ['jwt', 'cookies', 'session', 'localstorage', 'state', 'login', 'token', 'middleware'],
      },
      {
        id: 'fs-med-2',
        questionText: 'Explain the concept of database migrations and why they are important in a full-stack project.',
        idealKeywords: ['migration', 'schema', 'database', 'version control', 'table', 'seed', 'production', 'rollback'],
      },
    ],
    hard: [
      {
        id: 'fs-hard-1',
        questionText: 'How would you design a real-time collaborative system from a full-stack perspective?',
        idealKeywords: ['websocket', 'socket.io', 'synchronization', 'conflict resolution', 'server', 'client', 'scaling', 'operational transformation'],
      },
      {
        id: 'fs-hard-2',
        questionText: 'Explain the trade-offs of using a Monolithic architecture versus a Microservices architecture.',
        idealKeywords: ['monolith', 'microservices', 'scaling', 'database', 'network', 'complexity', 'deployment', 'independent'],
      },
    ],
  },
  product_manager: {
    easy: [
      {
        id: 'pm-easy-1',
        questionText: 'What do you think makes a product successful?',
        idealKeywords: ['user', 'value', 'problem', 'adoption', 'metrics', 'market', 'retention', 'feedback'],
      },
      {
        id: 'pm-easy-2',
        questionText: 'How do you handle feedback from users and convert it into product requirements?',
        idealKeywords: ['feedback', 'interview', 'backlog', 'priority', 'requirements', 'ticket', 'user story'],
      },
    ],
    medium: [
      {
        id: 'pm-med-1',
        questionText: 'How do you prioritize features for a product backlog when there are conflicting stakeholder demands?',
        idealKeywords: ['prioritization', 'rice', 'moscow', 'framework', 'stakeholders', 'data', 'roi', 'trade-off'],
      },
      {
        id: 'pm-med-2',
        questionText: 'Explain what a product roadmap is and how you align your team around it.',
        idealKeywords: ['roadmap', 'vision', 'alignment', 'goals', 'milestones', 'timeline', 'communication'],
      },
    ],
    hard: [
      {
        id: 'pm-hard-1',
        questionText: 'Tell me about a time when a product launch failed or did not meet expectations. What did you learn?',
        idealKeywords: ['failure', 'metrics', 'root cause', 'launch', 'analysis', 'post-mortem', 'pivot', 'tracking'],
      },
      {
        id: 'pm-hard-2',
        questionText: 'How would you define and measure key performance indicators (KPIs) for a newly launched mobile app?',
        idealKeywords: ['kpis', 'retention', 'dau', 'mau', 'conversion', 'acquisition', 'ltv', 'churn', 'analytics'],
      },
    ],
  },
  data_scientist: {
    easy: [
      {
        id: 'ds-easy-1',
        questionText: 'Explain the difference between supervised and unsupervised learning.',
        idealKeywords: ['supervised', 'unsupervised', 'labels', 'clustering', 'regression', 'classification', 'training'],
      },
      {
        id: 'ds-easy-2',
        questionText: 'What is overfitting, and how can you detect and prevent it?',
        idealKeywords: ['overfitting', 'regularization', 'cross-validation', 'test set', 'dropout', 'generalization', 'complexity'],
      },
    ],
    medium: [
      {
        id: 'ds-med-1',
        questionText: 'How do you handle missing or noisy data in a dataset during preprocessing?',
        idealKeywords: ['missing', 'imputation', 'mean', 'median', 'drop', 'noise', 'outlier', 'pandas', 'clean'],
      },
      {
        id: 'ds-med-2',
        questionText: 'Explain the difference between correlation and causation with a real-world example.',
        idealKeywords: ['correlation', 'causation', 'variable', 'confounding', 'experiment', 'testing', 'relationship'],
      },
    ],
    hard: [
      {
        id: 'ds-hard-1',
        questionText: 'How would you design and evaluate an A/B test for a new recommendation algorithm?',
        idealKeywords: ['a/b test', 'hypothesis', 'sample size', 'p-value', 'significance', 'control', 'treatment', 'metrics', 'power'],
      },
      {
        id: 'ds-hard-2',
        questionText: 'Describe the architecture and use cases of deep neural networks versus classic ensemble models like XGBoost.',
        idealKeywords: ['neural network', 'xgboost', 'ensemble', 'deep learning', 'tabular', 'computer vision', 'hyperparameters', 'gradient boosting'],
      },
    ],
  },
  mobile_developer: {
    easy: [
      {
        id: 'mob-easy-1',
        questionText: 'What is the difference between native, hybrid, and cross-platform mobile development?',
        idealKeywords: ['native', 'cross-platform', 'hybrid', 'react native', 'flutter', 'swift', 'kotlin', 'performance'],
      },
      {
        id: 'mob-easy-2',
        questionText: 'Explain the mobile application lifecycle and how you handle state changes.',
        idealKeywords: ['lifecycle', 'background', 'active', 'pause', 'state', 'memory', 'events'],
      },
    ],
    medium: [
      {
        id: 'mob-med-1',
        questionText: 'How do you handle local data persistence in mobile applications?',
        idealKeywords: ['persistence', 'sqlite', 'room', 'coredata', 'asyncstorage', 'local', 'database', 'keychain'],
      },
      {
        id: 'mob-med-2',
        questionText: 'Describe how you handle slow network connections and offline support in a mobile app.',
        idealKeywords: ['offline', 'cache', 'sync', 'queue', 'status', 'optimistic', 'spinner', 'retry'],
      },
    ],
    hard: [
      {
        id: 'mob-hard-1',
        questionText: 'How do you profile and optimize mobile app performance, particularly around memory leaks and rendering lag?',
        idealKeywords: ['profile', 'memory leak', 'garbage collection', 'profile tool', 'instrumentation', 'frame rate', 'bundle size', 'assets'],
      },
      {
        id: 'mob-hard-2',
        questionText: 'Explain the app store release process and how you handle versioning, beta testing, and hotfixes.',
        idealKeywords: ['release', 'app store', 'play store', 'testflight', 'internal', 'semver', 'review', 'code push', 'hotfix'],
      },
    ],
  },
  software_engineer: {
    easy: [
      {
        id: 'se-easy-1',
        questionText: 'What are the main principles of object-oriented programming?',
        idealKeywords: ['encapsulation', 'inheritance', 'polymorphism', 'abstraction', 'class', 'object'],
      },
      {
        id: 'se-easy-2',
        questionText: 'What is the difference between a stack and a queue?',
        idealKeywords: ['stack', 'queue', 'lifo', 'fifo', 'push', 'pop'],
      },
      {
        id: 'se-easy-3',
        questionText: 'How do you use Git when working on a team project?',
        idealKeywords: ['git', 'branch', 'commit', 'merge', 'pull request', 'review'],
      },
    ],
    medium: [
      {
        id: 'se-med-1',
        questionText: 'How would you debug an issue that only occurs in production?',
        idealKeywords: ['logs', 'reproduce', 'monitoring', 'metrics', 'rollback', 'root cause'],
      },
      {
        id: 'se-med-2',
        questionText: 'How do you decide whether code should be refactored or rewritten?',
        idealKeywords: ['risk', 'tests', 'maintainability', 'incremental', 'cost', 'trade-off'],
      },
      {
        id: 'se-med-3',
        questionText: 'What makes an API reliable and easy for other developers to use?',
        idealKeywords: ['contract', 'validation', 'errors', 'documentation', 'versioning', 'testing'],
      },
    ],
    hard: [
      {
        id: 'se-hard-1',
        questionText: 'How would you identify and remove a bottleneck in a distributed application?',
        idealKeywords: ['profiling', 'metrics', 'tracing', 'latency', 'database', 'cache'],
      },
      {
        id: 'se-hard-2',
        questionText: 'How do you preserve data consistency when several services update the same workflow?',
        idealKeywords: ['transaction', 'idempotency', 'event', 'saga', 'locking', 'consistency'],
      },
      {
        id: 'se-hard-3',
        questionText: 'How would you migrate a critical service without causing downtime?',
        idealKeywords: ['migration', 'rollback', 'canary', 'feature flag', 'monitoring', 'compatibility'],
      },
    ],
  },
  general: {
    easy: [
      {
        id: 'gen-easy-1',
        questionText: 'Tell me about yourself and your background in software engineering.',
        idealKeywords: ['experience', 'projects', 'coding', 'languages', 'interest', 'education', 'background', 'software'],
      },
      {
        id: 'gen-easy-2',
        questionText: 'Why are you interested in this position and our company?',
        idealKeywords: ['company', 'mission', 'culture', 'growth', 'product', 'excited', 'skills', 'contribution'],
      },
    ],
    medium: [
      {
        id: 'gen-med-1',
        questionText: 'Describe a challenging technical problem you solved recently and how you approached it.',
        idealKeywords: ['problem', 'approach', 'solution', 'debugging', 'result', 'research', 'learned', 'star method'],
      },
      {
        id: 'gen-med-2',
        questionText: 'How do you prioritize your tasks when working on multiple projects with tight deadlines?',
        idealKeywords: ['prioritize', 'deadlines', 'agile', 'communication', 'manager', 'urgency', 'impact', 'calendar', 'focus'],
      },
    ],
    hard: [
      {
        id: 'gen-hard-1',
        questionText: 'Describe a time when you had a strong disagreement with a technical decision made by your team. How did you resolve it?',
        idealKeywords: ['disagreement', 'conflict', 'compromise', 'communication', 'listen', 'trade-offs', 'data-driven', 'resolution'],
      },
      {
        id: 'gen-hard-2',
        questionText: 'What is your long-term career vision, and how do you keep up with rapidly changing technologies?',
        idealKeywords: ['career goals', 'learning', 'blogs', 'tutorials', 'leadership', 'architecture', 'growth', 'mentoring'],
      },
    ],
  },
};

const GENERIC_KEYWORDS: Record<string, string[]> = {
  coding: ['function', 'return', 'loop', 'array', 'string', 'map', 'set', 'condition', 'complexity', 'edge case'],
  'system-design': ['scalability', 'database', 'cache', 'load balancer', 'queue', 'availability', 'latency', 'consistency'],
  behavioral: ['situation', 'task', 'action', 'result', 'communication', 'team', 'challenge', 'learned'],
  frontend: ['react', 'component', 'javascript', 'typescript', 'html', 'css', 'state', 'hooks', 'performance', 'rendering', 'api', 'dom'],
  backend: ['api', 'database', 'server', 'node', 'express', 'sql', 'nosql', 'caching', 'security', 'auth', 'jwt', 'postgres', 'mongodb'],
  fullstack: ['react', 'node', 'database', 'frontend', 'backend', 'api', 'state', 'integration', 'fullstack', 'auth', 'deployment', 'git'],
  product_manager: ['product', 'roadmap', 'features', 'metrics', 'users', 'strategy', 'backlog', 'stakeholders', 'prioritization', 'agile'],
  data_scientist: ['data', 'model', 'python', 'analysis', 'machine learning', 'statistics', 'sql', 'metrics', 'pipeline', 'evaluation'],
  mobile_developer: ['mobile', 'app', 'ios', 'android', 'react native', 'flutter', 'swift', 'kotlin', 'lifecycle', 'performance', 'store'],
  general: ['project', 'team', 'challenges', 'solving', 'communication', 'skills', 'experience', 'collaboration', 'development', 'leadership'],
};

const QUESTION_SCENARIOS: Record<string, string[]> = {
  technical: [
    'delivering a new customer-facing feature',
    'diagnosing an intermittent production issue',
    'handling a growing volume of requests or data',
    'protecting sensitive user information',
    'testing a risky change before release',
    'modernizing a legacy component',
    'reducing slow response times',
    'maintaining reliability during a traffic spike',
    'integrating an external service',
    'recovering from a dependency failure',
    'supporting a changing product requirement',
    'improving monitoring and observability',
  ],
  coding: [
    'validating and transforming incoming records',
    'finding duplicate values efficiently',
    'grouping and summarizing a large collection',
    'retrying a failed operation safely',
    'paginating and filtering search results',
    'processing tasks with limited concurrency',
    'caching frequently requested results',
    'detecting invalid or malformed input',
    'merging results from two data sources',
    'tracking the most frequent items',
    'handling an operation with a strict timeout',
    'making an update idempotent',
  ],
  'system-design': [
    'a high-traffic customer portal',
    'a real-time notification platform',
    'a secure document-processing service',
    'a multi-region booking system',
    'an analytics pipeline with delayed events',
    'a fault-tolerant payment workflow',
    'a searchable content catalog',
    'a service that handles sudden traffic spikes',
    'an auditable user-permission system',
    'a platform that integrates several third parties',
    'a large file upload and processing service',
    'a zero-downtime legacy migration',
  ],
  behavioral: [
    'a difficult delivery deadline',
    'an unclear or changing requirement',
    'a serious production incident',
    'a disagreement about the technical approach',
    'a quality problem found late in development',
    'a project with several competing priorities',
    'a skill gap that affected the work',
    'a decision that required stakeholder buy-in',
    'a teammate who needed support',
    'a project whose first approach failed',
    'a trade-off between speed and quality',
    'feedback that changed your approach',
  ],
};

const CODING_TASKS = [
  'validate and transform incoming records',
  'find duplicate values in an array',
  'group records by a key and summarize them',
  'retry a failed operation with exponential backoff',
  'paginate and filter a list of search results',
  'process asynchronous tasks with limited concurrency',
  'cache frequently requested results with an expiry',
  'detect malformed input and return useful errors',
  'merge sorted results from two data sources',
  'return the most frequent items in a collection',
  'cancel an asynchronous operation after a timeout',
  'make an update operation idempotent',
  'reverse the words in a string',
  'find the first non-repeating character',
  'merge overlapping intervals',
  'implement a least-recently-used cache',
  'find the longest substring without repeated characters',
  'traverse a graph and detect a cycle',
  'build an in-memory rate limiter',
  'process a stream without loading it fully into memory',
];

function normalizeQuestionText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function parseSkills(keySkills: string): string[] {
  const parsed = keySkills
    .split(/[,;\n|]+/)
    .map((skill) => skill.trim().split(/\s+/).slice(0, 6).join(' ').slice(0, 60))
    .filter(Boolean);
  return Array.from(new Set(parsed)).slice(0, 12);
}

function technicalScenarioQuestions(difficulty: 'easy' | 'medium' | 'hard'): string[] {
  return QUESTION_SCENARIOS.technical.flatMap((scenario) => {
    if (difficulty === 'easy') {
      return [
        `How would you approach ${scenario}?`,
        `What would you check first when ${scenario}?`,
      ];
    }
    if (difficulty === 'hard') {
      return [
        `How would you handle ${scenario} at scale?`,
        `What failure modes would you consider when ${scenario}?`,
      ];
    }
    return [
      `How would you approach ${scenario} in production?`,
      `What trade-offs matter most when ${scenario}?`,
    ];
  });
}

function skillQuestions(skills: string[], difficulty: 'easy' | 'medium' | 'hard'): string[] {
  return skills.flatMap((skill) => {
    if (difficulty === 'easy') {
      return [
        `What is ${skill}, and when would you use it?`,
        `How have you used ${skill} in a recent project?`,
      ];
    }
    if (difficulty === 'hard') {
      return [
        `Where can ${skill} become a bottleneck at scale?`,
        `How would you make a ${skill} system resilient to partial failures?`,
        `When would you replace ${skill}, and what would you choose instead?`,
      ];
    }
    return [
      `What trade-offs do you consider when using ${skill}?`,
      `How would you debug a production issue involving ${skill}?`,
      `How would you test a feature built with ${skill}?`,
    ];
  });
}

function categoryScenarioQuestions(category: 'coding' | 'system-design' | 'behavioral', difficulty: 'easy' | 'medium' | 'hard'): string[] {
  if (category === 'coding') {
    return CODING_TASKS.map((task) => {
      if (difficulty === 'easy') return `Write a small function to ${task}.`;
      if (difficulty === 'hard') return `Implement an efficient solution to ${task} and explain its complexity.`;
      return `Implement a function to ${task}, including edge cases.`;
    });
  }

  if (category === 'behavioral') {
    return QUESTION_SCENARIOS.behavioral.flatMap((scenario) => [
      `Tell me about ${scenario}. What did you do?`,
      `Describe ${scenario}. What did you learn?`,
    ]);
  }

  return QUESTION_SCENARIOS['system-design'].flatMap((scenario) => {
    if (difficulty === 'easy') {
      return [
        `Design ${scenario}. What are the main components?`,
        `How would you keep ${scenario} simple and reliable?`,
      ];
    }
    if (difficulty === 'hard') {
      return [
        `Design ${scenario} for multi-region scale and partial failures.`,
        `Where would ${scenario} fail first under heavy load?`,
      ];
    }
    return [
      `Design ${scenario}. What trade-offs would you make?`,
      `How would you scale ${scenario} and monitor it?`,
    ];
  });
}

class LocalAiService {
  /**
   * Normalizes the user-inputted job role string into one of our predefined categories.
   */
  private classifyRole(jobRole: string): 'frontend' | 'backend' | 'fullstack' | 'product_manager' | 'data_scientist' | 'mobile_developer' | 'software_engineer' | 'general' {
    const roleLower = jobRole.toLowerCase();
    if (roleLower.includes('full') || roleLower.includes('stack') || roleLower.includes('mern')) {
      return 'fullstack';
    }
    if (roleLower.includes('product') || roleLower.includes('pm') || roleLower.includes('manager')) {
      return 'product_manager';
    }
    if (roleLower.includes('data') || roleLower.includes('science') || roleLower.includes('ml') || roleLower.includes('ai') || roleLower.includes('analytics') || roleLower.includes('intelligence')) {
      return 'data_scientist';
    }
    if (roleLower.includes('mobile') || roleLower.includes('ios') || roleLower.includes('android') || roleLower.includes('flutter') || roleLower.includes('native')) {
      return 'mobile_developer';
    }
    if (roleLower.includes('front') || roleLower.includes('react') || roleLower.includes('vue') || roleLower.includes('angular') || roleLower.includes('ui') || roleLower.includes('web')) {
      return 'frontend';
    }
    if (roleLower.includes('back') || roleLower.includes('node') || roleLower.includes('express') || roleLower.includes('api') || roleLower.includes('sql') || roleLower.includes('server') || roleLower.includes('db')) {
      return 'backend';
    }
    if (roleLower.includes('software') || roleLower.includes('developer') || roleLower.includes('engineer') || roleLower.includes('programmer')) {
      return 'software_engineer';
    }
    return 'general';
  }

  /**
   * Generates custom interview questions based on parameters.
   */
  public generateQuestions(
    jobRole: string,
    industry: string,
    difficulty: string,
    count: number,
    persona: string = '',
    _voiceTone?: string,
    keySkills: string = '',
    category: string = 'technical',
    excludeQuestions: string[] = [],
  ): Question[] {
    const selectedDifficulty = resolveQuestionDifficulty(difficulty, persona);
    const selectedCategory = category === 'coding' || category === 'system-design' || category === 'behavioral'
      ? category
      : 'technical';
    const cleaned = correctSetupFieldsLocally({
      jobRole: jobRole || '',
      industry: industry || '',
      keySkills: keySkills || '',
    });
    const targetRole = cleaned.jobRole.trim() || 'this position';
    const targetIndustry = cleaned.industry.trim();
    const skills = parseSkills(cleaned.keySkills);
    const roleCategory = this.classifyRole(targetRole);
    const excluded = excludeQuestions.map(normalizeQuestionText).filter(Boolean);
    const bankCategory = selectedCategory === 'technical' ? roleCategory : selectedCategory;
    const bankQuestions = (QUESTION_BANK[bankCategory]?.[selectedDifficulty] || [])
      .map((question) => question.questionText);
    const contextQuestions = selectedCategory === 'behavioral'
      ? [
        `What interests you about the ${targetRole} role?`,
        `Which recent project best demonstrates your fit for this ${targetRole} role?`,
        ...(targetIndustry ? [`What interests you about working in ${targetIndustry}?`] : []),
      ]
      : selectedCategory === 'technical'
        ? [
          `Which technical strengths would you bring to the ${targetRole} role?`,
          `Which project best demonstrates your technical fit for this ${targetRole} role?`,
          ...(targetIndustry ? [`Which technical risks matter most in a ${targetIndustry} product?`] : []),
        ]
        : [];
    const skillBasedQuestions = selectedCategory === 'technical'
      ? skillQuestions(skills, selectedDifficulty)
      : [];
    const generatedQuestions = selectedCategory === 'technical'
      ? [...technicalScenarioQuestions(selectedDifficulty), ...skillBasedQuestions]
      : categoryScenarioQuestions(selectedCategory, selectedDifficulty);
    const candidates = [...bankQuestions, ...contextQuestions, ...generatedQuestions]
      .map((question) => question.replace(/\s+/g, ' ').trim())
      .filter(isRealisticInterviewQuestion);

    // Fisher-Yates avoids the biased ordering produced by Array.sort(Math.random).
    for (let index = candidates.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [candidates[index], candidates[swapIndex]] = [candidates[swapIndex], candidates[index]];
    }

    const isExcluded = (candidate: string) => {
      const normalized = normalizeQuestionText(candidate);
      return excluded.some((previous) => previous === normalized || previous.includes(normalized) || normalized.includes(previous));
    };
    const uniqueCandidates = Array.from(new Set(candidates));
    const priorityCandidates = [
      bankQuestions.find((question) => isRealisticInterviewQuestion(question) && !isExcluded(question)),
      skillBasedQuestions.find((question) => isRealisticInterviewQuestion(question) && !isExcluded(question)),
      contextQuestions.find((question) => isRealisticInterviewQuestion(question) && !isExcluded(question)),
    ].filter((question): question is string => Boolean(question));
    const freshCandidates = Array.from(new Set([
      ...priorityCandidates,
      ...uniqueCandidates.filter((candidate) => !isExcluded(candidate)),
    ]));
    const requestedCount = Math.max(0, Math.floor(count));
    const selected = [...freshCandidates, ...uniqueCandidates.filter(isExcluded)].slice(0, requestedCount);
    const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    return selected.map((questionText, index) => ({
      id: `local-${runId}-${index + 1}`,
      interviewId: 'local-session',
      questionNumber: index + 1,
      questionText,
    }));
  }

  /**
   * Evaluates the user's answer against the question and parameters.
   */
  public evaluateAnswer(
    questionText: string,
    userAnswer: string,
    _persona: string = 'Friendly Recruiter',
    _voiceTone: string = 'Neutral',
    jobRole: string = '',
    _difficulty: string = 'medium',
    keySkills: string = '',
    category: string = 'technical',
    codeSolution: string = ''
  ): EvaluationResult {
    const textLower = `${userAnswer} ${codeSolution}`.toLowerCase();

    // 1. Find matching question to get specific ideal keywords
    const roleCat = category === 'coding' || category === 'system-design' || category === 'behavioral'
      ? category
      : this.classifyRole(jobRole);
    const allQuestions = Object.values(QUESTION_BANK[roleCat] || QUESTION_BANK.general).flat();
    const matchedQ = allQuestions.find(
      (q) => questionText.toLowerCase().endsWith(q.questionText.toLowerCase()) || q.questionText.toLowerCase() === questionText.toLowerCase()
    );

    const questionKeywords = matchedQ?.idealKeywords || [];
    const genericKeywords = GENERIC_KEYWORDS[roleCat] || GENERIC_KEYWORDS.general;

    // Parse keySkills into keywords
    let customSkillKeywords: string[] = [];
    if (keySkills && keySkills.trim()) {
      customSkillKeywords = keySkills.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    }

    const countHits = (keywords: string[]) => {
      const matched: string[] = [];
      const missing: string[] = [];
      keywords.forEach((kw) => {
        if (textLower.includes(kw.toLowerCase())) matched.push(kw);
        else missing.push(kw);
      });
      return { matched, missing };
    };

    const questionHits = countHits(questionKeywords);
    const skillHits = countHits(customSkillKeywords);
    const genericHits = countHits(genericKeywords);

    const matchedList = Array.from(new Set([
      ...questionHits.matched,
      ...skillHits.matched,
      ...genericHits.matched,
    ]));
    const missingList = [
      ...questionHits.missing.slice(0, 2),
      ...skillHits.missing.slice(0, 2),
      ...genericHits.missing.slice(0, 3),
    ];
    const matchedCount = matchedList.length;
    const expectedKeywords = Array.from(new Set([...questionKeywords, ...genericKeywords, ...customSkillKeywords]));
    const keywordRatio = expectedKeywords.length > 0
      ? matchedCount / expectedKeywords.length
      : 0;

    // Relevance: earned from topic hits + substance — no free base for attempting.
    // Score by hits (capped), not raw coverage of a huge keyword bank, so strong
    // on-topic answers are not punished for missing unrelated generic terms.
    const words = textLower.trim().split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    let relevanceScore = 0;
    relevanceScore += Math.min(28, questionHits.matched.length * 10);
    relevanceScore += Math.min(22, skillHits.matched.length * 11);
    relevanceScore += Math.min(22, genericHits.matched.length * 5);

    if (wordCount >= 80) relevanceScore += 26;
    else if (wordCount >= 50) relevanceScore += 18;
    else if (wordCount >= 30) relevanceScore += 10;
    else if (wordCount >= 15) relevanceScore += 4;
    else if (wordCount < 8) relevanceScore = Math.min(relevanceScore, 10);

    relevanceScore = Math.max(0, Math.min(98, Math.round(relevanceScore)));

    // Clarity: earned from length + low fillers — not a high default.
    const fillers = ['um', 'uh', 'like', 'actually', 'basically', 'you know', 'sort of'];
    const fillerCount = words.filter((w) => fillers.includes(w)).length;
    const fillerRatio = wordCount > 0 ? fillerCount / wordCount : 0;

    let clarityScore = 0;
    if (wordCount >= 50) clarityScore = 72;
    else if (wordCount >= 30) clarityScore = 60;
    else if (wordCount >= 15) clarityScore = 48;
    else if (wordCount >= 8) clarityScore = 32;
    else if (wordCount > 0) clarityScore = 18;

    clarityScore -= Math.min(40, fillerRatio * 280);
    if (wordCount >= 40 && fillerRatio < 0.03) clarityScore += 18;
    else if (wordCount >= 25 && fillerRatio < 0.05) clarityScore += 10;

    clarityScore = Math.max(0, Math.min(98, Math.round(clarityScore)));

    // Professionalism: start low; structure and action language must earn it.
    const actionVerbs = ['implement', 'design', 'manage', 'solve', 'create', 'lead', 'coordinate', 'develop', 'optimize', 'debug', 'collaborate', 'analyse', 'analyze'];
    let verbMatches = 0;
    actionVerbs.forEach((v) => {
      if (textLower.includes(v)) verbMatches++;
    });

    const starMarkers = ['situation', 'task', 'action', 'result', 'challenged', 'resulted', 'because of', 'firstly', 'secondly', 'finally'];
    let starMatches = 0;
    starMarkers.forEach((m) => {
      if (textLower.includes(m)) starMatches++;
    });

    let professionalismScore = wordCount >= 15 ? 35 : wordCount > 0 ? 18 : 0;
    professionalismScore += Math.min(4, verbMatches) * 8;
    professionalismScore += Math.min(3, starMatches) * 8;

    const casualWords = ['stuff', 'things', 'cool', 'kid', 'yeah', 'dunno', 'gonna', 'wanna'];
    casualWords.forEach((cw) => {
      if (textLower.includes(cw)) professionalismScore -= 5;
    });

    professionalismScore = Math.max(0, Math.min(98, Math.round(professionalismScore)));

    // Overall answer score — relevance leads so fluent fluff cannot inflate.
    const overallScore = Math.round(
      relevanceScore * 0.55 + clarityScore * 0.2 + professionalismScore * 0.25
    );

    // 6. Strengths & Weaknesses — one concise line each for storage
    const strengths: string[] = [];
    const weaknesses: string[] = [];

    if (keywordRatio >= 0.5 && matchedList.length > 0) {
      strengths.push(`Mentioned relevant terms: ${matchedList.slice(0, 2).join(', ')}.`);
    }
    if (wordCount >= 40) {
      strengths.push('Answer had enough detail to follow.');
    }
    if (fillerRatio < 0.05) {
      strengths.push('Minimal filler words.');
    }

    if (missingList.length > 0 && keywordRatio < 0.7) {
      weaknesses.push(`Add: ${missingList.slice(0, 2).join(', ')}.`);
    }
    if (wordCount < 40) {
      weaknesses.push('Answer too brief — add an example.');
    }
    if (fillerRatio >= 0.06) {
      weaknesses.push('Reduce filler words; pause instead.');
    }

    if (strengths.length === 0) {
      strengths.push('You attempted the question.');
    }
    if (weaknesses.length === 0) {
      weaknesses.push('Polish delivery and add a sharper opening line.');
    }

    const feedback = buildActionableFeedback({
      overallScore,
      matchedList,
      missingList,
      wordCount,
      fillerRatio,
      starMatches,
      category,
    });

    return {
      score: overallScore,
      feedback,
      strengths: strengths.slice(0, 2),
      weaknesses: weaknesses.slice(0, 2),
      metrics: {
        relevance: relevanceScore,
        clarity: clarityScore,
        professionalism: professionalismScore,
      },
    };
  }
}

export const localAiService = new LocalAiService();

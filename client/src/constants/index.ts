import type { Difficulty, Language, Level } from '../types';

export const LANGUAGES: { value: Language; label: string; native: string; note: string }[] = [
  {
    value: 'en-IN',
    label: 'English',
    native: 'English',
    note: 'Indian English speech recognition',
  },
  { value: 'hi-IN', label: 'Hindi', native: 'हिन्दी', note: 'Speech recognition depends on your browser' },
  { value: 'kn-IN', label: 'Kannada', native: 'ಕನ್ನಡ', note: 'Speech recognition depends on your browser' },
];

export const LEVELS: { value: Level; label: string; description: string }[] = [
  { value: 'school', label: 'School (classes 9–10)', description: 'Simple definitions and everyday examples' },
  { value: 'undergraduate', label: 'Undergraduate', description: 'Core theory, trade-offs and examples' },
  { value: 'postgraduate', label: 'Postgraduate', description: 'Deeper reasoning and edge cases' },
  {
    value: 'competitive',
    label: 'Competitive exam (GATE / placements)',
    description: 'Precise, exam-style reasoning',
  },
];

export const SUBJECTS: { value: string; label: string; topics: string[] }[] = [
  {
    value: 'Database Management Systems',
    label: 'Database Management Systems (DBMS)',
    topics: ['Normalization', 'Transactions & ACID', 'Indexing', 'SQL joins'],
  },
  {
    value: 'Operating Systems',
    label: 'Operating Systems',
    topics: ['Process scheduling', 'Deadlocks', 'Virtual memory', 'File systems'],
  },
  {
    value: 'Data Structures & Algorithms',
    label: 'Data Structures & Algorithms',
    topics: ['Binary trees', 'Graph traversal', 'Dynamic programming', 'Sorting'],
  },
  {
    value: 'Computer Networks',
    label: 'Computer Networks',
    topics: ['TCP vs UDP', 'OSI model', 'Routing', 'DNS'],
  },
  {
    value: 'Object-Oriented Programming',
    label: 'Object-Oriented Programming',
    topics: ['Inheritance', 'Polymorphism', 'Interfaces vs abstract classes'],
  },
  {
    value: 'Mathematics',
    label: 'Mathematics',
    topics: ['Probability', 'Matrices', 'Integration'],
  },
  {
    value: 'Physics',
    label: 'Physics',
    topics: ['Projectile motion', "Newton's laws", 'Electric circuits'],
  },
  {
    value: 'Chemistry',
    label: 'Chemistry',
    topics: ['Chemical bonding', 'Acids and bases', 'Periodic trends'],
  },
  {
    value: 'Biology',
    label: 'Biology',
    topics: ['Photosynthesis', 'Cell division', 'Human digestion'],
  },
  {
    value: 'Economics',
    label: 'Economics',
    topics: ['Demand and supply', 'Inflation', 'Market structures'],
  },
  {
    value: 'History',
    label: 'History',
    topics: ['Indian independence movement', 'World War II', 'Industrial revolution'],
  },
  {
    value: 'Geography',
    label: 'Geography',
    topics: ['Monsoon', 'Plate tectonics', 'Population distribution'],
  },
  {
    value: 'Business Studies',
    label: 'Business Studies',
    topics: ['Marketing mix', 'Forms of business organisation'],
  },
  {
    value: 'Accountancy',
    label: 'Accountancy',
    topics: ['Journal entries', 'Depreciation', 'Balance sheet'],
  },
  {
    value: 'English Literature',
    label: 'English Literature',
    topics: ['Character analysis', 'Poetic devices', 'Themes and context'],
  },
  {
    value: 'Psychology',
    label: 'Psychology',
    topics: ['Classical conditioning', 'Memory', 'Personality theories'],
  },
  {
    value: 'Political Science',
    label: 'Political Science',
    topics: ['Federalism', 'Fundamental rights', 'Electoral systems'],
  },
  {
    value: 'Statistics',
    label: 'Statistics',
    topics: ['Normal distribution', 'Hypothesis testing', 'Correlation'],
  },
];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Warm-up',
  medium: 'Core',
  hard: 'Challenge',
};

export const STORAGE_KEYS = {
  setup: 'voicestudy.setup.v1',
  activeConfig: 'voicestudy.active-config.v1',
  lastSession: 'voicestudy.last-session.v1',
  session: (id: string) => `voicestudy.session.v1.${id}`,
  voiceOutput: 'voicestudy.voice-output.v1',
  handsFree: 'voicestudy.hands-free.v1',
};

export const DEMO_MODE_NOTICE =
  'DEMO MODE is active: questions and evaluations are deterministic samples, not Gemini AI output. Add GEMINI_API_KEY to enable real AI evaluation.';

export const SAMPLE_TOPIC = {
  subject: 'Database Management Systems',
  topic: 'Normalization',
  level: 'undergraduate' as Level,
  language: 'en-IN' as Language,
};

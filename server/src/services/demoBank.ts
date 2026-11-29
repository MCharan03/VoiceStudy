import type { Difficulty, Question } from '../types.js';

export interface DemoConcept {
  label: string;
  keywords: string[];
}

export interface DemoQuestion {
  id: string;
  difficulty: Difficulty;
  conceptTags: string[];
  text: string;
  explanation: string;
  hints: string[];
  keyConcepts: DemoConcept[];
  misconceptions?: { keywords: string[]; message: string }[];
}

/**
 * Hand-written DBMS Normalization bank. Used only in DEMO MODE, where evaluation
 * is deterministic and keyword/idea based. It is deliberately labelled as demo
 * content in every API response.
 */
const DBMS_NORMALIZATION_BANK: DemoQuestion[] = [
  {
    id: 'dbms-norm-1',
    difficulty: 'easy',
    conceptTags: ['Normalization purpose', 'Data redundancy', 'Anomalies'],
    text: "Let's start simple. In your own words, what is database normalization, and what problem does it solve?",
    explanation:
      'Normalization organises data into related tables so each fact is stored once. That reduces redundancy and prevents update, insert and delete anomalies, which keeps the data consistent.',
    hints: [
      'Think about the same student address being copied into five hundred rows.',
      'Name the three anomalies: update, insert and delete.',
    ],
    keyConcepts: [
      {
        label: 'reduces data redundancy',
        keywords: ['redundan', 'duplicat', 'repeat', 'same data', 'store once', 'copy'],
      },
      {
        label: 'prevents update/insert/delete anomalies',
        keywords: ['anomal', 'update problem', 'insert problem', 'delete problem', 'inconsisten'],
      },
      {
        label: 'organises data into related tables',
        keywords: ['organi', 'separate table', 'split', 'divide', 'decompos', 'related table', 'structure'],
      },
      {
        label: 'keeps data accurate and consistent',
        keywords: ['integrity', 'accurate', 'consisten', 'correct data'],
      },
    ],
    misconceptions: [
      {
        keywords: ['deletes all data', 'removes all data', 'erase data', 'delete data permanently'],
        message:
          'Normalization reorganises data into related tables; it does not delete information.',
      },
    ],
  },
  {
    id: 'dbms-norm-1b',
    difficulty: 'medium',
    conceptTags: ['Anomalies', 'Data redundancy', 'Normalization purpose'],
    text: 'A college keeps the same student address copied into 500 rows, and a clerk updates only 300 of them. What is this problem called, and what would you change in the schema to prevent it?',
    explanation:
      'This is an update anomaly caused by redundancy: one fact lives in many rows, so a partial update makes the data inconsistent. Store the address once in a Student table keyed by StudentID and reference it from the other tables.',
    hints: [
      'Two hundred rows keep the old address — give the problem its database name.',
      'Where should the address live so it is written once?',
    ],
    keyConcepts: [
      {
        label: 'update anomaly',
        keywords: ['update anomaly', 'update problem', 'inconsisten', 'some rows', 'old address'],
      },
      {
        label: 'redundancy causes it',
        keywords: ['redundan', 'duplicat', 'repeat', 'copied', 'same address'],
      },
      {
        label: 'store the address once in its own table',
        keywords: ['separate table', 'own table', 'split', 'decompos', 'store once', 'normalis', 'normaliz', 'related table'],
      },
    ],
    misconceptions: [
      {
        keywords: ['add a trigger', 'just update all rows', 'no schema change'],
        message:
          'A trigger or a bulk update hides the symptom; storing each fact once removes the cause.',
      },
    ],
  },
  {
    id: 'dbms-norm-2',
    difficulty: 'easy',
    conceptTags: ['Functional dependency', 'Keys'],
    text: 'What is a functional dependency? Explain it with a small example.',
    explanation:
      'A functional dependency X → Y means that whenever two rows agree on X, they must agree on Y. For example, StudentID → StudentName: each student ID determines exactly one name.',
    hints: [
      'Think "if I know this value, the other value is fixed".',
      'Use RollNumber → StudentName as your example.',
    ],
    keyConcepts: [
      {
        label: 'one attribute determines another',
        keywords: ['determin', 'decides', 'depends on', 'unique value', 'maps', 'fixed'],
      },
      {
        label: 'a clear example',
        keywords: ['example', 'student', 'roll', 'suppose', 'for instance', 'consider', 'e.g'],
      },
      {
        label: 'links to keys',
        keywords: ['key', 'primary', 'candidate', 'identifier'],
      },
    ],
    misconceptions: [
      {
        keywords: ['every attribute determines every', 'all attributes depend on all'],
        message:
          'A functional dependency is specific: only some attribute sets determine others, not every attribute.',
      },
    ],
  },
  {
    id: 'dbms-norm-3',
    difficulty: 'medium',
    conceptTags: ['Partial dependency', '2NF'],
    text:
      'A marks table has columns (StudentID, CourseID, StudentName, Marks), with the key (StudentID, CourseID). Which normal form does it violate, and why?',
    explanation:
      'The key is the combination (StudentID, CourseID), yet StudentName depends only on StudentID — a partial dependency, so it violates 2NF. Split it into Students(StudentID, StudentName) and Marks(StudentID, CourseID, Marks).',
    hints: [
      'Check whether a non-key column depends on the whole key or only part of it.',
      'StudentName tells you nothing about the course.',
    ],
    keyConcepts: [
      {
        label: '2NF / partial dependency',
        keywords: ['2nf', 'second normal', 'partial depend', 'part of the key', 'subset of the key', 'part of composite'],
      },
      {
        label: 'StudentName depends only on StudentID',
        keywords: ['studentname depends', 'name depends', 'only on student', 'studentid alone', 'not on the full key', 'not depend on course'],
      },
      {
        label: 'decomposition into two tables',
        keywords: ['split', 'separate table', 'decompos', 'two tables', 'student table', 'marks table'],
      },
    ],
    misconceptions: [
      {
        keywords: ['already in 2nf', 'is in second normal form', 'it is in 2nf'],
        message:
          'The table is not in 2NF: StudentName depends on part of the composite key, which is exactly a partial dependency.',
      },
    ],
  },
  {
    id: 'dbms-norm-4',
    difficulty: 'medium',
    conceptTags: ['3NF', 'Transitive dependency'],
    text:
      'Explain the difference between 2NF and 3NF, using an example of a table that is in 2NF but not in 3NF.',
    explanation:
      '2NF removes partial dependencies on part of a composite key. 3NF goes further and removes transitive dependencies, where a non-key column depends on another non-key column, such as StudentID → DeptID → DeptName.',
    hints: [
      '3NF is about non-key columns depending on other non-key columns.',
      'StudentID → DepartmentID → DepartmentName is the classic chain.',
    ],
    keyConcepts: [
      {
        label: '2NF removes partial dependencies',
        keywords: ['2nf', 'partial', 'part of the key', 'composite key'],
      },
      {
        label: '3NF removes transitive dependencies',
        keywords: ['3nf', 'transitive', 'non-key depends on non-key', 'indirect', 'through another column'],
      },
      {
        label: 'a concrete example',
        keywords: ['dept', 'department', 'zip', 'city', 'instructor', 'room', 'example', 'student'],
      },
    ],
    misconceptions: [
      {
        keywords: ['3nf removes partial', '3nf is about partial'],
        message:
          '3NF targets transitive dependencies; partial dependencies are already removed in 2NF.',
      },
    ],
  },
  {
    id: 'dbms-norm-5',
    difficulty: 'medium',
    conceptTags: ['BCNF', 'Candidate keys'],
    text:
      'Is every relation in 3NF also in BCNF? Explain, and describe a case where 3NF holds but BCNF does not.',
    explanation:
      'No. BCNF is stricter: every determinant must be a candidate key. A relation with overlapping candidate keys can satisfy 3NF while a non-key determinant still violates BCNF.',
    hints: [
      'Start by asking whether BCNF is stricter than 3NF.',
      'Think about a table with two overlapping candidate keys.',
    ],
    keyConcepts: [
      {
        label: 'no — BCNF is stricter',
        keywords: ['no', 'not always', 'stricter', 'stronger', 'bcnf is more', 'does not imply'],
      },
      {
        label: 'every determinant must be a candidate key',
        keywords: ['determinant', 'candidate key', 'super key', 'every determinant is a key'],
      },
      {
        label: 'overlapping candidate keys example',
        keywords: ['overlap', 'two candidate keys', 'multiple candidate keys', 'composite candidate'],
      },
    ],
  },
  {
    id: 'dbms-norm-6',
    difficulty: 'medium',
    conceptTags: ['Denormalization', 'Performance trade-offs'],
    text:
      'Why can over-normalizing a schema hurt performance, and when would you deliberately denormalize?',
    explanation:
      'Highly normalized schemas need more joins, and joins cost time on large or read-heavy workloads. You denormalize for reporting, dashboards or hot read paths, accepting some redundancy and the risk of inconsistency.',
    hints: [
      'Count how many tables one screen of data would need.',
      'Think about analytics dashboards versus transactional writes.',
    ],
    keyConcepts: [
      {
        label: 'more joins are required',
        keywords: ['join', 'joins', 'multiple tables', 'many tables'],
      },
      {
        label: 'joins cost time',
        keywords: ['slow', 'cost', 'expensive', 'performance', 'latency', 'overhead'],
      },
      {
        label: 'denormalize for read-heavy reporting',
        keywords: ['read', 'report', 'analytic', 'dashboard', 'cache', 'frequent read'],
      },
      {
        label: 'accepts redundancy risk',
        keywords: ['redundan', 'anomal', 'inconsisten', 'duplicate', 'risk'],
      },
    ],
  },
  {
    id: 'dbms-norm-7',
    difficulty: 'hard',
    conceptTags: ['Decomposition', '3NF', 'Functional dependency'],
    text:
      'A table R(StudentID, CourseID, InstructorName, InstructorRoom) has the dependency InstructorName → InstructorRoom. Which normal form does it violate, and how would you decompose it?',
    explanation:
      'InstructorRoom depends on InstructorName, a non-key attribute, so it is a transitive dependency that violates 3NF (and BCNF). Decompose into Instructor(InstructorName, InstructorRoom) and Allocation(StudentID, CourseID, InstructorName). The join is lossless.',
    hints: [
      'Ask whether InstructorRoom depends directly on the full key.',
      'Move instructor details into their own table.',
    ],
    keyConcepts: [
      {
        label: 'violates 3NF via a transitive dependency',
        keywords: ['3nf', 'bcnf', 'transitive', 'non-key', 'instructorroom depends on instructor'],
      },
      {
        label: 'separate Instructor table',
        keywords: ['instructor table', 'separate table', 'split', 'decompos', 'new table', 'instructor(instructorname'],
      },
      {
        label: 'keeps the allocation table',
        keywords: ['studentid', 'courseid', 'allocation', 'remaining', 'keep'],
      },
      {
        label: 'lossless join',
        keywords: ['lossless', 'join back', 'without losing', 'no data loss', 'reconstruct'],
      },
    ],
  },
  {
    id: 'dbms-norm-8',
    difficulty: 'hard',
    conceptTags: ['Lossless join', 'Dependency preservation', 'BCNF'],
    text:
      'Explain lossless join decomposition and dependency preservation. Why do we care about both?',
    explanation:
      'A decomposition is lossless when joining the smaller tables gives back exactly the original rows, with no spurious tuples. Dependency preservation means every functional dependency can still be checked inside one table. BCNF can sacrifice dependency preservation, which is why 3NF is often preferred in practice.',
    hints: [
      'One property is about rows after a join, the other about checking rules.',
      'Think about what BCNF may give up.',
    ],
    keyConcepts: [
      {
        label: 'lossless join reconstructs exactly the original relation',
        keywords: ['lossless', 'join back', 'reconstruct', 'no extra rows', 'spurious', 'exactly the original'],
      },
      {
        label: 'dependency preservation: rules checkable per table',
        keywords: ['dependency preserv', 'preserv', 'check each', 'within one table', 'without joining', 'local'],
      },
      {
        label: 'BCNF can lose dependency preservation',
        keywords: ['bcnf', 'trade', 'sacrifice', 'may not preserve', '3nf preserves'],
      },
    ],
  },
];

const GENERIC_TEMPLATES: Omit<DemoQuestion, 'id' | 'text'>[] = [
  {
    difficulty: 'easy',
    conceptTags: ['Core definition', 'Purpose'],
    explanation:
      'A strong answer names the idea, says what it is for, and gives one concrete example from your syllabus.',
    hints: [
      'Start with one sentence defining the idea, then give an example.',
      'Say what would go wrong if this idea did not exist.',
    ],
    keyConcepts: [
      { label: 'a clear definition', keywords: ['is', 'means', 'defined', 'refers to', 'basically'] },
      { label: 'the purpose or benefit', keywords: ['because', 'so that', 'used for', 'helps', 'purpose', 'advantage'] },
      { label: 'a concrete example', keywords: ['example', 'suppose', 'consider', 'for instance'] },
    ],
  },
  {
    difficulty: 'medium',
    conceptTags: ['Reasoning', 'Application'],
    explanation:
      'Explain the steps or trade-offs in order, then apply them to a small case so the reasoning is visible.',
    hints: ['Walk through it step by step.', 'Use a small case with real values.'],
    keyConcepts: [
      { label: 'step-by-step reasoning', keywords: ['first', 'then', 'next', 'finally', 'step', 'because'] },
      { label: 'applies it to a case', keywords: ['example', 'suppose', 'if we', 'case', 'scenario'] },
    ],
  },
  {
    difficulty: 'hard',
    conceptTags: ['Trade-offs', 'Edge cases'],
    explanation:
      'The best answers compare alternatives, name a limitation, and say when the choice would change.',
    hints: ['Compare two approaches and say when each wins.', 'Mention one limitation.'],
    keyConcepts: [
      { label: 'compares alternatives', keywords: ['compare', 'instead', 'whereas', 'better', 'trade', 'versus', 'but'] },
      { label: 'names a limitation', keywords: ['limit', 'drawback', 'problem', 'fails', 'cannot', 'expensive', 'risk'] },
    ],
  },
];

const DEMO_BASE_NOTICE =
  'DEMO MODE — deterministic sample questions and rule-based evaluation. Not a Gemini AI assessment.';

/** Demo content is English-only; say so instead of pretending the language setting works. */
export const demoNotice = (language?: string): string =>
  language && language !== 'en-IN'
    ? `${DEMO_BASE_NOTICE} Demo sample questions are in English. Add GEMINI_API_KEY for questions and feedback in your selected language.`
    : DEMO_BASE_NOTICE;

export const isNormalizationTopic = (subject: string, topic: string): boolean =>
  /normaliz|normal form|\bdbms\b|database/i.test(`${subject} ${topic}`);

export function demoBankFor(subject: string, topic: string): DemoQuestion[] {
  if (isNormalizationTopic(subject, topic)) return DBMS_NORMALIZATION_BANK;

  return GENERIC_TEMPLATES.map((template, index) => ({
    ...template,
    id: `generic-${index + 1}-${topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
    text:
      index === 0
        ? `In your own words, what is ${topic}, and why does it matter in ${subject}?`
        : index === 1
          ? `Walk me through how ${topic} works, using a small example.`
          : `What is a common mistake students make with ${topic}, and how would you avoid it?`,
  }));
}

const difficultyOrder: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

export interface PickOptions {
  bank: DemoQuestion[];
  askedIds: string[];
  focusConcepts?: string[];
  targetConcept?: string;
  desiredDifficulty?: Difficulty;
  /** Hard ceiling, used by "ask an easier question" so it never gets harder. */
  maxDifficulty?: Difficulty;
}

const tokenOverlap = (haystack: string, needle: string): number => {
  const tokens = needle
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
  if (tokens.length === 0) return 0;
  return tokens.filter((token) => haystack.includes(token)).length / tokens.length;
};

/**
 * Deterministic selection: difficulty dominates, then focused/weak concepts, then bank order.
 * Demo mode has no model, so this ranking only needs to be predictable and sensible.
 */
export function pickDemoQuestion({
  bank,
  askedIds,
  focusConcepts = [],
  targetConcept,
  desiredDifficulty,
  maxDifficulty,
}: PickOptions): DemoQuestion | null {
  const used = new Set(askedIds);
  const unused = bank.filter((question) => !used.has(question.id));
  if (unused.length === 0) return null;

  const ceiling = maxDifficulty ? difficultyOrder[maxDifficulty] : undefined;
  const withinCeiling = unused.filter(
    (question) => ceiling === undefined || difficultyOrder[question.difficulty] <= ceiling,
  );
  const available = withinCeiling.length > 0 ? withinCeiling : unused;

  const scored = available.map((question, index) => {
    const searchable = [
      ...question.conceptTags,
      ...question.keyConcepts.map((concept) => concept.label),
    ]
      .join(' ')
      .toLowerCase();

    // Earlier entries in the weak-concept list are the weakest, so weight them higher.
    const focusScore = Math.max(
      0,
      ...focusConcepts.map(
        (concept, index) => tokenOverlap(searchable, concept) * Math.max(0.4, 1 - index * 0.15),
      ),
    );
    const targetScore = targetConcept ? tokenOverlap(searchable, targetConcept) : 0;

    let priority = focusScore * 20 + targetScore * 6;
    if (desiredDifficulty) {
      priority -=
        Math.abs(difficultyOrder[question.difficulty] - difficultyOrder[desiredDifficulty]) * 8;
    }

    return { question, priority, index };
  });

  scored.sort((a, b) => b.priority - a.priority || a.index - b.index);
  return scored[0]?.question ?? null;
}

export const asQuestion = (question: DemoQuestion, hint?: string): Question => ({
  id: question.id,
  text: question.text,
  difficulty: question.difficulty,
  conceptTags: question.conceptTags,
  hint: hint ?? question.hints[0],
});

export function findDemoQuestion(subject: string, topic: string, questionText: string): DemoQuestion | undefined {
  return demoBankFor(subject, topic).find(
    (question) => question.text.trim().toLowerCase() === questionText.trim().toLowerCase(),
  );
}

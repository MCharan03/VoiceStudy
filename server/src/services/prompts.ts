import type { HistoryItem, Language, Level, Question } from '../types.js';

const LANGUAGE_NAMES: Record<Language, string> = {
  'en-IN': 'English',
  'hi-IN': 'Hindi (Devanagari script)',
  'kn-IN': 'Kannada (Kannada script)',
};

const LEVEL_NAMES: Record<Level, string> = {
  school: 'school student (around classes 9-10)',
  undergraduate: 'undergraduate engineering student',
  postgraduate: 'postgraduate student',
  competitive: 'competitive exam aspirant (GATE / placements)',
};

export const languageName = (language: Language): string => LANGUAGE_NAMES[language];
export const levelName = (level: Level): string => LEVEL_NAMES[level];

export const BASE_SYSTEM = `You are VoiceStudy, a patient and encouraging AI tutor for students in India.
You assess conceptual understanding through spoken answers, never through exact keyword matching.

Core rules:
- Treat the transcript as speech-to-text output: it may have filler words, small grammar errors, repeated words, or mis-transcribed technical terms. Judge the ideas, not the transcription.
- Accept any correct explanation in the student's own words, including valid alternative examples, synonyms and different orderings.
- Never invent certainty. If the answer is too short, inaudible, off-topic, or genuinely ambiguous, set clarification_needed to true and ask one short clarifying question.
- If the student says they do not know, score it low but stay warm; do not pretend they understood.
- Be specific about missing concepts and misconceptions. Never make up a misconception that is not in the answer.
- Keep every piece of student-facing text short enough to be read aloud comfortably.
- Write all student-facing text (question, explanation, feedback, hint) in the requested language, but keep JSON keys in English.
- Ask exactly ONE question at a time. Never put multiple numbered questions in one field.
- Return only valid JSON matching the provided schema.`;

const formatHistory = (history: HistoryItem[]): string => {
  if (history.length === 0) return 'No previous answers yet. This is the first exchange.';

  return history
    .map(
      (item, index) =>
        `${index + 1}. Q: ${item.questionText}
   A: ${item.transcript}
   Score: ${item.score}/100 (${item.correctness}); concepts understood: ${
     item.conceptsUnderstood.join(', ') || 'none'
   }; concepts missing: ${item.conceptsMissing.join(', ') || 'none'}; misconception: ${
     item.misconception ?? 'none'
   }; concept tags: ${item.conceptTags.join(', ') || 'unknown'}; difficulty: ${item.difficulty}`,
    )
    .join('\n');
};

interface SessionPromptContext {
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  focusConcepts?: string[];
}

const sessionBlock = (context: SessionPromptContext): string =>
  `Subject: ${context.subject}
Topic: ${context.topic}
Student level: ${levelName(context.level)}
Target language: ${languageName(context.language)}
${context.focusConcepts?.length ? `Concepts to prioritise (from an earlier session): ${context.focusConcepts.join(', ')}` : ''}`;

export const firstQuestionPrompt = (
  context: SessionPromptContext,
  askedQuestionIds: string[],
): string => `${sessionBlock(context)}

Task: Ask the FIRST diagnostic question of an oral assessment.
- Start with a question that reveals whether the student understands the core idea, not trivia or dates.
- Use easy or medium difficulty; make it answerable in 2-4 spoken sentences.
- Do not greet at length and do not mention that this is an assessment.
- concept_tags: 1-4 short concept names this question tests.
- hint: one short nudge that does not give away the answer.
${askedQuestionIds.length ? `- Do not reuse these question ids: ${askedQuestionIds.join(', ')}` : ''}`;

export const evaluatePrompt = (
  context: SessionPromptContext,
  question: Question,
  transcript: string,
  history: HistoryItem[],
  questionNumber: number,
  askedQuestionIds: string[],
): string => `${sessionBlock(context)}

CONVERSATION SO FAR:
${formatHistory(history)}

CURRENT QUESTION (#${questionNumber}, difficulty ${question.difficulty}, concept tags: ${
  question.conceptTags.join(', ') || 'unknown'
}):
${question.text}

STUDENT'S SPOKEN ANSWER (speech-to-text transcript):
"""${transcript}"""

Task:
1. Evaluate the conceptual correctness of this answer for this topic and level. Accept equivalent explanations and valid alternative wording.
2. Give score 0-100 for conceptual understanding. Use the full range: 85-100 only for a genuinely complete answer, 60-84 for mostly right with a gap, 30-59 for partial/confused, 0-29 for wrong or missing.
3. correctness must be "correct" (score >= 75), "partially_correct" (45-74) or "incorrect" (< 45). Do not contradict the score.
4. List 1-4 concepts_understood actually present in the answer, and 1-4 concepts_missing that a good answer needs.
5. misconception: describe the specific wrong idea in the answer, or "" if there is none.
6. explanation: a simple, concrete explanation (max 70 words) that fixes the gap. Use a small example where it helps.
7. short_encouraging_feedback: one warm sentence (max 20 words).
8. next_question: ONE adaptive question. If recent scores are high (>=75) or the student has shown solid understanding, increase difficulty. If the answer scored below 45, ask an easier, more concrete question about the same concept. Otherwise target the weakest missing concept. Never repeat a question already asked.
9. concept_tags: 1-4 short concept names for the next question.
10. clarification_needed: true only when you genuinely cannot judge (inaudible, empty of content, ambiguous). Then clarify_question asks the student to repeat or confirm, next_question should be the same question rephrased simply, and score reflects the low available evidence.
11. Do not mention that you are an AI, do not mention scores as grades, and do not ask multiple questions.
${askedQuestionIds.length ? `Do not reuse these question ids: ${askedQuestionIds.join(', ')}` : ''}`;

export const nextQuestionPrompt = (
  context: SessionPromptContext,
  mode: 'next' | 'skip' | 'easier',
  currentDifficulty: string,
  history: HistoryItem[],
  askedQuestionIds: string[],
): string => `${sessionBlock(context)}

CONVERSATION SO FAR:
${formatHistory(history)}

Task: Ask the next oral assessment question in mode "${mode}" (current difficulty: ${currentDifficulty}).
- For "easier": ask a simpler, more concrete question about the same weak concept.
- For "skip": move on to a different concept of the same topic, at a similar difficulty.
- For "next": pick the weakest concept from the history and raise difficulty only if recent scores are high.
- Never repeat a question that was already asked.
- concept_tags: 1-4 short concept names this question tests.
- hint: one short nudge that does not reveal the answer.
${askedQuestionIds.length ? `Do not reuse these question ids: ${askedQuestionIds.join(', ')}` : ''}`;

export const hintPrompt = (
  context: SessionPromptContext,
  question: string,
): string => `${sessionBlock(context)}

Question the student is stuck on:
"""${question}"""

Task: Give ONE short spoken hint (max 30 words) that nudges the student towards the key idea without giving the full answer or the final term directly. Do not ask a new question.`;

export const reportPrompt = (
  context: SessionPromptContext,
  history: HistoryItem[],
  stats: {
    overallScore: number;
    correct: number;
    partial: number;
    incorrect: number;
    conceptLines: string;
  },
): string => `${sessionBlock(context)}

ASSESSMENT TRANSCRIPT:
${formatHistory(history)}

COMPUTED STATISTICS (already calculated by the server; do not change them):
- Estimated understanding: ${stats.overallScore}/100
- Answers: ${stats.correct} correct, ${stats.partial} partially correct, ${stats.incorrect} incorrect
- Concept mastery:
${stats.conceptLines}

Task: Write a short, honest learning report for the student.
- summary: 3-5 spoken-friendly sentences about what they understood well and where the gaps are. No grades language.
- strong_concepts: up to 4 concepts the student genuinely explained well. Use short concept names.
- weak_concepts: up to 4 concepts that need revision. Use short concept names, ideally the same tags used in the questions.
- common_mistakes: only mistakes that actually appear in the transcript, with the concept and how many times it appeared. Empty array if none.
- recommendations: 2-4 concrete revision actions (each with a title and a 1-2 sentence detail) and focus_concept naming the concept it targets.
- encouragement: one warm sentence.
- Do not mention AI uncertainty statistics beyond the computed score. Keep all text in the requested language.`;

export const difficultyOrder = { easy: 0, medium: 1, hard: 2 } as const;

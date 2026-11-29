import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { MAX_QUESTIONS, aiEnabled } from '../config.js';
import { parseBody } from '../middleware/errorHandler.js';
import {
  evaluateSchema,
  geminiEvaluationResponseSchema,
  geminiEvaluationSchema,
  geminiHintResponseSchema,
  geminiHintSchema,
  geminiQuestionResponseSchema,
  geminiQuestionSchema,
  geminiReportResponseSchema,
  geminiReportSchema,
  hintSchema,
  nextQuestionSchema,
  reportSchema,
  startSessionSchema,
} from '../schemas.js';
import { demoEvaluate, demoFirstQuestion, demoHint, demoQuestion } from '../services/demoEngine.js';
import { demoNotice } from '../services/demoBank.js';
import { geminiJson } from '../services/gemini.js';
import {
  DISCIPLINE_DISCLAIMER,
  buildDemoReport,
  computeConceptMastery,
  computeCommonMistakes,
  computeHistoryStats,
  normalizeBreakdown,
  strongConceptsFromMastery,
  topicUnderstanding,
  weakConceptsFromHistory,
} from '../services/reportBuilder.js';
import {
  BASE_SYSTEM,
  evaluatePrompt,
  firstQuestionPrompt,
  hintPrompt,
  nextQuestionPrompt,
  reportPrompt,
} from '../services/prompts.js';
import type { Evaluation, LearningReport, Question } from '../types.js';
import { GeminiError } from '../utils/errors.js';

export const sessionRouter = Router();

const fallbackNotice = (error: unknown, task: string): string => {
  const reason =
    error instanceof GeminiError
      ? error.message
      : error instanceof Error
        ? error.message
        : 'Unknown error';
  return `Gemini could not be used for ${task} (${reason.slice(0, 160)}). This response comes from DEMO MODE: deterministic sample content, not an AI assessment.`;
};

const aiQuestionId = (targetNumber: number): string =>
  `ai-q${targetNumber}-${randomUUID().slice(0, 8)}`;

sessionRouter.post(
  '/start',
  // eslint-disable-next-line @typescript-eslint/no-misused-promises
  async (req, res, next) => {
    try {
      const input = parseBody(startSessionSchema, req.body);
      const asked = input.askedQuestionIds ?? [];

      const meta = {
        questionNumber: 1,
        maxQuestions: MAX_QUESTIONS,
        subject: input.subject,
        topic: input.topic,
        level: input.level,
        language: input.language,
      };

      if (!aiEnabled()) {
        res.json({
          ...meta,
          question: demoFirstQuestion(input, asked),
          engine: 'demo',
          demoMode: true,
          notice: demoNotice(input.language),
        });
        return;
      }

      try {
        const raw = await geminiJson<unknown>({
          system: BASE_SYSTEM,
          prompt: firstQuestionPrompt(input, asked),
          schema: geminiQuestionSchema,
          temperature: 0.5,
        });

        const parsed = geminiQuestionResponseSchema.parse(raw);
        const question: Question = {
          id: aiQuestionId(1),
          text: parsed.question.trim(),
          difficulty: parsed.difficulty,
          conceptTags: parsed.concept_tags.slice(0, 6),
          hint: parsed.hint?.trim() || undefined,
        };

        res.json({ ...meta, question, engine: 'gemini', demoMode: false });
      } catch (error) {
        console.error('[voicestudy] start fallback:', error);
        res.json({
          ...meta,
          question: demoFirstQuestion(input, asked),
          engine: 'demo',
          demoMode: true,
          notice: fallbackNotice(error, 'the first question'),
        });
      }
    } catch (error) {
      next(error);
    }
  },
);

sessionRouter.post(
  '/evaluate',
  // eslint-disable-next-line @typescript-eslint/no-misused-promises
  async (req, res, next) => {
    try {
      const input = parseBody(evaluateSchema, req.body);
      const asked = input.askedQuestionIds ?? [];

      if (!aiEnabled()) {
        const { evaluation, nextQuestion } = demoEvaluate({
          ...input,
          askedQuestionIds: asked,
        });
        res.json({
          evaluation,
          nextQuestion,
          engine: 'demo',
          demoMode: true,
          notice: demoNotice(input.language),
        });
        return;
      }

      try {
        const raw = await geminiJson<unknown>({
          system: BASE_SYSTEM,
          prompt: evaluatePrompt(
            input,
            input.question,
            input.transcript,
            input.history,
            input.questionNumber,
            asked,
          ),
          schema: geminiEvaluationSchema,
          temperature: 0.3,
          maxOutputTokens: 2600,
        });

        const parsed = geminiEvaluationResponseSchema.parse(raw);
        const score = Math.round(Math.min(100, Math.max(0, parsed.score)));
        const correctness: Evaluation['correctness'] =
          score >= 75 ? 'correct' : score >= 45 ? 'partially_correct' : 'incorrect';

        const evaluation: Evaluation = {
          score,
          correctness,
          conceptsUnderstood: parsed.concepts_understood.map((item) => item.trim()).filter(Boolean).slice(0, 5),
          conceptsMissing: parsed.concepts_missing.map((item) => item.trim()).filter(Boolean).slice(0, 5),
          misconception: parsed.misconception?.trim() || null,
          explanation: parsed.explanation.trim(),
          nextQuestion: parsed.next_question.trim(),
          feedback: parsed.short_encouraging_feedback.trim(),
          clarificationNeeded: Boolean(parsed.clarification_needed),
          clarifyQuestion: parsed.clarify_question?.trim() || null,
          difficulty: parsed.difficulty,
          conceptTags: parsed.concept_tags.length
            ? parsed.concept_tags.slice(0, 6)
            : input.question.conceptTags,
        };

        const nextQuestion: Question = {
          id: aiQuestionId(input.questionNumber + 1),
          text:
            evaluation.nextQuestion ||
            `Can you explain another part of ${input.topic} that connects to this answer?`,
          difficulty: evaluation.difficulty,
          conceptTags: evaluation.conceptTags,
        };

        res.json({ evaluation, nextQuestion, engine: 'gemini', demoMode: false });
      } catch (error) {
        console.error('[voicestudy] evaluate fallback:', error);
        const { evaluation, nextQuestion } = demoEvaluate({
          ...input,
          askedQuestionIds: asked,
        });
        res.json({
          evaluation,
          nextQuestion,
          engine: 'demo',
          demoMode: true,
          notice: fallbackNotice(error, 'this evaluation'),
        });
      }
    } catch (error) {
      next(error);
    }
  },
);

sessionRouter.post(
  '/question',
  // eslint-disable-next-line @typescript-eslint/no-misused-promises
  async (req, res, next) => {
    try {
      const input = parseBody(nextQuestionSchema, req.body);
      const asked = input.askedQuestionIds ?? [];

      if (!aiEnabled()) {
        res.json({
          question: demoQuestion(
            input,
            input.mode,
            input.currentDifficulty,
            input.history,
            asked,
          ),
          engine: 'demo',
          demoMode: true,
          notice: demoNotice(input.language),
        });
        return;
      }

      try {
        const raw = await geminiJson<unknown>({
          system: BASE_SYSTEM,
          prompt: nextQuestionPrompt(
            input,
            input.mode,
            input.currentDifficulty,
            input.history,
            asked,
          ),
          schema: geminiQuestionSchema,
          temperature: 0.55,
        });

        const parsed = geminiQuestionResponseSchema.parse(raw);
        const question: Question = {
          id: aiQuestionId(input.history.length + 1),
          text: parsed.question.trim(),
          difficulty: parsed.difficulty,
          conceptTags: parsed.concept_tags.slice(0, 6),
          hint: parsed.hint?.trim() || undefined,
        };

        res.json({ question, engine: 'gemini', demoMode: false });
      } catch (error) {
        console.error('[voicestudy] question fallback:', error);
        res.json({
          question: demoQuestion(
            input,
            input.mode,
            input.currentDifficulty,
            input.history,
            asked,
          ),
          engine: 'demo',
          demoMode: true,
          notice: fallbackNotice(error, 'the next question'),
        });
      }
    } catch (error) {
      next(error);
    }
  },
);

sessionRouter.post(
  '/hint',
  // eslint-disable-next-line @typescript-eslint/no-misused-promises
  async (req, res, next) => {
    try {
      const input = parseBody(hintSchema, req.body);

      if (!aiEnabled()) {
        res.json({
          hint: demoHint(input.subject, input.topic, input.question),
          engine: 'demo',
          demoMode: true,
          notice: demoNotice(input.language),
        });
        return;
      }

      try {
        const raw = await geminiJson<unknown>({
          system: BASE_SYSTEM,
          prompt: hintPrompt(input, input.question),
          schema: geminiHintSchema,
          temperature: 0.6,
          maxOutputTokens: 512,
        });
        const parsed = geminiHintResponseSchema.parse(raw);
        res.json({ hint: parsed.hint.trim(), engine: 'gemini', demoMode: false });
      } catch (error) {
        console.error('[voicestudy] hint fallback:', error);
        res.json({
          hint: demoHint(input.subject, input.topic, input.question),
          engine: 'demo',
          demoMode: true,
          notice: fallbackNotice(error, 'this hint'),
        });
      }
    } catch (error) {
      next(error);
    }
  },
);

sessionRouter.post(
  '/report',
  // eslint-disable-next-line @typescript-eslint/no-misused-promises
  async (req, res, next) => {
    try {
      const input = parseBody(reportSchema, req.body);
      const stats = computeHistoryStats(input.history);
      const mastery = computeConceptMastery(input.history);
      const breakdown = normalizeBreakdown(input.history);

      const baseContext = {
        studentName: input.name,
        subject: input.subject,
        topic: input.topic,
        level: input.level,
        language: input.language,
        history: input.history,
        stats: { ...stats, ...breakdown },
        mastery,
      };

      const demoReport = (notice: string): LearningReport =>
        buildDemoReport({ ...baseContext, notice });

      if (!aiEnabled()) {
        const report = demoReport(demoNotice(input.language));
        res.json({ report: { ...report, breakdown } });
        return;
      }

      try {
        const conceptLines =
          mastery
            .map((concept) => `  - ${concept.concept}: ${concept.score}/100 over ${concept.attempts} answer(s)`)
            .join('\n') || '  - No concept tags were captured.';

        const raw = await geminiJson<unknown>({
          system: BASE_SYSTEM,
          prompt: reportPrompt(input, input.history, {
            overallScore: stats.overallScore,
            correct: breakdown.correct,
            partial: breakdown.partial,
            incorrect: breakdown.incorrect,
            conceptLines,
          }),
          schema: geminiReportSchema,
          temperature: 0.4,
          maxOutputTokens: 2600,
        });

        const parsed = geminiReportResponseSchema.parse(raw);
        const computedStrong = strongConceptsFromMastery(mastery);
        const computedWeak = weakConceptsFromHistory(input.history, mastery);
        const computedMistakes = computeCommonMistakes(input.history);

        const strongConcepts = [...new Set([...parsed.strong_concepts, ...computedStrong])]
          .filter(Boolean)
          .slice(0, 4);
        const weakConcepts = [...new Set([...parsed.weak_concepts, ...computedWeak])]
          .filter(Boolean)
          .slice(0, 4);

        const report: LearningReport = {
          generatedAt: new Date().toISOString(),
          engine: 'gemini',
          demoMode: false,
          studentName: input.name,
          subject: input.subject,
          topic: input.topic,
          level: input.level,
          language: input.language,
          overallScore: stats.overallScore,
          confidence: stats.confidence,
          questionsAnswered: input.history.length,
          breakdown,
          topicUnderstanding: topicUnderstanding(input.topic, stats),
          concepts: mastery,
          strongConcepts: strongConcepts.length ? strongConcepts : computedStrong,
          weakConcepts: weakConcepts.length ? weakConcepts : computedWeak,
          commonMistakes: parsed.common_mistakes.length ? parsed.common_mistakes : computedMistakes,
          recommendations: parsed.recommendations.length
            ? parsed.recommendations.map((item) => ({
                title: item.title,
                detail: item.detail,
                focusConcept: item.focus_concept || undefined,
              }))
            : [],
          summary: parsed.summary,
          encouragement: parsed.encouragement,
          disclaimer: DISCIPLINE_DISCLAIMER,
        };

        res.json({ report });
      } catch (error) {
        console.error('[voicestudy] report fallback:', error);
        const report = demoReport(fallbackNotice(error, 'this report'));
        res.json({ report: { ...report, breakdown } });
      }
    } catch (error) {
      next(error);
    }
  },
);


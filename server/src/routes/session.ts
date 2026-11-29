import { Router } from 'express';
import { MAX_QUESTIONS, aiEnabled } from '../config.js';
import { parseBody } from '../middleware/errorHandler.js';
import {
  evaluateSchema,
  geminiReportResponseSchema,
  geminiReportSchema,
  hintSchema,
  nextQuestionSchema,
  reportSchema,
  startSessionSchema,
} from '../schemas.js';
import {
  DISCIPLINE_DISCLAIMER,
  buildDemoReport,
  computeCommonMistakes,
  computeConceptMastery,
  computeHistoryStats,
  normalizeBreakdown,
  strongConceptsFromMastery,
  topicUnderstanding,
  weakConceptsFromHistory,
} from '../services/reportBuilder.js';
import { demoNotice } from '../services/demoBank.js';
import { geminiJson } from '../services/gemini.js';
import { BASE_SYSTEM, reportPrompt } from '../services/prompts.js';
import type { LearningReport } from '../types.js';
import { AppError, GeminiError } from '../utils/errors.js';
import {
  beginSession,
  finalizeReport,
  requestHint,
  requestNextQuestion,
  submitAnswer,
} from '../agents/orchestrator.js';

export const sessionRouter = Router();

const fallbackNotice = (error: unknown, task: string): string => {
  const reason =
    error instanceof GeminiError
      ? error.message
      : error instanceof Error
        ? error.message
        : 'Unknown error';
  return `Gemini could not be used for ${task} (${reason.slice(
    0,
    160,
  )}). This response comes from DEMO MODE: deterministic sample content, not an AI assessment.`;
};

sessionRouter.post('/start', async (req, res, next) => {
  try {
    const input = parseBody(startSessionSchema, req.body);
    const started = await beginSession(input);

    res.json({
      question: started.question,
      questionNumber: 1,
      maxQuestions: MAX_QUESTIONS,
      subject: input.subject,
      topic: input.topic,
      level: input.level,
      language: input.language,
      engine: started.engine,
      demoMode: started.demoMode,
      notice: started.notice,
      studentId: started.studentId,
      sessionId: started.sessionId,
      materialId: started.materialId,
    });
  } catch (error) {
    next(error);
  }
});

sessionRouter.post('/evaluate', async (req, res, next) => {
  try {
    const input = parseBody(evaluateSchema, req.body);
    const result = await submitAnswer(input);
    res.json({
      evaluation: result.evaluation,
      nextQuestion: result.nextQuestion,
      engine: result.engine,
      demoMode: result.demoMode,
      notice: result.notice,
      mastery: result.mastery,
    });
  } catch (error) {
    next(error);
  }
});

sessionRouter.post('/question', async (req, res, next) => {
  try {
    const input = parseBody(nextQuestionSchema, req.body);
    const result = await requestNextQuestion(input);
    res.json({
      question: result.question,
      engine: result.engine,
      demoMode: result.demoMode,
      notice: result.notice,
    });
  } catch (error) {
    next(error);
  }
});

sessionRouter.post('/hint', async (req, res, next) => {
  try {
    const input = parseBody(hintSchema, req.body);
    const result = await requestHint(input);
    res.json({ hint: result.output, engine: result.engine, demoMode: result.demoMode, notice: result.notice });
  } catch (error) {
    next(error);
  }
});

sessionRouter.post('/report', async (req, res, next) => {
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

    const demoReport = (notice: string): LearningReport => buildDemoReport({ ...baseContext, notice });

    let report: LearningReport;

    if (!aiEnabled()) {
      report = demoReport(demoNotice(input.language));
    } else {
      try {
        const conceptLines =
          mastery
            .map(
              (concept) =>
                `  - ${concept.concept}: ${concept.score}/100 over ${concept.attempts} answer(s)`,
            )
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

        report = {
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
      } catch (error) {
        console.error('[voicestudy] report fallback:', error);
        report = demoReport(fallbackNotice(error, 'this report'));
      }
    }

    report = { ...report, breakdown };

    try {
      report = await finalizeReport({
        studentId: input.studentId,
        sessionId: input.sessionId,
        subject: input.subject,
        topic: input.topic,
        report,
      });
    } catch (error) {
      // A legacy locally-stored session may predate server persistence. Still return its report.
      if (!(error instanceof AppError) || error.status !== 404) throw error;
      console.warn('[voicestudy] report not persisted:', error.message);
    }

    res.json({ report });
  } catch (error) {
    next(error);
  }
});

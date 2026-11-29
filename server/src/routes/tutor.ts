import { Router } from 'express';
import { parseBody } from '../middleware/errorHandler.js';
import { tutorSchema } from '../schemas.js';
import { askTutor } from '../agents/orchestrator.js';

export const tutorRouter = Router();

tutorRouter.post('/explain', async (req, res, next) => {
  try {
    const input = parseBody(tutorSchema, req.body);
    const outcome = await askTutor({
      subject: input.subject,
      topic: input.topic,
      level: input.level,
      language: input.language,
      question: input.question,
      material: input.materialText?.trim() ? { content: input.materialText } : null,
    });

    res.json({
      answer: outcome.output.answer,
      usedMaterial: outcome.output.usedMaterial,
      sourceExcerpt: outcome.output.sourceExcerpt,
      engine: outcome.engine,
      demoMode: outcome.demoMode,
      notice: outcome.notice,
    });
  } catch (error) {
    next(error);
  }
});

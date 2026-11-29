import type { Evaluation } from '../../types';
import { correctnessLabel, scoreBand } from '../../utils/format';
import { Alert } from '../ui/Alert';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ScoreRing } from '../ui/ScoreRing';
import { ArrowRightIcon, CheckIcon, SpeakerIcon, StopIcon } from '../ui/icons';

interface EvaluationCardProps {
  evaluation: Evaluation;
  isLast: boolean;
  onContinue: () => void;
  onFinish: () => void;
  onFinishEarly: () => void;
  canFinishEarly: boolean;
  onRepeatExplanation: () => void;
  onStopSpeaking: () => void;
  speaking: boolean;
  busy: boolean;
}

export function EvaluationCard({
  evaluation,
  isLast,
  onContinue,
  onFinish,
  onFinishEarly,
  canFinishEarly,
  onRepeatExplanation,
  onStopSpeaking,
  speaking,
  busy,
}: EvaluationCardProps) {
  return (
    <section className="vs-card overflow-hidden" aria-labelledby="feedback-heading">
      <div className="bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 px-5 py-6 text-white sm:px-7">
        <div className="flex flex-wrap items-center gap-5">
          <ScoreRing value={evaluation.score} size={112} label="This answer's understanding score" />
          <div className="min-w-[180px] flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-100">
              AI-estimated understanding
            </p>
            <h2 id="feedback-heading" className="mt-1 font-display text-2xl font-semibold">
              {scoreBand(evaluation.score)}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                {correctnessLabel(evaluation.correctness)}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                {evaluation.difficulty === 'easy'
                  ? 'Warm-up level'
                  : evaluation.difficulty === 'hard'
                    ? 'Challenge level'
                    : 'Core level'}
              </span>
            </div>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-indigo-50">
              {evaluation.feedback}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-7">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">What you got right</h3>
            {evaluation.conceptsUnderstood.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {evaluation.conceptsUnderstood.map((concept) => (
                  <li key={concept}>
                    <Badge tone="success">
                      <CheckIcon className="h-3.5 w-3.5" />
                      {concept}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-faint">
                Nothing complete yet — the explanation below is the place to start.
              </p>
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">Still missing</h3>
            {evaluation.conceptsMissing.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {evaluation.conceptsMissing.map((concept) => (
                  <li key={concept}>
                    <Badge tone="warn">{concept}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-faint">
                No major gap detected in this answer.
              </p>
            )}
          </div>
        </div>

        {evaluation.misconception && (
          <Alert tone="warn" title="One idea to correct">
            {evaluation.misconception}
          </Alert>
        )}

        <div className="rounded-2xl bg-lavender-50 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-indigo-900">Simple explanation</h3>
            <div className="flex gap-2">
              {speaking ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={onStopSpeaking}
                  icon={<StopIcon className="h-4 w-4" />}
                >
                  Stop speaking
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={onRepeatExplanation}
                  icon={<SpeakerIcon className="h-4 w-4" />}
                >
                  Explain again
                </Button>
              )}
            </div>
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{evaluation.explanation}</p>
        </div>

        <div className="flex flex-col gap-3 border-t border-indigo-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {isLast ? (
              <Button size="lg" onClick={onFinish} loading={busy} icon={<ArrowRightIcon className="h-4 w-4" />}>
                See my learning report
              </Button>
            ) : (
              <Button
                size="lg"
                onClick={onContinue}
                disabled={busy}
                icon={<ArrowRightIcon className="h-4 w-4" />}
              >
                Next question
              </Button>
            )}
            {canFinishEarly && !isLast && (
              <Button variant="ghost" onClick={onFinishEarly} disabled={busy}>
                End session now
              </Button>
            )}
          </div>
          <p className="text-xs text-ink-faint">
            {isLast
              ? 'One answer left before your topic-wise report.'
              : 'Your next question adapts to this answer.'}
          </p>
        </div>
      </div>
    </section>
  );
}

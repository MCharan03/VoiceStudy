import type { Question } from '../../types';
import { DIFFICULTY_LABELS } from '../../constants';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { HintIcon, SpeakerIcon, SparklesIcon } from '../ui/icons';

interface QuestionCardProps {
  question: Question;
  current: number;
  total: number;
  onRepeat: () => void;
  onHint: () => void;
  onEasier: () => void;
  hint: string | null;
  hintStatus: 'idle' | 'loading' | 'error';
  hintError: string | null;
}

export function QuestionCard({
  question,
  current,
  total,
  onRepeat,
  onHint,
  onEasier,
  hint,
  hintStatus,
  hintError,
}: QuestionCardProps) {
  return (
    <article className="vs-card p-5 sm:p-7" aria-labelledby="current-question">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="indigo">
          Question {current} of {total}
        </Badge>
        <Badge tone="violet">{DIFFICULTY_LABELS[question.difficulty]}</Badge>
        {question.conceptTags.slice(0, 3).map((tag) => (
          <Badge key={tag} tone="neutral">
            {tag}
          </Badge>
        ))}
      </div>

      <div aria-live="polite" aria-atomic="true" className="mt-4">
        <h1
          id="current-question"
          className="text-[1.55rem] font-semibold leading-snug tracking-tight text-ink sm:text-3xl"
        >
          {question.text}
        </h1>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={onRepeat} icon={<SpeakerIcon className="h-4 w-4" />}>
          Repeat question
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onHint}
          loading={hintStatus === 'loading'}
          icon={<HintIcon className="h-4 w-4" />}
        >
          Give me a hint
        </Button>
        <Button variant="ghost" size="sm" onClick={onEasier} icon={<SparklesIcon className="h-4 w-4" />}>
          Easier question
        </Button>
      </div>

      <p className="mt-4 text-xs text-ink-faint">
        You can also say: “repeat the question”, “explain that again”, “give me a hint”, “ask an
        easier question”, or “move to the next question”.
      </p>

      {hint && (
        <Alert tone="info" title="Hint" className="mt-4">
          {hint}
        </Alert>
      )}

      {hintStatus === 'error' && (
        <Alert tone="error" title="Could not fetch a hint" className="mt-4">
          {hintError ?? 'Please try again in a moment.'}
        </Alert>
      )}
    </article>
  );
}

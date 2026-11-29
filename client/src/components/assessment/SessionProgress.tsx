import { Badge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';
import { PulseIcon } from '../ui/icons';

interface SessionProgressProps {
  answered: number;
  total: number;
}

export function SessionProgress({ answered, total }: SessionProgressProps) {
  return (
    <div className="vs-card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">Assessment progress</p>
        <Badge tone="violet">
          <PulseIcon className="h-3.5 w-3.5" />
          {answered} answered
        </Badge>
      </div>
      <ProgressBar
        className="mt-4"
        value={answered}
        max={total}
        label={`Question ${Math.min(answered + 1, total)} of ${total}`}
        showValue
      />
      <p className="mt-3 text-xs leading-relaxed text-ink-faint">
        Each question targets a concept from your topic. Weak answers lead to simpler follow-ups;
        strong answers unlock harder ones.
      </p>
    </div>
  );
}

import { cn } from '../../utils/cn';

interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  showValue?: boolean;
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose';
  className?: string;
}

const TONES = {
  indigo: 'from-indigo-500 to-violet-500',
  emerald: 'from-emerald-500 to-teal-500',
  amber: 'from-amber-400 to-orange-400',
  rose: 'from-rose-400 to-pink-500',
};

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = false,
  tone = 'indigo',
  className,
}: ProgressBarProps) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-ink-faint">
        <span>{label}</span>
        {showValue && <span className="tabular-nums">{Math.round(percent)}%</span>}
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-indigo-100/80"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-label={label}
      >
        <div
          className={cn(
            'h-full rounded-full bg-gradient-to-r transition-[width] duration-500 ease-out',
            TONES[tone],
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

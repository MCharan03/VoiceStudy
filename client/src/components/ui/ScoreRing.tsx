import { useId } from 'react';
import { cn } from '../../utils/cn';

interface ScoreRingProps {
  value: number;
  size?: number;
  label?: string;
  caption?: string;
  className?: string;
}

export function ScoreRing({
  value,
  size = 168,
  label = 'Estimated understanding',
  caption,
  className,
}: ScoreRingProps) {
  const gradientId = `score-${useId().replace(/:/g, '')}`;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${Math.round(clamped)} out of 100${
        caption ? `. ${caption}` : ''
      }`}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#ece8ff" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-4xl font-semibold tracking-tight text-ink">
          {Math.round(clamped)}
        </span>
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
          / 100
        </span>
      </div>
    </div>
  );
}

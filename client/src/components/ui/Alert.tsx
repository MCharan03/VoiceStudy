import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

type Tone = 'info' | 'warn' | 'error' | 'success';

const TONES: Record<Tone, string> = {
  info: 'border-indigo-200 bg-indigo-50/80 text-indigo-900',
  warn: 'border-amber-200 bg-amber-50 text-amber-900',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
};

export function Alert({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('rounded-2xl border px-4 py-3 text-sm', TONES[tone], className)}
    >
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div className="leading-relaxed">{children}</div>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

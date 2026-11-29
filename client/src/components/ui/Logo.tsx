import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';

interface LogoProps {
  to?: string;
  compact?: boolean;
  className?: string;
}

const Mark = () => (
  <span
    aria-hidden="true"
    className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-[0_10px_24px_-12px_rgba(79,70,229,0.9)]"
  >
    <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
      <g fill="white">
        <rect x="5" y="13" width="3" height="6" rx="1.5" />
        <rect x="10.5" y="9" width="3" height="14" rx="1.5" />
        <rect x="16" y="5" width="3" height="22" rx="1.5" />
        <rect x="21.5" y="10" width="3" height="12" rx="1.5" />
      </g>
    </svg>
  </span>
);

export function Logo({ to = '/', compact = false, className }: LogoProps) {
  return (
    <Link
      to={to}
      className={cn(
        'group inline-flex items-center gap-3 rounded-2xl focus-visible:outline-offset-4',
        className,
      )}
      aria-label="VoiceStudy home"
    >
      <Mark />
      <span className="leading-tight">
        <span className="block font-display text-lg font-semibold tracking-tight text-ink">
          VoiceStudy
        </span>
        {!compact && (
          <span className="block text-[11px] font-medium uppercase tracking-[0.16em] text-ink-faint">
            Understand, not memorise
          </span>
        )}
      </span>
    </Link>
  );
}

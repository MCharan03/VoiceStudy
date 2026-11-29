import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useHealth } from '../../hooks/useHealth';
import { cn } from '../../utils/cn';
import { Logo } from '../ui/Logo';

export function AppShell({ children }: { children: ReactNode }) {
  const { health, failed } = useHealth();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  const modeLabel = failed ? 'Server offline' : health?.demoMode ? 'Demo mode' : health ? 'Gemini AI' : 'Checking AI…';
  const modeTitle = failed
    ? 'The VoiceStudy API is not reachable. Start it with npm run dev.'
    : health?.message ?? 'Checking the assessment engine…';

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-lavender-50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(60%_60%_at_20%_0%,rgba(199,180,255,0.55),transparent_70%),radial-gradient(50%_50%_at_85%_10%,rgba(167,139,250,0.28),transparent_70%)]"
      />

      <a href="#main" className="vs-skip-link">
        Skip to main content
      </a>

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label="Primary" className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-3">
          <Link
            to="/"
            className="hidden rounded-full px-3 py-2 text-sm font-medium text-ink-soft hover:bg-white/70 hover:text-indigo-800 sm:inline-flex"
          >
            Home
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex rounded-full px-3 py-2 text-sm font-medium text-ink-soft hover:bg-white/70 hover:text-indigo-800"
          >
            Dashboard
          </Link>
          <Link
            to="/tutor"
            className="inline-flex rounded-full px-3 py-2 text-sm font-medium text-ink-soft hover:bg-white/70 hover:text-indigo-800"
          >
            Tutor
          </Link>
          <Link
            to="/history"
            className="hidden rounded-full px-3 py-2 text-sm font-medium text-ink-soft hover:bg-white/70 hover:text-indigo-800 md:inline-flex"
          >
            History
          </Link>
          <Link
            to="/setup"
            className="rounded-full border border-indigo-200 bg-white/80 px-4 py-2 text-sm font-semibold text-indigo-800 shadow-sm transition hover:border-indigo-300 hover:bg-white"
          >
            New session
          </Link>
          <span
            className={cn(
              'hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold sm:inline-flex',
              failed
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : health?.demoMode
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800',
            )}
            title={modeTitle}
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                failed ? 'bg-rose-500' : health?.demoMode ? 'bg-amber-500' : 'bg-emerald-500',
              )}
            />
            {modeLabel}
          </span>
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-20 pt-4 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-indigo-100/80 bg-white/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-ink-faint sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            <span className="font-display font-semibold text-ink">VoiceStudy</span> — a hackathon MVP
            for voice-first understanding checks.
          </p>
          <p className="max-w-xl sm:text-right">
            Scores are AI-estimated learning indicators, not formal examination grades. Speech
            recognition accuracy varies by browser and language.
          </p>
        </div>
      </footer>
    </div>
  );
}

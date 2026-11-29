import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Spinner } from '../components/ui/Spinner';
import { ArrowRightIcon, MicIcon } from '../components/ui/icons';
import { api } from '../services/api';
import type { DashboardData } from '../types';
import { formatDateTime } from '../utils/format';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Could not load your dashboard.';

const levelTone = (level: string): 'success' | 'indigo' | 'warn' | 'danger' | 'neutral' =>
  level === 'strong' || level === 'proficient'
    ? 'success'
    : level === 'developing'
      ? 'indigo'
      : level === 'weak'
        ? 'warn'
        : 'neutral';

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      setData(await api.dashboard());
      setStatus('ready');
    } catch (caught) {
      setError(messageOf(caught));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (status === 'loading' && !data) {
    return (
      <div className="vs-card mx-auto mt-10 flex max-w-xl flex-col items-center gap-3 p-10 text-center">
        <Spinner className="h-7 w-7 text-indigo-600" />
        <h1 className="text-xl font-semibold">Loading your understanding profile…</h1>
        <p className="text-sm text-ink-soft">Fetching topic mastery, recent sessions and revisions.</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto mt-10 max-w-2xl space-y-4">
        <Alert tone="error" title="Dashboard unavailable">
          {error ?? 'Could not load the dashboard.'}
        </Alert>
        <div className="flex gap-3">
          <Button onClick={() => void load()}>Try again</Button>
          <ButtonLink to="/setup" variant="secondary">
            Start a session
          </ButtonLink>
        </div>
      </div>
    );
  }

  const hasData = data.stats.sessions > 0;
  const scored = data.recentSessions.filter((session) => session.overall_score !== null);
  const improvement =
    scored.length >= 2
      ? (scored[0].overall_score ?? 0) - (scored[scored.length - 1].overall_score ?? 0)
      : 0;

  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="violet">Understanding dashboard</Badge>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {data.student.name ? `${data.student.name}'s learning` : 'Your learning profile'}
          </h1>
          <p className="mt-2 max-w-2xl text-ink-soft">
            Every spoken answer updates concept mastery. Weak concepts feed the next question and your
            revision plan.
          </p>
        </div>
        <ButtonLink to="/setup" icon={<MicIcon className="h-4 w-4" />}>
          Start a new assessment
        </ButtonLink>
      </div>

      <section aria-label="Study statistics" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Study streak', value: `${data.stats.streakDays} day${data.stats.streakDays === 1 ? '' : 's'}` },
          { label: 'Topics studied', value: data.stats.topicsStudied },
          { label: 'Sessions', value: data.stats.sessions },
          { label: 'Assessments', value: data.stats.assessments },
          { label: 'Avg understanding', value: `${data.stats.averageUnderstanding}%` },
          {
            label: 'Recent change',
            value: scored.length >= 2 ? `${improvement >= 0 ? '+' : ''}${improvement} pts` : '—',
          },
        ].map((item) => (
          <div key={item.label} className="vs-card p-4">
            <p className="text-xs font-medium text-ink-faint">{item.label}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">{item.value}</p>
          </div>
        ))}
      </section>

      {!hasData && (
        <Alert tone="info" title="Your profile starts with your first answer">
          There is no history yet on this device profile. Start an assessment and VoiceStudy will map
          concept-level mastery as you speak.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="vs-card p-6" aria-labelledby="recent-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-heading" className="text-xl font-semibold">
              Recent assessments
            </h2>
            <Link to="/history" className="text-sm font-semibold text-indigo-700 hover:underline">
              Study history
            </Link>
          </div>
          {data.recentSessions.length === 0 ? (
            <p className="mt-3 text-sm text-ink-faint">
              No sessions yet. Your first assessment will appear here.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-indigo-100/80">
              {data.recentSessions.map((session) => (
                <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link
                      to={`/topics/${session.topic_id}`}
                      className="font-semibold text-ink hover:text-indigo-700 hover:underline"
                    >
                      {session.topic}
                    </Link>
                    <p className="text-xs text-ink-faint">
                      {session.subject} · {formatDateTime(session.started_at)} ·{' '}
                      {session.questions_answered} answered
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {session.overall_score === null ? (
                      <Badge tone="neutral">In progress</Badge>
                    ) : (
                      <Badge tone={session.overall_score >= 70 ? 'success' : 'warn'}>
                        {session.overall_score}%
                      </Badge>
                    )}
                    {session.overall_score !== null && (
                      <Link
                        to={`/results/${session.id}`}
                        className="text-sm font-semibold text-indigo-700 hover:underline"
                      >
                        Report
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="vs-card p-6" aria-labelledby="strong-heading">
            <h2 id="strong-heading" className="text-lg font-semibold">
              Strongest concepts
            </h2>
            {data.strongConcepts.length === 0 ? (
              <p className="mt-2 text-sm text-ink-faint">No confirmed strengths yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {data.strongConcepts.map((concept) => (
                  <li key={`${concept.topic_id}-${concept.name}`}>
                    <div className="flex justify-between gap-3 text-sm">
                      <Link to={`/topics/${concept.topic_id}`} className="text-ink-soft hover:underline">
                        {concept.name}
                      </Link>
                      <span className="font-semibold tabular-nums">{concept.score}%</span>
                    </div>
                    <ProgressBar className="mt-1.5" value={concept.score} label={`${concept.name} mastery`} tone="emerald" />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="vs-card p-6" aria-labelledby="weak-heading">
            <h2 id="weak-heading" className="text-lg font-semibold">
              Needs revision
            </h2>
            {data.weakConcepts.length === 0 ? (
              <p className="mt-2 text-sm text-ink-faint">
                Nothing weak has been evidenced yet. Keep assessing to find gaps.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {data.weakConcepts.map((concept) => (
                  <li key={`${concept.topic_id}-${concept.name}`}>
                    <div className="flex justify-between gap-3 text-sm">
                      <Link to={`/topics/${concept.topic_id}`} className="text-ink-soft hover:underline">
                        {concept.name}
                      </Link>
                      <Badge tone={levelTone(concept.level)}>{concept.level.replace('_', ' ')}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-faint">{concept.topic}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {data.revisions.length > 0 && (
        <section className="vs-card p-6" aria-labelledby="revision-heading">
          <h2 id="revision-heading" className="text-xl font-semibold">
            Targeted revision plans
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {data.revisions.map((revision) => (
              <li key={revision.id} className="rounded-2xl border border-indigo-100 bg-white p-4">
                <p className="text-xs font-medium text-ink-faint">
                  {revision.subject} · {formatDateTime(revision.created_at)}
                </p>
                <p className="mt-1 font-semibold">{revision.topic}</p>
                <p className="mt-1 text-sm text-ink-soft">
                  {revision.concepts.length > 0 ? revision.concepts.join(' · ') : 'Full topic revisit'}
                </p>
                <Link
                  to={`/topics/${revision.topic_id}`}
                  className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline"
                >
                  Open topic <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

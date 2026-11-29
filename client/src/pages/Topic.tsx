import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Spinner } from '../components/ui/Spinner';
import { ArrowRightIcon, MicIcon } from '../components/ui/icons';
import { api } from '../services/api';
import { STORAGE_KEYS } from '../constants';
import type { Language, Level, TopicDetailResponse } from '../types';
import { formatDateTime } from '../utils/format';
import { writeStorage } from '../utils/storage';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Could not load this topic.';

const toneFor = (level: string): 'success' | 'indigo' | 'warn' | 'danger' | 'neutral' =>
  level === 'strong' || level === 'proficient'
    ? 'success'
    : level === 'developing'
      ? 'indigo'
      : level === 'weak'
        ? 'warn'
        : 'neutral';

const barTone = (score: number): 'emerald' | 'indigo' | 'amber' | 'rose' =>
  score >= 75 ? 'emerald' : score >= 50 ? 'indigo' : score >= 30 ? 'amber' : 'rose';

export function TopicPage() {
  const { topicId = '' } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<TopicDetailResponse | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setDetail(await api.topicDetail(Number(topicId)));
      setStatus('ready');
    } catch (caught) {
      setError(messageOf(caught));
      setStatus('error');
    }
  }, [topicId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (status === 'loading') {
    return (
      <div className="vs-card mx-auto mt-10 flex max-w-xl items-center justify-center gap-3 p-10">
        <Spinner className="h-6 w-6 text-indigo-600" />
        <p className="font-medium">Loading concept mastery…</p>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto mt-10 max-w-2xl space-y-4">
        <Alert tone="error" title="Topic unavailable">
          {error ?? 'This topic is not available for this profile.'}
        </Alert>
        <ButtonLink to="/dashboard" variant="secondary">
          Back to dashboard
        </ButtonLink>
      </div>
    );
  }

  const assessed = detail.mastery.filter((concept) => concept.attempts > 0);
  const weak = assessed
    .filter((concept) => concept.score < 70)
    .sort((a, b) => a.score - b.score)
    .map((concept) => concept.name);
  const overall =
    assessed.length === 0
      ? 0
      : Math.round(assessed.reduce((sum, concept) => sum + concept.score, 0) / assessed.length);
  const latestSession = detail.sessions[0];

  const startRevision = () => {
    if (!latestSession) return;
    const config = {
      subject: detail.topic.subject,
      topic: detail.topic.topic,
      level: latestSession.level as Level,
      language: (latestSession.language as Language) || 'en-IN',
      focusConcepts: weak.length > 0 ? weak.slice(0, 4) : undefined,
    };
    writeStorage(STORAGE_KEYS.setup, config);
    writeStorage(STORAGE_KEYS.activeConfig, config);
    navigate('/setup', { state: { config, focusConcepts: config.focusConcepts } });
  };

  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge tone="indigo">{detail.topic.subject}</Badge>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {detail.topic.topic}
          </h1>
          <p className="mt-2 text-ink-soft">
            Concept-level understanding from {assessed.length} assessed concept
            {assessed.length === 1 ? '' : 's'} · {overall}% overall
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={startRevision}
            disabled={!latestSession}
            icon={<ArrowRightIcon className="h-4 w-4" />}
          >
            Start targeted revision
          </Button>
          <ButtonLink to="/setup" variant="secondary" icon={<MicIcon className="h-4 w-4" />}>
            Assess again
          </ButtonLink>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="vs-card p-6" aria-labelledby="mastery-heading">
          <h2 id="mastery-heading" className="text-xl font-semibold">
            Concept mastery
          </h2>
          {detail.mastery.length === 0 ? (
            <p className="mt-3 text-sm text-ink-faint">
              No concepts have been recorded yet. Start an assessment to build this map.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {detail.mastery.map((concept) => (
                <li key={concept.concept_id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-ink">{concept.name}</span>
                    <div className="flex items-center gap-2">
                      <Badge tone={toneFor(concept.level)}>{concept.level.replace('_', ' ')}</Badge>
                      <span className="text-sm font-semibold tabular-nums text-ink">
                        {concept.attempts > 0 ? `${concept.score}%` : '—'}
                      </span>
                    </div>
                  </div>
                  <ProgressBar
                    className="mt-1.5"
                    value={concept.score}
                    label={`${concept.name} mastery`}
                    tone={barTone(concept.score)}
                  />
                  <p className="mt-1 text-xs text-ink-faint">
                    {concept.attempts === 0
                      ? 'Not assessed yet'
                      : `${concept.attempts} evidence point${concept.attempts === 1 ? '' : 's'} · ${
                          concept.correct_count
                        } correct · ${concept.partial_count} partial · ${
                          concept.incorrect_count
                        } incorrect${
                          concept.misconceptions > 0
                            ? ` · ${concept.misconceptions} misconception${concept.misconceptions === 1 ? '' : 's'}`
                            : ''
                        }`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="vs-card p-6" aria-labelledby="topic-summary-heading">
            <h2 id="topic-summary-heading" className="text-lg font-semibold">
              Where to focus
            </h2>
            {weak.length > 0 ? (
              <>
                <p className="mt-2 text-sm text-ink-soft">
                  These concepts have the weakest evidence and shape the next revision block.
                </p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {weak.map((concept) => (
                    <li key={concept}>
                      <Badge tone="warn">{concept}</Badge>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-faint">
                {assessed.length === 0
                  ? 'Nothing assessed yet.'
                  : 'No weak concepts evidenced. Keep checking with harder questions.'}
              </p>
            )}
            <p className="mt-4 text-xs text-ink-faint">
              Mastery is EMA-weighted across answers: one strong answer never jumps straight to
              strong, and repeated misconceptions pull a concept down.
            </p>
          </section>

          <section className="vs-card p-6" aria-labelledby="topic-sessions-heading">
            <h2 id="topic-sessions-heading" className="text-lg font-semibold">
              Sessions on this topic
            </h2>
            <ul className="mt-3 divide-y divide-indigo-100/80">
              {detail.sessions.map((session) => (
                <li key={session.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm text-ink-soft">{formatDateTime(session.started_at)}</p>
                    <p className="text-xs text-ink-faint">{session.questions_answered} answered</p>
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
          </section>
        </div>
      </div>
    </div>
  );
}

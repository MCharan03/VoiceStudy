import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { ScoreRing } from '../components/ui/ScoreRing';
import { Spinner } from '../components/ui/Spinner';
import {
  ArrowRightIcon,
  CheckIcon,
  MicIcon,
  RepeatIcon,
  SpeakerIcon,
  StopIcon,
} from '../components/ui/icons';
import { LANGUAGES, LEVELS, STORAGE_KEYS } from '../constants';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { api, toHistoryItem } from '../services/api';
import type {
  Attempt,
  Language,
  LearningReport,
  Level,
  MasteryLevel,
  SessionConfig,
  StoredSession,
} from '../types';
import { confidenceLabel, correctnessLabel, formatDateTime, scoreBand } from '../utils/format';
import { readStorage, writeStorage } from '../utils/storage';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Could not generate the report. Please try again.';

const toneForScore = (score: number): 'emerald' | 'indigo' | 'amber' | 'rose' =>
  score >= 75 ? 'emerald' : score >= 55 ? 'indigo' : score >= 35 ? 'amber' : 'rose';

export function ResultsPage() {
  const { sessionId = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const routeReport = (location.state as { report?: LearningReport } | null)?.report;

  const stored = useMemo(() => readStorage<StoredSession>(STORAGE_KEYS.session(sessionId)), [sessionId]);
  const [report, setReport] = useState<LearningReport | null>(routeReport ?? stored?.report ?? null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>(
    routeReport ?? stored?.report ? 'idle' : 'loading',
  );
  const [error, setError] = useState<string | null>(null);
  const [remoteAttempts, setRemoteAttempts] = useState<Attempt[]>([]);
  const { speak, cancel: cancelSpeech, speaking, supported: synthesisSupported } =
    useSpeechSynthesis();

  useEffect(() => {
    if (report) return;

    if (!stored || stored.attempts.length === 0) {
      let cancelled = false;
      setStatus('loading');

      api
        .sessionDetail(sessionId)
        .then((detail) => {
          if (cancelled) return;
          if (!detail.report) {
            setStatus('error');
            setError('This session has not been assessed yet. Answer at least one question first.');
            return;
          }
          setReport(detail.report);
          setRemoteAttempts(
            detail.attempts
              .filter((item) => item.evaluation)
              .map((item) => ({
                id: item.question.id,
                question: item.question,
                transcript: item.transcript,
                evaluation: item.evaluation as Attempt['evaluation'],
                createdAt: detail.session.started_at,
              })),
          );
          setStatus('idle');
        })
        .catch((caught) => {
          if (cancelled) return;
          setError(
            `${messageOf(caught)} Reports are stored on this device; open this report from the dashboard on the device where it was created.`,
          );
          setStatus('error');
        });

      return () => {
        cancelled = true;
      };
    }

    let cancelled = false;
    setStatus('loading');

    api
      .report({
        name: stored.config.name,
        subject: stored.config.subject,
        topic: stored.config.topic,
        level: stored.config.level,
        language: stored.config.language,
        history: stored.attempts.map(toHistoryItem),
      })
      .then((response) => {
        if (cancelled) return;
        setReport(response.report);
        writeStorage(STORAGE_KEYS.session(sessionId), {
          ...stored,
          report: response.report,
          engine: response.report.engine,
          demoMode: response.report.demoMode,
          notice: response.report.notice,
          updatedAt: new Date().toISOString(),
        } satisfies StoredSession);
        setStatus('idle');
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(messageOf(caught));
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [report, stored, sessionId]);

  const spokenReport = useMemo(() => {
    if (!report) return '';
    return [
      `Learning report for ${report.topic} in ${report.subject}. Estimated understanding ${report.overallScore} out of 100.`,
      report.summary,
      report.strongConcepts.length
        ? `Strong concepts: ${report.strongConcepts.join(', ')}.`
        : 'No strong concepts were confirmed yet.',
      report.weakConcepts.length
        ? `Concepts to revise: ${report.weakConcepts.join(', ')}.`
        : 'No major weak concept was detected.',
      report.recommendations.length
        ? `Recommended revision: ${report.recommendations.map((item) => item.title).join('. ')}.`
        : '',
      report.encouragement,
      'Remember, this is an AI-estimated learning indicator, not a formal grade.',
    ]
      .filter(Boolean)
      .join(' ');
  }, [report]);

  const startTargetedRevision = () => {
    if (!report) return;
    const focus = (report.weakConcepts.length > 0
      ? report.weakConcepts
      : report.concepts.filter((concept) => concept.score < 70).map((concept) => concept.concept)
    ).slice(0, 4);

    const config: SessionConfig = {
      name: report.studentName,
      subject: report.subject,
      topic: report.topic,
      level: report.level as Level,
      language: report.language as Language,
      focusConcepts: focus.length > 0 ? focus : undefined,
    };

    writeStorage(STORAGE_KEYS.setup, config);
    writeStorage(STORAGE_KEYS.activeConfig, config);
    navigate('/setup', { state: { config, focusConcepts: config.focusConcepts } });
  };

  if (status === 'loading') {
    return (
      <div className="vs-card mx-auto mt-10 flex max-w-xl flex-col items-center gap-3 p-10 text-center">
        <Spinner className="h-7 w-7 text-indigo-600" />
        <h1 className="text-xl font-semibold">Generating your learning report…</h1>
        <p className="text-sm text-ink-soft">
          Summarising your answers into concepts, strengths and revision steps.
        </p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="mx-auto mt-10 max-w-2xl space-y-5">
        <Alert tone="error" title="Report unavailable">
          {error ?? 'This report is not available.'}
        </Alert>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/setup" icon={<MicIcon className="h-4 w-4" />}>
            Start a new assessment
          </ButtonLink>
          <ButtonLink to="/" variant="secondary">
            Back home
          </ButtonLink>
        </div>
      </div>
    );
  }

  const levelName = LEVELS.find((item) => item.value === report.level)?.label ?? report.level;
  const languageName =
    LANGUAGES.find((item) => item.value === report.language)?.label ?? report.language;
  const answered = report.questionsAnswered;
  const attemptsToShow = stored?.attempts ?? remoteAttempts;
  const masteryLevels = new Map<string, MasteryLevel>(
    (report.conceptMastery ?? []).map((item) => [item.concept, item.level]),
  );
  const notAssessed = (report.conceptMastery ?? []).filter((item) => item.level === 'not_started');

  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="indigo">Learning report</Badge>
            <Badge tone="violet">{report.subject}</Badge>
            <Badge tone="neutral">{levelName}</Badge>
            <Badge tone="neutral">{languageName}</Badge>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {report.topic}
          </h1>
          <p className="mt-1 text-sm text-ink-faint">
            {report.studentName ? `${report.studentName} · ` : ''}
            {answered} {answered === 1 ? 'answer' : 'answers'} evaluated ·{' '}
            {formatDateTime(report.generatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {synthesisSupported && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => (speaking ? cancelSpeech() : speak(spokenReport, { lang: report.language }))}
              icon={speaking ? <StopIcon className="h-4 w-4" /> : <SpeakerIcon className="h-4 w-4" />}
            >
              {speaking ? 'Stop reading' : 'Read report aloud'}
            </Button>
          )}
          <ButtonLink to="/setup" variant="ghost" size="sm">
            New session
          </ButtonLink>
        </div>
      </div>

      {report.demoMode && (
        <Alert tone="warn" title="Demo mode report">
          {report.notice ??
            'This report was generated by the deterministic demo engine, not Gemini AI. Add GEMINI_API_KEY for real AI evaluation.'}
        </Alert>
      )}

      <section className="vs-card overflow-hidden" aria-labelledby="score-heading">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
          <div className="flex flex-col items-center justify-center gap-3">
            <ScoreRing
              value={report.overallScore}
              size={186}
              label="Overall estimated understanding"
              caption={scoreBand(report.overallScore)}
            />
            <p className="text-center text-sm font-semibold text-indigo-800">
              {scoreBand(report.overallScore)}
            </p>
            <Badge tone={report.confidence === 'low' ? 'warn' : 'success'}>
              {confidenceLabel(report.confidence)}
            </Badge>
          </div>

          <div>
            <h2 id="score-heading" className="text-xl font-semibold sm:text-2xl">
              What this session showed
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{report.summary}</p>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-lavender-50 p-3">
                <p className="text-xs font-medium text-ink-faint">Answered</p>
                <p className="mt-1 font-display text-2xl font-semibold text-ink">{answered}</p>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-3">
                <p className="text-xs font-medium text-emerald-700">Correct</p>
                <p className="mt-1 font-display text-2xl font-semibold text-emerald-900">
                  {report.breakdown.correct}
                </p>
              </div>
              <div className="rounded-2xl bg-amber-50 p-3">
                <p className="text-xs font-medium text-amber-700">Partial</p>
                <p className="mt-1 font-display text-2xl font-semibold text-amber-900">
                  {report.breakdown.partial}
                </p>
              </div>
              <div className="rounded-2xl bg-rose-50 p-3">
                <p className="text-xs font-medium text-rose-700">Needs work</p>
                <p className="mt-1 font-display text-2xl font-semibold text-rose-900">
                  {report.breakdown.incorrect}
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-2xl border border-indigo-100 bg-white p-3 text-xs leading-relaxed text-ink-faint">
              {report.disclaimer}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="vs-card p-6" aria-labelledby="topic-heading">
          <h2 id="topic-heading" className="text-xl font-semibold">
            Topic-wise understanding
          </h2>
          <p className="mt-1 text-sm text-ink-faint">
            Estimated from your spoken explanations, weighted per question.
          </p>

          <div className="mt-4 space-y-4">
            {report.topicUnderstanding.map((topic) => (
              <div key={topic.topic}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-ink">{topic.topic}</span>
                  <span className="tabular-nums font-semibold text-indigo-800">
                    {topic.score} / 100
                  </span>
                </div>
                <ProgressBar
                  className="mt-2"
                  value={topic.score}
                  label={`${topic.topic} understanding`}
                  tone={toneForScore(topic.score)}
                />
                <p className="mt-1 text-xs text-ink-faint">
                  {topic.questionsAnswered} {topic.questionsAnswered === 1 ? 'answer' : 'answers'}
                </p>
              </div>
            ))}
          </div>

          <h3 className="mt-7 text-sm font-semibold uppercase tracking-wide text-ink-faint">
            Concepts inside this topic
          </h3>
          {report.concepts.length > 0 ? (
            <ul className="mt-3 space-y-3">
              {report.concepts.map((concept) => (
                <li key={concept.concept}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-ink-soft">{concept.concept}</span>
                    <span className="shrink-0 tabular-nums font-semibold text-ink">
                      {concept.score}%
                    </span>
                  </div>
                  <ProgressBar
                    className="mt-1.5"
                    value={concept.score}
                    label={`${concept.concept} mastery`}
                    tone={toneForScore(concept.score)}
                  />
                  <p className="mt-1 flex items-center gap-2 text-[11px] text-ink-faint">
                    <span>
                      {concept.attempts} {concept.attempts === 1 ? 'question' : 'questions'} on this
                      concept
                    </span>
                    {masteryLevels.get(concept.concept) && (
                      <Badge
                        tone={
                          masteryLevels.get(concept.concept) === 'strong' ||
                          masteryLevels.get(concept.concept) === 'proficient'
                            ? 'success'
                            : masteryLevels.get(concept.concept) === 'developing'
                              ? 'indigo'
                              : 'warn'
                        }
                      >
                        {masteryLevels.get(concept.concept)?.replace('_', ' ')}
                      </Badge>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-faint">
              Not enough concept data was captured to break this topic down further.
            </p>
          )}
          {notAssessed.length > 0 && (
            <p className="mt-4 text-xs leading-relaxed text-ink-faint">
              <span className="font-semibold text-ink-soft">Not assessed yet:</span>{' '}
              {notAssessed.map((item) => item.concept).join(', ')}. Another session will cover them.
            </p>
          )}
        </section>

        <div className="space-y-6">
          <section className="vs-card p-6" aria-labelledby="strengths-heading">
            <h2 id="strengths-heading" className="flex items-center gap-2 text-lg font-semibold">
              <CheckIcon className="h-5 w-5 text-emerald-600" />
              Strong concepts
            </h2>
            {report.strongConcepts.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {report.strongConcepts.map((concept) => (
                  <li key={concept}>
                    <Badge tone="success">{concept}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-faint">
                No concept reached a confident level yet. The revision plan below is the fastest way
                to change that.
              </p>
            )}
          </section>

          <section className="vs-card p-6" aria-labelledby="weak-heading">
            <h2 id="weak-heading" className="flex items-center gap-2 text-lg font-semibold">
              <RepeatIcon className="h-5 w-5 text-amber-600" />
              Weak concepts to revise
            </h2>
            {report.weakConcepts.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {report.weakConcepts.map((concept) => (
                  <li key={concept}>
                    <Badge tone="warn">{concept}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-faint">
                Nothing flagged — keep practising harder questions to confirm this.
              </p>
            )}
          </section>

          <section className="vs-card p-6" aria-labelledby="mistakes-heading">
            <h2 id="mistakes-heading" className="text-lg font-semibold">
              Common mistakes
            </h2>
            {report.commonMistakes.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {report.commonMistakes.map((mistake, index) => (
                  <li key={`${mistake.concept}-${index}`} className="rounded-2xl bg-lavender-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                        {mistake.concept}
                      </p>
                      <span className="text-[11px] font-semibold text-ink-faint">
                        {mistake.frequency}×
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{mistake.mistake}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-faint">
                No repeated misconception was detected in these answers.
              </p>
            )}
          </section>
        </div>
      </div>

      <section className="vs-card p-6 sm:p-8" aria-labelledby="recommendations-heading">
        <h2 id="recommendations-heading" className="text-xl font-semibold sm:text-2xl">
          Your revision plan
        </h2>
        <p className="mt-1 text-sm text-ink-faint">
          Personalised from this session. Each step is short enough to start right now.
        </p>
        {report.recommendations.length > 0 ? (
          <ol className="mt-5 grid gap-3 sm:grid-cols-2">
            {report.recommendations.map((item, index) => (
              <li key={`${item.title}-${index}`} className="rounded-2xl border border-indigo-100 p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-600 text-sm font-semibold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold text-ink">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{item.detail}</p>
                    {item.focusConcept && (
                      <p className="mt-2 text-xs font-semibold text-violet-700">
                        Focus: {item.focusConcept}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-ink-faint">
            No specific recommendations were produced. Try another session with more questions for a
            sharper report.
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-lg font-semibold text-white">
              Practice only what you missed
            </p>
            <p className="mt-1 max-w-xl text-sm text-indigo-100">
              A targeted session reuses this topic and leads with your weak concepts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={startTargetedRevision}
              variant="secondary"
              className="border-transparent bg-white text-indigo-700 hover:bg-indigo-50"
              icon={<ArrowRightIcon className="h-4 w-4" />}
            >
              Start targeted revision
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (!stored) return;
                writeStorage(STORAGE_KEYS.setup, { ...stored.config, focusConcepts: undefined });
                navigate('/setup', { state: { config: { ...stored.config, focusConcepts: undefined } } });
              }}
              className="border border-white/30 text-white hover:bg-white/15 hover:text-white"
            >
              Same topic, fresh session
            </Button>
          </div>
        </div>
      </section>

      {attemptsToShow.length > 0 && (
        <section className="vs-card p-6" aria-labelledby="answers-heading">
          <h2 id="answers-heading" className="text-xl font-semibold">
            Answer-by-answer review
          </h2>
          <p className="mt-1 text-sm text-ink-faint">
            Useful for checking what speech recognition captured.
          </p>
          <ol className="mt-4 space-y-3">
            {attemptsToShow.map((attempt, index) => (
              <li key={attempt.id} className="rounded-2xl border border-indigo-100 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
                    Question {index + 1} · {attempt.question.conceptTags[0] ?? 'Concept'}
                  </p>
                  <Badge
                    tone={
                      attempt.evaluation.correctness === 'correct'
                        ? 'success'
                        : attempt.evaluation.correctness === 'partially_correct'
                          ? 'warn'
                          : 'danger'
                    }
                  >
                    {attempt.evaluation.score}/100 · {correctnessLabel(attempt.evaluation.correctness)}
                  </Badge>
                </div>
                <p className="mt-2 text-sm font-medium text-ink">{attempt.question.text}</p>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-semibold text-indigo-700">
                    Show your answer and feedback
                  </summary>
                  <p className="mt-2 rounded-xl bg-lavender-50 p-3 text-sm leading-relaxed text-ink-soft">
                    {attempt.transcript}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                    {attempt.evaluation.explanation}
                  </p>
                </details>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="flex flex-wrap justify-center gap-3 pb-4">
        <Button onClick={startTargetedRevision} icon={<MicIcon className="h-4 w-4" />}>
          Start another practice session
        </Button>
        <ButtonLink to="/" variant="secondary">
          Back to home
        </ButtonLink>
      </div>
    </div>
  );
}

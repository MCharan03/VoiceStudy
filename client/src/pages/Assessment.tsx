import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { EvaluationCard } from '../components/assessment/EvaluationCard';
import { QuestionCard } from '../components/assessment/QuestionCard';
import { SessionProgress } from '../components/assessment/SessionProgress';
import { TranscriptPanel } from '../components/assessment/TranscriptPanel';
import { MicButton, Waveform } from '../components/voice/MicButton';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import {
  AccessibilityIcon,
  HintIcon,
  MicIcon,
  RepeatIcon,
  SkipIcon,
  SpeakerIcon,
  StopIcon,
  TypeIcon,
} from '../components/ui/icons';
import { DEMO_MODE_NOTICE, LANGUAGES, LEVELS, STORAGE_KEYS } from '../constants';
import {
  isSpeechRecognitionSupported,
  useSpeechRecognition,
} from '../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { api, toHistoryItem } from '../services/api';
import type {
  Attempt,
  Engine,
  Evaluation,
  Level,
  Question,
  SessionConfig,
  StoredSession,
} from '../types';
import { parseVoiceCommand, type VoiceCommand } from '../utils/speechCommands';
import { readStorage, writeStorage } from '../utils/storage';
import { getStudentId } from '../utils/student';

type Phase = 'booting' | 'answering' | 'evaluating' | 'reviewing' | 'finishing' | 'error';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';

const levelLabel = (level: Level): string =>
  LEVELS.find((item) => item.value === level)?.label ?? level;

export function AssessmentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const routeConfig = (location.state as { config?: SessionConfig } | null)?.config;
  const config = useMemo<SessionConfig | null>(
    () => routeConfig ?? readStorage<SessionConfig>(STORAGE_KEYS.activeConfig),
    [routeConfig],
  );

  const [sessionId] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `session-${Date.now()}`,
  );

  const [question, setQuestion] = useState<Question | null>(null);
  const [maxQuestions, setMaxQuestions] = useState(6);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [pendingNext, setPendingNext] = useState<Question | null>(null);
  const [askedIds, setAskedIds] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>('booting');
  const [error, setError] = useState<string | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ engine: Engine; message: string } | null>(null);
  const [draft, setDraft] = useState('');
  const [typedMode, setTypedMode] = useState(() => !isSpeechRecognitionSupported());
  const [hint, setHint] = useState<string | null>(null);
  const [hintStatus, setHintStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [hintError, setHintError] = useState<string | null>(null);
  const [speakEnabled, setSpeakEnabled] = useState(
    () => readStorage<boolean>(STORAGE_KEYS.voiceOutput) ?? true,
  );
  const [handsFree, setHandsFree] = useState(
    () => readStorage<boolean>(STORAGE_KEYS.handsFree) ?? true,
  );
  const [announcement, setAnnouncement] = useState('');
  const [toolbarNotice, setToolbarNotice] = useState<string | null>(null);

  const { speak, cancel: cancelSpeech, speaking, supported: synthesisSupported } =
    useSpeechSynthesis();

  const handsFreeRef = useRef(handsFree);
  handsFreeRef.current = handsFree;
  const typedModeRef = useRef(typedMode);
  typedModeRef.current = typedMode;
  const startListeningRef = useRef<() => void>(() => {});
  const actionsRef = useRef<Record<VoiceCommand, () => void>>({
    repeat: () => {},
    explain: () => {},
    hint: () => {},
    easier: () => {},
    next: () => {},
    stop: () => {},
  });
  const startedRef = useRef(false);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.voiceOutput, speakEnabled);
  }, [speakEnabled]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.handsFree, handsFree);
  }, [handsFree]);

  const applyEngine = useCallback(
    (response: { demoMode: boolean; notice?: string }) => {
      setNotice(
        response.demoMode
          ? { engine: 'demo', message: response.notice ?? DEMO_MODE_NOTICE }
          : null,
      );
    },
    [],
  );

  const handleMicError = useCallback((message: string) => {
    setSpeechError(message);
  }, []);

  const handleFinal = useCallback((chunk: string) => {
    const command = parseVoiceCommand(chunk);
    if (command) {
      actionsRef.current[command]?.();
      return;
    }
    setDraft((current) => (current ? `${current} ${chunk}` : chunk));
    setAnswerError(null);
    setHint(null);
    setHintStatus('idle');
  }, []);

  const {
    supported: srSupported,
    listening,
    interim,
    start: srStart,
    stop: srStop,
    abort: srAbort,
    clearError: srClearError,
  } = useSpeechRecognition({
    lang: config?.language ?? 'en-IN',
    onFinal: handleFinal,
    onError: handleMicError,
  });

  const speakText = useCallback(
    (text: string, onEnd?: () => void) => {
      if (!speakEnabled || !text.trim()) return;
      speak(text, { lang: config?.language ?? 'en-IN', onEnd });
    },
    [speakEnabled, speak, config?.language],
  );

  const speakQuestion = useCallback(
    (nextQuestion: Question) => {
      speakText(nextQuestion.text, () => {
        if (handsFreeRef.current && !typedModeRef.current) {
          startListeningRef.current();
        }
      });
    },
    [speakText],
  );

  const startListening = useCallback(() => {
    if (!srSupported) {
      setSpeechError(
        'Speech recognition is not supported in this browser. Type your answer instead — the rest of the assessment works the same.',
      );
      setTypedMode(true);
      return;
    }
    cancelSpeech();
    setSpeechError(null);
    setAnswerError(null);
    srStart();
  }, [srSupported, srStart, cancelSpeech]);

  startListeningRef.current = startListening;

  const loadFirstQuestion = useCallback(async () => {
    if (!config) {
      setPhase('error');
      setError('No study setup found. Choose a subject and topic to begin.');
      return;
    }

    setPhase('booting');
    setError(null);

    try {
      const response = await api.start({
        name: config.name,
        subject: config.subject,
        topic: config.topic,
        level: config.level,
        language: config.language,
        focusConcepts: config.focusConcepts,
        studentId: getStudentId(),
        sessionId,
        materialText: config.materialText,
      });
      setQuestion(response.question);
      setMaxQuestions(response.maxQuestions);
      setAskedIds([response.question.id]);
      setPhase('answering');
      applyEngine(response);
      speakQuestion(response.question);
    } catch (caught) {
      setError(messageOf(caught));
      setPhase('error');
    }
  }, [config, applyEngine, speakQuestion]);

  const loadQuestion = useCallback(
    async (mode: 'skip' | 'easier') => {
      if (!config || !question) return;

      setPhase('booting');
      setError(null);
      setHint(null);
      setHintStatus('idle');
      setEvaluation(null);
      setAnswerError(null);
      setDraft('');
      cancelSpeech();
      srAbort();

      try {
        const response = await api.nextQuestion({
          studentId: getStudentId(),
          sessionId,
          subject: config.subject,
          topic: config.topic,
          level: config.level,
          language: config.language,
          mode,
          currentDifficulty: question.difficulty,
          focusConcepts: config.focusConcepts,
          askedQuestionIds: askedIds,
          history: attempts.map(toHistoryItem),
        });

        setQuestion(response.question);
        setAskedIds((current) =>
          current.includes(response.question.id) ? current : [...current, response.question.id],
        );
        setPhase('answering');
        setToolbarNotice(null);
        applyEngine(response);
        speakQuestion(response.question);
      } catch (caught) {
        setError(messageOf(caught));
        setPhase('answering');
      }
    },
    [config, question, cancelSpeech, srAbort, askedIds, attempts, applyEngine, speakQuestion],
  );

  const requestHint = useCallback(async () => {
    if (!config || !question) return;

    setHintStatus('loading');
    setHintError(null);

    try {
      const response = await api.hint({
        studentId: getStudentId(),
        sessionId,
        subject: config.subject,
        topic: config.topic,
        level: config.level,
        language: config.language,
        question: question.text,
      });
      setHint(response.hint);
      setHintStatus('idle');
      applyEngine(response);
      speakText(response.hint);
    } catch (caught) {
      setHintStatus('error');
      setHintError(messageOf(caught));
    }
  }, [config, question, applyEngine, speakText]);

  const submitAnswer = useCallback(async () => {
    if (!config || !question) return;
    if (phase === 'evaluating' || phase === 'finishing') return;

    const answer = draft.trim();
    if (!answer) {
      setAnswerError('Say or type an answer before submitting.');
      return;
    }

    setAnswerError(null);
    setSpeechError(null);
    setHintStatus('idle');
    setPhase('evaluating');
    cancelSpeech();
    srStop();

    try {
      const response = await api.evaluate({
        name: config.name,
        studentId: getStudentId(),
        sessionId,
        subject: config.subject,
        topic: config.topic,
        level: config.level,
        language: config.language,
        question,
        transcript: answer,
        questionNumber: attempts.length + 1,
        focusConcepts: config.focusConcepts,
        askedQuestionIds: askedIds,
        history: attempts.map(toHistoryItem),
      });

      applyEngine(response);
      const result = response.evaluation;
      setEvaluation(result);

      if (result.clarificationNeeded) {
        const clarify =
          result.clarifyQuestion ?? 'I could not capture enough of that answer. Could you try again?';
        setPhase('answering');
        setDraft('');
        setToolbarNotice(clarify);
        setAnnouncement(`The tutor needs you to clarify. ${clarify}`);
        speakText(clarify, () => {
          if (handsFreeRef.current && !typedModeRef.current) startListeningRef.current();
        });
        return;
      }

      const attempt: Attempt = {
        id:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `attempt-${Date.now()}`,
        question,
        transcript: answer,
        evaluation: result,
        createdAt: new Date().toISOString(),
      };
      const nextAttempts = [...attempts, attempt];
      const isLast = nextAttempts.length >= maxQuestions;

      setAttempts(nextAttempts);
      setPendingNext(response.nextQuestion);
      setDraft('');
      setToolbarNotice(null);
      setPhase('reviewing');
      setAnnouncement(
        `Answer evaluated. ${result.feedback} Estimated score ${result.score} out of 100. ${
          isLast ? 'That was the last question.' : 'Your next question is ready.'
        }`,
      );
      speakText(
        `${result.feedback} ${result.explanation}${
          isLast
            ? ' That was the last question. Open your learning report when you are ready.'
            : ` Next question: ${response.nextQuestion.text}`
        }`,
      );
    } catch (caught) {
      setAnswerError(messageOf(caught));
      setPhase('answering');
    }
  }, [
    config,
    question,
    phase,
    draft,
    cancelSpeech,
    srStop,
    attempts,
    maxQuestions,
    applyEngine,
    askedIds,
    speakText,
  ]);

  const continueToNext = useCallback(() => {
    if (!pendingNext) return;

    cancelSpeech();
    srAbort();
    setQuestion(pendingNext);
    setAskedIds((current) =>
      current.includes(pendingNext.id) ? current : [...current, pendingNext.id],
    );
    setPendingNext(null);
    setEvaluation(null);
    setDraft('');
    setHint(null);
    setHintStatus('idle');
    setAnswerError(null);
    setToolbarNotice(null);
    setPhase('answering');
    speakQuestion(pendingNext);
  }, [pendingNext, cancelSpeech, srAbort, speakQuestion]);

  const finishSession = useCallback(async () => {
    if (!config) return;
    if (attempts.length === 0) {
      setError('Answer at least one question before generating your report.');
      return;
    }

    setPhase('finishing');
    setError(null);
    cancelSpeech();
    srAbort();

    try {
      const response = await api.report({
        name: config.name,
        studentId: getStudentId(),
        sessionId,
        subject: config.subject,
        topic: config.topic,
        level: config.level,
        language: config.language,
        history: attempts.map(toHistoryItem),
      });

      const existing = readStorage<StoredSession>(STORAGE_KEYS.session(sessionId));
      const now = new Date().toISOString();
      const record: StoredSession = {
        id: sessionId,
        config,
        attempts,
        maxQuestions,
        engine: response.report.engine,
        demoMode: response.report.demoMode,
        notice: response.report.notice,
        report: response.report,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      writeStorage(STORAGE_KEYS.session(sessionId), record);
      writeStorage(STORAGE_KEYS.lastSession, sessionId);
      navigate(`/results/${sessionId}`, { state: { report: response.report } });
    } catch (caught) {
      setError(messageOf(caught));
      setPhase('reviewing');
    }
  }, [config, attempts, maxQuestions, sessionId, cancelSpeech, srAbort, navigate]);

  useEffect(() => {
    if (!config || !question) return;

    const existing = readStorage<StoredSession>(STORAGE_KEYS.session(sessionId));
    const now = new Date().toISOString();
    const record: StoredSession = {
      id: sessionId,
      config,
      attempts,
      maxQuestions,
      engine: notice?.engine ?? existing?.engine ?? 'gemini',
      demoMode: Boolean(notice),
      notice: notice?.message,
      report: existing?.report,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    writeStorage(STORAGE_KEYS.session(sessionId), record);
    writeStorage(STORAGE_KEYS.lastSession, sessionId);
  }, [sessionId, config, question, attempts, maxQuestions, notice]);

  const loadFirstRef = useRef(loadFirstQuestion);
  loadFirstRef.current = loadFirstQuestion;

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void loadFirstRef.current();
  }, []);

  useEffect(() => {
    actionsRef.current = {
      repeat: () => {
        const text = phase === 'reviewing' ? evaluation?.explanation : question?.text;
        if (text) speakText(text);
      },
      explain: () => {
        if (evaluation) speakText(evaluation.explanation);
      },
      hint: () => {
        if (phase === 'answering') void requestHint();
      },
      easier: () => {
        if (phase === 'answering') void loadQuestion('easier');
      },
      next: () => {
        if (phase === 'answering') void loadQuestion('skip');
      },
      stop: () => {
        srStop();
        cancelSpeech();
      },
    };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (phase !== 'answering' && phase !== 'reviewing') return;

      const key = event.key.toLowerCase();

      if (key === 'm' && phase === 'answering') {
        event.preventDefault();
        if (listening) srStop();
        else startListening();
      }
      if (key === 'r') {
        event.preventDefault();
        actionsRef.current.repeat();
      }
      if (key === 'h' && phase === 'answering') {
        event.preventDefault();
        actionsRef.current.hint();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, listening, srStop, startListening]);

  const handleToggleTyped = () => {
    cancelSpeech();
    if (listening) srStop();
    setTypedMode((current) => !current);
  };

  const languageLabel =
    LANGUAGES.find((item) => item.value === config?.language)?.label ?? 'English';
  const currentNumber = Math.min(attempts.length + 1, maxQuestions);
  const isLastQuestion = attempts.length >= maxQuestions;

  if (!config) {
    return (
      <div className="mx-auto max-w-2xl py-16">
        <div className="vs-card p-8 text-center">
          <h1 className="text-2xl font-semibold">No study session yet</h1>
          <p className="mt-2 text-ink-soft">
            Choose a subject and topic first, then VoiceStudy will start the spoken assessment.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <ButtonLink to="/setup" icon={<MicIcon className="h-4 w-4" />}>
              Set up a session
            </ButtonLink>
            <ButtonLink to="/" variant="secondary">
              Back home
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="indigo">{config.subject}</Badge>
            <Badge tone="violet">{config.topic}</Badge>
            <Badge tone="neutral">{levelLabel(config.level)}</Badge>
            <Badge tone="neutral">{languageLabel}</Badge>
            {config.focusConcepts?.length ? <Badge tone="warn">Targeted revision</Badge> : null}
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Your spoken assessment
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">
            Answer in your own words. Ask for a hint, hear the question again, or type your answer at
            any point.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              cancelSpeech();
              srAbort();
            }}
            icon={<StopIcon className="h-4 w-4" />}
            disabled={!speaking && !listening}
          >
            Stop audio
          </Button>
          <ButtonLink to="/setup" variant="ghost" size="sm">
            Change topic
          </ButtonLink>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {notice && (
        <Alert tone="warn" title="Demo mode — sample evaluation">
          {notice.message}
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Something went wrong"
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  setError(null);
                  if (!question) void loadFirstQuestion();
                  else setPhase('answering');
                }}
              >
                Try again
              </Button>
              <ButtonLink to="/setup" size="sm" variant="secondary">
                Back to setup
              </ButtonLink>
            </div>
          }
        >
          {error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          {phase === 'booting' && (
            <div className="vs-card flex flex-col items-center gap-3 p-10 text-center">
              <Spinner className="h-7 w-7 text-indigo-600" />
              <p className="font-medium text-ink">Preparing your first question…</p>
              <p className="text-sm text-ink-faint">
                The tutor is tailoring it to {config.topic} at {levelLabel(config.level).toLowerCase()}.
              </p>
            </div>
          )}

          {question && (phase === 'answering' || phase === 'evaluating') && (
            <QuestionCard
              question={question}
              current={currentNumber}
              total={maxQuestions}
              onRepeat={() => speakQuestion(question)}
              onHint={() => void requestHint()}
              onEasier={() => void loadQuestion('easier')}
              hint={hint}
              hintStatus={hintStatus}
              hintError={hintError}
            />
          )}

          {(phase === 'reviewing' || phase === 'finishing') && evaluation && question && (
            <>
              <EvaluationCard
                evaluation={evaluation}
                isLast={isLastQuestion}
                onContinue={continueToNext}
                onFinish={() => void finishSession()}
                onFinishEarly={() => void finishSession()}
                canFinishEarly={attempts.length > 0}
                onRepeatExplanation={() => speakText(evaluation.explanation)}
                onStopSpeaking={cancelSpeech}
                speaking={speaking}
                busy={phase === 'finishing'}
              />

              <details className="vs-card p-5 text-sm">
                <summary className="cursor-pointer font-semibold text-ink">
                  Your question and answer transcript
                </summary>
                <div className="mt-3 space-y-2 text-ink-soft">
                  <p>
                    <span className="font-semibold text-ink">Question: </span>
                    {question.text}
                  </p>
                  <p>
                    <span className="font-semibold text-ink">Your answer: </span>
                    {attempts[attempts.length - 1]?.transcript}
                  </p>
                </div>
              </details>
            </>
          )}

          {question && (phase === 'answering' || phase === 'evaluating') && (
            <>
              <section className="vs-card p-6" aria-labelledby="voice-heading">
                <h2 id="voice-heading" className="sr-only">
                  Answer by voice
                </h2>
                <MicButton
                  listening={listening}
                  disabled={phase !== 'answering' || typedMode}
                  onClick={() => {
                    if (listening) srStop();
                    else startListening();
                  }}
                  hintText={
                    typedMode
                      ? 'Typing mode is on — switch back to the microphone any time.'
                      : speaking
                        ? 'The tutor is speaking. Tap the microphone to interrupt and answer.'
                        : 'Tap the microphone, or press M, to answer'
                  }
                />

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm">
                  {speaking && (
                    <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-800">
                      <Waveform active bars={4} className="text-indigo-600" />
                      Tutor is speaking
                      <button
                        type="button"
                        onClick={cancelSpeech}
                        className="rounded-full p-1 hover:bg-indigo-100"
                        aria-label="Stop the tutor voice"
                      >
                        <StopIcon className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  )}
                  {!synthesisSupported && (
                    <span className="text-xs text-ink-faint">
                      This browser cannot speak responses; feedback is shown as text.
                    </span>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setTypedMode((current) => !current)}
                    icon={typedMode ? <MicIcon className="h-4 w-4" /> : <TypeIcon className="h-4 w-4" />}
                  >
                    {typedMode ? 'Answer with voice' : 'Answer by typing'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void loadQuestion('skip')}
                    disabled={phase !== 'answering'}
                    icon={<SkipIcon className="h-4 w-4" />}
                  >
                    Skip question
                  </Button>
                </div>
              </section>

              {toolbarNotice && (
                <Alert tone="info" title="The tutor needs a clarification">
                  {toolbarNotice}
                </Alert>
              )}

              <TranscriptPanel
                draft={draft}
                interim={interim}
                listening={listening}
                typedMode={typedMode}
                supported={srSupported}
                submitting={phase === 'evaluating'}
                answerError={answerError}
                speechError={speechError}
                onDraftChange={(value) => {
                  setDraft(value);
                  setAnswerError(null);
                }}
                onSubmit={() => void submitAnswer()}
                onClear={() => {
                  setDraft('');
                  setAnswerError(null);
                }}
                onToggleTyped={handleToggleTyped}
                onDismissSpeechError={() => {
                  setSpeechError(null);
                  srClearError();
                }}
                onStopListening={() => srStop()}
              />
            </>
          )}

          {phase === 'finishing' && (
            <div className="vs-card flex items-center gap-3 p-6">
              <Spinner className="h-5 w-5 text-indigo-600" />
              <p className="font-medium text-ink">
                Building your topic-wise learning report…
              </p>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <SessionProgress answered={attempts.length} total={maxQuestions} />

          <div className="vs-card p-5">
            <h2 className="text-sm font-semibold text-ink">Session settings</h2>
            <div className="mt-3 space-y-3 text-sm">
              <label className="flex items-start justify-between gap-3">
                <span>
                  <span className="block font-medium text-ink">Speak responses aloud</span>
                  <span className="block text-xs text-ink-faint">
                    Questions, feedback and explanations use text-to-speech.
                  </span>
                </span>
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-indigo-600"
                  checked={speakEnabled && synthesisSupported}
                  disabled={!synthesisSupported}
                  onChange={(event) => {
                    setSpeakEnabled(event.target.checked);
                    if (!event.target.checked) cancelSpeech();
                  }}
                />
              </label>
              <label className="flex items-start justify-between gap-3">
                <span>
                  <span className="block font-medium text-ink">Hands-free mode</span>
                  <span className="block text-xs text-ink-faint">
                    Start listening automatically when a question finishes.
                  </span>
                </span>
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-indigo-600"
                  checked={handsFree}
                  onChange={(event) => setHandsFree(event.target.checked)}
                />
              </label>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-faint">
              Speech recognition accuracy varies by browser and accent. Always check the transcript
              before submitting.
            </p>
          </div>

          <div className="vs-card p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <AccessibilityIcon className="h-4 w-4 text-indigo-600" />
              Keyboard &amp; screen reader
            </h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-soft">
              <li>
                <kbd className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-800">M</kbd>{' '}
                start or stop the microphone
              </li>
              <li>
                <kbd className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-800">R</kbd>{' '}
                repeat the question or explanation
              </li>
              <li>
                <kbd className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-800">H</kbd>{' '}
                hear a hint
              </li>
              <li>Tab moves through every control; all buttons have spoken labels.</li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => question && speakQuestion(question)}
                disabled={!question || !synthesisSupported}
                icon={<SpeakerIcon className="h-4 w-4" />}
              >
                Read question
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void requestHint()}
                disabled={phase !== 'answering'}
                icon={<HintIcon className="h-4 w-4" />}
              >
                Hint
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => question && speakText(question.text)}
                disabled={!question}
                icon={<RepeatIcon className="h-4 w-4" />}
              >
                Repeat
              </Button>
            </div>
          </div>

          {attempts.length > 0 && (
            <div className="vs-card p-5">
              <h2 className="text-sm font-semibold text-ink">Answers so far</h2>
              <ol className="mt-3 space-y-2">
                {attempts.map((attempt, index) => (
                  <li
                    key={attempt.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-lavender-50 px-3 py-2 text-xs"
                  >
                    <span className="truncate text-ink-soft">
                      Q{index + 1} · {attempt.question.conceptTags[0] ?? 'Concept'}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-indigo-800">
                      {attempt.evaluation.score}/100
                    </span>
                  </li>
                ))}
              </ol>
              <Button
                variant="ghost"
                size="sm"
                className="mt-3"
                onClick={() => void finishSession()}
                disabled={phase === 'finishing'}
              >
                Finish and get report
              </Button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

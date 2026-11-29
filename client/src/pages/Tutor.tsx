import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { MicIcon, RepeatIcon, SpeakerIcon, StopIcon } from '../components/ui/icons';
import { LANGUAGES, LEVELS, STORAGE_KEYS } from '../constants';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { api } from '../services/api';
import type { Language, Level, SessionConfig, TutorResponse } from '../types';
import { readStorage, writeStorage } from '../utils/storage';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'The tutor could not answer. Please try again.';

export function TutorPage() {
  const navigate = useNavigate();
  const existing = useMemo(() => readStorage<SessionConfig>(STORAGE_KEYS.setup), []);
  const [subject, setSubject] = useState(existing?.subject ?? '');
  const [topic, setTopic] = useState(existing?.topic ?? '');
  const [level, setLevel] = useState<Level>(existing?.level ?? 'undergraduate');
  const [language, setLanguage] = useState<Language>(existing?.language ?? 'en-IN');
  const [materialText, setMaterialText] = useState(existing?.materialText ?? '');
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState<TutorResponse | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const { speak, cancel, speaking, supported } = useSpeechSynthesis();

  const ask = async () => {
    if (subject.trim().length < 2 || topic.trim().length < 2) {
      setError('Add a subject and topic so the tutor knows the context.');
      return;
    }
    if (question.trim().length < 3) {
      setError('Type a doubt first.');
      return;
    }

    setStatus('loading');
    setError(null);
    cancel();

    try {
      const result = await api.tutor({
        subject: subject.trim(),
        topic: topic.trim(),
        level,
        language,
        question: question.trim(),
        materialText: materialText.trim() || undefined,
      });
      setResponse(result);
      setStatus('idle');
      if (supported) speak(result.answer, { lang: language });
      writeStorage(STORAGE_KEYS.setup, {
        subject: subject.trim(),
        topic: topic.trim(),
        level,
        language,
        materialText: materialText.trim() || undefined,
      } satisfies SessionConfig);
    } catch (caught) {
      setError(messageOf(caught));
      setStatus('error');
    }
  };

  const testMe = () => {
    if (subject.trim().length < 2 || topic.trim().length < 2) {
      setError('Add a subject and topic before starting an assessment.');
      return;
    }
    const config: SessionConfig = {
      subject: subject.trim(),
      topic: topic.trim(),
      level,
      language,
      materialText: materialText.trim() || undefined,
    };
    writeStorage(STORAGE_KEYS.setup, config);
    writeStorage(STORAGE_KEYS.activeConfig, config);
    navigate('/setup', { state: { config } });
  };

  return (
    <div className="space-y-6 py-4">
      <div>
        <Badge tone="violet">Voice tutor</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Ask, listen, then explain it back
        </h1>
        <p className="mt-2 max-w-2xl text-ink-soft">
          The tutor answers aloud in your chosen language. Paste your notes to keep the explanation
          grounded in what you actually studied.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <form
          className="vs-card space-y-5 p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void ask();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tutor-subject" className="vs-label">
                Subject
              </label>
              <input
                id="tutor-subject"
                className="vs-input"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="e.g. Economics"
              />
            </div>
            <div>
              <label htmlFor="tutor-topic" className="vs-label">
                Topic
              </label>
              <input
                id="tutor-topic"
                className="vs-input"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="e.g. Demand and supply"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tutor-level" className="vs-label">
                Explain at my level
              </label>
              <select
                id="tutor-level"
                className="vs-input"
                value={level}
                onChange={(event) => setLevel(event.target.value as Level)}
              >
                {LEVELS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tutor-language" className="vs-label">
                Language
              </label>
              <select
                id="tutor-language"
                className="vs-input"
                value={language}
                onChange={(event) => setLanguage(event.target.value as Language)}
              >
                {LANGUAGES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label} — {item.native}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tutor-material" className="vs-label">
              Study material <span className="font-normal text-ink-faint">(optional)</span>
            </label>
            <textarea
              id="tutor-material"
              className="vs-input min-h-[110px] resize-y"
              rows={4}
              value={materialText}
              onChange={(event) => setMaterialText(event.target.value.slice(0, 20_000))}
              placeholder="Paste notes or a textbook paragraph. The tutor will quote and use this source."
            />
            <p className="mt-1 text-right text-xs text-ink-faint">
              {materialText.length.toLocaleString('en-IN')} / 20,000
            </p>
          </div>

          <div>
            <label htmlFor="tutor-question" className="vs-label">
              Your doubt
            </label>
            <textarea
              id="tutor-question"
              className="vs-input min-h-[90px] resize-y"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="e.g. Why does demand fall when price rises?"
            />
          </div>

          {error && <Alert tone="error">{error}</Alert>}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={status === 'loading'} icon={<MicIcon className="h-4 w-4" />}>
              {status === 'loading' ? 'Thinking…' : 'Explain aloud'}
            </Button>
            <Button type="button" variant="secondary" onClick={testMe}>
              Test me on this
            </Button>
          </div>
        </form>

        <section className="vs-card flex flex-col p-6" aria-live="polite" aria-busy={status === 'loading'}>
          <h2 className="text-lg font-semibold">Tutor response</h2>
          {status === 'loading' ? (
            <div className="mt-6 flex items-center gap-3 text-sm text-ink-soft">
              <Spinner className="h-5 w-5 text-indigo-600" /> Preparing an explanation…
            </div>
          ) : response ? (
            <>
              <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-soft">
                {response.answer}
              </p>
              {response.sourceExcerpt && (
                <blockquote className="mt-4 rounded-xl border-l-4 border-indigo-300 bg-indigo-50/60 p-3 text-xs leading-relaxed text-indigo-900">
                  <span className="font-semibold">From your material: </span>
                  {response.sourceExcerpt}
                </blockquote>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {supported && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      speaking ? cancel() : speak(response.answer, { lang: language })
                    }
                    icon={speaking ? <StopIcon className="h-4 w-4" /> : <SpeakerIcon className="h-4 w-4" />}
                  >
                    {speaking ? 'Stop' : 'Replay aloud'}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setQuestion('Can you explain that again more simply, with a different example?')}
                  icon={<RepeatIcon className="h-4 w-4" />}
                >
                  Ask for simpler
                </Button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <Badge tone={response.demoMode ? 'warn' : 'success'}>
                  {response.demoMode ? 'Demo mode' : 'Gemini AI'}
                </Badge>
                {response.usedMaterial && <Badge tone="indigo">Grounded in your material</Badge>}
              </div>
              {response.demoMode && response.notice && (
                <p className="mt-3 text-xs leading-relaxed text-ink-faint">{response.notice}</p>
              )}
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-faint">
              Ask a doubt and the explanation will appear here and be read aloud. If speech is not
              available, the full answer stays on screen.
            </p>
          )}

          <div className="mt-auto pt-6">
            <ButtonLink to="/dashboard" variant="ghost" size="sm">
              Back to dashboard
            </ButtonLink>
          </div>
        </section>
      </div>
    </div>
  );
}

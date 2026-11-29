import { useMemo, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { CloseIcon, MicIcon, ShieldIcon, SpeakerIcon } from '../components/ui/icons';
import { LANGUAGES, LEVELS, STORAGE_KEYS, SUBJECTS } from '../constants';
import { isSpeechRecognitionSupported } from '../hooks/useSpeechRecognition';
import type { Language, Level, SessionConfig } from '../types';
import { readStorage, writeStorage } from '../utils/storage';

const isLevel = (value: string | null): value is Level =>
  value === 'school' || value === 'undergraduate' || value === 'postgraduate' || value === 'competitive';

const isLanguage = (value: string | null): value is Language =>
  value === 'en-IN' || value === 'hi-IN' || value === 'kn-IN';

export function SetupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const routeState = location.state as { config?: SessionConfig; focusConcepts?: string[] } | null;
  const stored = useMemo(() => readStorage<SessionConfig>(STORAGE_KEYS.setup), []);
  const initial = routeState?.config ?? stored;

  const [name, setName] = useState(initial?.name ?? '');
  const [subject, setSubject] = useState(params.get('subject') ?? initial?.subject ?? '');
  const [topic, setTopic] = useState(params.get('topic') ?? initial?.topic ?? '');
  const [materialText, setMaterialText] = useState(initial?.materialText ?? '');
  const [level, setLevel] = useState<Level>(
    isLevel(params.get('level')) ? (params.get('level') as Level) : initial?.level ?? 'undergraduate',
  );
  const [language, setLanguage] = useState<Language>(
    isLanguage(params.get('language')) ? (params.get('language') as Language) : initial?.language ?? 'en-IN',
  );
  const [focusConcepts, setFocusConcepts] = useState<string[]>(() => {
    const fromQuery = params.get('focus');
    if (fromQuery) return fromQuery.split(',').map((item) => item.trim()).filter(Boolean);
    if (routeState?.focusConcepts?.length) return routeState.focusConcepts;
    return initial?.focusConcepts ?? [];
  });
  // Focus concepts belong to the subject that produced the report; changing subject drops them.
  const [focusSubject] = useState(() => (initial?.subject ?? '').trim().toLowerCase());
  const [error, setError] = useState<string | null>(null);

  const recognitionSupported = useMemo(isSpeechRecognitionSupported, []);
  const synthesisSupported = useMemo(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    [],
  );

  const selectedSubject = SUBJECTS.find(
    (item) => item.value.toLowerCase() === subject.trim().toLowerCase(),
  );

  const handleSubjectChange = (value: string) => {
    setSubject(value);
    if (
      focusConcepts.length > 0 &&
      value.trim().toLowerCase() !== focusSubject
    ) {
      setFocusConcepts([]);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanSubject = subject.trim().replace(/\s+/g, ' ');
    const cleanTopic = topic.trim().replace(/\s+/g, ' ');
    const cleanMaterial = materialText.trim();

    if (cleanSubject.length < 2) {
      setError('Enter the subject you are studying, for example Physics or Economics.');
      return;
    }

    if (cleanTopic.length < 2) {
      setError('Enter the topic you studied, for example "Projectile motion" or "Demand and supply".');
      return;
    }

    const config: SessionConfig = {
      name: name.trim() || undefined,
      subject: cleanSubject,
      topic: cleanTopic,
      level,
      language,
      focusConcepts: focusConcepts.length > 0 ? focusConcepts : undefined,
      materialText: cleanMaterial ? cleanMaterial : undefined,
    };

    setError(null);
    writeStorage(STORAGE_KEYS.setup, config);
    writeStorage(STORAGE_KEYS.activeConfig, config);
    navigate('/assess', { state: { config } });
  };

  return (
    <div className="grid gap-6 py-4 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
      <div>
        <Badge tone="violet">Study setup</Badge>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          What did you just study?
        </h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
          We will build a short spoken assessment around your topic. Answer in your own words — the
          tutor is looking for understanding, not memorised definitions.
        </p>

        <form onSubmit={handleSubmit} className="vs-card mt-6 space-y-6 p-5 sm:p-7" noValidate>
          <div>
            <label htmlFor="student-name" className="vs-label">
              Your name <span className="font-normal text-ink-faint">(optional)</span>
            </label>
            <input
              id="student-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              autoComplete="name"
              placeholder="For your report, e.g. Asha"
              className="vs-input"
            />
          </div>

          <div>
            <label htmlFor="subject" className="vs-label">
              Subject
            </label>
            <input
              id="subject"
              type="text"
              value={subject}
              onChange={(event) => handleSubjectChange(event.target.value)}
              maxLength={80}
              placeholder="e.g. Physics, Economics, Database Management Systems"
              list="subject-suggestions"
              autoComplete="off"
              aria-describedby="subject-help"
              className="vs-input"
            />
            <datalist id="subject-suggestions">
              {SUBJECTS.map((item) => (
                <option key={item.value} value={item.value} />
              ))}
            </datalist>
            <p id="subject-help" className="mt-1.5 text-xs text-ink-faint">
              Type any subject you study — VoiceStudy adapts to it. The suggestion list is only a
              shortcut.
            </p>
          </div>

          <div>
            <label htmlFor="topic" className="vs-label">
              Topic you studied
            </label>
            <input
              id="topic"
              type="text"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={120}
              placeholder="e.g. Projectile motion, Demand and supply, Normalization"
              aria-describedby="topic-help"
              className="vs-input"
              autoComplete="off"
            />
            <p id="topic-help" className="mt-1.5 text-xs text-ink-faint">
              Be specific: “Projectile motion” works better than “Physics”.
            </p>
            {selectedSubject ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedSubject.topics.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setTopic(item)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      topic === item
                        ? 'border-indigo-400 bg-indigo-600 text-white'
                        : 'border-indigo-100 bg-indigo-50/70 text-indigo-700 hover:border-indigo-300'
                    }`}
                    aria-pressed={topic === item}
                  >
                    {item}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-indigo-50/60 px-3 py-2 text-xs leading-relaxed text-indigo-800">
                Any subject and any topic work. Type what you studied — for example “Projectile
                motion”, “Demand and supply” or “Photosynthesis”.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="material" className="vs-label">
              Study material <span className="font-normal text-ink-faint">(optional)</span>
            </label>
            <textarea
              id="material"
              value={materialText}
              onChange={(event) => setMaterialText(event.target.value.slice(0, 20_000))}
              rows={4}
              placeholder="Paste your notes, a textbook paragraph or a summary. Questions and explanations will prefer this material."
              aria-describedby="material-help"
              className="vs-input min-h-[108px] resize-y"
            />
            <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-ink-faint">
              <p id="material-help">
                Pasted text only for now. If Gemini is configured it grounds questions and tutoring in
                this material; demo mode quotes it directly.
              </p>
              <span>{materialText.length.toLocaleString('en-IN')} / 20,000</span>
            </div>
          </div>

          <fieldset>
            <legend className="vs-label">Academic level</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {LEVELS.map((item) => (
                <label
                  key={item.value}
                  className="flex cursor-pointer items-start gap-3 rounded-2xl border border-indigo-100 bg-white p-3 text-sm transition hover:border-indigo-300 has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50/70 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-indigo-500/20"
                >
                  <input
                    type="radio"
                    name="level"
                    value={item.value}
                    checked={level === item.value}
                    onChange={() => setLevel(item.value)}
                    className="mt-0.5 h-4 w-4 accent-indigo-600"
                  />
                  <span>
                    <span className="block font-semibold text-ink">{item.label}</span>
                    <span className="mt-0.5 block text-xs text-ink-faint">{item.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="language" className="vs-label">
              Language for questions and feedback
            </label>
            <select
              id="language"
              value={language}
              onChange={(event) => setLanguage(event.target.value as Language)}
              className="vs-input"
              aria-describedby="language-help"
            >
              {LANGUAGES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label} — {item.native}
                </option>
              ))}
            </select>
            <p id="language-help" className="mt-1.5 text-xs text-ink-faint">
              Speech recognition for Hindi and Kannada depends on your browser. You can always type
              instead.
            </p>
          </div>

          {focusConcepts.length > 0 && (
            <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
              <p className="text-sm font-semibold text-violet-900">Targeted revision session</p>
              <p className="mt-1 text-xs text-violet-800">
                Questions will prioritise these weak concepts from your last report.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {focusConcepts.map((concept) => (
                  <li key={concept}>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-1 text-xs font-semibold text-violet-800">
                      {concept}
                      <button
                        type="button"
                        onClick={() =>
                          setFocusConcepts((current) => current.filter((item) => item !== concept))
                        }
                        className="rounded-full p-0.5 hover:bg-violet-100"
                        aria-label={`Remove focus concept ${concept}`}
                      >
                        <CloseIcon className="h-3 w-3" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <Alert tone="error" title="Check your setup">
              {error}
            </Alert>
          )}

          <div className="flex flex-col gap-3 border-t border-indigo-100 pt-5 sm:flex-row sm:items-center">
            <Button type="submit" size="lg" icon={<MicIcon className="h-5 w-5" />}>
              Start voice assessment
            </Button>
            <p className="text-xs text-ink-faint">
              6 questions · about 8 minutes · microphone optional
            </p>
          </div>
        </form>
      </div>

      <aside className="space-y-4">
        <div className="vs-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Before you begin</h2>
          <ul className="mt-4 space-y-4 text-sm">
            <li className="flex gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                <MicIcon className="h-4 w-4" />
              </span>
              <span>
                <span className="block font-semibold text-ink">
                  {recognitionSupported ? 'Microphone ready' : 'Microphone not supported'}
                </span>
                <span className="mt-0.5 block text-ink-faint">
                  {recognitionSupported
                    ? 'Your browser supports Web Speech recognition. Permission is requested when you first tap the microphone.'
                    : 'This browser cannot recognise speech. Typed answers fully work — try Chrome or Edge for voice.'}
                </span>
              </span>
            </li>
            <li className="flex gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                <SpeakerIcon className="h-4 w-4" />
              </span>
              <span>
                <span className="block font-semibold text-ink">
                  {synthesisSupported ? 'Spoken feedback available' : 'Text-only feedback'}
                </span>
                <span className="mt-0.5 block text-ink-faint">
                  {synthesisSupported
                    ? 'Questions and explanations are read aloud, and you can interrupt or repeat them.'
                    : 'Your browser cannot speak responses. All feedback is still shown as text.'}
                </span>
              </span>
            </li>
            <li className="flex gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                <ShieldIcon className="h-4 w-4" />
              </span>
              <span>
                <span className="block font-semibold text-ink">Private by default</span>
                <span className="mt-0.5 block text-ink-faint">
                  Your session is stored only in this browser&apos;s local storage. The API key stays
                  on the server.
                </span>
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-3xl border border-indigo-100 bg-white/70 p-5 text-sm leading-relaxed text-ink-soft">
          <p className="font-semibold text-ink">How the assessment adapts</p>
          <p className="mt-2">
            Each answer is scored for conceptual correctness. Strong answers unlock harder questions;
            weak or incomplete answers lead to simpler follow-ups on the same concept.
          </p>
          <p className="mt-3 text-xs text-ink-faint">
            Scores are AI-estimated learning indicators, not formal examination grades.
          </p>
        </div>
      </aside>
    </div>
  );
}

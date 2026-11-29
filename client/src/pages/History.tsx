import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { api } from '../services/api';
import { STORAGE_KEYS } from '../constants';
import type { SessionSummary } from '../types';
import { formatDateTime } from '../utils/format';
import { readStorage, writeStorage } from '../utils/storage';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Could not load study history.';

export function HistoryPage() {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState<string | null>(null);
  const [voiceOutput, setVoiceOutput] = useState(
    () => readStorage<boolean>(STORAGE_KEYS.voiceOutput) ?? true,
  );
  const [handsFree, setHandsFree] = useState(
    () => readStorage<boolean>(STORAGE_KEYS.handsFree) ?? true,
  );

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [history, dashboard] = await Promise.all([api.history(50), api.dashboard()]);
      setSessions(history.sessions);
      setSavedName(dashboard.student.name);
      setName((current) => current || dashboard.student.name || '');
      setStatus('ready');
    } catch (caught) {
      setError(messageOf(caught));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveProfile = async () => {
    try {
      await api.updateProfile(name.trim());
      setSavedName(name.trim() || null);
    } catch (caught) {
      setError(messageOf(caught));
    }
  };

  if (status === 'loading') {
    return (
      <div className="vs-card mx-auto mt-10 flex max-w-xl items-center justify-center gap-3 p-10">
        <Spinner className="h-6 w-6 text-indigo-600" />
        <p className="font-medium">Loading study history…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="violet">Study history &amp; settings</Badge>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Your learning record
          </h1>
          <p className="mt-2 max-w-2xl text-ink-soft">
            Sessions and concept mastery are stored in the VoiceStudy database for this browser
            profile. Clearing browser data creates a new profile.
          </p>
        </div>
        <ButtonLink to="/dashboard" variant="secondary">
          Back to dashboard
        </ButtonLink>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <section className="vs-card p-6" aria-labelledby="history-heading">
          <h2 id="history-heading" className="text-xl font-semibold">
            All sessions
          </h2>
          {sessions.length === 0 ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-ink-faint">No sessions yet on this profile.</p>
              <ButtonLink to="/setup" size="sm">
                Start your first assessment
              </ButtonLink>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <caption className="sr-only">Assessment sessions for this student profile</caption>
                <thead>
                  <tr className="border-b border-indigo-100 text-xs uppercase tracking-wide text-ink-faint">
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      Topic
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      Started
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      Answered
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      Understanding
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <tr key={session.id} className="border-b border-indigo-50">
                      <td className="py-3 pr-3">
                        <Link
                          to={`/topics/${session.topic_id}`}
                          className="font-medium text-ink hover:text-indigo-700 hover:underline"
                        >
                          {session.topic}
                        </Link>
                        <p className="text-xs text-ink-faint">{session.subject}</p>
                      </td>
                      <td className="py-3 pr-3 text-ink-soft">{formatDateTime(session.started_at)}</td>
                      <td className="py-3 pr-3 tabular-nums text-ink-soft">
                        {session.questions_answered}
                      </td>
                      <td className="py-3 pr-3">
                        {session.overall_score === null ? (
                          <Badge tone="neutral">In progress</Badge>
                        ) : (
                          <Badge tone={session.overall_score >= 70 ? 'success' : 'warn'}>
                            {session.overall_score}%
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {session.overall_score !== null && (
                          <Link
                            to={`/results/${session.id}`}
                            className="font-semibold text-indigo-700 hover:underline"
                          >
                            Report
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="vs-card p-6" aria-labelledby="settings-heading">
          <h2 id="settings-heading" className="text-xl font-semibold">
            Profile &amp; voice settings
          </h2>

          <div className="mt-4">
            <label htmlFor="profile-name" className="vs-label">
              Name used in reports <span className="font-normal text-ink-faint">(optional)</span>
            </label>
            <div className="flex gap-2">
              <input
                id="profile-name"
                className="vs-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                placeholder="e.g. Asha"
              />
              <Button variant="secondary" onClick={() => void saveProfile()}>
                Save
              </Button>
            </div>
            {savedName && <p className="mt-1 text-xs text-ink-faint">Saved as {savedName}.</p>}
          </div>

          <div className="mt-6 space-y-4">
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={voiceOutput}
                onChange={(event) => {
                  setVoiceOutput(event.target.checked);
                  writeStorage(STORAGE_KEYS.voiceOutput, event.target.checked);
                }}
                className="mt-0.5 h-4 w-4 accent-indigo-600"
              />
              <span>
                <span className="block font-semibold text-ink">Speak questions and feedback</span>
                <span className="text-xs text-ink-faint">
                  Uses your browser&apos;s text-to-speech; text stays on screen.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={handsFree}
                onChange={(event) => {
                  setHandsFree(event.target.checked);
                  writeStorage(STORAGE_KEYS.handsFree, event.target.checked);
                }}
                className="mt-0.5 h-4 w-4 accent-indigo-600"
              />
              <span>
                <span className="block font-semibold text-ink">Hands-free listening</span>
                <span className="text-xs text-ink-faint">
                  Start the microphone when a question finishes (microphone permission still applies).
                </span>
              </span>
            </label>
          </div>

          <p className="mt-6 rounded-xl bg-lavender-50 p-3 text-xs leading-relaxed text-ink-faint">
            This MVP uses an anonymous device profile, not a login. Anyone using this browser can see
            its history. Do not paste sensitive personal information into study notes.
          </p>
        </section>
      </div>
    </div>
  );
}

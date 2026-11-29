import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { CheckIcon, CloseIcon, StopIcon, TypeIcon } from '../ui/icons';
import { Waveform } from '../voice/MicButton';

interface TranscriptPanelProps {
  draft: string;
  interim: string;
  listening: boolean;
  typedMode: boolean;
  supported: boolean;
  submitting: boolean;
  answerError: string | null;
  speechError: string | null;
  onDraftChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  onToggleTyped: () => void;
  onDismissSpeechError: () => void;
  onStopListening: () => void;
}

export function TranscriptPanel({
  draft,
  interim,
  listening,
  typedMode,
  supported,
  submitting,
  answerError,
  speechError,
  onDraftChange,
  onSubmit,
  onClear,
  onToggleTyped,
  onDismissSpeechError,
  onStopListening,
}: TranscriptPanelProps) {
  const canSubmit = draft.trim().length > 0 && !submitting;

  return (
    <section className="vs-card p-5 sm:p-6" aria-labelledby="answer-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="answer-heading" className="text-lg font-semibold text-ink">
            Your answer
          </h2>
          <p className="mt-0.5 text-sm text-ink-faint">
            {typedMode
              ? 'Typing mode is on — everything else works the same.'
              : 'Speak your answer, check the transcript, then submit.'}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={onToggleTyped}
          icon={<TypeIcon className="h-4 w-4" />}
          aria-pressed={typedMode}
        >
          {typedMode ? 'Use microphone' : 'Type instead'}
        </Button>
      </div>

      {!supported && (
        <Alert tone="warn" title="Speech recognition is not available in this browser" className="mt-4">
          You can still complete the full assessment by typing your answers. Chrome and Edge on
          desktop offer the best speech recognition support.
        </Alert>
      )}

      {speechError && (
        <Alert
          tone="error"
          title="Microphone notice"
          className="mt-4"
          action={
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={onDismissSpeechError} icon={<CloseIcon className="h-3.5 w-3.5" />}>
                Dismiss
              </Button>
              {!typedMode && (
                <Button size="sm" onClick={onToggleTyped} icon={<TypeIcon className="h-4 w-4" />}>
                  Type my answer instead
                </Button>
              )}
            </div>
          }
        >
          {speechError}
        </Alert>
      )}

      <div className="mt-4">
        {typedMode ? (
          <>
            <label htmlFor="typed-answer" className="vs-label">
              Type your answer
            </label>
            <textarea
              id="typed-answer"
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              rows={5}
              placeholder="Explain the idea in your own words — a definition, a reason and an example works well."
              className="vs-input min-h-[132px] resize-y"
              aria-describedby="answer-help"
            />
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-medium text-ink-soft" aria-live="polite">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${listening ? 'bg-emerald-500' : 'bg-slate-300'}`}
                />
                {listening ? 'Listening now' : 'Microphone is off'}
              </p>
              {listening && <Waveform active bars={6} className="text-indigo-600" />}
            </div>
            <div
              className="mt-2 min-h-[132px] rounded-2xl border border-indigo-100 bg-lavender-50/60 p-4 text-[15px] leading-relaxed"
              role="region"
              aria-label="Speech transcript"
            >
              {draft || interim ? (
                <p className="text-ink">
                  {draft}
                  {interim && (
                    <span className="text-ink-faint">
                      {draft ? ' ' : ''}
                      {interim}
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-ink-faint">
                  Your spoken answer appears here. Press the microphone above and speak in{' '}
                  {listening ? 'your selected language' : 'short sentences'}.
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {answerError && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">
          {answerError}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          onClick={onSubmit}
          disabled={!canSubmit}
          loading={submitting}
          icon={<CheckIcon className="h-4 w-4" />}
        >
          Submit answer
        </Button>
        <Button variant="secondary" onClick={onClear} disabled={!draft && !interim}>
          Clear
        </Button>
        {listening && (
          <Button variant="secondary" onClick={onStopListening} icon={<StopIcon className="h-4 w-4" />}>
            Stop listening
          </Button>
        )}
      </div>

      <p id="answer-help" className="mt-3 text-xs leading-relaxed text-ink-faint">
        Speech-to-text can mishear technical words. Check the transcript before submitting. If you
        are unsure what was recognised, switch to typing and edit the text.
      </p>
    </section>
  );
}

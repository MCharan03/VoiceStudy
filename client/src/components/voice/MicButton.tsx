import { cn } from '../../utils/cn';
import { MicIcon, StopIcon } from '../ui/icons';

export function Waveform({ active, bars = 5, className }: { active: boolean; bars?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex items-end justify-center gap-1', className)}
    >
      {Array.from({ length: bars }).map((_, index) => (
        <span
          key={index}
          className={cn(
            'w-1.5 rounded-full bg-current transition-transform',
            active ? 'animate-wave' : 'opacity-50',
          )}
          style={{
            height: `${10 + ((index * 7) % 18)}px`,
            animationDelay: `${index * 110}ms`,
          }}
        />
      ))}
    </span>
  );
}

interface MicButtonProps {
  listening: boolean;
  disabled?: boolean;
  onClick: () => void;
  hintText?: string;
}

export function MicButton({ listening, disabled, onClick, hintText }: MicButtonProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex items-center justify-center">
        {listening && (
          <>
            <span
              aria-hidden="true"
              className="absolute h-40 w-40 animate-pulseRing rounded-full bg-indigo-400/30"
            />
            <span
              aria-hidden="true"
              className="absolute h-40 w-40 animate-pulseRing rounded-full bg-violet-400/25"
              style={{ animationDelay: '1.1s' }}
            />
          </>
        )}
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-pressed={listening}
          aria-label={
            listening
              ? 'Stop listening. Your spoken answer is kept in the transcript.'
              : 'Start answering with your voice'
          }
          className={cn(
            'relative z-10 grid h-32 w-32 place-items-center rounded-full border-4 transition duration-200 sm:h-36 sm:w-36',
            'focus-visible:outline-offset-8 disabled:cursor-not-allowed disabled:opacity-50',
            listening
              ? 'border-white bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-mic'
              : 'border-white bg-white text-indigo-700 shadow-mic hover:-translate-y-0.5 hover:text-indigo-900',
          )}
        >
          {listening ? (
            <span className="flex flex-col items-center gap-2">
              <Waveform active bars={5} className="text-white" />
              <StopIcon className="h-6 w-6" />
            </span>
          ) : (
            <span className="flex flex-col items-center gap-2">
              <MicIcon className="h-9 w-9" strokeWidth={1.6} />
              <span className="text-xs font-semibold uppercase tracking-[0.14em]">Speak</span>
            </span>
          )}
        </button>
      </div>
      <p className="max-w-xs text-center text-sm font-medium text-ink-soft" aria-live="polite">
        {listening ? 'Listening… speak naturally, then press stop.' : hintText ?? 'Tap the microphone to answer'}
      </p>
    </div>
  );
}

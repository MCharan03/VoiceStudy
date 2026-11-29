import type { ReactNode } from 'react';
import { SAMPLE_TOPIC } from '../constants';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { ButtonLink, buttonClasses } from '../components/ui/Button';
import {
  AccessibilityIcon,
  ArrowRightIcon,
  ChartIcon,
  CheckIcon,
  MicIcon,
  PulseIcon,
  SparklesIcon,
  SpeakerIcon,
} from '../components/ui/icons';
import { Waveform } from '../components/voice/MicButton';

const sampleHref = `/setup?subject=${encodeURIComponent(SAMPLE_TOPIC.subject)}&topic=${encodeURIComponent(
  SAMPLE_TOPIC.topic,
)}&level=${SAMPLE_TOPIC.level}&language=${SAMPLE_TOPIC.language}`;

function FeatureCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="vs-card h-full p-6">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-700">
        {icon}
      </span>
      <h3 className="mt-4 text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">{children}</p>
    </div>
  );
}

function StepCard({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return (
    <li className="relative rounded-3xl border border-indigo-100 bg-white/70 p-6">
      <span className="font-display text-sm font-semibold text-indigo-500">{number}</span>
      <h3 className="mt-2 text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">{children}</p>
    </li>
  );
}

export function HomePage() {
  return (
    <div className="space-y-20 pb-8 sm:space-y-24">
      <section className="grid items-center gap-10 pt-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-10">
        <div>
          <Badge tone="violet">
            <SparklesIcon className="h-3.5 w-3.5" />
            Voice-first understanding assessment
          </Badge>

          <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
            Don&apos;t just study.{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              Know what you understand.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
            VoiceStudy is an AI tutor that asks you to explain your topic out loud, then tells you
            what you actually understood — concept by concept. Any subject, any topic: physics,
            economics, DBMS or history. Built for students in India, in English, Hindi or Kannada.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ButtonLink to="/setup" size="lg" icon={<MicIcon className="h-5 w-5" />}>
              Start learning
            </ButtonLink>
            <ButtonLink to="/dashboard" size="lg" variant="secondary">
              Your dashboard
            </ButtonLink>
            <a href="#how-it-works" className={buttonClasses({ variant: 'secondary', size: 'lg' })}>
              <ArrowRightIcon className="h-4 w-4" />
              See how it works
            </a>
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
            {['Any subject or topic', 'No sign-up needed', 'Speak or type', 'Screen-reader friendly'].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <CheckIcon className="h-4 w-4 text-emerald-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
          <div className="absolute -inset-4 rounded-[2.75rem] bg-gradient-to-br from-indigo-300/40 via-violet-200/40 to-transparent blur-2xl" />
          <div className="vs-card relative overflow-hidden p-6">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-faint">
                Live understanding check
              </p>
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                DBMS · Normalization
              </span>
            </div>

            <p className="mt-5 font-display text-xl font-semibold leading-snug text-ink">
              Why does a partial dependency violate 2NF?
            </p>

            <div className="mt-5 flex items-center gap-4 rounded-2xl bg-lavender-50 p-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                <MicIcon className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-indigo-700">Listening…</p>
                <p className="mt-1 truncate text-sm text-ink-soft">
                  “The name only depends on student ID, which is part of the key…”
                </p>
              </div>
              <Waveform active bars={5} className="ml-auto shrink-0 text-indigo-500" />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  Understood
                </p>
                <p className="mt-1 text-sm font-medium text-emerald-900">Partial dependency</p>
              </div>
              <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                  Next up
                </p>
                <p className="mt-1 text-sm font-medium text-amber-900">Transitive dependency</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-white p-3 ring-1 ring-indigo-100">
              <p className="text-xs font-medium text-ink-faint">Estimated understanding</p>
              <p className="font-display text-lg font-semibold text-indigo-700">78 / 100</p>
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-ink-faint">
            Illustration of a VoiceStudy assessment in progress.
          </p>
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="how-it-works-heading">
        <div className="max-w-2xl">
          <Badge tone="indigo">How it works</Badge>
          <h2 id="how-it-works-heading" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Three steps to an honest picture of your learning
          </h2>
          <p className="mt-3 text-base leading-relaxed text-ink-soft">
            Time spent studying is not the same as understanding. VoiceStudy replaces the
            comfortable feeling of re-reading with a short spoken conversation.
          </p>
        </div>

        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          <StepCard number="01" title="Choose what you studied">
            Pick a subject, topic, academic level and language. The session starts with a
            diagnostic question, not a quiz full of trivia.
          </StepCard>
          <StepCard number="02" title="Talk it through">
            Answer one question at a time by voice. Ask for a hint, hear the question again, or move
            to an easier question whenever you need.
          </StepCard>
          <StepCard number="03" title="See what stuck">
            Get an estimated understanding score, the concepts you nailed, the ones that need
            revision, and a targeted next session.
          </StepCard>
        </ol>
      </section>

      <section aria-labelledby="features-heading">
        <div className="max-w-2xl">
          <Badge tone="violet">Built for real understanding</Badge>
          <h2 id="features-heading" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Not another video library
          </h2>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <FeatureCard
            icon={<SparklesIcon className="h-5 w-5" />}
            title="Adaptive oral assessment"
          >
            Every answer is evaluated for conceptual correctness, then the next question targets
            your weakest concept. Difficulty rises as your explanations improve.
          </FeatureCard>
          <FeatureCard icon={<SpeakerIcon className="h-5 w-5" />} title="Voice-first learning">
            Speak your answer and hear the tutor&apos;s explanation aloud. Repeat, interrupt, or
            switch to typing whenever you prefer.
          </FeatureCard>
          <FeatureCard icon={<ChartIcon className="h-5 w-5" />} title="Understanding, tracked">
            A concept-level profile shows what you truly explained well, what is shaky, and which
            misconception keeps repeating.
          </FeatureCard>
          <FeatureCard
            icon={<AccessibilityIcon className="h-5 w-5" />}
            title="Accessible by design"
          >
            Large microphone and keyboard controls, screen-reader labels, live regions, and a
            report that can be read aloud. Typed answers work when speech does not.
          </FeatureCard>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]" aria-labelledby="accessibility-heading">
        <div className="vs-card p-6 sm:p-8">
          <Badge tone="success">
            <AccessibilityIcon className="h-3.5 w-3.5" />
            Accessibility
          </Badge>
          <h2 id="accessibility-heading" className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
            Voice is the primary path — never the only path
          </h2>
          <ul className="mt-5 space-y-3 text-sm leading-relaxed text-ink-soft">
            <li className="flex gap-2">
              <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Spoken questions, feedback and explanations with text-to-speech, plus a stop button.
            </li>
            <li className="flex gap-2">
              <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Full typed-answer fallback whenever the microphone or speech service fails.
            </li>
            <li className="flex gap-2">
              <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Keyboard shortcuts during an assessment: <kbd className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs">M</kbd>{' '}
              microphone, <kbd className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs">R</kbd> repeat,{' '}
              <kbd className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs">H</kbd> hint.
            </li>
            <li className="flex gap-2">
              <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Semantic headings, live regions and high-contrast controls for screen-reader users.
            </li>
          </ul>
          <Alert tone="warn" title="Honest about language support" className="mt-6">
            Speech recognition quality depends on your browser and accent. We do not claim perfect
            multilingual or mixed-language recognition — if the transcript looks wrong, VoiceStudy
            asks you to repeat or confirm it, and you can always correct it by typing.
          </Alert>
        </div>

        <div className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 p-6 text-white shadow-lift sm:p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-semibold text-white">
              <PulseIcon className="h-3.5 w-3.5" />
              Try the demo journey
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold text-white sm:text-3xl">
              Start with DBMS Normalization
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-indigo-50">
              A ready-to-run topic with sample questions on functional dependencies, 2NF, 3NF, BCNF
              and decomposition. Perfect for a five-minute demonstration.
            </p>
            <p className="mt-4 rounded-2xl bg-white/10 p-4 text-sm leading-relaxed text-indigo-50">
              {SAMPLE_TOPIC.topic} · {SAMPLE_TOPIC.subject} · Undergraduate · English
            </p>
          </div>
          <div className="mt-6">
            <ButtonLink
              to={sampleHref}
              size="lg"
              variant="secondary"
              className="w-full border-transparent bg-white text-indigo-700 hover:bg-indigo-50"
              icon={<MicIcon className="h-5 w-5" />}
            >
              Start this assessment
            </ButtonLink>
            <p className="mt-3 text-xs text-indigo-100">
              No sign-up. About 6 questions. Microphone optional.
            </p>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden rounded-3xl border border-indigo-100 bg-white px-6 py-10 text-center shadow-card sm:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 h-52 bg-[radial-gradient(50%_60%_at_50%_50%,rgba(167,139,250,0.35),transparent_70%)]"
        />
        <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">
          Ready to find the gaps?
        </h2>
        <p className="relative mx-auto mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
          Six questions. One honest conversation about your topic. A report you can actually use
          before the exam.
        </p>
        <div className="relative mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/setup" size="lg" icon={<MicIcon className="h-5 w-5" />}>
            Start learning
          </ButtonLink>
          <ButtonLink to="/dashboard" size="lg" variant="secondary">
            View dashboard
          </ButtonLink>
          <ButtonLink to={sampleHref} size="lg" variant="secondary">
            Try DBMS Normalization
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

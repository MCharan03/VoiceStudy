/**
 * Replaceable speech providers.
 *
 * The UI only depends on these interfaces. Swapping in a cloud STT/TTS service
 * means implementing the same interface and exporting it from this module; no
 * page or assessment component needs to change. API keys for a cloud provider
 * must live on the server, never in this browser module.
 */

export interface SttProvider {
  id: string;
  isSupported(): boolean;
  create(): SpeechRecognitionLike | null;
  mapError(code: string): string;
}

export interface TtsSpeakOptions {
  lang: string;
  rate?: number;
  onEnd?: () => void;
}

export interface TtsProvider {
  id: string;
  isSupported(): boolean;
  getVoices(): SpeechSynthesisVoice[];
  speak(text: string, options: TtsSpeakOptions): void;
  cancel(): void;
}

export const browserSttProvider: SttProvider = {
  id: 'browser-web-speech',
  isSupported: () =>
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition),
  create: () => {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    return Recognition ? new Recognition() : null;
  },
  mapError: (code: string): string => {
    switch (code) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'Microphone access was blocked. Allow microphone permission in your browser, then try again — or type your answer below.';
      case 'no-speech':
        return 'I did not hear anything. Move closer to the microphone and try again, or type your answer.';
      case 'audio-capture':
        return 'No microphone was found on this device. You can type your answer instead.';
      case 'network':
        return 'The speech recognition service could not be reached. Check your connection, or type your answer.';
      case 'language-not-supported':
        return 'This browser cannot recognise the selected language. Try English, or type your answer.';
      case 'aborted':
        return '';
      default:
        return `Speech recognition stopped unexpectedly (${code}). Try again or type your answer.`;
    }
  },
};

const pickVoice = (voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | undefined => {
  const normalized = lang.toLowerCase().replace('_', '-');
  const prefix = normalized.split('-')[0];
  return (
    voices.find((voice) => voice.lang.toLowerCase().replace('_', '-') === normalized) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix)) ??
    undefined
  );
};

export const browserTtsProvider: TtsProvider = {
  id: 'browser-speech-synthesis',
  isSupported: () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  getVoices: () => (typeof window === 'undefined' ? [] : window.speechSynthesis.getVoices()),
  speak: (text, options) => {
    if (!browserTtsProvider.isSupported() || !text.trim()) {
      options.onEnd?.();
      return;
    }
    if (typeof SpeechSynthesisUtterance === 'undefined') {
      options.onEnd?.();
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();
    if (synth.paused) synth.resume();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = options.lang;
    utterance.rate = options.rate ?? 0.97;
    utterance.pitch = 1;

    const voice = pickVoice(synth.getVoices(), utterance.lang);
    if (voice) utterance.voice = voice;

    const finish = () => options.onEnd?.();
    utterance.onend = finish;
    utterance.onerror = finish;
    synth.speak(utterance);
  },
  cancel: () => {
    if (browserTtsProvider.isSupported()) window.speechSynthesis.cancel();
  },
};

/** The active providers. Replace these exports to change vendors. */
export const sttProvider: SttProvider = browserSttProvider;
export const ttsProvider: TtsProvider = browserTtsProvider;

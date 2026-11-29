import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseSpeechRecognitionOptions {
  lang: string;
  onFinal: (chunk: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}

export interface UseSpeechRecognitionResult {
  supported: boolean;
  listening: boolean;
  interim: string;
  error: string | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
  clearError: () => void;
}

export const isSpeechRecognitionSupported = (): boolean =>
  typeof window !== 'undefined' &&
  Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);

const mapSpeechError = (code: string): string => {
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
};

export function useSpeechRecognition({
  lang,
  onFinal,
  onError,
  onEnd,
}: UseSpeechRecognitionOptions): UseSpeechRecognitionResult {
  const [supported] = useState(isSpeechRecognitionSupported);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const callbacksRef = useRef({ onFinal, onError, onEnd });
  const langRef = useRef(lang);

  useEffect(() => {
    callbacksRef.current = { onFinal, onError, onEnd };
  }, [onFinal, onError, onEnd]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const abort = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
    }
    setListening(false);
    setInterim('');
  }, []);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
  }, []);

  const start = useCallback(() => {
    if (!supported) {
      const message =
        'This browser does not support speech recognition. You can type your answer instead — everything else works the same.';
      setError(message);
      callbacksRef.current.onError?.(message);
      return;
    }

    // Chrome throws if a recognition session is still open; abort and build a fresh one.
    try {
      recognitionRef.current?.abort();
    } catch {
      /* ignore */
    }

    const RecognitionCtor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!RecognitionCtor) return;

    const recognition = new RecognitionCtor();
    recognition.lang = langRef.current;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
      setError(null);
    };

    recognition.onresult = (event) => {
      let interimText = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const chunk = result[0]?.transcript ?? '';
        if (result.isFinal) {
          const text = chunk.trim();
          if (text) callbacksRef.current.onFinal(text);
        } else {
          interimText += chunk;
        }
      }
      setInterim(interimText.trim());
    };

    recognition.onerror = (event) => {
      const message = mapSpeechError(event.error);
      setListening(false);
      if (message) {
        setError(message);
        callbacksRef.current.onError?.(message);
      }
    };

    recognition.onend = () => {
      setListening(false);
      setInterim('');
      callbacksRef.current.onEnd?.();
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      const message =
        'Speech recognition could not start. Check microphone permissions, or type your answer below.';
      setError(message);
      callbacksRef.current.onError?.(message);
    }
  }, [supported]);

  useEffect(
    () => () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      try {
        recognition?.abort();
      } catch {
        /* ignore */
      }
    },
    [],
  );

  const clearError = useCallback(() => setError(null), []);

  return { supported, listening, interim, error, start, stop, abort, clearError };
}

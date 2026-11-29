import { useCallback, useEffect, useRef, useState } from 'react';
import { ttsProvider } from '../services/speech/providers';

export interface SpeakOptions {
  lang?: string;
  rate?: number;
  onEnd?: () => void;
}

export function useSpeechSynthesis() {
  const [supported] = useState(() => ttsProvider.isSupported());
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const onEndRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    if (!supported) return;

    const loadVoices = () => setVoices(ttsProvider.getVoices());
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [supported]);

  const cancel = useCallback(() => {
    onEndRef.current = undefined;
    ttsProvider.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, options: SpeakOptions = {}) => {
      if (!supported || !text.trim()) {
        options.onEnd?.();
        return;
      }

      ttsProvider.cancel();
      onEndRef.current = options.onEnd;
      setSpeaking(true);

      ttsProvider.speak(text, {
        lang: options.lang ?? 'en-IN',
        rate: options.rate,
        onEnd: () => {
          setSpeaking(false);
          const callback = onEndRef.current;
          onEndRef.current = undefined;
          callback?.();
        },
      });
    },
    [supported],
  );

  useEffect(() => () => ttsProvider.cancel(), []);

  return { supported, speaking, voices, speak, cancel };
}

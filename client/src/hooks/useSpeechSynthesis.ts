import { useCallback, useEffect, useRef, useState } from 'react';

export interface SpeakOptions {
  lang?: string;
  rate?: number;
  onEnd?: () => void;
}

const pickVoice = (voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | undefined => {
  const normalized = lang.toLowerCase().replace('_', '-');
  const prefix = normalized.split('-')[0];

  return (
    voices.find((voice) => voice.lang.toLowerCase().replace('_', '-') === normalized) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix)) ??
    undefined
  );
};

export function useSpeechSynthesis() {
  const [supported] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  );
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const onEndRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    if (!supported) return;

    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [supported]);

  const cancel = useCallback(() => {
    if (!supported) return;
    onEndRef.current = undefined;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string, options: SpeakOptions = {}) => {
      if (!supported || !text.trim()) {
        options.onEnd?.();
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();
      if (synth.paused) synth.resume();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = options.lang ?? 'en-IN';
      utterance.rate = options.rate ?? 0.97;
      utterance.pitch = 1;

      const voice = pickVoice(synth.getVoices(), utterance.lang);
      if (voice) utterance.voice = voice;

      onEndRef.current = options.onEnd;

      const finish = () => {
        setSpeaking(false);
        const callback = onEndRef.current;
        onEndRef.current = undefined;
        callback?.();
      };

      utterance.onend = finish;
      utterance.onerror = finish;

      setSpeaking(true);
      synth.speak(utterance);
    },
    [supported],
  );

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  return { supported, speaking, voices, speak, cancel };
}

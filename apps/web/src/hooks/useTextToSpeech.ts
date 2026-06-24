import { useCallback, useState, useEffect } from 'react';
import { useAccessibility } from './useAccessibility';

export const useTextToSpeech = () => {
  const { engine } = useAccessibility();
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speak = useCallback((text: string, opts?: { rate?: number; pitch?: number }) => {
    engine.voice.speak(text, opts);
    setIsSpeaking(true);
  }, [engine]);

  const stop = useCallback(() => {
    engine.voice.stopSpeaking();
    setIsSpeaking(false);
  }, [engine]);

  // Monitor speaking status
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const interval = setInterval(() => {
      setIsSpeaking(window.speechSynthesis.speaking);
    }, 250);

    return () => clearInterval(interval);
  }, []);

  return {
    speak,
    stop,
    isSpeaking,
  };
};

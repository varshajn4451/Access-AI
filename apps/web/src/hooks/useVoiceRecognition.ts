import { useState, useEffect, useCallback } from 'react';
import { AccessibilityEngine } from '../services/accessibility';

export const useVoiceRecognition = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error] = useState<string | null>(null);

  const startListening = useCallback((onResult: (text: string) => void, onEnd?: () => void) => {
    setIsListening(true);
    setTranscript('');

    AccessibilityEngine.voice.listen(
      (text: string) => {
        setTranscript(text);
        onResult(text);
      },
      () => {
        setIsListening(false);
        onEnd?.();
      }
    );
  }, []);

  const stopListening = useCallback(() => {
    AccessibilityEngine.voice.stopListening();
    setIsListening(false);
  }, []);

  const toggleListening = useCallback((onResult: (text: string) => void, onEnd?: () => void) => {
    if (AccessibilityEngine.voice.isListening) {
      AccessibilityEngine.voice.stopListening();
      setIsListening(false);
    } else {
      startListening(onResult, onEnd);
    }
  }, [startListening]);

  const registerCommand = useCallback((phrase: string, handler: () => void) => {
    AccessibilityEngine.voice.registerCommand(phrase, handler);
  }, []);

  useEffect(() => {
    return () => {
      AccessibilityEngine.voice.stopListening();
    };
  }, []);

  return {
    isListening,
    transcript,
    error,
    isSupported: AccessibilityEngine.voice.isSupported(),
    startListening,
    stopListening,
    toggleListening,
    registerCommand,
  };
};

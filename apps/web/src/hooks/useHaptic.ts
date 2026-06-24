import { useCallback } from 'react';
import { useAccessibility } from './useAccessibility';

export const useHaptic = () => {
  const { engine } = useAccessibility();

  const trigger = useCallback((patternName: 'newMessage' | 'eventReminder' | 'urgent' | 'success' | 'error' | 'buttonPress' | 'longConfirm') => {
    engine.haptic.trigger(patternName);
  }, [engine]);

  const triggerCustom = useCallback((pattern: number[]) => {
    engine.haptic.triggerCustom(pattern);
  }, [engine]);

  return {
    trigger,
    triggerCustom,
    isSupported: engine.haptic.isSupported(),
  };
};

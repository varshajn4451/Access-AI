import { useAccessibilityStore } from '../stores/accessibilityStore';
import { AccessibilityEngine } from '../services/accessibility';

export const useAccessibility = () => {
  const { isDeaf, isBlind, isMotorImpaired, settings, updateSettings } = useAccessibilityStore();

  const speak = (text: string, opts?: { rate?: number; pitch?: number }) => {
    // Only speak if user is blind or screenReaderMode is enabled
    if (isBlind || settings.screenReaderMode) {
      AccessibilityEngine.voice.speak(text, {
        rate: opts?.rate ?? settings.voiceSpeed,
        pitch: opts?.pitch ?? settings.voicePitch,
      });
    }
  };

  const triggerHaptic = (pattern: any) => {
    // Only trigger if haptics are enabled and user is deaf (or override enabled)
    if (settings.hapticEnabled && (isDeaf || settings.hapticIntensity !== 'off')) {
      if (Array.isArray(pattern)) {
        AccessibilityEngine.haptic.triggerCustom(pattern);
      } else {
        AccessibilityEngine.haptic.trigger(pattern);
      }
    }
  };

  const announce = (message: string, priority: 'polite' | 'assertive' = 'polite') => {
    AccessibilityEngine.screenReader.announce(message, priority);
  };

  return {
    engine: {
      ...AccessibilityEngine,
      voice: {
        ...AccessibilityEngine.voice,
        speak,
      },
      haptic: {
        ...AccessibilityEngine.haptic,
        trigger: triggerHaptic,
      },
      screenReader: {
        ...AccessibilityEngine.screenReader,
        announce,
      },
    },
    isDeaf,
    isBlind,
    isMotorImpaired,
    settings,
    updateSettings,
  };
};

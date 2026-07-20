import { create } from 'zustand';
import { api } from '../services/api';
import { AccessibilitySettings, User } from '@accessai/shared';

interface AccessibilityState {
  settings: AccessibilitySettings;
  isDeaf: boolean;
  isBlind: boolean;
  isMotorImpaired: boolean;
  initFromUser: (user: User) => void;
  updateSettings: (partial: Partial<AccessibilitySettings>) => Promise<void>;
  applyBodyClasses: () => void;
}

const defaultSettings: AccessibilitySettings = {
  hapticEnabled: true,
  hapticIntensity: 'medium',
  voiceSpeed: 1.0,
  voicePitch: 1.0,
  highContrast: false,
  largeText: false,
  screenReaderMode: false,
  theme: 'dark',
  dyslexicFont: false,
} as AccessibilitySettings & { theme?: string; dyslexicFont?: boolean };

export const useAccessibilityStore = create<AccessibilityState>()((set, get) => ({
  settings: {
    ...defaultSettings,
    id: '',
    userId: '',
    notificationPreferences: {},
  } as any,
  isDeaf: false,
  isBlind: false,
  isMotorImpaired: false,

  initFromUser: (user: User) => {
    const settings = user.settings || { ...defaultSettings, userId: user.id };
    const disability = user.disabilityType || [];

    set({
      settings: settings as any,
      isDeaf: disability.includes('deaf'),
      isBlind: disability.includes('blind'),
      isMotorImpaired: disability.includes('motor'),
    });

    get().applyBodyClasses();
  },

  applyBodyClasses: () => {
    if (typeof document === 'undefined') return;
    const { settings } = get();
    const extendedSettings = settings as any;
    const html = document.documentElement;
    const body = document.body;

    // HTML root font scaling (affects all tailwind rem units)
    html.classList.toggle('large-text', !!settings.largeText);

    // Body specific classes
    body.classList.toggle('high-contrast', !!settings.highContrast);
    body.classList.toggle('font-dyslexic', !!extendedSettings.dyslexicFont);

    // Apply data-theme to HTML tag
    if (settings.highContrast) {
      document.documentElement.setAttribute('data-theme', 'high-contrast');
    } else {
      document.documentElement.setAttribute('data-theme', extendedSettings.theme || 'dark');
    }
  },

  updateSettings: async (partial: Partial<AccessibilitySettings>) => {
    const current = get().settings;
    const userId = current.userId;
    if (!userId) return;

    // Optimistically update locally
    const nextSettings = { ...current, ...partial };
    set({ settings: nextSettings });
    get().applyBodyClasses();

    try {
      const response = await api.patch(`/api/users/${userId}/accessibility`, partial);
      set({ settings: response.data });
      get().applyBodyClasses();
    } catch (error) {
      console.error('Failed to sync accessibility settings with server:', error);
      // Revert optimistic update
      set({ settings: current });
      get().applyBodyClasses();
    }
  },
}));

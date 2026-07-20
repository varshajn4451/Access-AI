import { create } from 'zustand';
import { api } from '../services/api';
import { useAuthStore } from './authStore';
import { HapticAdapter } from '../services/otpAdapters';
import { AccessibilityEngine } from '../services/accessibility';

// ── Types ───────────────────────────────────────────────────────────

export type OTPScreen = 'phone' | 'profile' | 'otp' | 'name';
export type AccessProfile = 'blind' | 'deaf' | 'motor' | 'deafblind' | 'standard';

interface OTPState {
  screen: OTPScreen;
  phoneNumber: string;
  userName: string;
  isExistingUser: boolean;
  selectedProfile: AccessProfile | null;
  userEnteredOTP: string; // ONLY what the user typed/spoke — starts empty ''
  isLoading: boolean;
  error: string | null;
  isSpeakerSafe: boolean; // user confirmed headphones (for blind)
  resendCountdown: number; // seconds until resend is allowed
  expiryCountdown: number; // seconds until OTP expires
  attemptsLeft: number; // remaining verification attempts from backend
  otpExpiresAt: number | null; // timestamp when OTP expires

  // Actions
  setPhone: (phone: string) => void;
  setUserName: (name: string) => void;
  checkUser: () => Promise<void>;
  goToProfileSelect: () => void;
  selectProfile: (profile: AccessProfile) => void;
  sendOTP: () => Promise<void>;
  appendDigit: (digit: string) => void;
  removeLastDigit: () => void;
  setFullOTP: (otp: string) => void;
  clearOTP: () => void;
  verifyOTP: (navigate: (path: string) => void) => Promise<void>;
  resendOTP: () => Promise<void>;
  confirmSpeakerSafe: () => void;
  goBack: () => void;
  reset: () => void;
  startResendCountdown: () => void;
  startExpiryCountdown: () => void;
}

// ── Timers ──────────────────────────────────────────────────────────

let resendInterval: ReturnType<typeof setInterval> | null = null;
let expiryInterval: ReturnType<typeof setInterval> | null = null;

const clearTimers = () => {
  if (resendInterval) {
    clearInterval(resendInterval);
    resendInterval = null;
  }
  if (expiryInterval) {
    clearInterval(expiryInterval);
    expiryInterval = null;
  }
};

// ── Store ───────────────────────────────────────────────────────────

export const useOTPStore = create<OTPState>()((set, get) => ({
  screen: 'phone',
  phoneNumber: '',
  userName: '',
  isExistingUser: false,
  selectedProfile: null,
  userEnteredOTP: '',
  isLoading: false,
  error: null,
  isSpeakerSafe: false,
  resendCountdown: 0,
  expiryCountdown: 0,
  attemptsLeft: 5,
  otpExpiresAt: null,

  setPhone: (phone: string) => {
    set({ phoneNumber: phone, error: null });
  },

  setUserName: (name: string) => {
    set({ userName: name, error: null });
  },

  checkUser: async () => {
    const { phoneNumber } = get();
    set({ isLoading: true, error: null });
    try {
      const res = await api.post('/api/auth/check-user', { phoneNumber });
      set({
        isExistingUser: res.data.isExistingUser,
        isLoading: false,
      });
    } catch (err: any) {
      set({
        error: err.error || 'Failed to check phone number. Please try again.',
        isLoading: false,
      });
      throw err;
    }
  },

  goToProfileSelect: () => {
    set({ screen: 'profile', error: null });
  },

  selectProfile: (profile: AccessProfile) => {
    set({ selectedProfile: profile });
  },

  sendOTP: async () => {
    const { phoneNumber } = get();
    set({ isLoading: true, error: null });
    try {
      await api.post('/api/auth/send-otp', { phoneNumber });
      // CRITICAL: We do NOT read or store any OTP from the response.
      // The OTP was sent to the user's phone via SMS (or printed in server console).
      set({
        isLoading: false,
        screen: 'otp',
        userEnteredOTP: '', // always starts empty
        otpExpiresAt: Date.now() + 300000,
        attemptsLeft: 5,
      });
      // Start countdowns
      get().startResendCountdown();
      get().startExpiryCountdown();
      // Announce for screen readers
      AccessibilityEngine.screenReader.announce(
        'OTP sent to your phone. Check your SMS and enter the code.',
        'polite'
      );
    } catch (err: any) {
      set({
        error: err.error || 'Failed to send OTP. Please try again.',
        isLoading: false,
      });
      throw err;
    }
  },

  appendDigit: (digit: string) => {
    // Called when user types or speaks a digit
    const { userEnteredOTP } = get();
    if (userEnteredOTP.length < 6 && /^\d$/.test(digit)) {
      set({ userEnteredOTP: userEnteredOTP + digit, error: null });
      HapticAdapter.trigger('digitInput');
    }
  },

  removeLastDigit: () => {
    const { userEnteredOTP } = get();
    set({ userEnteredOTP: userEnteredOTP.slice(0, -1), error: null });
  },

  setFullOTP: (otp: string) => {
    // Called when user speaks all 6 digits at once or pastes
    // Validates it contains only digits and takes at most 6
    const digits = otp.replace(/\D/g, '').slice(0, 6);
    set({ userEnteredOTP: digits, error: null });
  },

  clearOTP: () => {
    set({ userEnteredOTP: '', error: null });
  },

  verifyOTP: async (navigate: (path: string) => void) => {
    const { phoneNumber, userEnteredOTP, userName, isExistingUser } = get();

    if (userEnteredOTP.length !== 6) {
      set({ error: 'Please enter all 6 digits' });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const payload: any = { phoneNumber, otp: userEnteredOTP };
      if (!isExistingUser && userName) {
        payload.name = userName;
      }
      const res = await api.post('/api/auth/verify-otp', payload);
      const { user, token } = res.data;

      // Set user in auth store
      useAuthStore.getState().setUserAndToken(user, token);

      // Clear OTP state and timers
      clearTimers();

      HapticAdapter.trigger('success');

      // Navigate based on new vs existing user
      if (isExistingUser) {
        navigate('/chat');
      } else {
        navigate('/onboarding');
      }
    } catch (err: any) {
      HapticAdapter.trigger('error');
      const errorMsg = err.error || 'Verification failed. Please try again.';
      set({
        error: errorMsg,
        isLoading: false,
        userEnteredOTP: '', // clear for re-entry
        attemptsLeft: err.attemptsLeft ?? 5,
      });
      // Announce error for screen readers
      AccessibilityEngine.screenReader.announce(errorMsg, 'assertive');
      throw err;
    }
  },

  resendOTP: async () => {
    set({ userEnteredOTP: '' });
    await get().sendOTP();
  },

  confirmSpeakerSafe: () => {
    set({ isSpeakerSafe: true });
  },

  goBack: () => {
    const { screen } = get();
    if (screen === 'otp') {
      clearTimers();
      set({ screen: 'profile', userEnteredOTP: '', error: null });
    } else if (screen === 'profile') {
      set({ screen: 'phone', selectedProfile: null, error: null });
    }
  },

  reset: () => {
    clearTimers();
    set({
      screen: 'phone',
      phoneNumber: '',
      userName: '',
      isExistingUser: false,
      selectedProfile: null,
      userEnteredOTP: '',
      isLoading: false,
      error: null,
      isSpeakerSafe: false,
      resendCountdown: 0,
      expiryCountdown: 0,
      attemptsLeft: 5,
      otpExpiresAt: null,
    });
  },

  startResendCountdown: () => {
    if (resendInterval) clearInterval(resendInterval);
    set({ resendCountdown: 30 });
    resendInterval = setInterval(() => {
      const current = get().resendCountdown;
      if (current <= 1) {
        if (resendInterval) {
          clearInterval(resendInterval);
          resendInterval = null;
        }
        set({ resendCountdown: 0 });
      } else {
        set({ resendCountdown: current - 1 });
      }
    }, 1000);
  },

  startExpiryCountdown: () => {
    if (expiryInterval) clearInterval(expiryInterval);
    set({ expiryCountdown: 300 }); // 5 minutes
    expiryInterval = setInterval(() => {
      const current = get().expiryCountdown;
      if (current <= 1) {
        if (expiryInterval) {
          clearInterval(expiryInterval);
          expiryInterval = null;
        }
        set({
          expiryCountdown: 0,
          error: 'OTP expired. Request a new one.',
        });
        HapticAdapter.trigger('error');
        AccessibilityEngine.screenReader.announce(
          'OTP expired. Tap Resend to get a new code.',
          'assertive'
        );
      } else {
        set({ expiryCountdown: current - 1 });
      }
    }, 1000);
  },
}));

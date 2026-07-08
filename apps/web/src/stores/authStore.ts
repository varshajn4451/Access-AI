import { create } from 'zustand';
import { api } from '../services/api';
import { User } from '@accessai/shared';
import { useAccessibilityStore } from './accessibilityStore';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    name: string;
    email: string;
    passwordHash?: string; // body matches register schema
    password?: string;
    disabilityType: string[];
  }) => Promise<void>;
  logout: () => void;
  loadMe: () => Promise<void>;
  clearError: () => void;
  setUserAndToken: (user: User, token: string) => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  token: localStorage.getItem('accessai_token'),
  isLoading: false,
  error: null,

  clearError: () => set({ error: null }),

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.post('/api/auth/login', { email, password });
      const { user, token } = response.data;

      localStorage.setItem('accessai_token', token);
      
      // Initialize accessibility store immediately
      useAccessibilityStore.getState().initFromUser(user);

      set({ user, token, isLoading: false });
    } catch (err: any) {
      set({
        error: err.error || 'Authentication failed. Please check credentials.',
        isLoading: false,
      });
      throw err;
    }
  },

  register: async (data) => {
    set({ isLoading: true, error: null });
    try {
      // Map password -> matches schema
      const payload = {
        name: data.name,
        email: data.email,
        password: data.password,
        disabilityType: data.disabilityType,
      };

      const response = await api.post('/api/auth/register', payload);
      const { user, token } = response.data;

      localStorage.setItem('accessai_token', token);

      // Initialize accessibility store immediately
      useAccessibilityStore.getState().initFromUser(user);

      set({ user, token, isLoading: false });
    } catch (err: any) {
      set({
        error: err.error || 'Registration failed. Please check input parameters.',
        isLoading: false,
      });
      throw err;
    }
  },

  logout: () => {
    // Call server logout in background (optional, handles session disposal)
    api.post('/api/auth/logout').catch(() => {});
    
    localStorage.removeItem('accessai_token');
    
    set({ user: null, token: null, error: null });
  },

  loadMe: async () => {
    const token = localStorage.getItem('accessai_token');
    if (!token) return;

    set({ isLoading: true });
    try {
      const response = await api.get('/api/auth/me');
      const { user } = response.data;

      useAccessibilityStore.getState().initFromUser(user);
      set({ user, token, isLoading: false });
    } catch (err) {
      console.warn('Session restoration failed. Clearing token.');
      localStorage.removeItem('accessai_token');
      set({ user: null, token: null, isLoading: false });
    }
  },

  setUserAndToken: (user: User, token: string) => {
    localStorage.setItem('accessai_token', token);
    useAccessibilityStore.getState().initFromUser(user);
    set({ user, token, isLoading: false, error: null });
  },
}));

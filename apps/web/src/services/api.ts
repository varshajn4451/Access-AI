import axios from 'axios';

let baseApiUrl = (import.meta as any).env.VITE_API_URL || 'http://localhost:3001';
if (
  typeof window !== 'undefined' &&
  window.location.hostname &&
  window.location.hostname !== 'localhost'
) {
  baseApiUrl = baseApiUrl.replace('localhost', window.location.hostname);
}

export const api = axios.create({
  baseURL: baseApiUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to automatically inject Bearer auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessai_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle global auth expiries or generic failures
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear token and force logout on 401 Unauthorized
      localStorage.removeItem('accessai_token');
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    const errorResponse = error.response?.data || {
      error: 'Network connection failed. Please verify your connection.',
      code: 'NETWORK_ERROR',
      status: 500,
    };
    return Promise.reject(errorResponse);
  }
);

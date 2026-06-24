import axios from 'axios';

const API_URL = (import.meta as any).env.VITE_API_URL || 'http://localhost:3001';

export const api = axios.create({
  baseURL: API_URL,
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
    const errorResponse = error.response?.data || {
      error: 'Network connection failed. Please verify your connection.',
      code: 'NETWORK_ERROR',
      status: 500,
    };
    return Promise.reject(errorResponse);
  }
);

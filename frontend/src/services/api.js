import axios from 'axios';

export const AUTH_UNAUTHORIZED_EVENT = 'carpet-shop:auth-unauthorized';

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Request interceptor to attach JWT token if available
api.interceptors.request.use(
  (config) => {
    const token =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('carpet_auth_token')
        : null;
    const isPublicAuthRequest = /\/auth\/(login|register)(?:[?#]|$)/.test(config.url || '');
    if (token && !isPublicAuthRequest) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for graceful error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isPublicAuthRequest = /\/auth\/(login|register)(?:[?#]|$)/.test(requestUrl);
    const authorization =
      error.config?.headers?.get?.('Authorization') ||
      error.config?.headers?.Authorization;
    const inactiveAccount =
      status === 403 &&
      error.response?.data?.message?.toLowerCase().includes('inactive');

    if (
      typeof window !== 'undefined' &&
      authorization &&
      !isPublicAuthRequest &&
      (status === 401 || inactiveAccount)
    ) {
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    }

    if (!error.config?.silent) {
      const message =
        error.response?.data?.message || error.message || 'An unexpected error occurred';
      console.warn(`[API Error] ${error.config?.url}:`, message);
    }
    return Promise.reject(error);
  }
);

export default api;

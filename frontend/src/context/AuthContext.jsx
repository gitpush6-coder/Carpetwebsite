import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { AUTH_UNAUTHORIZED_EVENT } from '../services/api';

const AuthContext = createContext();

const STORAGE_KEY_USER = 'sultan_carpet_user';
const STORAGE_KEY_TOKEN = 'carpet_auth_token';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_USER);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_TOKEN) || null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);

  const loginUser = useCallback((userData, authToken) => {
    setUser(userData);
    setToken(authToken);
    try {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(userData));
      localStorage.setItem(STORAGE_KEY_TOKEN, authToken);
    } catch (error) {
      console.warn('Unable to persist auth to localStorage', error);
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem(STORAGE_KEY_USER);
      localStorage.removeItem(STORAGE_KEY_TOKEN);
    } catch (error) {
      console.warn('Unable to remove auth from localStorage', error);
    }
  }, []);

  useEffect(() => {
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      try {
        const currentToken = localStorage.getItem(STORAGE_KEY_TOKEN);
        if (!currentToken) return;

        const response = await api.get('/auth/profile', { silent: true });
        const verifiedUser = response.data?.success ? response.data?.data?.user : null;

        if (!verifiedUser) {
          logout();
          return;
        }

        if (active) {
          setUser(verifiedUser);
          setToken(currentToken);
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(verifiedUser));
        }
      } catch (error) {
        const inactiveAccount =
          error.response?.status === 403 &&
          error.response?.data?.message?.toLowerCase().includes('inactive');
        if (error.response?.status === 401 || inactiveAccount) {
          logout();
        } else {
          console.warn('Unable to verify the current session', error.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    verifySession();
    return () => {
      active = false;
    };
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        loading,
        login: loginUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

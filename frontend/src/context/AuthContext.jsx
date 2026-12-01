import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('civicpredict_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    const token = localStorage.getItem('civicpredict_token');
    if (!token) {
      setUnreadCount(0);
      return;
    }
    try {
      const { data } = await api.get('/notifications?unreadOnly=true&limit=1');
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silent
    }
  }, []);

  const loadCurrentUser = useCallback(async () => {
    const token = localStorage.getItem('civicpredict_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      localStorage.setItem('civicpredict_user', JSON.stringify(data.user));
      await refreshUnreadCount();
    } catch {
      localStorage.removeItem('civicpredict_token');
      localStorage.removeItem('civicpredict_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    loadCurrentUser();
  }, [loadCurrentUser]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('civicpredict_token', data.token);
    localStorage.setItem('civicpredict_user', JSON.stringify(data.user));
    setUser(data.user);
    await refreshUnreadCount();
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('civicpredict_token', data.token);
    localStorage.setItem('civicpredict_user', JSON.stringify(data.user));
    setUser(data.user);
    await refreshUnreadCount();
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('civicpredict_token');
    localStorage.removeItem('civicpredict_user');
    setUser(null);
    setUnreadCount(0);
  };

  const updateUserState = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('civicpredict_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        setUnreadCount,
        refreshUnreadCount,
        login,
        register,
        logout,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}


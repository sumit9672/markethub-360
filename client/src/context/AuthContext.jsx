import React, { createContext, useContext, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(() => {
    const raw = localStorage.getItem('mh_session');
    return raw ? JSON.parse(raw) : null;
  });

  const saveSession = (data) => {
    localStorage.setItem('mh_token', data.token);
    localStorage.setItem('mh_session', JSON.stringify(data));
    setSession(data);
  };

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    saveSession(res.data);
    return res.data;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    saveSession(res.data);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('mh_token');
    localStorage.removeItem('mh_session');
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ session, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
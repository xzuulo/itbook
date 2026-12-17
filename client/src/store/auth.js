import { create } from 'zustand';
import { api } from '../api/client.js';

const TOKEN_KEY = 'itbook_token';
const USER_KEY = 'itbook_user';

function readSession() {
  try {
    return {
      token: localStorage.getItem(TOKEN_KEY),
      user: JSON.parse(localStorage.getItem(USER_KEY) || 'null'),
    };
  } catch {
    return { token: null, user: null };
  }
}

function saveSession({ token, user }) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export const useAuth = create((set) => ({
  ...readSession(),

  async login(email, password) {
    const data = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    saveSession(data);
    set({ token: data.token, user: data.user });
    return data.user;
  },

  async register(name, email, password) {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: { name, email, password },
    });
    saveSession(data);
    set({ token: data.token, user: data.user });
    return data.user;
  },

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    set({ token: null, user: null });
  },
}));

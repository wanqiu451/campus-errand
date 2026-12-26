import { reactive } from 'vue';
import { authApi } from '../api';

function readUser() {
  try {
    return JSON.parse(localStorage.getItem('errand_user') || 'null');
  } catch (e) {
    return null;
  }
}

const state = reactive({
  token: localStorage.getItem('errand_token') || '',
  user: readUser()
});

function setAuth(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('errand_token', token);
  localStorage.setItem('errand_user', JSON.stringify(user));
}

function clearAuth() {
  state.token = '';
  state.user = null;
  localStorage.removeItem('errand_token');
  localStorage.removeItem('errand_user');
}

async function login(form) {
  const data = await authApi.login(form);
  setAuth(data.token, data.user);
  return data;
}

async function register(form) {
  const data = await authApi.register(form);
  setAuth(data.token, data.user);
  return data;
}

async function refreshMe() {
  if (!state.token) return null;
  try {
    const data = await authApi.me();
    state.user = data.user;
    localStorage.setItem('errand_user', JSON.stringify(data.user));
    return data.user;
  } catch (e) {
    clearAuth();
    return null;
  }
}

function logout() {
  clearAuth();
}

export default { state, setAuth, clearAuth, login, register, refreshMe, logout };

import axios from 'axios';

const http = axios.create({
  baseURL: '/api',
  timeout: 15000
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('errand_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => {
    const payload = response.data;
    if (payload && typeof payload === 'object' && 'code' in payload) {
      if (payload.code === 0) return payload.data;
      return Promise.reject(new Error(payload.message || '操作失败'));
    }
    return payload;
  },
  (error) => {
    const message =
      (error.response && error.response.data && error.response.data.message) ||
      error.message ||
      '网络异常，请稍后再试';
    const err = new Error(message);
    err.status = error.response ? error.response.status : 0;
    return Promise.reject(err);
  }
);

export default http;

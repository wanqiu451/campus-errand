import http from './http';

export const authApi = {
  register: (data) => http.post('/auth/register', data),
  login: (data) => http.post('/auth/login', data),
  me: () => http.get('/auth/me'),
  updateProfile: (data) => http.put('/auth/profile', data),
  changePassword: (data) => http.post('/auth/change-password', data)
};

export const taskTypeApi = {
  list: () => http.get('/task-types')
};

export const taskApi = {
  list: (params) => http.get('/tasks', { params }),
  detail: (id) => http.get(`/tasks/${id}`),
  create: (data) => http.post('/tasks', data),
  update: (id, data) => http.put(`/tasks/${id}`, data),
  cancel: (id) => http.post(`/tasks/${id}/cancel`, {}),
  accept: (id) => http.post(`/tasks/${id}/accept`, {}),
  myPublished: () => http.get('/my/tasks')
};

export const orderApi = {
  my: () => http.get('/orders/my'),
  detail: (id) => http.get(`/orders/${id}`),
  deliver: (id, data) => http.post(`/orders/${id}/deliver`, data || {}),
  complete: (id) => http.post(`/orders/${id}/complete`, {}),
  cancel: (id, data) => http.post(`/orders/${id}/cancel`, data || {}),
  review: (id, data) => http.post(`/orders/${id}/review`, data)
};

export const uploadApi = {
  image: (file) => {
    const form = new FormData();
    form.append('file', file);
    return http.post('/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  }
};

export const adminApi = {
  stats: () => http.get('/admin/stats'),
  users: (params) => http.get('/admin/users', { params }),
  setUserStatus: (id, status) => http.put(`/admin/users/${id}/status`, { status }),
  deleteUser: (id) => http.delete(`/admin/users/${id}`),
  tasks: (params) => http.get('/admin/tasks', { params }),
  deleteTask: (id) => http.delete(`/admin/tasks/${id}`),
  orders: (params) => http.get('/admin/orders', { params }),
  deleteOrder: (id) => http.delete(`/admin/orders/${id}`)
};

import { createRouter, createWebHistory } from 'vue-router';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/Login.vue'),
    meta: { hideChrome: true, title: '登录' }
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('../views/Register.vue'),
    meta: { hideChrome: true, title: '注册' }
  },
  {
    path: '/',
    name: 'home',
    component: () => import('../views/Home.vue'),
    meta: { title: '任务大厅' }
  },
  {
    path: '/tasks/:id',
    name: 'task-detail',
    component: () => import('../views/TaskDetail.vue'),
    meta: { title: '任务详情' }
  },
  {
    path: '/publish',
    name: 'publish',
    component: () => import('../views/Publish.vue'),
    meta: { title: '发布任务', requiresAuth: true }
  },
  {
    path: '/tasks/:id/edit',
    name: 'task-edit',
    component: () => import('../views/Publish.vue'),
    meta: { title: '编辑任务', requiresAuth: true }
  },
  {
    path: '/my/tasks',
    name: 'my-tasks',
    component: () => import('../views/MyTasks.vue'),
    meta: { title: '我的发布', requiresAuth: true }
  },
  {
    path: '/my/orders',
    name: 'my-orders',
    component: () => import('../views/MyOrders.vue'),
    meta: { title: '我的接单', requiresAuth: true }
  },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('../views/Profile.vue'),
    meta: { title: '个人中心', requiresAuth: true }
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../views/Admin.vue'),
    meta: { title: '管理后台', requiresAuth: true, admin: true }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../views/NotFound.vue'),
    meta: { title: '页面不存在' }
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  }
});

router.beforeEach((to) => {
  const token = localStorage.getItem('errand_token');
  if (to.meta.requiresAuth && !token) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem('errand_user') || 'null');
  } catch (e) {
    user = null;
  }
  if (to.meta.admin && (!user || user.role !== 'admin')) {
    return { path: '/' };
  }
  if (
    user &&
    user.role === 'admin' &&
    ['publish', 'task-edit', 'my-tasks', 'my-orders'].includes(to.name)
  ) {
    return { path: '/admin' };
  }
  document.title =
    (to.meta.title ? to.meta.title + ' - ' : '') + '校园快递代取与跑腿系统';
  return true;
});

export default router;

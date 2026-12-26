<script setup>
import { computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import authStore from './store/auth';

const route = useRoute();
const router = useRouter();

const hideChrome = computed(() => !!route.meta.hideChrome);
const user = computed(() => authStore.state.user);
const isAdmin = computed(() => !!user.value && user.value.role === 'admin');
const userInitial = computed(() => {
  if (!user.value || !user.value.real_name) return '用';
  return user.value.real_name.slice(0, 1);
});

const isHomeActive = computed(
  () => route.path === '/' || (route.path.startsWith('/tasks/') && !route.path.endsWith('/edit'))
);
const isPublishActive = computed(
  () => route.path === '/publish' || route.name === 'task-edit'
);

function onCommand(command) {
  if (command === 'profile') router.push('/profile');
  if (command === 'admin') router.push('/admin');
  if (command === 'logout') {
    authStore.logout();
    router.push('/login');
  }
}

onMounted(() => {
  if (authStore.state.token) authStore.refreshMe();
});
</script>

<template>
  <div class="app-shell" :class="{ 'has-tabbar': !hideChrome }">
    <div v-if="!hideChrome" class="topbar">
      <div class="topbar-inner">
        <div class="topbar-left"><span class="live-dot"></span>CAMPUS ERRAND CLUB / 2026</div>
        <div class="topbar-mid">校园快递代取 · 跑腿互助 · 取件码仅接单后可见</div>
        <div class="topbar-right">STUDENT MUTUAL AID</div>
      </div>
    </div>

    <header v-if="!hideChrome" class="site-header">
      <div class="header-inner">
        <router-link to="/" class="brand">
          <span class="brand-stamp">跑</span>
          <span class="brand-text">
            <span class="brand-name">校园跑腿站</span>
            <span class="brand-en">CAMPUS ERRAND CLUB</span>
          </span>
        </router-link>

        <nav class="main-nav">
          <router-link to="/" class="nav-link" :class="{ active: isHomeActive }">任务大厅</router-link>
          <router-link v-if="!isAdmin" to="/publish" class="nav-link" :class="{ active: route.path === '/publish' }">发布任务</router-link>
          <router-link v-if="!isAdmin" to="/my/tasks" class="nav-link" :class="{ active: route.path === '/my/tasks' }">我的发布</router-link>
          <router-link v-if="!isAdmin" to="/my/orders" class="nav-link" :class="{ active: route.path === '/my/orders' }">我的接单</router-link>
          <router-link v-if="isAdmin" to="/admin" class="nav-link" :class="{ active: route.path === '/admin' }">管理后台</router-link>
        </nav>

        <div class="header-actions">
          <template v-if="user">
            <router-link v-if="!isAdmin" to="/publish" class="btn btn-primary btn-sm">
              发布任务 <span class="arrow">↗</span>
            </router-link>
            <el-dropdown trigger="click" @command="onCommand">
              <span class="user-chip">
                <span class="avatar">{{ userInitial }}</span>
                <span class="user-name">{{ user.real_name }}</span>
                <span v-if="isAdmin" class="admin-badge">管理员</span>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                  <el-dropdown-item v-if="isAdmin" command="admin">管理后台</el-dropdown-item>
                  <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
          <template v-else>
            <router-link to="/login" class="btn btn-sm">登录</router-link>
            <router-link to="/register" class="btn btn-primary btn-sm">免费注册</router-link>
          </template>
        </div>
      </div>
    </header>

    <div v-if="!hideChrome && !user" class="guest-mode-bar">
      <span class="guest-mode-tag">游客模式</span>
      <span class="guest-mode-text">姓名、联系方式、门牌号和取件码已脱敏，登录后可查看完整信息。</span>
      <router-link class="guest-mode-link" to="/login">立即登录 →</router-link>
    </div>

    <main :class="hideChrome ? 'auth-main' : 'page-main'">
      <router-view />
    </main>

    <footer v-if="!hideChrome" class="site-footer">
      <div class="footer-inner">
        <span>校园跑腿站 · CAMPUS ERRAND CLUB</span>
        <span>Node.js + Express + MySQL + Vue 3</span>
      </div>
    </footer>

    <nav v-if="!hideChrome" class="mobile-tabbar" aria-label="移动端主导航">
      <router-link to="/" class="tab-item" :class="{ active: isHomeActive }">
        <el-icon><HomeFilled /></el-icon>
        <span>任务大厅</span>
      </router-link>
      <router-link v-if="!isAdmin" to="/publish" class="tab-item" :class="{ active: isPublishActive }">
        <el-icon><CirclePlus /></el-icon>
        <span>发布任务</span>
      </router-link>
      <router-link
        v-if="user && !isAdmin"
        to="/my/tasks"
        class="tab-item"
        :class="{ active: route.path === '/my/tasks' }"
      >
        <el-icon><Box /></el-icon>
        <span>我的发布</span>
      </router-link>
      <router-link
        v-if="user && !isAdmin"
        to="/my/orders"
        class="tab-item"
        :class="{ active: route.path === '/my/orders' }"
      >
        <el-icon><Tickets /></el-icon>
        <span>我的接单</span>
      </router-link>
      <router-link
        v-if="isAdmin"
        to="/admin"
        class="tab-item"
        :class="{ active: route.path === '/admin' }"
      >
        <el-icon><DataAnalysis /></el-icon>
        <span>管理后台</span>
      </router-link>
      <router-link
        :to="user ? '/profile' : '/login'"
        class="tab-item"
        :class="{ active: route.path === '/profile' || route.path === '/login' }"
      >
        <el-icon><User /></el-icon>
        <span>{{ user ? '个人中心' : '登录' }}</span>
      </router-link>
    </nav>
  </div>
</template>

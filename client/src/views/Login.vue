<script setup>
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import authStore from '../store/auth';

const route = useRoute();
const router = useRouter();
const formRef = ref();
const loading = ref(false);

const form = reactive({
  account: '',
  password: ''
});

const rules = {
  account: [{ required: true, message: '请输入手机号或用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
};

function submit() {
  formRef.value.validate(async (valid) => {
    if (!valid) return;
    loading.value = true;
    try {
      await authStore.login(form);
      ElMessage.success('登录成功');
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/';
      router.replace(redirect);
    } catch (e) {
      ElMessage.error(e.message);
    } finally {
      loading.value = false;
    }
  });
}

function fillDemo(username) {
  form.account = username;
  form.password = '123456';
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-brand-side">
      <div class="auth-logo">
        <div class="brand-mark">跑</div>
        <div>
          <div class="auth-logo-title">校园跑腿站</div>
          <div class="auth-logo-sub">CAMPUS ERRAND</div>
        </div>
      </div>

      <div class="auth-hero">
        <h1>校园跑腿，<br />让每一次取件都更轻松</h1>
        <p>发布快递代取、代买代办任务，让顺路的同学帮你带；也可以接单赚取酬金，利用课余时间服务校园。</p>
      </div>

      <div class="auth-features">
        <div class="auth-feature"><span class="dot"></span>发布任务，三分钟即可完成</div>
        <div class="auth-feature"><span class="dot"></span>任务大厅，按类型与地点筛选</div>
        <div class="auth-feature"><span class="dot"></span>接单送达，状态全程可追踪</div>
        <div class="auth-feature"><span class="dot"></span>订单评价，累计服务口碑</div>
      </div>
    </div>

    <div class="auth-form-side">
      <div class="auth-mobile-brand">
        <div class="brand-mark">跑</div>
        <div>
          <div class="auth-logo-title">校园跑腿站</div>
          <div class="auth-logo-sub">CAMPUS ERRAND</div>
        </div>
      </div>
      <div class="auth-card">
        <h2>欢迎回来</h2>
        <p class="sub">登录后即可发布任务、接单和查看订单；连续输错3次密码将冻结15分钟</p>
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @keyup.enter="submit">
          <el-form-item label="手机号或用户名" prop="account">
            <el-input v-model="form.account" placeholder="请输入手机号或用户名" clearable>
              <template #prefix><el-icon><User /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input v-model="form.password" type="password" placeholder="请输入密码" show-password>
              <template #prefix><el-icon><Lock /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-button type="primary" size="large" :loading="loading" style="width: 100%" @click="submit">
            登录
          </el-button>
        </el-form>

        <div style="margin-top: 18px; text-align: center; font-size: 14px; color: #6f6659">
          还没有账号？
          <el-button link type="primary" @click="router.push('/register')">立即注册</el-button>
        </div>

        <div class="guest-entry">
          <el-button size="large" plain style="width: 100%" @click="router.push('/')">
            先以游客身份浏览
          </el-button>
          <div class="guest-entry-tip">游客仅可浏览，姓名、联系方式、门牌号与取件码会自动脱敏</div>
        </div>

        <div class="demo-box">
          <div>演示账号（密码均为 123456）：</div>
          <div class="demo-account">
            <span>学生账号：student1 / 123456</span>
            <el-button link type="primary" size="small" @click="fillDemo('student1')">填入</el-button>
          </div>
          <div class="demo-account">
            <span>接单账号：student2 / 123456</span>
            <el-button link type="primary" size="small" @click="fillDemo('student2')">填入</el-button>
          </div>
          <div class="demo-account">
            <span>管理员：admin / 123456</span>
            <el-button link type="primary" size="small" @click="fillDemo('admin')">填入</el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

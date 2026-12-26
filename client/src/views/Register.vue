<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import authStore from '../store/auth';

const router = useRouter();
const formRef = ref();
const loading = ref(false);

const form = reactive({
  username: '',
  real_name: '',
  phone: '',
  student_no: '',
  password: '',
  confirmPassword: ''
});

function validateConfirm(rule, value, callback) {
  if (value !== form.password) callback(new Error('两次输入的密码不一致'));
  else callback();
}

const rules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9_]{3,20}$/, message: '用户名须为3-20位字母、数字或下划线', trigger: 'blur' }
  ],
  real_name: [{ required: true, message: '请输入真实姓名', trigger: 'blur' }],
  phone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的11位手机号', trigger: 'blur' }
  ],
  student_no: [
    { required: true, message: '请输入学号', trigger: 'blur' },
    { max: 30, message: '学号长度不能超过30位', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 30, message: '密码长度须为6-30位', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请再次输入密码', trigger: 'blur' },
    { validator: validateConfirm, trigger: 'blur' }
  ]
};

function submit() {
  formRef.value.validate(async (valid) => {
    if (!valid) return;
    loading.value = true;
    try {
      await authStore.register({
        username: form.username,
        real_name: form.real_name,
        phone: form.phone,
        student_no: form.student_no,
        password: form.password
      });
      ElMessage.success('注册成功，已自动登录');
      router.replace('/');
    } catch (e) {
      ElMessage.error(e.message);
    } finally {
      loading.value = false;
    }
  });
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
        <h1>加入校园跑腿，<br />让课余时间更有价值</h1>
        <p>注册成为校园用户，既可以发布快递代取、代买代办任务，也可以接单帮助同学并赚取酬金。</p>
      </div>

      <div class="auth-features">
        <div class="auth-feature"><span class="dot"></span>一人一账号，信息真实可查</div>
        <div class="auth-feature"><span class="dot"></span>取件码仅接单后可见</div>
        <div class="auth-feature"><span class="dot"></span>订单状态清晰，过程可追踪</div>
        <div class="auth-feature"><span class="dot"></span>完成任务后可互相评价</div>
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
        <h2>创建账号</h2>
        <p class="sub">填写基本信息，姓名和学号需与演示名册一致，每名同学只能注册一个账号</p>
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
          <el-form-item label="用户名" prop="username">
            <el-input v-model="form.username" placeholder="3-20位字母、数字或下划线" clearable />
          </el-form-item>
          <el-form-item label="真实姓名" prop="real_name">
            <el-input v-model="form.real_name" placeholder="请输入真实姓名（与学号一致）" clearable />
          </el-form-item>
          <el-form-item label="手机号" prop="phone">
            <el-input v-model="form.phone" placeholder="11位手机号" clearable />
          </el-form-item>
          <el-form-item label="学号" prop="student_no">
            <el-input v-model="form.student_no" maxlength="30" placeholder="请输入演示学号，例如：DEMO-2026-005" clearable />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input v-model="form.password" type="password" placeholder="6-30位" show-password />
          </el-form-item>
          <el-form-item label="确认密码" prop="confirmPassword">
            <el-input v-model="form.confirmPassword" type="password" placeholder="再次输入密码" show-password />
          </el-form-item>
          <el-button type="primary" size="large" :loading="loading" style="width: 100%" @click="submit">
            注册并登录
          </el-button>
        </el-form>
        <div style="margin-top: 16px; text-align: center; font-size: 14px; color: #6f6659">
          已有账号？
          <el-button link type="primary" @click="router.push('/login')">返回登录</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

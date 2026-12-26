<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { authApi } from '../api';
import authStore from '../store/auth';
import { formatTime, roleMap } from '../utils/format';

const router = useRouter();
const user = computed(() => authStore.state.user);
const savingProfile = ref(false);
const savingPassword = ref(false);

const profileForm = reactive({
  real_name: '',
  phone: '',
  student_no: ''
});

const passwordForm = reactive({
  old_password: '',
  new_password: '',
  confirm: ''
});

function fillUser() {
  if (!user.value) return;
  profileForm.real_name = user.value.real_name || '';
  profileForm.phone = user.value.phone || '';
  profileForm.student_no = user.value.student_no || '';
}

async function saveProfile() {
  if (!profileForm.real_name.trim()) {
    ElMessage.warning('请输入真实姓名');
    return;
  }
  if (!/^1[3-9]\d{9}$/.test(profileForm.phone)) {
    ElMessage.warning('请输入正确的11位手机号');
    return;
  }
  if (user.value.role !== 'admin' && !profileForm.student_no.trim()) {
    ElMessage.warning('请输入学号');
    return;
  }
  savingProfile.value = true;
  try {
    const data = await authApi.updateProfile({
      real_name: profileForm.real_name,
      phone: profileForm.phone,
      student_no: profileForm.student_no
    });
    authStore.setAuth(authStore.state.token, data.user);
    ElMessage.success('资料已保存');
  } catch (e) {
    ElMessage.error(e.message);
  } finally {
    savingProfile.value = false;
  }
}

async function changePassword() {
  if (!passwordForm.old_password || !passwordForm.new_password) {
    ElMessage.warning('请填写原密码和新密码');
    return;
  }
  if (passwordForm.new_password !== passwordForm.confirm) {
    ElMessage.warning('两次输入的新密码不一致');
    return;
  }
  if (passwordForm.new_password.length < 6) {
    ElMessage.warning('新密码至少6位');
    return;
  }
  savingPassword.value = true;
  try {
    await authApi.changePassword({
      old_password: passwordForm.old_password,
      new_password: passwordForm.new_password
    });
    ElMessage.success('密码修改成功，请重新登录');
    authStore.logout();
    router.replace('/login');
  } catch (e) {
    ElMessage.error(e.message);
  } finally {
    savingPassword.value = false;
  }
}

onMounted(fillUser);
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">个人中心</h1>
        <div class="page-desc">维护个人资料与登录密码，姓名和学号需与演示名册一致</div>
      </div>
    </div>

    <div v-if="user" class="profile-grid">
      <div class="profile-card">
        <el-avatar :size="84" class="profile-avatar">{{ (user.real_name || '用').slice(0, 1) }}</el-avatar>
        <div class="profile-name">{{ user.real_name }}</div>
        <div class="profile-role">
          <el-tag :type="user.role === 'admin' ? 'danger' : 'success'" round>
            {{ roleMap[user.role] || user.role }}
          </el-tag>
        </div>
        <div class="profile-meta">
          <div>用户名：{{ user.username }}</div>
          <div>学号：{{ user.student_no || '未填写' }}</div>
          <div>手机号：{{ user.phone }}</div>
          <div>注册时间：{{ formatTime(user.created_at) }}</div>
        </div>
      </div>

      <div class="profile-forms">
        <div class="form-card profile-form-card">
          <h3 class="side-title" style="margin-bottom: 18px">基本资料</h3>
          <el-form label-width="90px">
            <el-form-item label="用户名">
              <el-input :model-value="user.username" disabled />
            </el-form-item>
            <el-form-item label="真实姓名">
              <el-input v-model="profileForm.real_name" maxlength="20" placeholder="请输入真实姓名" />
            </el-form-item>
            <el-form-item label="手机号">
              <el-input v-model="profileForm.phone" maxlength="11" placeholder="请输入11位手机号" />
            </el-form-item>
            <el-form-item label="学号">
              <el-input v-model="profileForm.student_no" maxlength="30" placeholder="请输入学号（必填）" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="savingProfile" @click="saveProfile">保存资料</el-button>
            </el-form-item>
          </el-form>
        </div>

        <div class="form-card profile-form-card">
          <h3 class="side-title" style="margin-bottom: 18px">修改密码</h3>
          <el-form label-width="90px">
            <el-form-item label="原密码">
              <el-input v-model="passwordForm.old_password" type="password" show-password placeholder="请输入原密码" />
            </el-form-item>
            <el-form-item label="新密码">
              <el-input v-model="passwordForm.new_password" type="password" show-password placeholder="6-30位新密码" />
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input v-model="passwordForm.confirm" type="password" show-password placeholder="再次输入新密码" />
            </el-form-item>
            <el-form-item>
              <el-button type="warning" :loading="savingPassword" @click="changePassword">修改密码</el-button>
            </el-form-item>
          </el-form>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { taskApi, taskTypeApi } from '../api';
import authStore from '../store/auth';

const route = useRoute();
const router = useRouter();

const editing = computed(() => route.name === 'task-edit');
const editingId = computed(() => (editing.value ? route.params.id : null));

const types = ref([]);
const formRef = ref();
const loading = ref(false);
const submitting = ref(false);
const images = ref([]);
const fileList = ref([]);

function defaultDeadline() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}

const form = reactive({
  type_id: null,
  title: '',
  description: '',
  pickup_location: '',
  pickup_code: '',
  delivery_location: '',
  contact_name: '',
  contact_phone: '',
  reward: 3,
  deadline: defaultDeadline()
});

const rules = {
  type_id: [{ required: true, message: '请选择任务类型', trigger: 'change' }],
  title: [
    { required: true, message: '请输入任务标题', trigger: 'blur' },
    { min: 2, max: 60, message: '标题长度须为2-60个字符', trigger: 'blur' }
  ],
  description: [
    { required: true, message: '请输入任务描述', trigger: 'blur' },
    { min: 5, max: 500, message: '描述长度须为5-500个字符', trigger: 'blur' }
  ],
  pickup_location: [{ required: true, message: '请填写取件或购买地点', trigger: 'blur' }],
  delivery_location: [{ required: true, message: '请填写送达地点', trigger: 'blur' }],
  contact_name: [{ required: true, message: '请填写联系人', trigger: 'blur' }],
  contact_phone: [
    { required: true, message: '请填写联系电话', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的11位手机号', trigger: 'blur' }
  ],
  reward: [{ required: true, message: '请输入酬金', trigger: 'change' }],
  deadline: [{ required: true, message: '请选择截止时间', trigger: 'change' }]
};

const uploadHeaders = computed(() => ({
  Authorization: `Bearer ${localStorage.getItem('errand_token') || ''}`
}));

async function load() {
  loading.value = true;
  try {
    types.value = await taskTypeApi.list();
    if (editing.value) {
      const detail = await taskApi.detail(editingId.value);
      if (!detail.permissions.can_edit) {
        ElMessage.warning('当前任务不可编辑');
        router.replace(`/tasks/${editingId.value}`);
        return;
      }
      const t = detail.task;
      Object.assign(form, {
        type_id: t.type_id,
        title: t.title,
        description: t.description,
        pickup_location: t.pickup_location,
        pickup_code: t.pickup_code || '',
        delivery_location: t.delivery_location,
        contact_name: t.contact_name,
        contact_phone: t.contact_phone,
        reward: Number(t.reward),
        deadline: String(t.deadline).slice(0, 19)
      });
      images.value = detail.images.map((img) => img.image_url);
      fileList.value = detail.images.map((img, index) => ({
        name: `图片${index + 1}`,
        url: img.image_url,
        uid: `seed-${img.id}`
      }));
    } else if (authStore.state.user) {
      form.contact_name = authStore.state.user.real_name || '';
      form.contact_phone = authStore.state.user.phone || '';
    }
  } catch (e) {
    ElMessage.error(e.message);
  } finally {
    loading.value = false;
  }
}

function beforeUpload(file) {
  const allow = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (!allow.includes(file.type)) {
    ElMessage.error('仅支持 JPG、PNG、GIF、WebP 图片');
    return false;
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.error('单张图片不能超过5MB');
    return false;
  }
  if (images.value.length >= 6) {
    ElMessage.warning('最多上传6张图片');
    return false;
  }
  return true;
}

function handleUploadSuccess(response, file) {
  if (response && response.code === 0) {
    const url = response.data.url;
    images.value.push(url);
    file.url = url;
    ElMessage.success('图片上传成功');
  } else {
    ElMessage.error((response && response.message) || '图片上传失败');
    fileList.value = fileList.value.filter((item) => item.uid !== file.uid);
  }
}

function handleUploadError() {
  ElMessage.error('图片上传失败，请检查网络或图片格式');
}

function handleRemove(file) {
  const url = (file.response && file.response.data && file.response.data.url) || file.url;
  images.value = images.value.filter((item) => item !== url);
}

function handleExceed() {
  ElMessage.warning('最多上传6张图片');
}

function submit() {
  formRef.value.validate(async (valid) => {
    if (!valid) return;
    submitting.value = true;
    try {
      const payload = {
        type_id: form.type_id,
        title: form.title,
        description: form.description,
        pickup_location: form.pickup_location,
        pickup_code: form.pickup_code,
        delivery_location: form.delivery_location,
        contact_name: form.contact_name,
        contact_phone: form.contact_phone,
        reward: Number(form.reward),
        deadline: form.deadline,
        images: images.value
      };
      if (editing.value) {
        await taskApi.update(editingId.value, payload);
        ElMessage.success('任务修改成功');
        router.push(`/tasks/${editingId.value}`);
      } else {
        const data = await taskApi.create(payload);
        ElMessage.success('任务发布成功');
        router.push(`/tasks/${data.id}`);
      }
    } catch (e) {
      ElMessage.error(e.message);
    } finally {
      submitting.value = false;
    }
  });
}

onMounted(load);
</script>

<template>
  <div v-loading="loading" style="min-height: 300px">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ editing ? '编辑任务' : '发布跑腿任务' }}</h1>
        <div class="page-desc">
          {{ editing ? '修改后仅对待接单任务生效' : '写清楚取件地点、送达地点与截止时间，让接单人一目了然' }}
        </div>
      </div>
      <el-button text @click="router.push(editing ? `/tasks/${editingId}` : '/')">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
    </div>

    <div class="form-card">
      <div class="form-tip">
        发布前请确认：取件码与联系电话只对发布者、接单人和管理员可见；取件码请填写到下方“取件码”字段，不要写进任务描述；任务被接单后不能再修改，如需取消请联系接单人取消订单，取消后任务会重新回到任务大厅。
      </div>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="130px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="任务类型" prop="type_id">
              <el-select v-model="form.type_id" placeholder="请选择任务类型" style="width: 100%">
                <el-option v-for="t in types" :key="t.id" :label="t.name" :value="t.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="任务标题" prop="title">
              <el-input v-model="form.title" maxlength="60" show-word-limit placeholder="例如：菜鸟驿站代取快递（两件）" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="任务描述" prop="description">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            placeholder="请描述快递数量、取件要求、送达要求等信息（请勿在描述中填写取件码）"
          />
          <div class="upload-tip" style="width: 100%">
            请勿在任务描述中填写取件码，取件码请填写到下方“取件码”字段，接单后仅接单人可见。
          </div>
        </el-form-item>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="取件/购买地点" prop="pickup_location">
              <el-input v-model="form.pickup_location" maxlength="100" placeholder="例如：校门口菜鸟驿站" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="取件码" prop="pickup_code">
              <el-input v-model="form.pickup_code" maxlength="100" placeholder="选填，例如：8-3-1024" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="送达地点" prop="delivery_location">
              <el-input v-model="form.delivery_location" maxlength="100" placeholder="例如：3号宿舍楼502" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="截止时间" prop="deadline">
              <el-date-picker
                v-model="form.deadline"
                type="datetime"
                format="YYYY-MM-DD HH:mm"
                value-format="YYYY-MM-DD HH:mm:ss"
                placeholder="选择截止时间"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="联系人" prop="contact_name">
              <el-input v-model="form.contact_name" maxlength="20" placeholder="请输入联系人" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系电话" prop="contact_phone">
              <el-input v-model="form.contact_phone" maxlength="11" placeholder="请输入11位手机号" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="酬金（元）" prop="reward">
              <el-input-number v-model="form.reward" :min="0" :max="1000" :precision="2" :step="0.5" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="任务图片">
          <div style="width: 100%">
            <el-upload
              v-model:file-list="fileList"
              action="/api/upload"
              :headers="uploadHeaders"
              list-type="picture-card"
              accept="image/*"
              :limit="6"
              :before-upload="beforeUpload"
              :on-success="handleUploadSuccess"
              :on-error="handleUploadError"
              :on-remove="handleRemove"
              :on-exceed="handleExceed"
            >
              <el-icon><Plus /></el-icon>
            </el-upload>
            <div class="upload-tip">选填，最多6张，单张不超过5MB；支持 JPG、PNG、GIF、WebP。</div>
          </div>
        </el-form-item>
      </el-form>

      <div class="form-actions">
        <el-button @click="router.back()">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">
          {{ editing ? '保存修改' : '立即发布' }}
        </el-button>
      </div>
    </div>
  </div>
</template>

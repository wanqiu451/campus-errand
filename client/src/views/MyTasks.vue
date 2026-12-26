<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { taskApi } from '../api';
import { confirmDialog } from '../utils/dialog';
import {
  formatTime,
  money,
  taskStatusMap,
  taskStatusType
} from '../utils/format';

const router = useRouter();
const rows = ref([]);
const loading = ref(false);

const summary = computed(() => ({
  total: rows.value.length,
  pending: rows.value.filter((row) => row.status === 'pending').length,
  progress: rows.value.filter((row) => ['accepted', 'delivered'].includes(row.status)).length,
  completed: rows.value.filter((row) => row.status === 'completed').length
}));

async function load() {
  loading.value = true;
  try {
    rows.value = await taskApi.myPublished();
  } catch (e) {
    ElMessage.error(e.message);
  } finally {
    loading.value = false;
  }
}

async function cancelTask(row) {
  try {
    await confirmDialog(`确定取消任务“${row.title}”吗？取消后任务将从大厅下架。`, '取消任务', {
      type: 'warning',
      confirmButtonText: '确认取消',
      cancelButtonText: '返回'
    });
  } catch (e) {
    return;
  }
  try {
    await taskApi.cancel(row.id);
    ElMessage.success('任务已取消');
    await load();
  } catch (e) {
    ElMessage.error(e.message || '操作失败');
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">我的发布</h1>
        <div class="page-desc">查看自己发布的跑腿任务，管理待接单任务与订单进度</div>
      </div>
      <el-button type="primary" round @click="router.push('/publish')">
        <el-icon><Plus /></el-icon> 发布新任务
      </el-button>
    </div>

    <div class="summary-row">
      <div class="summary-item">
        <div class="num">{{ summary.total }}</div>
        <div class="label">全部发布</div>
      </div>
      <div class="summary-item">
        <div class="num">{{ summary.pending }}</div>
        <div class="label">待接单</div>
      </div>
      <div class="summary-item">
        <div class="num">{{ summary.progress }}</div>
        <div class="label">进行中</div>
      </div>
      <div class="summary-item">
        <div class="num">{{ summary.completed }}</div>
        <div class="label">已完成</div>
      </div>
    </div>

    <div class="table-card desktop-table">
      <el-table
        v-loading="loading"
        :data="rows"
        row-key="id"
        :header-cell-style="{ background: '#171511', color: '#ffd43b', fontWeight: '800' }"
      >
        <el-table-column label="任务" min-width="340">
          <template #default="{ row }">
            <div class="task-cell">
              <div class="task-thumb">
                <img v-if="row.cover_image" :src="row.cover_image" alt="" />
                <el-icon v-else><Box /></el-icon>
              </div>
              <div>
                <div class="cell-title">{{ row.title }}</div>
                <div class="cell-sub">
                  <el-tag class="type-tag" :class="'type-' + row.type_id" size="small" round>{{ row.type_name }}</el-tag>
                  <span>{{ formatTime(row.created_at) }} 发布</span>
                </div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="酬金" width="100">
          <template #default="{ row }">
            <span style="color: #ff5b22; font-weight: 800">¥{{ money(row.reward) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="taskStatusType[row.status] || 'info'" round>
              {{ taskStatusMap[row.status] || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="接单人" width="120">
          <template #default="{ row }">
            <span v-if="row.runner_real_name">{{ row.runner_real_name }}</span>
            <span v-else class="muted">暂未接单</span>
          </template>
        </el-table-column>
        <el-table-column label="截止时间" width="150">
          <template #default="{ row }">{{ formatTime(row.deadline) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="router.push(`/tasks/${row.id}`)">查看</el-button>
            <el-button v-if="row.status === 'pending'" link type="primary" size="small" @click="router.push(`/tasks/${row.id}/edit`)">编辑</el-button>
            <el-button v-if="row.status === 'pending'" link type="danger" size="small" @click="cancelTask(row)">取消</el-button>
            <el-button
              v-if="row.order_status === 'completed' && !row.review_id"
              link
              type="warning"
              size="small"
              @click="router.push(`/tasks/${row.id}`)"
            >
              去评价
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="你还没有发布过任务">
            <el-button type="primary" round @click="router.push('/publish')">去发布第一条任务</el-button>
          </el-empty>
        </template>
      </el-table>
    </div>

    <div class="mobile-list" v-loading="loading">
      <div v-for="row in rows" :key="row.id" class="m-card">
        <div class="m-card-head">
          <div class="m-card-title">{{ row.title }}</div>
          <el-tag :type="taskStatusType[row.status] || 'info'" size="small" round>
            {{ taskStatusMap[row.status] || row.status }}
          </el-tag>
        </div>
        <div class="m-card-tags">
          <el-tag class="type-tag" :class="'type-' + row.type_id" size="small" round>
            {{ row.type_name }}
          </el-tag>
          <span class="m-card-price">¥{{ money(row.reward) }}</span>
        </div>
        <div class="m-card-grid">
          <div class="m-card-field">
            <span class="k">接单人</span>
            <span class="v">
              <template v-if="row.runner_real_name">{{ row.runner_real_name }}</template>
              <span v-else class="muted">暂未接单</span>
            </span>
          </div>
          <div class="m-card-field">
            <span class="k">截止时间</span>
            <span class="v">{{ formatTime(row.deadline) }}</span>
          </div>
          <div class="m-card-field">
            <span class="k">发布时间</span>
            <span class="v">{{ formatTime(row.created_at) }}</span>
          </div>
        </div>
        <div class="m-card-actions">
          <el-button size="small" type="primary" plain @click="router.push(`/tasks/${row.id}`)">
            查看
          </el-button>
          <el-button
            v-if="row.status === 'pending'"
            size="small"
            type="primary"
            plain
            @click="router.push(`/tasks/${row.id}/edit`)"
          >
            编辑
          </el-button>
          <el-button
            v-if="row.status === 'pending'"
            size="small"
            type="danger"
            plain
            @click="cancelTask(row)"
          >
            取消
          </el-button>
          <el-button
            v-if="row.order_status === 'completed' && !row.review_id"
            size="small"
            type="warning"
            plain
            @click="router.push(`/tasks/${row.id}`)"
          >
            去评价
          </el-button>
        </div>
      </div>
      <el-empty v-if="!loading && !rows.length" description="你还没有发布过任务">
        <el-button type="primary" round @click="router.push('/publish')">去发布第一条任务</el-button>
      </el-empty>
    </div>
  </div>
</template>

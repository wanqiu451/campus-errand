<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { orderApi } from '../api';
import { promptDialog } from '../utils/dialog';
import {
  formatTime,
  money,
  orderStatusMap,
  orderStatusType
} from '../utils/format';

const router = useRouter();
const rows = ref([]);
const loading = ref(false);

const summary = computed(() => ({
  total: rows.value.length,
  doing: rows.value.filter((row) => row.order_status === 'accepted').length,
  delivered: rows.value.filter((row) => row.order_status === 'delivered').length,
  completed: rows.value.filter((row) => row.order_status === 'completed').length
}));

async function load() {
  loading.value = true;
  try {
    rows.value = await orderApi.my();
  } catch (e) {
    ElMessage.error(e.message);
  } finally {
    loading.value = false;
  }
}

async function markDelivered(row) {
  let remark = '';
  try {
    const result = await promptDialog('请填写送达说明（选填）', '标记送达', {
      confirmButtonText: '确认送达',
      cancelButtonText: '取消',
      inputPlaceholder: '例如：已放在宿舍楼下阿姨处'
    });
    remark = result.value || '';
  } catch (e) {
    return;
  }
  try {
    await orderApi.deliver(row.order_id, { remark });
    ElMessage.success('已标记送达，等待发布者确认');
    await load();
  } catch (e) {
    ElMessage.error(e.message || '操作失败');
  }
}

async function cancelOrder(row) {
  let reason = '';
  try {
    const result = await promptDialog('请填写取消原因（选填）', '取消订单', {
      confirmButtonText: '确认取消',
      cancelButtonText: '返回',
      inputPlaceholder: '例如：临时有事无法继续配送'
    });
    reason = result.value || '';
  } catch (e) {
    return;
  }
  try {
    await orderApi.cancel(row.order_id, { reason });
    ElMessage.success('订单已取消，任务已重新回到任务大厅');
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
        <h1 class="page-title">我的接单</h1>
        <div class="page-desc">查看已经接下的跑腿任务，完成后及时标记送达</div>
      </div>
      <el-button round @click="router.push('/')">去任务大厅接单</el-button>
    </div>

    <div class="summary-row">
      <div class="summary-item">
        <div class="num">{{ summary.total }}</div>
        <div class="label">全部接单</div>
      </div>
      <div class="summary-item">
        <div class="num">{{ summary.doing }}</div>
        <div class="label">进行中</div>
      </div>
      <div class="summary-item">
        <div class="num">{{ summary.delivered }}</div>
        <div class="label">待发布者确认</div>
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
        row-key="order_id"
        :header-cell-style="{ background: '#171511', color: '#ffd43b', fontWeight: '800' }"
      >
        <el-table-column label="任务" min-width="320">
          <template #default="{ row }">
            <div class="cell-title">{{ row.title }}</div>
            <div class="cell-sub">
              <el-tag class="type-tag" :class="'type-' + row.type_id" size="small" round>{{ row.type_name }}</el-tag>
              <span>{{ row.pickup_location }} → {{ row.delivery_location }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="发布者" width="120">
          <template #default="{ row }">{{ row.publisher_real_name }}</template>
        </el-table-column>
        <el-table-column label="酬金" width="100">
          <template #default="{ row }">
            <span style="color: #ff5b22; font-weight: 800">¥{{ money(row.reward) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="订单状态" width="120">
          <template #default="{ row }">
            <el-tag :type="orderStatusType[row.order_status] || 'info'" round>
              {{ orderStatusMap[row.order_status] || row.order_status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="接单时间" width="150">
          <template #default="{ row }">{{ formatTime(row.accepted_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="router.push(`/tasks/${row.task_id}`)">查看</el-button>
            <el-button
              v-if="row.order_status === 'accepted'"
              link
              type="success"
              size="small"
              @click="markDelivered(row)"
            >
              标记送达
            </el-button>
            <el-button
              v-if="row.order_status === 'accepted'"
              link
              type="danger"
              size="small"
              @click="cancelOrder(row)"
            >
              取消
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="你还没有接过单">
            <el-button type="primary" round @click="router.push('/')">去任务大厅看看</el-button>
          </el-empty>
        </template>
      </el-table>
    </div>

    <div class="mobile-list" v-loading="loading">
      <div v-for="row in rows" :key="row.order_id" class="m-card">
        <div class="m-card-head">
          <div class="m-card-title">{{ row.title }}</div>
          <el-tag :type="orderStatusType[row.order_status] || 'info'" size="small" round>
            {{ orderStatusMap[row.order_status] || row.order_status }}
          </el-tag>
        </div>
        <div class="m-card-tags">
          <el-tag class="type-tag" :class="'type-' + row.type_id" size="small" round>
            {{ row.type_name }}
          </el-tag>
          <span class="m-card-price">¥{{ money(row.reward) }}</span>
        </div>
        <div class="m-card-route">{{ row.pickup_location }} → {{ row.delivery_location }}</div>
        <div class="m-card-grid">
          <div class="m-card-field">
            <span class="k">发布者</span>
            <span class="v">{{ row.publisher_real_name }}</span>
          </div>
          <div class="m-card-field">
            <span class="k">接单时间</span>
            <span class="v">{{ formatTime(row.accepted_at) }}</span>
          </div>
        </div>
        <div class="m-card-actions">
          <el-button size="small" type="primary" plain @click="router.push(`/tasks/${row.task_id}`)">
            查看
          </el-button>
          <el-button
            v-if="row.order_status === 'accepted'"
            size="small"
            type="success"
            plain
            @click="markDelivered(row)"
          >
            标记送达
          </el-button>
          <el-button
            v-if="row.order_status === 'accepted'"
            size="small"
            type="danger"
            plain
            @click="cancelOrder(row)"
          >
            取消
          </el-button>
        </div>
      </div>
      <el-empty v-if="!loading && !rows.length" description="你还没有接过单">
        <el-button type="primary" round @click="router.push('/')">去任务大厅看看</el-button>
      </el-empty>
    </div>
  </div>
</template>

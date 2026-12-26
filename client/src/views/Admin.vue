<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { confirmDialog } from '../utils/dialog';
import { adminApi } from '../api';
import authStore from '../store/auth';
import {
  formatTime,
  orderStatusMap,
  orderStatusType,
  roleMap,
  taskStatusMap,
  taskStatusType
} from '../utils/format';

const route = useRoute();
const activeTab = ref(
  ['stats', 'users', 'tasks', 'orders'].includes(route.query.tab) ? route.query.tab : 'stats'
);
const stats = ref(null);
const users = ref([]);
const tasks = ref([]);
const orders = ref([]);

const userKeyword = ref('');
const taskFilter = reactive({ status: '', keyword: '' });
const orderFilter = reactive({ status: '', keyword: '' });

const currentUserId = computed(() => (authStore.state.user ? authStore.state.user.id : 0));
const maxDaily = computed(() => {
  const list = stats.value ? stats.value.dailyTasks : [];
  return Math.max(1, ...list.map((item) => item.count));
});

const taskStatusOptions = [
  { value: '', label: '全部状态' },
  { value: 'pending', label: '待接单' },
  { value: 'accepted', label: '已接单' },
  { value: 'delivered', label: '已送达' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' }
];

const orderStatusOptions = [
  { value: '', label: '全部状态' },
  { value: 'accepted', label: '已接单' },
  { value: 'delivered', label: '已送达' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' }
];

const AUTO_REFRESH_INTERVAL = 15000;
let refreshTimer = null;

async function loadStats(silent = false) {
  try {
    stats.value = await adminApi.stats();
  } catch (e) {
    if (!silent) ElMessage.error(e.message);
  }
}

async function loadUsers(silent = false) {
  try {
    users.value = await adminApi.users({ keyword: userKeyword.value });
  } catch (e) {
    if (!silent) ElMessage.error(e.message);
  }
}

async function loadTasks(silent = false) {
  try {
    tasks.value = await adminApi.tasks({
      status: taskFilter.status,
      keyword: taskFilter.keyword
    });
  } catch (e) {
    if (!silent) ElMessage.error(e.message);
  }
}

async function loadOrders(silent = false) {
  try {
    orders.value = await adminApi.orders({
      status: orderFilter.status,
      keyword: orderFilter.keyword
    });
  } catch (e) {
    if (!silent) ElMessage.error(e.message);
  }
}

function refreshActiveTab(silent = true) {
  if (activeTab.value === 'stats') return loadStats(silent);
  if (activeTab.value === 'users') return loadUsers(silent);
  if (activeTab.value === 'tasks') return loadTasks(silent);
  if (activeTab.value === 'orders') return loadOrders(silent);
  return Promise.resolve();
}

async function toggleUser(row) {
  const next = Number(row.status) === 1 ? 0 : 1;
  const action = next === 0 ? '禁用' : '启用';
  try {
    await confirmDialog(`确定${action}用户“${row.real_name}”吗？`, `${action}用户`, {
      type: 'warning',
      confirmButtonText: `确认${action}`,
      cancelButtonText: '取消'
    });
  } catch (e) {
    return;
  }
  try {
    await adminApi.setUserStatus(row.id, next);
    ElMessage.success(`已${action}用户“${row.real_name}”`);
    await loadUsers();
    await loadStats();
  } catch (e) {
    ElMessage.error(e.message || '操作失败');
  }
}

async function removeUser(row) {
  try {
    await confirmDialog(
      `确定删除账号“${row.real_name}”（${row.username}）吗？删除后该账号发布的任务、接取的订单及相关评价将一并删除，其他用户被其接单的任务将恢复为待接单状态，且不可恢复。`,
      '删除账号',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消'
      }
    );
  } catch (e) {
    return;
  }
  try {
    await adminApi.deleteUser(row.id);
    ElMessage.success(`已删除账号“${row.real_name}”`);
    await Promise.all([loadUsers(), loadTasks(), loadOrders(), loadStats()]);
  } catch (e) {
    ElMessage.error(e.message || '删除失败');
  }
}

async function removeOrder(row) {
  try {
    await confirmDialog(
      `确定删除订单 #${row.order_id}（${row.title}）吗？删除后相关评价将一并删除，任务将恢复为待接单状态。`,
      '删除订单',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消'
      }
    );
  } catch (e) {
    return;
  }
  try {
    await adminApi.deleteOrder(row.order_id);
    ElMessage.success('订单已删除');
    await Promise.all([loadOrders(), loadTasks(), loadStats()]);
  } catch (e) {
    ElMessage.error(e.message || '删除失败');
  }
}

async function removeTask(row) {
  try {
    await confirmDialog(
      `确定删除任务“${row.title}”吗？删除后该任务的图片、关联订单和评价将一并删除，且不可恢复。`,
      '删除任务',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消'
      }
    );
  } catch (e) {
    return;
  }
  try {
    await adminApi.deleteTask(row.id);
    ElMessage.success('任务已删除');
    await Promise.all([loadTasks(), loadOrders(), loadStats()]);
  } catch (e) {
    ElMessage.error(e.message || '删除失败');
  }
}

onMounted(async () => {
  await Promise.all([loadStats(), loadUsers(), loadTasks(), loadOrders()]);
  refreshTimer = window.setInterval(() => {
    if (!document.hidden) refreshActiveTab(true);
  }, AUTO_REFRESH_INTERVAL);
});

watch(activeTab, () => {
  refreshActiveTab(true);
});

onBeforeUnmount(() => {
  if (refreshTimer) {
    window.clearInterval(refreshTimer);
    refreshTimer = null;
  }
});
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">管理后台</h1>
        <div class="page-desc">查看平台运营数据，管理用户、任务与订单</div>
      </div>
      <el-button round @click="loadStats(); loadUsers(); loadTasks(); loadOrders()">
        <el-icon><Refresh /></el-icon> 刷新数据
      </el-button>
    </div>

    <el-tabs v-model="activeTab" class="admin-tabs">
      <el-tab-pane label="数据统计" name="stats">
        <template v-if="stats">
          <div class="stat-grid">
            <div class="stat-card">
              <div class="stat-label">用户总数</div>
              <div class="stat-num">{{ stats.users.total }}</div>
              <div class="stat-sub">正常账号 {{ stats.users.active }} 个</div>
              <div class="stat-icon"><el-icon><User /></el-icon></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">任务总数</div>
              <div class="stat-num">{{ stats.tasks.total }}</div>
              <div class="stat-sub">待接单 {{ stats.tasks.pending }} 个</div>
              <div class="stat-icon"><el-icon><List /></el-icon></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">订单总数</div>
              <div class="stat-num">{{ stats.orders.total }}</div>
              <div class="stat-sub">已完成 {{ stats.orders.completed }} 个</div>
              <div class="stat-icon"><el-icon><Tickets /></el-icon></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">平均评分</div>
              <div class="stat-num">{{ stats.reviews.avgRating }}</div>
              <div class="stat-sub">共 {{ stats.reviews.total }} 条评价</div>
              <div class="stat-icon"><el-icon><Star /></el-icon></div>
            </div>
          </div>

          <div class="bar-chart">
            <div class="bar-chart-title">近 7 天任务发布量</div>
            <div class="bar-list">
              <div v-for="day in stats.dailyTasks" :key="day.date" class="bar-item">
                <div class="bar-num">{{ day.count }}</div>
                <div class="bar" :style="{ height: Math.max(4, (day.count / maxDaily) * 120) + 'px' }"></div>
                <div class="bar-label">{{ day.date.slice(5) }}</div>
              </div>
            </div>
          </div>

          <div class="summary-row">
            <div class="summary-item">
              <div class="num">{{ stats.tasks.pending }}</div>
              <div class="label">待接单任务</div>
            </div>
            <div class="summary-item">
              <div class="num">{{ stats.tasks.completed }}</div>
              <div class="label">已完成任务</div>
            </div>
            <div class="summary-item">
              <div class="num">{{ stats.tasks.cancelled }}</div>
              <div class="label">已取消任务</div>
            </div>
            <div class="summary-item">
              <div class="num">{{ stats.today.tasks }} / {{ stats.today.orders }}</div>
              <div class="label">今日新任务 / 今日接单</div>
            </div>
          </div>
        </template>
      </el-tab-pane>

      <el-tab-pane label="用户管理" name="users">
        <div class="table-card desktop-table">
          <div class="toolbar">
            <el-input
              v-model="userKeyword"
              placeholder="搜索用户名、真实姓名、手机号或学号"
              clearable
              style="width: 300px"
              @keyup.enter="loadUsers()"
              @clear="loadUsers()"
            >
              <template #prefix><el-icon><Search /></el-icon></template>
            </el-input>
            <el-button type="primary" @click="loadUsers()">搜索</el-button>
          </div>
          <el-table :data="users" row-key="id" :header-cell-style="{ background: '#171511', color: '#ffd43b', fontWeight: '800' }">
            <el-table-column prop="id" label="编号" width="70" />
            <el-table-column label="用户" min-width="150">
              <template #default="{ row }">
                <div>{{ row.real_name }}</div>
                <div class="muted" style="font-size: 12px">{{ row.username }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="phone" label="手机号" width="130" />
            <el-table-column prop="student_no" label="学号" width="130">
              <template #default="{ row }">{{ row.student_no || '-' }}</template>
            </el-table-column>
            <el-table-column label="角色" width="100">
              <template #default="{ row }">
                <el-tag :type="row.role === 'admin' ? 'danger' : 'success'" size="small" round>
                  {{ roleMap[row.role] || row.role }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="published_count" label="发布" width="70" />
            <el-table-column prop="accepted_count" label="接单" width="70" />
            <el-table-column label="评分" width="80">
              <template #default="{ row }">{{ row.rating === null ? '-' : row.rating }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="Number(row.status) === 1 ? 'success' : 'info'" size="small" round>
                  {{ Number(row.status) === 1 ? '正常' : '已禁用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160" fixed="right">
              <template #default="{ row }">
                <el-button
                  link
                  :type="Number(row.status) === 1 ? 'danger' : 'success'"
                  size="small"
                  :disabled="row.role === 'admin' || row.id === currentUserId"
                  @click="toggleUser(row)"
                >
                  {{ Number(row.status) === 1 ? '禁用' : '启用' }}
                </el-button>
                <el-button
                  link
                  type="danger"
                  size="small"
                  :disabled="row.role === 'admin' || row.id === currentUserId"
                  @click="removeUser(row)"
                >
                  删除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="mobile-list">
          <div v-for="row in users" :key="row.id" class="m-card">
            <div class="m-card-head">
              <div>
                <div class="m-card-title">{{ row.real_name }}</div>
                <div class="cell-sub">#{{ row.id }} · {{ row.username }}</div>
              </div>
              <el-tag :type="row.role === 'admin' ? 'danger' : 'success'" size="small" round>
                {{ roleMap[row.role] || row.role }}
              </el-tag>
            </div>
            <div class="m-card-grid">
              <div class="m-card-field">
                <span class="k">手机号</span>
                <span class="v">{{ row.phone }}</span>
              </div>
              <div class="m-card-field">
                <span class="k">学号</span>
                <span class="v">{{ row.student_no || '-' }}</span>
              </div>
              <div class="m-card-field">
                <span class="k">发布 / 接单</span>
                <span class="v">{{ row.published_count }} / {{ row.accepted_count }}</span>
              </div>
              <div class="m-card-field">
                <span class="k">评分 / 状态</span>
                <span class="v">
                  {{ row.rating === null ? '-' : row.rating }} ·
                  {{ Number(row.status) === 1 ? '正常' : '已禁用' }}
                </span>
              </div>
            </div>
            <div class="m-card-actions">
              <el-button
                size="small"
                :type="Number(row.status) === 1 ? 'danger' : 'success'"
                plain
                :disabled="row.role === 'admin' || row.id === currentUserId"
                @click="toggleUser(row)"
              >
                {{ Number(row.status) === 1 ? '禁用' : '启用' }}
              </el-button>
              <el-button
                size="small"
                type="danger"
                plain
                :disabled="row.role === 'admin' || row.id === currentUserId"
                @click="removeUser(row)"
              >
                删除
              </el-button>
            </div>
          </div>
          <el-empty v-if="!users.length" description="暂无用户" />
        </div>
      </el-tab-pane>

      <el-tab-pane label="任务管理" name="tasks">
        <div class="table-card desktop-table">
          <div class="toolbar">
            <el-select v-model="taskFilter.status" placeholder="全部状态" style="width: 150px" @change="loadTasks()">
              <el-option v-for="item in taskStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-input
              v-model="taskFilter.keyword"
              placeholder="搜索任务标题、发布者"
              clearable
              style="width: 260px"
              @keyup.enter="loadTasks()"
              @clear="loadTasks()"
            >
              <template #prefix><el-icon><Search /></el-icon></template>
            </el-input>
            <el-button type="primary" @click="loadTasks()">搜索</el-button>
          </div>
          <el-table :data="tasks" row-key="id" :header-cell-style="{ background: '#171511', color: '#ffd43b', fontWeight: '800' }">
            <el-table-column prop="id" label="编号" width="70" />
            <el-table-column prop="title" label="任务标题" min-width="230" />
            <el-table-column prop="type_name" label="类型" width="110" />
            <el-table-column prop="publisher_real_name" label="发布者" width="110" />
            <el-table-column label="酬金" width="90">
              <template #default="{ row }">¥{{ row.reward }}</template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="taskStatusType[row.status] || 'info'" size="small" round>
                  {{ taskStatusMap[row.status] || row.status }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="接单人" width="110">
              <template #default="{ row }">{{ row.runner_real_name || '-' }}</template>
            </el-table-column>
            <el-table-column label="发布时间" width="150">
              <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button link type="danger" size="small" @click="removeTask(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="mobile-list">
          <div v-for="row in tasks" :key="row.id" class="m-card">
            <div class="m-card-head">
              <div class="m-card-title">#{{ row.id }} {{ row.title }}</div>
              <el-tag :type="taskStatusType[row.status] || 'info'" size="small" round>
                {{ taskStatusMap[row.status] || row.status }}
              </el-tag>
            </div>
            <div class="m-card-tags">
              <el-tag class="type-tag" :class="'type-' + row.type_id" size="small" round>
                {{ row.type_name }}
              </el-tag>
              <span class="m-card-price">¥{{ row.reward }}</span>
            </div>
            <div class="m-card-grid">
              <div class="m-card-field">
                <span class="k">发布者</span>
                <span class="v">{{ row.publisher_real_name }}</span>
              </div>
              <div class="m-card-field">
                <span class="k">接单人</span>
                <span class="v">{{ row.runner_real_name || '-' }}</span>
              </div>
              <div class="m-card-field">
                <span class="k">发布时间</span>
                <span class="v">{{ formatTime(row.created_at) }}</span>
              </div>
            </div>
            <div class="m-card-actions">
              <el-button size="small" type="danger" plain @click="removeTask(row)">删除任务</el-button>
            </div>
          </div>
          <el-empty v-if="!tasks.length" description="暂无任务" />
        </div>
      </el-tab-pane>

      <el-tab-pane label="订单管理" name="orders">
        <div class="table-card desktop-table">
          <div class="toolbar">
            <el-select v-model="orderFilter.status" placeholder="全部状态" style="width: 150px" @change="loadOrders()">
              <el-option v-for="item in orderStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-input
              v-model="orderFilter.keyword"
              placeholder="搜索任务标题、发布者、接单人"
              clearable
              style="width: 280px"
              @keyup.enter="loadOrders()"
              @clear="loadOrders()"
            >
              <template #prefix><el-icon><Search /></el-icon></template>
            </el-input>
            <el-button type="primary" @click="loadOrders()">搜索</el-button>
          </div>
          <el-table :data="orders" row-key="order_id" :header-cell-style="{ background: '#171511', color: '#ffd43b', fontWeight: '800' }">
            <el-table-column prop="order_id" label="订单号" width="80" />
            <el-table-column prop="title" label="任务标题" min-width="220" />
            <el-table-column prop="publisher_real_name" label="发布者" width="110" />
            <el-table-column prop="runner_real_name" label="接单人" width="110" />
            <el-table-column label="酬金" width="90">
              <template #default="{ row }">¥{{ row.reward }}</template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="orderStatusType[row.order_status] || 'info'" size="small" round>
                  {{ orderStatusMap[row.order_status] || row.order_status }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="接单时间" width="150">
              <template #default="{ row }">{{ formatTime(row.accepted_at) }}</template>
            </el-table-column>
            <el-table-column label="完成时间" width="150">
              <template #default="{ row }">{{ formatTime(row.completed_at) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button link type="danger" size="small" @click="removeOrder(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="mobile-list">
          <div v-for="row in orders" :key="row.order_id" class="m-card">
            <div class="m-card-head">
              <div class="m-card-title">#{{ row.order_id }} {{ row.title }}</div>
              <el-tag :type="orderStatusType[row.order_status] || 'info'" size="small" round>
                {{ orderStatusMap[row.order_status] || row.order_status }}
              </el-tag>
            </div>
            <div class="m-card-tags">
              <span class="m-card-price">¥{{ row.reward }}</span>
            </div>
            <div class="m-card-grid">
              <div class="m-card-field">
                <span class="k">发布者</span>
                <span class="v">{{ row.publisher_real_name }}</span>
              </div>
              <div class="m-card-field">
                <span class="k">接单人</span>
                <span class="v">{{ row.runner_real_name }}</span>
              </div>
              <div class="m-card-field">
                <span class="k">接单时间</span>
                <span class="v">{{ formatTime(row.accepted_at) }}</span>
              </div>
              <div class="m-card-field">
                <span class="k">完成时间</span>
                <span class="v">{{ formatTime(row.completed_at) }}</span>
              </div>
            </div>
            <div class="m-card-actions">
              <el-button size="small" type="danger" plain @click="removeOrder(row)">删除订单</el-button>
            </div>
          </div>
          <el-empty v-if="!orders.length" description="暂无订单" />
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

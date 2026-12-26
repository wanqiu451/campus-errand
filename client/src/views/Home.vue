<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { taskApi, taskTypeApi } from '../api';
import authStore from '../store/auth';
import TaskCard from '../components/TaskCard.vue';
import { formatDeadline, money, taskStatusMap } from '../utils/format';

const router = useRouter();
const types = ref([]);
const tasks = ref([]);
const total = ref(0);
const loading = ref(false);
const featured = ref(null);

const filters = reactive({
  type_id: '',
  status: 'pending',
  keyword: '',
  page: 1,
  page_size: 6
});

const statusOptions = [
  { value: 'pending', label: '待接单' },
  { value: 'accepted', label: '已接单' },
  { value: 'delivered', label: '已送达' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' }
];

const isLoggedIn = computed(() => !!authStore.state.user);
const isAdmin = computed(() => !!authStore.state.user && authStore.state.user.role === 'admin');

const heroDisplay = computed(() => featured.value || {
  id: 0,
  title: '菜鸟驿站代取快递（两件）',
  type_name: '快递代取',
  pickup_location: '校门口菜鸟驿站',
  delivery_location: '3号宿舍楼502',
  deadline: '2026-12-23 09:29:00',
  reward: 3,
  status: 'pending'
});

const heroStatus = computed(
  () => taskStatusMap[heroDisplay.value.status] || '待接单'
);

async function loadTypes() {
  try {
    types.value = await taskTypeApi.list();
  } catch (e) {
    ElMessage.error(e.message);
  }
}

async function loadTasks() {
  loading.value = true;
  try {
    const params = {
      page: filters.page,
      page_size: filters.page_size,
      status: filters.status
    };
    if (filters.type_id) params.type_id = filters.type_id;
    if (filters.keyword.trim()) params.keyword = filters.keyword.trim();
    const data = await taskApi.list(params);
    tasks.value = data.items;
    total.value = data.total;

    if (
      filters.status === 'pending' &&
      !filters.type_id &&
      !filters.keyword.trim() &&
      filters.page === 1 &&
      data.items.length
    ) {
      featured.value = data.items[0];
    }
  } catch (e) {
    ElMessage.error(e.message);
  } finally {
    loading.value = false;
  }
}

function selectType(id) {
  filters.type_id = id;
  filters.page = 1;
  loadTasks();
}

function search() {
  filters.page = 1;
  loadTasks();
}

function reset() {
  filters.type_id = '';
  filters.status = 'pending';
  filters.keyword = '';
  filters.page = 1;
  loadTasks();
}

function onPageChange(page) {
  filters.page = page;
  loadTasks();
}

function goPublish() {
  if (isLoggedIn.value) router.push('/publish');
  else router.push({ path: '/login', query: { redirect: '/publish' } });
}

onMounted(async () => {
  await loadTypes();
  await loadTasks();
});
</script>

<template>
  <div>
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow">
          <span class="sticker">NO.01</span> CAMPUS ERRAND CLUB — 2026
        </div>
        <h1>
          快递到了？<br />
          让<span class="marker">顺路的人</span><br />
          帮你带。
        </h1>
        <p class="lead">
          把身边的取件、代买、代送需求交给同校同学。发布任务三分钟，接单、送达、确认全程可追踪。
        </p>
        <div class="hero-actions">
          <template v-if="isAdmin">
            <button class="btn btn-primary btn-lg" @click="router.push('/admin')">
              进入管理后台 <span class="arrow">→</span>
            </button>
          </template>
          <template v-else>
            <button class="btn btn-primary btn-lg" @click="goPublish">
              发布跑腿任务 <span class="arrow">→</span>
            </button>
            <button class="btn btn-lg" @click="router.push(isLoggedIn ? '/my/orders' : '/register')">
              {{ isLoggedIn ? '查看我的接单' : '去接单赚酬金' }}
            </button>
          </template>
        </div>
        <div class="hero-stats">
          <div class="hero-stat">
            <strong>{{ String(total).padStart(2, '0') }}</strong>
            <span>当前任务</span>
          </div>
          <div class="hero-stat">
            <strong>{{ String(types.length).padStart(2, '0') }}</strong>
            <span>跑腿类型</span>
          </div>
          <div class="hero-stat">
            <strong>03</strong>
            <span>发布 · 接单 · 送达</span>
          </div>
        </div>
      </div>

      <div class="hero-visual">
        <div class="hero-bg-text">ERRAND</div>
        <div class="hero-blob blue"></div>
        <div class="hero-blob orange"></div>

        <div class="ticket hero-ticket">
          <div class="ticket-header">
            <div>
              <div class="ticket-kicker">EXPRESS TICKET</div>
              <div class="ticket-type">{{ heroDisplay.type_name }}</div>
            </div>
            <div class="stamp">{{ heroStatus }}</div>
          </div>
          <div class="ticket-route">
            <div class="route-city">{{ heroDisplay.pickup_location }}</div>
            <div class="route-line"></div>
            <div class="route-city right">{{ heroDisplay.delivery_location }}</div>
          </div>
          <div class="ticket-title">{{ heroDisplay.title }}</div>
          <div class="ticket-meta">
            <div>
              <span class="ticket-label">取件码</span>
              <span class="ticket-value">接单后可见</span>
            </div>
            <div>
              <span class="ticket-label">截止</span>
              <span class="ticket-value">{{ formatDeadline(heroDisplay.deadline) }}</span>
            </div>
          </div>
          <div class="perforation"></div>
          <div class="ticket-bottom">
            <div class="ticket-price"><small>酬金</small>¥{{ money(heroDisplay.reward) }}</div>
            <div class="ticket-bottom-right">
              <div class="barcode"></div>
              <div class="ticket-no">NO. {{ String(heroDisplay.id || 1).padStart(3, '0') }} / CAMPUS POST</div>
            </div>
          </div>
        </div>

        <div class="tape">校园跑腿 · 速递面单</div>
        <div class="circle-sticker">顺路<br />带一单</div>
      </div>
    </section>

    <section class="task-section">
      <div class="section-heading">
        <div class="section-no">01</div>
        <div class="section-title-wrap">
          <h2>今日任务</h2>
          <div class="section-en">TODAY'S ERRANDS</div>
        </div>
        <div class="filters">
          <el-select v-model="filters.status" class="brutal-select" style="width: 136px" @change="search">
            <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-input
            v-model="filters.keyword"
            class="brutal-search"
            placeholder="搜索任务、地点"
            clearable
            @keyup.enter="search"
            @clear="search"
          >
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <button class="btn btn-primary btn-sm" @click="search">搜索任务</button>
          <button class="btn btn-sm" @click="reset">重置</button>
        </div>
      </div>

      <div class="type-chips">
        <button class="type-chip" :class="{ active: filters.type_id === '' }" @click="selectType('')">全部任务</button>
        <button
          v-for="t in types"
          :key="t.id"
          class="type-chip"
          :class="{ active: filters.type_id === t.id }"
          @click="selectType(t.id)"
        >
          {{ t.name }}
        </button>
      </div>

      <div v-loading="loading" style="min-height: 240px">
        <div v-if="tasks.length" class="ticket-grid">
          <TaskCard v-for="task in tasks" :key="task.id" :task="task" />
        </div>
        <el-empty v-else-if="!loading" description="暂无符合条件的任务，换个筛选条件试试吧" />
      </div>

      <div v-if="total > filters.page_size" class="pagination-row">
        <el-pagination
          background
          layout="prev, pager, next, total"
          :total="total"
          :page-size="filters.page_size"
          :current-page="filters.page"
          @current-change="onPageChange"
        />
      </div>
    </section>
  </div>
</template>

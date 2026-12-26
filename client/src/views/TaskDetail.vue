<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { orderApi, taskApi } from '../api';
import authStore from '../store/auth';
import { confirmDialog, promptDialog } from '../utils/dialog';
import {
  formatDeadline,
  formatTime,
  money,
  orderStatusMap,
  orderStatusType,
  taskStatusMap,
  taskStatusType
} from '../utils/format';

const route = useRoute();
const router = useRouter();

const loading = ref(true);
const actionLoading = ref(false);
const data = ref(null);
const currentImage = ref(0);

const reviewVisible = ref(false);
const reviewForm = reactive({ rating: 5, content: '' });

const task = computed(() => (data.value ? data.value.task : null));
const images = computed(() => (data.value ? data.value.images : []));
const order = computed(() => (data.value ? data.value.order : null));
const review = computed(() => (data.value ? data.value.review : null));
const permissions = computed(() => (data.value ? data.value.permissions : {}));
const user = computed(() => authStore.state.user);

const stepList = [
  { key: 'pending', label: '待接单' },
  { key: 'accepted', label: '已接单' },
  { key: 'delivered', label: '已送达' },
  { key: 'completed', label: '已完成' }
];

const stepIndex = computed(() => {
  if (!task.value || task.value.status === 'cancelled') return -1;
  return stepList.findIndex((item) => item.key === task.value.status);
});

async function load() {
  loading.value = true;
  try {
    data.value = await taskApi.detail(route.params.id);
    currentImage.value = 0;
  } catch (e) {
    ElMessage.error(e.message);
  } finally {
    loading.value = false;
  }
}

function ensureLogin() {
  if (user.value) return true;
  ElMessage.warning('请先登录');
  router.push({ path: '/login', query: { redirect: route.fullPath } });
  return false;
}

async function runAction(fn, successMessage) {
  actionLoading.value = true;
  try {
    await fn();
    ElMessage.success(successMessage);
    await load();
  } catch (e) {
    ElMessage.error(e.message || '操作失败');
  } finally {
    actionLoading.value = false;
  }
}

async function acceptTask() {
  if (!ensureLogin()) return;
  try {
    await confirmDialog('确认接下这个跑腿任务吗？接单后请按时完成。', '确认接单', {
      type: 'info',
      confirmButtonText: '确认接单',
      cancelButtonText: '再想想'
    });
  } catch (e) {
    return;
  }
  await runAction(() => taskApi.accept(task.value.id), '接单成功，请尽快完成任务');
}

function editTask() {
  router.push(`/tasks/${task.value.id}/edit`);
}

async function cancelTask() {
  try {
    await confirmDialog('确定取消这个任务吗？取消后任务将从大厅下架。', '取消任务', {
      type: 'warning',
      confirmButtonText: '确认取消',
      cancelButtonText: '返回'
    });
  } catch (e) {
    return;
  }
  await runAction(() => taskApi.cancel(task.value.id), '任务已取消');
}

async function markDelivered() {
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
  await runAction(() => orderApi.deliver(order.value.id, { remark }), '已标记送达，等待发布者确认');
}

async function confirmComplete() {
  try {
    await confirmDialog('确认任务已经送达并验收完成吗？完成后将进入评价环节。', '确认完成', {
      type: 'success',
      confirmButtonText: '确认完成',
      cancelButtonText: '取消'
    });
  } catch (e) {
    return;
  }
  await runAction(() => orderApi.complete(order.value.id), '订单已完成');
}

async function cancelOrder() {
  let reason = '';
  try {
    const result = await promptDialog('取消后订单将失效，任务会重新回到任务大厅等待其他同学接单。请填写取消原因（选填）', '取消订单', {
      confirmButtonText: '确认取消',
      cancelButtonText: '返回',
      inputPlaceholder: '例如：临时有事无法继续配送'
    });
    reason = result.value || '';
  } catch (e) {
    return;
  }
  await runAction(() => orderApi.cancel(order.value.id, { reason }), '订单已取消，任务已重新回到任务大厅');
}

function openReview() {
  reviewForm.rating = 5;
  reviewForm.content = '';
  reviewVisible.value = true;
}

async function submitReview() {
  if (!reviewForm.rating) {
    ElMessage.warning('请选择评分');
    return;
  }
  actionLoading.value = true;
  try {
    await orderApi.review(order.value.id, {
      rating: reviewForm.rating,
      content: reviewForm.content
    });
    ElMessage.success('评价成功');
    reviewVisible.value = false;
    await load();
  } catch (e) {
    ElMessage.error(e.message || '评价失败');
  } finally {
    actionLoading.value = false;
  }
}

watch(
  () => route.params.id,
  () => {
    if (route.name === 'task-detail') load();
  }
);

onMounted(load);
</script>

<template>
  <div v-loading="loading" style="min-height: 320px">
    <div style="margin-bottom: 14px">
      <el-button text @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon> 返回任务大厅
      </el-button>
    </div>

    <div v-if="data && task" class="detail-layout">
      <div>
        <div class="detail-gallery">
          <template v-if="images.length">
            <img class="main-img current-image" :src="images[currentImage].image_url" alt="" />
            <div class="thumb-row">
              <div
                v-for="(img, index) in images"
                :key="img.id"
                class="thumb"
                :class="{ active: index === currentImage }"
                @click="currentImage = index"
              >
                <img :src="img.image_url" alt="" />
              </div>
            </div>
          </template>
          <div v-else class="empty-img">
            <el-icon class="icon"><Picture /></el-icon>
            <div style="margin-top: 10px">
              {{ data && data.images_hidden ? '登录后查看任务图片' : '发布者没有上传图片' }}
            </div>
          </div>
        </div>

        <div class="detail-card">
          <h1 class="detail-title">{{ task.title }}</h1>
          <div class="detail-tags">
            <el-tag class="type-tag" :class="'type-' + task.type_id" round>{{ task.type_name }}</el-tag>
            <el-tag :type="taskStatusType[task.status] || 'info'" round>
              {{ taskStatusMap[task.status] || task.status }}
            </el-tag>
            <el-tag type="info" effect="plain" round>{{ task.view_count }} 次浏览</el-tag>
          </div>

          <div class="detail-desc">{{ task.description }}</div>

          <div class="detail-info">
            <div class="info-row">
              <div class="info-label">取件/购买地点</div>
              <div class="info-value">{{ task.pickup_location }}</div>
            </div>
            <div class="info-row">
              <div class="info-label">取件码</div>
              <div class="info-value">
                <template v-if="task.pickup_code">
                  <el-tag type="warning" effect="plain">{{ task.pickup_code }}</el-tag>
                </template>
                <span v-else class="muted">接单后可见</span>
              </div>
            </div>
            <div class="info-row">
              <div class="info-label">送达地点</div>
              <div class="info-value">{{ task.delivery_location }}</div>
            </div>
            <div class="info-row">
              <div class="info-label">截止时间</div>
              <div class="info-value">{{ formatTime(task.deadline) }}</div>
            </div>
            <div class="info-row">
              <div class="info-label">联系人</div>
              <div class="info-value">
                {{ task.contact_name }}
                <template v-if="task.contact_phone"> · {{ task.contact_phone }}</template>
                <span v-else class="muted">（接单后可见）</span>
              </div>
            </div>
            <div class="info-row">
              <div class="info-label">发布时间</div>
              <div class="info-value">{{ formatTime(task.created_at) }}</div>
            </div>
            <div class="info-row">
              <div class="info-label">发布者</div>
              <div class="info-value">
                <el-avatar :size="24" style="vertical-align: middle; margin-right: 6px">
                  {{ (task.publisher_real_name || '用').slice(0, 1) }}
                </el-avatar>
                {{ task.publisher_real_name }}
              </div>
            </div>
          </div>

          <div v-if="order" class="detail-info">
            <h3 class="side-title" style="margin-bottom: 12px">接单信息</h3>
            <div class="info-row">
              <div class="info-label">接单人</div>
              <div class="info-value">{{ order.runner_real_name }}</div>
            </div>
            <div class="info-row">
              <div class="info-label">订单状态</div>
              <div class="info-value">
                <el-tag :type="orderStatusType[order.status] || 'info'" size="small">
                  {{ orderStatusMap[order.status] || order.status }}
                </el-tag>
              </div>
            </div>
            <div class="info-row">
              <div class="info-label">接单时间</div>
              <div class="info-value">{{ formatTime(order.accepted_at) }}</div>
            </div>
            <div v-if="order.delivered_at" class="info-row">
              <div class="info-label">送达时间</div>
              <div class="info-value">{{ formatTime(order.delivered_at) }}</div>
            </div>
            <div v-if="order.runner_remark" class="info-row">
              <div class="info-label">送达备注</div>
              <div class="info-value">{{ order.runner_remark }}</div>
            </div>
            <div v-if="order.cancelled_at" class="info-row">
              <div class="info-label">取消时间</div>
              <div class="info-value">{{ formatTime(order.cancelled_at) }}</div>
            </div>
            <div v-if="order.cancel_reason" class="info-row">
              <div class="info-label">取消原因</div>
              <div class="info-value">{{ order.cancel_reason }}</div>
            </div>
          </div>

          <div v-if="review" class="detail-info">
            <h3 class="side-title" style="margin-bottom: 12px">订单评价</h3>
            <div style="margin-bottom: 8px">
              <el-rate :model-value="review.rating" disabled />
            </div>
            <div class="info-value">{{ review.content || '发布者没有填写文字评价' }}</div>
            <div class="muted" style="margin-top: 6px; font-size: 12px">
              评价时间：{{ formatTime(review.created_at) }}
            </div>
          </div>
        </div>
      </div>

      <div class="side-card">
        <div style="text-align: center; padding-bottom: 16px; border-bottom: 2px dashed rgba(23, 21, 17, 0.45)">
          <div class="muted" style="font-size: 13px">任务酬金</div>
          <div class="reward-big">¥{{ money(task.reward) }}</div>
        </div>

        <div v-if="task.status !== 'cancelled'" style="margin-top: 18px">
          <div v-for="(step, index) in stepList" :key="step.key" style="display: flex; align-items: flex-start; margin-bottom: 12px">
            <div
              style="width: 24px; height: 24px; border-radius: 50%; margin-right: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700"
              :style="{
                background: index <= stepIndex ? '#171511' : '#e6dcc9',
                color: index <= stepIndex ? '#ffd43b' : '#8a7f70'
              }"
            >
              {{ index + 1 }}
            </div>
            <div style="font-size: 13px; line-height: 24px" :style="{ color: index <= stepIndex ? '#171511' : '#8a7f70', fontWeight: index === stepIndex ? '800' : '400' }">
              {{ step.label }}
            </div>
          </div>
        </div>
        <div v-else class="side-status-box" style="text-align: center; color: #171511; background: #ffe5a3">
          该任务已取消
        </div>

        <div
          v-if="user && user.role === 'admin'"
          class="side-status-box"
          style="background: #ffd43b; color: #171511"
        >
          管理员账号仅用于平台管理，不能发布任务或接单。
        </div>

        <div class="side-actions">
          <template v-if="!user && task.status === 'pending'">
            <el-button type="primary" round @click="acceptTask">
              <el-icon><User /></el-icon> 登录后接单
            </el-button>
          </template>
          <template v-if="user">
            <el-button
              v-if="permissions.can_accept"
              type="primary"
              round
              :loading="actionLoading"
              @click="acceptTask"
            >
              <el-icon><Promotion /></el-icon> 立即接单
            </el-button>
            <el-button v-if="permissions.can_edit" round @click="editTask">
              <el-icon><Edit /></el-icon> 编辑任务
            </el-button>
            <el-button
              v-if="permissions.can_cancel_task"
              type="danger"
              plain
              round
              :loading="actionLoading"
              @click="cancelTask"
            >
              取消任务
            </el-button>
            <el-button
              v-if="permissions.can_deliver"
              type="primary"
              round
              :loading="actionLoading"
              @click="markDelivered"
            >
              <el-icon><CircleCheck /></el-icon> 标记已送达
            </el-button>
            <el-button
              v-if="permissions.can_complete"
              type="success"
              round
              :loading="actionLoading"
              @click="confirmComplete"
            >
              <el-icon><Select /></el-icon> 确认完成
            </el-button>
            <el-button
              v-if="permissions.can_cancel_order"
              type="danger"
              plain
              round
              :loading="actionLoading"
              @click="cancelOrder"
            >
              取消订单
            </el-button>
            <el-button
              v-if="permissions.can_review"
              type="warning"
              round
              :loading="actionLoading"
              @click="openReview"
            >
              <el-icon><Star /></el-icon> 评价本次服务
            </el-button>
          </template>
          <el-button
            v-if="!user"
            round
            @click="router.push({ path: '/login', query: { redirect: route.fullPath } })"
          >
            登录后操作
          </el-button>
        </div>

        <div class="side-status-box">
          <div>温馨提示：</div>
          <div>1. 接单前请确认取件地点和送达时间；</div>
          <div>2. 取件码与联系电话仅对发布者和接单人可见；</div>
          <div>3. 送达后请及时在订单中标记送达。</div>
          <div>4. 已接单订单取消后，任务会重新回到任务大厅。</div>
          <div v-if="!user">5. 当前为游客模式，姓名、门牌号等敏感信息已脱敏，登录后可查看完整信息。</div>
        </div>
      </div>
    </div>

    <el-result v-else-if="!loading" icon="warning" title="任务不存在" sub-title="该任务可能已被删除或链接有误">
      <template #extra>
        <el-button type="primary" @click="router.push('/')">返回任务大厅</el-button>
      </template>
    </el-result>

    <el-dialog v-model="reviewVisible" title="评价本次跑腿服务" width="460px">
      <div style="margin-bottom: 8px; font-size: 14px; color: #6f6659">服务评分</div>
      <el-rate
        v-model="reviewForm.rating"
        show-text
        :texts="['很差', '较差', '一般', '满意', '非常满意']"
        style="margin-bottom: 16px"
      />
      <el-input
        v-model="reviewForm.content"
        type="textarea"
        :rows="4"
        maxlength="300"
        show-word-limit
        placeholder="说说接单人的服务态度、送达速度等（选填）"
      />
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="actionLoading" @click="submitReview">提交评价</el-button>
      </template>
    </el-dialog>
  </div>
</template>

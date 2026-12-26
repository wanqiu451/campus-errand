<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { formatDeadline, money, taskStatusMap } from '../utils/format';

const props = defineProps({
  task: { type: Object, required: true }
});

const router = useRouter();
const statusText = computed(() => taskStatusMap[props.task.status] || props.task.status);
const publisherInitial = computed(() => (props.task.publisher_real_name || '用').slice(0, 1));
const typeClass = computed(() => 'type-' + props.task.type_id);
const statusClass = computed(() => 'st-' + props.task.status);
const taskNo = computed(() => 'NO. ' + String(props.task.id || 0).padStart(3, '0'));
</script>

<template>
  <article class="task-ticket" @click="router.push('/tasks/' + task.id)">
    <div class="tc-head">
      <span class="type-tag" :class="typeClass">{{ task.type_name }}</span>
      <span class="tc-no">{{ taskNo }}</span>
      <span class="status-stamp" :class="statusClass">{{ statusText }}</span>
    </div>

    <div class="tc-body">
      <div class="tc-text">
        <h3>{{ task.title }}</h3>
        <p>{{ task.description }}</p>
      </div>
      <img v-if="task.cover_image" class="tc-thumb" :src="task.cover_image" alt="" />
      <div v-else class="tc-thumb tc-thumb-empty" :class="{ 'tc-thumb-locked': task.images_hidden }">
        {{ task.images_hidden ? '登录可见' : '跑' }}
      </div>
    </div>

    <div class="tc-route">
      <span class="pin"></span>{{ task.pickup_location }}
      <span class="route-arrow">→</span> {{ task.delivery_location }}
    </div>

    <div class="tc-perf"></div>

    <div class="tc-foot">
      <div class="tc-price"><small>酬金</small>¥{{ money(task.reward) }}</div>
      <div class="tc-meta">
        <span>截止 {{ formatDeadline(task.deadline) }}</span>
        <br />
        <span class="publisher">
          <span class="mini-avatar">{{ publisherInitial }}</span>{{ task.publisher_real_name }}
        </span>
      </div>
    </div>
    <div class="tc-barcode"></div>
  </article>
</template>

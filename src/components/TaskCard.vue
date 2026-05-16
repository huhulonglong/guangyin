<script setup lang="ts">
import { computed } from 'vue'
import type { Task } from '@/db/schema'
import { dayjs, fromNow } from '@/utils/time'

const props = defineProps<{ task: Task }>()
const emit  = defineEmits<{ (e: 'toggle', id: number): void; (e: 'open', id: number): void }>()

const t = computed(() => props.task)
const isOverdue = computed(() => !!(t.value.dueAt && t.value.dueAt < Date.now() && t.value.status !== 'done'))
const dueLabel = computed(() => {
  if (!t.value.dueAt) return ''
  const d = dayjs(t.value.dueAt)
  if (d.isSame(dayjs(), 'day')) return `今 ${d.format('HH:mm')}`
  if (d.isSame(dayjs().add(1, 'day'), 'day')) return `明 ${d.format('HH:mm')}`
  return d.format('M/D HH:mm')
})

const priorityLabel = computed(() => ({
  critical: '要紧', high: '重要', normal: '常规', low: '随时'
} as Record<string, string>)[t.value.priority] || '常规')
</script>

<template>
  <article class="task-card" :class="{ done: t.status === 'done', overdue: isOverdue, encrypted: t.encrypted }">
    <button class="check" :aria-label="t.status === 'done' ? '撤销' : '完成'"
            @click.stop="emit('toggle', t.id!)">
      <span class="ring" :class="{ filled: t.status === 'done' }">
        <svg v-if="t.status === 'done'" width="11" height="11" viewBox="0 0 11 11" fill="none">
          <path d="M1 5.5L4.2 8.5L10 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
    </button>

    <div class="body" @click="emit('open', t.id!)">
      <div class="row between">
        <h3 class="title" :class="{ strike: t.status === 'done' }">
          <span v-if="t.encrypted" class="lock">🔒</span>{{ t.encrypted ? '已加密事务' : t.title }}
        </h3>
        <span v-if="t.priority === 'critical' || t.priority === 'high'"
              class="seal">{{ priorityLabel }}</span>
      </div>

      <div v-if="t.note && !t.encrypted" class="note">{{ t.note }}</div>

      <div class="meta row gap-3 wrap">
        <span v-if="dueLabel" class="meta-item" :class="{ overdue: isOverdue }">⏱ {{ dueLabel }}</span>
        <span v-if="t.category" class="meta-item">{{ catLabel(t.category) }}</span>
        <span v-for="tag in t.tags.slice(0, 3)" :key="tag" class="tag">{{ tag }}</span>
      </div>
    </div>
  </article>
</template>

<script lang="ts">
function catLabel(c: string) {
  return ({
    work: '工作', life: '生活', study: '学习', health: '健康',
    finance: '财务', teaching: '教学', research: '科研', admin: '行政', other: '其他'
  } as Record<string, string>)[c] || c
}
</script>

<style scoped>
.task-card {
  display: flex; gap: var(--sp-4);
  padding: var(--sp-4) var(--sp-5);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  transition: all var(--dur-2) var(--ease-out);
}
.task-card:hover { border-color: var(--border-strong); }
.task-card.done   { background: var(--surface-soft); }
.task-card.overdue { border-left: 3px solid var(--accent); }

.check { padding-top: 2px; }
.ring {
  width: 18px; height: 18px; border-radius: 50%;
  border: 1.5px solid var(--border-strong);
  display: inline-flex; align-items: center; justify-content: center;
  transition: all var(--dur-1) var(--ease-out);
  color: transparent;
}
.ring.filled { background: var(--text-1); border-color: var(--text-1); color: var(--surface); }

.body { flex: 1; min-width: 0; cursor: pointer; }
.title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 17px; font-weight: 500;
  color: var(--text-1);
  line-height: var(--lh-snug);
  letter-spacing: .02em;
}
.title.strike { text-decoration: line-through; color: var(--text-3); }
.lock { margin-right: 4px; opacity: .8; }

.note {
  margin-top: 4px;
  font-size: var(--fs-sm);
  color: var(--text-2);
  line-height: var(--lh-normal);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.meta { margin-top: var(--sp-3); }
.meta-item { font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .04em; }
.meta-item.overdue { color: var(--accent); }
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTaskStore } from '@/stores/tasks'
import type { TaskCategory, TaskPriority } from '@/db/schema'
import { dayjs } from '@/utils/time'

const router = useRouter()
const tasks = useTaskStore()

const text = ref('')
const note = ref('')
const category = ref<TaskCategory>('teaching')
const priority = ref<TaskPriority>('normal')
const dueAt = ref('')
const tagsInput = ref('')
const encrypted = ref(false)
const reminderEnabled = ref(false)
const remindAt = ref('')

const aiBusy = ref(false)
const aiHint = ref('')
const aiSuggest = ref<{ category?: TaskCategory; priority?: TaskPriority; tags?: string[]; dueAt?: string; cleanTitle?: string } | null>(null)

const cats: { v: TaskCategory; l: string }[] = [
  { v: 'teaching', l: '教学' }, { v: 'research', l: '科研' }, { v: 'admin', l: '行政' },
  { v: 'work', l: '工作' }, { v: 'study', l: '学习' }, { v: 'life', l: '生活' },
  { v: 'health', l: '健康' }, { v: 'finance', l: '财务' }, { v: 'other', l: '其他' }
]
const prios: { v: TaskPriority; l: string }[] = [
  { v: 'low', l: '随时' }, { v: 'normal', l: '常规' },
  { v: 'high', l: '重要' }, { v: 'critical', l: '要紧' }
]

const notificationSupported = typeof window !== 'undefined' && 'Notification' in window
const notificationPermission = computed(() =>
  notificationSupported ? Notification.permission : 'denied'
)

watch(dueAt, value => {
  if (reminderEnabled.value && value && !remindAt.value) {
    remindAt.value = value
  }
})

watch(reminderEnabled, enabled => {
  if (enabled && dueAt.value && !remindAt.value) {
    remindAt.value = dueAt.value
  }
  if (!enabled) {
    remindAt.value = ''
  }
})

async function requestNotificationPermission() {
  if (!notificationSupported || Notification.permission !== 'default') return
  try {
    await Notification.requestPermission()
  } catch {
    // Ignore permission prompt failures.
  }
}

async function aiParse() {
  if (!text.value.trim() || aiBusy.value) return
  aiBusy.value = true
  aiHint.value = ''

  try {
    const response = await fetch('/api/deepseek/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.value })
    })
    if (!response.ok) {
      const errorData = await response.json().catch(() => null)
      throw new Error(`(${response.status}) ${errorData?.error || 'AI 解析失败'}`)
    }
    const data = await response.json()
    aiSuggest.value = data
    if (data.cleanTitle) text.value = data.cleanTitle
    if (data.category) category.value = data.category
    if (data.priority) priority.value = data.priority
    if (data.dueAt) dueAt.value = dayjs(data.dueAt).format('YYYY-MM-DDTHH:mm')
    if (data.tags?.length) tagsInput.value = data.tags.join(' ')
    if (reminderEnabled.value && dueAt.value && !remindAt.value) remindAt.value = dueAt.value
    aiHint.value = '已由 AI 智能补全，可继续手动调整。'
  } catch (error: any) {
    aiHint.value = '⚠ ' + (error?.message || '未能调用 AI')
  } finally {
    aiBusy.value = false
  }
}

async function save() {
  if (!text.value.trim()) return

  const tags = tagsInput.value.split(/[\s,，]+/).filter(Boolean)
  const due = dueAt.value ? new Date(dueAt.value).getTime() : undefined
  const remind = reminderEnabled.value
    ? new Date(remindAt.value || dueAt.value).getTime()
    : undefined

  await tasks.add({
    title: text.value.trim(),
    note: note.value.trim() || undefined,
    category: category.value,
    priority: priority.value,
    tags,
    dueAt: due,
    remindAt: remind,
    remindedAt: undefined,
    encrypted: encrypted.value
  })
  router.push('/today')
}

function close() {
  router.back()
}

const canSave = computed(() => {
  if (!text.value.trim()) return false
  if (!reminderEnabled.value) return true
  return !!(remindAt.value || dueAt.value)
})
</script>

<template>
  <div class="page-capture">
    <header class="cap-head">
      <button class="close" @click="close">取消</button>
      <span class="title serif">速 记</span>
      <button class="save" :class="{ disabled: !canSave }" :disabled="!canSave" @click="save">存录</button>
    </header>

    <main class="container body">
      <textarea
        class="input"
        v-model="text"
        :placeholder="'写下要记的事…\n例：明天下午三点开教研会，讨论 AI 通识课程方案'"
        rows="4"
      />

      <div class="row gap-3" style="margin-top: var(--sp-4)">
        <button class="btn btn--sm btn--ghost" :disabled="aiBusy || !text" @click="aiParse">
          {{ aiBusy ? 'AI 解析中…' : 'AI 智能补全' }}
        </button>
        <span v-if="aiHint" class="text-mute">{{ aiHint }}</span>
      </div>

      <div class="divider"></div>

      <div class="field">
        <label class="lab">备注</label>
        <textarea class="input small" v-model="note" rows="2" placeholder="补充说明（选填）" />
      </div>

      <div class="field">
        <label class="lab">截止</label>
        <input type="datetime-local" class="input small" v-model="dueAt" />
      </div>

      <div class="field">
        <label class="lab">分类</label>
        <div class="chip-row">
          <button v-for="item in cats" :key="item.v" :class="['chip', { on: category === item.v }]" @click="category = item.v">
            {{ item.l }}
          </button>
        </div>
      </div>

      <div class="field">
        <label class="lab">优先级</label>
        <div class="chip-row">
          <button v-for="item in prios" :key="item.v" :class="['chip', { on: priority === item.v }]" @click="priority = item.v">
            {{ item.l }}
          </button>
        </div>
      </div>

      <div class="field">
        <label class="lab">标签</label>
        <input class="input small" v-model="tagsInput" placeholder="用空格分隔，如：课程改革 教研室" />
      </div>

      <div class="field reminder-block">
        <div class="row between" style="align-items:center;">
          <div>
            <label class="lab" style="margin:0">到点提醒</label>
            <p class="text-mute" style="margin: 4px 0 0">
              单次提醒，到点先弹应用内提醒；若浏览器已授权，则同时发系统通知。错过后下次打开也会补提醒。
            </p>
          </div>
          <button :class="['toggle', { on: reminderEnabled }]" @click="reminderEnabled = !reminderEnabled">
            <span class="dot"></span>
          </button>
        </div>

        <div v-if="reminderEnabled" class="remind-panel">
          <label class="lab">提醒时间</label>
          <input type="datetime-local" class="input small" v-model="remindAt" />
          <p v-if="!remindAt && dueAt" class="text-mute mini-tip">若你没另选，会默认使用上方截止时间。</p>
          <div v-if="notificationSupported && notificationPermission === 'default'" class="perm-row">
            <span class="text-mute">允许通知后，提醒可在系统层显示。</span>
            <button class="btn btn--ghost btn--sm" @click="requestNotificationPermission">允许通知</button>
          </div>
          <p v-else-if="notificationSupported && notificationPermission === 'granted'" class="text-mute mini-tip">系统通知已开启。</p>
          <p v-else-if="notificationSupported" class="text-mute mini-tip">系统通知当前不可用，但应用内提醒仍会生效。</p>
        </div>
      </div>

      <div class="field row between" style="align-items:center;">
        <div>
          <label class="lab" style="margin:0">私密加锁</label>
          <p class="text-mute" style="margin: 4px 0 0">开启后内容默认隐藏，需要 PIN 解锁查看。</p>
        </div>
        <button :class="['toggle', { on: encrypted }]" @click="encrypted = !encrypted">
          <span class="dot"></span>
        </button>
      </div>
    </main>
  </div>
</template>

<style scoped>
.page-capture { min-height: 100vh; background: var(--bg); padding-bottom: var(--sp-10); }

.cap-head {
  position: sticky; top: 0;
  display: flex; align-items: center; justify-content: space-between;
  padding: calc(var(--safe-top) + var(--sp-4)) var(--sp-5) var(--sp-4);
  background: color-mix(in srgb, var(--bg) 90%, transparent);
  backdrop-filter: blur(10px);
  z-index: 10;
}
.cap-head .close, .cap-head .save {
  font-size: var(--fs-body); color: var(--text-2);
}
.cap-head .save { color: var(--accent); font-weight: 500; }
.cap-head .save.disabled { color: var(--text-3); }
.cap-head .title {
  font-size: 18px; letter-spacing: .35em; color: var(--text-1); font-weight: 500;
}

.body { padding-top: var(--sp-2); }

.input {
  width: 100%;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: var(--sp-4);
  color: var(--text-1);
  font-family: var(--font-sans);
  font-size: 16px;
  line-height: var(--lh-normal);
  resize: vertical;
  transition: border-color var(--dur-1) var(--ease-out);
}
.input:focus { border-color: var(--text-1); }
.input.small { font-size: var(--fs-body); padding: var(--sp-3); }

.field { margin-top: var(--sp-5); }
.lab {
  display: block;
  font-family: var(--font-serif);
  font-size: var(--fs-sm);
  letter-spacing: .25em;
  color: var(--text-2);
  margin-bottom: var(--sp-2);
}

.chip-row { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
.chip {
  padding: 6px 14px;
  font-size: var(--fs-sm);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-pill);
  color: var(--text-2);
  background: transparent;
  transition: all var(--dur-1) var(--ease-out);
}
.chip:hover { color: var(--text-1); border-color: var(--text-1); }
.chip.on    { background: var(--text-1); color: var(--surface); border-color: var(--text-1); }

.toggle {
  width: 44px; height: 26px; border-radius: 999px;
  background: var(--border-strong);
  position: relative;
  transition: background var(--dur-1) var(--ease-out);
}
.toggle .dot {
  position: absolute; top: 3px; left: 3px;
  width: 20px; height: 20px; border-radius: 50%;
  background: var(--surface);
  transition: transform var(--dur-2) var(--ease-out);
}
.toggle.on { background: var(--accent); }
.toggle.on .dot { transform: translateX(18px); }

.reminder-block {
  padding: 16px;
  border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--border));
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--accent) 3%, var(--surface));
}
.remind-panel {
  margin-top: var(--sp-4);
  padding-top: var(--sp-4);
  border-top: 1px dashed color-mix(in srgb, var(--accent) 18%, var(--border));
}
.mini-tip {
  margin: 8px 0 0;
  font-size: 12px;
}
.perm-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
}

@media (max-width: 560px) {
  .perm-row {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>

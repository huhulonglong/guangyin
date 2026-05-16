<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useTaskStore } from '@/stores/tasks'
import type { TaskCategory, TaskPriority } from '@/db/schema'
import { dayjs } from '@/utils/time'

const router = useRouter()
const tasks  = useTaskStore()

const text       = ref('')
const note       = ref('')
const category   = ref<TaskCategory>('teaching')
const priority   = ref<TaskPriority>('normal')
const dueAt      = ref('')         // YYYY-MM-DDTHH:mm
const tagsInput  = ref('')
const encrypted  = ref(false)

const aiBusy     = ref(false)
const aiHint     = ref<string>('')
const aiSuggest  = ref<{ category?: TaskCategory; priority?: TaskPriority; tags?: string[]; dueAt?: string; cleanTitle?: string } | null>(null)

const cats: { v: TaskCategory; l: string }[] = [
  { v: 'teaching', l: '教学' }, { v: 'research', l: '科研' }, { v: 'admin', l: '行政' },
  { v: 'work',     l: '工作' }, { v: 'study',    l: '学习' }, { v: 'life',  l: '生活' },
  { v: 'health',   l: '健康' }, { v: 'finance',  l: '财务' }, { v: 'other', l: '其他' }
]
const prios: { v: TaskPriority; l: string }[] = [
  { v: 'low',      l: '随时' }, { v: 'normal',   l: '常规' },
  { v: 'high',     l: '重要' }, { v: 'critical', l: '要紧' }
]

async function aiParse() {
  if (!text.value.trim() || aiBusy.value) return
  aiBusy.value = true
  aiHint.value = ''
  try {
    const res = await fetch('/api/deepseek/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.value })
    })
    if (!res.ok) {
      const errData = await res.json().catch(() => null)
      throw new Error(`(${res.status}) ${errData?.error || 'AI 解析失败'}`)
    }
    const data = await res.json()
    aiSuggest.value = data
    if (data.cleanTitle) text.value = data.cleanTitle
    if (data.category) category.value = data.category
    if (data.priority) priority.value = data.priority
    if (data.dueAt) dueAt.value = dayjs(data.dueAt).format('YYYY-MM-DDTHH:mm')
    if (data.tags?.length) tagsInput.value = data.tags.join(' ')
    aiHint.value = '已由 AI 智能补全 · 可手动调整'
  } catch (e: any) {
    aiHint.value = '⚠️ ' + (e?.message || '未能调用 AI')
  } finally {
    aiBusy.value = false
  }
}

async function save() {
  if (!text.value.trim()) return
  const tags = tagsInput.value.split(/[\s,，]+/).filter(Boolean)
  const due  = dueAt.value ? new Date(dueAt.value).getTime() : undefined
  await tasks.add({
    title: text.value.trim(),
    note: note.value.trim() || undefined,
    category: category.value,
    priority: priority.value,
    tags, dueAt: due,
    encrypted: encrypted.value
  })
  router.push('/today')
}

function close() { router.back() }

const canSave = computed(() => text.value.trim().length > 0)
</script>

<template>
  <div class="page-capture">
    <header class="cap-head">
      <button class="close" @click="close">取消</button>
      <span class="title serif">速&nbsp;&nbsp;记</span>
      <button class="save" :class="{ disabled: !canSave }" :disabled="!canSave" @click="save">存录</button>
    </header>

    <main class="container body">
      <textarea
        class="input"
        v-model="text"
        :placeholder="'写下要记的事…\n例:明天下午三点开教研会,讨论 AI 通识课程方案'"
        rows="4" />

      <div class="row gap-3" style="margin-top: var(--sp-4)">
        <button class="btn btn--sm btn--ghost" :disabled="aiBusy || !text" @click="aiParse">
          {{ aiBusy ? 'AI 解析中…' : 'AI 智能补全' }}
        </button>
        <span v-if="aiHint" class="text-mute">{{ aiHint }}</span>
      </div>

      <div class="divider"></div>

      <div class="field">
        <label class="lab">备注</label>
        <textarea class="input small" v-model="note" rows="2" placeholder="补充说明(选填)" />
      </div>

      <div class="field">
        <label class="lab">截止</label>
        <input type="datetime-local" class="input small" v-model="dueAt" />
      </div>

      <div class="field">
        <label class="lab">分类</label>
        <div class="chip-row">
          <button v-for="c in cats" :key="c.v"
                  :class="['chip', { on: category === c.v }]"
                  @click="category = c.v">{{ c.l }}</button>
        </div>
      </div>

      <div class="field">
        <label class="lab">优先级</label>
        <div class="chip-row">
          <button v-for="p in prios" :key="p.v"
                  :class="['chip', { on: priority === p.v }]"
                  @click="priority = p.v">{{ p.l }}</button>
        </div>
      </div>

      <div class="field">
        <label class="lab">标签</label>
        <input class="input small" v-model="tagsInput" placeholder="用空格分隔,如:课程改革 教研室" />
      </div>

      <div class="field row between" style="align-items:center;">
        <div>
          <label class="lab" style="margin:0">隐私加锁</label>
          <p class="text-mute" style="margin: 4px 0 0">开启后内容默认隐藏,需 PIN 解锁查看</p>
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
</style>

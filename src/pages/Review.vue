<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useTaskStore } from '@/stores/tasks'
import { useInspirationStore } from '@/stores/inspiration'
import { dayjs } from '@/utils/time'

const tasks = useTaskStore()
const ins   = useInspirationStore()

type RangeKey = 'week' | 'month' | 'year'
const range = ref<RangeKey>('week')

const rangeStart = computed(() => {
  if (range.value === 'week')  return dayjs().startOf('isoWeek').valueOf()
  if (range.value === 'month') return dayjs().startOf('month').valueOf()
  return dayjs().startOf('year').valueOf()
})
const rangeEnd = computed(() => {
  if (range.value === 'week')  return dayjs().endOf('isoWeek').valueOf()
  if (range.value === 'month') return dayjs().endOf('month').valueOf()
  return dayjs().endOf('year').valueOf()
})

const rangeLabel = computed(() => {
  if (range.value === 'week')  return dayjs().format('YYYY · 第W周')
  if (range.value === 'month') return dayjs().format('YYYY 年 M 月')
  return dayjs().format('YYYY 年')
})

const doneList = computed(() =>
  tasks.items.filter(t =>
    t.status === 'done' && t.completedAt &&
    t.completedAt >= rangeStart.value && t.completedAt <= rangeEnd.value
  ).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
)
const pendingList = computed(() =>
  tasks.items.filter(t =>
    t.status === 'pending' &&
    (t.createdAt || 0) >= rangeStart.value && (t.createdAt || 0) <= rangeEnd.value
  )
)
const insList = computed(() =>
  ins.items.filter(i =>
    i.createdAt >= rangeStart.value && i.createdAt <= rangeEnd.value
  )
)

const completionRate = computed(() => {
  const total = doneList.value.length + pendingList.value.length
  if (!total) return 0
  return Math.round((doneList.value.length / total) * 100)
})

/** 按 category 聚合 */
const byCategory = computed(() => {
  const map = new Map<string, number>()
  doneList.value.forEach(t => map.set(t.category, (map.get(t.category) || 0) + 1))
  return Array.from(map.entries()).sort(((a, b) => b[1] - a[1]))
})

const CATEGORY_NAME: Record<string, string> = {
  work: '工作', life: '生活', study: '学习', health: '健康', finance: '财务',
  teaching: '教学', research: '科研', admin: '行政', other: '其他'
}

/** 简易心情/精进文字 (从完成数推断) */
const summary = computed(() => {
  const n = doneList.value.length
  if (n === 0) return '此段时光尚无收成,愿你重启。'
  if (n < 3)   return '微光已现,虽少而稳。'
  if (n < 8)   return '步履从容,已成节律。'
  if (n < 16)  return '勤之又勤,知行合一。'
  return '丰收之季,亦勿忘留白。'
})

const aiBusy = ref(false)
const aiSummary = ref('')
async function fetchAISummary() {
  if (aiBusy.value) return
  aiBusy.value = true
  try {
    const res = await fetch('/api/deepseek/summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        range: range.value,
        done: doneList.value.map(t => ({
          title: t.title, category: t.category, completedAt: t.completedAt
        })),
        inspirations: insList.value.map(i => i.title)
      })
    })
    if (!res.ok) {
      const data = await res.json().catch(() => null)
      throw new Error(`(${res.status}) ${data?.error || 'AI 暂不可用'}`)
    }
    const data = await res.json()
    aiSummary.value = data.summary || ''
  } catch (e: any) {
    aiSummary.value = '⚠ ' + (e?.message || '生成失败')
  } finally {
    aiBusy.value = false
  }
}

onMounted(() => {
  if (!tasks.loaded) tasks.loadAll()
  if (!ins.loaded) ins.loadAll()
})
</script>

<template>
  <div class="page-review">
    <AppHeader
      eyebrow="REVIEW"
      title="回顾"
      english="Reflection"
      caption="知所从来,方明所往。"
    />

    <div class="container range-tabs">
      <button :class="['rt', range==='week'  && 'on']" @click="range='week'">本周</button>
      <button :class="['rt', range==='month' && 'on']" @click="range='month'">本月</button>
      <button :class="['rt', range==='year'  && 'on']" @click="range='year'">本年</button>
      <span class="r-label">{{ rangeLabel }}</span>
    </div>

    <main class="container">
      <!-- 数字总览 -->
      <section class="overview fade-up">
        <div class="ov-cell">
          <div class="ov-num en-serif">{{ doneList.length }}</div>
          <div class="ov-lab">完成事务</div>
        </div>
        <div class="ov-cell">
          <div class="ov-num en-serif">{{ insList.length }}</div>
          <div class="ov-lab">灵感记录</div>
        </div>
        <div class="ov-cell">
          <div class="ov-num en-serif">{{ completionRate }}<span>%</span></div>
          <div class="ov-lab">完成率</div>
        </div>
      </section>

      <!-- 隽语 -->
      <blockquote class="quote-mini fade-up">
        <span class="dot-cinnabar"></span>
        <span class="serif">{{ summary }}</span>
      </blockquote>

      <!-- 类目分布 -->
      <section class="block fade-up">
        <h3 class="block-h">类目所往</h3>
        <div v-if="byCategory.length === 0" class="muted">暂无数据。</div>
        <ul v-else class="cat-list">
          <li v-for="[k, v] in byCategory" :key="k">
            <span class="cat-name">{{ CATEGORY_NAME[k] || k }}</span>
            <span class="cat-bar">
              <span class="cat-fill" :style="{ width: (v / doneList.length * 100) + '%' }"></span>
            </span>
            <span class="cat-num en">{{ v }}</span>
          </li>
        </ul>
      </section>

      <!-- 完成事务列表 -->
      <section class="block fade-up">
        <div class="row between" style="align-items:baseline">
          <h3 class="block-h">已成之事</h3>
          <span class="text-mute">{{ doneList.length }} 件</span>
        </div>
        <ul v-if="doneList.length" class="done-list">
          <li v-for="t in doneList.slice(0, 50)" :key="t.id">
            <span class="d-date en">{{ dayjs(t.completedAt).format('MM·DD') }}</span>
            <span class="d-title">{{ t.title }}</span>
            <span class="d-cat">{{ CATEGORY_NAME[t.category] }}</span>
          </li>
        </ul>
        <EmptyState v-else compact title="尚无完成记录" />
      </section>

      <!-- AI 摘要 -->
      <section class="block ai-block fade-up">
        <div class="row between" style="align-items:center">
          <h3 class="block-h">智识摘要 · AI</h3>
          <button class="btn btn--sm btn--ghost" :disabled="aiBusy" @click="fetchAISummary">
            {{ aiBusy ? '凝思中…' : '生成本段摘要' }}
          </button>
        </div>
        <div v-if="aiSummary" class="ai-out">{{ aiSummary }}</div>
        <p v-else class="muted">由 DeepSeek 综览此段时光,提炼成长曲线与提醒。</p>
      </section>
    </main>
  </div>
</template>

<style scoped>
.range-tabs {
  display: flex; align-items: center; gap: var(--sp-3);
  padding-bottom: var(--sp-4);
}
.rt {
  height: 32px; padding: 0 14px;
  font-family: var(--font-serif);
  font-size: var(--fs-sm);
  letter-spacing: .15em;
  color: var(--text-3);
  border-bottom: 2px solid transparent;
}
.rt.on { color: var(--text-1); border-bottom-color: var(--accent); }
.r-label { margin-left: auto; color: var(--text-3); font-size: var(--fs-sm); letter-spacing: .1em; }

.overview {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: var(--sp-4);
  padding: var(--sp-6) 0 var(--sp-4);
  border-bottom: 1px solid var(--border);
}
.ov-cell { text-align: center; }
.ov-num {
  font-size: 40px;
  color: var(--text-1);
  letter-spacing: -0.02em;
}
.ov-num span { font-size: 16px; color: var(--text-3); margin-left: 2px; }
.ov-lab {
  font-size: 12px; color: var(--text-3);
  letter-spacing: .25em;
  margin-top: 4px;
}

.quote-mini {
  margin: var(--sp-5) 0;
  font-size: 16px;
  color: var(--text-2);
  letter-spacing: .04em;
}

.block { margin: var(--sp-7) 0; }
.block-h {
  font-family: var(--font-serif);
  font-size: 18px;
  margin: 0 0 var(--sp-4);
  position: relative;
  padding-left: 14px;
}
.block-h::before {
  content: '';
  position: absolute; left: 0; top: 8px;
  width: 4px; height: 16px;
  background: var(--accent);
  border-radius: 1px;
}

.cat-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: var(--sp-3); }
.cat-list li { display: grid; grid-template-columns: 64px 1fr 32px; align-items: center; gap: var(--sp-3); }
.cat-name { font-size: 13px; color: var(--text-2); }
.cat-bar { height: 4px; background: var(--surface-2, var(--surface)); border-radius: 2px; overflow: hidden; border: 1px solid var(--border); }
.cat-fill { display: block; height: 100%; background: var(--text-1); }
.cat-num { font-size: 12px; color: var(--text-3); text-align: right; }

.done-list { list-style: none; padding: 0; margin: 0; }
.done-list li {
  display: grid; grid-template-columns: 56px 1fr auto; align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-3) 0;
  border-bottom: 1px solid var(--border);
  font-size: 14px;
}
.d-date { color: var(--text-3); font-size: 12px; letter-spacing: .05em; }
.d-title { color: var(--text-1); }
.d-cat   { color: var(--text-3); font-size: 11px; letter-spacing: .1em; }

.ai-block .ai-out {
  margin-top: var(--sp-4);
  padding: var(--sp-5);
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  border-radius: var(--radius-md);
  white-space: pre-wrap;
  font-size: 15px;
  line-height: 1.85;
  color: var(--text-1);
}
.muted { color: var(--text-3); font-size: 13px; }
</style>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import { useTaskStore } from '@/stores/tasks'
import { useInspirationStore } from '@/stores/inspiration'
import { dayjs } from '@/utils/time'

const tasks = useTaskStore()
const ins = useInspirationStore()

/** 365 天热力数据 */
const heatmap = computed(() => {
  const start = dayjs().subtract(364, 'day').startOf('day')
  const map = new Map<string, number>()
  tasks.items.forEach(t => {
    if (t.status !== 'done' || !t.completedAt) return
    const key = dayjs(t.completedAt).format('YYYY-MM-DD')
    map.set(key, (map.get(key) || 0) + 1)
  })
  // 生成网格 (53 周 × 7 天)
  const cells: { date: string; count: number; level: number; weekday: number }[] = []
  for (let i = 0; i < 365; i++) {
    const d = start.add(i, 'day')
    const key = d.format('YYYY-MM-DD')
    const count = map.get(key) || 0
    let level = 0
    if (count >= 1) level = 1
    if (count >= 3) level = 2
    if (count >= 5) level = 3
    if (count >= 8) level = 4
    cells.push({ date: key, count, level, weekday: d.day() })
  }
  return cells
})

/** 横向月份标签 */
const monthLabels = computed(() => {
  const start = dayjs().subtract(364, 'day').startOf('day')
  const labels: { col: number; label: string }[] = []
  let lastMonth = -1
  for (let week = 0; week < 53; week++) {
    const d = start.add(week * 7, 'day')
    if (d.month() !== lastMonth) {
      labels.push({ col: week, label: (d.month() + 1) + '月' })
      lastMonth = d.month()
    }
  }
  return labels
})

const totalDone = computed(() =>
  tasks.items.filter(t => t.status === 'done').length
)
const totalIns = computed(() => ins.items.length)
const activeDays = computed(() => heatmap.value.filter(c => c.count > 0).length)
const longestStreak = computed(() => {
  let max = 0, cur = 0
  for (const c of heatmap.value) {
    if (c.count > 0) { cur++; if (cur > max) max = cur } else cur = 0
  }
  return max
})

/** 时辰偏好统计: 完成事务发生时段 */
const shichenBreakdown = computed(() => {
  const buckets = { chen: 0, zhou: 0, mu: 0, ye: 0 }
  tasks.items.forEach(t => {
    if (t.status !== 'done' || !t.completedAt) return
    const h = dayjs(t.completedAt).hour()
    if (h >= 6 && h < 11) buckets.chen++
    else if (h >= 11 && h < 17) buckets.zhou++
    else if (h >= 17 && h < 20) buckets.mu++
    else buckets.ye++
  })
  return buckets
})

const shichenMax = computed(() => {
  const v = shichenBreakdown.value
  return Math.max(v.chen, v.zhou, v.mu, v.ye, 1)
})

const tooltip = ref<{ x: number; y: number; date: string; count: number } | null>(null)
function showTip(e: MouseEvent, c: { date: string; count: number }) {
  const target = e.currentTarget as HTMLElement
  const r = target.getBoundingClientRect()
  tooltip.value = { x: r.left + r.width / 2, y: r.top - 10, date: c.date, count: c.count }
}
function hideTip() { tooltip.value = null }

onMounted(() => {
  if (!tasks.loaded) tasks.loadAll()
  if (!ins.loaded) ins.loadAll()
})
</script>

<template>
  <div class="page-stats">
    <AppHeader
      eyebrow="ANNALS"
      title="光阴年轮"
      english="Annals"
      caption="一岁一轮,微步皆痕。"
    />

    <main class="container">
      <!-- 数字仪表 -->
      <section class="dashboard fade-up">
        <div class="d-cell">
          <div class="d-num en-serif">{{ totalDone }}</div>
          <div class="d-lab">事务·已成</div>
        </div>
        <div class="d-cell">
          <div class="d-num en-serif">{{ totalIns }}</div>
          <div class="d-lab">灵感·所记</div>
        </div>
        <div class="d-cell">
          <div class="d-num en-serif">{{ activeDays }}</div>
          <div class="d-lab">活跃·日</div>
        </div>
        <div class="d-cell">
          <div class="d-num en-serif">{{ longestStreak }}</div>
          <div class="d-lab">最长连勤</div>
        </div>
      </section>

      <!-- 365 天足迹 -->
      <section class="block fade-up">
        <h3 class="block-h">三百六十五日足迹</h3>
        <p class="text-mute" style="margin-top:-6px;margin-bottom:var(--sp-4)">每一格,皆是一日之痕。</p>
        <div class="heatmap-wrap">
          <div class="heatmap">
            <div
              v-for="(c, i) in heatmap" :key="i"
              :class="['cell', 'lv-' + c.level]"
              :style="{ gridColumn: Math.floor(i / 7) + 1, gridRow: c.weekday + 1 }"
              @mouseenter="showTip($event, c)"
              @mouseleave="hideTip"
              @touchstart.passive="showTip($event as any, c)"
            ></div>
          </div>
        </div>
        <div class="legend">
          <span class="text-mute">少</span>
          <span class="cell lv-0"></span>
          <span class="cell lv-1"></span>
          <span class="cell lv-2"></span>
          <span class="cell lv-3"></span>
          <span class="cell lv-4"></span>
          <span class="text-mute">多</span>
        </div>
      </section>

      <!-- 时辰偏好 -->
      <section class="block fade-up">
        <h3 class="block-h">时辰偏好</h3>
        <div class="shichen-grid">
          <div v-for="k in (['chen','zhou','mu','ye'] as const)" :key="k" class="sh-cell">
            <div class="sh-bar-wrap">
              <span class="sh-bar" :style="{ height: ((shichenBreakdown[k] / shichenMax) * 100) + '%' }"></span>
            </div>
            <div class="sh-label serif">
              {{ ({ chen:'晨', zhou:'昼', mu:'暮', ye:'夜' } as Record<string,string>)[k] }}
            </div>
            <div class="sh-num en">{{ shichenBreakdown[k] }}</div>
          </div>
        </div>
        <p class="text-mute hint-line">
          于哪一时辰最为勤,自心知之。
        </p>
      </section>
    </main>

    <!-- tooltip -->
    <div v-if="tooltip" class="tip" :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }">
      <span class="tip-date">{{ tooltip.date }}</span>
      <span class="tip-num">{{ tooltip.count }} 件</span>
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  display: grid; grid-template-columns: repeat(2, 1fr);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  margin: var(--sp-5) 0 var(--sp-7);
  overflow: hidden;
}
@media (min-width: 540px) { .dashboard { grid-template-columns: repeat(4, 1fr); } }
.d-cell {
  padding: var(--sp-5);
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  text-align: center;
}
.d-cell:nth-child(2n) { border-right: 0; }
@media (min-width: 540px) {
  .d-cell { border-bottom: 0; }
  .d-cell:nth-child(2n) { border-right: 1px solid var(--border); }
  .d-cell:last-child { border-right: 0; }
}
.d-num { font-size: 32px; color: var(--text-1); }
.d-lab { font-size: 11px; color: var(--text-3); letter-spacing: .25em; margin-top: 4px; }

.block { margin: var(--sp-8) 0; }
.block-h {
  font-family: var(--font-serif);
  font-size: 18px;
  margin: 0 0 var(--sp-3);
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

.heatmap-wrap { overflow-x: auto; padding: var(--sp-2) 0; }
.heatmap {
  display: grid;
  grid-template-rows: repeat(7, 12px);
  grid-auto-flow: column;
  gap: 3px;
  width: max-content;
}
.cell {
  width: 12px; height: 12px;
  border-radius: 2px;
  background: color-mix(in srgb, var(--text-1) 6%, var(--bg));
  transition: transform .15s var(--ease-out);
}
.cell:hover { transform: scale(1.5); }
.cell.lv-1 { background: color-mix(in srgb, var(--accent) 22%, var(--bg)); }
.cell.lv-2 { background: color-mix(in srgb, var(--accent) 45%, var(--bg)); }
.cell.lv-3 { background: color-mix(in srgb, var(--accent) 70%, var(--bg)); }
.cell.lv-4 { background: var(--accent); }

.legend {
  display: flex; align-items: center; gap: 4px;
  margin-top: var(--sp-3);
}
.legend .cell { width: 10px; height: 10px; }

.shichen-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: var(--sp-3);
  padding: var(--sp-4) 0;
  align-items: end;
}
.sh-cell { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.sh-bar-wrap {
  width: 28px; height: 120px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 4px;
  display: flex; align-items: flex-end;
  overflow: hidden;
}
.sh-bar {
  display: block; width: 100%;
  background: var(--text-1);
  transition: height .6s var(--ease-out);
  min-height: 2px;
}
.sh-label { font-size: 18px; color: var(--text-1); }
.sh-num { font-size: 12px; color: var(--text-3); }
.hint-line { text-align: center; margin-top: var(--sp-2); }

.tip {
  position: fixed;
  transform: translate(-50%, -100%);
  background: var(--text-1); color: var(--surface);
  padding: 6px 10px; border-radius: 4px;
  font-size: 11px;
  white-space: nowrap;
  z-index: 80;
  pointer-events: none;
  display: flex; gap: 8px;
}
.tip-date { letter-spacing: .05em; }
.tip-num { color: var(--accent); }
</style>

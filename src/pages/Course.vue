<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCourseStore } from '@/stores/courses'
import { useTaskStore } from '@/stores/tasks'
import AppHeader from '@/components/AppHeader.vue'

const route = useRoute()
const router = useRouter()
const courseS = useCourseStore()
const tasks = useTaskStore()

const courseId = computed(() => Number(route.params.id))
const course = computed(() => courseS.courses.find(item => item.id === courseId.value))
const weeks = computed(() =>
  courseS.weeks
    .filter(item => item.courseId === courseId.value)
    .sort((a, b) => a.weekNo - b.weekNo)
)
const activeWeek = computed(() =>
  weeks.value.find(item => item.id === editingWeekId.value) || null
)

const editingWeekId = ref<number | null>(null)
const draft = ref({ topic: '', plan: '', reflect: '', attendance: 0 })
const newLink = ref({ name: '', url: '' })

onMounted(async () => {
  if (!courseS.loaded) await courseS.loadAll()
})

function closePage() {
  router.push('/teaching')
}

function openWeek(week: typeof weeks.value[number]) {
  editingWeekId.value = week.id || null
  draft.value = {
    topic: week.topic || '',
    plan: week.plan || '',
    reflect: week.reflect || '',
    attendance: week.attendance || 0
  }
  newLink.value = { name: '', url: '' }
}

function closeWeekEditor() {
  editingWeekId.value = null
  newLink.value = { name: '', url: '' }
}

async function saveWeek() {
  if (!editingWeekId.value) return
  await courseS.updateWeek(editingWeekId.value, { ...draft.value })
  closeWeekEditor()
}

async function addLink(weekId: number) {
  if (!newLink.value.url.trim()) return
  const week = weeks.value.find(item => item.id === weekId)
  if (!week) return
  const links = [...(week.links || []), { name: newLink.value.name || newLink.value.url, url: newLink.value.url }]
  await courseS.updateWeek(weekId, { links })
  newLink.value = { name: '', url: '' }
}

async function removeLink(weekId: number, index: number) {
  const week = weeks.value.find(item => item.id === weekId)
  if (!week) return
  const links = week.links.filter((_, itemIndex) => itemIndex !== index)
  await courseS.updateWeek(weekId, { links })
}

async function addMoreWeeks() {
  const current = weeks.value.length
  await courseS.generateWeeks(courseId.value, current + 4)
}

async function pushToTask(week: typeof weeks.value[number]) {
  if (!course.value) return
  await tasks.add({
    title: `备课：${course.value.name} 第${week.weekNo}周${week.topic ? ` · ${week.topic}` : ''}`,
    note: week.plan || '',
    category: 'teaching',
    priority: 'normal',
    tags: [course.value.name, course.value.semester]
  })
  alert('已加入今日事务')
}

const progress = computed(() => {
  if (!weeks.value.length) return { done: 0, total: 0, pct: 0 }
  const done = weeks.value.filter(item => item.done).length
  return { done, total: weeks.value.length, pct: Math.round(done / weeks.value.length * 100) }
})

async function archiveCourse() {
  if (!course.value || !confirm('确定归档此课程？可在「我的」里查看')) return
  await courseS.updateCourse(course.value.id!, { status: 'archived' })
  router.push('/teaching')
}

async function deleteCourse() {
  if (!course.value || !confirm('删除将连同全部周记一起清除，无法恢复。确认继续？')) return
  await courseS.removeCourse(course.value.id!)
  router.push('/teaching')
}
</script>

<template>
  <div class="page" v-if="course">
    <AppHeader :title="course.name" :caption="`${course.semester}${course.klass ? ` · ${course.klass}` : ''}`">
      <template #actions>
        <button class="ico" @click="archiveCourse" title="归档课程">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 7h18M5 7v13h14V7M9 11h6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
        </button>
        <button class="ico" @click="closePage" title="关闭页面">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
      </template>
    </AppHeader>

    <section class="summary-card">
      <div class="seal-stamp">课</div>
      <div class="summary-main">
        <div class="summary-grid">
          <div class="sum-cell"><span class="lab">学时</span><span>{{ course.hours || '—' }}</span></div>
          <div class="sum-cell"><span class="lab">学生</span><span>{{ course.studentCount || '—' }}</span></div>
          <div class="sum-cell"><span class="lab">教材</span><span>{{ course.textbook || '未填' }}</span></div>
          <div class="sum-cell">
            <span class="lab">大纲</span>
            <a v-if="course.syllabusUrl" :href="course.syllabusUrl" target="_blank">查看 →</a>
            <span v-else>未填</span>
          </div>
        </div>
        <div class="prog">
          <div class="bar"><div class="fill" :style="`width:${progress.pct}%`"></div></div>
          <span class="pct">{{ progress.done }} / {{ progress.total }} 周</span>
        </div>
      </div>
    </section>

    <section class="zone">
      <div class="zone-head">
        <div>
          <div class="zh">「周记」</div>
          <div class="hint">每周记录计划、反思和课件外链</div>
        </div>
        <button class="add" @click="addMoreWeeks">＋ 加 4 周</button>
      </div>

      <div v-if="weeks.length" class="week-list">
        <article v-for="week in weeks" :key="week.id" class="week-card" :class="{ done: week.done }">
          <div class="week-head">
            <button class="check" :class="{ on: week.done }" @click="courseS.toggleWeekDone(week.id!)">
              <span v-if="week.done">✓</span>
            </button>
            <div class="week-title">
              <div class="wno">第 {{ week.weekNo }} 周</div>
              <h3>{{ week.topic || '待填写本周主题' }}</h3>
            </div>
            <span class="week-badge" v-if="week.attendance">到课 {{ week.attendance }}</span>
          </div>

          <div class="week-body">
            <p v-if="week.plan" class="p-line"><span class="tag-mini">计划</span>{{ week.plan }}</p>
            <p v-if="week.reflect" class="p-line"><span class="tag-mini">回顾</span>{{ week.reflect }}</p>
            <div v-if="week.links.length" class="lk-list">
              <a v-for="(link, index) in week.links" :key="index" :href="link.url" target="_blank" class="lk-chip">{{ link.name }}</a>
            </div>
          </div>

          <div class="week-actions">
            <button class="ghost" @click="openWeek(week)">编辑</button>
            <button class="ghost" @click="pushToTask(week)">转为事务</button>
          </div>
        </article>
      </div>

      <div v-else class="empty">
        <div class="seal">空</div>
        <div class="emp-d">还没有周记。点击右上角先生成几周。</div>
      </div>
    </section>

    <section class="danger">
      <button class="del" @click="deleteCourse">删除课程</button>
    </section>

    <div v-if="activeWeek" class="dlg" @click.self="closeWeekEditor">
      <div class="dlg-card">
        <button class="dlg-close" @click="closeWeekEditor" aria-label="关闭">×</button>
        <div class="dlg-header">
          <span class="seal-stamp">周</span>
          <div class="dh-text">
            <h3>第 {{ activeWeek.weekNo }} 周</h3>
            <p class="sub">和创建课程同一套样式的周记编辑页</p>
          </div>
        </div>
        <div class="dlg-body">
          <div class="field">
            <label>主题</label>
            <input v-model="draft.topic" placeholder="本周主题" />
          </div>
          <div class="field">
            <label>本周计划</label>
            <textarea v-model="draft.plan" rows="3" placeholder="准备讲什么、安排什么作业"></textarea>
          </div>
          <div class="field">
            <label>课后回顾</label>
            <textarea v-model="draft.reflect" rows="3" placeholder="实际效果、学生反馈、下一次要调整的点"></textarea>
          </div>
          <div class="field">
            <label>到课人数</label>
            <input v-model.number="draft.attendance" type="number" min="0" />
          </div>
          <div class="field">
            <label>附件外链</label>
            <div v-if="activeWeek.links.length" class="link-list">
              <div v-for="(link, index) in activeWeek.links" :key="index" class="link-row">
                <a :href="link.url" target="_blank">{{ link.name }}</a>
                <button class="mini-x" @click="removeLink(activeWeek.id!, index)">×</button>
              </div>
            </div>
            <div class="field-grid g2">
              <div class="field">
                <label>名称</label>
                <input v-model="newLink.name" placeholder="可选" />
              </div>
              <div class="field">
                <label>链接</label>
                <input v-model="newLink.url" placeholder="https://..." />
              </div>
            </div>
            <button class="ghost wide" @click="addLink(activeWeek.id!)">＋ 添加外链</button>
          </div>
        </div>
        <div class="dlg-act">
          <button class="ghost" @click="closeWeekEditor">取消</button>
          <button class="primary" @click="saveWeek">保存</button>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="page">
    <AppHeader title="课程不存在">
      <template #actions>
        <button class="ico" @click="closePage" title="关闭页面">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
      </template>
    </AppHeader>
    <div class="empty"><div class="emp-d">这门课程已删除或不存在。</div></div>
  </div>
</template>

<style scoped>
.page { padding: 0 var(--gap-2) calc(var(--gap-6) + 60px); }

.ico {
  background: transparent; border: 1px solid var(--border-soft); color: var(--text-2);
  width: 36px; height: 36px; border-radius: 10px;
  display: inline-flex; align-items: center; justify-content: center;
}
.ico:hover { color: var(--accent); border-color: var(--accent); }

.summary-card {
  display: flex;
  gap: 16px;
  padding: 22px 24px;
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: 18px;
  box-shadow: 0 24px 80px rgba(0,0,0,.08), 0 0 0 1px rgba(168,71,52,.04) inset;
  margin-bottom: var(--gap-3);
}
.summary-main { flex: 1; min-width: 0; }
.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px 18px;
}
.sum-cell {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--border-soft);
  font-size: 14px;
  color: var(--text-2);
}
.lab {
  color: var(--text-3);
  font-size: 12px;
  letter-spacing: .16em;
  font-family: var(--font-serif);
}
.prog { margin-top: 16px; display: flex; align-items: center; gap: 12px; }
.bar {
  flex: 1; height: 6px; border-radius: 999px;
  background: var(--border-soft); overflow: hidden;
}
.fill { height: 100%; background: var(--accent); transition: width var(--dur-2) var(--ease-out); }
.pct { font-size: 12px; color: var(--text-3); letter-spacing: .12em; }

.zone-head {
  display: flex; justify-content: space-between; align-items: flex-end;
  margin-bottom: var(--gap-3);
}
.zh { font-family: var(--font-serif); font-size: 22px; letter-spacing: .08em; color: var(--text-1); }
.hint { font-size: var(--fs-sm); color: var(--text-3); margin-top: 2px; }
.add {
  background: var(--text-1); color: var(--surface);
  border: none; padding: 8px 14px; border-radius: 999px;
  font-size: var(--fs-sm); font-family: var(--font-serif); letter-spacing: .15em;
}

.week-list { display: grid; gap: var(--gap-3); }
.week-card {
  padding: 18px 18px 16px;
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: 18px;
}
.week-card.done { background: color-mix(in srgb, var(--surface) 70%, var(--bg)); }
.week-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.check {
  width: 24px; height: 24px; border-radius: 50%;
  border: 1.5px solid var(--border);
  display: inline-flex; align-items: center; justify-content: center;
  color: transparent;
}
.check.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.week-title { flex: 1; min-width: 0; }
.wno { font-size: 11px; letter-spacing: .18em; color: var(--text-3); }
.week-title h3 {
  margin: 4px 0 0;
  font-family: var(--font-serif);
  font-size: 18px;
  color: var(--text-1);
}
.week-badge {
  padding: 4px 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  color: var(--accent);
  font-size: 12px;
  letter-spacing: .08em;
  font-family: var(--font-serif);
}
.week-body { margin-top: 12px; }
.p-line {
  margin: 8px 0 0;
  line-height: 1.75;
  color: var(--text-2);
  font-size: 14px;
}
.tag-mini {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  margin-right: 8px;
  border-radius: 999px;
  background: var(--bg);
  border: 1px solid var(--border-soft);
  color: var(--text-3);
  font-size: 11px;
  letter-spacing: .12em;
}
.lk-list { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 8px; }
.lk-chip {
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--bg);
  border: 1px solid var(--border-soft);
  color: var(--text-2);
  font-size: 12px;
}
.week-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-soft);
}

.ghost {
  background: transparent; color: var(--text-2); border: 1px solid var(--border);
  padding: 8px 18px; border-radius: 999px;
  font-family: var(--font-serif); letter-spacing: .15em; font-size: 13px;
  cursor: pointer; transition: all var(--dur-1);
}
.ghost:hover { border-color: var(--text-2); color: var(--text-1); }
.ghost.wide { margin-top: 12px; }

.danger { margin-top: var(--gap-4); padding: var(--gap-3); text-align: center; }
.del {
  background: transparent; border: 1px solid #dc2626; color: #dc2626;
  padding: 6px 18px; border-radius: 999px;
  font-size: var(--fs-xs); letter-spacing: .15em;
}

.empty { text-align: center; padding: 48px 0; }
.seal {
  display: inline-flex; align-items: center; justify-content: center;
  width: 56px; height: 56px; border-radius: 8px;
  background: var(--accent); color: #fff;
  font-family: var(--font-serif); font-size: 26px; font-weight: 600;
  transform: rotate(-4deg);
}
.emp-d { margin-top: 12px; color: var(--text-3); font-size: var(--fs-sm); }

.dlg {
  position: fixed; inset: 0; background: rgba(20,16,12,.55); z-index: 100;
  display: flex; align-items: center; justify-content: center;
  padding: var(--gap-3); backdrop-filter: blur(4px);
}
.dlg-card {
  background: var(--surface); border-radius: 18px;
  padding: 0; max-width: 560px; width: 100%; max-height: 90vh; overflow-y: auto;
  box-shadow: 0 24px 80px rgba(0,0,0,.22), 0 0 0 1px var(--border-soft);
  position: relative; overflow-x: hidden;
}
.dlg-card::before {
  content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px;
  background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 30%, transparent) 60%, transparent);
}
.dlg-close {
  position: absolute; top: 14px; right: 14px;
  width: 32px; height: 32px; border-radius: 50%;
  background: rgba(0,0,0,.04); color: var(--text-3); font-size: 20px;
}
.dlg-header {
  display: flex; align-items: center; gap: 14px;
  padding: 22px 24px 18px;
  border-bottom: 1px dashed var(--border-soft);
}
.seal-stamp {
  width: 46px; height: 46px; flex-shrink: 0;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--accent); color: #fff;
  font-family: var(--font-serif); font-size: 22px; font-weight: 600;
  border-radius: 8px;
  transform: rotate(-3deg);
  box-shadow: 0 4px 14px rgba(168,71,52,.28);
}
.dh-text { flex: 1; }
.dlg-card h3 {
  margin: 0 0 3px;
  font-family: var(--font-serif); font-size: 21px; letter-spacing: .12em;
  color: var(--text-1);
}
.sub { margin: 0; font-size: 12px; color: var(--text-3); letter-spacing: .04em; line-height: 1.5; }

.dlg-body {
  padding: 20px 24px 8px;
  display: flex; flex-direction: column; gap: 16px;
}
.field { display: flex; flex-direction: column; gap: 6px; }
.field label {
  font-size: 11px; color: var(--text-3); letter-spacing: .18em;
  font-family: var(--font-serif); font-weight: 600;
}
.field input, .field textarea {
  width: 100%; box-sizing: border-box;
  padding: 8px 0;
  border: none;
  border-bottom: 1px solid var(--border);
  background: transparent;
  font-size: 15px; color: var(--text-1);
  font-family: inherit;
  transition: border-color var(--dur-1);
  outline: none;
  resize: vertical;
}
.field input:focus, .field textarea:focus {
  border-bottom-color: var(--accent);
  border-bottom-width: 2px;
}
.field-grid { display: grid; gap: 16px; }
.field-grid.g2 { grid-template-columns: 1fr 1fr; }

.link-list { display: grid; gap: 8px; margin-bottom: 8px; }
.link-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  background: color-mix(in srgb, var(--accent) 3%, var(--surface));
  border: 1px solid var(--border-soft);
  border-radius: 10px;
}
.link-row a { color: var(--text-2); word-break: break-all; }
.mini-x {
  width: 22px; height: 22px; border-radius: 50%;
  background: rgba(0,0,0,.05); color: var(--text-3); font-size: 15px;
}

.dlg-act {
  display: flex; gap: 10px; justify-content: flex-end;
  padding: 16px 24px 22px;
  margin-top: 8px;
  border-top: 1px dashed var(--border-soft);
}
.primary {
  background: var(--accent); color: #fff; border: none;
  padding: 9px 22px; border-radius: 999px;
  font-family: var(--font-serif); letter-spacing: .25em; font-size: 13px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(168,71,52,.28);
}

@media (max-width: 640px) {
  .summary-card { flex-direction: column; }
  .summary-grid { grid-template-columns: 1fr; }
  .field-grid.g2 { grid-template-columns: 1fr; }
  .zone-head { align-items: flex-start; flex-direction: column; gap: 12px; }
}
</style>

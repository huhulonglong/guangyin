<script setup lang="ts">
/**
 * 课程详情页
 * 展示按周记录的进度,支持快速勾选完成、记反思、贴附件外链
 */
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCourseStore } from '@/stores/courses'
import { useTaskStore } from '@/stores/tasks'
import AppHeader from '@/components/AppHeader.vue'

const route = useRoute()
const router = useRouter()
const courseS = useCourseStore()
const tasks = useTaskStore()

const courseId = computed(() => Number(route.params.id))
const course = computed(() => courseS.courses.find(c => c.id === courseId.value))
const weeks  = computed(() => courseS.weeks
  .filter(w => w.courseId === courseId.value)
  .sort((a, b) => a.weekNo - b.weekNo))

const editingWeekId = ref<number | null>(null)
const draft = ref({ topic: '', plan: '', reflect: '', attendance: 0 })
const newLink = ref({ name: '', url: '' })

onMounted(async () => {
  if (!courseS.loaded) await courseS.loadAll()
})

function openWeek(w: any) {
  editingWeekId.value = w.id
  draft.value = {
    topic: w.topic || '',
    plan:  w.plan  || '',
    reflect: w.reflect || '',
    attendance: w.attendance || 0
  }
}
async function saveWeek() {
  if (!editingWeekId.value) return
  await courseS.updateWeek(editingWeekId.value, { ...draft.value })
  editingWeekId.value = null
}
async function addLink(wid: number) {
  if (!newLink.value.url.trim()) return
  const w = weeks.value.find(x => x.id === wid)
  if (!w) return
  const links = [...(w.links || []), { name: newLink.value.name || newLink.value.url, url: newLink.value.url }]
  await courseS.updateWeek(wid, { links })
  newLink.value = { name: '', url: '' }
}
async function removeLink(wid: number, idx: number) {
  const w = weeks.value.find(x => x.id === wid)
  if (!w) return
  const links = w.links.filter((_, i) => i !== idx)
  await courseS.updateWeek(wid, { links })
}
async function addMoreWeeks() {
  const cur = weeks.value.length
  await courseS.generateWeeks(courseId.value, cur + 4)
}
/** 把本周记录转成事务(提醒备课) */
async function pushToTask(w: any) {
  if (!course.value) return
  await tasks.add({
    title: `备课: ${course.value.name} 第${w.weekNo}周${w.topic ? ' · ' + w.topic : ''}`,
    note:  w.plan || '',
    category: 'teaching',
    priority: 'normal',
    tags: [course.value.name, course.value.semester]
  })
  alert('已加入今日事务')
}

const progress = computed(() => {
  if (!weeks.value.length) return { done: 0, total: 0, pct: 0 }
  const done = weeks.value.filter(w => w.done).length
  return { done, total: weeks.value.length, pct: Math.round(done / weeks.value.length * 100) }
})

async function archiveCourse() {
  if (!course.value || !confirm('确定归档此课程?可在「我的」里查看')) return
  await courseS.updateCourse(course.value.id!, { status: 'archived' })
  router.push('/teaching')
}
async function deleteCourse() {
  if (!course.value || !confirm('删除将连同所有周记一并清除,不可恢复。')) return
  await courseS.removeCourse(course.value.id!)
  router.push('/teaching')
}
</script>

<template>
  <div class="page" v-if="course">
    <AppHeader :title="course.name" :subtitle="`${course.semester} · ${course.klass || ''}`">
      <template #actions>
        <button class="ico" @click="archiveCourse" title="归档">
          <svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 7h18M5 7v13h14V7M9 11h6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
        </button>
      </template>
    </AppHeader>

    <section class="overview">
      <div class="ov-line"><span class="lab">学时</span><span>{{ course.hours || '—' }}</span></div>
      <div class="ov-line"><span class="lab">学生</span><span>{{ course.studentCount || '—' }} 人</span></div>
      <div class="ov-line"><span class="lab">教材</span><span>{{ course.textbook || '—' }}</span></div>
      <div class="ov-line"><span class="lab">大纲</span>
        <a v-if="course.syllabusUrl" :href="course.syllabusUrl" target="_blank">查看 →</a>
        <span v-else class="dim">未填</span>
      </div>
      <div class="ov-line"><span class="lab">进度</span>
        <span>{{ progress.done }} / {{ progress.total }} 周 ({{ progress.pct }}%)</span>
      </div>
    </section>

    <section class="weeks">
      <div class="zone-head">
        <div class="zh">「周记」</div>
        <button class="ghost" @click="addMoreWeeks">+4 周</button>
      </div>

      <article v-for="w in weeks" :key="w.id" class="week-card" :class="{ done: w.done, editing: editingWeekId===w.id }">
        <header class="wh">
          <button class="check" :class="{ on: w.done }" @click="courseS.toggleWeekDone(w.id!)">
            <span v-if="w.done">✓</span>
          </button>
          <div class="wt">
            <div class="wno">第 {{ w.weekNo }} 周</div>
            <div class="topic" v-if="editingWeekId !== w.id" @click="openWeek(w)">
              {{ w.topic || '(待填主题)' }}
            </div>
            <input v-else v-model="draft.topic" placeholder="本周主题" class="topic-in"/>
          </div>
          <button class="more" @click="pushToTask(w)" title="转为事务">⤴</button>
        </header>

        <template v-if="editingWeekId === w.id">
          <label class="lbl">本周计划</label>
          <textarea v-model="draft.plan" rows="2" placeholder="本周准备讲什么、布置什么作业"/>
          <label class="lbl">课后回顾</label>
          <textarea v-model="draft.reflect" rows="2" placeholder="实际效果、学生反馈、要改进的点"/>
          <label class="lbl">出勤(人)</label>
          <input v-model.number="draft.attendance" type="number" class="num"/>

          <div class="links">
            <label class="lbl">附件外链 <span class="hint">课件/作业放云盘,贴链接即可</span></label>
            <div v-for="(lk, i) in w.links" :key="i" class="lk">
              <a :href="lk.url" target="_blank">{{ lk.name }}</a>
              <button class="x" @click="removeLink(w.id!, i)">×</button>
            </div>
            <div class="lk-add">
              <input v-model="newLink.name" placeholder="名称(选填)"/>
              <input v-model="newLink.url" placeholder="https://..."/>
              <button @click="addLink(w.id!)">+</button>
            </div>
          </div>

          <div class="act">
            <button class="ghost" @click="editingWeekId = null">取消</button>
            <button class="primary" @click="saveWeek">保存</button>
          </div>
        </template>

        <template v-else-if="w.plan || w.reflect || w.links.length">
          <p v-if="w.plan" class="p-line"><span class="tag">计划</span>{{ w.plan }}</p>
          <p v-if="w.reflect" class="p-line"><span class="tag">回顾</span>{{ w.reflect }}</p>
          <div v-if="w.links.length" class="lk-list">
            <a v-for="(lk, i) in w.links" :key="i" :href="lk.url" target="_blank" class="lk-chip">📎 {{ lk.name }}</a>
          </div>
        </template>
      </article>

      <div v-if="!weeks.length" class="empty">
        <div class="emp-d">尚无周记 · 点击 +4 周生成</div>
      </div>
    </section>

    <section class="danger">
      <button class="del" @click="deleteCourse">删除课程</button>
    </section>
  </div>

  <div v-else class="page">
    <AppHeader title="课程不存在"/>
    <div class="empty"><div class="emp-d">这门课程已删除或不存在</div></div>
  </div>
</template>

<style scoped>
.page { padding: 0 var(--gap-2) calc(var(--gap-6) + 60px); }
.ico { background: transparent; border: none; color: var(--text-2); width: 36px; height: 36px; border-radius: 10px; }

.overview {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: var(--radius-2); padding: var(--gap-3);
  display: grid; grid-template-columns: 1fr 1fr; gap: var(--gap-2) var(--gap-3);
  margin-bottom: var(--gap-3);
}
.ov-line { display: flex; gap: var(--gap-2); align-items: baseline; font-size: var(--fs-sm); }
.lab { color: var(--text-3); letter-spacing: .15em; min-width: 36px; }
.dim { color: var(--text-3); }

.zone-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: var(--gap-2); }
.zh { font-family: var(--font-serif); font-size: 20px; letter-spacing: .08em; }
.ghost {
  background: transparent; color: var(--text-2);
  border: 1px solid var(--border); padding: 6px 14px;
  border-radius: 999px; font-size: var(--fs-xs); letter-spacing: .15em;
}

.week-card {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: var(--radius-2); padding: var(--gap-3);
  margin-bottom: var(--gap-2); transition: border-color var(--dur-1);
}
.week-card.done { background: color-mix(in srgb, var(--surface) 70%, var(--bg)); }
.week-card.done .topic { text-decoration: line-through; color: var(--text-3); }
.week-card.editing { border-color: var(--accent); }

.wh { display: flex; align-items: center; gap: var(--gap-2); }
.check {
  width: 22px; height: 22px; border-radius: 50%;
  border: 1.5px solid var(--border); background: transparent;
  color: var(--surface); font-size: 13px; flex-shrink: 0;
}
.check.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.wt { flex: 1; }
.wno { font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .15em; }
.topic { font-family: var(--font-serif); font-size: 16px; color: var(--text-1); cursor: pointer; }
.topic-in {
  width: 100%; border: none; background: transparent;
  font-family: var(--font-serif); font-size: 16px; color: var(--text-1);
  border-bottom: 1px dashed var(--border); padding: 2px 0;
}
.more {
  background: transparent; border: none; color: var(--text-3);
  width: 28px; height: 28px;
}
.more:hover { color: var(--accent); }

.lbl { display: block; margin-top: var(--gap-2); font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .15em; }
.hint { color: var(--text-3); font-weight: 400; letter-spacing: 0; }
.week-card textarea, .num {
  width: 100%; box-sizing: border-box; margin-top: 4px;
  padding: 6px 8px; border: 1px solid var(--border);
  border-radius: var(--radius-1); background: var(--bg); font-size: 14px;
}
.num { width: 80px; }

.p-line {
  margin: 6px 0 0; font-size: var(--fs-sm); color: var(--text-2);
  line-height: 1.7;
}
.tag {
  display: inline-block; margin-right: 6px;
  padding: 1px 6px; background: var(--border-soft);
  border-radius: 3px; font-size: 11px; color: var(--text-3); letter-spacing: .1em;
}

.lk-list { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px; }
.lk-chip {
  font-size: var(--fs-xs); color: var(--text-2);
  background: var(--bg); border: 1px solid var(--border-soft);
  padding: 3px 10px; border-radius: 999px; text-decoration: none;
}

.lk { display: flex; align-items: center; gap: 8px; padding: 4px 0; font-size: var(--fs-sm); }
.lk a { color: var(--text-2); text-decoration: underline; flex: 1; word-break: break-all; }
.lk .x { background: transparent; border: none; color: var(--text-3); width: 20px; }
.lk-add { display: flex; gap: 4px; margin-top: 4px; }
.lk-add input { flex: 1; padding: 4px 8px; border: 1px dashed var(--border); border-radius: 4px; font-size: 13px; }
.lk-add button {
  width: 28px; height: 28px; border: 1px dashed var(--border);
  background: var(--bg); border-radius: 4px;
}

.act { display: flex; gap: var(--gap-2); justify-content: flex-end; margin-top: var(--gap-2); }
.act .primary {
  background: var(--text-1); color: var(--surface); border: none;
  padding: 6px 18px; border-radius: 999px; letter-spacing: .12em;
}

.empty { text-align: center; padding: 40px 0; }
.emp-d { color: var(--text-3); font-size: var(--fs-sm); }

.danger { margin-top: var(--gap-4); padding: var(--gap-3); text-align: center; }
.del {
  background: transparent; border: 1px solid #dc2626; color: #dc2626;
  padding: 6px 18px; border-radius: 999px;
  font-size: var(--fs-xs); letter-spacing: .15em;
}
</style>

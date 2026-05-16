<script setup lang="ts">
/**
 * 教研 · 主页
 * Tab 切换:课程库 / 竞赛馆
 * 设计:中式留白 + 朱砂印章签 + 衬线书名号
 */
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCourseStore } from '@/stores/courses'
import { useContestStore } from '@/stores/contests'
import AppHeader from '@/components/AppHeader.vue'

const router = useRouter()
const courseS = useCourseStore()
const contestS = useContestStore()

const tab = ref<'teach' | 'contest'>('teach')

onMounted(async () => {
  if (!courseS.loaded)  await courseS.loadAll()
  if (!contestS.loaded) await contestS.loadAll()
})

/* ---------- 教学 ---------- */
const showAddCourse = ref(false)
const newCourse = ref({ name: '', semester: currentSemester(), klass: '', hours: 32, studentCount: 30, totalWeeks: 16 })

function currentSemester() {
  const d = new Date()
  const y = d.getFullYear(), m = d.getMonth() + 1
  return m >= 8 || m <= 1 ? `${y}-秋` : `${y}-春`
}

async function submitCourse() {
  if (!newCourse.value.name.trim()) return
  const id = await courseS.addCourse({
    name: newCourse.value.name.trim(),
    semester: newCourse.value.semester,
    klass: newCourse.value.klass,
    hours: newCourse.value.hours,
    studentCount: newCourse.value.studentCount,
    tags: []
  })
  if (newCourse.value.totalWeeks > 0) {
    await courseS.generateWeeks(id, newCourse.value.totalWeeks)
  }
  showAddCourse.value = false
  newCourse.value = { name: '', semester: currentSemester(), klass: '', hours: 32, studentCount: 30, totalWeeks: 16 }
  router.push(`/teaching/course/${id}`)
}

function progressOf(courseId: number) {
  const ws = courseS.weeks.filter(w => w.courseId === courseId)
  if (!ws.length) return { done: 0, total: 0, pct: 0 }
  const done = ws.filter(w => w.done).length
  return { done, total: ws.length, pct: Math.round(done / ws.length * 100) }
}

/* ---------- 竞赛 ---------- */
const showAddContest = ref(false)
const newContest = ref({ name: '', form: 'team' as 'team'|'individual'|'mixed', level: 'province' as any, schedule: '', intro: '' })

async function submitContest() {
  if (!newContest.value.name.trim()) return
  const id = await contestS.addContest({
    name:     newContest.value.name.trim(),
    form:     newContest.value.form,
    level:    newContest.value.level,
    schedule: newContest.value.schedule,
    intro:    newContest.value.intro,
    tags:     []
  })
  showAddContest.value = false
  newContest.value = { name: '', form: 'team', level: 'province', schedule: '', intro: '' }
  router.push(`/teaching/contest/${id}`)
}

function summaryOf(contestId: number) {
  const eds = contestS.editions.filter(e => e.contestId === contestId)
  const eids = eds.map(e => e.id!)
  const ts  = contestS.teams.filter(t => eids.includes(t.editionId))
  const gold = ts.filter(t => t.awardLevel === 'gold').length
  const silver = ts.filter(t => t.awardLevel === 'silver').length
  const bronze = ts.filter(t => t.awardLevel === 'bronze').length
  const merit  = ts.filter(t => t.awardLevel === 'merit').length
  const yearMin = eds.length ? Math.min(...eds.map(e => e.year)) : null
  const yearMax = eds.length ? Math.max(...eds.map(e => e.year)) : null
  return { editions: eds.length, gold, silver, bronze, merit, yearMin, yearMax }
}

const activeContests = computed(() => contestS.contests)

function levelChar(l: string) {
  return l === 'national' ? '国' : l === 'international' ? '际' : l === 'province' ? '省' : '校'
}
function formText(f: string) {
  return f === 'team' ? '团体' : f === 'individual' ? '个人' : '团体+个人'
}
</script>

<template>
  <div class="page">
    <AppHeader title="教研" subtitle="教学为田 · 竞赛为林">
      <template #actions>
        <button class="ico" @click="router.push('/inspiration')" title="灵感库">
          <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2l3 7 7 .8-5 4.6 1.6 7L12 17.8 5.4 21.4 7 14.4 2 9.8 9 9z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>
        </button>
      </template>
    </AppHeader>

    <div class="tabs">
      <button :class="['tab', { on: tab==='teach' }]"   @click="tab='teach'">教学</button>
      <button :class="['tab', { on: tab==='contest' }]" @click="tab='contest'">竞赛</button>
      <span class="tab-bar" :class="tab"></span>
    </div>

    <!-- ============ 教学 ============ -->
    <section v-if="tab==='teach'" class="zone">
      <div class="zone-head">
        <div>
          <div class="zh">「课程库」</div>
          <div class="hint">按周记进度,期末一键导出</div>
        </div>
        <button class="add" @click="showAddCourse = true">＋ 新课程</button>
      </div>

      <div v-if="!courseS.activeCourses.length" class="empty">
        <div class="seal">空</div>
        <div class="emp-t">尚无课程</div>
        <div class="emp-d">点击右上"＋新课程"开始你的教学节律</div>
      </div>

      <div v-else class="course-list">
        <article v-for="c in courseS.activeCourses" :key="c.id"
                 class="course-card" :style="`--hue:${(c.hue||0)*45}`"
                 @click="router.push(`/teaching/course/${c.id}`)">
          <header>
            <h3>《{{ c.name }}》</h3>
            <span class="sem">{{ c.semester }}</span>
          </header>
          <div class="meta">
            <span v-if="c.klass">{{ c.klass }}</span>
            <span v-if="c.studentCount">{{ c.studentCount }}人</span>
            <span v-if="c.hours">{{ c.hours }}学时</span>
          </div>
          <div class="prog">
            <div class="bar"><div class="fill" :style="`width:${progressOf(c.id!).pct}%`"></div></div>
            <span class="pct">{{ progressOf(c.id!).done }} / {{ progressOf(c.id!).total }} 周</span>
          </div>
        </article>
      </div>
    </section>

    <!-- ============ 竞赛 ============ -->
    <section v-if="tab==='contest'" class="zone">
      <div class="zone-head">
        <div>
          <div class="zh">「竞赛馆」</div>
          <div class="hint">立大赛 · 年年办 · 沉淀经验与资产</div>
        </div>
        <button class="add" @click="showAddContest = true">＋ 立大赛</button>
      </div>

      <div v-if="!activeContests.length" class="empty">
        <div class="seal">立</div>
        <div class="emp-t">尚未建立大赛档案</div>
        <div class="emp-d">把你常带的学生竞赛立起来,从此届届相承</div>
      </div>

      <div v-else class="contest-list">
        <article v-for="c in activeContests" :key="c.id"
                 class="contest-card" :style="`--hue:${(c.hue||0)*45}`"
                 @click="router.push(`/teaching/contest/${c.id}`)">
          <div class="seal-row">
            <span class="seal-mini">{{ levelChar(c.level) }}</span>
            <span class="form">{{ formText(c.form) }}</span>
          </div>
          <h3>《{{ c.name }}》</h3>
          <p class="sched" v-if="c.schedule">{{ c.schedule }}</p>
          <p class="intro" v-if="c.intro">{{ c.intro }}</p>
          <div class="awards">
            <template v-if="summaryOf(c.id!).editions === 0">
              <span class="dim">尚未开届</span>
            </template>
            <template v-else>
              <span class="span-y">{{ summaryOf(c.id!).yearMin }}—{{ summaryOf(c.id!).yearMax }} · {{ summaryOf(c.id!).editions }} 届</span>
              <span v-if="summaryOf(c.id!).gold"   class="aw gold">金 {{ summaryOf(c.id!).gold }}</span>
              <span v-if="summaryOf(c.id!).silver" class="aw silver">银 {{ summaryOf(c.id!).silver }}</span>
              <span v-if="summaryOf(c.id!).bronze" class="aw bronze">铜 {{ summaryOf(c.id!).bronze }}</span>
            </template>
          </div>
        </article>
      </div>
    </section>

    <!-- ============ 新建课程对话框 ============ -->
    <div v-if="showAddCourse" class="dlg" @click.self="showAddCourse=false">
      <div class="dlg-card">
        <h3>新课程</h3>
        <label>课程名 <input v-model="newCourse.name" placeholder="如:移动应用开发" /></label>
        <div class="row">
          <label>学期 <input v-model="newCourse.semester" /></label>
          <label>班级 <input v-model="newCourse.klass" placeholder="如:232 物联" /></label>
        </div>
        <div class="row">
          <label>学时 <input v-model.number="newCourse.hours" type="number" /></label>
          <label>学生数 <input v-model.number="newCourse.studentCount" type="number" /></label>
          <label>周数 <input v-model.number="newCourse.totalWeeks" type="number" /></label>
        </div>
        <div class="dlg-act">
          <button class="ghost" @click="showAddCourse=false">取消</button>
          <button class="primary" @click="submitCourse">建立</button>
        </div>
      </div>
    </div>

    <!-- ============ 新建大赛对话框 ============ -->
    <div v-if="showAddContest" class="dlg" @click.self="showAddContest=false">
      <div class="dlg-card">
        <h3>立大赛</h3>
        <label>大赛名 <input v-model="newContest.name" placeholder="如:大唐杯 / 数学建模国赛" /></label>
        <div class="row">
          <label>形式
            <select v-model="newContest.form">
              <option value="team">团体</option>
              <option value="individual">个人</option>
              <option value="mixed">混合</option>
            </select>
          </label>
          <label>级别
            <select v-model="newContest.level">
              <option value="school">校级</option>
              <option value="province">省级</option>
              <option value="national">国家级</option>
              <option value="international">国际</option>
            </select>
          </label>
        </div>
        <label>举办时段 <input v-model="newContest.schedule" placeholder="如:每年 3-5 月" /></label>
        <label>简介 <textarea v-model="newContest.intro" rows="2" placeholder="一句话说明" /></label>
        <div class="dlg-act">
          <button class="ghost" @click="showAddContest=false">取消</button>
          <button class="primary" @click="submitContest">立档案</button>
        </div>
      </div>
    </div>

  </div>
</template>

<style scoped>
.page { padding: 0 var(--gap-2) calc(var(--gap-6) + 60px); }
.ico {
  background: transparent; border: none; color: var(--text-2);
  width: 36px; height: 36px; border-radius: 10px;
  display: inline-flex; align-items: center; justify-content: center;
}
.ico:hover { color: var(--accent); }

.tabs {
  display: flex; gap: var(--gap-3); position: relative;
  border-bottom: 1px solid var(--border-soft);
  margin: 0 0 var(--gap-3) 0;
}
.tab {
  background: transparent; border: none; padding: 14px 4px 12px;
  font-family: var(--font-serif); font-size: 17px; letter-spacing: .12em;
  color: var(--text-3); cursor: pointer; transition: color var(--dur-1);
}
.tab.on { color: var(--text-1); }
.tab-bar {
  position: absolute; bottom: -1px;
  width: 32px; height: 2px; background: var(--accent);
  transition: transform var(--dur-2) var(--ease-out);
}
.tab-bar.teach   { transform: translateX(0); }
.tab-bar.contest { transform: translateX(56px); }

.zone-head {
  display: flex; justify-content: space-between; align-items: flex-end;
  margin-bottom: var(--gap-3);
}
.zh { font-family: var(--font-serif); font-size: 22px; letter-spacing: .08em; color: var(--text-1); }
.hint { font-size: var(--fs-sm); color: var(--text-3); margin-top: 2px; }
.add {
  background: var(--text-1); color: var(--surface);
  border: none; padding: 8px 14px; border-radius: 999px;
  font-size: var(--fs-sm); font-family: var(--font-serif);
  letter-spacing: .15em;
}

.empty { text-align: center; padding: 60px 0; }
.seal {
  display: inline-flex; align-items: center; justify-content: center;
  width: 56px; height: 56px; border-radius: 8px;
  background: var(--accent); color: #fff;
  font-family: var(--font-serif); font-size: 26px;
  font-weight: 600; box-shadow: var(--shadow-2);
  transform: rotate(-4deg);
}
.emp-t { margin-top: var(--gap-3); font-family: var(--font-serif); font-size: 18px; color: var(--text-2); }
.emp-d { margin-top: 4px; font-size: var(--fs-sm); color: var(--text-3); }

.course-list { display: grid; grid-template-columns: 1fr; gap: var(--gap-3); }
.course-card {
  position: relative;
  padding: var(--gap-3) var(--gap-3) var(--gap-2);
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-2);
  transition: transform var(--dur-1), box-shadow var(--dur-1);
  cursor: pointer; overflow: hidden;
}
.course-card::before {
  content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px;
  background: hsl(var(--hue, 0) 50% 50%);
}
.course-card:active { transform: translateY(1px); }
.course-card header { display: flex; justify-content: space-between; align-items: baseline; }
.course-card h3 {
  margin: 0; font-family: var(--font-serif); font-size: 18px;
  letter-spacing: .04em; color: var(--text-1);
}
.sem { font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .12em; }
.meta {
  margin-top: 6px; display: flex; gap: var(--gap-2);
  font-size: var(--fs-sm); color: var(--text-3);
}
.prog { margin-top: var(--gap-2); display: flex; align-items: center; gap: var(--gap-2); }
.bar {
  flex: 1; height: 4px; border-radius: 2px;
  background: var(--border-soft); overflow: hidden;
}
.fill {
  height: 100%; background: hsl(var(--hue, 0) 50% 50%);
  transition: width var(--dur-2) var(--ease-out);
}
.pct { font-size: var(--fs-xs); color: var(--text-3); font-variant-numeric: tabular-nums; }

.contest-list { display: grid; grid-template-columns: 1fr; gap: var(--gap-3); }
.contest-card {
  padding: var(--gap-3);
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-2);
  cursor: pointer;
  position: relative;
}
.contest-card h3 {
  margin: 6px 0 4px; font-family: var(--font-serif);
  font-size: 19px; color: var(--text-1); letter-spacing: .04em;
}
.seal-row { display: flex; align-items: center; gap: var(--gap-2); }
.seal-mini {
  width: 24px; height: 24px; display: inline-flex;
  align-items: center; justify-content: center;
  background: var(--accent); color: #fff;
  font-family: var(--font-serif); font-size: 13px;
  border-radius: 4px;
}
.form { font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .15em; }
.sched, .intro { margin: 4px 0; font-size: var(--fs-sm); color: var(--text-3); }
.awards {
  margin-top: var(--gap-2); display: flex; flex-wrap: wrap; gap: 6px;
  align-items: center; font-size: var(--fs-xs);
}
.span-y { color: var(--text-3); letter-spacing: .08em; margin-right: 4px; }
.aw {
  padding: 2px 8px; border-radius: 999px; font-family: var(--font-serif);
  letter-spacing: .12em;
}
.aw.gold   { background: #fef3c7; color: #92400e; }
.aw.silver { background: #f1f5f9; color: #475569; }
.aw.bronze { background: #fef2e8; color: #9a3412; }
.dim { color: var(--text-3); font-size: var(--fs-sm); }

/* dialog */
.dlg {
  position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 100;
  display: flex; align-items: center; justify-content: center;
  padding: var(--gap-3);
}
.dlg-card {
  background: var(--surface); border-radius: var(--radius-3);
  padding: var(--gap-4); max-width: 420px; width: 100%;
}
.dlg-card h3 {
  margin: 0 0 var(--gap-3); font-family: var(--font-serif);
  font-size: 20px; letter-spacing: .08em;
}
.dlg-card label {
  display: block; margin-bottom: var(--gap-2);
  font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .1em;
}
.dlg-card input, .dlg-card select, .dlg-card textarea {
  width: 100%; box-sizing: border-box; margin-top: 4px;
  padding: 8px 10px; border: 1px solid var(--border);
  border-radius: var(--radius-1); background: var(--bg);
  font-size: 15px; color: var(--text-1);
}
.row { display: flex; gap: var(--gap-2); }
.row label { flex: 1; }
.dlg-act {
  display: flex; gap: var(--gap-2); justify-content: flex-end;
  margin-top: var(--gap-3);
}
.dlg-act .primary {
  background: var(--text-1); color: var(--surface); border: none;
  padding: 8px 18px; border-radius: 999px; font-family: var(--font-serif);
  letter-spacing: .15em;
}
.dlg-act .ghost {
  background: transparent; color: var(--text-2); border: 1px solid var(--border);
  padding: 7px 16px; border-radius: 999px;
}
</style>

<script setup lang="ts">
/**
 * 单届详情页
 * 三栏:里程碑(时间轴) / 队伍(含成员) / 本届资产&经验
 * 学生姓名敏感,需 PIN 通过后展示
 */
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { useContestStore } from '@/stores/contests'
import { useSettingsStore } from '@/stores/settings'
import AppHeader from '@/components/AppHeader.vue'

const route = useRoute()
const router = useRouter()
const cs = useContestStore()
const settings = useSettingsStore()

const id = computed(() => Number(route.params.id))
const edition = computed(() => cs.editions.find(e => e.id === id.value))
const contest = computed(() => edition.value ? cs.contests.find(c => c.id === edition.value!.contestId) : null)
const teams   = computed(() => cs.teams.filter(t => t.editionId === id.value))
const editionAssets = computed(() =>
  cs.assets.filter(a => a.editionId === id.value || (!a.editionId && a.contestId === contest.value?.id && a.inheritable)))

const tab = ref<'miles' | 'teams' | 'mix'>('teams')
const namesUnlocked = ref(false)
const pinInput = ref('')
const pinError = ref('')

onMounted(async () => {
  if (!cs.loaded) await cs.loadAll()
  if (!settings.loaded) await settings.load()
})

const needPIN = computed(() => settings.hasPin)

async function tryUnlock() {
  if (!pinInput.value) return
  const ok = await settings.tryUnlock(pinInput.value)
  if (ok) { namesUnlocked.value = true; pinError.value = '' }
  else pinError.value = '密码错'
  pinInput.value = ''
}

/* ---------- 里程碑 ---------- */
const showAddMile = ref(false)
const newMile = ref({ name: '', at: '' })
async function addMilestone() {
  if (!edition.value || !newMile.value.name) return
  const at = newMile.value.at ? new Date(newMile.value.at).getTime() : Date.now()
  const milestones = [...(edition.value.milestones || []), { name: newMile.value.name, at, done: false }]
    .sort((a, b) => a.at - b.at)
  await cs.updateEdition(edition.value.id!, { milestones })
  newMile.value = { name: '', at: '' }
  showAddMile.value = false
}
async function toggleMile(idx: number) {
  if (!edition.value) return
  const ms = (edition.value.milestones || []).map((m, i) =>
    i === idx ? { ...m, done: !m.done } : m)
  await cs.updateEdition(edition.value.id!, { milestones: ms })
}
async function delMile(idx: number) {
  if (!edition.value) return
  const ms = (edition.value.milestones || []).filter((_, i) => i !== idx)
  await cs.updateEdition(edition.value.id!, { milestones: ms })
}

/* ---------- 状态推进 ---------- */
async function setStatus(s: any) {
  if (!edition.value) return
  await cs.updateEdition(edition.value.id!, { status: s })
}

/* ---------- 队伍 ---------- */
const showAddTeam = ref(false)
const newTeam = ref({ name: '', solo: false, stage: '' })
async function addTeam() {
  if (!edition.value || !newTeam.value.name.trim()) return
  await cs.addTeam(edition.value.id!, {
    name: newTeam.value.name.trim(),
    solo: newTeam.value.solo,
    stage: newTeam.value.stage
  })
  newTeam.value = { name: '', solo: false, stage: '' }
  showAddTeam.value = false
}
async function setAward(teamId: number, lv: any) {
  await cs.updateTeam(teamId, { awardLevel: lv })
}

/* ---------- 成员 ---------- */
const expandedTeam = ref<number | null>(null)
const newMember = ref({ name: '', klass: '', studentId: '', contact: '', role: 'member' as any })
function membersOf(teamId: number) {
  return cs.members.filter(m => m.teamId === teamId)
}
async function addMember(teamId: number) {
  if (!edition.value || !newMember.value.name.trim()) return
  await cs.addMember(teamId, edition.value.id!, { ...newMember.value })
  newMember.value = { name: '', klass: '', studentId: '', contact: '', role: 'member' }
}

/* ---------- 总结 ---------- */
const draftSummary = ref('')
const editingSummary = ref(false)
function startEditSummary() {
  draftSummary.value = edition.value?.summary || ''
  editingSummary.value = true
}
async function saveSummary() {
  if (!edition.value) return
  await cs.updateEdition(edition.value.id!, { summary: draftSummary.value })
  editingSummary.value = false
}

function maskName(n: string) {
  if (namesUnlocked.value || !needPIN.value) return n
  if (!n) return ''
  return n[0] + '*'.repeat(Math.max(1, n.length - 1))
}
function statusText(s: string) {
  return ({ preparing:'筹备', training:'集训', competing:'参赛中', reviewed:'已复盘', archived:'归档' } as any)[s] || s
}

async function deleteEdition() {
  if (!edition.value || !confirm('删除本届将连同队伍/成员一并清除')) return
  const cid = edition.value.contestId
  await cs.removeEdition(edition.value.id!)
  router.push(`/teaching/contest/${cid}`)
}
</script>

<template>
  <div class="page" v-if="edition && contest">
    <AppHeader :title="`《${contest.name}》${edition.year}届`"
               :subtitle="edition.ordinal || ''"/>

    <!-- 状态 + 删除 -->
    <section class="status-row">
      <span class="lab">届态</span>
      <select :value="edition.status" @change="setStatus(($event.target as any).value)" class="stat-sel">
        <option value="preparing">筹备</option>
        <option value="training">集训</option>
        <option value="competing">参赛中</option>
        <option value="reviewed">已复盘</option>
        <option value="archived">归档</option>
      </select>
      <button class="del-mini" @click="deleteEdition">删除本届</button>
    </section>

    <div class="tabs">
      <button :class="['tab',{on:tab==='teams'}]"  @click="tab='teams'">队伍</button>
      <button :class="['tab',{on:tab==='miles'}]"  @click="tab='miles'">里程碑</button>
      <button :class="['tab',{on:tab==='mix'}]"    @click="tab='mix'">资产/总结</button>
    </div>

    <!-- ============ 队伍 ============ -->
    <section v-if="tab==='teams'" class="zone">
      <!-- PIN 解锁 -->
      <div v-if="needPIN && !namesUnlocked" class="pin-bar">
        <span class="emoji-lock">●</span>
        <span class="lock-t">学生姓名已加密</span>
        <input v-model="pinInput" type="password" placeholder="PIN" @keyup.enter="tryUnlock"/>
        <button @click="tryUnlock">解锁</button>
        <span v-if="pinError" class="err">{{ pinError }}</span>
      </div>

      <button class="big-add" @click="showAddTeam=true">＋ 加入队伍 / 选手</button>

      <div v-if="!teams.length" class="empty">
        <div class="emp-d">尚无参赛队 · 点击上方加入</div>
      </div>

      <article v-for="t in teams" :key="t.id" class="team-card">
        <header class="th">
          <div class="th-l">
            <h4>{{ t.solo ? maskName(t.name) : t.name }}</h4>
            <span v-if="t.solo" class="solo">个人</span>
            <span v-if="t.stage" class="stage">{{ t.stage }}</span>
          </div>
          <div class="th-r">
            <select :value="t.awardLevel || 'none'" @change="setAward(t.id!, ($event.target as any).value)" class="aw-sel">
              <option value="none">未获奖</option>
              <option value="gold">金</option>
              <option value="silver">银</option>
              <option value="bronze">铜</option>
              <option value="merit">优胜</option>
            </select>
          </div>
        </header>

        <button v-if="!t.solo" class="exp-btn" @click="expandedTeam = expandedTeam === t.id ? null : t.id!">
          {{ expandedTeam === t.id ? '▾' : '▸' }} 队员 ({{ membersOf(t.id!).length }})
        </button>

        <div v-if="!t.solo && expandedTeam === t.id" class="members">
          <div v-for="m in membersOf(t.id!)" :key="m.id" class="m-row">
            <span class="m-name">{{ maskName(m.name) }}</span>
            <span class="m-meta">{{ m.klass }} {{ m.studentId }}</span>
            <span class="m-role">{{ ({captain:'队长',member:'队员',coach:'教练',consultant:'顾问'} as any)[m.role] }}</span>
            <button class="x" @click="cs.removeMember(m.id!)">×</button>
          </div>
          <div v-if="!needPIN || namesUnlocked" class="add-mem">
            <input v-model="newMember.name" placeholder="姓名"/>
            <input v-model="newMember.klass" placeholder="班级"/>
            <input v-model="newMember.studentId" placeholder="学号"/>
            <select v-model="newMember.role">
              <option value="captain">队长</option>
              <option value="member">队员</option>
              <option value="coach">教练</option>
              <option value="consultant">顾问</option>
            </select>
            <button class="add-btn" @click="addMember(t.id!)">＋</button>
          </div>
        </div>

        <button class="del-team" @click="cs.removeTeam(t.id!)">删除该队</button>
      </article>
    </section>

    <!-- ============ 里程碑 ============ -->
    <section v-if="tab==='miles'" class="zone">
      <div class="zone-head">
        <div class="zh-sm">「时间轴」</div>
        <button class="add" @click="showAddMile=true">＋ 加节点</button>
      </div>
      <div v-if="!(edition.milestones && edition.milestones.length)" class="empty">
        <div class="emp-d">尚无里程碑 · 例如 报名截止 / 初赛 / 决赛</div>
      </div>
      <ol v-else class="timeline">
        <li v-for="(m, i) in edition.milestones" :key="i" :class="{ done: m.done }">
          <button class="dot" @click="toggleMile(i)">
            <span v-if="m.done">✓</span>
          </button>
          <div class="mline">
            <div class="mname">{{ m.name }}</div>
            <div class="mat">{{ dayjs(m.at).format('YYYY-MM-DD') }}</div>
          </div>
          <button class="x" @click="delMile(i)">×</button>
        </li>
      </ol>
    </section>

    <!-- ============ 资产 / 总结 ============ -->
    <section v-if="tab==='mix'" class="zone">
      <div class="zone-head"><div class="zh-sm">「赛后总结」</div></div>
      <div v-if="!editingSummary" class="sum-view" @click="startEditSummary">
        <p v-if="edition.summary" class="sum-body">{{ edition.summary }}</p>
        <p v-else class="emp-d">点击此处写赛后总结</p>
      </div>
      <div v-else class="sum-edit">
        <textarea v-model="draftSummary" rows="6" placeholder="本届做对了什么、做错了什么、下届怎么改"/>
        <div class="dlg-act">
          <button class="ghost" @click="editingSummary=false">取消</button>
          <button class="primary" @click="saveSummary">保存</button>
        </div>
      </div>

      <div class="zone-head" style="margin-top:24px"><div class="zh-sm">「本届资产」<span class="hint">含跨届继承的</span></div></div>
      <div v-if="!editionAssets.length" class="empty">
        <div class="emp-d">本届暂无资产 · 去大赛档案页"资产池"添加</div>
      </div>
      <div v-else class="ass-list">
        <a v-for="a in editionAssets" :key="a.id" :href="a.url || '#'" target="_blank" class="ass-chip">
          {{ a.title }}<span v-if="!a.editionId" class="ic">承</span>
        </a>
      </div>
    </section>

    <!-- 队伍 dialog -->
    <div v-if="showAddTeam" class="dlg" @click.self="showAddTeam=false">
      <div class="dlg-card">
        <h3>新队伍</h3>
        <label>名称<input v-model="newTeam.name" placeholder="如:逐光队 或 张三"/></label>
        <div class="row">
          <label class="ckb"><input type="checkbox" v-model="newTeam.solo"/> 个人参赛</label>
          <label>当前阶段<input v-model="newTeam.stage" placeholder="如:初赛"/></label>
        </div>
        <div class="dlg-act">
          <button class="ghost" @click="showAddTeam=false">取消</button>
          <button class="primary" @click="addTeam">建立</button>
        </div>
      </div>
    </div>

    <!-- 里程碑 dialog -->
    <div v-if="showAddMile" class="dlg" @click.self="showAddMile=false">
      <div class="dlg-card">
        <h3>加里程碑</h3>
        <label>名称<input v-model="newMile.name" placeholder="如:决赛答辩"/></label>
        <label>日期<input v-model="newMile.at" type="date"/></label>
        <div class="dlg-act">
          <button class="ghost" @click="showAddMile=false">取消</button>
          <button class="primary" @click="addMilestone">加入</button>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="page">
    <AppHeader title="届次不存在"/>
  </div>
</template>

<style scoped>
.page { padding: 0 var(--gap-2) calc(var(--gap-6) + 60px); }

.status-row {
  display: flex; align-items: center; gap: var(--gap-2);
  margin-bottom: var(--gap-3); padding: 10px var(--gap-3);
  background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--radius-1);
}
.lab { font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .15em; }
.stat-sel {
  flex: 1; padding: 6px 8px; border: 1px solid var(--border);
  border-radius: 4px; background: var(--bg); font-size: 14px;
}
.del-mini {
  background: transparent; border: 1px solid #dc2626; color: #dc2626;
  padding: 4px 12px; border-radius: 999px; font-size: var(--fs-xs);
}

.tabs { display: flex; gap: var(--gap-3); border-bottom: 1px solid var(--border-soft); margin-bottom: var(--gap-3); }
.tab { background: transparent; border: none; padding: 10px 4px; font-family: var(--font-serif); font-size: 15px; letter-spacing: .12em; color: var(--text-3); border-bottom: 2px solid transparent; }
.tab.on { color: var(--text-1); border-bottom-color: var(--accent); }

.pin-bar {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 12px; margin-bottom: var(--gap-2);
  background: #fef3c7; border-radius: var(--radius-1);
  font-size: 13px; color: #92400e;
}
.emoji-lock { width: 6px; height: 6px; border-radius: 50%; background: #92400e; }
.lock-t { letter-spacing: .1em; }
.pin-bar input { flex: 1; padding: 4px 8px; border: 1px solid #fde68a; border-radius: 4px; background: #fffbeb; font-size: 13px; }
.pin-bar button { background: #92400e; color: #fff; border: none; padding: 4px 12px; border-radius: 4px; }
.err { color: #dc2626; }

.big-add {
  display: block; width: 100%; padding: 12px;
  background: var(--text-1); color: var(--surface); border: none;
  border-radius: var(--radius-2); margin-bottom: var(--gap-2);
  font-family: var(--font-serif); letter-spacing: .15em; font-size: 15px;
}
.empty { text-align: center; padding: 32px 0; }
.emp-d { color: var(--text-3); font-size: var(--fs-sm); }

/* team */
.team-card {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: var(--radius-2); padding: var(--gap-2) var(--gap-3);
  margin-bottom: var(--gap-2);
}
.th { display: flex; justify-content: space-between; align-items: center; }
.th-l { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.th h4 { margin: 0; font-family: var(--font-serif); font-size: 16px; color: var(--text-1); }
.solo, .stage {
  font-size: var(--fs-xs); padding: 1px 8px; border-radius: 999px;
  background: var(--bg); border: 1px solid var(--border-soft); color: var(--text-3);
  letter-spacing: .1em;
}
.aw-sel { padding: 4px 8px; border: 1px solid var(--border); border-radius: 4px; background: var(--bg); font-size: 13px; }

.exp-btn { background: transparent; border: none; color: var(--text-3); font-size: 13px; padding: 6px 0; letter-spacing: .1em; }
.members { padding: 4px 0 8px; border-top: 1px dashed var(--border-soft); }
.m-row { display: flex; align-items: center; gap: 8px; padding: 4px 0; font-size: 13px; }
.m-name { color: var(--text-1); min-width: 56px; }
.m-meta { color: var(--text-3); flex: 1; }
.m-role {
  font-size: 11px; padding: 1px 6px; background: var(--accent); color: #fff;
  border-radius: 3px; letter-spacing: .1em;
}
.add-mem { display: flex; gap: 4px; margin-top: 6px; flex-wrap: wrap; }
.add-mem input, .add-mem select { padding: 4px 6px; border: 1px dashed var(--border); border-radius: 4px; font-size: 12px; flex: 1; min-width: 70px; }
.add-btn { width: 28px; background: var(--accent); color: #fff; border: none; border-radius: 4px; }
.del-team {
  background: transparent; border: none; color: var(--text-3);
  font-size: 11px; padding: 6px 0 0; letter-spacing: .1em; cursor: pointer;
}
.del-team:hover { color: #dc2626; }
.x { background: transparent; border: none; color: var(--text-3); width: 24px; cursor: pointer; }

/* timeline */
.timeline { list-style: none; margin: 0; padding: 0 0 0 12px; border-left: 1px dashed var(--border); }
.timeline li {
  position: relative; padding: 8px 0 8px var(--gap-3);
  display: flex; align-items: center; gap: var(--gap-2);
}
.timeline li.done { color: var(--text-3); text-decoration: line-through; }
.dot {
  position: absolute; left: -19px; width: 14px; height: 14px;
  background: var(--surface); border: 2px solid var(--border);
  border-radius: 50%; padding: 0;
  display: flex; align-items: center; justify-content: center;
  font-size: 9px; color: var(--surface);
}
.timeline li.done .dot { background: var(--accent); border-color: var(--accent); color: #fff; }
.mline { flex: 1; }
.mname { font-family: var(--font-serif); font-size: 15px; color: var(--text-1); }
.mat { font-size: var(--fs-xs); color: var(--text-3); margin-top: 2px; font-variant-numeric: tabular-nums; }

.zone-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: var(--gap-2); }
.zh-sm { font-family: var(--font-serif); font-size: 16px; letter-spacing: .08em; }
.hint { color: var(--text-3); font-size: var(--fs-xs); margin-left: 6px; letter-spacing: 0; }
.add { background: var(--text-1); color: var(--surface); border: none; padding: 6px 14px; border-radius: 999px; font-size: var(--fs-xs); letter-spacing: .15em; }

.sum-view {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: var(--radius-2); padding: var(--gap-3); cursor: pointer;
  min-height: 80px;
}
.sum-body { margin: 0; font-size: var(--fs-md); color: var(--text-2); line-height: 1.9; white-space: pre-wrap; }
.sum-edit textarea {
  width: 100%; box-sizing: border-box;
  padding: var(--gap-2); border: 1px solid var(--accent);
  border-radius: var(--radius-1); background: var(--bg);
  font-size: var(--fs-md); color: var(--text-1);
  font-family: var(--font-serif); line-height: 1.9;
}

.ass-list { display: flex; flex-wrap: wrap; gap: 6px; }
.ass-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 10px; background: var(--surface);
  border: 1px solid var(--border-soft); border-radius: 999px;
  font-size: var(--fs-sm); color: var(--text-2); text-decoration: none;
}
.ass-chip .ic {
  display: inline-flex; width: 16px; height: 16px;
  align-items: center; justify-content: center; background: var(--accent);
  color: #fff; border-radius: 50%; font-size: 10px;
}

.dlg { position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 100; display: flex; align-items: center; justify-content: center; padding: var(--gap-3); }
.dlg-card { background: var(--surface); border-radius: var(--radius-3); padding: var(--gap-4); max-width: 420px; width: 100%; }
.dlg-card h3 { margin: 0 0 var(--gap-3); font-family: var(--font-serif); font-size: 20px; letter-spacing: .08em; }
.dlg-card label { display: block; margin-bottom: var(--gap-2); font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .1em; }
.dlg-card label.ckb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-2); margin-top: 24px; }
.dlg-card input[type=checkbox] { width: auto; margin: 0; }
.dlg-card input, .dlg-card select, .dlg-card textarea { width: 100%; box-sizing: border-box; margin-top: 4px; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius-1); background: var(--bg); font-size: 15px; color: var(--text-1); }
.row { display: flex; gap: var(--gap-2); }
.row label { flex: 1; }
.dlg-act { display: flex; gap: var(--gap-2); justify-content: flex-end; margin-top: var(--gap-3); }
.dlg-act .primary { background: var(--text-1); color: var(--surface); border: none; padding: 8px 18px; border-radius: 999px; }
.dlg-act .ghost { background: transparent; color: var(--text-2); border: 1px solid var(--border); padding: 7px 16px; border-radius: 999px; }
</style>

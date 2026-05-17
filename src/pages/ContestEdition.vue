<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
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
const edition = computed(() => cs.editions.find(item => item.id === id.value))
const contest = computed(() => edition.value ? cs.contests.find(item => item.id === edition.value!.contestId) : null)
const teams = computed(() => cs.teams.filter(item => item.editionId === id.value))
const editionAssets = computed(() =>
  cs.assets.filter(item => item.editionId === id.value || (!item.editionId && item.contestId === contest.value?.id && item.inheritable))
)

const tab = ref<'miles' | 'teams' | 'mix'>('teams')
const namesUnlocked = ref(false)
const pinInput = ref('')
const pinError = ref('')

const showAddMile = ref(false)
const newMile = ref({ name: '', at: '' })

const showAddTeam = ref(false)
const newTeam = ref({ name: '', solo: false, stage: '' })

const expandedTeam = ref<number | null>(null)
const newMember = ref({ name: '', klass: '', studentId: '', contact: '', role: 'member' as 'captain' | 'member' | 'coach' | 'consultant' })

const draftSummary = ref('')
const editingSummary = ref(false)

onMounted(async () => {
  if (!cs.loaded) await cs.loadAll()
  if (!settings.loaded) await settings.load()
})

const needPIN = computed(() => settings.hasPin)

function closePage() {
  if (contest.value) router.push(`/teaching/contest/${contest.value.id}`)
  else router.push('/teaching')
}

async function tryUnlock() {
  if (!pinInput.value) return
  const ok = await settings.tryUnlock(pinInput.value)
  if (ok) {
    namesUnlocked.value = true
    pinError.value = ''
  } else {
    pinError.value = '密码错误'
  }
  pinInput.value = ''
}

async function addMilestone() {
  if (!edition.value || !newMile.value.name) return
  const at = newMile.value.at ? new Date(newMile.value.at).getTime() : Date.now()
  const milestones = [...(edition.value.milestones || []), { name: newMile.value.name, at, done: false }]
    .sort((a, b) => a.at - b.at)
  await cs.updateEdition(edition.value.id!, { milestones })
  newMile.value = { name: '', at: '' }
  showAddMile.value = false
}

async function toggleMile(index: number) {
  if (!edition.value) return
  const milestones = (edition.value.milestones || []).map((item, itemIndex) =>
    itemIndex === index ? { ...item, done: !item.done } : item
  )
  await cs.updateEdition(edition.value.id!, { milestones })
}

async function delMile(index: number) {
  if (!edition.value) return
  const milestones = (edition.value.milestones || []).filter((_, itemIndex) => itemIndex !== index)
  await cs.updateEdition(edition.value.id!, { milestones })
}

async function setStatus(status: 'preparing' | 'training' | 'competing' | 'reviewed' | 'archived') {
  if (!edition.value) return
  await cs.updateEdition(edition.value.id!, { status })
}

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

async function setAward(teamId: number, awardLevel: 'gold' | 'silver' | 'bronze' | 'merit' | 'none') {
  await cs.updateTeam(teamId, { awardLevel })
}

function membersOf(teamId: number) {
  return cs.members.filter(item => item.teamId === teamId)
}

async function addMember(teamId: number) {
  if (!edition.value || !newMember.value.name.trim()) return
  await cs.addMember(teamId, edition.value.id!, { ...newMember.value })
  newMember.value = { name: '', klass: '', studentId: '', contact: '', role: 'member' }
}

function startEditSummary() {
  draftSummary.value = edition.value?.summary || ''
  editingSummary.value = true
}

async function saveSummary() {
  if (!edition.value) return
  await cs.updateEdition(edition.value.id!, { summary: draftSummary.value })
  editingSummary.value = false
}

function maskName(name: string) {
  if (namesUnlocked.value || !needPIN.value) return name
  if (!name) return ''
  return name[0] + '*'.repeat(Math.max(1, name.length - 1))
}

async function deleteEdition() {
  if (!edition.value || !confirm('删除本届将连同队伍与成员一起清除。确认继续？')) return
  const contestId = edition.value.contestId
  await cs.removeEdition(edition.value.id!)
  router.push(`/teaching/contest/${contestId}`)
}
</script>

<template>
  <div class="page" v-if="edition && contest">
    <AppHeader :title="`${contest.name} · ${edition.year}届`" :caption="edition.ordinal || '本届队伍、里程碑与赛后总结'">
      <template #actions>
        <button class="ico" @click="closePage" title="关闭页面">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
      </template>
    </AppHeader>

    <section class="status-row">
      <span class="lab">届状态</span>
      <select :value="edition.status" @change="setStatus(($event.target as HTMLSelectElement).value as any)" class="stat-sel">
        <option value="preparing">筹备</option>
        <option value="training">集训</option>
        <option value="competing">参赛中</option>
        <option value="reviewed">已复盘</option>
        <option value="archived">归档</option>
      </select>
      <button class="del-mini" @click="deleteEdition">删除本届</button>
    </section>

    <div class="tabs">
      <button :class="['tab', { on: tab === 'teams' }]" @click="tab = 'teams'">队伍</button>
      <button :class="['tab', { on: tab === 'miles' }]" @click="tab = 'miles'">里程碑</button>
      <button :class="['tab', { on: tab === 'mix' }]" @click="tab = 'mix'">资产 / 总结</button>
    </div>

    <section v-if="tab === 'teams'" class="zone">
      <div v-if="needPIN && !namesUnlocked" class="pin-bar">
        <span class="pin-dot"></span>
        <span class="lock-t">学生姓名已加密</span>
        <input v-model="pinInput" type="password" placeholder="PIN" @keyup.enter="tryUnlock" />
        <button @click="tryUnlock">解锁</button>
        <span v-if="pinError" class="err">{{ pinError }}</span>
      </div>

      <button class="big-add" @click="showAddTeam = true">＋ 加入队伍 / 选手</button>

      <div v-if="!teams.length" class="empty">
        <div class="seal">队</div>
        <div class="emp-d">还没有参赛队伍，先把本届成员拉起来。</div>
      </div>

      <article v-for="team in teams" :key="team.id" class="team-card">
        <div class="th">
          <div class="th-l">
            <h4>{{ team.solo ? maskName(team.name) : team.name }}</h4>
            <span v-if="team.solo" class="solo">个人</span>
            <span v-if="team.stage" class="stage">{{ team.stage }}</span>
          </div>
          <select :value="team.awardLevel || 'none'" @change="setAward(team.id!, ($event.target as HTMLSelectElement).value as any)" class="aw-sel">
            <option value="none">未获奖</option>
            <option value="gold">金</option>
            <option value="silver">银</option>
            <option value="bronze">铜</option>
            <option value="merit">优胜</option>
          </select>
        </div>

        <button v-if="!team.solo" class="exp-btn" @click="expandedTeam = expandedTeam === team.id ? null : team.id!">
          {{ expandedTeam === team.id ? '收起' : '展开' }}队员（{{ membersOf(team.id!).length }}）
        </button>

        <div v-if="!team.solo && expandedTeam === team.id" class="members">
          <div v-for="member in membersOf(team.id!)" :key="member.id" class="m-row">
            <span class="m-name">{{ maskName(member.name) }}</span>
            <span class="m-meta">{{ member.klass }} {{ member.studentId }}</span>
            <span class="m-role">{{ ({ captain: '队长', member: '队员', coach: '教练', consultant: '顾问' } as Record<string, string>)[member.role] }}</span>
            <button class="mini-x" @click="cs.removeMember(member.id!)">×</button>
          </div>
          <div v-if="!needPIN || namesUnlocked" class="add-mem">
            <input v-model="newMember.name" placeholder="姓名" />
            <input v-model="newMember.klass" placeholder="班级" />
            <input v-model="newMember.studentId" placeholder="学号" />
            <select v-model="newMember.role">
              <option value="captain">队长</option>
              <option value="member">队员</option>
              <option value="coach">教练</option>
              <option value="consultant">顾问</option>
            </select>
            <button class="add-btn" @click="addMember(team.id!)">＋</button>
          </div>
        </div>

        <button class="del-team" @click="cs.removeTeam(team.id!)">删除该队</button>
      </article>
    </section>

    <section v-if="tab === 'miles'" class="zone">
      <div class="zone-head">
        <div>
          <div class="zh-sm">「时间轴」</div>
          <div class="hint">报名、初赛、答辩、复盘，都可以记下来。</div>
        </div>
        <button class="add" @click="showAddMile = true">＋ 加节点</button>
      </div>

      <div v-if="!(edition.milestones && edition.milestones.length)" class="empty">
        <div class="seal">时</div>
        <div class="emp-d">还没有里程碑，先记下关键时间点。</div>
      </div>

      <ol v-else class="timeline">
        <li v-for="(mile, index) in edition.milestones" :key="index" :class="{ done: mile.done }">
          <button class="dot" @click="toggleMile(index)"><span v-if="mile.done">✓</span></button>
          <div class="mline">
            <div class="mname">{{ mile.name }}</div>
            <div class="mat">{{ dayjs(mile.at).format('YYYY-MM-DD') }}</div>
          </div>
          <button class="mini-x" @click="delMile(index)">×</button>
        </li>
      </ol>
    </section>

    <section v-if="tab === 'mix'" class="zone">
      <div class="zone-head">
        <div>
          <div class="zh-sm">「赛后总结」</div>
          <div class="hint">点击即可编辑，后续复盘页面也会沿用这套风格。</div>
        </div>
      </div>

      <div v-if="!editingSummary" class="sum-view" @click="startEditSummary">
        <p v-if="edition.summary" class="sum-body">{{ edition.summary }}</p>
        <p v-else class="emp-d">点击这里写本届总结。</p>
      </div>
      <div v-else class="sum-edit">
        <textarea v-model="draftSummary" rows="6" placeholder="写下本届做对了什么、踩了哪些坑、下届要怎么改。"></textarea>
        <div class="dlg-act">
          <button class="ghost" @click="editingSummary = false">取消</button>
          <button class="primary" @click="saveSummary">保存</button>
        </div>
      </div>

      <div class="zone-head" style="margin-top:24px">
        <div>
          <div class="zh-sm">「本届资产」</div>
          <div class="hint">包含跨届继承下来的素材。</div>
        </div>
      </div>
      <div v-if="!editionAssets.length" class="empty">
        <div class="seal">资</div>
        <div class="emp-d">本届暂时没有资产，去上一级档案页添加即可。</div>
      </div>
      <div v-else class="ass-list">
        <a v-for="asset in editionAssets" :key="asset.id" :href="asset.url || '#'" target="_blank" class="ass-chip">
          {{ asset.title }}<span v-if="!asset.editionId" class="ic">承</span>
        </a>
      </div>
    </section>

    <div v-if="showAddTeam" class="dlg" @click.self="showAddTeam = false">
      <div class="dlg-card">
        <button class="dlg-close" @click="showAddTeam = false" aria-label="关闭">×</button>
        <div class="dlg-header">
          <span class="seal-stamp">队</span>
          <div class="dh-text">
            <h3>新增队伍</h3>
            <p class="sub">沿用创建比赛页的同一套弹窗样式</p>
          </div>
        </div>
        <div class="dlg-body">
          <div class="field">
            <label>名称</label>
            <input v-model="newTeam.name" placeholder="如：逐光队 / 张三" />
          </div>
          <div class="field-grid g2">
            <label class="ckb"><input type="checkbox" v-model="newTeam.solo" /> 个人参赛</label>
            <div class="field">
              <label>当前阶段</label>
              <input v-model="newTeam.stage" placeholder="如：初赛" />
            </div>
          </div>
        </div>
        <div class="dlg-act">
          <button class="ghost" @click="showAddTeam = false">取消</button>
          <button class="primary" @click="addTeam">建立</button>
        </div>
      </div>
    </div>

    <div v-if="showAddMile" class="dlg" @click.self="showAddMile = false">
      <div class="dlg-card">
        <button class="dlg-close" @click="showAddMile = false" aria-label="关闭">×</button>
        <div class="dlg-header">
          <span class="seal-stamp">时</span>
          <div class="dh-text">
            <h3>新增里程碑</h3>
            <p class="sub">为本届保留关键时间节点</p>
          </div>
        </div>
        <div class="dlg-body">
          <div class="field">
            <label>名称</label>
            <input v-model="newMile.name" placeholder="如：决赛答辩" />
          </div>
          <div class="field">
            <label>日期</label>
            <input v-model="newMile.at" type="date" />
          </div>
        </div>
        <div class="dlg-act">
          <button class="ghost" @click="showAddMile = false">取消</button>
          <button class="primary" @click="addMilestone">加入</button>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="page">
    <AppHeader title="届次不存在">
      <template #actions>
        <button class="ico" @click="closePage" title="关闭页面">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
      </template>
    </AppHeader>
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

.status-row {
  display: flex; align-items: center; gap: var(--gap-2);
  margin-bottom: var(--gap-3); padding: 12px 16px;
  background: var(--surface); border: 1px solid var(--border-soft); border-radius: 18px;
}
.lab { font-size: 12px; color: var(--text-3); letter-spacing: .15em; }
.stat-sel, .aw-sel {
  padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); font-size: 13px;
}
.stat-sel { flex: 1; }
.del-mini {
  background: transparent; border: 1px solid #dc2626; color: #dc2626;
  padding: 6px 12px; border-radius: 999px; font-size: 12px;
}

.tabs { display: flex; gap: var(--gap-3); border-bottom: 1px solid var(--border-soft); margin-bottom: var(--gap-3); }
.tab {
  background: transparent; border: none; padding: 12px 4px; font-family: var(--font-serif);
  font-size: 15px; letter-spacing: .12em; color: var(--text-3); border-bottom: 2px solid transparent;
}
.tab.on { color: var(--text-1); border-bottom-color: var(--accent); }

.pin-bar {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 12px; margin-bottom: var(--gap-3);
  background: #fef3c7; border-radius: 14px;
  font-size: 13px; color: #92400e;
}
.pin-dot { width: 6px; height: 6px; border-radius: 50%; background: #92400e; }
.lock-t { letter-spacing: .1em; }
.pin-bar input { flex: 1; padding: 6px 10px; border: 1px solid #fde68a; border-radius: 8px; background: #fffbeb; font-size: 13px; }
.pin-bar button { background: #92400e; color: #fff; border: none; padding: 6px 12px; border-radius: 8px; }
.err { color: #dc2626; }

.big-add {
  display: block; width: 100%; padding: 14px;
  background: var(--text-1); color: var(--surface); border: none;
  border-radius: 18px; margin-bottom: var(--gap-3);
  font-family: var(--font-serif); letter-spacing: .15em; font-size: 16px;
}

.team-card, .sum-view, .sum-edit {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: 18px; padding: 18px;
  margin-bottom: var(--gap-3);
}
.th { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.th-l { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.th h4 { margin: 0; font-family: var(--font-serif); font-size: 18px; color: var(--text-1); }
.solo, .stage {
  font-size: 12px; padding: 3px 10px; border-radius: 999px;
  background: var(--bg); border: 1px solid var(--border-soft); color: var(--text-3);
}
.exp-btn { background: transparent; border: none; color: var(--text-3); font-size: 13px; padding: 10px 0; letter-spacing: .1em; }
.members { padding-top: 12px; border-top: 1px dashed var(--border-soft); }
.m-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; font-size: 13px; }
.m-name { color: var(--text-1); min-width: 56px; }
.m-meta { color: var(--text-3); flex: 1; }
.m-role {
  font-size: 11px; padding: 3px 8px; background: var(--accent); color: #fff;
  border-radius: 999px; letter-spacing: .1em;
}
.add-mem { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
.add-mem input, .add-mem select {
  padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; font-size: 13px; background: var(--bg);
  flex: 1; min-width: 90px;
}
.add-btn { width: 36px; background: var(--accent); color: #fff; border: none; border-radius: 10px; }
.del-team {
  margin-top: 10px;
  background: transparent; border: none; color: var(--text-3);
  font-size: 12px; letter-spacing: .1em; cursor: pointer;
}
.del-team:hover { color: #dc2626; }

.zone-head {
  display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: var(--gap-3);
}
.zh-sm { font-family: var(--font-serif); font-size: 18px; letter-spacing: .08em; }
.hint { color: var(--text-3); font-size: 12px; margin-top: 4px; }
.add {
  background: var(--text-1); color: var(--surface); border: none;
  padding: 8px 14px; border-radius: 999px; font-size: 12px; letter-spacing: .15em;
}

.timeline { list-style: none; margin: 0; padding: 0 0 0 12px; border-left: 1px dashed var(--border); }
.timeline li {
  position: relative; padding: 10px 0 10px 24px;
  display: flex; align-items: center; gap: 12px;
}
.timeline li.done { color: var(--text-3); text-decoration: line-through; }
.dot {
  position: absolute; left: -19px; width: 16px; height: 16px;
  background: var(--surface); border: 2px solid var(--border);
  border-radius: 50%; padding: 0;
  display: flex; align-items: center; justify-content: center;
  font-size: 9px; color: var(--surface);
}
.timeline li.done .dot { background: var(--accent); border-color: var(--accent); color: #fff; }
.mline { flex: 1; }
.mname { font-family: var(--font-serif); font-size: 16px; color: var(--text-1); }
.mat { font-size: 12px; color: var(--text-3); margin-top: 4px; }

.sum-view { cursor: pointer; min-height: 80px; }
.sum-body, .sum-edit textarea {
  margin: 0;
  font-size: 15px;
  color: var(--text-2);
  line-height: 1.9;
  white-space: pre-wrap;
}
.sum-edit textarea {
  width: 100%; box-sizing: border-box;
  padding: 12px; border: 1px solid var(--accent);
  border-radius: 12px; background: var(--bg);
  font-family: var(--font-serif);
}

.ass-list { display: flex; flex-wrap: wrap; gap: 8px; }
.ass-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 6px 12px; background: var(--surface);
  border: 1px solid var(--border-soft); border-radius: 999px;
  font-size: 13px; color: var(--text-2); text-decoration: none;
}
.ass-chip .ic {
  display: inline-flex; width: 16px; height: 16px;
  align-items: center; justify-content: center; background: var(--accent);
  color: #fff; border-radius: 50%; font-size: 10px;
}

.empty { text-align: center; padding: 48px 0; }
.seal {
  display: inline-flex; align-items: center; justify-content: center;
  width: 56px; height: 56px; border-radius: 8px;
  background: var(--accent); color: #fff; font-family: var(--font-serif); font-size: 26px; font-weight: 600;
  transform: rotate(-4deg);
}
.emp-d { margin-top: 12px; color: var(--text-3); font-size: var(--fs-sm); }

.mini-x {
  width: 24px; height: 24px; border-radius: 50%;
  background: rgba(0,0,0,.05); color: var(--text-3); font-size: 16px;
}

.dlg {
  position: fixed; inset: 0; background: rgba(20,16,12,.55); z-index: 100;
  display: flex; align-items: center; justify-content: center;
  padding: var(--gap-3); backdrop-filter: blur(4px);
}
.dlg-card {
  background: var(--surface); border-radius: 18px;
  max-width: 520px; width: 100%; max-height: 90vh; overflow-y: auto;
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
.sub { margin: 0; font-size: 12px; color: var(--text-3); line-height: 1.5; }
.dlg-body {
  padding: 20px 24px 8px;
  display: flex; flex-direction: column; gap: 16px;
}
.field { display: flex; flex-direction: column; gap: 6px; }
.field label {
  font-size: 11px; color: var(--text-3); letter-spacing: .18em;
  font-family: var(--font-serif); font-weight: 600;
}
.field input, .field select {
  width: 100%; box-sizing: border-box;
  padding: 8px 0;
  border: none;
  border-bottom: 1px solid var(--border);
  background: transparent;
  font-size: 15px; color: var(--text-1);
  outline: none;
}
.field input:focus, .field select:focus {
  border-bottom-color: var(--accent);
  border-bottom-width: 2px;
}
.field-grid { display: grid; gap: 16px; }
.field-grid.g2 { grid-template-columns: 1fr 1fr; }
.ckb {
  display: flex; align-items: center; gap: 8px;
  font-size: 13px; color: var(--text-2); margin-top: 24px;
}
.ckb input { width: auto; margin: 0; }

.dlg-act {
  display: flex; gap: 10px; justify-content: flex-end;
  padding: 16px 24px 22px;
  margin-top: 8px;
  border-top: 1px dashed var(--border-soft);
}
.ghost {
  background: transparent; color: var(--text-2); border: 1px solid var(--border);
  padding: 8px 18px; border-radius: 999px;
  font-family: var(--font-serif); letter-spacing: .15em; font-size: 13px;
}
.primary {
  background: var(--accent); color: #fff; border: none;
  padding: 9px 22px; border-radius: 999px;
  font-family: var(--font-serif); letter-spacing: .25em; font-size: 13px;
  box-shadow: 0 4px 14px rgba(168,71,52,.28);
}

@media (max-width: 640px) {
  .status-row, .pin-bar { flex-wrap: wrap; }
  .zone-head { align-items: flex-start; flex-direction: column; gap: 12px; }
  .field-grid.g2 { grid-template-columns: 1fr; }
  .th { flex-direction: column; align-items: flex-start; }
}
</style>

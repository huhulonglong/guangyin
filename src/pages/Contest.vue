<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useContestStore } from '@/stores/contests'
import AppHeader from '@/components/AppHeader.vue'

const route = useRoute()
const router = useRouter()
const cs = useContestStore()

const id = computed(() => Number(route.params.id))
const contest = computed(() => cs.contests.find(item => item.id === id.value))
const editions = computed(() =>
  cs.editions
    .filter(item => item.contestId === id.value)
    .sort((a, b) => b.year - a.year)
)

const stats = computed(() => {
  const editionIds = editions.value.map(item => item.id!)
  const teams = cs.teams.filter(item => editionIds.includes(item.editionId))
  return {
    editions: editions.value.length,
    teams: teams.length,
    gold: teams.filter(item => item.awardLevel === 'gold').length,
    silver: teams.filter(item => item.awardLevel === 'silver').length,
    bronze: teams.filter(item => item.awardLevel === 'bronze').length,
    merit: teams.filter(item => item.awardLevel === 'merit').length
  }
})

const tab = ref<'eds' | 'assets' | 'lessons'>('eds')
const showAddAsset = ref(false)
const showAddLesson = ref(false)
const newAsset = ref({ title: '', kind: 'link' as const, url: '', note: '', inheritable: true })
const newLesson = ref({ title: '', content: '', kind: 'tip' as 'pit' | 'tip' | 'review', inheritable: true })

const inheritAssets = computed(() =>
  cs.assets.filter(item => item.contestId === id.value && !item.editionId)
)
const inheritLessons = computed(() =>
  cs.lessons.filter(item => item.contestId === id.value)
)

onMounted(async () => {
  if (!cs.loaded) await cs.loadAll()
})

function closePage() {
  router.push('/teaching')
}

async function newEdition() {
  if (!contest.value) return
  const currentYear = new Date().getFullYear()
  const existing = editions.value.find(item => item.year === currentYear)
  if (existing) {
    if (!confirm(`${currentYear} 届已存在，直接进入吗？`)) return
    router.push(`/teaching/edition/${existing.id}`)
    return
  }
  const newId = await cs.cloneFromLastEdition(id.value, currentYear)
  router.push(`/teaching/edition/${newId}`)
}

const editionAssetCount = (editionId: number) =>
  cs.assets.filter(item => item.contestId === id.value && item.editionId === editionId).length

async function submitAsset() {
  if (!newAsset.value.title.trim()) return
  await cs.addAsset({
    contestId: id.value,
    title: newAsset.value.title.trim(),
    kind: newAsset.value.kind,
    url: newAsset.value.url,
    note: newAsset.value.note,
    inheritable: newAsset.value.inheritable,
    tags: []
  })
  showAddAsset.value = false
  newAsset.value = { title: '', kind: 'link', url: '', note: '', inheritable: true }
}

async function submitLesson() {
  if (!newLesson.value.title.trim()) return
  await cs.addLesson({
    contestId: id.value,
    title: newLesson.value.title.trim(),
    content: newLesson.value.content,
    kind: newLesson.value.kind,
    inheritable: newLesson.value.inheritable
  })
  showAddLesson.value = false
  newLesson.value = { title: '', content: '', kind: 'tip', inheritable: true }
}

async function deleteContest() {
  if (!contest.value || !confirm('删除将连同全部届次、队伍、成员、资产和经验一起清除。确认继续？')) return
  await cs.removeContest(contest.value.id!)
  router.push('/teaching')
}

function statusText(status: string) {
  return ({ preparing: '筹备', training: '集训', competing: '参赛中', reviewed: '已复盘', archived: '归档' } as Record<string, string>)[status] || status
}

function kindIcon(kind: string) {
  return ({ doc: '文', slide: '课', code: '码', video: '影', image: '图', cert: '证', paper: '论', link: '链', other: '件' } as Record<string, string>)[kind] || '件'
}
</script>

<template>
  <div class="page" v-if="contest">
    <AppHeader :title="contest.name" :caption="contest.intro || contest.schedule || '赛事档案与可继承资产'">
      <template #actions>
        <button class="ico" @click="closePage" title="关闭页面">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
      </template>
    </AppHeader>

    <section class="summary">
      <div class="cell"><div class="num">{{ stats.editions }}</div><div class="lab">届次</div></div>
      <div class="cell"><div class="num">{{ stats.teams }}</div><div class="lab">队伍</div></div>
      <div class="cell"><div class="num gold">{{ stats.gold }}</div><div class="lab">金</div></div>
      <div class="cell"><div class="num silver">{{ stats.silver }}</div><div class="lab">银</div></div>
      <div class="cell"><div class="num bronze">{{ stats.bronze }}</div><div class="lab">铜</div></div>
    </section>

    <div class="tabs">
      <button :class="['tab', { on: tab === 'eds' }]" @click="tab = 'eds'">历届</button>
      <button :class="['tab', { on: tab === 'assets' }]" @click="tab = 'assets'">资产池</button>
      <button :class="['tab', { on: tab === 'lessons' }]" @click="tab = 'lessons'">经验池</button>
    </div>

    <section v-if="tab === 'eds'" class="zone">
      <button class="big-add" @click="newEdition">＋ 开新届（{{ new Date().getFullYear() }}）</button>

      <div v-if="!editions.length" class="empty">
        <div class="seal">届</div>
        <div class="emp-d">还没有届次，点击上方先开出第一届。</div>
      </div>

      <article v-for="edition in editions" :key="edition.id" class="ed-card" @click="router.push(`/teaching/edition/${edition.id}`)">
        <div class="ed-head">
          <div>
            <span class="year">{{ edition.year }}</span>
            <span class="ord" v-if="edition.ordinal">{{ edition.ordinal }}</span>
          </div>
          <span class="stat">{{ statusText(edition.status) }}</span>
        </div>
        <div class="ed-meta">
          <span>{{ cs.teams.filter(item => item.editionId === edition.id).length }} 队</span>
          <span>{{ cs.teams.filter(item => item.editionId === edition.id && item.awardLevel === 'gold').length }} 金</span>
          <span>{{ cs.teams.filter(item => item.editionId === edition.id && item.awardLevel === 'silver').length }} 银</span>
          <span>{{ cs.teams.filter(item => item.editionId === edition.id && item.awardLevel === 'bronze').length }} 铜</span>
          <span class="dim">{{ editionAssetCount(edition.id!) }} 份资产</span>
        </div>
        <p v-if="edition.summary" class="ed-sum">{{ edition.summary }}</p>
        <div v-if="edition.milestones?.length" class="miles">
          <span v-for="(milestone, index) in edition.milestones.slice(0, 4)" :key="index" :class="['mi', { done: milestone.done }]">
            {{ milestone.name }}
          </span>
          <span v-if="edition.milestones.length > 4" class="mi dim">+{{ edition.milestones.length - 4 }}</span>
        </div>
      </article>
    </section>

    <section v-if="tab === 'assets'" class="zone">
      <div class="zone-head">
        <div>
          <div class="zh-sm">「跨届资产」</div>
          <div class="hint">勾选“年年继承”后，新一届会默认可见。</div>
        </div>
        <button class="add" @click="showAddAsset = true">＋ 添资产</button>
      </div>

      <div v-if="!inheritAssets.length" class="empty">
        <div class="seal">资</div>
        <div class="emp-d">还没有沉淀跨届资产。把往届模板、官网链接、PPT 或代码放进来。</div>
      </div>

      <div v-else class="asset-list">
        <article v-for="asset in inheritAssets" :key="asset.id" class="asset-card">
          <div class="asset-head">
            <span class="kind">{{ kindIcon(asset.kind) }}</span>
            <h4>{{ asset.title }}</h4>
            <span v-if="asset.inheritable" class="inh">承</span>
            <button class="mini-x" @click="cs.removeAsset(asset.id!)">×</button>
          </div>
          <a v-if="asset.url" :href="asset.url" target="_blank" class="aurl">{{ asset.url }}</a>
          <p v-if="asset.note" class="anote">{{ asset.note }}</p>
        </article>
      </div>
    </section>

    <section v-if="tab === 'lessons'" class="zone">
      <div class="zone-head">
        <div>
          <div class="zh-sm">「经验沉淀」</div>
          <div class="hint">避坑、技巧、复盘，都会被后面的小页面继承。</div>
        </div>
        <button class="add" @click="showAddLesson = true">＋ 写一条</button>
      </div>

      <div v-if="!inheritLessons.length" class="empty">
        <div class="seal">经</div>
        <div class="emp-d">还没有经验记录。把踩过的坑和好用的方法沉淀下来。</div>
      </div>

      <div v-else class="lesson-list">
        <article v-for="lesson in inheritLessons" :key="lesson.id" :class="['lesson-card', lesson.kind]">
          <div class="ll-head">
            <span :class="['kind-tag', lesson.kind]">{{ ({ pit: '坑', tip: '技', review: '复' } as Record<string, string>)[lesson.kind] }}</span>
            <h4>{{ lesson.title }}</h4>
            <span v-if="lesson.inheritable" class="inh">承</span>
            <button class="mini-x" @click="cs.removeLesson(lesson.id!)">×</button>
          </div>
          <p class="lcontent">{{ lesson.content }}</p>
        </article>
      </div>
    </section>

    <section class="danger">
      <button class="del" @click="deleteContest">删除档案</button>
    </section>

    <div v-if="showAddAsset" class="dlg" @click.self="showAddAsset = false">
      <div class="dlg-card">
        <button class="dlg-close" @click="showAddAsset = false" aria-label="关闭">×</button>
        <div class="dlg-header">
          <span class="seal-stamp">资</span>
          <div class="dh-text">
            <h3>新增资产</h3>
            <p class="sub">延续创建比赛时的同一套编辑样式</p>
          </div>
        </div>
        <div class="dlg-body">
          <div class="field">
            <label>标题</label>
            <input v-model="newAsset.title" placeholder="如：决赛 PPT 模板" />
          </div>
          <div class="field-grid g2">
            <div class="field">
              <label>类型</label>
              <select v-model="newAsset.kind">
                <option value="link">链接</option>
                <option value="doc">文档</option>
                <option value="slide">课件</option>
                <option value="code">代码</option>
                <option value="video">视频</option>
                <option value="image">图片</option>
                <option value="cert">证书</option>
                <option value="paper">论文</option>
                <option value="other">其他</option>
              </select>
            </div>
            <label class="ckb"><input type="checkbox" v-model="newAsset.inheritable" /> 年年继承</label>
          </div>
          <div class="field">
            <label>外链</label>
            <input v-model="newAsset.url" placeholder="https://..." />
          </div>
          <div class="field">
            <label>备注</label>
            <textarea v-model="newAsset.note" rows="3"></textarea>
          </div>
        </div>
        <div class="dlg-act">
          <button class="ghost" @click="showAddAsset = false">取消</button>
          <button class="primary" @click="submitAsset">保存</button>
        </div>
      </div>
    </div>

    <div v-if="showAddLesson" class="dlg" @click.self="showAddLesson = false">
      <div class="dlg-card">
        <button class="dlg-close" @click="showAddLesson = false" aria-label="关闭">×</button>
        <div class="dlg-header">
          <span class="seal-stamp">经</span>
          <div class="dh-text">
            <h3>新增经验</h3>
            <p class="sub">和课程、比赛创建页保持同一视觉语言</p>
          </div>
        </div>
        <div class="dlg-body">
          <div class="field">
            <label>标题</label>
            <input v-model="newLesson.title" placeholder="如：答辩 PPT 不要超过 12 页" />
          </div>
          <div class="field">
            <label>内容</label>
            <textarea v-model="newLesson.content" rows="4" placeholder="写下经过、原因和下次怎么做"></textarea>
          </div>
          <div class="field-grid g2">
            <div class="field">
              <label>类型</label>
              <select v-model="newLesson.kind">
                <option value="tip">技巧</option>
                <option value="pit">避坑</option>
                <option value="review">复盘</option>
              </select>
            </div>
            <label class="ckb"><input type="checkbox" v-model="newLesson.inheritable" /> 年年继承</label>
          </div>
        </div>
        <div class="dlg-act">
          <button class="ghost" @click="showAddLesson = false">取消</button>
          <button class="primary" @click="submitLesson">沉淀</button>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="page">
    <AppHeader title="档案不存在">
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

.summary {
  display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--gap-2);
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: 18px; padding: 18px;
  margin-bottom: var(--gap-3);
}
.cell { text-align: center; }
.num { font-family: var(--font-serif); font-size: 24px; font-variant-numeric: tabular-nums; }
.num.gold { color: #b45309; }
.num.silver { color: #475569; }
.num.bronze { color: #9a3412; }
.lab { font-size: 11px; color: var(--text-3); letter-spacing: .15em; margin-top: 2px; }

.tabs { display: flex; gap: var(--gap-3); border-bottom: 1px solid var(--border-soft); margin-bottom: var(--gap-3); }
.tab {
  background: transparent; border: none; padding: 12px 4px;
  font-family: var(--font-serif); font-size: 15px; letter-spacing: .12em;
  color: var(--text-3); border-bottom: 2px solid transparent;
}
.tab.on { color: var(--text-1); border-bottom-color: var(--accent); }

.big-add {
  display: block; width: 100%; padding: 14px;
  background: var(--text-1); color: var(--surface); border: none;
  border-radius: 18px; margin-bottom: var(--gap-3);
  font-family: var(--font-serif); letter-spacing: .15em; font-size: 16px;
}

.zone-head {
  display: flex; justify-content: space-between; align-items: flex-end;
  margin-bottom: var(--gap-3);
}
.zh-sm { font-family: var(--font-serif); font-size: 18px; letter-spacing: .08em; }
.hint { color: var(--text-3); font-size: var(--fs-xs); margin-top: 4px; }
.add {
  background: var(--text-1); color: var(--surface); border: none;
  padding: 8px 14px; border-radius: 999px; font-size: var(--fs-xs); letter-spacing: .15em;
}

.ed-card, .asset-card, .lesson-card {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: 18px; padding: 18px;
  margin-bottom: var(--gap-3);
}
.ed-card { cursor: pointer; }
.ed-head { display: flex; justify-content: space-between; align-items: center; }
.year {
  font-family: var(--font-serif); font-size: 28px;
  color: var(--text-1); font-variant-numeric: tabular-nums;
}
.ord { margin-left: 8px; font-size: var(--fs-sm); color: var(--text-3); }
.stat {
  font-size: 12px; padding: 4px 12px; border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 10%, var(--surface));
  color: var(--accent); letter-spacing: .12em;
  font-family: var(--font-serif);
}
.ed-meta {
  display: flex; gap: 12px; flex-wrap: wrap; margin-top: 10px;
  font-size: 13px; color: var(--text-2);
}
.dim { color: var(--text-3); }
.ed-sum { margin: 10px 0 0; font-size: 14px; color: var(--text-2); line-height: 1.8; }
.miles { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.mi {
  font-size: 11px; padding: 3px 8px; border-radius: 999px;
  background: var(--bg); border: 1px solid var(--border-soft);
  color: var(--text-3);
}
.mi.done { background: var(--accent); color: #fff; border-color: var(--accent); }

.asset-head, .ll-head {
  display: flex; align-items: center; gap: 10px;
}
.kind {
  width: 28px; height: 28px;
  border-radius: 8px;
  background: var(--accent);
  color: #fff;
  display: inline-flex; align-items: center; justify-content: center;
  font-family: var(--font-serif);
}
.asset-head h4, .ll-head h4 {
  flex: 1;
  margin: 0;
  font-family: var(--font-serif);
  font-size: 17px;
  color: var(--text-1);
}
.inh {
  display: inline-flex; width: 22px; height: 22px; align-items: center; justify-content: center;
  background: color-mix(in srgb, var(--accent) 10%, var(--surface)); color: var(--accent);
  border-radius: 50%; font-size: 11px; font-family: var(--font-serif);
}
.aurl { display: block; margin-top: 8px; font-size: 12px; color: var(--text-2); word-break: break-all; }
.anote, .lcontent { margin: 8px 0 0; font-size: 14px; color: var(--text-2); line-height: 1.8; white-space: pre-wrap; }

.lesson-card { border-left: 3px solid var(--border); }
.lesson-card.pit { border-left-color: #dc2626; }
.lesson-card.tip { border-left-color: #16a34a; }
.lesson-card.review { border-left-color: #2563eb; }
.kind-tag {
  font-family: var(--font-serif); font-size: 12px; padding: 3px 8px;
  border-radius: 999px; color: #fff;
}
.kind-tag.pit { background: #dc2626; }
.kind-tag.tip { background: #16a34a; }
.kind-tag.review { background: #2563eb; }

.mini-x {
  width: 24px; height: 24px; border-radius: 50%;
  background: rgba(0,0,0,.05); color: var(--text-3); font-size: 16px;
}

.danger { margin-top: var(--gap-4); text-align: center; padding: var(--gap-3); }
.del { background: transparent; border: 1px solid #dc2626; color: #dc2626; padding: 6px 18px; border-radius: 999px; font-size: var(--fs-xs); letter-spacing: .15em; }

.empty { text-align: center; padding: 48px 0; }
.seal {
  display: inline-flex; align-items: center; justify-content: center;
  width: 56px; height: 56px; border-radius: 8px;
  background: var(--accent); color: #fff; font-family: var(--font-serif); font-size: 26px; font-weight: 600;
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
.field input, .field select, .field textarea {
  width: 100%; box-sizing: border-box;
  padding: 8px 0;
  border: none;
  border-bottom: 1px solid var(--border);
  background: transparent;
  font-size: 15px; color: var(--text-1);
  font-family: inherit;
  outline: none;
  resize: vertical;
}
.field input:focus, .field select:focus, .field textarea:focus {
  border-bottom-color: var(--accent);
  border-bottom-width: 2px;
}
.field-grid { display: grid; gap: 16px; }
.field-grid.g2 { grid-template-columns: 1fr 1fr; }
.ckb {
  display: flex; align-items: center; gap: 8px;
  font-size: 13px; color: var(--text-2);
  margin-top: 24px;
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
  .summary { grid-template-columns: repeat(2, 1fr); }
  .zone-head { align-items: flex-start; flex-direction: column; gap: 12px; }
  .field-grid.g2 { grid-template-columns: 1fr; }
}
</style>

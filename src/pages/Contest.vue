<script setup lang="ts">
/**
 * 大赛档案页
 * Tab: 历届 / 资产池 / 经验池
 * 核心:一键开新届(从上届复刻里程碑)
 */
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useContestStore } from '@/stores/contests'
import AppHeader from '@/components/AppHeader.vue'

const route = useRoute()
const router = useRouter()
const cs = useContestStore()

const id = computed(() => Number(route.params.id))
const contest = computed(() => cs.contests.find(c => c.id === id.value))
const editions = computed(() => cs.editions
  .filter(e => e.contestId === id.value)
  .sort((a, b) => b.year - a.year))
const stats = computed(() => {
  const eids = editions.value.map(e => e.id!)
  const ts = cs.teams.filter(t => eids.includes(t.editionId))
  return {
    editions: editions.value.length,
    teams:    ts.length,
    gold:     ts.filter(t => t.awardLevel === 'gold').length,
    silver:   ts.filter(t => t.awardLevel === 'silver').length,
    bronze:   ts.filter(t => t.awardLevel === 'bronze').length,
    merit:    ts.filter(t => t.awardLevel === 'merit').length
  }
})

const tab = ref<'eds' | 'assets' | 'lessons'>('eds')

onMounted(async () => {
  if (!cs.loaded) await cs.loadAll()
})

/* ---------- 开新届 ---------- */
async function newEdition() {
  if (!contest.value) return
  const cur = new Date().getFullYear()
  const exists = editions.value.find(e => e.year === cur)
  if (exists) {
    if (!confirm(`${cur} 届已存在,直接进入?`)) return
    router.push(`/teaching/edition/${exists.id}`)
    return
  }
  const newId = await cs.cloneFromLastEdition(id.value, cur)
  router.push(`/teaching/edition/${newId}`)
}

/* ---------- 资产池 ---------- */
const showAddAsset = ref(false)
const newAsset = ref({ title: '', kind: 'link' as any, url: '', note: '', inheritable: true })

const inheritAssets = computed(() =>
  cs.assets.filter(a => a.contestId === id.value && !a.editionId))
const editionAssetCount = (eid: number) =>
  cs.assets.filter(a => a.contestId === id.value && a.editionId === eid).length

async function submitAsset() {
  if (!newAsset.value.title.trim()) return
  await cs.addAsset({
    contestId: id.value,
    title: newAsset.value.title.trim(),
    kind:  newAsset.value.kind,
    url:   newAsset.value.url,
    note:  newAsset.value.note,
    inheritable: newAsset.value.inheritable,
    tags:  []
  })
  showAddAsset.value = false
  newAsset.value = { title: '', kind: 'link', url: '', note: '', inheritable: true }
}

/* ---------- 经验池 ---------- */
const showAddLesson = ref(false)
const newLesson = ref({ title: '', content: '', kind: 'tip' as 'pit'|'tip'|'review', inheritable: true })

const inheritLessons = computed(() =>
  cs.lessons.filter(l => l.contestId === id.value))

async function submitLesson() {
  if (!newLesson.value.title.trim()) return
  await cs.addLesson({
    contestId: id.value,
    title:   newLesson.value.title.trim(),
    content: newLesson.value.content,
    kind:    newLesson.value.kind,
    inheritable: newLesson.value.inheritable
  })
  showAddLesson.value = false
  newLesson.value = { title: '', content: '', kind: 'tip', inheritable: true }
}

async function deleteContest() {
  if (!contest.value || !confirm('删除将连同所有届/队/成员/资产/经验全部清除,不可恢复!')) return
  await cs.removeContest(contest.value.id!)
  router.push('/teaching')
}

function statusText(s: string) {
  return ({ preparing:'筹备', training:'集训', competing:'参赛中', reviewed:'已复盘', archived:'归档' } as any)[s] || s
}
function kindIcon(k: string) {
  return ({ doc:'📄', slide:'📊', code:'💻', video:'🎬', image:'🖼', cert:'🏆', paper:'📝', link:'🔗', other:'📎' } as any)[k] || '📎'
}
</script>

<template>
  <div class="page" v-if="contest">
    <AppHeader :title="contest.name" :subtitle="contest.intro || contest.schedule || ''"/>

    <!-- 摘要 -->
    <section class="summary">
      <div class="cell"><div class="num">{{ stats.editions }}</div><div class="lab">届次</div></div>
      <div class="cell"><div class="num">{{ stats.teams }}</div><div class="lab">总队伍</div></div>
      <div class="cell"><div class="num gold">{{ stats.gold }}</div><div class="lab">金</div></div>
      <div class="cell"><div class="num silver">{{ stats.silver }}</div><div class="lab">银</div></div>
      <div class="cell"><div class="num bronze">{{ stats.bronze }}</div><div class="lab">铜</div></div>
    </section>

    <!-- Tabs -->
    <div class="tabs">
      <button :class="['tab',{on:tab==='eds'}]" @click="tab='eds'">历届</button>
      <button :class="['tab',{on:tab==='assets'}]" @click="tab='assets'">资产池</button>
      <button :class="['tab',{on:tab==='lessons'}]" @click="tab='lessons'">经验池</button>
    </div>

    <!-- 历届 -->
    <section v-if="tab==='eds'" class="zone">
      <button class="big-add" @click="newEdition">＋ 开新届({{ new Date().getFullYear() }})</button>

      <div v-if="!editions.length" class="empty">
        <div class="emp-d">尚无届次 · 点击"开新届"开始第一届</div>
      </div>

      <article v-for="e in editions" :key="e.id" class="ed-card"
               @click="router.push(`/teaching/edition/${e.id}`)">
        <header class="eh">
          <div>
            <span class="year">{{ e.year }}</span>
            <span class="ord" v-if="e.ordinal">{{ e.ordinal }}</span>
          </div>
          <span :class="['stat', e.status]">{{ statusText(e.status) }}</span>
        </header>
        <div class="ed-meta">
          <span>{{ cs.teams.filter(t => t.editionId === e.id).length }} 队</span>
          <span>{{ cs.teams.filter(t => t.editionId === e.id && t.awardLevel === 'gold').length }} 金</span>
          <span>{{ cs.teams.filter(t => t.editionId === e.id && t.awardLevel === 'silver').length }} 银</span>
          <span>{{ cs.teams.filter(t => t.editionId === e.id && t.awardLevel === 'bronze').length }} 铜</span>
          <span class="dim">{{ editionAssetCount(e.id!) }} 资产</span>
        </div>
        <p v-if="e.summary" class="ed-sum">{{ e.summary }}</p>
        <div v-if="e.milestones && e.milestones.length" class="miles">
          <span v-for="(m, i) in e.milestones.slice(0, 4)" :key="i"
                :class="['mi', { done: m.done }]">{{ m.name }}</span>
          <span v-if="e.milestones.length > 4" class="mi dim">+{{ e.milestones.length - 4 }}</span>
        </div>
      </article>
    </section>

    <!-- 资产池 -->
    <section v-if="tab==='assets'" class="zone">
      <div class="zone-head">
        <div class="zh-sm">「跨届资产」<span class="hint">勾选"年年继承"即可在新届默认可见</span></div>
        <button class="add" @click="showAddAsset = true">＋ 添资产</button>
      </div>
      <div v-if="!inheritAssets.length" class="empty">
        <div class="emp-d">尚未沉淀跨届资产 · 把往届课件、模板、官网链接放进来</div>
      </div>
      <div v-else class="asset-list">
        <article v-for="a in inheritAssets" :key="a.id" class="asset-card">
          <div class="asset-head">
            <span class="kind">{{ kindIcon(a.kind) }}</span>
            <h4>{{ a.title }}</h4>
            <span v-if="a.inheritable" class="inh">承</span>
            <button class="x" @click="cs.removeAsset(a.id!)">×</button>
          </div>
          <a v-if="a.url" :href="a.url" target="_blank" class="aurl">{{ a.url }}</a>
          <p v-if="a.note" class="anote">{{ a.note }}</p>
        </article>
      </div>
    </section>

    <!-- 经验池 -->
    <section v-if="tab==='lessons'" class="zone">
      <div class="zone-head">
        <div class="zh-sm">「经验沉淀」<span class="hint">避坑 / 技巧 / 复盘三类,可继承的下届可见</span></div>
        <button class="add" @click="showAddLesson = true">＋ 写一条</button>
      </div>
      <div v-if="!inheritLessons.length" class="empty">
        <div class="emp-d">尚无经验 · 把每年踩过的坑、好用的技巧记下来</div>
      </div>
      <div v-else class="lesson-list">
        <article v-for="l in inheritLessons" :key="l.id" :class="['lesson-card', l.kind]">
          <div class="ll-head">
            <span :class="['kind-tag', l.kind]">{{ ({pit:'坑',tip:'技',review:'复'} as any)[l.kind] }}</span>
            <h4>{{ l.title }}</h4>
            <span v-if="l.inheritable" class="inh">承</span>
            <button class="x" @click="cs.removeLesson(l.id!)">×</button>
          </div>
          <p class="lcontent">{{ l.content }}</p>
        </article>
      </div>
    </section>

    <!-- 删档 -->
    <section class="danger">
      <button class="del" @click="deleteContest">销毁档案</button>
    </section>

    <!-- 添加资产 dialog -->
    <div v-if="showAddAsset" class="dlg" @click.self="showAddAsset=false">
      <div class="dlg-card">
        <h3>添资产</h3>
        <label>标题<input v-model="newAsset.title" placeholder="如:决赛PPT模板"/></label>
        <div class="row">
          <label>类型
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
          </label>
          <label class="ckb">
            <input type="checkbox" v-model="newAsset.inheritable"/> 年年继承
          </label>
        </div>
        <label>外链(推荐)<input v-model="newAsset.url" placeholder="https://..."/></label>
        <label>备注<textarea v-model="newAsset.note" rows="2"/></label>
        <div class="dlg-act">
          <button class="ghost" @click="showAddAsset=false">取消</button>
          <button class="primary" @click="submitAsset">收藏</button>
        </div>
      </div>
    </div>

    <!-- 添加经验 dialog -->
    <div v-if="showAddLesson" class="dlg" @click.self="showAddLesson=false">
      <div class="dlg-card">
        <h3>记一条经验</h3>
        <label>标题<input v-model="newLesson.title" placeholder="如:答辩 PPT 不要超过 12 页"/></label>
        <label>内容<textarea v-model="newLesson.content" rows="4" placeholder="详细经过、为何如此、下届怎么做"/></label>
        <div class="row">
          <label>类型
            <select v-model="newLesson.kind">
              <option value="tip">技巧</option>
              <option value="pit">避坑</option>
              <option value="review">复盘</option>
            </select>
          </label>
          <label class="ckb">
            <input type="checkbox" v-model="newLesson.inheritable"/> 年年继承
          </label>
        </div>
        <div class="dlg-act">
          <button class="ghost" @click="showAddLesson=false">取消</button>
          <button class="primary" @click="submitLesson">沉淀</button>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="page">
    <AppHeader title="档案不存在"/>
  </div>
</template>

<style scoped>
.page { padding: 0 var(--gap-2) calc(var(--gap-6) + 60px); }
.summary {
  display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--gap-2);
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: var(--radius-2); padding: var(--gap-3);
  margin-bottom: var(--gap-3);
}
.cell { text-align: center; }
.num { font-family: var(--font-serif); font-size: 22px; font-variant-numeric: tabular-nums; }
.num.gold   { color: #b45309; }
.num.silver { color: #475569; }
.num.bronze { color: #9a3412; }
.lab { font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .15em; margin-top: 2px; }

.tabs { display: flex; gap: var(--gap-3); border-bottom: 1px solid var(--border-soft); margin-bottom: var(--gap-3); }
.tab {
  background: transparent; border: none; padding: 10px 4px;
  font-family: var(--font-serif); font-size: 15px; letter-spacing: .12em;
  color: var(--text-3); border-bottom: 2px solid transparent;
}
.tab.on { color: var(--text-1); border-bottom-color: var(--accent); }

.big-add {
  display: block; width: 100%; padding: 14px;
  background: var(--text-1); color: var(--surface); border: none;
  border-radius: var(--radius-2); margin-bottom: var(--gap-3);
  font-family: var(--font-serif); letter-spacing: .15em; font-size: 16px;
}

.zone-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: var(--gap-2); }
.zh-sm { font-family: var(--font-serif); font-size: 16px; letter-spacing: .08em; }
.hint { color: var(--text-3); font-size: var(--fs-xs); margin-left: 6px; letter-spacing: 0; }
.add {
  background: var(--text-1); color: var(--surface); border: none;
  padding: 6px 14px; border-radius: 999px; font-size: var(--fs-xs); letter-spacing: .15em;
}
.empty { text-align: center; padding: 40px 0; }
.emp-d { color: var(--text-3); font-size: var(--fs-sm); }

/* edition card */
.ed-card {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: var(--radius-2); padding: var(--gap-3);
  margin-bottom: var(--gap-2); cursor: pointer;
}
.eh { display: flex; justify-content: space-between; align-items: baseline; }
.year {
  font-family: var(--font-serif); font-size: 26px; letter-spacing: .04em;
  color: var(--text-1); font-variant-numeric: tabular-nums;
}
.ord { margin-left: 8px; font-size: var(--fs-sm); color: var(--text-3); }
.stat {
  font-size: var(--fs-xs); padding: 3px 10px; border-radius: 999px;
  background: var(--border-soft); color: var(--text-2); letter-spacing: .12em;
}
.stat.competing { background: #fef3c7; color: #92400e; }
.stat.reviewed  { background: #dcfce7; color: #166534; }

.ed-meta {
  display: flex; gap: var(--gap-2); margin-top: 6px;
  font-size: var(--fs-sm); color: var(--text-2);
}
.dim { color: var(--text-3); }
.ed-sum { margin: 6px 0 0; font-size: var(--fs-sm); color: var(--text-2); line-height: 1.7; }
.miles { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
.mi {
  font-size: 11px; padding: 2px 7px; border-radius: 4px;
  background: var(--bg); border: 1px solid var(--border-soft);
  color: var(--text-3); letter-spacing: .08em;
}
.mi.done { background: var(--accent); color: #fff; border-color: var(--accent); }

/* asset */
.asset-list { display: grid; grid-template-columns: 1fr; gap: var(--gap-2); }
.asset-card {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: var(--radius-1); padding: var(--gap-2) var(--gap-3);
}
.asset-head { display: flex; align-items: center; gap: 8px; }
.kind { font-size: 18px; }
.asset-head h4 { flex: 1; margin: 0; font-family: var(--font-serif); font-size: 15px; color: var(--text-1); }
.inh {
  display: inline-flex; width: 20px; height: 20px; align-items: center; justify-content: center;
  background: var(--accent); color: #fff; border-radius: 50%;
  font-size: 11px; font-family: var(--font-serif);
}
.x { background: transparent; border: none; color: var(--text-3); width: 24px; }
.aurl { display: block; margin-top: 4px; font-size: var(--fs-xs); color: var(--text-2); word-break: break-all; }
.anote { margin: 4px 0 0; font-size: var(--fs-sm); color: var(--text-3); }

/* lesson */
.lesson-list { display: grid; grid-template-columns: 1fr; gap: var(--gap-2); }
.lesson-card {
  background: var(--surface); border: 1px solid var(--border-soft);
  border-radius: var(--radius-1); padding: var(--gap-2) var(--gap-3);
  border-left: 3px solid var(--border);
}
.lesson-card.pit    { border-left-color: #dc2626; }
.lesson-card.tip    { border-left-color: #16a34a; }
.lesson-card.review { border-left-color: #2563eb; }
.ll-head { display: flex; align-items: center; gap: 8px; }
.ll-head h4 { flex: 1; margin: 0; font-family: var(--font-serif); font-size: 15px; }
.kind-tag {
  font-family: var(--font-serif); font-size: 12px; padding: 1px 6px;
  border-radius: 3px; color: #fff;
}
.kind-tag.pit    { background: #dc2626; }
.kind-tag.tip    { background: #16a34a; }
.kind-tag.review { background: #2563eb; }
.lcontent { margin: 4px 0 0; font-size: var(--fs-sm); color: var(--text-2); line-height: 1.7; white-space: pre-wrap; }

/* dialog */
.dlg { position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 100; display: flex; align-items: center; justify-content: center; padding: var(--gap-3); }
.dlg-card { background: var(--surface); border-radius: var(--radius-3); padding: var(--gap-4); max-width: 420px; width: 100%; max-height: 90vh; overflow-y: auto; }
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

.danger { margin-top: var(--gap-4); text-align: center; padding: var(--gap-3); }
.del { background: transparent; border: 1px solid #dc2626; color: #dc2626; padding: 6px 18px; border-radius: 999px; font-size: var(--fs-xs); letter-spacing: .15em; }
</style>

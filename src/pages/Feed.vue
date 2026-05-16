<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import FeedCard from '@/components/FeedCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useFeedStore } from '@/stores/feed'
import { useInspirationStore } from '@/stores/inspiration'
import { db, toPlain } from '@/db'
import type { FeedCategory, Settings } from '@/db/schema'

const router = useRouter()
const feed   = useFeedStore()
const ins    = useInspirationStore()

type Tab = 'all' | FeedCategory | 'bookmarks' | 'later'
const tab = ref<Tab>('all')
const search = ref('')

const tabs: { v: Tab; l: string }[] = [
  { v: 'all',       l: '全部' },
  { v: 'policy',    l: '政策' },
  { v: 'case',      l: '案例' },
  { v: 'tool',      l: '工具' },
  { v: 'research',  l: '研究' },
  { v: 'opinion',   l: '观点' },
  { v: 'bookmarks', l: '收藏' },
  { v: 'later',     l: '稍后读' }
]

/* ============ 关键词订阅 ============ */
const kwOpen = ref(false)
const userKeywords = ref<string[]>([])
const kwInput = ref('')

onMounted(async () => {
  const s = await db.settings.get('singleton')
  userKeywords.value = (s?.keywords || []).slice()
})

async function addKeyword() {
  const arr = kwInput.value.split(/[,，\s]+/).map(s => s.trim()).filter(Boolean)
  if (!arr.length) return
  const next = Array.from(new Set([...userKeywords.value, ...arr])).slice(0, 20)
  userKeywords.value = next
  kwInput.value = ''
  await persistKeywords(next)
}
async function removeKeyword(k: string) {
  const next = userKeywords.value.filter(x => x !== k)
  userKeywords.value = next
  await persistKeywords(next)
}
async function persistKeywords(arr: string[]) {
  const cur = await db.settings.get('singleton')
  if (!cur) return
  await db.settings.put(toPlain({ ...cur, keywords: arr }))
}
async function applyAndRefresh() {
  kwOpen.value = false
  await feed.refresh(true)
}

/** 命中条数 */
const matchedCount = computed(() =>
  feed.todayList.filter(x => x.matchedKeywords && x.matchedKeywords.length).length
)

const PRESET = ['AI教育','大模型课','智慧课堂','双师课堂','虚拟仿真','慕课','课程改革','学习通','超星','大唐杯']
function tapPreset(p: string) {
  if (userKeywords.value.includes(p)) return
  const next = [...userKeywords.value, p].slice(0, 20)
  userKeywords.value = next
  persistKeywords(next)
}

/* ============ 列表过滤 ============ */
const list = computed(() => {
  let arr = feed.todayList
  if (tab.value === 'bookmarks') arr = feed.bookmarks
  else if (tab.value === 'later') arr = feed.laterList
  else if (tab.value !== 'all') arr = feed.todayList.filter(x => x.category === tab.value)
  const q = search.value.trim().toLowerCase()
  if (!q) return arr
  return arr.filter(x =>
    x.title.toLowerCase().includes(q) ||
    (x.summary || '').toLowerCase().includes(q) ||
    x.tags?.some(t => t.toLowerCase().includes(q))
  )
})

async function onInspire(id: string) {
  const it = feed.items.find(x => x.id === id)
  if (!it) return
  await ins.add({
    source: 'feed', feedItemId: id,
    title: it.title, thought: '',
    tags: it.tags || []
  })
  alert('已存入灵感库 ✦')
}

function onOpen(id: string) { router.push(`/feed/${id}`) }
</script>

<template>
  <div class="page-feed">
    <AppHeader eyebrow="DAILY INSIGHTS · AI × HIGHER EDUCATION"
               title="智教速递"
               english="DAILY"
               caption="每日 20 条 AI 精选 · 由你主导优先级" />

    <div class="container">
      <div class="ctrls row gap-3 between">
        <input v-model="search" class="search" placeholder="检索标题、摘要、标签…" />
        <button class="btn-icon" @click="kwOpen = !kwOpen" :class="{ on: kwOpen }" title="我的关键词">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path d="M7 7h10M7 12h10M7 17h6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <circle cx="19" cy="17" r="2.5" fill="none" stroke="currentColor" stroke-width="1.4"/>
          </svg>
          <span class="badge" v-if="userKeywords.length">{{ userKeywords.length }}</span>
        </button>
        <button class="btn btn--sm btn--ghost"
                :disabled="feed.loading" @click="feed.refresh(true)">
          {{ feed.loading ? '抓取中…' : '刷新' }}
        </button>
      </div>

      <!-- ★ 关键词订阅抽屉 ★ -->
      <transition name="kwdrawer">
        <section v-if="kwOpen" class="kw-drawer">
          <div class="kw-head">
            <div>
              <div class="kw-title">关键词订阅</div>
              <div class="kw-sub">命中即收 · 自动置顶 · 不被通用过滤拦截</div>
            </div>
            <button class="x" @click="kwOpen = false">×</button>
          </div>

          <div class="kw-input-row">
            <input v-model="kwInput"
                   placeholder="如:AI+教育大会  学习通新功能  数字化教学心得"
                   @keyup.enter="addKeyword" />
            <button class="kw-add" @click="addKeyword" :disabled="!kwInput.trim()">＋</button>
          </div>

          <div class="kw-chips" v-if="userKeywords.length">
            <span v-for="k in userKeywords" :key="k" class="kw-chip">
              <span>{{ k }}</span>
              <button @click="removeKeyword(k)">×</button>
            </span>
          </div>
          <div v-else class="kw-empty">尚无关键词 · 试试下方推荐</div>

          <div class="kw-preset">
            <span class="kw-pre-lab">推荐</span>
            <button v-for="p in PRESET" :key="p"
                    class="kw-pre-chip"
                    :class="{ on: userKeywords.includes(p) }"
                    @click="tapPreset(p)">{{ p }}</button>
          </div>

          <div class="kw-actions">
            <span class="kw-stat" v-if="matchedCount">本次命中 <b>{{ matchedCount }}</b> 条已置顶</span>
            <span class="kw-stat dim" v-else>下次刷新会按你的关键词收录并置顶</span>
            <button class="kw-apply" @click="applyAndRefresh" :disabled="feed.loading">
              {{ feed.loading ? '抓取中…' : '应用并刷新' }}
            </button>
          </div>
        </section>
      </transition>

      <div class="tabs no-scrollbar">
        <button v-for="t in tabs" :key="t.v"
                :class="['tab', { on: tab === t.v }]"
                @click="tab = t.v">{{ t.l }}</button>
      </div>

      <!-- 命中横幅 -->
      <div v-if="matchedCount && tab === 'all'" class="hit-banner">
        <span class="dot"></span>
        <span>已根据你的关键词置顶 <b>{{ matchedCount }}</b> 条</span>
        <button class="ml-auto" @click="kwOpen = true">管理</button>
      </div>

      <div v-if="list.length" class="grid">
        <div v-for="(it, i) in list" :key="it.id" class="grid-cell"
             :class="{ matched: it.matchedKeywords && it.matchedKeywords.length }">
          <div v-if="it.matchedKeywords && it.matchedKeywords.length" class="match-tag">
            ✦ 命中：{{ it.matchedKeywords.slice(0,3).join(' · ') }}
          </div>
          <FeedCard :item="it" :variant="i === 0 && tab === 'all' ? 'feature' : 'standard'"
                    @open="onOpen"
                    @bookmark="feed.toggleBookmark"
                    @later="feed.toggleLater"
                    @inspire="onInspire" />
        </div>
      </div>
      <EmptyState v-else
                  title="此处尚无内容"
                  caption="可能是当前分类无推送,或本日尚未抓取" />
    </div>
  </div>
</template>

<style scoped>
.page-feed { min-height: 100vh; padding-bottom: var(--sp-10); }

.ctrls { padding: var(--sp-2) 0 var(--sp-4); display: flex; gap: var(--sp-2); align-items: center; }
.search {
  flex: 1;
  height: 40px; padding: 0 var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  color: var(--text-1);
  font-size: var(--fs-body);
}
.search:focus { border-color: var(--text-1); }

.btn-icon {
  position: relative;
  width: 40px; height: 40px;
  border-radius: 50%;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-2);
  display: inline-flex; align-items: center; justify-content: center;
  transition: all var(--dur-1);
  flex-shrink: 0;
}
.btn-icon:hover { color: var(--accent); border-color: var(--accent); }
.btn-icon.on { background: var(--accent); color: #fff; border-color: var(--accent); }
.btn-icon .badge {
  position: absolute; top: -4px; right: -4px;
  min-width: 16px; height: 16px; padding: 0 4px;
  background: var(--accent); color: #fff;
  border-radius: 999px;
  font-size: 10px; font-family: var(--font-serif);
  display: inline-flex; align-items: center; justify-content: center;
  box-shadow: 0 0 0 2px var(--bg);
}
.btn-icon.on .badge { background: #fff; color: var(--accent); }

/* ============ 关键词抽屉 ============ */
.kw-drawer {
  background: linear-gradient(180deg, var(--surface) 0%, color-mix(in srgb, var(--surface) 92%, var(--bg)) 100%);
  border: 1px solid var(--border-soft);
  border-radius: 14px;
  padding: 16px 18px;
  margin-bottom: var(--sp-4);
  box-shadow: 0 6px 24px rgba(0,0,0,.06), inset 0 0 0 1px rgba(168,71,52,.04);
  position: relative;
  overflow: hidden;
}
.kw-drawer::before {
  content: '';
  position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: linear-gradient(90deg, var(--accent), transparent 70%);
}

.kw-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; }
.kw-title { font-family: var(--font-serif); font-size: 16px; letter-spacing: .12em; color: var(--text-1); }
.kw-sub   { font-size: 11px; color: var(--text-3); margin-top: 2px; letter-spacing: .04em; }
.kw-head .x { background: transparent; border: none; color: var(--text-3); font-size: 22px; width: 28px; height: 28px; cursor: pointer; }

.kw-input-row { display: flex; gap: 8px; margin-bottom: 12px; }
.kw-input-row input {
  flex: 1; height: 38px; padding: 0 14px;
  background: var(--bg); border: 1px solid var(--border);
  border-radius: 999px; color: var(--text-1); font-size: 14px;
}
.kw-input-row input:focus { border-color: var(--accent); outline: none; }
.kw-add {
  width: 38px; height: 38px; border-radius: 50%;
  background: var(--accent); color: #fff; border: none;
  font-size: 18px; cursor: pointer;
  box-shadow: 0 4px 12px rgba(168,71,52,.25);
  transition: all var(--dur-1);
}
.kw-add:hover:not(:disabled) { transform: translateY(-1px) scale(1.05); }
.kw-add:disabled { opacity: .35; cursor: not-allowed; box-shadow: none; }

.kw-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
.kw-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 4px 4px 12px;
  background: color-mix(in srgb, var(--accent) 12%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  border-radius: 999px;
  font-size: 13px; color: var(--text-1);
  font-family: var(--font-serif); letter-spacing: .04em;
}
.kw-chip button {
  width: 20px; height: 20px; border-radius: 50%;
  background: rgba(0,0,0,.06); border: none;
  color: var(--text-2); cursor: pointer; font-size: 13px;
  display: inline-flex; align-items: center; justify-content: center;
}
.kw-chip button:hover { background: var(--accent); color: #fff; }

.kw-empty { font-size: 13px; color: var(--text-3); margin-bottom: 12px; padding: 12px; text-align: center; background: var(--bg); border-radius: 8px; border: 1px dashed var(--border); }

.kw-preset { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; align-items: center; }
.kw-pre-lab { font-size: 11px; color: var(--text-3); letter-spacing: .15em; margin-right: 4px; }
.kw-pre-chip {
  padding: 3px 10px; border-radius: 999px;
  border: 1px dashed var(--border); background: transparent;
  font-size: 12px; color: var(--text-2); cursor: pointer;
  transition: all var(--dur-1);
}
.kw-pre-chip:hover:not(.on) { border-color: var(--accent); color: var(--accent); }
.kw-pre-chip.on { background: var(--bg); border-style: solid; color: var(--text-3); cursor: default; opacity: .55; }

.kw-actions { display: flex; align-items: center; justify-content: space-between; padding-top: 10px; border-top: 1px dashed var(--border-soft); }
.kw-stat { font-size: 12px; color: var(--text-2); }
.kw-stat.dim { color: var(--text-3); }
.kw-stat b { color: var(--accent); font-family: var(--font-serif); margin: 0 2px; }
.kw-apply {
  padding: 7px 18px; border-radius: 999px;
  background: var(--text-1); color: var(--surface); border: none;
  font-family: var(--font-serif); letter-spacing: .15em; font-size: 12px;
  cursor: pointer; transition: all var(--dur-1);
}
.kw-apply:hover:not(:disabled) { background: var(--accent); }
.kw-apply:disabled { opacity: .5; cursor: not-allowed; }

.kwdrawer-enter-active, .kwdrawer-leave-active { transition: all .25s ease; }
.kwdrawer-enter-from, .kwdrawer-leave-to { opacity: 0; transform: translateY(-8px); max-height: 0 !important; }

/* ============ 命中横幅 ============ */
.hit-banner {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 14px; margin-bottom: var(--sp-3);
  background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
  border-radius: 999px;
  font-size: 13px; color: var(--text-2);
}
.hit-banner .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
.hit-banner b { color: var(--accent); font-family: var(--font-serif); margin: 0 2px; }
.hit-banner .ml-auto {
  margin-left: auto; padding: 3px 12px; border-radius: 999px;
  background: transparent; border: 1px solid var(--border); color: var(--text-2);
  font-size: 11px; letter-spacing: .12em; cursor: pointer;
}
.hit-banner .ml-auto:hover { background: var(--accent); color: #fff; border-color: var(--accent); }

/* ============ Tabs ============ */
.tabs {
  display: flex; gap: var(--sp-2);
  overflow-x: auto;
  padding: var(--sp-2) 0 var(--sp-5);
}
.tab {
  flex: 0 0 auto;
  padding: 6px 14px;
  font-size: var(--fs-sm);
  font-family: var(--font-serif);
  letter-spacing: .12em;
  color: var(--text-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface);
  transition: all var(--dur-1) var(--ease-out);
}
.tab.on { background: var(--text-1); color: var(--surface); border-color: var(--text-1); }

/* ============ Grid ============ */
.grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--sp-4);
}
.grid-cell { position: relative; }
.grid-cell.matched::before {
  content: ''; position: absolute;
  left: -2px; top: 0; bottom: 0; width: 3px;
  background: var(--accent); border-radius: 2px;
}
.match-tag {
  font-size: 11px; letter-spacing: .08em;
  color: var(--accent); font-family: var(--font-serif);
  margin-bottom: 6px; padding-left: 4px;
}
@media (min-width: 640px) {
  .grid { grid-template-columns: repeat(2, 1fr); }
  .grid > :first-child { grid-column: 1 / -1; }
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import FeedCard from '@/components/FeedCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useFeedStore } from '@/stores/feed'
import { useInspirationStore } from '@/stores/inspiration'
import type { FeedCategory } from '@/db/schema'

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
        <button class="btn btn--sm btn--ghost"
                :disabled="feed.loading" @click="feed.refresh(true)">
          {{ feed.loading ? '抓取中…' : '刷新' }}
        </button>
      </div>

      <div class="tabs no-scrollbar">
        <button v-for="t in tabs" :key="t.v"
                :class="['tab', { on: tab === t.v }]"
                @click="tab = t.v">{{ t.l }}</button>
      </div>

      <div v-if="list.length" class="grid">
        <FeedCard v-for="(it, i) in list" :key="it.id"
                  :item="it" :variant="i === 0 && tab === 'all' ? 'feature' : 'standard'"
                  @open="onOpen"
                  @bookmark="feed.toggleBookmark"
                  @later="feed.toggleLater"
                  @inspire="onInspire" />
      </div>
      <EmptyState v-else
                  title="此处尚无内容"
                  caption="可能是当前分类无推送,或本日尚未抓取" />
    </div>
  </div>
</template>

<style scoped>
.page-feed { min-height: 100vh; padding-bottom: var(--sp-10); }

.ctrls { padding: var(--sp-2) 0 var(--sp-4); }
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

.grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--sp-4);
}
@media (min-width: 640px) {
  .grid { grid-template-columns: repeat(2, 1fr); }
  .grid > :first-child { grid-column: 1 / -1; }
}
</style>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import BrushDate from '@/components/BrushDate.vue'
import QuoteCard from '@/components/QuoteCard.vue'
import TaskCard from '@/components/TaskCard.vue'
import FeedCard from '@/components/FeedCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useTaskStore } from '@/stores/tasks'
import { useFeedStore } from '@/stores/feed'
import { useSettingsStore } from '@/stores/settings'
import { dayjs, currentShichen, SHICHEN_NAMES } from '@/utils/time'

const router   = useRouter()
const tasks    = useTaskStore()
const feed     = useFeedStore()
const settings = useSettingsStore()

const greeting = computed(() => {
  const sc = currentShichen()
  const name = settings.data.nickname || '老师'
  const map: Record<string, string> = {
    chen: `${name},清晨好`,
    zhou: `${name},午时安`,
    mu:   `${name},暮色已临`,
    ye:   `${name},夜深请早安`
  }
  return map[sc]
})

const top3Tasks  = computed(() => tasks.todayList.slice(0, 3))
const restTasks  = computed(() => tasks.todayList.slice(3))
const top3Feed   = computed(() => feed.top3)

async function toggleTask(id: number) {
  const t = tasks.items.find(x => x.id === id)
  if (!t) return
  if (t.status === 'done') await tasks.uncomplete(id)
  else await tasks.complete(id)
}

async function refreshFeed() { await feed.refresh() }
const lastFetchLabel = computed(() => {
  const t = settings.data.lastFetchedAt || feed.lastFetchedAt
  return t ? `更新于 ${dayjs(t).format('M月D日 HH:mm')}` : '尚未抓取'
})

onMounted(() => {
  if (feed.items.length === 0) feed.refresh()
})
</script>

<template>
  <div class="page-today">
    <!-- Header -->
    <header class="hero">
      <div class="container">
        <div class="row between top-row">
          <span class="eyebrow">{{ SHICHEN_NAMES[currentShichen()].en }} · GUANG YIN</span>
          <span class="text-mute">{{ SHICHEN_NAMES[currentShichen()].greeting }}</span>
        </div>
        <BrushDate class="fade-up" />
        <h2 class="hello serif fade-up fade-up-delay-1">{{ greeting }}</h2>
      </div>
    </header>

    <!-- 箴言 -->
    <section class="container fade-up fade-up-delay-2" style="margin-top: var(--sp-6)">
      <QuoteCard />
    </section>

    <!-- 今日 TOP 3 事务 -->
    <section class="container section">
      <div class="sec-head row between">
        <div>
          <div class="eyebrow">TODAY · 三件要紧事</div>
          <h2 class="title-h2 serif">今日重器</h2>
        </div>
        <button class="btn btn--sm btn--ghost" @click="router.push('/capture')">
          <span>速记</span>
        </button>
      </div>

      <div v-if="top3Tasks.length" class="task-list col gap-3">
        <TaskCard v-for="t in top3Tasks" :key="t.id"
                  :task="t"
                  @toggle="toggleTask"
                  @open="() => router.push('/today')" />
      </div>
      <EmptyState v-else
                  title="今日尚无要紧事"
                  caption="点击下方「速记」记下第一件事,光阴有限,贵在专注。" />

      <div v-if="restTasks.length" class="more">
        <details>
          <summary class="text-meta">还有 {{ restTasks.length }} 件待办 · 展开</summary>
          <div class="col gap-3" style="margin-top: var(--sp-3)">
            <TaskCard v-for="t in restTasks" :key="t.id"
                      :task="t" @toggle="toggleTask" @open="() => router.push('/today')" />
          </div>
        </details>
      </div>
    </section>

    <!-- 今日速递 TOP 3 -->
    <section class="container section">
      <div class="sec-head row between">
        <div>
          <div class="eyebrow">DAILY INSIGHTS · AI × 高校教育</div>
          <h2 class="title-h2 serif">智教速递</h2>
          <p class="text-mute" style="margin-top:4px">{{ lastFetchLabel }}</p>
        </div>
        <button class="btn btn--sm btn--ghost"
                :disabled="feed.loading" @click="refreshFeed">
          {{ feed.loading ? '抓取中…' : '刷新' }}
        </button>
      </div>

      <div v-if="top3Feed.length" class="feed-grid">
        <FeedCard
          :item="top3Feed[0]" variant="feature"
          @bookmark="feed.toggleBookmark"
          @later="feed.toggleLater"
          @open="(id) => router.push(`/feed/${id}`)" />
        <FeedCard v-for="it in top3Feed.slice(1)" :key="it.id"
                  :item="it"
                  @bookmark="feed.toggleBookmark"
                  @later="feed.toggleLater"
                  @open="(id) => router.push(`/feed/${id}`)" />
      </div>
      <EmptyState v-else
                  title="暂无今日推送"
                  :caption="feed.error ? feed.error : '点击右上角「刷新」,由 AI 为你精挑 20 条 AI×高校教育要闻。'" />

      <div class="more-link">
        <button class="link" @click="router.push('/feed')">查看全部 20 条 →</button>
      </div>
    </section>

    <!-- 二级入口胶囊 -->
    <section class="quick-rail">
      <button class="qpill" @click="router.push('/inspiration')">
        <span class="q-ic">✦</span>
        <span class="q-t">灵感库</span>
      </button>
      <button class="qpill" @click="router.push('/review')">
        <span class="q-ic">⌖</span>
        <span class="q-t">回顾</span>
      </button>
      <button class="qpill" @click="router.push('/stats')">
        <span class="q-ic">⊙</span>
        <span class="q-t">光阴年轮</span>
      </button>
    </section>

    <!-- 底部留白 -->
    <div class="bottom-pad"></div>
  </div>
</template>

<style scoped>
.page-today { min-height: 100vh; }

.quick-rail {
  display: flex; gap: var(--sp-3, 12px);
  margin-top: var(--sp-9, 32px);
  overflow-x: auto;
  padding-bottom: 4px;
  -webkit-overflow-scrolling: touch;
}
.quick-rail::-webkit-scrollbar { display: none; }
.qpill {
  flex-shrink: 0;
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 18px;
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: 999px;
  color: var(--text-2);
  font-family: var(--font-serif);
  font-size: 14px;
  letter-spacing: .12em;
  transition: transform var(--dur-1) var(--ease-out), border-color var(--dur-1);
  cursor: pointer;
}
.qpill:active { transform: translateY(1px); }
.qpill:hover { border-color: var(--accent); color: var(--text-1); }
.q-ic { font-size: 14px; color: var(--accent); }

.hero {
  padding: calc(var(--safe-top) + var(--sp-7)) 0 var(--sp-6);
}
.top-row { margin-bottom: var(--sp-5); }
.hello {
  margin-top: var(--sp-5);
  font-size: 22px; font-weight: 500;
  color: var(--text-2);
  letter-spacing: .05em;
}

.section { margin-top: var(--sp-9); }
.sec-head { margin-bottom: var(--sp-5); align-items: flex-end; }

.task-list { display: flex; flex-direction: column; gap: var(--sp-3); }

.feed-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--sp-4);
}

.more { margin-top: var(--sp-4); }
.more summary { cursor: pointer; padding: var(--sp-3); list-style: none; text-align: center; }
.more summary::-webkit-details-marker { display: none; }

.more-link { text-align: center; margin-top: var(--sp-5); }
.link {
  font-family: var(--font-serif);
  color: var(--text-1);
  font-size: 14px;
  letter-spacing: .15em;
  border-bottom: 1px solid var(--border-strong);
  padding: 4px 8px;
}
.link:hover { border-bottom-color: var(--accent); color: var(--accent); }

.bottom-pad { height: var(--sp-10); }
</style>

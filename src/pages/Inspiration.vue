<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useInspirationStore } from '@/stores/inspiration'
import { useTaskStore } from '@/stores/tasks'
import { fromNow } from '@/utils/time'

const router = useRouter()
const ins    = useInspirationStore()
const tasks  = useTaskStore()

const filter = ref<'all' | 'feed' | 'manual'>('all')
const keyword = ref('')

const list = computed(() => {
  let arr = ins.items
  if (filter.value !== 'all') arr = arr.filter(x => x.source === filter.value)
  const k = keyword.value.trim().toLowerCase()
  if (k) {
    arr = arr.filter(x =>
      x.title.toLowerCase().includes(k) ||
      x.thought.toLowerCase().includes(k) ||
      x.tags.some(t => t.toLowerCase().includes(k))
    )
  }
  return arr
})

/** 不规则瀑布流: 给每张卡赋一个伪随机高度修饰类 */
function heightClass(seed: number) {
  const v = ((seed * 9301 + 49297) % 233280) / 233280
  if (v < 0.33) return 'h-s'
  if (v < 0.66) return 'h-m'
  return 'h-l'
}

const draftOpen = ref(false)
const draftTitle = ref('')
const draftThought = ref('')
const draftTags = ref('')

async function saveDraft() {
  if (!draftTitle.value.trim() && !draftThought.value.trim()) {
    draftOpen.value = false
    return
  }
  const tags = draftTags.value.split(/[,，\s]+/).filter(Boolean)
  await ins.add({
    source: 'manual',
    title: draftTitle.value.trim() || '未命名灵感',
    thought: draftThought.value.trim(),
    tags
  })
  draftTitle.value = ''
  draftThought.value = ''
  draftTags.value = ''
  draftOpen.value = false
}

async function transformToTask(id: number) {
  const it = ins.items.find(x => x.id === id)
  if (!it) return
  const taskId = await tasks.add({
    title: it.title,
    note: it.thought + (it.applyHint ? '\n\n落地建议:' + it.applyHint : ''),
    category: 'teaching',
    priority: 'normal',
    tags: it.tags
  })
  await ins.linkTask(id, taskId)
  alert('已转化为事务,可在「今日」查看')
}

async function removeOne(id: number) {
  if (!confirm('删除此灵感?')) return
  await ins.remove(id)
}

onMounted(() => { if (!ins.loaded) ins.loadAll() })
</script>

<template>
  <div class="page-inspiration">
    <AppHeader
      eyebrow="INSPIRATION"
      title="灵感"
      english="Brilliance"
      caption="一念既起,即录于此。所见所读,皆可生根。"
    />

    <div class="container toolbar">
      <div class="filter-row">
        <button :class="['chip', filter==='all'  && 'on']" @click="filter='all'">全部</button>
        <button :class="['chip', filter==='feed' && 'on']" @click="filter='feed'">速递摘录</button>
        <button :class="['chip', filter==='manual'&& 'on']" @click="filter='manual'">手记</button>
      </div>
      <input v-model="keyword" class="search" placeholder="搜索关键词 / 标签" />
    </div>

    <main class="container">
      <div v-if="list.length === 0" class="empty-wrap">
        <EmptyState
          title="尚无灵感记录"
          desc="可在速递详情中收存,或点击右下「+」直接手记一念。"
        />
      </div>

      <div v-else class="masonry">
        <article
          v-for="(it, i) in list" :key="it.id"
          :class="['ins-card', heightClass((it.id || i) + 1), 'fade-up']"
          :style="{ animationDelay: (i % 6 * 0.04) + 's' }"
        >
          <div class="meta-top">
            <span class="seal-mini">{{ it.source === 'feed' ? '摘' : it.source === 'share' ? '分享' : '手记' }}</span>
            <span class="date">{{ fromNow(it.createdAt) }}</span>
          </div>

          <h3 class="title serif">{{ it.title }}</h3>

          <p v-if="it.thought" class="thought">{{ it.thought }}</p>

          <div v-if="it.applyHint" class="hint">
            <span class="hint-label">落地·</span>{{ it.applyHint }}
          </div>

          <div v-if="it.tags.length" class="tags">
            <span v-for="t in it.tags" :key="t" class="tag">#{{ t }}</span>
          </div>

          <div class="actions">
            <button class="link" @click="transformToTask(it.id!)">化为事务 →</button>
            <button class="link mute" @click="removeOne(it.id!)">删除</button>
          </div>
        </article>
      </div>
    </main>

    <button class="fab" @click="draftOpen = true" aria-label="新增灵感">＋</button>

    <!-- 手记草稿 -->
    <div v-if="draftOpen" class="fullscreen-modal">
      <header class="draft-head">
        <button class="link" @click="draftOpen = false">取消</button>
        <span class="eyebrow">NEW · 手记</span>
        <button class="link primary" @click="saveDraft">收存</button>
      </header>
      <main class="draft-body container">
        <input v-model="draftTitle" class="draft-title serif" placeholder="一句话标题" />
        <textarea v-model="draftThought" class="draft-thought" placeholder="此刻所想……" rows="10"></textarea>
        <input v-model="draftTags" class="draft-tags" placeholder="标签 · 用空格或逗号分隔" />
      </main>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex; align-items: center; justify-content: space-between;
  gap: var(--sp-4);
  padding-bottom: var(--sp-4);
  flex-wrap: wrap;
}
.filter-row { display: flex; gap: var(--sp-2); }
.chip {
  height: 32px; padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--border);
  font-size: var(--fs-sm);
  color: var(--text-2);
  font-family: var(--font-serif);
  letter-spacing: .08em;
}
.chip.on {
  background: var(--text-1); color: var(--surface); border-color: var(--text-1);
}
.search {
  flex: 1; min-width: 180px;
  height: 36px;
  border-bottom: 1px solid var(--border);
  font-size: var(--fs-sm);
  padding: 0 4px;
}
.search:focus { border-bottom-color: var(--text-1); }

.masonry {
  column-count: 2;
  column-gap: var(--sp-3);
  padding: var(--sp-3) 0 var(--sp-8);
}
@media (min-width: 720px)  { .masonry { column-count: 3; } }
@media (min-width: 1080px) { .masonry { column-count: 4; } }

.ins-card {
  break-inside: avoid;
  margin: 0 0 var(--sp-3);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: var(--sp-4);
  display: flex; flex-direction: column;
  gap: var(--sp-2);
}
.ins-card.h-s { min-height: 140px; }
.ins-card.h-m { min-height: 200px; }
.ins-card.h-l { min-height: 260px; }

.meta-top {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 11px; color: var(--text-3);
  letter-spacing: .1em;
}
.seal-mini {
  display: inline-block;
  padding: 1px 6px;
  background: var(--accent);
  color: #fff;
  font-size: 10px;
  border-radius: 2px;
  font-family: var(--font-serif);
}

.title {
  font-size: 17px;
  line-height: 1.45;
  color: var(--text-1);
  font-weight: 500;
  margin: 0;
}
.thought {
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-2);
  margin: 0;
  white-space: pre-wrap;
}
.hint {
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-1);
  background: color-mix(in srgb, var(--accent) 6%, transparent);
  border-left: 2px solid var(--accent);
  padding: 8px 10px;
  border-radius: 0 6px 6px 0;
}
.hint-label { color: var(--accent); font-family: var(--font-serif); margin-right: 4px; }

.tags { display: flex; flex-wrap: wrap; gap: 6px; }
.tags .tag {
  padding: 1px 8px;
  background: transparent;
  font-size: 11px;
  color: var(--text-3);
  border: 1px solid var(--border);
}

.actions {
  display: flex; justify-content: space-between;
  margin-top: auto;
  padding-top: var(--sp-2);
  border-top: 1px dashed var(--border);
}
.link {
  font-size: 12px; color: var(--text-2);
  letter-spacing: .05em;
}
.link.mute { color: var(--text-3); }
.link.primary { color: var(--accent); font-family: var(--font-serif); }

.fab {
  position: fixed;
  right: 20px;
  bottom: calc(80px + var(--safe-bottom));
  width: 52px; height: 52px;
  border-radius: 50%;
  background: var(--text-1); color: var(--surface);
  font-size: 24px; font-weight: 300;
  box-shadow: var(--shadow-2);
  z-index: 40;
}

.draft-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: calc(var(--safe-top) + var(--sp-4)) var(--sp-5) var(--sp-3);
  border-bottom: 1px solid var(--border);
}
.draft-body { padding: var(--sp-6) var(--sp-5); flex: 1; display: flex; flex-direction: column; gap: var(--sp-4); }
.draft-title {
  font-size: 24px; font-weight: 500;
  border-bottom: 1px solid var(--border);
  padding: 6px 0;
}
.draft-thought {
  flex: 1; min-height: 200px;
  font-size: 15px; line-height: 1.85;
  resize: none;
}
.draft-tags { border-bottom: 1px solid var(--border); padding: 6px 0; font-size: 13px; }
.empty-wrap { padding: var(--sp-8) 0; }
</style>

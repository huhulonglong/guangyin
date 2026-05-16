<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFeedStore } from '@/stores/feed'
import { useInspirationStore } from '@/stores/inspiration'
import { dayjs, fromNow } from '@/utils/time'

const route  = useRoute()
const router = useRouter()
const feed   = useFeedStore()
const ins    = useInspirationStore()

const id = computed(() => String(route.params.id))
const item = computed(() => feed.items.find(x => x.id === id.value))

onMounted(() => {
  if (item.value && !item.value.read) feed.markRead(id.value)
})

const applyHint = ref('')
const aiBusy = ref(false)
async function aiApply() {
  if (!item.value || aiBusy.value) return
  aiBusy.value = true
  try {
    const res = await fetch('/api/deepseek/apply', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: item.value.title, summary: item.value.summary })
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      applyHint.value = `⚠️ AI 调用失败 (${res.status}): ${data?.error || '未知错误'}`
    } else {
      applyHint.value = data?.hint || '暂未生成建议'
    }
  } catch (e: any) {
    applyHint.value = `⚠️ 网络异常: ${e?.message || e}`
  } finally {
    aiBusy.value = false
  }
}

async function saveAsInspiration() {
  if (!item.value) return
  await ins.add({
    source: 'feed', feedItemId: item.value.id,
    title: item.value.title, thought: '',
    applyHint: applyHint.value || undefined,
    tags: item.value.tags || []
  })
  alert('已存入灵感库 ✦')
}

const catLabel = computed(() => ({
  policy: '政策', case: '案例', tool: '工具', research: '研究', opinion: '观点'
} as Record<string, string>)[item.value?.category || ''] || '速递')
</script>

<template>
  <div class="page-detail" v-if="item">
    <header class="head">
      <button class="back" @click="router.back()">‹ 返回</button>
      <span class="cat">{{ catLabel }}</span>
      <button class="bm" :class="{ on: item.bookmarked }" @click="feed.toggleBookmark(item.id)">收藏</button>
    </header>

    <article class="container content">
      <div class="meta-row row gap-3">
        <span class="src en">{{ item.source }}</span>
        <span class="dot-cinnabar"></span>
        <span class="time">{{ dayjs(item.publishedAt).format('YYYY · M · D') }}</span>
        <span class="dot-cinnabar"></span>
        <span class="score">★ {{ (item.score || 0).toFixed(1) }}</span>
      </div>

      <h1 class="title-display serif fade-up">{{ item.title }}</h1>

      <div v-if="item.topReason" class="reason fade-up fade-up-delay-1">
        <span class="seal">荐</span> {{ item.topReason }}
      </div>

      <p class="summary fade-up fade-up-delay-2">{{ item.summary }}</p>

      <div class="tags row gap-2 wrap" v-if="item.tags?.length">
        <span v-for="t in item.tags" :key="t" class="tag">{{ t }}</span>
      </div>

      <div class="divider"></div>

      <div class="ai-block">
        <div class="row between" style="margin-bottom: var(--sp-3)">
          <h3 class="title-h3 serif">如何落地到我的课程</h3>
          <button class="btn btn--sm btn--ghost" :disabled="aiBusy" @click="aiApply">
            {{ aiBusy ? '思考中…' : 'AI 给我建议' }}
          </button>
        </div>
        <p class="apply-hint serif" v-if="applyHint">{{ applyHint }}</p>
        <p class="text-mute" v-else>点击右侧按钮,由 AI 基于此条内容,为你生成可借鉴的课程/项目落地思路。</p>
      </div>

      <div class="divider"></div>

      <div class="row gap-3 actions">
        <a class="btn btn--ghost" :href="item.url" target="_blank" rel="noopener">阅读原文 ↗</a>
        <button class="btn" @click="saveAsInspiration">存入灵感库 ✦</button>
      </div>
    </article>
  </div>
  <div v-else class="not-found">
    <p class="text-mute">该速递不存在或已过期。</p>
    <button class="btn btn--ghost" @click="router.push('/feed')">返回速递</button>
  </div>
</template>

<style scoped>
.page-detail { min-height: 100vh; padding-bottom: var(--sp-10); }
.head {
  position: sticky; top: 0; z-index: 10;
  display: flex; align-items: center; justify-content: space-between;
  padding: calc(var(--safe-top) + var(--sp-4)) var(--sp-5) var(--sp-4);
  background: color-mix(in srgb, var(--bg) 90%, transparent);
  backdrop-filter: blur(10px);
}
.back, .bm { color: var(--text-2); font-size: var(--fs-body); }
.bm.on { color: var(--accent); }
.cat { font-family: var(--font-serif); font-size: var(--fs-sm); letter-spacing: .25em; color: var(--text-1); }

.content { padding-top: var(--sp-3); }
.meta-row { font-size: var(--fs-sm); color: var(--text-3); margin-bottom: var(--sp-4); }
.src { letter-spacing: .15em; }
.score { color: var(--accent); font-family: var(--font-en-serif); }

.reason {
  margin-top: var(--sp-5);
  padding: var(--sp-4);
  background: var(--surface-soft);
  border-left: 3px solid var(--accent);
  font-size: var(--fs-body);
  color: var(--text-1);
  line-height: var(--lh-loose);
  display: flex; gap: var(--sp-3); align-items: flex-start;
}

.summary {
  margin-top: var(--sp-6);
  font-size: 17px;
  line-height: var(--lh-loose);
  color: var(--text-1);
  letter-spacing: .04em;
}

.tags { margin-top: var(--sp-5); }

.ai-block { margin-top: var(--sp-6); }
.apply-hint {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: var(--sp-5);
  font-size: 15px;
  color: var(--text-1);
  line-height: var(--lh-loose);
  letter-spacing: .04em;
}

.actions { margin-top: var(--sp-6); }

.not-found {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  min-height: 60vh; gap: var(--sp-4);
}
</style>

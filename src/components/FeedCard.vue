<script setup lang="ts">
import { computed } from 'vue'
import type { FeedItem } from '@/db/schema'
import { dayjs, fromNow } from '@/utils/time'

const props = defineProps<{ item: FeedItem; variant?: 'standard' | 'feature' | 'compact' }>()
const emit  = defineEmits<{
  (e: 'open',     id: string): void
  (e: 'bookmark', id: string): void
  (e: 'later',    id: string): void
  (e: 'inspire',  id: string): void
}>()

const it = computed(() => props.item)

const catColor = computed(() => ({
  policy:   { bg: 'var(--surface-soft)', accent: 'var(--accent)',        label: '政策' },
  case:     { bg: 'var(--surface)',      accent: 'var(--accent-jade)',   label: '案例' },
  tool:     { bg: 'var(--surface)',      accent: 'var(--accent-azure)',  label: '工具' },
  research: { bg: 'var(--surface)',      accent: 'var(--accent-gold)',   label: '研究' },
  opinion:  { bg: 'var(--surface)',      accent: 'var(--text-2)',        label: '观点' }
} as any)[it.value.category] || { bg: 'var(--surface)', accent: 'var(--text-2)', label: it.value.category })
</script>

<template>
  <article class="feed-card" :class="[`v-${variant || 'standard'}`, `c-${it.category}`]"
           :style="{ '--card-bg': catColor.bg, '--card-accent': catColor.accent }"
           @click="emit('open', it.id)">

    <div class="head row between">
      <span class="cat">{{ catColor.label }}</span>
      <span class="src en">{{ it.source }}</span>
    </div>

    <h3 class="title" :class="{ serif: it.category !== 'tool', mono: it.category === 'tool' }">
      {{ it.title }}
    </h3>

    <p v-if="it.summary" class="summary">{{ it.summary }}</p>

    <div v-if="variant === 'feature' && it.topReason" class="reason">
      <span class="seal">荐</span>
      <span>{{ it.topReason }}</span>
    </div>

    <div class="foot row between">
      <div class="row gap-3 meta">
        <span class="score">★ {{ (it.score || 0).toFixed(1) }}</span>
        <span class="time">{{ fromNow(it.publishedAt || it.fetchedAt) }}</span>
      </div>
      <div class="row gap-3 actions" @click.stop>
        <button class="ico" :class="{ active: it.bookmarked }" @click="emit('bookmark', it.id)" aria-label="收藏">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 2.5h10v11l-5-3-5 3v-11z" :fill="it.bookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="ico" :class="{ active: it.laterRead }" @click="emit('later', it.id)" aria-label="稍后读">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.4"/>
            <path d="M8 5v3.2L10 10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
        </button>
        <button class="ico" @click="emit('inspire', it.id)" aria-label="存为灵感">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 1.5v2M3 3l1.4 1.4M1.5 8h2M3 13l1.4-1.4M8 14.5v-2M13 13l-1.4-1.4M14.5 8h-2M13 3l-1.4 1.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
            <circle cx="8" cy="8" r="2.4" stroke="currentColor" stroke-width="1.3"/>
          </svg>
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.feed-card {
  position: relative;
  display: flex; flex-direction: column;
  padding: var(--sp-5);
  background: var(--card-bg);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all var(--dur-2) var(--ease-out);
  overflow: hidden;
}
.feed-card::before {
  content: ''; position: absolute; left: 0; top: 0; bottom: 0;
  width: 2px; background: var(--card-accent); opacity: .55;
  transition: width var(--dur-2) var(--ease-out);
}
.feed-card:hover { border-color: var(--border-strong); transform: translateY(-1px); }
.feed-card:hover::before { width: 4px; opacity: 1; }

.feed-card.v-feature {
  background: var(--surface-soft);
}

.head { margin-bottom: var(--sp-3); }
.cat {
  font-family: var(--font-serif);
  font-size: var(--fs-xs);
  letter-spacing: .25em;
  color: var(--card-accent);
  font-weight: 500;
}
.src { font-size: 10px; color: var(--text-3); letter-spacing: .15em; text-transform: uppercase; }

.title {
  margin: 0;
  font-size: 17px; font-weight: 500;
  line-height: var(--lh-snug);
  color: var(--text-1);
  letter-spacing: .02em;
}
.feed-card.v-feature .title { font-size: 22px; line-height: var(--lh-snug); }

.summary {
  margin: var(--sp-3) 0 0;
  font-size: var(--fs-sm);
  color: var(--text-2);
  line-height: var(--lh-normal);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.reason {
  margin-top: var(--sp-3);
  padding: var(--sp-3);
  border-left: 2px solid var(--card-accent);
  font-size: var(--fs-sm);
  color: var(--text-2);
  line-height: var(--lh-normal);
  background: var(--surface);
  display: flex; gap: var(--sp-2); align-items: flex-start;
}

.foot { margin-top: var(--sp-4); }
.meta { font-size: var(--fs-xs); color: var(--text-3); letter-spacing: .04em; }
.score { color: var(--card-accent); font-family: var(--font-en-serif); font-weight: 500; }
.actions .ico {
  width: 30px; height: 30px;
  border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--text-3);
  transition: all var(--dur-1) var(--ease-out);
}
.actions .ico:hover { color: var(--text-1); background: var(--surface-soft); }
.actions .ico.active { color: var(--accent); }
</style>

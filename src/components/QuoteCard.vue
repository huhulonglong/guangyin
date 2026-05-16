<script setup lang="ts">
import { onMounted } from 'vue'
import { useDailyQuote } from '@/composables/useDailyQuote'

const { quote, pick } = useDailyQuote()
onMounted(() => pick())
</script>

<template>
  <div class="quote-card">
    <div class="ornament">「</div>
    <p class="text serif">{{ quote.text }}</p>
    <div class="meta">
      <span v-if="quote.author" class="author">— {{ quote.author }}</span>
      <span v-if="quote.source" class="source">《{{ quote.source }}》</span>
    </div>
  </div>
</template>

<style scoped>
.quote-card {
  position: relative;
  padding: var(--sp-6) var(--sp-5) var(--sp-5);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.ornament {
  position: absolute; top: 8px; left: 12px;
  font-family: var(--font-serif);
  font-size: 56px; line-height: 1;
  color: var(--accent); opacity: .14;
  pointer-events: none;
}
.text {
  font-size: 18px;
  line-height: var(--lh-loose);
  color: var(--text-1);
  letter-spacing: .08em;
  font-weight: 500;
  margin: 0;
  padding-left: var(--sp-5);
}
.meta {
  margin-top: var(--sp-3);
  padding-left: var(--sp-5);
  display: flex; gap: var(--sp-3);
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.source { font-family: var(--font-serif); }
</style>

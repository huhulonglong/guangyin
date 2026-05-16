<script setup lang="ts">
defineProps<{
  title?: string
  caption?: string
}>()
</script>

<template>
  <div class="empty">
    <div class="line"></div>
    <h4 class="title serif">{{ title || '此处尚空' }}</h4>
    <p v-if="caption" class="cap">{{ caption }}</p>
    <div class="line"></div>
  </div>
</template>

<style scoped>
.empty {
  padding: var(--sp-10) var(--sp-5);
  text-align: center;
  display: flex; flex-direction: column; align-items: center; gap: var(--sp-4);
}
.line { width: 32px; height: 1px; background: var(--border-strong); }
.title { font-size: 18px; font-weight: 500; color: var(--text-2); letter-spacing: .15em; margin: 0; }
.cap { font-size: var(--fs-sm); color: var(--text-3); margin: 0; max-width: 280px; line-height: var(--lh-loose); }
</style>

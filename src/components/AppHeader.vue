<script setup lang="ts">
defineProps<{
  eyebrow?: string
  title: string
  english?: string
  caption?: string
}>()
</script>

<template>
  <header class="page-header">
    <div class="container">
      <div v-if="eyebrow" class="eyebrow">{{ eyebrow }}</div>
      <div class="row between" style="align-items:flex-end; gap: var(--sp-4)">
        <h1 class="title-h1 serif">{{ title }}</h1>
        <span v-if="english" class="en-serif english">{{ english }}</span>
      </div>
      <p v-if="caption" class="cap">{{ caption }}</p>
      <div class="rule"></div>
    </div>
  </header>
</template>

<style scoped>
.eyebrow { margin-bottom: var(--sp-2); }
.english {
  font-size: 12px; letter-spacing: .35em; color: var(--text-3);
  padding-bottom: 6px;
}
.cap { margin: var(--sp-3) 0 0; color: var(--text-2); font-size: var(--fs-sm); }
.rule { height: 1px; background: var(--border); margin-top: var(--sp-5); }
</style>

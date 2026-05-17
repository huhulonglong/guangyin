<script setup lang="ts">
import { useSlots } from 'vue'

defineProps<{
  eyebrow?: string
  title: string
  english?: string
  caption?: string
}>()

const slots = useSlots()
</script>

<template>
  <header class="page-header">
    <div class="container">
      <div v-if="eyebrow" class="eyebrow">{{ eyebrow }}</div>
      <div class="head-row">
        <div class="title-wrap">
          <h1 class="title-h1 serif">{{ title }}</h1>
          <p v-if="caption" class="cap">{{ caption }}</p>
        </div>

        <div v-if="english || slots.actions" class="side">
          <span v-if="english" class="en-serif english">{{ english }}</span>
          <div v-if="slots.actions" class="actions">
            <slot name="actions" />
          </div>
        </div>
      </div>
      <div class="rule"></div>
    </div>
  </header>
</template>

<style scoped>
.head-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--sp-4);
}

.title-wrap {
  min-width: 0;
  flex: 1;
}

.side {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-shrink: 0;
}

.actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.english {
  font-size: 12px;
  letter-spacing: .35em;
  color: var(--text-3);
  padding-bottom: 6px;
}

.cap {
  margin: var(--sp-3) 0 0;
  color: var(--text-2);
  font-size: var(--fs-sm);
}

.rule {
  height: 1px;
  background: var(--border);
  margin-top: var(--sp-5);
}

@media (max-width: 520px) {
  .head-row {
    align-items: flex-start;
  }

  .side {
    align-items: center;
    flex-direction: column;
    gap: 8px;
  }

  .english {
    padding-bottom: 0;
  }
}
</style>

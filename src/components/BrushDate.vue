<script setup lang="ts">
import { computed } from 'vue'
import { dayjs, currentShichen, SHICHEN_NAMES } from '@/utils/time'
import { getLunarInfo } from '@/utils/lunar'

const props = defineProps<{
  date?: Date
  compact?: boolean
}>()

const d = computed(() => props.date || new Date())
const lunar = computed(() => getLunarInfo(d.value))
const shichen = computed(() => SHICHEN_NAMES[currentShichen()])
const wk = computed(() => '一二三四五六日'[ (dayjs(d.value).day() + 6) % 7 ])
const day = computed(() => dayjs(d.value).format('D'))
const monEn = computed(() => dayjs(d.value).format('MMM').toUpperCase())
const yr = computed(() => dayjs(d.value).format('YYYY'))
</script>

<template>
  <div class="brush-date" :class="{ compact }">
    <div class="left">
      <div class="day-num serif">{{ day }}</div>
      <div class="meta">
        <div class="row gap-2">
          <span class="mon en-serif">{{ monEn }}</span>
          <span class="dot-cinnabar"></span>
          <span class="wk">星期{{ wk }}</span>
        </div>
        <div class="lunar serif">{{ lunar.short }}<span v-if="lunar.jieqi" class="jieqi"> · {{ lunar.jieqi }}</span></div>
      </div>
    </div>
    <div class="right">
      <div class="shi serif">{{ shichen.name }}</div>
      <div class="shi-en en-serif">{{ shichen.en }}</div>
    </div>
  </div>
</template>

<style scoped>
.brush-date {
  display: flex; align-items: flex-end; justify-content: space-between;
  padding: var(--sp-2) 0;
}
.brush-date.compact .day-num { font-size: 56px; }
.left { display: flex; align-items: flex-end; gap: var(--sp-4); }
.day-num {
  font-family: var(--font-serif);
  font-size: 84px;
  line-height: .85;
  letter-spacing: -.04em;
  font-weight: 500;
  color: var(--text-1);
  position: relative;
}
.day-num::before {
  content: ''; position: absolute; left: -8px; top: 8px; width: 4px; height: 60%;
  background: var(--accent); opacity: .8;
}
.meta { padding-bottom: 6px; }
.mon {
  font-size: var(--fs-sm); letter-spacing: var(--ls-wide); color: var(--text-2);
}
.wk { font-size: var(--fs-sm); color: var(--text-2); letter-spacing: .15em; }
.lunar {
  margin-top: 4px;
  font-size: var(--fs-sm);
  color: var(--text-2);
  letter-spacing: .12em;
}
.jieqi { color: var(--accent); }
.right { text-align: right; }
.shi {
  font-size: 32px; font-weight: 500; color: var(--accent); line-height: 1;
}
.shi-en {
  margin-top: 4px;
  font-size: 10px; letter-spacing: .35em; color: var(--text-3);
}
</style>

<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { computed } from 'vue'

const route = useRoute()
const router = useRouter()

const items = [
  { name: '今日', to: '/today',       k: 'today' },
  { name: '速递', to: '/feed',        k: 'feed' },
  { name: '速记', to: '/capture',     k: 'capture', center: true },
  { name: '教研', to: '/teaching',    k: 'teaching' },
  { name: '我的', to: '/settings',    k: 'settings' }
]

const active = computed(() => route.path)
function go(p: string) { router.push(p) }
</script>

<template>
  <nav class="bottom-nav">
    <div class="inner">
      <button v-for="it in items" :key="it.k"
              :class="['tab', { active: active.startsWith(it.to), center: it.center }]"
              @click="go(it.to)">
        <span v-if="it.center" class="cap">
          <span class="ch">速记</span>
        </span>
        <span v-else class="lab">{{ it.name }}</span>
        <span v-if="!it.center" class="dot" :class="{ on: active.startsWith(it.to) }"></span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav {
  position: fixed; left: 0; right: 0; bottom: 0;
  background: color-mix(in srgb, var(--bg) 85%, transparent);
  backdrop-filter: saturate(140%) blur(10px);
  -webkit-backdrop-filter: saturate(140%) blur(10px);
  border-top: 1px solid var(--border);
  padding-bottom: var(--safe-bottom);
  z-index: 50;
}
.inner {
  display: grid; grid-template-columns: repeat(5, 1fr);
  max-width: var(--container);
  margin: 0 auto;
  height: 60px;
}
.tab {
  display: inline-flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 4px; color: var(--text-3);
  font-size: var(--fs-xs); letter-spacing: .25em;
  position: relative;
  font-family: var(--font-serif);
  font-weight: 500;
  transition: color var(--dur-1) var(--ease-out);
}
.tab .lab { font-size: 13px; }
.tab.active { color: var(--text-1); }
.dot { width: 4px; height: 4px; border-radius: 50%; background: transparent; }
.dot.on  { background: var(--accent); }

.tab.center {
  position: relative;
}
.tab.center .cap {
  width: 56px; height: 56px;
  border-radius: 50%;
  background: var(--text-1);
  color: var(--surface);
  display: inline-flex; align-items: center; justify-content: center;
  margin-top: -22px;
  box-shadow: var(--shadow-2);
  transition: transform var(--dur-1) var(--ease-out);
}
.tab.center:active .cap { transform: scale(.94); }
.tab.center .ch {
  font-size: 13px; letter-spacing: .15em;
}
</style>

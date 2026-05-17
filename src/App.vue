<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { RouterView, useRouter, useRoute } from 'vue-router'
import BottomNav from '@/components/BottomNav.vue'
import InstallPrompt from '@/components/InstallPrompt.vue'
import { useTheme } from '@/composables/useTheme'
import { useShortcuts } from '@/composables/useShortcuts'
import { useTaskReminders, formatReminderTime } from '@/composables/useTaskReminders'
import { useSettingsStore } from '@/stores/settings'
import { useTaskStore } from '@/stores/tasks'
import { useFeedStore } from '@/stores/feed'
import { useInspirationStore } from '@/stores/inspiration'

useTheme()
const { showPanel } = useShortcuts()
const { activeReminder, dismissReminder, snoozeReminder } = useTaskReminders()

const router = useRouter()
const route = useRoute()
const settings = useSettingsStore()
const tasks = useTaskStore()
const feed = useFeedStore()
const ins = useInspirationStore()

const showNav = computed(() =>
  !['/onboarding'].includes(route.path) && !route.path.startsWith('/feed/')
)

function openReminderTask() {
  router.push('/today')
  void dismissReminder()
}

onMounted(async () => {
  await settings.load()
  await Promise.all([tasks.loadAll(), feed.loadAll(), ins.loadAll()])

  if (!settings.data.onboarded) {
    router.replace('/onboarding')
  }
})
</script>

<template>
  <div class="app-shell">
    <RouterView v-slot="{ Component }">
      <transition name="route-fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </RouterView>
    <BottomNav v-if="showNav" />
    <InstallPrompt />

    <transition name="reminder-fade">
      <div v-if="activeReminder" class="reminder-wrap">
        <section class="reminder-card">
          <div class="reminder-head">
            <span class="reminder-seal">提醒</span>
            <button class="reminder-close" @click="dismissReminder" aria-label="关闭提醒">×</button>
          </div>
          <h3 class="reminder-title serif">{{ activeReminder.title }}</h3>
          <p v-if="activeReminder.note" class="reminder-note">{{ activeReminder.note }}</p>
          <p class="reminder-time">
            {{ formatReminderTime(activeReminder.remindAt || Date.now()) }}
          </p>
          <div class="reminder-actions">
            <button class="reminder-btn ghost" @click="snoozeReminder()">稍后 10 分钟</button>
            <button class="reminder-btn ghost" @click="dismissReminder">已知晓</button>
            <button class="reminder-btn primary" @click="openReminderTask">去查看</button>
          </div>
        </section>
      </div>
    </transition>

    <transition name="ks-fade">
      <div v-if="showPanel" class="ks-mask" @click="showPanel = false">
        <div class="ks-card" @click.stop>
          <h3>键盘快捷键</h3>
          <ul>
            <li><kbd>T</kbd><span>今日</span></li>
            <li><kbd>F</kbd><span>速递</span></li>
            <li><kbd>C</kbd> / <kbd>N</kbd><span>速记 · 新建</span></li>
            <li><kbd>E</kbd><span>教研</span></li>
            <li><kbd>I</kbd><span>灵感库</span></li>
            <li><kbd>R</kbd><span>回顾</span></li>
            <li><kbd>A</kbd><span>光阴年轮</span></li>
            <li><kbd>M</kbd><span>我的</span></li>
            <li><kbd>?</kbd><span>显示/隐藏面板</span></li>
            <li><kbd>Esc</kbd><span>关闭面板</span></li>
          </ul>
          <p class="ks-tip">输入框聚焦时，单键不会触发。</p>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  padding-bottom: calc(72px + var(--safe-bottom));
}

.reminder-wrap {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(74px + var(--safe-bottom));
  z-index: 160;
  padding: 0 var(--sp-5);
}

.reminder-card {
  max-width: var(--container);
  margin: 0 auto;
  padding: 14px 16px 16px;
  background: var(--surface);
  border: 1px solid color-mix(in srgb, var(--accent) 18%, var(--border));
  border-radius: 18px;
  box-shadow: 0 18px 40px rgba(26, 26, 26, .12);
}

.reminder-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.reminder-seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  background: var(--accent);
  color: #fff;
  border-radius: 999px;
  font-size: 12px;
  font-family: var(--font-serif);
  letter-spacing: .15em;
}

.reminder-close {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--text-3);
  font-size: 20px;
}

.reminder-title {
  margin: 0;
  font-size: 20px;
  color: var(--text-1);
}

.reminder-note {
  margin: 8px 0 0;
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.7;
  white-space: pre-wrap;
}

.reminder-time {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-3);
  letter-spacing: .12em;
}

.reminder-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  flex-wrap: wrap;
  margin-top: 14px;
}

.reminder-btn {
  padding: 8px 16px;
  border-radius: 999px;
  font-size: 12px;
  font-family: var(--font-serif);
  letter-spacing: .12em;
  transition: all var(--dur-1) var(--ease-out);
}

.reminder-btn.ghost {
  border: 1px solid var(--border);
  color: var(--text-2);
  background: transparent;
}

.reminder-btn.primary {
  color: #fff;
  background: var(--accent);
  box-shadow: 0 4px 14px rgba(168, 71, 52, .24);
}

.ks-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(0,0,0,.4);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--gap-3);
}

.ks-card {
  background: var(--surface);
  color: var(--text-1);
  border-radius: var(--radius-3);
  padding: var(--gap-4);
  width: 100%;
  max-width: 360px;
  box-shadow: var(--shadow-2);
}

.ks-card h3 {
  margin: 0 0 var(--gap-3);
  font-family: var(--font-serif);
  letter-spacing: .1em;
}

.ks-card ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.ks-card li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.ks-card kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 6px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 4px;
  font-family: var(--font-serif);
  font-size: 12px;
  color: var(--text-1);
}

.ks-tip {
  margin: var(--gap-3) 0 0;
  font-size: 11px;
  color: var(--text-3);
  letter-spacing: .08em;
}

.ks-fade-enter-active,
.ks-fade-leave-active,
.reminder-fade-enter-active,
.reminder-fade-leave-active {
  transition: opacity var(--dur-1);
}

.ks-fade-enter-from,
.ks-fade-leave-to,
.reminder-fade-enter-from,
.reminder-fade-leave-to {
  opacity: 0;
}
</style>

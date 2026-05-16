<script setup lang="ts">
/**
 * PWA 安装引导横幅
 * - Android Chrome / Edge / Samsung: beforeinstallprompt 事件 → 一键安装
 * - iOS Safari: 提示走"分享 → 添加到主屏"
 * - Windows Chrome / Edge: 同 Android,一键安装到桌面
 * 用户关闭后 7 天内不再弹
 */
import { ref, onMounted, onBeforeUnmount } from 'vue'

const visible = ref(false)
const platform = ref<'android' | 'ios' | 'desktop' | 'unknown'>('unknown')
let deferred: any = null
const STORAGE_KEY = 'gy-install-dismissed'

function detectPlatform() {
  const ua = navigator.userAgent || ''
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  if (/Windows|Macintosh|Linux/.test(ua)) return 'desktop'
  return 'unknown'
}
function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches ||
         (navigator as any).standalone === true
}
function recentlyDismissed() {
  const ts = Number(localStorage.getItem(STORAGE_KEY) || 0)
  return ts > 0 && Date.now() - ts < 7 * 24 * 60 * 60 * 1000
}

function onBeforeInstall(e: any) {
  e.preventDefault()
  deferred = e
  if (!recentlyDismissed()) visible.value = true
}

async function install() {
  if (deferred) {
    deferred.prompt()
    const { outcome } = await deferred.userChoice
    deferred = null
    if (outcome === 'accepted') visible.value = false
  } else if (platform.value === 'ios') {
    // iOS 没法直接调,引导用户操作
    alert('请点击 Safari 底部「分享」按钮 → 选择「添加到主屏幕」')
    visible.value = false
  }
}

function dismiss() {
  visible.value = false
  localStorage.setItem(STORAGE_KEY, String(Date.now()))
}

onMounted(() => {
  if (isStandalone()) return
  platform.value = detectPlatform()
  window.addEventListener('beforeinstallprompt', onBeforeInstall)
  // iOS 没有 beforeinstallprompt 事件,延迟 6 秒主动展示
  if (platform.value === 'ios' && !recentlyDismissed()) {
    setTimeout(() => { visible.value = true }, 6000)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeinstallprompt', onBeforeInstall)
})
</script>

<template>
  <transition name="ip-fade">
    <div v-if="visible" class="ip">
      <div class="ip-inner">
        <span class="ip-seal">光</span>
        <div class="ip-text">
          <div class="ip-t">把「光阴」装到{{ platform === 'desktop' ? '桌面' : '主屏' }}</div>
          <div class="ip-d">
            <template v-if="platform === 'ios'">分享 → 添加到主屏幕</template>
            <template v-else-if="platform === 'desktop'">一键安装,下次双击打开,如桌面应用</template>
            <template v-else>一键安装,下次像 App 一样打开,断网可用</template>
          </div>
        </div>
        <button class="ip-yes" @click="install">{{ platform === 'ios' ? '知道了' : '安装' }}</button>
        <button class="ip-no" @click="dismiss">×</button>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.ip {
  position: fixed; left: 0; right: 0;
  bottom: calc(60px + var(--safe-bottom) + 8px);
  z-index: 90;
  padding: 0 var(--gap-2);
  pointer-events: none;
}
.ip-inner {
  pointer-events: auto;
  max-width: var(--container);
  margin: 0 auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-2);
  box-shadow: var(--shadow-2);
  padding: 12px 14px;
  display: flex; align-items: center; gap: 12px;
}
.ip-seal {
  width: 36px; height: 36px; flex-shrink: 0;
  background: var(--accent); color: #fff;
  border-radius: 6px;
  display: inline-flex; align-items: center; justify-content: center;
  font-family: var(--font-serif); font-size: 18px;
  transform: rotate(-3deg);
}
.ip-text { flex: 1; min-width: 0; }
.ip-t {
  font-family: var(--font-serif); font-size: 14px;
  color: var(--text-1); letter-spacing: .04em;
}
.ip-d {
  font-size: 11px; color: var(--text-3);
  margin-top: 2px; letter-spacing: .04em;
}
.ip-yes {
  flex-shrink: 0;
  background: var(--text-1); color: var(--surface); border: none;
  padding: 6px 14px; border-radius: 999px;
  font-size: 13px; font-family: var(--font-serif); letter-spacing: .12em;
}
.ip-no {
  flex-shrink: 0;
  background: transparent; border: none;
  color: var(--text-3); font-size: 18px;
  width: 24px; height: 24px;
}

.ip-fade-enter-active, .ip-fade-leave-active {
  transition: transform var(--dur-2) var(--ease-out), opacity var(--dur-1);
}
.ip-fade-enter-from, .ip-fade-leave-to { transform: translateY(100%); opacity: 0; }
</style>

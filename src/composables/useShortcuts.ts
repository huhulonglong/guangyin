/**
 * 光阴 · 全局键盘快捷键 (电脑端体验增强)
 *
 * 单键(无需 Ctrl/Cmd):
 *   T 今日 · F 速递 · C 速记 · E 教研 · I 灵感
 *   R 回顾 · M 我的(更多) · A 年轮(Stats)
 *   N 新建任务(等于 C 但聚焦输入)
 *   ?  弹快捷键面板
 *
 * 仅在没有 input/textarea/contenteditable 聚焦、且无对话框时生效。
 * 移动端没有键盘,自动无感。
 */
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'

const showPanel = ref(false)

function isTyping(): boolean {
  const el = document.activeElement as HTMLElement | null
  if (!el) return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  if (el.isContentEditable) return true
  return false
}

const map: Record<string, string> = {
  t: '/today',
  f: '/feed',
  c: '/capture',
  n: '/capture',
  e: '/teaching',
  i: '/inspiration',
  r: '/review',
  a: '/stats',
  m: '/settings'
}

export function useShortcuts() {
  const router = useRouter()

  function onKey(ev: KeyboardEvent) {
    // 修饰键交给浏览器
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return
    if (isTyping()) return
    const k = ev.key.toLowerCase()
    if (k === '?' || (ev.shiftKey && ev.key === '/')) {
      ev.preventDefault()
      showPanel.value = !showPanel.value
      return
    }
    if (k === 'escape') {
      showPanel.value = false
      return
    }
    const path = map[k]
    if (path) {
      ev.preventDefault()
      router.push(path)
    }
  }

  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

  return { showPanel }
}

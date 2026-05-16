import { ref, watch, onMounted, onUnmounted } from 'vue'
import { currentShichen, type Shichen } from '@/utils/time'
import { useSettingsStore } from '@/stores/settings'

/**
 * 当前时辰主题 (晨/昼/暮/夜),自动按时切换或手动指定
 */
export function useTheme() {
  const settings = useSettingsStore()
  const theme = ref<Shichen>(currentShichen())
  let timer: number | undefined

  function apply(s: Shichen) {
    document.documentElement.setAttribute('data-shichen', s)
    document.documentElement.style.setProperty('--font-scale', String(settings.data.fontScale || 1))
    theme.value = s
  }

  function refresh() {
    if (settings.data.autoTheme || !settings.data.manualTheme) {
      apply(currentShichen())
    } else {
      apply(settings.data.manualTheme as Shichen)
    }
  }

  onMounted(() => {
    refresh()
    timer = window.setInterval(refresh, 60_000) as unknown as number
  })
  onUnmounted(() => { if (timer) clearInterval(timer) })

  watch(() => [settings.data.autoTheme, settings.data.manualTheme, settings.data.fontScale], refresh)

  return { theme, refresh, apply }
}

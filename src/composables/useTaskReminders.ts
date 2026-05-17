import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTaskStore } from '@/stores/tasks'
import { dayjs } from '@/utils/time'

const CHECK_INTERVAL = 30 * 1000

export function useTaskReminders() {
  const tasks = useTaskStore()
  const activeReminderId = ref<number | null>(null)
  let timer: number | null = null

  const activeReminder = computed(() =>
    tasks.items.find(task => task.id === activeReminderId.value) || null
  )

  function dueReminders() {
    const now = Date.now()
    return tasks.items
      .filter(task =>
        task.status === 'pending' &&
        !!task.remindAt &&
        task.remindAt <= now &&
        !task.remindedAt
      )
      .sort((a, b) => (a.remindAt || 0) - (b.remindAt || 0))
  }

  async function showSystemNotification(title: string, body: string) {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    if (Notification.permission !== 'granted') return
    try {
      const icon = `${window.location.origin}/icons/icon.svg`
      const notification = new Notification(title, { body, icon, tag: 'guangyin-task-reminder' })
      window.setTimeout(() => notification.close(), 12000)
    } catch {
      // Ignore notification failures and keep the in-app reminder as fallback.
    }
  }

  async function flushReminders() {
    if (!tasks.loaded || activeReminderId.value != null) return
    const pending = dueReminders()
    const next = pending[0]
    if (!next?.id) return

    activeReminderId.value = next.id
    await tasks.update(next.id, { remindedAt: Date.now() })

    const title = `提醒：${next.title}`
    const body = next.note || `原定 ${formatReminderTime(next.remindAt || Date.now())}`
    await showSystemNotification(title, body)
  }

  async function dismissReminder() {
    activeReminderId.value = null
    await flushReminders()
  }

  async function snoozeReminder(minutes = 10) {
    if (!activeReminder.value?.id) return
    const now = Date.now()
    await tasks.update(activeReminder.value.id, {
      remindAt: now + minutes * 60 * 1000,
      remindedAt: undefined
    })
    activeReminderId.value = null
    await flushReminders()
  }

  function start() {
    void flushReminders()
    if (timer != null) window.clearInterval(timer)
    timer = window.setInterval(() => {
      void flushReminders()
    }, CHECK_INTERVAL)
  }

  function stop() {
    if (timer != null) {
      window.clearInterval(timer)
      timer = null
    }
  }

  onMounted(() => {
    start()
    document.addEventListener('visibilitychange', start)
  })

  onBeforeUnmount(() => {
    stop()
    document.removeEventListener('visibilitychange', start)
  })

  watch(() => tasks.loaded, loaded => {
    if (loaded) void flushReminders()
  })

  watch(() => tasks.items.length, () => {
    if (tasks.loaded) void flushReminders()
  })

  return {
    activeReminder,
    dismissReminder,
    snoozeReminder
  }
}

export function formatReminderTime(value: number) {
  const time = dayjs(value)
  if (time.isSame(dayjs(), 'day')) return `今天 ${time.format('HH:mm')}`
  if (time.isSame(dayjs().add(1, 'day'), 'day')) return `明天 ${time.format('HH:mm')}`
  return time.format('M/D HH:mm')
}

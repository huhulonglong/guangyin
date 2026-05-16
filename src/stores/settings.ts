import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getSettings, saveSettings, db, sha256, DEFAULT_SETTINGS } from '@/db'
import type { Settings } from '@/db/schema'

export const useSettingsStore = defineStore('settings', () => {
  const data = ref<Settings>({ ...DEFAULT_SETTINGS })
  const loaded = ref(false)
  const unlocked = ref(true)  // PIN 解锁状态 (内存中)

  async function load() {
    data.value = await getSettings()
    loaded.value = true
    if (data.value.pinHash) unlocked.value = false
  }

  async function update(patch: Partial<Settings>) {
    data.value = await saveSettings(patch)
  }

  async function setPin(pin: string) {
    if (!pin) {
      await update({ pinHash: undefined })
      unlocked.value = true
      return
    }
    const h = await sha256(pin)
    await update({ pinHash: h })
    unlocked.value = true
  }

  async function tryUnlock(pin: string): Promise<boolean> {
    if (!data.value.pinHash) { unlocked.value = true; return true }
    const h = await sha256(pin)
    const ok = h === data.value.pinHash
    if (ok) unlocked.value = true
    return ok
  }

  function lock() { unlocked.value = false }

  const hasPin = computed(() => !!data.value.pinHash)

  return { data, loaded, unlocked, hasPin, load, update, setPin, tryUnlock, lock }
})

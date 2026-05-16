import { defineStore } from 'pinia'
import { ref } from 'vue'
import { db, toPlain } from '@/db'
import type { Inspiration } from '@/db/schema'

export const useInspirationStore = defineStore('inspiration', () => {
  const items = ref<Inspiration[]>([])
  const loaded = ref(false)

  async function loadAll() {
    items.value = await db.inspirations.orderBy('updatedAt').reverse().toArray()
    loaded.value = true
  }

  async function add(input: Partial<Inspiration>) {
    const now = Date.now()
    const obj: Inspiration = toPlain({
      source: input.source || 'manual',
      feedItemId: input.feedItemId,
      title: input.title || '未命名灵感',
      thought: input.thought || '',
      applyHint: input.applyHint,
      tags: input.tags || [],
      linkedTaskIds: input.linkedTaskIds || [],
      createdAt: now,
      updatedAt: now
    })
    const id = await db.inspirations.add(obj)
    obj.id = id as number
    items.value.unshift(obj)
    return id as number
  }

  async function update(id: number, patch: Partial<Inspiration>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.inspirations.update(id, next)
    const idx = items.value.findIndex(x => x.id === id)
    if (idx >= 0) items.value[idx] = { ...items.value[idx], ...next }
  }

  async function remove(id: number) {
    await db.inspirations.delete(id)
    items.value = items.value.filter(x => x.id !== id)
  }

  async function linkTask(insId: number, taskId: number) {
    const item = items.value.find(x => x.id === insId)
    if (!item) return
    const ids = item.linkedTaskIds || []
    if (!ids.includes(taskId)) ids.push(taskId)
    await update(insId, { linkedTaskIds: ids })
  }

  return { items, loaded, loadAll, add, update, remove, linkTask }
})

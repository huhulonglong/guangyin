import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { db, toPlain } from '@/db'
import type { Task, TaskCategory, TaskPriority, TaskStatus } from '@/db/schema'
import dayjs from 'dayjs'

export const useTaskStore = defineStore('tasks', () => {
  const items = ref<Task[]>([])
  const loaded = ref(false)

  async function loadAll() {
    items.value = await db.tasks.orderBy('createdAt').reverse().toArray()
    loaded.value = true
  }

  async function add(input: Partial<Task>): Promise<number> {
    const now = Date.now()
    const t: Task = toPlain({
      title: input.title || '未命名',
      note: input.note,
      category: input.category || 'work',
      tags: input.tags || [],
      priority: input.priority || 'normal',
      status: input.status || 'pending',
      scheduledAt: input.scheduledAt,
      dueAt: input.dueAt,
      repeat: input.repeat,
      encrypted: input.encrypted,
      aiScore: input.aiScore,
      linkedFeedId: input.linkedFeedId,
      createdAt: now,
      updatedAt: now
    })
    const id = await db.tasks.add(t)
    t.id = id as number
    items.value.unshift(t)
    return id as number
  }

  async function update(id: number, patch: Partial<Task>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.tasks.update(id, next)
    const idx = items.value.findIndex(x => x.id === id)
    if (idx >= 0) items.value[idx] = { ...items.value[idx], ...next }
  }

  async function complete(id: number) {
    await update(id, { status: 'done', completedAt: Date.now() })
  }

  async function uncomplete(id: number) {
    await update(id, { status: 'pending', completedAt: undefined })
  }

  async function remove(id: number) {
    await db.tasks.delete(id)
    items.value = items.value.filter(x => x.id !== id)
  }

  /** 今日待办 (含逾期未完成) */
  const todayList = computed(() => {
    const start = dayjs().startOf('day').valueOf()
    const end   = dayjs().endOf('day').valueOf()
    return items.value
      .filter(t => t.status === 'pending')
      .filter(t => {
        const d = t.scheduledAt || t.dueAt || t.createdAt
        return d <= end || (t.dueAt && t.dueAt < start)
      })
      .sort((a, b) => priorityWeight(b) - priorityWeight(a))
  })

  /** 已完成 (今日) */
  const doneTodayList = computed(() => {
    const start = dayjs().startOf('day').valueOf()
    const end = dayjs().endOf('day').valueOf()
    return items.value.filter(t => t.status === 'done' && t.completedAt && t.completedAt >= start && t.completedAt <= end)
  })

  /** 历史归档 (按月聚合) */
  const archiveByMonth = computed(() => {
    const map = new Map<string, Task[]>()
    items.value.forEach(t => {
      const key = dayjs(t.completedAt || t.createdAt).format('YYYY-MM')
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(t)
    })
    return Array.from(map.entries()).sort(([a], [b]) => (a < b ? 1 : -1))
  })

  function priorityWeight(t: Task): number {
    const w = { critical: 100, high: 70, normal: 40, low: 10 }[t.priority] || 0
    const overdue = t.dueAt && t.dueAt < Date.now() ? 50 : 0
    return w + overdue + (t.aiScore || 0) / 5
  }

  /** 关键词搜索 */
  function search(q: string): Task[] {
    const k = q.trim().toLowerCase()
    if (!k) return items.value
    return items.value.filter(t =>
      t.title.toLowerCase().includes(k) ||
      (t.note || '').toLowerCase().includes(k) ||
      t.tags.some(x => x.toLowerCase().includes(k))
    )
  }

  return {
    items, loaded, todayList, doneTodayList, archiveByMonth,
    loadAll, add, update, complete, uncomplete, remove, search
  }
})

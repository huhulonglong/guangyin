import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { db, toPlain } from '@/db'
import type { Task, TaskCategory, TaskPriority } from '@/db/schema'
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
    const task: Task = toPlain({
      title: input.title || '未命名事项',
      note: input.note,
      category: input.category || 'work',
      tags: input.tags || [],
      priority: input.priority || 'normal',
      status: input.status || 'pending',
      scheduledAt: input.scheduledAt,
      dueAt: input.dueAt,
      remindAt: input.remindAt,
      remindedAt: input.remindedAt,
      repeat: input.repeat,
      encrypted: input.encrypted,
      aiScore: input.aiScore,
      linkedFeedId: input.linkedFeedId,
      createdAt: now,
      updatedAt: now
    })
    const id = await db.tasks.add(task)
    task.id = id as number
    items.value.unshift(task)
    return id as number
  }

  async function update(id: number, patch: Partial<Task>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.tasks.update(id, next)
    const idx = items.value.findIndex(item => item.id === id)
    if (idx >= 0) {
      items.value[idx] = { ...items.value[idx], ...next }
    }
  }

  async function complete(id: number) {
    await update(id, { status: 'done', completedAt: Date.now() })
  }

  async function uncomplete(id: number) {
    await update(id, { status: 'pending', completedAt: undefined })
  }

  async function remove(id: number) {
    await db.tasks.delete(id)
    items.value = items.value.filter(item => item.id !== id)
  }

  /** 今日待办（含逾期未完成） */
  const todayList = computed(() => {
    const start = dayjs().startOf('day').valueOf()
    const end = dayjs().endOf('day').valueOf()
    return items.value
      .filter(task => task.status === 'pending')
      .filter(task => {
        const date = task.scheduledAt || task.dueAt || task.createdAt
        return date <= end || (task.dueAt && task.dueAt < start)
      })
      .sort((a, b) => priorityWeight(b) - priorityWeight(a))
  })

  /** 今日完成 */
  const doneTodayList = computed(() => {
    const start = dayjs().startOf('day').valueOf()
    const end = dayjs().endOf('day').valueOf()
    return items.value.filter(task =>
      task.status === 'done' &&
      task.completedAt &&
      task.completedAt >= start &&
      task.completedAt <= end
    )
  })

  /** 历史归档（按月聚合） */
  const archiveByMonth = computed(() => {
    const map = new Map<string, Task[]>()
    items.value.forEach(task => {
      const key = dayjs(task.completedAt || task.createdAt).format('YYYY-MM')
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(task)
    })
    return Array.from(map.entries()).sort(([a], [b]) => (a < b ? 1 : -1))
  })

  function priorityWeight(task: Task): number {
    const weight = { critical: 100, high: 70, normal: 40, low: 10 }[task.priority] || 0
    const overdue = task.dueAt && task.dueAt < Date.now() ? 50 : 0
    return weight + overdue + (task.aiScore || 0) / 5
  }

  function search(query: string): Task[] {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return items.value
    return items.value.filter(task =>
      task.title.toLowerCase().includes(keyword) ||
      (task.note || '').toLowerCase().includes(keyword) ||
      task.tags.some(tag => tag.toLowerCase().includes(keyword))
    )
  }

  return {
    items, loaded, todayList, doneTodayList, archiveByMonth,
    loadAll, add, update, complete, uncomplete, remove, search
  }
})

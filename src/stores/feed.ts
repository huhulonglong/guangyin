import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { db, toPlain } from '@/db'
import type { FeedItem, FeedCategory } from '@/db/schema'
import dayjs from 'dayjs'

export const useFeedStore = defineStore('feed', () => {
  const items = ref<FeedItem[]>([])
  const loaded = ref(false)
  const loading = ref(false)
  const error = ref('')
  const lastFetchedAt = ref(0)

  async function loadAll() {
    items.value = await db.feeds.orderBy('publishedAt').reverse().limit(500).toArray()
    loaded.value = true
  }

  /** 调用 Edge Function 抓取 + AI 加工 */
  async function refresh(force = false): Promise<void> {
    if (loading.value) return
    loading.value = true
    error.value = ''

    try {
      const settings = await db.settings.get('singleton')
      const userKeywords = (settings?.keywords || []).filter(Boolean).join(',')
      const params = new URLSearchParams()
      if (force) {
        params.set('force', '1')
        params.set('_ts', String(Date.now()))
      }
      if (userKeywords) params.set('keywords', userKeywords)

      const query = params.toString()
      const url = query ? `/api/feed?${query}` : '/api/feed'
      const response = await fetch(url, {
        method: 'GET',
        cache: force ? 'no-store' : 'default'
      })
      if (!response.ok) throw new Error(`抓取失败 (${response.status})`)

      const data = await response.json() as { items: FeedItem[]; fetchedAt: number }
      const fetched = data.items || []

      for (const item of fetched) {
        const existing = await db.feeds.get(item.id)
        if (existing) {
          await db.feeds.put(toPlain({
            ...item,
            bookmarked: existing.bookmarked,
            laterRead: existing.laterRead,
            read: existing.read,
            note: existing.note
          }))
        } else {
          await db.feeds.put(toPlain(item))
        }
      }

      lastFetchedAt.value = data.fetchedAt || Date.now()
      await db.settings.update('singleton', { lastFetchedAt: lastFetchedAt.value })
      await loadAll()
    } catch (err: any) {
      error.value = err?.message || String(err)
    } finally {
      loading.value = false
    }
  }

  async function toggleBookmark(id: string) {
    const item = await db.feeds.get(id)
    if (!item) return
    await db.feeds.update(id, { bookmarked: !item.bookmarked })
    const index = items.value.findIndex(entry => entry.id === id)
    if (index >= 0) {
      items.value[index] = { ...items.value[index], bookmarked: !item.bookmarked }
    }
  }

  async function toggleLater(id: string) {
    const item = await db.feeds.get(id)
    if (!item) return
    await db.feeds.update(id, { laterRead: !item.laterRead })
    const index = items.value.findIndex(entry => entry.id === id)
    if (index >= 0) {
      items.value[index] = { ...items.value[index], laterRead: !item.laterRead }
    }
  }

  async function markRead(id: string) {
    const item = await db.feeds.get(id)
    if (!item || item.read) return
    await db.feeds.update(id, { read: true })
    const index = items.value.findIndex(entry => entry.id === id)
    if (index >= 0) {
      items.value[index] = { ...items.value[index], read: true }
    }
  }

  /** 今日推送（近 24 小时内发布或抓取，按评分排序，取 20 条） */
  const todayList = computed(() => {
    const start = dayjs().subtract(1, 'day').valueOf()
    return items.value
      .filter(item => item.publishedAt >= start || item.fetchedAt >= start)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
  })

  const top3 = computed(() => todayList.value.slice(0, 3))
  const bookmarks = computed(() => items.value.filter(item => item.bookmarked))
  const laterList = computed(() => items.value.filter(item => item.laterRead && !item.read))

  function byCategory(category: FeedCategory) {
    return todayList.value.filter(item => item.category === category)
  }

  return {
    items, loaded, loading, error, lastFetchedAt,
    todayList, top3, bookmarks, laterList,
    loadAll, refresh, toggleBookmark, toggleLater, markRead, byCategory
  }
})

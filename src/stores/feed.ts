import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { db, toPlain } from '@/db'
import type { FeedItem, FeedCategory } from '@/db/schema'
import dayjs from 'dayjs'

export const useFeedStore = defineStore('feed', () => {
  const items = ref<FeedItem[]>([])
  const loaded = ref(false)
  const loading = ref(false)
  const error = ref<string>('')
  const lastFetchedAt = ref<number>(0)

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
      // 读用户自定义关键词拼到 query
      const settings = await db.settings.get('singleton')
      const userKws = (settings?.keywords || []).filter(Boolean).join(',')
      const params = new URLSearchParams()
      if (force) params.set('force', '1')
      if (userKws) params.set('keywords', userKws)
      const qs = params.toString()
      const url = qs ? `/api/feed?${qs}` : '/api/feed'
      const res = await fetch(url, { method: 'GET' })
      if (!res.ok) throw new Error(`抓取失败 (${res.status})`)
      const data = await res.json() as { items: FeedItem[]; fetchedAt: number }
      // 去重写入
      const fetched = data.items || []
      for (const it of fetched) {
        const exist = await db.feeds.get(it.id)
        if (exist) {
          // 保留用户操作字段
          await db.feeds.put(toPlain({
            ...it,
            bookmarked: exist.bookmarked,
            laterRead: exist.laterRead,
            read: exist.read,
            note: exist.note
          }))
        } else {
          await db.feeds.put(toPlain(it))
        }
      }
      lastFetchedAt.value = data.fetchedAt || Date.now()
      await loadAll()
    } catch (e: any) {
      error.value = e?.message || String(e)
    } finally {
      loading.value = false
    }
  }

  async function toggleBookmark(id: string) {
    const it = await db.feeds.get(id); if (!it) return
    await db.feeds.update(id, { bookmarked: !it.bookmarked })
    const i = items.value.findIndex(x => x.id === id)
    if (i >= 0) items.value[i] = { ...items.value[i], bookmarked: !it.bookmarked }
  }

  async function toggleLater(id: string) {
    const it = await db.feeds.get(id); if (!it) return
    await db.feeds.update(id, { laterRead: !it.laterRead })
    const i = items.value.findIndex(x => x.id === id)
    if (i >= 0) items.value[i] = { ...items.value[i], laterRead: !it.laterRead }
  }

  async function markRead(id: string) {
    const it = await db.feeds.get(id); if (!it || it.read) return
    await db.feeds.update(id, { read: true })
    const i = items.value.findIndex(x => x.id === id)
    if (i >= 0) items.value[i] = { ...items.value[i], read: true }
  }

  /** 今日推送 (按发布日筛 + 评分排序,取 20 条) */
  const todayList = computed(() => {
    const start = dayjs().subtract(1, 'day').valueOf()
    return items.value
      .filter(x => x.publishedAt >= start || x.fetchedAt >= start)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
  })

  /** TOP 3 推荐 */
  const top3 = computed(() => todayList.value.slice(0, 3))

  /** 收藏列表 */
  const bookmarks = computed(() => items.value.filter(x => x.bookmarked))
  const laterList = computed(() => items.value.filter(x => x.laterRead && !x.read))

  /** 按分类筛选 */
  function byCategory(cat: FeedCategory) {
    return todayList.value.filter(x => x.category === cat)
  }

  return {
    items, loaded, loading, error, lastFetchedAt,
    todayList, top3, bookmarks, laterList,
    loadAll, refresh, toggleBookmark, toggleLater, markRead, byCategory
  }
})

import { ref } from 'vue'
import quotes from '@/data/quotes.json'
import { db } from '@/db'
import { dayjs, ymd } from '@/utils/time'

export interface Quote {
  id: number
  text: string
  author?: string
  source?: string
}

const ALL = (quotes as Quote[])

/**
 * 每日箴言 · 同一天稳定返回同一句
 */
export function useDailyQuote() {
  const quote = ref<Quote>(ALL[0])

  async function pick() {
    const today = ymd()
    const rec = await db.quotes.get(today)
    if (rec) {
      quote.value = ALL.find(q => q.id === rec.quoteId) || ALL[0]
      return
    }
    // 新一天:基于日期种子 (YYYYMMDD) 取一条
    const seed = parseInt(today.replace(/-/g, ''), 10)
    const idx = seed % ALL.length
    const q = ALL[idx]
    quote.value = q
    await db.quotes.put({ date: today, quoteId: q.id })
  }

  return { quote, pick }
}

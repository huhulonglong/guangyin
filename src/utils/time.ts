import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import relativeTime from 'dayjs/plugin/relativeTime'
import isoWeek from 'dayjs/plugin/isoWeek'

dayjs.extend(relativeTime)
dayjs.extend(isoWeek)
dayjs.locale('zh-cn')

export { dayjs }

/** 时辰 (4 段制,匹配主题) */
export type Shichen = 'chen' | 'zhou' | 'mu' | 'ye'

export function currentShichen(): Shichen {
  const h = new Date().getHours()
  if (h >= 6  && h < 11) return 'chen'   // 晨
  if (h >= 11 && h < 17) return 'zhou'   // 昼
  if (h >= 17 && h < 20) return 'mu'     // 暮
  return 'ye'                            // 夜
}

export const SHICHEN_NAMES: Record<Shichen, { name: string; en: string; greeting: string }> = {
  chen: { name: '晨', en: 'DAWN',     greeting: '一日之计在晨' },
  zhou: { name: '昼', en: 'DAY',      greeting: '昼则勤事'    },
  mu:   { name: '暮', en: 'DUSK',     greeting: '暮则惜光'    },
  ye:   { name: '夜', en: 'NIGHT',    greeting: '夜阑人静'    }
}

/** 友好相对时间 */
export function fromNow(t: number) {
  return dayjs(t).fromNow()
}

export function ymd(t = Date.now()) { return dayjs(t).format('YYYY-MM-DD') }
export function hm (t = Date.now()) { return dayjs(t).format('HH:mm') }

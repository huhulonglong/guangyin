import { Lunar, Solar } from 'lunar-typescript'

export interface LunarInfo {
  /** 农历完整 "甲辰年五月初八" */
  full: string
  /** 月日 "五月初八" */
  short: string
  /** 节气 (无则空) */
  jieqi: string
  /** 干支日 */
  ganzhi: string
  /** 生肖 */
  shengxiao: string
  /** 宜 */
  yi: string[]
  /** 忌 */
  ji: string[]
}

export function getLunarInfo(d: Date = new Date()): LunarInfo {
  const solar = Solar.fromYmd(d.getFullYear(), d.getMonth() + 1, d.getDate())
  const lunar = solar.getLunar()
  return {
    full: `${lunar.getYearInGanZhi()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    short: `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    jieqi: lunar.getJieQi() || '',
    ganzhi: lunar.getDayInGanZhi(),
    shengxiao: lunar.getYearShengXiao(),
    yi: lunar.getDayYi() || [],
    ji: lunar.getDayJi() || []
  }
}

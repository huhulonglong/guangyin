import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { db, toPlain } from '@/db'
import type {
  Contest, Edition, ContestTeam, ContestMember, ContestAsset, ContestLesson,
  ContestForm, ContestLevel, EditionStatus
} from '@/db/schema'

/**
 * 竞赛 Store
 * 数据结构: Contest → Edition → Team → Member
 * 资产/经验可挂在任何层级,inheritable 字段决定能否年年继承
 */
export const useContestStore = defineStore('contests', () => {
  const contests = ref<Contest[]>([])
  const editions = ref<Edition[]>([])
  const teams    = ref<ContestTeam[]>([])
  const members  = ref<ContestMember[]>([])
  const assets   = ref<ContestAsset[]>([])
  const lessons  = ref<ContestLesson[]>([])
  const loaded   = ref(false)

  async function loadAll() {
    contests.value = await db.contests.toArray()
    editions.value = await db.editions.toArray()
    teams.value    = await db.contestTeams.toArray()
    members.value  = await db.contestMembers.toArray()
    assets.value   = await db.contestAssets.toArray()
    lessons.value  = await db.contestLessons.toArray()
    loaded.value   = true
  }

  /* ---------- Contest ---------- */
  async function addContest(input: Partial<Contest>): Promise<number> {
    const now = Date.now()
    const c: Contest = toPlain({
      name:     input.name || '未命名大赛',
      intro:    input.intro,
      homepage: input.homepage,
      form:     (input.form || 'team') as ContestForm,
      level:    (input.level || 'province') as ContestLevel,
      schedule: input.schedule,
      tags:     input.tags || [],
      hue:      input.hue ?? Math.floor(Math.random() * 8),
      createdAt: now, updatedAt: now
    })
    const id = await db.contests.add(c) as number
    c.id = id
    contests.value.unshift(c)
    return id
  }

  async function updateContest(id: number, patch: Partial<Contest>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.contests.update(id, next)
    const i = contests.value.findIndex(x => x.id === id)
    if (i >= 0) contests.value[i] = { ...contests.value[i], ...next }
  }

  async function removeContest(id: number) {
    await db.transaction('rw',
      [db.contests, db.editions, db.contestTeams, db.contestMembers,
       db.contestAssets, db.contestLessons], async () => {
        const eids = (await db.editions.where('contestId').equals(id).toArray()).map(e => e.id!)
        await db.contests.delete(id)
        await db.editions.where('contestId').equals(id).delete()
        if (eids.length) {
          await db.contestTeams.where('editionId').anyOf(eids).delete()
          await db.contestMembers.where('editionId').anyOf(eids).delete()
        }
        await db.contestAssets.where('contestId').equals(id).delete()
        await db.contestLessons.where('contestId').equals(id).delete()
      })
    contests.value = contests.value.filter(c => c.id !== id)
    editions.value = editions.value.filter(e => e.contestId !== id)
    assets.value   = assets.value.filter(a => a.contestId !== id)
    lessons.value  = lessons.value.filter(l => l.contestId !== id)
  }

  /* ---------- Edition ---------- */
  async function addEdition(contestId: number, input: Partial<Edition>): Promise<number> {
    const now = Date.now()
    const e: Edition = toPlain({
      contestId,
      year:    input.year ?? new Date().getFullYear(),
      ordinal: input.ordinal,
      status:  (input.status || 'preparing') as EditionStatus,
      milestones: input.milestones || [],
      summary: input.summary,
      awards:  input.awards,
      createdAt: now, updatedAt: now
    })
    const id = await db.editions.add(e) as number
    e.id = id
    editions.value.unshift(e)
    return id
  }

  async function updateEdition(id: number, patch: Partial<Edition>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.editions.update(id, next)
    const i = editions.value.findIndex(e => e.id === id)
    if (i >= 0) editions.value[i] = { ...editions.value[i], ...next }
  }

  async function removeEdition(id: number) {
    await db.transaction('rw',
      [db.editions, db.contestTeams, db.contestMembers, db.contestAssets, db.contestLessons],
      async () => {
        await db.editions.delete(id)
        await db.contestTeams.where('editionId').equals(id).delete()
        await db.contestMembers.where('editionId').equals(id).delete()
        await db.contestAssets.where('editionId').equals(id).modify({ editionId: undefined })
        await db.contestLessons.where('editionId').equals(id).modify({ editionId: undefined })
      })
    editions.value = editions.value.filter(e => e.id !== id)
    teams.value    = teams.value.filter(t => t.editionId !== id)
    members.value  = members.value.filter(m => m.editionId !== id)
  }

  /** 核心:基于上届一键复刻 */
  async function cloneFromLastEdition(contestId: number, newYear: number): Promise<number> {
    const lasts = editions.value.filter(e => e.contestId === contestId)
      .sort((a, b) => b.year - a.year)
    const last = lasts[0]
    if (!last) {
      // 没有上届 → 新建空届
      return await addEdition(contestId, { year: newYear })
    }
    const newId = await addEdition(contestId, {
      year: newYear,
      ordinal: '',
      status: 'preparing',
      milestones: (last.milestones || []).map(m => ({
        name: m.name,
        // 同月同日,推到新年
        at: shiftToYear(m.at, newYear),
        done: false
      }))
    })
    // 资产 + 经验:把 inheritable 的从 contest 级或 last edition 级复用过来
    // 资产已经存在(inheritable 字段标识),无需复制,view 层按需展示。
    return newId
  }

  function shiftToYear(ts: number, year: number) {
    const d = new Date(ts)
    d.setFullYear(year)
    return d.getTime()
  }

  /* ---------- Team ---------- */
  async function addTeam(editionId: number, input: Partial<ContestTeam>): Promise<number> {
    const now = Date.now()
    const t: ContestTeam = toPlain({
      editionId,
      name:  input.name || '未命名队伍',
      solo:  !!input.solo,
      stage: input.stage,
      awardLevel: input.awardLevel || 'none',
      note:  input.note,
      createdAt: now, updatedAt: now
    })
    const id = await db.contestTeams.add(t) as number
    t.id = id
    teams.value.push(t)
    return id
  }

  async function updateTeam(id: number, patch: Partial<ContestTeam>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.contestTeams.update(id, next)
    const i = teams.value.findIndex(t => t.id === id)
    if (i >= 0) teams.value[i] = { ...teams.value[i], ...next }
  }

  async function removeTeam(id: number) {
    await db.transaction('rw', db.contestTeams, db.contestMembers, async () => {
      await db.contestTeams.delete(id)
      await db.contestMembers.where('teamId').equals(id).delete()
    })
    teams.value = teams.value.filter(t => t.id !== id)
    members.value = members.value.filter(m => m.teamId !== id)
  }

  /* ---------- Member ---------- */
  async function addMember(teamId: number, editionId: number, input: Partial<ContestMember>): Promise<number> {
    const m: ContestMember = toPlain({
      teamId, editionId,
      name:      input.name || '',
      klass:     input.klass,
      studentId: input.studentId,
      contact:   input.contact,
      role:      input.role || 'member',
      createdAt: Date.now()
    })
    const id = await db.contestMembers.add(m) as number
    m.id = id
    members.value.push(m)
    return id
  }

  async function removeMember(id: number) {
    await db.contestMembers.delete(id)
    members.value = members.value.filter(m => m.id !== id)
  }

  /* ---------- Asset ---------- */
  async function addAsset(input: Partial<ContestAsset> & { contestId: number; title: string }): Promise<number> {
    const now = Date.now()
    const a: ContestAsset = toPlain({
      contestId: input.contestId,
      editionId: input.editionId,
      teamId:    input.teamId,
      title:     input.title,
      kind:      input.kind || 'link',
      url:       input.url,
      note:      input.note,
      inheritable: input.inheritable ?? true,
      tags:      input.tags || [],
      createdAt: now, updatedAt: now
    })
    const id = await db.contestAssets.add(a) as number
    a.id = id
    assets.value.unshift(a)
    return id
  }

  async function updateAsset(id: number, patch: Partial<ContestAsset>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.contestAssets.update(id, next)
    const i = assets.value.findIndex(a => a.id === id)
    if (i >= 0) assets.value[i] = { ...assets.value[i], ...next }
  }

  async function removeAsset(id: number) {
    await db.contestAssets.delete(id)
    assets.value = assets.value.filter(a => a.id !== id)
  }

  /* ---------- Lesson ---------- */
  async function addLesson(input: Partial<ContestLesson> & { contestId: number; title: string; content: string }): Promise<number> {
    const now = Date.now()
    const l: ContestLesson = toPlain({
      contestId: input.contestId,
      editionId: input.editionId,
      title:     input.title,
      content:   input.content,
      kind:      input.kind || 'tip',
      inheritable: input.inheritable ?? true,
      createdAt: now, updatedAt: now
    })
    const id = await db.contestLessons.add(l) as number
    l.id = id
    lessons.value.unshift(l)
    return id
  }

  async function removeLesson(id: number) {
    await db.contestLessons.delete(id)
    lessons.value = lessons.value.filter(l => l.id !== id)
  }

  /* ---------- 视图选择器 ---------- */
  function editionsOf(contestId: number) {
    return computed(() =>
      editions.value.filter(e => e.contestId === contestId)
        .sort((a, b) => b.year - a.year))
  }
  function teamsOf(editionId: number) {
    return computed(() => teams.value.filter(t => t.editionId === editionId))
  }
  function membersOf(teamId: number) {
    return computed(() => members.value.filter(m => m.teamId === teamId))
  }
  /** 本届可见的资产 = 本届专属 + contest 级 inheritable */
  function assetsForEdition(contestId: number, editionId: number) {
    return computed(() => assets.value.filter(a =>
      a.contestId === contestId && (a.editionId === editionId || (!a.editionId && a.inheritable))
    ))
  }
  function lessonsForEdition(contestId: number, editionId?: number) {
    return computed(() => lessons.value.filter(l =>
      l.contestId === contestId &&
      (editionId == null || l.editionId === editionId || (!l.editionId && l.inheritable))
    ))
  }

  /** 全部历届获奖统计 */
  function awardStats(contestId: number) {
    return computed(() => {
      const eds = editions.value.filter(e => e.contestId === contestId)
      const eids = eds.map(e => e.id!)
      const ts = teams.value.filter(t => eids.includes(t.editionId))
      let gold = 0, silver = 0, bronze = 0, merit = 0, total = 0
      ts.forEach(t => {
        total++
        if (t.awardLevel === 'gold') gold++
        else if (t.awardLevel === 'silver') silver++
        else if (t.awardLevel === 'bronze') bronze++
        else if (t.awardLevel === 'merit') merit++
      })
      return { gold, silver, bronze, merit, total, editions: eds.length }
    })
  }

  return {
    contests, editions, teams, members, assets, lessons, loaded,
    loadAll,
    addContest, updateContest, removeContest,
    addEdition, updateEdition, removeEdition, cloneFromLastEdition,
    addTeam, updateTeam, removeTeam,
    addMember, removeMember,
    addAsset, updateAsset, removeAsset,
    addLesson, removeLesson,
    editionsOf, teamsOf, membersOf, assetsForEdition, lessonsForEdition,
    awardStats
  }
})

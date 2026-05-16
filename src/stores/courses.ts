import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { db, toPlain } from '@/db'
import type { Course, CourseWeek } from '@/db/schema'

export const useCourseStore = defineStore('courses', () => {
  const courses = ref<Course[]>([])
  const weeks   = ref<CourseWeek[]>([])
  const loaded  = ref(false)

  async function loadAll() {
    courses.value = await db.courses.orderBy('updatedAt').reverse().toArray()
    weeks.value   = await db.courseWeeks.toArray()
    loaded.value = true
  }

  async function addCourse(input: Partial<Course>): Promise<number> {
    const now = Date.now()
    const c: Course = toPlain({
      name:         input.name || '未命名课程',
      semester:     input.semester || '',
      klass:        input.klass || '',
      hours:        input.hours,
      studentCount: input.studentCount,
      textbook:     input.textbook,
      syllabusUrl:  input.syllabusUrl,
      tags:         input.tags || [],
      hue:          input.hue ?? Math.floor(Math.random() * 8),
      status:       input.status || 'active',
      createdAt: now, updatedAt: now
    })
    const id = await db.courses.add(c)
    c.id = id as number
    courses.value.unshift(c)
    return id as number
  }

  async function updateCourse(id: number, patch: Partial<Course>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.courses.update(id, next)
    const i = courses.value.findIndex(x => x.id === id)
    if (i >= 0) courses.value[i] = { ...courses.value[i], ...next }
  }

  async function removeCourse(id: number) {
    await db.transaction('rw', db.courses, db.courseWeeks, async () => {
      await db.courses.delete(id)
      await db.courseWeeks.where('courseId').equals(id).delete()
    })
    courses.value = courses.value.filter(c => c.id !== id)
    weeks.value   = weeks.value.filter(w => w.courseId !== id)
  }

  /** 一键生成 N 周空记录 */
  async function generateWeeks(courseId: number, totalWeeks: number) {
    const existing = weeks.value.filter(w => w.courseId === courseId).map(w => w.weekNo)
    const now = Date.now()
    const toAdd: CourseWeek[] = []
    for (let i = 1; i <= totalWeeks; i++) {
      if (existing.includes(i)) continue
      toAdd.push({
        courseId, weekNo: i, topic: '',
        links: [], done: false,
        createdAt: now, updatedAt: now
      })
    }
    if (toAdd.length === 0) return 0
    await db.courseWeeks.bulkAdd(toPlain(toAdd) as any)
    // 重新拉取本课程全部周记并合并
    const fresh = await db.courseWeeks.where('courseId').equals(courseId).toArray()
    weeks.value = weeks.value.filter(w => w.courseId !== courseId).concat(fresh)
    return toAdd.length
  }

  async function updateWeek(id: number, patch: Partial<CourseWeek>) {
    const next = toPlain({ ...patch, updatedAt: Date.now() })
    await db.courseWeeks.update(id, next)
    const i = weeks.value.findIndex(w => w.id === id)
    if (i >= 0) weeks.value[i] = { ...weeks.value[i], ...next }
  }

  async function toggleWeekDone(id: number) {
    const w = weeks.value.find(x => x.id === id)
    if (!w) return
    await updateWeek(id, { done: !w.done })
  }

  function weeksOf(courseId: number) {
    return computed(() =>
      weeks.value.filter(w => w.courseId === courseId).sort((a, b) => a.weekNo - b.weekNo)
    )
  }

  const activeCourses = computed(() => courses.value.filter(c => c.status === 'active'))
  const archivedCourses = computed(() => courses.value.filter(c => c.status === 'archived'))

  return {
    courses, weeks, loaded,
    activeCourses, archivedCourses,
    loadAll, addCourse, updateCourse, removeCourse,
    generateWeeks, updateWeek, toggleWeekDone, weeksOf
  }
})

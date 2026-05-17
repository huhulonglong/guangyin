<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import { useSettingsStore } from '@/stores/settings'
import { useTaskStore } from '@/stores/tasks'
import { useFeedStore } from '@/stores/feed'
import { useInspirationStore } from '@/stores/inspiration'
import { useCourseStore } from '@/stores/courses'
import { useContestStore } from '@/stores/contests'
import { exportJSON, importJSON, exportMarkdown, exportCSV, exportICS } from '@/utils/export'
import { getStorageUsage, getTableStats, formatBytes, pruneFeedsCache, type StorageUsage, type TableStat } from '@/utils/storage'
import { db, DEFAULT_SETTINGS } from '@/db'
import { sameLooseLabel, splitListInput, toggleLooseListValue, uniqueLooseList } from '@/utils/list'

const router = useRouter()
const settings = useSettingsStore()
const tasks = useTaskStore()
const feed = useFeedStore()
const ins = useInspirationStore()
const courseS = useCourseStore()
const contestS = useContestStore()

const nickname = ref('')
const auto = ref(true)
const manual = ref<'chen' | 'zhou' | 'mu' | 'ye' | ''>('')
const fontScale = ref(1)
const feedMode = ref<'off' | 'daily'>('off')
const autoFeedTime = ref('08:00')

const focusAreas = ref<string[]>([])
const focusCustomInput = ref('')
const keywords = ref<string[]>([])
const keywordInput = ref('')

const FOCUS_OPTIONS = ['AI教育应用', '课程改革', '数字化教学', '大模型应用', '计算机教学', '高校政策', '教学评估', '学生发展']
const fileInput = ref<HTMLInputElement>()

watch(() => settings.loaded, loaded => {
  if (loaded) hydrate()
}, { immediate: true })

function hydrate() {
  const data = settings.data
  nickname.value = data.nickname
  auto.value = data.autoTheme
  manual.value = data.manualTheme || ''
  fontScale.value = data.fontScale || 1
  focusAreas.value = uniqueLooseList(data.focusAreas || [])
  keywords.value = uniqueLooseList(data.keywords || [])
  feedMode.value = data.autoFeedSchedule === 'daily' || data.autoFeedSchedule === 'daily8' ? 'daily' : 'off'
  autoFeedTime.value = data.autoFeedSchedule === 'daily8' ? '08:00' : (data.autoFeedTime || '08:00')
}

const customFocusAreas = computed(() =>
  focusAreas.value.filter(item => !FOCUS_OPTIONS.some(option => sameLooseLabel(option, item)))
)

async function saveBasic() {
  await settings.update({
    nickname: nickname.value.trim() || '老师',
    autoTheme: auto.value,
    manualTheme: auto.value ? undefined : (manual.value || 'zhou'),
    fontScale: fontScale.value,
    focusAreas: uniqueLooseList(focusAreas.value),
    keywords: uniqueLooseList(keywords.value),
    autoFeedSchedule: feedMode.value,
    autoFeedTime: autoFeedTime.value
  })
  flash('已保存')
}

function toggleFocus(name: string) {
  focusAreas.value = toggleLooseListValue(focusAreas.value, name)
}

function addCustomFocus() {
  const values = splitListInput(focusCustomInput.value)
  if (!values.length) return
  focusAreas.value = uniqueLooseList([...focusAreas.value, ...values])
  focusCustomInput.value = ''
}

function removeFocus(name: string) {
  focusAreas.value = focusAreas.value.filter(item => !sameLooseLabel(item, name))
}

function addKeywords() {
  const values = splitListInput(keywordInput.value)
  if (!values.length) return
  keywords.value = uniqueLooseList([...keywords.value, ...values]).slice(0, 30)
  keywordInput.value = ''
}

function removeKeyword(name: string) {
  keywords.value = keywords.value.filter(item => !sameLooseLabel(item, name))
}

const pinInput = ref('')
const pinConfirm = ref('')

async function setPinHandler() {
  if (pinInput.value !== pinConfirm.value) {
    alert('两次输入不一致')
    return
  }
  if (pinInput.value && pinInput.value.length < 4) {
    alert('PIN 至少 4 位')
    return
  }
  await settings.setPin(pinInput.value)
  pinInput.value = ''
  pinConfirm.value = ''
  flash(settings.hasPin ? 'PIN 已设置' : 'PIN 已清除')
}

async function doExport(kind: 'json' | 'md' | 'csv' | 'ics') {
  try {
    if (kind === 'json') await exportJSON({ stripPrivate: false })
    if (kind === 'md') await exportMarkdown()
    if (kind === 'csv') await exportCSV()
    if (kind === 'ics') await exportICS()
    flash('已导出')
  } catch (error: any) {
    alert('导出失败：' + (error?.message || error))
  }
}

function pickImport() {
  fileInput.value?.click()
}

async function handleFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (!confirm('导入会合并到现有数据，确认继续吗？')) return

  try {
    const result = await importJSON(file)
    await Promise.all([tasks.loadAll(), feed.loadAll(), ins.loadAll()])
    alert(`已导入 任务 ${result.tasks} / 灵感 ${result.inspirations} / 速递 ${result.feeds}`)
  } catch (error: any) {
    alert('导入失败：' + (error?.message || error))
  } finally {
    if (fileInput.value) fileInput.value.value = ''
  }
}

async function clearAll() {
  if (!confirm('将清空全部本地数据，无法恢复。确认继续吗？')) return
  if (!confirm('再确认一次：真的要清除全部吗？')) return

  await db.transaction(
    'rw',
    [
      db.tasks, db.feeds, db.inspirations, db.quotes, db.settings,
      db.courses, db.courseWeeks,
      db.contests, db.editions, db.contestTeams, db.contestMembers, db.contestAssets, db.contestLessons
    ],
    async () => {
      await Promise.all([
        db.tasks.clear(),
        db.feeds.clear(),
        db.inspirations.clear(),
        db.quotes.clear(),
        db.settings.clear(),
        db.courses.clear(),
        db.courseWeeks.clear(),
        db.contests.clear(),
        db.editions.clear(),
        db.contestTeams.clear(),
        db.contestMembers.clear(),
        db.contestAssets.clear(),
        db.contestLessons.clear()
      ])
      await db.settings.put(DEFAULT_SETTINGS)
    }
  )

  await Promise.all([
    settings.load(),
    tasks.loadAll(),
    feed.loadAll(),
    ins.loadAll(),
    courseS.loadAll(),
    contestS.loadAll()
  ])
  hydrate()
  flash('已清空并恢复默认设置')
  router.replace('/onboarding')
}

const usage = ref<StorageUsage>({ used: 0, quota: 0, ratio: 0, warn: false, supported: false })
const tableStats = ref<TableStat[]>([])
const showStats = ref(false)

async function refreshUsage() {
  usage.value = await getStorageUsage()
  tableStats.value = await getTableStats()
}

async function pruneFeeds() {
  const removed = await pruneFeedsCache()
  await refreshUsage()
  flash(`已清理 ${removed} 条速递缓存`)
}

const flashMsg = ref('')
function flash(message: string) {
  flashMsg.value = message
  setTimeout(() => {
    flashMsg.value = ''
  }, 1600)
}

function goReview() { router.push('/review') }
function goStats() { router.push('/stats') }
function goTeaching() { router.push('/teaching') }
function goInsp() { router.push('/inspiration') }
function reOnboard() { router.push('/onboarding') }

onMounted(() => {
  if (!settings.loaded) settings.load().then(hydrate)
  refreshUsage()
})
</script>

<template>
  <div class="page-settings">
    <AppHeader eyebrow="ME" title="我的" english="Self" caption="所有所爱，皆从此处定下节律。" />

    <main class="container">
      <section class="block">
        <h3 class="block-h">称呼</h3>
        <input v-model="nickname" class="ipt" placeholder="请输入你的名字 / 称呼" />
      </section>

      <section class="block">
        <h3 class="block-h">关注方向</h3>
        <p class="text-mute hint">会影响「智教速递」的推荐排序。现在支持真正的一键加减。</p>
        <div class="chip-row">
          <button
            v-for="focus in FOCUS_OPTIONS"
            :key="focus"
            :class="['chip', focusAreas.some(item => sameLooseLabel(item, focus)) && 'on']"
            @click="toggleFocus(focus)"
          >
            {{ focus }}
          </button>
        </div>

        <div v-if="customFocusAreas.length" class="picked-row">
          <span v-for="focus in customFocusAreas" :key="focus" class="kw-chip">
            <span>{{ focus }}</span>
            <button @click="removeFocus(focus)">×</button>
          </span>
        </div>

        <div class="add-row">
          <input
            v-model="focusCustomInput"
            class="ipt"
            placeholder="自定义关注方向，用逗号或换行分隔"
            @keyup.enter="addCustomFocus"
          />
          <button class="btn btn--ghost btn--sm" @click="addCustomFocus">添加</button>
        </div>
      </section>

      <section class="block">
        <h3 class="block-h">关键词订阅</h3>
        <p class="text-mute hint">命中关键词的速递会被优先收录并置顶。</p>

        <div v-if="keywords.length" class="picked-row">
          <span v-for="keyword in keywords" :key="keyword" class="kw-chip">
            <span>{{ keyword }}</span>
            <button @click="removeKeyword(keyword)">×</button>
          </span>
        </div>

        <div class="add-row">
          <input
            v-model="keywordInput"
            class="ipt"
            placeholder="如：Agent，学习通，大模型部署"
            @keyup.enter="addKeywords"
          />
          <button class="btn btn--ghost btn--sm" @click="addKeywords">添加</button>
        </div>
      </section>

      <section class="block">
        <h3 class="block-h">智教速递自动推送</h3>
        <p class="text-mute hint">PWA 提醒时刻已移除。现在只保留这套真正生效的自动抓取设置。</p>
        <div class="mode-seg">
          <button class="seg-chip" :class="{ on: feedMode === 'daily' }" @click="feedMode = 'daily'">每日自动</button>
          <button class="seg-chip" :class="{ on: feedMode === 'off' }" @click="feedMode = 'off'">默认不推送</button>
        </div>
        <div v-if="feedMode === 'daily'" class="row gap-4 wrap" style="margin-top: var(--sp-3)">
          <label class="time-pick">
            <span class="tp-lab">推送时刻</span>
            <input type="time" v-model="autoFeedTime" />
          </label>
          <span class="text-mute" style="font-size:12px; align-self:center;">若错过该时刻，下次打开应用会补抓一次。</span>
        </div>
      </section>

      <section class="block">
        <h3 class="block-h">时景主题</h3>
        <label class="switch">
          <input type="checkbox" v-model="auto" />
          <span class="sw-lab">随时辰自动切换</span>
        </label>
        <div v-if="!auto" class="theme-row">
          <button
            v-for="theme in (['chen','zhou','mu','ye'] as const)"
            :key="theme"
            :class="['t-btn', manual === theme && 'on']"
            @click="manual = theme"
          >
            {{ ({ chen:'晨', zhou:'昼', mu:'暮', ye:'夜' } as Record<string, string>)[theme] }}
          </button>
        </div>
      </section>

      <section class="block">
        <h3 class="block-h">字号</h3>
        <div class="row gap-3">
          <button class="pill" :class="{ on: fontScale === 0.92 }" @click="fontScale = 0.92">小</button>
          <button class="pill" :class="{ on: fontScale === 1 }" @click="fontScale = 1">中</button>
          <button class="pill" :class="{ on: fontScale === 1.08 }" @click="fontScale = 1.08">大</button>
          <button class="pill" :class="{ on: fontScale === 1.18 }" @click="fontScale = 1.18">特大</button>
        </div>
      </section>

      <section class="block">
        <h3 class="block-h">隐私 PIN</h3>
        <p class="text-mute hint">设置后，私密事务需要 PIN 才能查看。留空并提交即可清除。</p>
        <div class="row gap-3 wrap">
          <input v-model="pinInput" type="password" inputmode="numeric" class="ipt ipt-sm" placeholder="新 PIN" maxlength="8" />
          <input v-model="pinConfirm" type="password" inputmode="numeric" class="ipt ipt-sm" placeholder="确认 PIN" maxlength="8" />
          <button class="btn btn--sm btn--ghost" @click="setPinHandler">{{ settings.hasPin ? '更新' : '设置' }}</button>
        </div>
      </section>

      <button class="btn btn--accent" style="width:100%; margin: var(--sp-5) 0;" @click="saveBasic">保存基础设置</button>

      <section class="block">
        <h3 class="block-h">数据保险箱</h3>
        <p class="text-mute hint">本地优先。建议定期导出 JSON 备份。</p>
        <div class="data-row">
          <button class="data-btn" @click="doExport('json')"><span class="db-h serif">JSON</span><span class="db-d">完整备份</span></button>
          <button class="data-btn" @click="doExport('md')"><span class="db-h serif">Markdown</span><span class="db-d">事务归档</span></button>
          <button class="data-btn" @click="doExport('csv')"><span class="db-h serif">CSV</span><span class="db-d">表格分析</span></button>
          <button class="data-btn" @click="doExport('ics')"><span class="db-h serif">ICS</span><span class="db-d">日历订阅</span></button>
        </div>
        <div class="row gap-3 wrap" style="margin-top: var(--sp-4)">
          <button class="btn btn--ghost btn--sm" @click="pickImport">导入备份</button>
          <input ref="fileInput" type="file" accept="application/json,.json" style="display:none" @change="handleFile" />
        </div>
      </section>

      <section class="block">
        <h3 class="block-h">更多</h3>
        <div class="more-list">
          <button class="more-row" @click="goTeaching"><span class="m-l">教研 · 课程与竞赛</span><span class="m-r">›</span></button>
          <button class="more-row" @click="goInsp"><span class="m-l">灵感库 · 摘录与手记</span><span class="m-r">›</span></button>
          <button class="more-row" @click="goReview"><span class="m-l">回顾 · 周月年</span><span class="m-r">›</span></button>
          <button class="more-row" @click="goStats"><span class="m-l">光阴年轮 · 365 日热力</span><span class="m-r">›</span></button>
          <button class="more-row" @click="reOnboard"><span class="m-l">重新观看引导</span><span class="m-r">›</span></button>
        </div>
      </section>

      <section class="block">
        <h3 class="block-h">本地存储</h3>
        <p class="text-mute hint">所有数据保存在当前浏览器。文本记录十年无虞，附件仍建议放云盘后贴链接。</p>
        <div v-if="usage.supported" class="storage-bar">
          <div class="sb-line">
            <span class="sb-l">已用</span>
            <span class="sb-r">{{ formatBytes(usage.used) }} / {{ formatBytes(usage.quota) }}</span>
          </div>
          <div class="sb-track">
            <div class="sb-fill" :class="{ warn: usage.warn }" :style="`width:${Math.max(2, usage.ratio * 100)}%`"></div>
          </div>
          <p v-if="usage.warn" class="sb-warn">已超 200MB 或占满 80%，建议清理速递缓存或导出归档。</p>
          <p v-else class="sb-tip">{{ (usage.ratio * 100).toFixed(2) }}% · 节制稳健</p>
        </div>
        <p v-else class="text-mute hint">当前浏览器不支持容量查询。</p>

        <button class="btn btn--ghost btn--sm" @click="showStats = !showStats">
          {{ showStats ? '收起' : '查看' }}各表条目数
        </button>
        <div v-if="showStats" class="stats-grid">
          <div v-for="item in tableStats" :key="item.name" class="st-cell">
            <div class="st-name">{{ item.name }}</div>
            <div class="st-rows">{{ item.rows }}</div>
          </div>
        </div>

        <div class="row gap-3 wrap" style="margin-top: var(--sp-3)">
          <button class="btn btn--ghost btn--sm" @click="pruneFeeds">清理速递缓存</button>
          <button class="btn btn--ghost btn--sm" @click="refreshUsage">刷新</button>
        </div>
      </section>

      <section class="block danger">
        <h3 class="block-h">清除本地数据</h3>
        <p class="text-mute hint">这次会连课程、竞赛和设置一起重置。建议先导出 JSON。</p>
        <button class="btn btn--ghost danger-btn" @click="clearAll">清空全部</button>
      </section>

      <footer class="foot">
        <span class="serif">光阴 · v1.0</span>
        <span class="dot-cinnabar"></span>
        <span class="text-mute">本地优先 · 不上云</span>
      </footer>
    </main>

    <transition name="route-fade">
      <div v-if="flashMsg" class="flash">{{ flashMsg }}</div>
    </transition>
  </div>
</template>

<style scoped>
.block { margin: var(--sp-7) 0; }
.block-h {
  font-family: var(--font-serif); font-size: 18px;
  margin: 0 0 var(--sp-3); position: relative; padding-left: 14px;
}
.block-h::before {
  content: ''; position: absolute; left: 0; top: 8px;
  width: 4px; height: 16px; background: var(--accent); border-radius: 1px;
}
.hint { margin: -2px 0 var(--sp-3); }
.ipt {
  width: 100%; height: 44px; padding: 0 12px;
  border: 1px solid var(--border); border-radius: var(--radius-sm);
  font-size: 14px; background: var(--surface);
}
.ipt:focus { border-color: var(--text-1); }
.ipt-sm { height: 38px; flex: 1; min-width: 110px; }

.chip-row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  height: 30px; padding: 0 12px; border-radius: 999px;
  border: 1px solid var(--border); font-size: 13px;
  font-family: var(--font-serif); color: var(--text-2); background: var(--surface);
}
.chip.on { background: var(--text-1); color: var(--surface); border-color: var(--text-1); }

.picked-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: var(--sp-3);
}
.kw-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 4px 4px 12px;
  background: color-mix(in srgb, var(--accent) 12%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  border-radius: 999px;
  font-size: 13px; color: var(--text-1);
  font-family: var(--font-serif); letter-spacing: .04em;
}
.kw-chip button {
  width: 20px; height: 20px; border-radius: 50%;
  background: rgba(0,0,0,.06); border: none;
  color: var(--text-2); cursor: pointer; font-size: 13px;
  display: inline-flex; align-items: center; justify-content: center;
}
.kw-chip button:hover { background: var(--accent); color: #fff; }

.add-row {
  display: flex;
  gap: 10px;
  margin-top: var(--sp-3);
  align-items: center;
}

.time-pick {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 0 14px; height: 40px;
  border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface);
}
.time-pick input { font-size: 14px; }
.tp-lab { font-family: var(--font-serif); color: var(--text-2); }

.switch { display: inline-flex; align-items: center; gap: 8px; }
.switch input { width: 16px; height: 16px; }
.sw-lab { font-size: 14px; color: var(--text-2); }
.theme-row { display: flex; gap: 8px; margin-top: var(--sp-3); flex-wrap: wrap; }
.t-btn {
  width: 56px; height: 56px; border: 1px solid var(--border);
  border-radius: var(--radius-sm); font-family: var(--font-serif); font-size: 18px;
  background: var(--surface);
}
.t-btn.on { border-color: var(--accent); color: var(--accent); }

.pill { height: 32px; padding: 0 14px; border: 1px solid var(--border); border-radius: 999px; font-size: 13px; }
.pill.on { background: var(--text-1); color: var(--surface); border-color: var(--text-1); }

.mode-seg {
  display: inline-flex;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  padding: 2px;
  gap: 2px;
}
.seg-chip {
  padding: 5px 16px;
  font-size: 13px;
  font-family: var(--font-serif);
  letter-spacing: .08em;
  background: transparent;
  border: none;
  border-radius: 999px;
  color: var(--text-2);
  cursor: pointer;
  transition: all .15s var(--ease-out);
}
.seg-chip:hover { color: var(--text-1); }
.seg-chip.on {
  background: var(--accent);
  color: #fff;
  box-shadow: 0 1px 3px rgba(168,71,52,.22);
}

.data-row { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--sp-2); }
@media (min-width: 540px) { .data-row { grid-template-columns: repeat(4, 1fr); } }
.data-btn {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px;
  padding: var(--sp-4); border: 1px solid var(--border);
  border-radius: var(--radius-md); background: var(--surface);
  text-align: left; transition: border-color .2s var(--ease-out);
}
.data-btn:hover { border-color: var(--text-1); }
.db-h { font-size: 16px; color: var(--text-1); }
.db-d { font-size: 11px; color: var(--text-3); letter-spacing: .15em; }

.more-list {
  border: 1px solid var(--border); border-radius: var(--radius-md);
  overflow: hidden; background: var(--surface);
}
.more-row {
  display: flex; align-items: center; justify-content: space-between;
  width: 100%; padding: var(--sp-4) var(--sp-5);
  border-bottom: 1px solid var(--border); font-size: 14px; text-align: left;
}
.more-row:last-child { border-bottom: 0; }
.m-r { color: var(--text-3); font-size: 18px; }

.danger .danger-btn {
  color: var(--accent);
  border-color: color-mix(in srgb, var(--accent) 35%, var(--border));
}

.foot {
  display: flex; align-items: center; justify-content: center; gap: 4px;
  padding: var(--sp-7) 0 var(--sp-8);
  font-size: 12px; color: var(--text-3); letter-spacing: .15em;
}

.storage-bar { margin: var(--sp-3) 0; }
.sb-line {
  display: flex; justify-content: space-between;
  font-size: 12px; color: var(--text-3); letter-spacing: .12em;
  margin-bottom: 6px;
}
.sb-l { font-family: var(--font-serif); }
.sb-r { font-variant-numeric: tabular-nums; color: var(--text-2); }
.sb-track {
  height: 6px; background: var(--border-soft);
  border-radius: 3px; overflow: hidden;
}
.sb-fill {
  height: 100%; background: var(--accent);
  transition: width var(--dur-2) var(--ease-out);
}
.sb-fill.warn { background: #dc2626; }
.sb-warn { margin: 6px 0 0; font-size: 12px; color: #dc2626; }
.sb-tip  { margin: 6px 0 0; font-size: 12px; color: var(--text-3); letter-spacing: .12em; }

.stats-grid {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
  margin: var(--sp-3) 0;
}
.st-cell {
  background: var(--bg); border: 1px solid var(--border-soft);
  border-radius: var(--radius-1); padding: 8px;
  text-align: center;
}
.st-name { font-size: 11px; color: var(--text-3); letter-spacing: .12em; }
.st-rows { font-family: var(--font-serif); font-size: 16px; color: var(--text-1); margin-top: 2px; font-variant-numeric: tabular-nums; }

.flash {
  position: fixed; bottom: calc(120px + var(--safe-bottom));
  left: 50%; transform: translateX(-50%);
  padding: 8px 18px; background: var(--text-1); color: var(--surface);
  font-size: 13px; border-radius: 999px;
  box-shadow: var(--shadow-2); z-index: 200;
}

@media (max-width: 640px) {
  .add-row {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>

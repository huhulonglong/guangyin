<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import FeedCard from '@/components/FeedCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useFeedStore } from '@/stores/feed'
import { useInspirationStore } from '@/stores/inspiration'
import { useSettingsStore } from '@/stores/settings'
import type { FeedCategory } from '@/db/schema'

const router   = useRouter()
const feed     = useFeedStore()
const ins      = useInspirationStore()
const settings = useSettingsStore()

type Tab = 'all' | FeedCategory | 'bookmarks' | 'later'
const tab = ref<Tab>('all')
const search = ref('')

const tabs: { v: Tab; l: string }[] = [
  { v: 'all',       l: '全部' },
  { v: 'policy',    l: '政策' },
  { v: 'case',      l: '案例' },
  { v: 'tool',      l: '工具' },
  { v: 'research',  l: '研究' },
  { v: 'opinion',   l: '观点' },
  { v: 'bookmarks', l: '收藏' },
  { v: 'later',     l: '稍后读' }
]

/* ============ 推送策略 (SSOT 同步 Today 页) ============ */
const feedMode = computed<'off' | 'daily'>(() => {
  const s = settings.data.autoFeedSchedule
  return (s === 'daily' || s === 'daily8') ? 'daily' : 'off'
})
const autoFeedTime = computed(() => {
  if (settings.data.autoFeedSchedule === 'daily8') return '08:00'
  return settings.data.autoFeedTime || '08:00'
})
async function setFeedMode(mode: 'off' | 'daily') {
  await settings.update({ autoFeedSchedule: mode })
}

/* ============ 关键词订阅 (SSOT · 读写都走 settings store) ============ */
const kwOpen = ref(false)
const userKeywords = computed<string[]>(() => settings.data.keywords || [])
const kwInput = ref('')

async function persistKeywords(arr: string[]) {
  await settings.update({ keywords: arr.slice(0, 30) })
}
async function addKeyword() {
  const arr = kwInput.value.split(/[,，\s]+/).map(s => s.trim()).filter(Boolean)
  if (!arr.length) return
  const next = Array.from(new Set([...userKeywords.value, ...arr])).slice(0, 30)
  kwInput.value = ''
  await persistKeywords(next)
}
async function removeKeyword(k: string) {
  const next = userKeywords.value.filter(x => x !== k)
  await persistKeywords(next)
}
async function applyAndRefresh() {
  kwOpen.value = false
  await feed.refresh(true)
}

/** 命中条数 */
const matchedCount = computed(() =>
  feed.todayList.filter(x => x.matchedKeywords && x.matchedKeywords.length).length
)

const PRESET = [
  // 教研默认推荐
  'AI教育','大模型课','智慧课堂','双师课堂','虚拟仿真','慕课','课程改革','学习通','超星','大唐杯',
  // 你的私人兴趣 (由互动对话得出)
  'ChatGPT','Claude','Gemini','OpenAI','中美科技','地缘政治','半导体',
  '网络安全','渗透测试','数学建模','高教社杯',
  '智慧课程','一流课程','准爸爸','育儿','孕期','家庭教育'
]

// 互动话话得出的个人兴趣包 · 一键导入 (16 个)
const MY_INTEREST = [
  'ChatGPT','Claude','Gemini','OpenAI','中美科技','地缘政治','半导体',
  '网络安全','渗透测试','数学建模','高教社杯',
  '智慧课程','一流课程',
  '准爸爸','育儿','孕期'
]
const showPreset = ref(false)
async function importMyInterest() {
  const next = Array.from(new Set([...userKeywords.value, ...MY_INTEREST])).slice(0, 30)
  await persistKeywords(next)
}
async function tapPreset(p: string) {
  if (userKeywords.value.includes(p)) return
  const next = [...userKeywords.value, p].slice(0, 30)
  await persistKeywords(next)
}

/* ============ 兴趣探索向导 (4 步) ============ */
const quizMode = ref(false)
const quizStep = ref(0)
const quizAnswers = ref<{ q1: string[]; q2: string[]; q3: string[]; q4: string }>({
  q1: [], q2: [], q3: [], q4: ''
})
const quizResult = ref<string[]>([])

const QUIZ_Q1 = ['科技产品','商业财经','行业政策','心理与成长','学术前沿','教育创新','数字工具','文学艺术','设计美学','健康运动','父母掌控','技术伦理']
const QUIZ_Q2 = ['大模型应用','多模态','智能体Agent','Prompt工程','开源模型','AI编程','AI商业化','AI伦理与政策','具身智能','微调部署']
const QUIZ_Q3 = ['教学法创新','数字化平台','课程改革','学生评价','高校政策','职业教育','学术科研','教师发展','AI+学科融合','思政与课程价值']

// 映射表: 每个选项 → 具体推荐关键词 (深入 1-2 层)
const Q_MAP: Record<string, string[]> = {
  // Q1
  '科技产品': ['新品发布','智能硬件','芯片','消费电子'],
  '商业财经': ['创业融资','财报','IPO','AI商业化'],
  '行业政策': ['监管','合规','行业规划'],
  '心理与成长': ['认知科学','元认知','心理学','自律'],
  '学术前沿': ['顶会','论文解读','研究突破','arXiv','NeurIPS'],
  '教育创新': ['翻转课堂','PBL','项目式学习','探究式'],
  '数字工具': ['Notion','Obsidian','生产力工具','笔记软件'],
  '文学艺术': ['诗歌','文学评论','艺术史'],
  '设计美学': ['UI设计','排版','中式美学'],
  '健康运动': ['运动科学','睡眠','冥想'],
  '父母掌控': ['家庭教育','亲子沟通','青少年心理'],
  '技术伦理': ['AI伦理','数据隐私','技术反思'],
  // Q2
  '大模型应用': ['大模型应用','行业落地','大模型部署'],
  '多模态': ['多模态','视频生成','语音','图文'],
  '智能体Agent': ['Agent','智能体','工作流','工具调用'],
  'Prompt工程': ['Prompt','提示词工程','提示词'],
  '开源模型': ['开源大模型','Hugging Face','Llama','Qwen'],
  'AI编程': ['Cursor','Copilot','Devin','AI编程','辅助编程'],
  'AI商业化': ['AI创业','AI落地','降本增效'],
  'AI伦理与政策': ['AI监管','AI伦理','数据隐私'],
  '具身智能': ['具身智能','机器人','世界模型'],
  '微调部署': ['微调','LoRA','本地部署','推理优化'],
  // Q3
  '教学法创新': ['翻转课堂','PBL','项目式','混合式教学'],
  '数字化平台': ['学习通','雨课堂','SPOC','智慧教室','超星'],
  '课程改革': ['课程改革','一流课程','课程思政'],
  '学生评价': ['增值评价','过程评价','学情分析'],
  '高校政策': ['教育部','双一流','本科评估','专业认证'],
  '职业教育': ['职教','产教融合','校企合作'],
  '学术科研': ['arXiv','论文','科研','基金','顶会'],
  '教师发展': ['教师发展','名师','教学能力','教学竞赛'],
  'AI+学科融合': ['AI+教学','AI助教','AI数学','AI写作'],
  '思政与课程价值': ['课程思政','价值观','意识形态']
}

function startQuiz() {
  quizMode.value = true
  quizStep.value = 0
  quizAnswers.value = { q1: [], q2: [], q3: [], q4: '' }
  quizResult.value = []
}
function cancelQuiz() { quizMode.value = false }
function toggleQ(key: 'q1' | 'q2' | 'q3', val: string) {
  const arr = quizAnswers.value[key]
  const i = arr.indexOf(val)
  if (i >= 0) arr.splice(i, 1)
  else arr.push(val)
}
function quizNext() { quizStep.value++ }
function quizPrev() { if (quizStep.value > 0) quizStep.value-- }
function finishQuiz() {
  const set = new Set<string>()
  for (const a of [...quizAnswers.value.q1, ...quizAnswers.value.q2, ...quizAnswers.value.q3]) {
    for (const k of (Q_MAP[a] || [])) set.add(k)
  }
  for (const k of quizAnswers.value.q4.split(/[,，\s]+/)) {
    if (k.trim()) set.add(k.trim())
  }
  quizResult.value = Array.from(set).slice(0, 16)
  quizStep.value = 4
}
function toggleResultPick(k: string) {
  const i = quizResult.value.indexOf(k)
  if (i >= 0) quizResult.value.splice(i, 1)
  else quizResult.value.push(k)
}
async function acceptQuizResult() {
  const next = Array.from(new Set([...userKeywords.value, ...quizResult.value])).slice(0, 30)
  await persistKeywords(next)
  quizMode.value = false
}

/* ============ 列表过滤 ============ */
const list = computed(() => {
  let arr = feed.todayList
  if (tab.value === 'bookmarks') arr = feed.bookmarks
  else if (tab.value === 'later') arr = feed.laterList
  else if (tab.value !== 'all') arr = feed.todayList.filter(x => x.category === tab.value)
  const q = search.value.trim().toLowerCase()
  if (!q) return arr
  return arr.filter(x =>
    x.title.toLowerCase().includes(q) ||
    (x.summary || '').toLowerCase().includes(q) ||
    x.tags?.some(t => t.toLowerCase().includes(q))
  )
})

async function onInspire(id: string) {
  const it = feed.items.find(x => x.id === id)
  if (!it) return
  await ins.add({
    source: 'feed', feedItemId: id,
    title: it.title, thought: '',
    tags: it.tags || []
  })
  alert('已存入灵感库 ✦')
}

function onOpen(id: string) { router.push(`/feed/${id}`) }
</script>

<template>
  <div class="page-feed">
    <AppHeader eyebrow="DAILY INSIGHTS · AI × HIGHER EDUCATION"
               title="智教速递"
               english="DAILY"
               caption="每日 20 条 AI 精选 · 由你主导优先级" />

    <div class="container">
      <div class="ctrls row gap-3 between">
        <input v-model="search" class="search" placeholder="检索标题、摘要、标签…" />
        <button class="btn-icon" @click="kwOpen = !kwOpen" :class="{ on: kwOpen }" title="我的关键词">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path d="M7 7h10M7 12h10M7 17h6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <circle cx="19" cy="17" r="2.5" fill="none" stroke="currentColor" stroke-width="1.4"/>
          </svg>
          <span class="badge" v-if="userKeywords.length">{{ userKeywords.length }}</span>
        </button>
        <button class="btn btn--sm btn--ghost"
                :disabled="feed.loading" @click="feed.refresh(true)">
          {{ feed.loading ? '抓取中…' : '立即推送' }}
        </button>
      </div>

      <!-- 推送策略 (与首页同步 · 单行紧凑) -->
      <div class="feed-mode-strip">
        <span class="meta-label">自动</span>
        <div class="mode-seg">
          <button class="seg-chip" :class="{ on: feedMode === 'daily' }"
                  @click="setFeedMode('daily')">每日 {{ autoFeedTime }}</button>
          <button class="seg-chip" :class="{ on: feedMode === 'off' }"
                  @click="setFeedMode('off')">关闭</button>
        </div>
        <button class="meta-link ml-auto" @click="router.push('/me')" title="到「我的」修改推送时刻">改时间</button>
      </div>

      <!-- ★ 关键词订阅抽屉 ★ -->
      <transition name="kwdrawer">
        <section v-if="kwOpen" class="kw-drawer">
          <div class="kw-head">
            <div>
              <div class="kw-title">关键词订阅</div>
              <div class="kw-sub">命中即收 · 自动置顶 · 不被通用过滤拦截</div>
            </div>
            <button class="x" @click="kwOpen = false">×</button>
          </div>

          <!-- 正常态 -->
          <template v-if="!quizMode">
            <div class="kw-input-row">
              <input v-model="kwInput"
                     placeholder="如:AI+教育大会  学习通新功能  数字化教学心得"
                     @keyup.enter="addKeyword" />
              <button class="kw-add" @click="addKeyword" :disabled="!kwInput.trim()">＋</button>
            </div>

            <div class="kw-chips" v-if="userKeywords.length">
              <span v-for="k in userKeywords" :key="k" class="kw-chip">
                <span>{{ k }}</span>
                <button @click="removeKeyword(k)">×</button>
              </span>
            </div>
            <div v-else class="kw-empty">尚无关键词 · 试试下方三个快捷动作</div>

            <!-- 快捷动作行 -->
            <div class="kw-quick-row">
              <button class="qbtn primary" @click="importMyInterest">
                导入我的 16 词
              </button>
              <button class="qbtn ghost" @click="startQuiz">AI 探索</button>
              <button class="qbtn ghost" @click="showPreset = !showPreset">
                推荐 {{ showPreset ? '↑' : '↓' }}
              </button>
            </div>

            <!-- 推荐 chips · 默认折叠 -->
            <transition name="fade">
              <div v-if="showPreset" class="kw-preset">
                <button v-for="p in PRESET" :key="p"
                        class="kw-pre-chip"
                        :class="{ on: userKeywords.includes(p) }"
                        @click="tapPreset(p)">{{ p }}</button>
              </div>
            </transition>

            <div class="kw-actions">
              <span class="kw-stat" v-if="matchedCount">本次命中 <b>{{ matchedCount }}</b> 条已置顶</span>
              <span class="kw-stat dim" v-else>下次刷新会按你的关键词收录并置顶</span>
              <button class="kw-apply" @click="applyAndRefresh" :disabled="feed.loading">
                {{ feed.loading ? '抓取中…' : '应用并刷新' }}
              </button>
            </div>
          </template>

          <!-- 兴趣探索向导态 -->
          <template v-else>
            <div class="quiz-progress">
              <span>第 {{ Math.min(quizStep + 1, 4) }} / 4 步</span>
              <span class="quiz-dots">
                <i v-for="i in 4" :key="i" :class="{ on: quizStep >= i - 1, done: quizStep > i - 1 || quizStep === 4 }"></i>
              </span>
            </div>

            <div v-if="quizStep === 0" class="quiz-step">
              <h4>你除了 AI+教育,最近常关心哪些领域?</h4>
              <p class="quiz-hint">多选 · 选 2-4 项最佳</p>
              <div class="quiz-chips">
                <button v-for="o in QUIZ_Q1" :key="o"
                        :class="['qchip', { on: quizAnswers.q1.includes(o) }]"
                        @click="toggleQ('q1', o)">{{ o }}</button>
              </div>
            </div>

            <div v-else-if="quizStep === 1" class="quiz-step">
              <h4>在 AI 领域,你最想跟进哪个方向?</h4>
              <p class="quiz-hint">多选 · 不选也可</p>
              <div class="quiz-chips">
                <button v-for="o in QUIZ_Q2" :key="o"
                        :class="['qchip', { on: quizAnswers.q2.includes(o) }]"
                        @click="toggleQ('q2', o)">{{ o }}</button>
              </div>
            </div>

            <div v-else-if="quizStep === 2" class="quiz-step">
              <h4>在教学/高校话题上,你最在意哪些?</h4>
              <p class="quiz-hint">多选 · 不选也可</p>
              <div class="quiz-chips">
                <button v-for="o in QUIZ_Q3" :key="o"
                        :class="['qchip', { on: quizAnswers.q3.includes(o) }]"
                        @click="toggleQ('q3', o)">{{ o }}</button>
              </div>
            </div>

            <div v-else-if="quizStep === 3" class="quiz-step">
              <h4>最近有没有某个具体话题、代号、人名让你迫切想追?</h4>
              <p class="quiz-hint">选填 · 逗号或空格分隔 · 如:大学生心理, AI 数学辅导, 本地大模型</p>
              <textarea class="quiz-textarea" v-model="quizAnswers.q4"
                        placeholder="输一入 1-3 个话题即可。留空也能生成。"></textarea>
            </div>

            <div v-else-if="quizStep === 4" class="quiz-step">
              <h4 v-if="quizResult.length">根据你的选择,推荐订阅这 {{ quizResult.length }} 个关键词</h4>
              <h4 v-else>还没选什么。返回上一步选几个吧</h4>
              <p class="quiz-hint" v-if="quizResult.length">点击可移除你不要的 · 确定后一键加入</p>
              <div class="quiz-chips" v-if="quizResult.length">
                <button v-for="k in quizResult" :key="k"
                        class="qchip on result"
                        @click="toggleResultPick(k)">{{ k }} ×</button>
              </div>
            </div>

            <div class="quiz-nav">
              <button class="quiz-ghost" @click="cancelQuiz">取消</button>
              <button class="quiz-ghost" v-if="quizStep > 0 && quizStep < 4" @click="quizPrev">上一步</button>
              <button class="quiz-ghost" v-else-if="quizStep === 4" @click="quizPrev">重选</button>
              <button class="quiz-prim" v-if="quizStep < 3" @click="quizNext">下一步</button>
              <button class="quiz-prim" v-else-if="quizStep === 3" @click="finishQuiz">生成推荐</button>
              <button class="quiz-prim" v-else-if="quizStep === 4 && quizResult.length" @click="acceptQuizResult">加入这 {{ quizResult.length }} 个词</button>
            </div>
          </template>
        </section>
      </transition>

      <div class="tabs no-scrollbar">
        <button v-for="t in tabs" :key="t.v"
                :class="['tab', { on: tab === t.v }]"
                @click="tab = t.v">{{ t.l }}</button>
      </div>

      <!-- 命中横幅 -->
      <div v-if="matchedCount && tab === 'all'" class="hit-banner">
        <span class="dot"></span>
        <span>已根据你的关键词置顶 <b>{{ matchedCount }}</b> 条</span>
        <button class="ml-auto" @click="kwOpen = true">管理</button>
      </div>

      <div v-if="list.length" class="grid">
        <div v-for="(it, i) in list" :key="it.id" class="grid-cell"
             :class="{ matched: it.matchedKeywords && it.matchedKeywords.length }">
          <div v-if="it.matchedKeywords && it.matchedKeywords.length" class="match-tag">
            ✦ 命中：{{ it.matchedKeywords.slice(0,3).join(' · ') }}
          </div>
          <FeedCard :item="it" :variant="i === 0 && tab === 'all' ? 'feature' : 'standard'"
                    @open="onOpen"
                    @bookmark="feed.toggleBookmark"
                    @later="feed.toggleLater"
                    @inspire="onInspire" />
        </div>
      </div>
      <EmptyState v-else
                  title="此处尚无内容"
                  caption="可能是当前分类无推送,或本日尚未抓取" />
    </div>
  </div>
</template>

<style scoped>
.page-feed { min-height: 100vh; padding-bottom: var(--sp-10); }

.ctrls { padding: var(--sp-2) 0 var(--sp-4); display: flex; gap: var(--sp-2); align-items: center; }
.search {
  flex: 1;
  height: 40px; padding: 0 var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  color: var(--text-1);
  font-size: var(--fs-body);
}
.search:focus { border-color: var(--text-1); }

.btn-icon {
  position: relative;
  width: 40px; height: 40px;
  border-radius: 50%;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-2);
  display: inline-flex; align-items: center; justify-content: center;
  transition: all var(--dur-1);
  flex-shrink: 0;
}
.btn-icon:hover { color: var(--accent); border-color: var(--accent); }
.btn-icon.on { background: var(--accent); color: #fff; border-color: var(--accent); }
.btn-icon .badge {
  position: absolute; top: -4px; right: -4px;
  min-width: 16px; height: 16px; padding: 0 4px;
  background: var(--accent); color: #fff;
  border-radius: 999px;
  font-size: 10px; font-family: var(--font-serif);
  display: inline-flex; align-items: center; justify-content: center;
  box-shadow: 0 0 0 2px var(--bg);
}
.btn-icon.on .badge { background: #fff; color: var(--accent); }

/* 推送策略紧凑条 (与首页同步) */
.feed-mode-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  margin-bottom: var(--sp-3);
  background: color-mix(in srgb, var(--accent) 3%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--accent) 12%, var(--border-soft));
  border-radius: 999px;
  flex-wrap: wrap;
}
.feed-mode-strip .meta-label {
  font-size: 11.5px;
  color: var(--text-3);
  font-family: var(--font-serif);
  letter-spacing: .15em;
}
.feed-mode-strip .mode-seg {
  display: inline-flex;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg);
  padding: 2px;
  gap: 2px;
}
.feed-mode-strip .seg-chip {
  padding: 3px 11px;
  font-size: 12px;
  font-family: var(--font-serif);
  letter-spacing: .04em;
  background: transparent;
  border: none;
  border-radius: 999px;
  color: var(--text-2);
  cursor: pointer;
  transition: all .15s var(--ease-out);
}
.feed-mode-strip .seg-chip:hover { color: var(--text-1); }
.feed-mode-strip .seg-chip.on {
  background: var(--accent);
  color: #fff;
  box-shadow: 0 1px 3px rgba(168,71,52,.2);
}
.feed-mode-strip .meta-link {
  font-size: 11.5px;
  font-family: var(--font-serif);
  letter-spacing: .12em;
  color: var(--text-2);
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--border);
  padding: 1px 4px;
  cursor: pointer;
  transition: all .15s;
}
.feed-mode-strip .meta-link:hover { color: var(--accent); border-bottom-color: var(--accent); }
.feed-mode-strip .ml-auto { margin-left: auto; }

/* ============ 关键词抽屉 ============ */
.kw-drawer {
  background: linear-gradient(180deg, var(--surface) 0%, color-mix(in srgb, var(--surface) 92%, var(--bg)) 100%);
  border: 1px solid var(--border-soft);
  border-radius: 14px;
  padding: 16px 18px;
  margin-bottom: var(--sp-4);
  box-shadow: 0 6px 24px rgba(0,0,0,.06), inset 0 0 0 1px rgba(168,71,52,.04);
  position: relative;
  overflow: hidden;
}
.kw-drawer::before {
  content: '';
  position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: linear-gradient(90deg, var(--accent), transparent 70%);
}

.kw-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; }
.kw-title { font-family: var(--font-serif); font-size: 16px; letter-spacing: .12em; color: var(--text-1); }
.kw-sub   { font-size: 11px; color: var(--text-3); margin-top: 2px; letter-spacing: .04em; }
.kw-head .x { background: transparent; border: none; color: var(--text-3); font-size: 22px; width: 28px; height: 28px; cursor: pointer; }

.kw-input-row { display: flex; gap: 8px; margin-bottom: 12px; }
.kw-input-row input {
  flex: 1; height: 38px; padding: 0 14px;
  background: var(--bg); border: 1px solid var(--border);
  border-radius: 999px; color: var(--text-1); font-size: 14px;
}
.kw-input-row input:focus { border-color: var(--accent); outline: none; }
.kw-add {
  width: 38px; height: 38px; border-radius: 50%;
  background: var(--accent); color: #fff; border: none;
  font-size: 18px; cursor: pointer;
  box-shadow: 0 4px 12px rgba(168,71,52,.25);
  transition: all var(--dur-1);
}
.kw-add:hover:not(:disabled) { transform: translateY(-1px) scale(1.05); }
.kw-add:disabled { opacity: .35; cursor: not-allowed; box-shadow: none; }

.kw-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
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

.kw-empty { font-size: 13px; color: var(--text-3); margin-bottom: 12px; padding: 12px; text-align: center; background: var(--bg); border-radius: 8px; border: 1px dashed var(--border); }

.kw-preset { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; align-items: center; }
.kw-pre-lab { font-size: 11px; color: var(--text-3); letter-spacing: .15em; margin-right: 4px; }
.kw-pre-chip {
  padding: 3px 10px; border-radius: 999px;
  border: 1px dashed var(--border); background: transparent;
  font-size: 12px; color: var(--text-2); cursor: pointer;
  transition: all var(--dur-1);
}
.kw-pre-chip:hover:not(.on) { border-color: var(--accent); color: var(--accent); }
.kw-pre-chip.on { background: var(--bg); border-style: solid; color: var(--text-3); cursor: default; opacity: .55; }
.kw-pre-chip.kw-import {
  background: linear-gradient(135deg, var(--accent), #6b4f3a);
  color: #fff;
  border: none;
  font-weight: 600;
  padding: 7px 14px;
  letter-spacing: .04em;
  box-shadow: 0 2px 8px rgba(168,71,52,.28);
  cursor: pointer;
  opacity: 1;
  margin-right: 4px;
  transition: all .2s;
}
.kw-pre-chip.kw-import:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(168,71,52,.4); }

/* 快捷动作行 */
.kw-quick-row {
  display: flex; gap: 8px; flex-wrap: wrap;
  margin: 12px 0 14px;
  padding: 10px 12px;
  background: color-mix(in srgb, var(--accent) 4%, var(--surface));
  border-radius: 10px;
  border: 1px dashed color-mix(in srgb, var(--accent) 25%, var(--border));
}
.qbtn {
  flex: 1; min-width: 90px;
  padding: 9px 10px;
  font-size: 12.5px;
  border-radius: 8px;
  cursor: pointer;
  letter-spacing: .04em;
  transition: all .15s;
  white-space: nowrap;
}
.qbtn.primary {
  background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  color: var(--accent);
  border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--border));
  font-weight: 500;
  font-family: var(--font-serif);
  letter-spacing: .08em;
}
.qbtn.primary:hover {
  background: color-mix(in srgb, var(--accent) 14%, var(--surface));
  border-color: var(--accent);
}
.qbtn.ghost {
  background: var(--surface);
  color: var(--ink-2, var(--text-2));
  border: 1px solid var(--border);
}
.qbtn.ghost:hover { border-color: var(--accent); color: var(--accent); }

.fade-enter-active, .fade-leave-active { transition: opacity .2s, max-height .25s ease; max-height: 600px; overflow: hidden; }
.fade-enter-from, .fade-leave-to { opacity: 0; max-height: 0; }

.kw-actions { display: flex; align-items: center; justify-content: space-between; padding-top: 10px; border-top: 1px dashed var(--border-soft); }
.kw-stat { font-size: 12px; color: var(--text-2); }
.kw-stat.dim { color: var(--text-3); }
.kw-stat b { color: var(--accent); font-family: var(--font-serif); margin: 0 2px; }
.kw-apply {
  padding: 7px 18px; border-radius: 999px;
  background: var(--text-1); color: var(--surface); border: none;
  font-family: var(--font-serif); letter-spacing: .15em; font-size: 12px;
  cursor: pointer; transition: all var(--dur-1);
}
.kw-apply:hover:not(:disabled) { background: var(--accent); }
.kw-apply:disabled { opacity: .5; cursor: not-allowed; }
.kw-btns { display: flex; gap: 8px; align-items: center; }
.kw-quiz {
  background: transparent;
  color: var(--accent);
  border: 1px dashed var(--accent);
  padding: 7px 12px;
  border-radius: 999px;
  font-size: 12px;
  cursor: pointer;
  letter-spacing: .04em;
  transition: all .2s;
}
.kw-quiz:hover { background: color-mix(in srgb, var(--accent) 8%, transparent); }

/* 兴趣探索向导 */
.quiz-progress {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 12px; color: var(--ink-3); margin-bottom: 12px;
  padding-bottom: 10px; border-bottom: 1px dashed var(--border-soft);
}
.quiz-dots { display: inline-flex; gap: 5px; }
.quiz-dots i {
  display: block; width: 6px; height: 6px; border-radius: 50%;
  background: var(--border); transition: all .2s;
}
.quiz-dots i.on { background: var(--accent); transform: scale(1.2); }
.quiz-dots i.done { background: color-mix(in srgb, var(--accent) 60%, var(--surface)); }
.quiz-step { padding: 4px 0 6px; }
.quiz-step h4 {
  font-size: 15px; font-weight: 600; color: var(--ink-1);
  margin: 0 0 4px; letter-spacing: .02em; line-height: 1.5;
}
.quiz-hint { font-size: 12px; color: var(--ink-3); margin: 0 0 14px; }
.quiz-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.qchip {
  background: var(--surface);
  color: var(--ink-2);
  border: 1px solid var(--border);
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
  transition: all .15s;
  letter-spacing: .02em;
}
.qchip:hover { border-color: var(--accent); }
.qchip.on {
  background: color-mix(in srgb, var(--accent) 10%, var(--surface));
  color: var(--accent);
  border-color: var(--accent);
  font-weight: 600;
}
.qchip.on.result { padding-right: 10px; }
.quiz-textarea {
  width: 100%; min-height: 76px;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 12px;
  background: var(--surface);
  font-family: inherit;
  font-size: 13px;
  resize: vertical;
  color: var(--ink-1);
}
.quiz-textarea:focus { outline: none; border-color: var(--accent); }
.quiz-nav {
  display: flex; gap: 8px; justify-content: flex-end;
  padding-top: 10px; border-top: 1px dashed var(--border-soft);
}
.quiz-ghost {
  background: transparent; color: var(--ink-3);
  border: 1px solid var(--border);
  padding: 7px 14px; border-radius: 8px; font-size: 12px;
  cursor: pointer; transition: all .15s;
}
.quiz-ghost:hover { color: var(--ink-1); border-color: var(--ink-3); }
.quiz-prim {
  background: var(--accent); color: #fff; border: none;
  padding: 7px 16px; border-radius: 8px; font-size: 12px;
  cursor: pointer; letter-spacing: .05em;
  box-shadow: 0 2px 8px rgba(168,71,52,.22);
  transition: all .15s;
}
.quiz-prim:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(168,71,52,.32); }

.kwdrawer-enter-active, .kwdrawer-leave-active { transition: all .25s ease; }
.kwdrawer-enter-from, .kwdrawer-leave-to { opacity: 0; transform: translateY(-8px); max-height: 0 !important; }

/* ============ 命中横幅 ============ */
.hit-banner {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 14px; margin-bottom: var(--sp-3);
  background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
  border-radius: 999px;
  font-size: 13px; color: var(--text-2);
}
.hit-banner .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
.hit-banner b { color: var(--accent); font-family: var(--font-serif); margin: 0 2px; }
.hit-banner .ml-auto {
  margin-left: auto; padding: 3px 12px; border-radius: 999px;
  background: transparent; border: 1px solid var(--border); color: var(--text-2);
  font-size: 11px; letter-spacing: .12em; cursor: pointer;
}
.hit-banner .ml-auto:hover { background: var(--accent); color: #fff; border-color: var(--accent); }

/* ============ Tabs ============ */
.tabs {
  display: flex; gap: var(--sp-2);
  overflow-x: auto;
  padding: var(--sp-2) 0 var(--sp-5);
}
.tab {
  flex: 0 0 auto;
  padding: 6px 14px;
  font-size: var(--fs-sm);
  font-family: var(--font-serif);
  letter-spacing: .12em;
  color: var(--text-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface);
  transition: all var(--dur-1) var(--ease-out);
}
.tab.on { background: var(--text-1); color: var(--surface); border-color: var(--text-1); }

/* ============ Grid ============ */
.grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--sp-4);
}
.grid-cell { position: relative; }
.grid-cell.matched::before {
  content: ''; position: absolute;
  left: -2px; top: 0; bottom: 0; width: 3px;
  background: var(--accent); border-radius: 2px;
}
.match-tag {
  font-size: 11px; letter-spacing: .08em;
  color: var(--accent); font-family: var(--font-serif);
  margin-bottom: 6px; padding-left: 4px;
}
@media (min-width: 640px) {
  .grid { grid-template-columns: repeat(2, 1fr); }
  .grid > :first-child { grid-column: 1 / -1; }
}
</style>

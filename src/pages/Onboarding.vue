<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore } from '@/stores/settings'
import { useDailyQuote } from '@/composables/useDailyQuote'
import { toggleLooseListValue, uniqueLooseList } from '@/utils/list'

const router = useRouter()
const settings = useSettingsStore()
const { quote } = useDailyQuote()

const step = ref(0)
const nickname = ref('老师')
const focus = ref<string[]>(['AI教育应用', '大模型应用'])
const pushMode = ref<'off' | 'daily'>('off')
const autoFeedTime = ref('08:00')

const FOCUS_OPTIONS = ['AI教育应用', '课程改革', '数字化教学', '大模型应用', '计算机教学', '高校政策', '教学评估', '学生发展']

const total = computed(() => (pushMode.value === 'off' ? 3 : 4))
const dots = computed(() => Array.from({ length: total.value }, (_, index) => index))

function toggleFocus(name: string) {
  focus.value = toggleLooseListValue(focus.value, name)
}

function next() {
  if (step.value === 2 && pushMode.value === 'off') {
    void finish()
    return
  }
  if (step.value < total.value - 1) step.value++
  else void finish()
}

function back() {
  if (step.value > 0) step.value--
}

async function finish() {
  await settings.update({
    nickname: nickname.value.trim() || '老师',
    autoFeedSchedule: pushMode.value,
    autoFeedTime: autoFeedTime.value,
    focusAreas: pushMode.value === 'daily' ? uniqueLooseList(focus.value) : [],
    onboarded: true
  })
  router.replace('/today')
}
</script>

<template>
  <div class="onboarding">
    <div class="prog">
      <span v-for="i in dots" :key="i" :class="['p-dot', i <= step && 'on']"></span>
    </div>

    <main class="stage">
      <transition name="ob-fade" mode="out-in">
        <section v-if="step === 0" key="0" class="scene">
          <div class="eyebrow">EST. 此刻</div>
          <h1 class="title-display serif scene-title">光阴</h1>
          <div class="en-serif scene-en">A Quiet Companion of Hours.</div>
          <blockquote class="ob-quote serif">
            “{{ quote.text }}”
            <cite>—— {{ quote.author || '佚名' }}</cite>
          </blockquote>
          <p class="lead">
            这是写给你的一个安静工作台。<br />
            一日之事，一念之得，一页之省。<br />
            <span class="text-mute">本地保存，不上云，不打扰。</span>
          </p>
        </section>

        <section v-else-if="step === 1" key="1" class="scene">
          <div class="eyebrow">STEP 01 · 称呼</div>
          <h2 class="title-h1 serif scene-h">如何称呼你？</h2>
          <p class="lead">这会出现在每日打开应用时的问候里。</p>
          <input v-model="nickname" class="big-input serif" placeholder="如：王老师 / 周老师" maxlength="12" />
          <p class="text-mute hint">之后也可以随时在「我的」修改。</p>
        </section>

        <section v-else-if="step === 2" key="2" class="scene">
          <div class="eyebrow">STEP 02 · 推送</div>
          <h2 class="title-h1 serif scene-h">是否自动推送智教速递？</h2>
          <p class="lead">这里只保留真正生效的自动抓取设置，不再区分另一套 PWA 提醒时刻。</p>

          <div class="choice-grid">
            <button :class="['choice-card', pushMode === 'daily' && 'on']" @click="pushMode = 'daily'">
              <span class="choice-mark">每日自动推送</span>
              <span class="choice-desc">按固定时刻自动拉取，你打开应用时也会补抓一次。</span>
            </button>
            <button :class="['choice-card', pushMode === 'off' && 'on']" @click="pushMode = 'off'">
              <span class="choice-mark">默认不自动推送</span>
              <span class="choice-desc">保持安静，进入主界面后你再手动点「立即推送」。</span>
            </button>
          </div>

          <div v-if="pushMode === 'daily'" class="time-row single">
            <label class="time-card">
              <span class="tc-cn serif">推</span>
              <span class="tc-en">AUTO FEED</span>
              <input type="time" v-model="autoFeedTime" />
            </label>
          </div>

          <p class="text-mute hint">
            {{ pushMode === 'daily' ? '下一步可继续选择关注方向。' : '若继续默认不推送，将直接跳过关注方向并进入主界面。' }}
          </p>
        </section>

        <section v-else-if="step === 3" key="3" class="scene">
          <div class="eyebrow">STEP 03 · 关注</div>
          <h2 class="title-h1 serif scene-h">你更关注哪些疆域？</h2>
          <p class="lead">「智教速递」会依此排序、过滤、放大。</p>
          <div class="focus-grid">
            <button
              v-for="item in FOCUS_OPTIONS"
              :key="item"
              :class="['fc', focus.includes(item) && 'on']"
              @click="toggleFocus(item)"
            >
              <span class="fc-name">{{ item }}</span>
              <span v-if="focus.includes(item)" class="fc-mark">·</span>
            </button>
          </div>
          <p class="text-mute hint">不想现在细分也没关系，后面仍可在「我的」补充或删改。</p>
        </section>
      </transition>
    </main>

    <div class="action-bar">
      <button v-if="step > 0" class="btn btn--ghost back-btn" @click="back">返回</button>
      <button class="btn next-btn" @click="next">
        {{ step === total - 1 || (step === 2 && pushMode === 'off') ? '步入光阴' : '继续' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.onboarding {
  min-height: 100vh;
  background: var(--bg);
  display: flex; flex-direction: column;
  padding: calc(var(--safe-top) + var(--sp-6)) var(--sp-5)
           calc(var(--safe-bottom) + var(--sp-5));
}

.prog {
  display: flex; gap: 6px;
  margin-bottom: var(--sp-7);
}
.p-dot {
  flex: 1; height: 2px;
  background: var(--border);
  transition: background var(--dur-2) var(--ease-out);
}
.p-dot.on { background: var(--accent); }

.stage {
  flex: 1;
  display: flex; align-items: center; justify-content: center;
}
.scene {
  max-width: 560px; width: 100%;
  margin: 0 auto;
}
.scene-title {
  font-size: 80px;
  letter-spacing: 0.3em;
  margin: var(--sp-3) 0 4px;
  line-height: 1;
}
.scene-en {
  font-size: 13px;
  letter-spacing: .2em;
  color: var(--text-3);
  margin-bottom: var(--sp-7);
}
.scene-h { margin: var(--sp-3) 0 var(--sp-4); }
.lead {
  font-size: 15px;
  line-height: 2;
  color: var(--text-2);
  margin: 0 0 var(--sp-6);
  letter-spacing: .04em;
}

.ob-quote {
  margin: var(--sp-6) 0;
  padding: var(--sp-5) var(--sp-5);
  background: var(--surface);
  border-left: 3px solid var(--accent);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
  font-size: 18px;
  line-height: 2;
  color: var(--text-1);
  letter-spacing: .05em;
}
.ob-quote cite {
  display: block;
  font-size: 12px; font-style: normal;
  color: var(--text-3);
  letter-spacing: .15em;
  margin-top: var(--sp-3);
}

.big-input {
  width: 100%;
  height: 56px;
  font-size: 22px;
  border-bottom: 1px solid var(--border);
  letter-spacing: .1em;
  text-align: center;
  margin-top: var(--sp-5);
}
.big-input:focus { border-bottom-color: var(--accent); }
.hint { margin-top: var(--sp-3); text-align: center; }

.choice-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--sp-3);
  margin-top: var(--sp-5);
}
.choice-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  text-align: left;
  transition: all var(--dur-1) var(--ease-out);
}
.choice-card.on {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 5%, var(--surface));
  box-shadow: 0 8px 24px rgba(168, 71, 52, .08);
}
.choice-mark {
  font-family: var(--font-serif);
  font-size: 18px;
  color: var(--text-1);
  letter-spacing: .08em;
}
.choice-desc {
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.8;
}

.focus-grid {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: var(--sp-2);
  margin-top: var(--sp-5);
}
.fc {
  position: relative;
  display: flex; align-items: center; justify-content: center;
  min-height: 56px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  font-family: var(--font-serif);
  font-size: 15px;
  color: var(--text-2);
  background: var(--surface);
  letter-spacing: .05em;
  transition: all var(--dur-1) var(--ease-out);
}
.fc.on {
  border-color: var(--accent);
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 4%, transparent);
}
.fc-mark {
  position: absolute; top: 6px; right: 8px;
  color: var(--accent); font-weight: bold;
}

.time-row {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: var(--sp-3);
  margin-top: var(--sp-5);
}
.time-row.single { grid-template-columns: 1fr; }
.time-card {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  padding: var(--sp-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
}
.tc-cn { font-size: 28px; color: var(--text-1); }
.tc-en { font-size: 11px; color: var(--text-3); letter-spacing: .25em; }
.time-card input {
  font-size: 18px;
  margin-top: 4px;
  text-align: center;
  font-family: var(--font-en);
}

.action-bar {
  display: flex; gap: var(--sp-3); justify-content: flex-end;
  padding-top: var(--sp-5);
}
.back-btn { min-width: 90px; }
.next-btn { min-width: 140px; }

.ob-fade-enter-active, .ob-fade-leave-active {
  transition: opacity var(--dur-2) var(--ease-out),
              transform var(--dur-2) var(--ease-out);
}
.ob-fade-enter-from { opacity: 0; transform: translateY(10px); }
.ob-fade-leave-to   { opacity: 0; transform: translateY(-10px); }
</style>

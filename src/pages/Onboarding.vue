<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore } from '@/stores/settings'
import { useDailyQuote } from '@/composables/useDailyQuote'

const router = useRouter()
const settings = useSettingsStore()
const { quote } = useDailyQuote()

const step = ref(0)
const TOTAL = 4

const nickname = ref('老师')
const focus = ref<string[]>(['AI 教育应用', '大模型应用'])
const morning = ref('07:00')
const evening = ref('20:00')

const FOCUS_OPTIONS = ['AI 教育应用', '课程改革', '数字化教学', '大模型应用', '计算机教学', '高校政策', '教学评估', '学生发展']

function toggleFocus(name: string) {
  const i = focus.value.indexOf(name)
  if (i >= 0) focus.value.splice(i, 1); else focus.value.push(name)
}

function next() {
  if (step.value < TOTAL - 1) step.value++
  else finish()
}
function back() { if (step.value > 0) step.value-- }

async function finish() {
  await settings.update({
    nickname: nickname.value.trim() || '老师',
    focusAreas: [...focus.value],
    morningTime: morning.value,
    eveningTime: evening.value,
    onboarded: true
  })
  router.replace('/today')
}

const dotProgress = computed(() => Array.from({ length: TOTAL }, (_, i) => i))
</script>

<template>
  <div class="onboarding">
    <!-- 顶部进度 -->
    <div class="prog">
      <span v-for="i in dotProgress" :key="i"
            :class="['p-dot', i <= step && 'on']"></span>
    </div>

    <main class="stage">
      <!-- 0 序 -->
      <transition name="ob-fade" mode="out-in">
        <section v-if="step === 0" key="0" class="scene">
          <div class="eyebrow">EST. 此刻</div>
          <h1 class="title-display serif scene-title">光阴</h1>
          <div class="en-serif scene-en">A Quiet Companion of Hours.</div>
          <blockquote class="ob-quote serif">
            「{{ quote.text }}」
            <cite>— {{ quote.author || '佚名' }}</cite>
          </blockquote>
          <p class="lead">
            这是一座写给你的小园林。<br />
            一日之事 · 一念之得 · 一句之省。<br />
            <span class="text-mute">本地存储,不上云,不打扰。</span>
          </p>
        </section>

        <!-- 1 称呼 -->
        <section v-else-if="step === 1" key="1" class="scene">
          <div class="eyebrow">STEP 01 · 称呼</div>
          <h2 class="title-h1 serif scene-h">如何称呼您？</h2>
          <p class="lead">这将出现在每日清晨的问候中。</p>
          <input v-model="nickname" class="big-input serif"
                 placeholder="如:王老师 / 周教授" maxlength="12" />
          <p class="text-mute hint">可随时在「我的」修改。</p>
        </section>

        <!-- 2 关注 -->
        <section v-else-if="step === 2" key="2" class="scene">
          <div class="eyebrow">STEP 02 · 所往</div>
          <h2 class="title-h1 serif scene-h">您关注的疆域</h2>
          <p class="lead">「智教速递」将依此排序、过滤、放大。</p>
          <div class="focus-grid">
            <button v-for="f in FOCUS_OPTIONS" :key="f"
                    :class="['fc', focus.includes(f) && 'on']"
                    @click="toggleFocus(f)">
              <span class="fc-name">{{ f }}</span>
              <span v-if="focus.includes(f)" class="fc-mark">·</span>
            </button>
          </div>
          <p class="text-mute hint">至少选一项,日后还可在「我的」补充自定义。</p>
        </section>

        <!-- 3 提醒 -->
        <section v-else-if="step === 3" key="3" class="scene">
          <div class="eyebrow">STEP 03 · 二时</div>
          <h2 class="title-h1 serif scene-h">晨与暮的两次轻唤</h2>
          <p class="lead">晨,送上今日重器;暮,陪你回望已成。</p>
          <div class="time-row">
            <label class="time-card">
              <span class="tc-cn serif">晨</span>
              <span class="tc-en">DAWN</span>
              <input type="time" v-model="morning" />
            </label>
            <label class="time-card">
              <span class="tc-cn serif">暮</span>
              <span class="tc-en">DUSK</span>
              <input type="time" v-model="evening" />
            </label>
          </div>
          <p class="text-mute hint">PWA 通知需安装到桌面后启用,可后续配置。</p>
          <div class="end-line">
            <span class="dot-cinnabar"></span>
            <span class="serif">愿与时偕行</span>
            <span class="dot-cinnabar"></span>
          </div>
        </section>
      </transition>
    </main>

    <!-- 底部行动 -->
    <div class="action-bar">
      <button v-if="step > 0" class="btn btn--ghost back-btn" @click="back">返回</button>
      <button class="btn next-btn" @click="next">
        {{ step === TOTAL - 1 ? '步入光阴' : '继续' }}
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

.focus-grid {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: var(--sp-2);
  margin-top: var(--sp-5);
}
.fc {
  position: relative;
  display: flex; align-items: center; justify-content: center;
  height: 56px;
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

.end-line {
  margin-top: var(--sp-7);
  display: flex; align-items: center; justify-content: center;
  gap: 12px;
  color: var(--text-3);
  font-size: 14px;
  letter-spacing: .25em;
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

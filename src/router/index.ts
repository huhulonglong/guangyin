import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/',            redirect: '/today' },
  { path: '/today',       component: () => import('@/pages/Today.vue'),       meta: { title: '今日' } },
  { path: '/feed',        component: () => import('@/pages/Feed.vue'),        meta: { title: '智教速递' } },
  { path: '/feed/:id',    component: () => import('@/pages/FeedDetail.vue'),  meta: { title: '速递详情' } },
  { path: '/capture',     component: () => import('@/pages/Capture.vue'),     meta: { title: '速记' } },
  { path: '/inspiration', component: () => import('@/pages/Inspiration.vue'), meta: { title: '灵感' } },
  { path: '/teaching',    component: () => import('@/pages/Teaching.vue'),    meta: { title: '教研' } },
  { path: '/teaching/course/:id',   component: () => import('@/pages/Course.vue'),         meta: { title: '课程' } },
  { path: '/teaching/contest/:id',  component: () => import('@/pages/Contest.vue'),        meta: { title: '大赛档案' } },
  { path: '/teaching/edition/:id',  component: () => import('@/pages/ContestEdition.vue'), meta: { title: '届次详情' } },
  { path: '/review',      component: () => import('@/pages/Review.vue'),      meta: { title: '回顾' } },
  { path: '/stats',       component: () => import('@/pages/Stats.vue'),       meta: { title: '光阴年轮' } },
  { path: '/settings',    component: () => import('@/pages/Settings.vue'),    meta: { title: '我的' } },
  { path: '/onboarding',  component: () => import('@/pages/Onboarding.vue'),  meta: { title: '欢迎' } }
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

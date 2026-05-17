import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.svg', 'icons/icon.svg', 'icons/icon-maskable.svg'],
      manifest: {
        name: '光阴 · 教师个人助手',
        short_name: '光阴',
        description: '高校教师专属：个人事务管理 + 每日 AI×教育精选速递',
        theme_color: '#1A1A1A',
        background_color: '#F7F4ED',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'zh-CN',
        scope: '/',
        start_url: '/',
        icons: [
          { src: '/icons/icon.svg',          sizes: 'any',     type: 'image/svg+xml' },
          { src: '/icons/icon-maskable.svg', sizes: 'any',     type: 'image/svg+xml', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,json}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          },
          {
            urlPattern: ({ url }) => url.pathname === '/api/feed' && !url.searchParams.has('force'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'feed-api' }
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: 5173,
    host: true
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1500
  }
})

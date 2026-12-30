
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },

  plugins: [
    react(),

    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],

      manifest: {
        name: "Founder's Executive Management",
        short_name: 'Founder',
        description: 'Executive workspace for the Founder, PA and Core Team.',
        theme_color: '#1f2328',
        background_color: '#faf8f5',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },

      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',

        // Allow the 2.15 MB Otomatiks logo to be precached.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,

        // Supabase API traffic is deliberately NOT cached by the SW.
        // Offline data lives in Dexie.
      },
    }),
  ],
})

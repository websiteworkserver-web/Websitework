import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  // nuxt-auth-utils gives us login cookies (sessions) and password hashing.
  modules: ['nuxt-auth-utils'],

  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()]
  },

  // Server-only settings. Override them with NUXT_ADMIN_USERNAME / NUXT_ADMIN_PASSWORD in .env
  runtimeConfig: {
    adminUsername: 'admin',
    adminPassword: '',
    // Management login: same inbox, plus players' email and phone. Set NUXT_MANAGER_USERNAME / NUXT_MANAGER_PASSWORD.
    managerUsername: '',
    managerPassword: '',
    // Old pictures and voice messages are erased to save space; chat text is kept. 0 = never erase.
    // Override with NUXT_PICTURE_DAYS / NUXT_VIDEO_DAYS / NUXT_MESSAGE_DAYS.
    pictureDays: 7,
    videoDays: 2, // videos are big, so they go sooner
    messageDays: 0,
    // Most pictures one visitor can send in 24 hours. 0 = no limit. Override with NUXT_DAILY_PICTURES.
    dailyPictures: 0,
    // Google Sheet that gets a row for every new account (name, email, phone). Empty = off. Set NUXT_SHEET_URL.
    sheetUrl: '',
    // Players stay logged in for 30 days, even after closing the app or browser.
    // The staff and management logins ask for 1 week instead (see server/api/auth/admin.post.ts).
    session: {
      maxAge: 30 * 24 * 60 * 60
    }
  },

  app: {
    head: {
      title: 'Kylie Chat',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        // Installable app: colour of the app's title bar, and its name on iPhone home screens.
        { name: 'theme-color', content: '#2563eb' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { key: 'apple-title', name: 'apple-mobile-web-app-title', content: 'Kylie Chat' }
      ],
      link: [
        { key: 'manifest', rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ]
    }
  }
})

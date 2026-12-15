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
    adminPassword: ''
  },

  app: {
    head: {
      title: 'Live Chat',
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }]
    }
  }
})

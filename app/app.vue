<script setup lang="ts">
// The admin pages get their own home-screen app ("Kylie Admin") that opens the inbox,
// so adding /admin to a phone's home screen doesn't open the visitor page.
const route = useRoute()
const isAdmin = computed(() => route.path.startsWith('/admin'))
useHead(() => ({
  link: [{ key: 'manifest', rel: 'manifest', href: isAdmin.value ? '/admin.webmanifest' : '/manifest.webmanifest' }],
  meta: [{ key: 'apple-title', name: 'apple-mobile-web-app-title', content: isAdmin.value ? 'Kylie Admin' : 'Kylie Chat' }]
}))
</script>

<template>
  <!-- Players' pages share the tabs at the bottom (layouts/player.vue); other pages have no layout. -->
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <ClientOnly><AppPopup /></ClientOnly>
</template>

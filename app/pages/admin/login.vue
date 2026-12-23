<script setup lang="ts">
const { loggedIn, user, fetch: refreshSession } = useUserSession()
if (loggedIn.value && user.value?.role === 'admin') await navigateTo('/admin')

const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

async function login() {
  busy.value = true
  error.value = ''
  try {
    await $fetch('/api/auth/admin', { method: 'POST', body: { username: username.value, password: password.value } })
    await refreshSession()
    await navigateTo('/admin')
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell title="Admin login" subtitle="Read and answer every visitor's messages.">
    <template #top>
      <ClientOnly><InstallBar app-name="Kylie Admin" /></ClientOnly>
    </template>

    <form class="space-y-4" @submit.prevent="login">
      <TextField v-model="username" label="Username" autocomplete="username" />
      <TextField v-model="password" label="Password" type="password" autocomplete="current-password" />
      <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {{ busy ? 'Please wait…' : 'Log in' }}
      </button>
    </form>

    <template #footer>
      <NuxtLink to="/" class="underline underline-offset-2">← Back to chat</NuxtLink>
    </template>
  </AuthShell>
</template>

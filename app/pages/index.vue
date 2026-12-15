<script setup lang="ts">
// Welcome page: chat as a guest, log in, or create an account.
const { loggedIn, user, fetch: refreshSession } = useUserSession()

if (loggedIn.value) {
  await navigateTo(user.value?.role === 'admin' ? '/admin' : '/chat')
}

type Tab = 'guest' | 'login' | 'signup'
const tab = ref<Tab>('guest')
const tabs: { id: Tab, label: string }[] = [
  { id: 'guest', label: 'Guest' },
  { id: 'login', label: 'Log in' },
  { id: 'signup', label: 'Sign up' }
]

const name = ref('')
const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

watch(tab, () => { error.value = '' })

async function go() {
  busy.value = true
  error.value = ''
  try {
    if (tab.value === 'guest') {
      await $fetch('/api/auth/guest', { method: 'POST', body: { name: name.value } })
    } else if (tab.value === 'login') {
      await $fetch('/api/auth/login', { method: 'POST', body: { username: username.value, password: password.value } })
    } else {
      await $fetch('/api/auth/register', { method: 'POST', body: { name: name.value, username: username.value, password: password.value } })
    }
    await refreshSession()
    await navigateTo('/chat')
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell title="Chat with us" subtitle="Send us a message — we usually reply within minutes.">
    <div class="mb-5 grid grid-cols-3 rounded-xl bg-slate-100 p-1 text-sm font-medium">
      <button
        v-for="t in tabs"
        :key="t.id"
        type="button"
        class="rounded-lg py-2 transition"
        :class="tab === t.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'"
        @click="tab = t.id"
      >
        {{ t.label }}
      </button>
    </div>

    <form class="space-y-4" @submit.prevent="go">
      <TextField
        v-if="tab !== 'login'"
        v-model="name"
        :label="tab === 'guest' ? 'Your name (optional)' : 'Your name'"
        placeholder="e.g. Sam"
        autocomplete="name"
      />
      <template v-if="tab !== 'guest'">
        <TextField v-model="username" label="Username" placeholder="e.g. sam_01" autocomplete="username" />
        <TextField
          v-model="password"
          label="Password"
          type="password"
          :autocomplete="tab === 'signup' ? 'new-password' : 'current-password'"
          :hint="tab === 'signup' ? 'At least 6 characters' : undefined"
        />
      </template>

      <p v-if="tab === 'guest'" class="text-xs text-slate-400">
        No account needed. Your chat stays on this device.
      </p>
      <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {{ busy ? 'Please wait…' : tab === 'guest' ? 'Continue as guest' : tab === 'login' ? 'Log in' : 'Create account' }}
      </button>
    </form>

    <template #footer>
      Are you the admin? <NuxtLink to="/admin/login" class="font-semibold underline underline-offset-2">Admin login</NuxtLink>
    </template>
  </AuthShell>
</template>

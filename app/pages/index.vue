<script setup lang="ts">
// Welcome page: log in, or create an account.
const { loggedIn, user, fetch: refreshSession } = useUserSession()

if (loggedIn.value) {
  await navigateTo(user.value?.role === 'admin' ? '/admin' : '/chat')
}

type Tab = 'login' | 'signup'
const tab = ref<Tab>('login')
const tabs: { id: Tab, label: string }[] = [
  { id: 'login', label: 'Log in' },
  { id: 'signup', label: 'Sign up' }
]

const name = ref('')
const email = ref('')
const phone = ref('')
const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

watch(tab, () => { error.value = '' })
// Usernames are small letters with no spaces: "Priya Shah" shows as "priya_shah" while typing.
watch(username, (typed) => {
  const clean = typed.toLowerCase().replace(/\s/g, '_')
  if (clean !== typed) username.value = clean
})

async function go() {
  busy.value = true
  error.value = ''
  try {
    if (tab.value === 'login') {
      await $fetch('/api/auth/login', { method: 'POST', body: { username: username.value, password: password.value } })
    } else {
      await $fetch('/api/auth/register', { method: 'POST', body: { name: name.value, email: email.value, phone: phone.value, username: username.value, password: password.value } })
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
    <template #top>
      <ClientOnly><InstallBar /></ClientOnly>
    </template>

    <div class="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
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
        v-if="tab === 'signup'"
        v-model="name"
        label="Full name"
        placeholder="e.g. Emily Johnson"
        autocomplete="name"
      />
      <template v-if="tab === 'signup'">
        <TextField v-model="email" label="Email" type="email" placeholder="e.g. emily@gmail.com" autocomplete="email" />
        <TextField v-model="phone" label="Phone number" type="tel" placeholder="e.g. +1 234 567 8900" autocomplete="tel" />
      </template>
      <TextField
        v-model="username"
        label="Username"
        placeholder="e.g. emily"
        autocomplete="username"
        :hint="tab === 'signup' ? 'Letters or numbers, no spaces. You’ll use it to log in.' : undefined"
      />
      <TextField
        v-model="password"
        label="Password"
        type="password"
        :autocomplete="tab === 'signup' ? 'new-password' : 'current-password'"
        :hint="tab === 'signup' ? 'At least 6 characters' : undefined"
      />

      <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {{ busy ? 'Please wait…' : tab === 'login' ? 'Log in' : 'Create account' }}
      </button>
      <NuxtLink v-if="tab === 'login'" to="/forgot" class="block text-center text-sm text-blue-700 hover:underline">
        Forgot password?
      </NuxtLink>
    </form>

    <template #footer>
      <p class="flex items-center justify-center gap-2">
        <svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
        Only you and Kylie can see your chat.
      </p>
    </template>
  </AuthShell>
</template>

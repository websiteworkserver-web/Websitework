<script setup lang="ts">
// A friend opened someone's invite link: they make their own account and go straight to the chat.
const route = useRoute()
const code = computed(() => String(route.params.code ?? ''))
const { fetch: refreshSession } = useUserSession()

const { data: inviter, error: linkError } = await useFetch<{ name: string }>(() => `/api/invites/${code.value}`)

const name = ref('')
const email = ref('')
const phone = ref('')
const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

// Usernames are small letters with no spaces: "Priya Shah" shows as "priya_shah" while typing.
watch(username, (typed) => {
  const clean = typed.toLowerCase().replace(/\s/g, '_')
  if (clean !== typed) username.value = clean
})

async function signUp() {
  busy.value = true
  error.value = ''
  try {
    await $fetch('/api/auth/register', {
      method: 'POST',
      body: { name: name.value, email: email.value, phone: phone.value, username: username.value, password: password.value, invite: code.value }
    })
    await refreshSession()
    await navigateTo('/chat')
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}

useHead({ title: 'You’re invited · Kylie Chat' })
</script>

<template>
  <!-- The link doesn't work -->
  <AuthShell v-if="linkError || !inviter" title="This link doesn’t work" subtitle="Ask your friend to send their invite link again.">
    <NuxtLink to="/" class="block w-full rounded-xl bg-blue-600 py-3 text-center font-semibold text-white hover:bg-blue-700">Go to Kylie Chat</NuxtLink>
  </AuthShell>

  <!-- Make an account -->
  <AuthShell v-else title="You’re invited" subtitle="Make your account and start chatting straight away.">
    <div class="mb-5 flex items-center gap-3 rounded-2xl bg-blue-50 px-3.5 py-3 text-sm text-slate-700">
      <Avatar :name="inviter.name" />
      <p><b>{{ inviter.name }}</b> invited you to chat with us.</p>
    </div>

    <form class="space-y-4" @submit.prevent="signUp">
      <TextField v-model="name" label="Full name" placeholder="e.g. Emily Johnson" autocomplete="name" />
      <TextField v-model="email" label="Email" type="email" placeholder="e.g. emily@gmail.com" autocomplete="email" />
      <TextField v-model="phone" label="Phone number" type="tel" placeholder="e.g. +1 234 567 8900" autocomplete="tel" />
      <TextField v-model="username" label="Username" placeholder="e.g. emily" autocomplete="username" hint="Letters or numbers, no spaces. You’ll use it to log in." />
      <TextField v-model="password" label="Password" type="password" autocomplete="new-password" hint="At least 6 characters" />
      <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
      <button type="submit" :disabled="busy" class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
        {{ busy ? 'Please wait…' : 'Create account' }}
      </button>
      <NuxtLink to="/" class="block text-center text-sm text-blue-700 hover:underline">I already have an account</NuxtLink>
    </form>

    <template #footer>
      <p class="flex items-center justify-center gap-2">
        <svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
        Only you and Kylie can see your chat.
      </p>
    </template>
  </AuthShell>
</template>

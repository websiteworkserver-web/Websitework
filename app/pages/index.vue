<script setup lang="ts">
// Welcome page: meet Kylie, then log in or create an account.
const { loggedIn, user, fetch: refreshSession } = useUserSession()

if (loggedIn.value) {
  await navigateTo(user.value?.role === 'admin' ? '/admin' : '/chat')
}

const { photo: kylie } = useKyliePhoto()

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

const { canInstall } = useInstallApp()
</script>

<template>
  <div class="flex min-h-full flex-col bg-slate-50">
    <!-- Meet Kylie -->
    <div class="bg-gradient-to-br from-blue-900 via-blue-700 to-sky-500 text-white">
      <ClientOnly><InstallBar /></ClientOnly>
      <section class="px-6 pb-[4.5rem] pt-9 text-center">
        <span class="relative mx-auto inline-block">
          <img :src="kylie" alt="Kylie" class="h-24 w-24 rounded-full bg-amber-100 object-cover ring-4 ring-white/25">
          <span class="absolute bottom-1 right-1 h-5 w-5 rounded-full bg-emerald-400 ring-4 ring-blue-700" />
        </span>
        <h1 class="mt-4 text-[26px] font-semibold tracking-tight">Hi, I’m Kylie</h1>
        <p class="mx-auto mt-1.5 max-w-[30ch] text-base leading-snug text-blue-100">
          Message me any time, day or night. I’ll help you with your account and anything else you need.
        </p>
        <p class="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-sm">
          <span class="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgb(52_211_153/0.25)]" />
          Here 24/7, usually replies in 2 min
        </p>
      </section>
    </div>

    <div class="mx-auto w-full max-w-md flex-1 px-4 pb-8">
      <!-- Log in / Sign up -->
      <section class="relative -mt-12 rounded-3xl bg-white px-5 py-6 shadow-2xl shadow-blue-950/20 sm:px-7">
        <div class="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-[15px] font-medium">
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
      </section>

      <!-- Why Kylie Chat -->
      <ul class="mt-6 space-y-3 px-1">
        <li class="flex items-center gap-3 text-[15px] text-slate-800">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
          </span>
          Fast, friendly replies from a real person
        </li>
        <li class="flex items-center gap-3 text-[15px] text-slate-800">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
          </span>
          Get a notification the moment Kylie answers
        </li>
        <li class="flex items-center gap-3 text-[15px] text-slate-800">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          </span>
          Only you and Kylie can see your chat
        </li>
      </ul>

      <ClientOnly>
        <p v-if="canInstall" class="mt-6 text-center text-[13px] text-slate-500">Add Kylie Chat to your home screen to open it like an app.</p>
      </ClientOnly>
    </div>
  </div>
</template>

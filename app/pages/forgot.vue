<script setup lang="ts">
// Forgot password: ask the admin for a code, then use it to choose a new password.
const { fetch: refreshSession } = useUserSession()

const step = ref<'ask' | 'code'>('ask')
const username = ref('')
const code = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

watch(step, () => { error.value = '' })

async function go() {
  busy.value = true
  error.value = ''
  try {
    if (step.value === 'ask') {
      await $fetch('/api/auth/forgot', { method: 'POST', body: { username: username.value } })
      step.value = 'code'
    } else {
      await $fetch('/api/auth/reset', { method: 'POST', body: { username: username.value, code: code.value, password: password.value } })
      await refreshSession()
      await navigateTo('/chat')
    }
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell
    title="Forgot password"
    :subtitle="step === 'ask'
      ? 'Enter your username and we’ll let the admin know.'
      : 'The admin will send you a code. Enter it here and choose a new password.'"
  >
    <form class="space-y-4" @submit.prevent="go">
      <TextField v-model="username" label="Username" autocomplete="username" />
      <template v-if="step === 'code'">
        <TextField v-model="code" label="Code from the admin" placeholder="e.g. ABCD-2345" autocomplete="one-time-code" />
        <TextField v-model="password" label="New password" type="password" autocomplete="new-password" hint="At least 6 characters" />
      </template>
      <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {{ busy ? 'Please wait…' : step === 'ask' ? 'Ask for a code' : 'Save new password' }}
      </button>
      <button
        type="button"
        class="w-full text-center text-sm text-blue-700 hover:underline"
        @click="step = step === 'ask' ? 'code' : 'ask'"
      >
        {{ step === 'ask' ? 'I already have a code' : 'Ask for a code again' }}
      </button>
    </form>

    <template #footer>
      <NuxtLink to="/" class="underline underline-offset-2">← Back to log in</NuxtLink>
    </template>
  </AuthShell>
</template>

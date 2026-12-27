<script setup lang="ts">
// Forgot password: the player enters the details they signed up with and chooses a new password on the spot.
const { fetch: refreshSession, user } = useUserSession()

const username = ref('')
const email = ref('')
const phone = ref('')
const password = ref('')
const confirm = ref('')
const busy = ref(false)
const error = ref('')
const done = ref(false)
const name = ref('')

// Same as sign-up: small letters, spaces become _.
watch(username, (typed) => {
  const clean = typed.toLowerCase().replace(/\s/g, '_')
  if (clean !== typed) username.value = clean
})

async function save() {
  error.value = ''
  if (password.value !== confirm.value) {
    error.value = 'The two passwords don’t match. Type the same new password twice.'
    return
  }
  busy.value = true
  try {
    await $fetch('/api/auth/reset', { method: 'POST', body: { username: username.value, email: email.value, phone: phone.value, password: password.value } })
    await refreshSession()
    name.value = user.value?.name ?? ''
    done.value = true
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}

useHead({ title: 'Forgot password · Kylie Chat' })
</script>

<template>
  <!-- Changed: they're logged in -->
  <AuthShell v-if="done" title="Password changed" :subtitle="`You’re logged in${name ? `, ${name}` : ''}. Use your new password next time.`">
    <NuxtLink to="/chat" class="block w-full rounded-xl bg-blue-600 py-3 text-center font-semibold text-white hover:bg-blue-700">Open my chat</NuxtLink>
  </AuthShell>

  <AuthShell v-else title="Forgot password" subtitle="Enter the details you signed up with, then choose a new password.">
    <form class="space-y-4" @submit.prevent="save">
      <TextField v-model="username" label="Username" placeholder="e.g. emily" autocomplete="username" />
      <TextField v-model="email" label="Email" type="email" placeholder="e.g. emily@gmail.com" autocomplete="email" />
      <TextField v-model="phone" label="Phone number" type="tel" placeholder="e.g. +1 234 567 8900" autocomplete="tel" />
      <TextField v-model="password" label="New password" type="password" autocomplete="new-password" hint="At least 6 characters" />
      <TextField v-model="confirm" label="Confirm new password" type="password" autocomplete="new-password" />
      <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {{ busy ? 'Please wait…' : 'Save new password' }}
      </button>
    </form>

    <template #footer>
      <NuxtLink to="/" class="underline underline-offset-2">← Back to log in</NuxtLink>
    </template>
  </AuthShell>
</template>

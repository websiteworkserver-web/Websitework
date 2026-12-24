<script setup lang="ts">
// A friend opened someone's invite link: they ask for an account, and the admin makes it.
const route = useRoute()
const code = computed(() => String(route.params.code ?? ''))

const { data: inviter, error: linkError } = await useFetch<{ name: string }>(() => `/api/invites/${code.value}`)

const name = ref('')
const email = ref('')
const contact = ref('')
const busy = ref(false)
const error = ref('')
const sent = ref(false)

async function ask() {
  busy.value = true
  error.value = ''
  try {
    await $fetch(`/api/invites/${code.value}`, { method: 'POST', body: { name: name.value, email: email.value, contact: contact.value } })
    sent.value = true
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

  <!-- Request sent -->
  <AuthShell v-else-if="sent" title="Request sent" :subtitle="`Thanks, ${name.trim()}. We’ll message you on ${contact.trim()} with your username and password.`">
    <p class="text-sm text-slate-600">This usually takes a few minutes.</p>
    <NuxtLink to="/" class="mt-5 block w-full rounded-xl bg-blue-50 py-3 text-center font-semibold text-blue-700 hover:bg-blue-100">Go to log in</NuxtLink>
  </AuthShell>

  <!-- Ask for an account -->
  <AuthShell v-else title="You’re invited" subtitle="Tell us who you are and we’ll make your account.">
    <div class="mb-5 flex items-center gap-3 rounded-2xl bg-blue-50 px-3.5 py-3 text-sm text-slate-700">
      <Avatar :name="inviter.name" />
      <p><b>{{ inviter.name }}</b> invited you to chat with us.</p>
    </div>

    <form class="space-y-4" @submit.prevent="ask">
      <TextField v-model="name" label="Your name" placeholder="e.g. Priya" autocomplete="name" />
      <TextField v-model="email" label="Email" type="email" placeholder="e.g. priya@gmail.com" autocomplete="email" />
      <TextField
        v-model="contact"
        label="Phone number (WhatsApp if you have it)"
        type="tel"
        placeholder="e.g. +977 98XXXXXXXX"
        autocomplete="tel"
        hint="So we can send you your username and password."
      />
      <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
      <button type="submit" :disabled="busy" class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
        {{ busy ? 'Please wait…' : 'Ask for an account' }}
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

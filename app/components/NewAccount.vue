<script setup lang="ts">
// Admin: make an account for someone, then send them their login in one tap.
// Opened from the "New account" button, or from a friend's request (then the name is filled in).
import type { AccountRequest } from '#shared/types/chat'

const open = defineModel<boolean>({ default: false })
const props = defineProps<{ request?: AccountRequest | null }>()
const emit = defineEmits<{ made: [] }>()

const name = ref('')
const email = ref('')
const phone = ref('')
const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')
const made = ref<{ name: string, username: string, password: string } | null>(null)
const copied = ref(false)

const WORDS = ['kite', 'moon', 'star', 'leaf', 'wave', 'rose', 'lime', 'bird', 'sun', 'rain', 'snow', 'gold']
const pick = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % n

// Easy to read out on a call: word-four digits.
function newPassword() {
  password.value = `${WORDS[pick(WORDS.length)]}-${String(1000 + pick(9000))}`
}

// A username from the name: "Priya Shah" → "priya_42".
function suggestUsername(from: string) {
  const base = from.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20)
  return base.length >= 2 ? `${base}_${String(10 + pick(90))}` : ''
}

let usernameTouched = false
watch(name, (n) => { if (!usernameTouched) username.value = suggestUsername(n) })

watch(open, (isOpen) => {
  if (!isOpen) return
  made.value = null
  error.value = ''
  copied.value = false
  usernameTouched = false
  name.value = props.request?.name ?? ''
  email.value = props.request?.email ?? ''
  phone.value = props.request?.contact ?? ''
  username.value = suggestUsername(name.value)
  newPassword()
}, { immediate: true })

const siteAddress = computed(() => import.meta.client ? window.location.host : '')
const message = computed(() => made.value
  ? `Hi ${made.value.name}, your Kylie Chat account is ready.\nOpen: ${siteAddress.value}\nUsername: ${made.value.username}\nPassword: ${made.value.password}`
  : '')

// Straight to their WhatsApp when we have their number, otherwise WhatsApp asks who to send it to.
const whatsappLink = computed(() => {
  const digits = phone.value.replace(/\D/g, '')
  return `https://wa.me/${digits.length >= 7 ? digits : ''}?text=${encodeURIComponent(message.value)}`
})

async function create() {
  busy.value = true
  error.value = ''
  try {
    const result = await $fetch<{ name: string, username: string }>('/api/admin/users', {
      method: 'POST',
      body: { name: name.value, email: email.value, phone: phone.value, username: username.value, password: password.value, requestId: props.request?.id }
    })
    made.value = { ...result, password: password.value }
    emit('made')
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(message.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    error.value = 'Couldn’t copy. Select the message and copy it yourself.'
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-account-title"
      @keydown.esc="open = false"
    >
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <!-- The form -->
        <template v-if="!made">
          <div class="flex items-center gap-3">
            <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1" /><path d="M19 8v6M16 11h6" /></svg>
            </span>
            <div class="min-w-0 flex-1">
              <h2 id="new-account-title" class="font-semibold text-slate-900">New account</h2>
              <p class="truncate text-sm text-slate-500">
                <template v-if="request">For {{ request.name }}<template v-if="request.invitedBy">, invited by {{ request.invitedBy }}</template></template>
                <template v-else>They log in with these details.</template>
              </p>
            </div>
            <button type="button" class="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100" aria-label="Close" @click="open = false">
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>

          <form class="mt-5 space-y-4" @submit.prevent="create">
            <TextField v-model="name" label="Name" placeholder="e.g. Emily Johnson" autocomplete="off" />
            <!-- A friend's request already has their email; it is used without being shown to staff. -->
            <TextField v-if="!request?.hasEmail" v-model="email" label="Email" type="email" placeholder="e.g. emily@gmail.com" autocomplete="off" />
            <TextField v-model="phone" label="Phone number" type="tel" placeholder="e.g. +1 234 567 8900" autocomplete="off" />
            <TextField v-model="username" label="Username" placeholder="e.g. emily" autocomplete="off" @input="usernameTouched = true" />
            <div>
              <TextField v-model="password" label="Password" autocomplete="off" hint="Made for you. You can type your own instead." />
              <button type="button" class="mt-1 text-sm font-medium text-blue-700 hover:underline" @click="newPassword">Make a new one</button>
            </div>
            <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
            <button type="submit" :disabled="busy" class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
              {{ busy ? 'Please wait…' : 'Create account' }}
            </button>
          </form>
        </template>

        <!-- Made: the login, ready to send -->
        <template v-else>
          <span class="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
          </span>
          <h2 id="new-account-title" class="mt-3 font-semibold text-slate-900">Account made for {{ made.name }}</h2>
          <p class="text-sm text-slate-500">Send this message so they can log in.</p>

          <p class="mt-4 select-all whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">{{ message }}</p>
          <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

          <div class="mt-4 grid grid-cols-2 gap-2">
            <a :href="whatsappLink" target="_blank" rel="noopener" class="flex items-center justify-center gap-2 rounded-xl bg-[#25a35a] py-3 font-semibold text-white hover:brightness-95">
              <svg viewBox="0 0 24 24" class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
              WhatsApp
            </a>
            <button type="button" class="flex items-center justify-center gap-2 rounded-xl bg-blue-50 py-3 font-semibold text-blue-700 hover:bg-blue-100" @click="copy">
              <svg viewBox="0 0 24 24" class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
              {{ copied ? 'Copied' : 'Copy message' }}
            </button>
          </div>
          <button type="button" class="mt-2 w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="open = false">Done</button>
        </template>
      </div>
    </div>
  </Teleport>
</template>

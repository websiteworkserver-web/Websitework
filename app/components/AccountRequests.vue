<script setup lang="ts">
// Admin inbox: friends who asked for an account through someone's invite link.
import type { AccountRequest } from '#shared/types/chat'

const emit = defineEmits<{ create: [request: AccountRequest] }>()

const requests = ref<AccountRequest[]>([])
const error = ref('')

async function load() {
  try {
    requests.value = await $fetch<AccountRequest[]>('/api/admin/requests')
  } catch {
    // try again on the next tick
  }
}

async function ignore(r: AccountRequest) {
  error.value = ''
  try {
    await $fetch(`/api/admin/requests/${r.id}`, { method: 'DELETE' })
    await load()
  } catch (err) {
    error.value = errorText(err)
  }
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  load()
  timer = setInterval(load, 10_000)
})
onBeforeUnmount(() => clearInterval(timer))

defineExpose({ load })
</script>

<template>
  <div v-if="requests.length" class="max-h-60 space-y-2 overflow-y-auto border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-slate-800">
    <p v-if="error" class="text-red-600">{{ error }}</p>
    <div v-for="r in requests" :key="r.id" class="flex flex-wrap items-center gap-2">
      <p class="min-w-0 flex-1">
        <b>{{ r.name }}</b> wants an account.
        <span class="text-slate-600"><template v-if="r.invitedBy">Invited by {{ r.invitedBy }} · </template>{{ r.contact }}<template v-if="r.email"> · {{ r.email }}</template></span>
      </p>
      <button type="button" class="rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700" @click="emit('create', r)">Create account</button>
      <button type="button" class="rounded-lg px-2 py-1.5 text-slate-600 hover:bg-amber-100" @click="ignore(r)">Ignore</button>
    </div>
  </div>
</template>

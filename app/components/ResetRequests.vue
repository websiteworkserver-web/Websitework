<script setup lang="ts">
// Admin inbox: people who forgot their password. The admin gives each one a one-time code.
import type { ResetRequest } from '#shared/types/chat'

const requests = ref<ResetRequest[]>([])
const given = ref<(ResetRequest & { code: string })[]>([])
const error = ref('')

async function load() {
  try {
    requests.value = await $fetch<ResetRequest[]>('/api/admin/resets')
  } catch {
    // try again on the next tick
  }
}

async function giveCode(r: ResetRequest) {
  error.value = ''
  try {
    const { code } = await $fetch<{ code: string }>(`/api/admin/resets/${r.userId}`, { method: 'POST' })
    given.value = [...given.value.filter(g => g.userId !== r.userId), { ...r, code }]
    await load()
  } catch (err) {
    error.value = errorText(err)
  }
}

async function ignore(r: ResetRequest) {
  error.value = ''
  try {
    await $fetch(`/api/admin/resets/${r.userId}`, { method: 'DELETE' })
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
</script>

<template>
  <div v-if="requests.length || given.length" class="max-h-60 space-y-2 overflow-y-auto border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-slate-800">
    <p v-if="error" class="text-red-600">{{ error }}</p>
    <div v-for="r in requests" :key="`ask-${r.userId}`" class="flex flex-wrap items-center gap-2">
      <p class="min-w-0 flex-1"><b>{{ r.name }}</b> (@{{ r.username }}) forgot their password. Make sure it’s really them.</p>
      <button type="button" class="rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700" @click="giveCode(r)">Get code</button>
      <button type="button" class="rounded-lg px-2 py-1.5 text-slate-600 hover:bg-amber-100" @click="ignore(r)">Ignore</button>
    </div>
    <div v-for="g in given" :key="`code-${g.userId}`" class="flex flex-wrap items-center gap-2">
      <p class="min-w-0 flex-1">
        Code for <b>{{ g.name }}</b>: <b class="select-all font-mono text-base">{{ g.code }}</b>. Call or text it to them. It works once, for 24 hours.
      </p>
      <button type="button" class="rounded-lg px-2 py-1.5 text-slate-600 hover:bg-amber-100" @click="given = given.filter(x => x !== g)">Done</button>
    </div>
  </div>
</template>

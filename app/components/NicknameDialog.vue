<script setup lang="ts">
// Admin: give someone a nickname, like Messenger's nicknames. Only the admin sees it;
// the person still sees their own name. Their profile photo can be removed here too.
import type { Conversation } from '#shared/types/chat'

const open = defineModel<boolean>({ default: false })
const props = defineProps<{ person: Conversation | null }>()
const emit = defineEmits<{ saved: [nickname: string | null], photoRemoved: [] }>()

const nickname = ref('')
const busy = ref(false)
const error = ref('')

watch(open, (isOpen) => {
  if (!isOpen) return
  error.value = ''
  nickname.value = props.person?.nickname ?? ''
}, { immediate: true })

// For a photo that isn't OK. They can add a new one.
async function removePhoto() {
  if (!props.person) return
  busy.value = true
  error.value = ''
  try {
    await $fetch(`/api/admin/users/${props.person.userId}/photo`, { method: 'DELETE' })
    emit('photoRemoved')
    open.value = false
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}

async function save(value: string) {
  if (!props.person) return
  busy.value = true
  error.value = ''
  try {
    const result = await $fetch<{ nickname: string | null }>(`/api/admin/users/${props.person.userId}/nickname`, {
      method: 'POST',
      body: { nickname: value }
    })
    emit('saved', result.nickname)
    open.value = false
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && person"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nickname-title"
      @keydown.esc="open = false"
    >
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div class="flex items-center gap-3">
          <Avatar :name="person.name" :photo="person.photo" />
          <div class="min-w-0 flex-1">
            <h2 id="nickname-title" class="font-semibold text-slate-900">Nickname</h2>
            <p class="truncate text-sm text-slate-500">For {{ person.realName }}. Only you see it.</p>
          </div>
          <button type="button" class="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100" aria-label="Close" @click="open = false">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <form class="mt-5 space-y-4" @submit.prevent="save(nickname)">
          <TextField v-model="nickname" label="Nickname" :placeholder="`e.g. ${person.realName} (VIP)`" autocomplete="off" />
          <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
          <button type="submit" :disabled="busy" class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            {{ busy ? 'Please wait…' : 'Save' }}
          </button>
          <button
            v-if="person.nickname"
            type="button"
            :disabled="busy"
            class="w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800 disabled:opacity-60"
            @click="save('')"
          >
            Remove nickname
          </button>
        </form>

        <div v-if="person.photo" class="mt-4 border-t border-slate-100 pt-4">
          <button
            type="button"
            :disabled="busy"
            class="w-full rounded-xl py-3 font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
            @click="removePhoto"
          >
            Remove their photo
          </button>
          <p class="mt-1 text-center text-xs text-slate-500">For a photo that isn’t OK. They can add a new one.</p>
        </div>
      </div>
    </div>
  </Teleport>
</template>

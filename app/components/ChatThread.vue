<script setup lang="ts">
// The message list + the typing box. Used by both the visitor page and the admin inbox.
const props = defineProps<{
  url: string | null // API address of this conversation
  me: 'user' | 'admin' // whose messages go on the right
  emptyText?: string
}>()

const { messages, loading, send } = useChat(() => props.url)

const text = ref('')
const image = ref<File | null>(null)
const preview = ref<string | null>(null)
const sending = ref(false)
const error = ref('')
const fileInput = ref<HTMLInputElement>()
const scroller = ref<HTMLElement>()

function pickImage(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0] ?? null
  setImage(file)
}

function setImage(file: File | null) {
  if (preview.value) URL.revokeObjectURL(preview.value)
  image.value = file
  preview.value = file ? URL.createObjectURL(file) : null
  if (fileInput.value) fileInput.value.value = ''
}

// Pasting a screenshot into the box attaches it.
function onPaste(e: ClipboardEvent) {
  const file = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith('image/'))
  if (file) setImage(file)
}

async function submit() {
  if (sending.value || (!text.value.trim() && !image.value)) return
  sending.value = true
  error.value = ''
  try {
    await send(text.value.trim(), image.value)
    text.value = ''
    setImage(null)
  } catch (err) {
    error.value = errorText(err)
  } finally {
    sending.value = false
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submit()
  }
}

// Keep the newest message in view.
watch(() => messages.value.length, async () => {
  await nextTick()
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight })
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div ref="scroller" class="flex-1 space-y-2 overflow-y-auto bg-slate-50 px-4 py-5">
      <p v-if="loading" class="py-10 text-center text-sm text-slate-400">Loading…</p>
      <p v-else-if="!messages.length" class="py-10 text-center text-sm text-slate-400">
        {{ emptyText ?? 'No messages yet. Say hello!' }}
      </p>

      <div
        v-for="m in messages"
        :key="m.id"
        class="flex"
        :class="m.sender === me ? 'justify-end' : 'justify-start'"
      >
        <div
          class="max-w-[80%] overflow-hidden rounded-2xl text-[15px] leading-snug shadow-sm sm:max-w-[65%]"
          :class="m.sender === me
            ? 'rounded-br-md bg-blue-600 text-white'
            : 'rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200'"
        >
          <a v-if="m.image" :href="m.image" target="_blank" rel="noopener">
            <img :src="m.image" alt="Shared picture" class="max-h-72 w-full object-cover">
          </a>
          <div class="px-3.5 py-2">
            <p v-if="m.text" class="whitespace-pre-wrap break-words">{{ m.text }}</p>
            <p class="mt-0.5 text-right text-[11px]" :class="m.sender === me ? 'text-blue-100' : 'text-slate-400'">
              {{ formatTime(m.createdAt) }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <form class="border-t border-slate-200 bg-white p-3" @submit.prevent="submit">
      <div v-if="preview" class="mb-2 flex items-center gap-2">
        <div class="relative">
          <img :src="preview" alt="Picture to send" class="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200">
          <button
            type="button"
            class="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-xs text-white"
            aria-label="Remove picture"
            @click="setImage(null)"
          >
            ✕
          </button>
        </div>
        <span class="text-xs text-slate-500">Picture ready to send</span>
      </div>
      <p v-if="error" class="mb-2 text-sm text-red-600">{{ error }}</p>

      <div class="flex items-end gap-2">
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/gif,image/webp" class="hidden" @change="pickImage">
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-blue-600"
          aria-label="Attach a picture"
          title="Attach a picture"
          @click="fileInput?.click()"
        >
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="9" cy="10" r="2" />
            <path d="m21 16-5-5-9 9" />
          </svg>
        </button>
        <textarea
          v-model="text"
          rows="1"
          placeholder="Type a message…"
          class="max-h-32 min-h-11 flex-1 resize-none rounded-3xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[15px] outline-none focus:border-blue-400 focus:bg-white"
          @keydown="onKeydown"
          @paste="onPaste"
        />
        <button
          type="submit"
          :disabled="sending || (!text.trim() && !image)"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-300"
          aria-label="Send"
        >
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" /></svg>
        </button>
      </div>
    </form>
  </div>
</template>

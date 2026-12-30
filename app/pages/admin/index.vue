<script setup lang="ts">
// The admin inbox: everyone who wrote on the left, the open conversation on the right.
import type { AccountRequest, Conversation } from '#shared/types/chat'

definePageMeta({ middleware: 'admin' })

const { clear, user } = useUserSession()
const conversations = ref<Conversation[]>([])
// The open chat lives in the address (/admin?chat=5), like a page of its own.
// So the phone's Back button closes the chat and returns to the list, instead of leaving the app.
const route = useRoute()
const router = useRouter()
const selectedId = computed(() => Number(route.query.chat) || null)
let openedHere = false // true if we added the chat to the history, so Back can take it off again
const search = ref('')

// Filters above the list, like Messenger: everyone, or only unread.
type Filter = 'all' | 'unread'
const filter = ref<Filter>('all')
// Next to the filters: Materials, the admin's saved pictures, shown in place of the list.
const showMaterials = ref(false)
function pickFilter(f: Filter) {
  filter.value = f
  showMaterials.value = false
}
const filters = computed(() => [
  { id: 'all' as const, label: 'All', count: 0 },
  { id: 'unread' as const, label: 'Unread', count: conversations.value.filter(isUnread).length }
])
const emptyFilterText: Record<Filter, string> = {
  all: 'Nobody matches that name.',
  unread: 'No unread messages. You’re all caught up.'
}

const selected = computed(() => conversations.value.find(c => c.userId === selectedId.value) ?? null)
const threadUrl = computed(() => selectedId.value ? `/api/admin/conversations/${selectedId.value}/messages` : null)
const shown = computed(() => {
  const q = search.value.trim().toLowerCase()
  return conversations.value.filter((c) => {
    if (q && !c.name.toLowerCase().includes(q) && !c.realName.toLowerCase().includes(q)) return false
    // The open chat stays in the list, so it doesn't vanish the moment it's read or answered.
    if (c.userId === selectedId.value) return true
    if (filter.value === 'unread') return isUnread(c)
    return true
  })
})
const isUnread = (c: Conversation) => c.unread > 0 || !!c.markedUnread
const totalUnread = computed(() => conversations.value.reduce((n, c) => n + (c.unread || (c.markedUnread ? 1 : 0)), 0))

const { playDing } = useSound()
let firstLoad = true

async function loadInbox() {
  try {
    const list = await $fetch<Conversation[]>('/api/admin/conversations')
    // Ding when someone has written since the last check.
    const before = new Map(conversations.value.map(c => [c.userId, c.unread]))
    if (!firstLoad && list.some(c => c.unread > (before.get(c.userId) ?? 0))) playDing()
    firstLoad = false
    // Only redraw the inbox when something in it changed.
    if (JSON.stringify(list) !== JSON.stringify(conversations.value)) conversations.value = list
  } catch {
    // try again on the next tick
  }
}

watch(selectedId, (id) => { if (!id) openedHere = false })

function closeChat() {
  if (openedHere) {
    openedHere = false
    router.back()
  } else {
    router.replace({ query: { ...route.query, chat: undefined } })
  }
}

function open(id: number) {
  if (selectedId.value !== id) {
    const to = { query: { ...route.query, chat: String(id) } }
    // From the list: a new step in history. Switching chats on a computer: replace it, so Back still goes to the list.
    if (selectedId.value) router.replace(to)
    else {
      router.push(to)
      openedHere = true
    }
  }
  const c = conversations.value.find(c => c.userId === id)
  if (c) {
    c.unread = 0
    c.markedUnread = false
  }
}

let timer: ReturnType<typeof setInterval> | undefined
// Materials loads in the background, so opening it is instant.
const materials = useMaterials()
onMounted(() => {
  loadInbox()
  materials.load()
  timer = setInterval(loadInbox, 3000)
})
onBeforeUnmount(() => clearInterval(timer))

useHead(() => ({ title: totalUnread.value ? `(${totalUnread.value}) Admin inbox` : 'Admin inbox' }))

const settingsOpen = ref(false)
useClearOnOpen()

// News for players (staff and management), and Kylie's photo (management only).
const newsOpen = ref(false)
const kylieOpen = ref(false)
const { photo: kylie } = useKyliePhoto()
const headerNote = computed(() => [user.value?.manager ? 'Management' : '', totalUnread.value ? `${totalUnread.value} new` : ''].filter(Boolean).join(', '))

// The admin's own nickname for the open person, shown in the inbox in place of their name.
const nicknameOpen = ref(false)
// Like Messenger: close the chat and leave it bold in the list, to come back to later.
const toast = ref('')
async function markUnread() {
  const person = selected.value
  if (!person) return
  closeChat()
  await nextTick() // the chat stops checking for messages first, or that check would mark it read again
  person.markedUnread = true
  try {
    await $fetch(`/api/admin/conversations/${person.userId}/unread`, { method: 'POST' })
    toast.value = 'Marked as unread'
  } catch (err) {
    person.markedUnread = false
    toast.value = errorText(err)
  }
  setTimeout(() => { toast.value = '' }, 1800)
}

function photoRemoved() {
  if (selected.value) selected.value.photo = null
  loadInbox()
}
function nicknameSaved(nickname: string | null) {
  const c = selected.value
  if (c) {
    c.nickname = nickname
    c.name = nickname || c.realName
  }
  loadInbox()
}

// Management only: delete a test account (or someone who's gone) with their whole chat.
const deleteOpen = ref(false)
const deleting = ref(false)
const deleteError = ref('')
function askDelete() {
  deleteError.value = ''
  deleteOpen.value = true
}
async function deleteAccount() {
  const person = selected.value
  if (!person) return
  deleting.value = true
  deleteError.value = ''
  try {
    await $fetch(`/api/admin/users/${person.userId}`, { method: 'DELETE' })
    deleteOpen.value = false
    conversations.value = conversations.value.filter(c => c.userId !== person.userId)
    router.replace({ query: { ...route.query, chat: undefined } })
    loadInbox()
  } catch (err) {
    deleteError.value = errorText(err)
  } finally {
    deleting.value = false
  }
}

// Making an account for a friend who asked through an invite link
const newAccountOpen = ref(false)
const newAccountFor = ref<AccountRequest | null>(null)
const accountRequests = ref<{ load: () => Promise<void> } | null>(null)
function newAccount(request: AccountRequest) {
  newAccountFor.value = request
  newAccountOpen.value = true
}
function accountMade() {
  accountRequests.value?.load()
  loadInbox()
}

async function logout() {
  await stopNotifications()
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/admin/login')
}
</script>

<template>
  <div class="flex h-[var(--app-height,100dvh)] flex-col">
    <!-- On phones an open chat gets the whole screen, like Messenger; the back arrow returns here. -->
    <header class="items-center gap-1 bg-blue-600 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white md:flex" :class="selectedId ? 'hidden' : 'flex'">
      <div class="mr-auto min-w-0">
        <p class="text-lg font-semibold leading-tight">Admin inbox</p>
        <p v-if="headerNote" class="truncate text-xs text-blue-100">{{ headerNote }}</p>
      </div>
      <button class="flex shrink-0 items-center gap-1.5 rounded-full p-2.5 text-sm font-medium text-blue-50 hover:bg-white/15 sm:px-3.5" aria-label="News for players" @click="newsOpen = true">
        <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" /></svg>
        <span class="hidden sm:inline">News</span>
      </button>
      <button v-if="user?.manager" class="relative mx-1 h-10 w-10 shrink-0 rounded-full" aria-label="Kylie’s photo" @click="kylieOpen = true">
        <img :src="kylie" alt="" class="h-10 w-10 rounded-full bg-amber-100 object-cover ring-2 ring-white/40">
        <span class="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-blue-700 ring-2 ring-blue-600">
          <svg viewBox="0 0 24 24" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
        </span>
      </button>
      <button class="shrink-0 rounded-full p-2.5 text-blue-50 hover:bg-white/15" aria-label="Notification settings" @click="settingsOpen = true">
        <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      </button>
      <button class="shrink-0 rounded-full px-3 py-2.5 text-sm text-blue-50 hover:bg-white/15" @click="logout">Log out</button>
    </header>
    <div :class="selectedId ? 'hidden md:block' : ''"><NotifyBar /></div>
    <ClientOnly><NotifySettings v-model="settingsOpen" /></ClientOnly>
    <ClientOnly><NewAccount v-model="newAccountOpen" :request="newAccountFor" @made="accountMade" /></ClientOnly>
    <ClientOnly><NicknameDialog v-model="nicknameOpen" :person="selected" @saved="nicknameSaved" @photo-removed="photoRemoved" /></ClientOnly>
    <ClientOnly><NewsDialog v-model="newsOpen" /></ClientOnly>
    <ClientOnly v-if="user?.manager"><KyliePhotoDialog v-model="kylieOpen" /></ClientOnly>
    <AccountRequests ref="accountRequests" @create="newAccount" />

    <div class="flex min-h-0 flex-1">
      <!-- Conversation list (hidden on phones while a chat is open) -->
      <aside
        class="w-full flex-col border-r border-slate-200 bg-white md:flex md:w-80"
        :class="selectedId ? 'hidden' : 'flex'"
      >
        <div class="border-b border-slate-100 p-3">
          <!-- Always there, so the chips never jump. Typing a name goes back to the list. -->
          <input
            v-model="search"
            placeholder="Search people…"
            @input="showMaterials = false"
            class="w-full rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-base outline-none focus:border-blue-400 focus:bg-white"
          >
          <div class="mt-3 flex gap-2 overflow-x-auto" role="tablist" aria-label="Filter conversations">
            <button
              v-for="f in filters"
              :key="f.id"
              type="button"
              role="tab"
              :aria-selected="!showMaterials && filter === f.id"
              class="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition duration-150 active:scale-95"
              :class="!showMaterials && filter === f.id ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
              @click="pickFilter(f.id)"
            >
              {{ f.label }}
              <span
                v-if="f.count"
                class="flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold"
                :class="!showMaterials && filter === f.id ? 'bg-white text-blue-700' : 'bg-blue-600 text-white'"
              >{{ f.count }}</span>
            </button>
            <span class="my-1 w-px shrink-0 bg-slate-200" aria-hidden="true" />
            <button
              type="button"
              role="tab"
              :aria-selected="showMaterials"
              class="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition duration-150 active:scale-95"
              :class="showMaterials ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
              @click="showMaterials = true"
            >
              <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" />
              </svg>
              Materials
            </button>
          </div>
        </div>
        <!-- Switching between the list and Materials: a quick fade, no jump -->
        <Transition
          mode="out-in"
          enter-active-class="transition duration-150 ease-out"
          enter-from-class="opacity-0 translate-y-1"
          leave-active-class="transition duration-100 ease-in"
          leave-to-class="opacity-0"
        >
        <div v-if="showMaterials" key="materials" class="flex-1 overflow-y-auto p-4">
          <MaterialsSection />
        </div>
        <div v-else key="list" class="flex-1 space-y-0.5 overflow-y-auto p-2">
          <p v-if="!conversations.length" class="p-6 text-center text-sm text-slate-500">
            No messages yet. When someone writes, they'll show up here.
          </p>
          <p v-else-if="!shown.length" class="p-6 text-center text-sm text-slate-500">
            {{ search.trim() ? 'Nobody matches that name.' : emptyFilterText[filter] }}
          </p>
          <button
            v-for="c in shown"
            :key="c.userId"
            class="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-slate-50"
            :class="c.userId === selectedId ? 'bg-blue-50 hover:bg-blue-50' : ''"
            @click="open(c.userId)"
          >
            <Avatar :name="c.name" :photo="c.photo" />
            <div class="min-w-0 flex-1">
              <div class="flex items-baseline gap-2">
                <span class="truncate" :class="isUnread(c) ? 'font-bold text-slate-900' : 'font-medium text-slate-700'">{{ c.name }}</span>
                <span v-if="c.invited" class="shrink-0 rounded-full bg-blue-50 px-2 py-px text-xs text-blue-700">Invited {{ c.invited }}</span>
                <span class="ml-auto shrink-0 text-xs text-slate-500">{{ formatShort(c.lastAt) }}</span>
              </div>
              <div class="flex items-center gap-2">
                <span v-if="c.typing" class="truncate text-sm font-medium text-blue-600">typing…</span>
                <span v-else class="truncate text-sm" :class="isUnread(c) ? 'font-medium text-slate-800' : 'text-slate-500'">{{ c.lastText }}</span>
                <span v-if="c.markedUnread" class="ml-auto h-3 w-3 shrink-0 rounded-full bg-blue-600" aria-label="Marked unread" />
                <span v-if="c.unread" class="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[11px] font-semibold text-white">{{ c.unread }}</span>
              </div>
            </div>
          </button>
        </div>
        </Transition>
      </aside>

      <!-- Open conversation -->
      <section class="min-w-0 flex-1 flex-col bg-white md:flex" :class="selectedId ? 'flex' : 'hidden'">
        <template v-if="selected">
          <div class="flex items-center gap-3 border-b border-slate-200 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-3">
            <button class="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-xl text-blue-600 hover:bg-blue-50 md:hidden" aria-label="Back" @click="closeChat">←</button>
            <Avatar :name="selected.name" :photo="selected.photo" />
            <div class="min-w-0 flex-1">
              <p class="truncate font-semibold leading-tight">{{ selected.name }}</p>
              <p v-if="selected.nickname && selected.realName" class="truncate text-xs text-slate-500">{{ selected.realName }}</p>
              <p v-else-if="!user?.manager" class="truncate text-xs text-slate-500">Registered user</p>
            </div>
            <button
              type="button"
              class="flex shrink-0 items-center gap-1.5 rounded-full p-2.5 text-sm font-medium text-blue-700 hover:bg-blue-50 sm:px-3.5 sm:py-2"
              aria-label="Mark unread"
              title="Mark unread"
              @click="markUnread"
            >
              <svg viewBox="0 0 24 24" class="h-5 w-5 sm:h-[18px] sm:w-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.5A8 8 0 1 1 12.5 4" /><path d="M9.4 19.1 4 20l1-4.6" /><circle cx="19" cy="5" r="2.5" fill="currentColor" /></svg>
              <span class="hidden sm:inline">Mark unread</span>
            </button>
            <button
              type="button"
              class="flex shrink-0 items-center gap-1.5 rounded-full p-2.5 text-sm font-medium text-blue-700 hover:bg-blue-50 sm:px-3.5 sm:py-2"
              :aria-label="selected.nickname ? 'Change nickname' : 'Add nickname'"
              @click="nicknameOpen = true"
            >
              <svg viewBox="0 0 24 24" class="h-5 w-5 sm:h-[18px] sm:w-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
              <span class="hidden sm:inline">Nickname</span>
            </button>
            <button
              v-if="user?.manager"
              type="button"
              class="flex shrink-0 items-center gap-1.5 rounded-full p-2.5 text-sm font-medium text-red-600 hover:bg-red-50 sm:px-3.5 sm:py-2"
              aria-label="Delete account"
              @click="askDelete"
            >
              <svg viewBox="0 0 24 24" class="h-5 w-5 sm:h-[18px] sm:w-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
              <span class="hidden sm:inline">Delete</span>
            </button>
          </div>
          <div v-if="user?.manager && (selected.phone || selected.email)" class="grid gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3 sm:grid-cols-2">
            <a v-if="selected.phone" :href="`tel:${selected.phone}`" class="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 hover:border-blue-300">
              <span class="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Phone</span>
              <span class="block break-all text-sm font-medium text-slate-900">{{ selected.phone }}</span>
            </a>
            <a v-if="selected.email" :href="`mailto:${selected.email}`" class="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 hover:border-blue-300">
              <span class="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Email</span>
              <span class="block break-all text-sm font-medium text-slate-900">{{ selected.email }}</span>
            </a>
          </div>
          <!-- Are you sure? Deleting can't be undone. -->
          <Teleport to="body">
            <div
              v-if="deleteOpen"
              class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-title"
              @keydown.esc="deleteOpen = false"
            >
              <div class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
                <h2 id="delete-title" class="font-semibold text-slate-900">Delete {{ selected.name }}’s account?</h2>
                <p class="mt-1 text-sm text-slate-600">Their chat, pictures and voice messages are erased too. This can’t be undone.</p>
                <p v-if="deleteError" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ deleteError }}</p>
                <button type="button" :disabled="deleting" class="mt-5 w-full rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-60" @click="deleteAccount">
                  {{ deleting ? 'Deleting…' : 'Delete account' }}
                </button>
                <button type="button" class="mt-2 w-full rounded-xl py-3 font-medium text-slate-600 hover:bg-slate-50" @click="deleteOpen = false">Cancel</button>
              </div>
            </div>
          </Teleport>
          <!-- The key gives each person their own box, so a half-written reply can never go to someone else. -->
          <ChatThread :key="selected.userId" :url="threadUrl" me="admin" :other-name="selected.name" />
        </template>
        <div v-else class="flex flex-1 items-center justify-center chat-backdrop text-sm text-slate-500">
          Pick a conversation on the left.
        </div>
      </section>
    </div>
    <p v-if="toast" class="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg" role="status">{{ toast }}</p>
  </div>
</template>

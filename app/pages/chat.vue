<script setup lang="ts">
// A visitor's conversation with the team, who visitors know as Kylie.
definePageMeta({ middleware: 'visitor', layout: 'player' })

const { user } = useUserSession()
const { photo: kylie } = useKyliePhoto()

const { data: days } = await useFetch('/api/erase-days')
const notice = computed(() => {
  const { pictures = 0, videos = 0, messages = 0 } = days.value ?? {}
  // A picture or video goes with its message, so it never outlives the message.
  const upTo = (n: number) => n && messages ? Math.min(n, messages) : n || messages
  const pictureDays = upTo(pictures)
  const videoDays = upTo(videos)
  if (!pictureDays && !videoDays) return ''
  const parts = [
    pictureDays && `Pictures and voice messages are erased after ${pictureDays} days`,
    videoDays && `videos ${pictureDays ? '' : 'are erased '}after ${videoDays} days`,
    messages && `messages after ${messages} days`
  ].filter(Boolean) as string[]
  const first = parts[0]!.charAt(0).toUpperCase() + parts[0]!.slice(1)
  const rest = parts.slice(1)
  const sentence = rest.length ? `${first}${rest.length > 1 ? `, ${rest.slice(0, -1).join(', ')},` : ','} and ${rest.at(-1)}` : first
  return `${sentence}. Save anything you need.`
})

// "News from Kylie": a note the team writes. Hiding it keeps it hidden until they write a new one.
const { data: news } = await useFetch<{ text: string, at: number }>('/api/news', { key: 'news' })
const hiddenNewsAt = ref(-1)
onMounted(() => { hiddenNewsAt.value = Number(localStorage.getItem('news-hidden-at') ?? 0) })
const showNews = computed(() => !!news.value?.text && hiddenNewsAt.value !== -1 && news.value.at !== hiddenNewsAt.value)
function hideNews() {
  hiddenNewsAt.value = news.value?.at ?? 0
  localStorage.setItem('news-hidden-at', String(hiddenNewsAt.value))
}

// The first-visit greeting uses the phone's own clock, so it's worked out on the phone.
const greeting = ref('Hi')
onMounted(() => {
  const hour = new Date().getHours()
  greeting.value = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : hour >= 18 && hour < 23 ? 'Good evening' : 'Hi'
})
const firstName = computed(() => (user.value?.name ?? '').trim().split(/\s+/)[0] || 'there')

const STARTERS = ['Hi Kylie! 👋', 'I need help with my account', 'How do I invite a friend?']
const QUICK_REPLIES = ['Thanks! 🙏', 'Okay 👍', 'One more question', 'Talk later']

const settingsOpen = ref(false)
useClearOnOpen()
</script>

<template>
  <header class="flex items-center gap-3 bg-gradient-to-r from-blue-700 via-blue-600 to-sky-500 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
    <span class="relative shrink-0">
      <img :src="kylie" alt="Kylie" class="h-11 w-11 rounded-full bg-amber-100 object-cover">
      <span class="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-blue-600" />
    </span>
    <div class="min-w-0 flex-1">
      <p class="font-semibold leading-tight">Kylie</p>
      <p class="truncate text-xs text-blue-100"><span class="font-medium text-white">Online now</span>, replies in about 2 min</p>
    </div>
    <button class="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25" aria-label="Notification settings" @click="settingsOpen = true">
      <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
    </button>
  </header>

  <NotifyBar />
  <ClientOnly><NotifySettings v-model="settingsOpen" /></ClientOnly>

  <!-- News from Kylie -->
  <ClientOnly>
    <aside v-if="showNews" class="mx-3 mt-3 flex items-start gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-amber-100 px-3.5 py-3">
      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
        <svg viewBox="0 0 24 24" class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" /></svg>
      </span>
      <div class="min-w-0 flex-1">
        <p class="text-[15px] font-semibold text-amber-900">News from Kylie</p>
        <p class="mt-0.5 whitespace-pre-wrap text-sm leading-snug text-amber-950/90 [overflow-wrap:anywhere]">{{ news?.text }}</p>
      </div>
      <button type="button" class="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-amber-700 hover:bg-amber-200/60" aria-label="Hide news" @click="hideNews">
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </aside>
  </ClientOnly>

  <p v-if="notice" class="border-b border-slate-100 bg-white px-4 py-2 text-balance text-center text-xs text-slate-500">{{ notice }}</p>

  <ChatThread
    url="/api/messages"
    me="user"
    other-name="Kylie"
    :other-photo="kylie"
    :quick-replies="QUICK_REPLIES"
    wait-note
    :bottom-inset="false"
  >
    <template #empty="{ send }">
      <span class="relative mb-4 inline-block">
        <img :src="kylie" alt="Kylie" class="h-20 w-20 rounded-full bg-amber-100 object-cover shadow-lg shadow-blue-900/10">
        <span class="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-emerald-400 ring-[3px] ring-[#f1f5fc]" />
      </span>
      <h2 class="text-xl font-semibold text-slate-900">{{ greeting }}, {{ firstName }} 👋</h2>
      <p class="mx-auto mt-1.5 max-w-xs text-[15px] leading-snug text-slate-500">
        This is your private chat with Kylie. She’s here 24/7. Tap a message to start, or type your own.
      </p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <button
          v-for="s in STARTERS"
          :key="s"
          type="button"
          class="rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-100 active:scale-95"
          @click="send(s)"
        >
          {{ s }}
        </button>
      </div>
      <p class="mt-5 text-[13px] text-slate-500">Only you and Kylie can see this chat.</p>
    </template>
  </ChatThread>
</template>

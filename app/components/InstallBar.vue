<script setup lang="ts">
// "Click here to install" bar at the top of the welcome page.
// Hidden only inside the installed app itself.
// If the browser's own Install box is ready, the button opens it; otherwise it shows the steps.
// The admin login page uses it too, for the Kylie Admin app.
withDefaults(defineProps<{ appName?: string }>(), { appName: 'Kylie Chat' })
const { canInstall, install } = useInstallApp()
const showSteps = ref(false)

async function onClick() {
  const shown = await install()
  if (!shown) showSteps.value = true
}
</script>

<template>
  <div v-if="canInstall" class="flex justify-center border-b border-white/20 bg-blue-700/20 px-4 py-3">
    <button
      type="button"
      class="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 shadow-lg shadow-blue-900/25 transition hover:bg-blue-50 active:scale-[0.98]"
      @click="onClick"
    >
      <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
      </svg>
      Click here to install
    </button>
  </div>

  <!-- Steps, for when the browser's own Install box isn't available -->
  <Teleport to="body">
    <div
      v-if="showSteps"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-title"
      @click.self="showSteps = false"
    >
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div class="flex items-center gap-3">
          <img src="/icon-192.png" alt="" class="h-12 w-12 rounded-xl">
          <div>
            <h2 id="install-title" class="font-semibold text-slate-900">Install {{ appName }}</h2>
            <p class="text-sm text-slate-500">Free, and it takes a few seconds.</p>
          </div>
        </div>

        <InstallSteps :app-name="appName" class="mt-5" />

        <button
          type="button"
          class="mt-6 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700"
          @click="showSteps = false"
        >
          Got it
        </button>
      </div>
    </div>
  </Teleport>
</template>

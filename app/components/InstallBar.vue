<script setup lang="ts">
// "Click here to install" bar at the top of the welcome page.
// Hidden only inside the installed app itself.
// If the browser's own Install box is ready, the button opens it; otherwise it shows the steps.
const { canInstall, browser, install } = useInstallApp()
const showSteps = ref(false)

async function onClick() {
  const shown = await install()
  if (!shown) showSteps.value = true
}

const done = 'Kylie Chat now opens from its own icon, like any app.'
const steps = computed(() => {
  switch (browser.value) {
    case 'ios':
      return [
        { icon: 'share', text: 'Tap the Share button in your browser’s toolbar.' },
        { icon: 'plus', text: 'Scroll down and tap “Add to Home Screen”.' },
        { icon: 'check', text: `Tap “Add”. ${done}` }
      ]
    case 'mac-safari':
      return [
        { icon: 'share', text: 'Click the Share button in Safari’s toolbar, or open the File menu.' },
        { icon: 'dock', text: 'Choose “Add to Dock”.' },
        { icon: 'check', text: `Click “Add”. ${done}` }
      ]
    case 'android':
      return [
        { icon: 'menu', text: 'Tap the ⋮ menu at the top right of your browser.' },
        { icon: 'plus', text: 'Tap “Install app” or “Add to Home screen”.' },
        { icon: 'check', text: `Tap “Install”. ${done}` }
      ]
    case 'edge':
      return [
        { icon: 'install', text: 'Click the install icon at the right end of the address bar.' },
        { icon: 'menu', text: 'No icon? Open the ⋯ menu, then Apps, then “Install this site as an app”.' },
        { icon: 'check', text: `Click “Install”. ${done}` }
      ]
    case 'chrome':
      return [
        { icon: 'install', text: 'Click the install icon at the right end of the address bar.' },
        { icon: 'menu', text: 'No icon? Open the ⋮ menu, then “Cast, save and share”, then “Install page as app”.' },
        { icon: 'check', text: `Click “Install”. ${done}` }
      ]
    default:
      return [
        { icon: 'menu', text: 'Open your browser’s menu and look for “Install” or “Add to Home Screen”.' },
        { icon: 'install', text: 'Don’t see it? Open this page in Chrome, Edge or Safari instead.' },
        { icon: 'check', text: `Confirm, and ${done.charAt(0).toLowerCase()}${done.slice(1)}` }
      ]
  }
})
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
            <h2 id="install-title" class="font-semibold text-slate-900">Install Kylie Chat</h2>
            <p class="text-sm text-slate-500">Free, and it takes a few seconds.</p>
          </div>
        </div>

        <ol class="mt-5 space-y-3">
          <li v-for="(step, i) in steps" :key="i" class="flex items-start gap-3">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <template v-if="step.icon === 'share'">
                  <path d="M12 3v12M8 7l4-4 4 4" />
                  <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
                </template>
                <template v-else-if="step.icon === 'plus'">
                  <rect x="4" y="4" width="16" height="16" rx="3" />
                  <path d="M12 8v8M8 12h8" />
                </template>
                <template v-else-if="step.icon === 'dock'">
                  <rect x="3" y="4" width="18" height="12" rx="2" />
                  <path d="M7 20h10" />
                </template>
                <template v-else-if="step.icon === 'menu'">
                  <circle cx="12" cy="5" r="1.5" />
                  <circle cx="12" cy="12" r="1.5" />
                  <circle cx="12" cy="19" r="1.5" />
                </template>
                <template v-else-if="step.icon === 'install'">
                  <rect x="3" y="4" width="18" height="14" rx="2" />
                  <path d="M12 8v6M9 11l3 3 3-3" />
                </template>
                <path v-else d="M5 12l5 5 9-10" />
              </svg>
            </span>
            <span class="pt-1 text-sm text-slate-700">{{ step.text }}</span>
          </li>
        </ol>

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

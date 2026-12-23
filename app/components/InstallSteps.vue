<script setup lang="ts">
// The install steps for this browser, each with a small picture. Used by the install bar and the popup.
const props = defineProps<{ appName: string }>()
const steps = useInstallSteps(props.appName)
</script>

<template>
<ol class="space-y-3">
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
</template>

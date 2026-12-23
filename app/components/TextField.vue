<script setup lang="ts">
const props = defineProps<{ label: string, type?: string, placeholder?: string, autocomplete?: string, hint?: string }>()
const model = defineModel<string>({ default: '' })

// Password fields get an eye button to show what was typed, like Facebook.
const isPassword = computed(() => props.type === 'password')
const shown = ref(false)
const id = useId()
const inputType = computed(() => isPassword.value && shown.value ? 'text' : (props.type ?? 'text'))
</script>

<template>
  <div>
    <label :for="id" class="mb-1 block text-sm font-medium text-slate-700">{{ label }}</label>
    <span class="relative block">
      <input
        :id="id"
        v-model="model"
        :type="inputType"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-base outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
        :class="{ 'pr-12': isPassword }"
      >
      <button
        v-if="isPassword"
        type="button"
        class="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 hover:text-slate-800"
        :aria-label="shown ? 'Hide password' : 'Show password'"
        :aria-pressed="shown"
        @click="shown = !shown"
      >
        <!-- Open eye = tap to show; crossed eye = tap to hide -->
        <svg v-if="!shown" viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <svg v-else viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10.7 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.2 3.2" />
          <path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          <path d="m2 2 20 20" />
        </svg>
      </button>
    </span>
    <span v-if="hint" class="mt-1 block text-xs text-slate-500">{{ hint }}</span>
  </div>
</template>

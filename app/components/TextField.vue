<script setup lang="ts">
defineProps<{ label: string, type?: string, placeholder?: string, autocomplete?: string, hint?: string }>()
const model = defineModel<string>({ default: '' })
</script>

<template>
  <label class="block">
    <span class="mb-1 block text-sm font-medium text-slate-700">{{ label }}</span>
    <input
      v-model="model"
      :type="type ?? 'text'"
      :placeholder="placeholder"
      :autocomplete="autocomplete"
      class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[15px] outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
    >
    <span v-if="hint" class="mt-1 block text-xs text-slate-400">{{ hint }}</span>
  </label>
</template>

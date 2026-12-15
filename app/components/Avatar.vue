<script setup lang="ts">
defineProps<{ name: string, tone?: 'blue' | 'slate', size?: 'sm' | 'md' }>()
</script>

<template>
  <div
    class="flex shrink-0 items-center justify-center rounded-full font-semibold"
    :class="[
      tone === 'slate' ? 'bg-slate-200 text-slate-600' : 'bg-blue-600 text-white',
      size === 'sm' ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm'
    ]"
  >
    {{ initials(name) }}
  </div>
</template>

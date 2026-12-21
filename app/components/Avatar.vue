<script setup lang="ts">
const props = defineProps<{ name: string }>()

// Each person always gets the same colour, so the admin can tell people apart at a glance.
const COLOURS = ['bg-blue-600', 'bg-teal-700', 'bg-violet-600', 'bg-rose-600', 'bg-amber-700', 'bg-cyan-700']
const colour = computed(() => {
  let n = 0
  for (const letter of props.name) n = (n * 31 + letter.codePointAt(0)!) % 997
  return COLOURS[n % COLOURS.length]
})
</script>

<template>
  <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white" :class="colour">
    {{ initials(name) }}
  </div>
</template>

<script setup lang="ts">
// A person's photo, or their initials in a colour when they haven't added one.
// size: Tailwind classes for the circle, and a text size for the initials if it should not be small.
const props = withDefaults(defineProps<{ name: string, photo?: string | null, size?: string }>(), { size: 'h-11 w-11' })

// Each person always gets the same colour, so the admin can tell people apart at a glance.
const COLOURS = ['bg-blue-600', 'bg-teal-700', 'bg-violet-600', 'bg-rose-600', 'bg-amber-700', 'bg-cyan-700']
const colour = computed(() => {
  let n = 0
  for (const letter of props.name) n = (n * 31 + letter.codePointAt(0)!) % 997
  return COLOURS[n % COLOURS.length]
})
const textSize = computed(() => /(^|\s)text-(xs|sm|base|lg|[2-9]?xl)\b/.test(props.size) ? '' : 'text-sm')
</script>

<template>
  <img v-if="photo" :src="photo" :alt="name" class="shrink-0 rounded-full bg-slate-200 object-cover" :class="size">
  <div v-else class="flex shrink-0 items-center justify-center rounded-full font-semibold text-white" :class="[colour, textSize, size]">
    {{ initials(name) }}
  </div>
</template>

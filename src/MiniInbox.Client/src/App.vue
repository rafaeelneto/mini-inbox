<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useRoute } from 'vue-router'

// Picks the layout named by the route's meta.layout (a file in src/layouts),
// falling back to the signed-in shell. See docs/routing.md.
const layouts = Object.fromEntries(
  Object.entries(import.meta.glob<{ default: Component }>('./layouts/*.vue', { eager: true }))
    .map(([path, mod]) => [path.slice('./layouts/'.length, -'.vue'.length), mod.default]),
)

const route = useRoute()
const layout = computed(() => layouts[route.meta.layout ?? 'default'] ?? layouts.default)
</script>

<template>
  <component :is="layout">
    <RouterView />
  </component>
</template>

<script setup lang="ts">
import { computed, useAttrs, useSlots, type Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import PhSpinnerGap from '~icons/ph/spinner-gap'
import UiIcon from './UiIcon.vue'

const props = withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'link'
  size?: 'sm' | 'md'
  /** Defaults to "button" so a button inside a form never submits by accident. */
  type?: 'button' | 'submit' | 'reset'
  /** Shows a spinner and blocks clicks; the label stays, so the accessible name doesn't change. */
  loading?: boolean
  disabled?: boolean
  icon?: Component
  iconPosition?: 'start' | 'end'
  /** Renders a RouterLink styled as a button (navigation, not an action). */
  to?: RouteLocationRaw
}>(), { variant: 'primary', size: 'md', type: 'button', iconPosition: 'start' })

const slots = useSlots()
const attrs = useAttrs()

const isIconOnly = computed(() => !!props.icon && !slots.default)
const isDisabled = computed(() => props.disabled || props.loading)

if (import.meta.env.DEV && isIconOnly.value && !attrs['aria-label'] && !attrs['aria-labelledby']) {
  console.warn('[UiButton] icon-only button has no accessible name: add aria-label.')
}

// Solid fills pair with text-surface-0 (light text on light mode, dark text on dark mode):
// the accent scales mirror too, so the pair keeps ≥4.5:1 in both. See docs/design-tokens.md.
const variants = {
  primary: 'bg-primary-600 text-surface-0 hover:bg-primary-700',
  secondary: 'border border-content-400 bg-surface-0 text-content-0 hover:bg-surface-100',
  ghost: 'text-content-100 hover:bg-surface-100',
  danger: 'bg-error-600 text-surface-0 hover:bg-error-700',
  link: 'text-primary-700 underline underline-offset-2 hover:text-primary-800',
} as const

// min-h-8 (32px) keeps every target above the WCAG 2.5.8 minimum of 24×24px.
const sizes = {
  sm: { text: 'min-h-8 px-3 text-sm', icon: 'h-8 w-8' },
  md: { text: 'min-h-10 px-4 text-sm', icon: 'h-10 w-10' },
} as const

const classes = computed(() => [
  'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors',
  'disabled:cursor-not-allowed disabled:opacity-60 aria-busy:cursor-wait',
  variants[props.variant],
  props.variant === 'link' ? 'p-0' : isIconOnly.value ? sizes[props.size].icon : sizes[props.size].text,
])
</script>

<template>
  <RouterLink v-if="props.to" :to="props.to" :class="classes">
    <UiIcon v-if="props.icon && props.iconPosition === 'start'" :icon="props.icon" size="sm" />
    <slot />
    <UiIcon v-if="props.icon && props.iconPosition === 'end'" :icon="props.icon" size="sm" />
  </RouterLink>
  <button
    v-else
    :type="props.type"
    :class="classes"
    :disabled="isDisabled || undefined"
    :aria-busy="props.loading || undefined"
  >
    <UiIcon v-if="props.loading" :icon="PhSpinnerGap" size="sm" class="animate-spin" />
    <UiIcon v-else-if="props.icon && props.iconPosition === 'start'" :icon="props.icon" size="sm" />
    <slot />
    <UiIcon v-if="!props.loading && props.icon && props.iconPosition === 'end'" :icon="props.icon" size="sm" />
  </button>
</template>

# Icons

**Purpose.** This document explains how to add an icon to MiniInbox.Client:
which set to use, how to import it, and how to keep it accessible.

## Table of contents

- [The icon set](#the-icon-set)
- [Using an icon](#using-an-icon)
- [Decorative vs. meaningful icons](#decorative-vs-meaningful-icons)
- [Icons in buttons](#icons-in-buttons)

## The icon set

The app uses **Phosphor** (`ph`) only. Browse it at
<https://icones.js.org/collection/ph> and copy the icon name (e.g.
`paper-plane-right`). Prefer the regular weight; use `-bold` / `-fill`
variants only for emphasis, and keep one weight per screen.

Icons are compiled to inline SVG components at build time by `unplugin-icons`
(with `@iconify-json/ph`). Nothing is fetched at runtime and only the icons you
import end up in the bundle.

## Using an icon

```vue
<script setup lang="ts">
import PhPaperPlaneRight from '~icons/ph/paper-plane-right'
import { UiIcon } from '@/components/lib'
</script>

<template>
  <UiIcon :icon="PhPaperPlaneRight" />
</template>
```

Always render through `UiIcon`, not the raw component: it sets the size
(`sm` 16px, `md` 20px, `lg` 24px), `aria-hidden` and `focusable="false"`.
The icon takes `currentColor`, so color it with a `text-*` token on it or its parent.

## Decorative vs. meaningful icons

- **Decorative** (next to text that already says the same thing): use no `label`.
  `UiIcon` sets `aria-hidden="true"` so screen readers skip it.
- **Meaningful on its own** (no visible text says it): pass `label`. `UiIcon`
  then renders `role="img"` and `aria-label`.

```vue
<UiIcon :icon="PhWarning" />                         <!-- decorative -->
<UiIcon :icon="PhWarning" label="Delivery failed" /> <!-- meaningful -->
```

Never rely on an icon's color alone to carry meaning (WCAG 1.4.1): pair it with text.

## Icons in buttons

Pass the icon to `UiButton` instead of nesting a `UiIcon`:

```vue
<UiButton :icon="PhPaperPlaneRight" icon-position="end">Send</UiButton>
<UiButton variant="ghost" :icon="PhSun" aria-label="Use light theme" />
```

An **icon-only button must have `aria-label`**. `UiButton` warns in the console
during development when it is missing. See [components.md](./components.md#uibutton).

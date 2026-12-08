# Components

**Purpose.** This document explains where components live in MiniInbox.Client,
the conventions of the base component library (`src/components/lib`, the `Ui*`
components), how to use each of them, and the accessibility rules every
component must meet. Read it before creating or changing a component.

## Table of contents

- [Where components live](#where-components-live)
- [Library conventions](#library-conventions)
- [Components](#components-1)
  - [UiFormField](#uiformfield)
  - [UiInput and UiTextarea](#uiinput-and-uitextarea)
  - [UiButton](#uibutton)
  - [UiAlert](#uialert)
  - [UiIcon](#uiicon)
- [Accessibility checklist](#accessibility-checklist)
- [Live regions: alert, status, aria-live](#live-regions-alert-status-aria-live)
- [Adding a library component](#adding-a-library-component)

## Where components live

| Kind | Location | Example |
| --- | --- | --- |
| **Base component**: generic, no app or domain knowledge, reusable anywhere | `src/components/lib/Ui<Name>.vue`, exported from `src/components/lib/index.ts` | `UiButton`, `UiFormField` |
| **Page component**: used by one page (or one page's children) | `src/pages/<page>/_components/<Name>.vue` | `pages/chat/_components/MessageList.vue` |
| **Layout piece**: shared by layouts | `src/layouts/_components/` | `SkipLink.vue` |

Rules:

- Start a component next to its page. Move it to `components/lib` only when a
  **second** page needs it **and** it can be made generic (no API calls, no
  stores, no domain words in its props).
- A `_`-prefixed folder is never a route ([routing.md](./routing.md#private-files-the-_-prefix)),
  so `_components`, `_composables`, `_tabs` are safe inside `src/pages/`.
- Pages never re-implement a library component (no hand-made `<label>` +
  `<input>` pairs, no `<button class="…">` styled by hand). If `Ui*` lacks a
  feature, add it to the library.

Import library components from the barrel:

```ts
import { UiButton, UiFormField, UiInput } from '@/components/lib'
```

## Library conventions

- **Prefix** `Ui` on every base component; file name = component name.
- **`<script setup lang="ts">`**, typed `defineProps<…>()`, typed `defineEmits`.
- **v-model** through `defineModel()`.
- **Booleans are adjectives**: `disabled`, `loading`, `required`, never `isDisabled`.
- **Attributes fall through to the native element.** Form controls use
  `inheritAttrs: false` and bind `$attrs` to the `<input>`/`<textarea>`, so
  `type`, `autocomplete`, `maxlength`, `name`… just work.
- **A caller's `class` is added, never merged.** Vue appends it to the
  component's own classes, so a class that doesn't clash works (`mt-2`,
  `max-w-xs`, `self-end`), but **one that clashes with a default does not
  override it**. Passing `w-1/2` to a `UiInput` leaves both `w-1/2` and `w-full`
  on the element, and the one later in Tailwind's generated stylesheet wins,
  not the caller's. So:
  - use `class` for **placement only**: margin, alignment, max width, grid/flex position;
  - for anything visual (color, padding, size, border, radius) **add a prop**
    (`variant`, `size`, `invalid`…) to the component instead of overriding it.

  This is deliberate: it keeps the components consistent and the tokens
  enforced. If callers ever need free-form overrides (many one-off visual
  tweaks, or a library shared across apps), add `tailwind-merge` **v2** (v3
  targets Tailwind v4) with a `cn()` helper, configure it with the custom color
  scales (`surface`, `content`, `primary`…), and merge `class` last.
- **Styling uses design tokens only** ([design-tokens.md](./design-tokens.md)):
  no Tailwind grays, no hex, no arbitrary values, no `dark:` for colors.
- **Every component is accessible by default**: the caller should not be able
  to forget the ARIA wiring. See the [checklist](#accessibility-checklist).
- **Document the component here** (props, slots, an example) in the same change.

## Components

### UiFormField

Label + control + hint + error, with the accessibility wiring done once. Use it
for **every labelled form control**.

| Prop | Type | Notes |
| --- | --- | --- |
| `label` | `string` (required) | Rendered as `<label for>`; becomes the control's accessible name. |
| `hint` | `string` | Helper text under the control (`<id>-hint`), linked via `aria-describedby`. |
| `error` | `string` | Validation message (`<id>-error`, `role="alert"`), linked via `aria-describedby`; sets `aria-invalid` on the control. |
| `required` | `boolean` | Sets native `required` on the control and shows a visual `*` (hidden from screen readers, which announce `required` already). |
| `id` | `string` | Control id; generated with `useId()` when omitted. |
| `describedby` | `string` | Extra ids for `aria-describedby` (an element outside the field). |

Slots: default (the control), `hint` and `error` (rich or live content instead of the string props).

```vue
<UiFormField label="Email" hint="We never share it." :error="errors.email" required>
  <UiInput v-model="email" type="email" autocomplete="email" />
</UiFormField>
```

How it works: `UiFormField` **provides** a `FormFieldContext`
(`id`, `describedBy`, `invalid`, `required`) and the control **injects** it via
`useFormField()` (`src/components/lib/formField.ts`). A custom control (a
select, a date picker) gets the same wiring by calling `useFormField()` and
binding those values to its focusable element.

Rules: one control per field; spacing between fields belongs to the parent
(`flex flex-col gap-4`), never margins on the field; don't use `placeholder` as
the label.

### UiInput and UiTextarea

Native `<input>` / `<textarea>` with `v-model` (`string`). Inside a
`UiFormField` they get `id`, `aria-describedby`, `aria-invalid` and `required`
automatically; standalone, pass them yourself.

| Prop | Type | Notes |
| --- | --- | --- |
| `v-model` | `string` | |
| `invalid` | `boolean` | Forces `aria-invalid` (the field's `error` already does it). |
| `rows` | `number` | `UiTextarea` only. Default `3`. |

Everything else (`type`, `autocomplete`, `maxlength`, `inputmode`…) is passed to
the native element. Always set `autocomplete` on personal-data inputs (WCAG 1.3.5).

### UiButton

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `primary \| secondary \| ghost \| danger \| link \| nav` | `primary` | One `primary` per view. `nav` is for navigation lists with `to`: ghost at rest; on `aria-current="page"` an accent bar on the start edge, a tint and bold text. |
| `size` | `sm \| md` | `md` | Both meet the 24×24px target size (WCAG 2.5.8). |
| `type` | `button \| submit \| reset` | `button` | `button` by default so it never submits a form by accident. |
| `loading` | `boolean` | | Disables, sets `aria-busy`, shows a spinner; the label stays. |
| `disabled` | `boolean` | | Native `disabled`. Prefer explaining why an action is unavailable. |
| `icon` | `Component` | | A Phosphor icon (`~icons/ph/...`), decorative. |
| `iconPosition` | `start \| end` | `start` | |
| `to` | `RouteLocationRaw` | | Renders a `RouterLink` styled as a button: navigation, not an action. |
| `block` | `boolean` | | Full width, content aligned to the start: list rows, sidebar navigation. |

```vue
<UiButton type="submit" :loading="busy">Sign in</UiButton>
<UiButton variant="ghost" :icon="PhSun" aria-label="Use light theme" />
<UiButton variant="link" size="sm" @click="retry">
  Retry<span class="sr-only"> sending this message</span>
</UiButton>
```

- **Navigation lists** use `variant="nav"` with `to` and `block`. The current
  item is styled from `aria-current="page"` (which `RouterLink` sets on the exact
  match), never from a separate "active" class, so the highlight and what a
  screen reader announces always agree. It keeps the global focus ring.

  ```vue
  <UiButton :to="{ name: 'chat-room', params: { id } }" variant="nav" block>{{ name }}</UiButton>
  ```

- An **icon-only button needs `aria-label`** (a dev-mode warning reminds you).
- If several buttons share a visible label ("Retry", "Delete"), add hidden
  context with `<span class="sr-only">` so each has a unique accessible name.
- A button does something; a link goes somewhere. Use `to` (or `RouterLink`) for navigation.

### UiAlert

An inline message with a tinted background and an icon.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | `error \| warning \| success \| info` | `info` | |
| `live` | `assertive \| polite \| off` | `assertive` for `error`, else `polite` | `assertive` → `role="alert"`, `polite` → `role="status"`. |

```vue
<UiAlert v-if="error" tone="error">{{ error }}</UiAlert>
```

Render it with `v-if` when the message appears; see [Live regions](#live-regions-alert-status-aria-live).

### UiIcon

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `icon` | `Component` (required) | | `import PhX from '~icons/ph/x'`. |
| `label` | `string` | | Omit for decorative icons (`aria-hidden`); set it when the icon alone carries meaning (`role="img"`). |
| `size` | `sm \| md \| lg` | `md` | 16 / 20 / 24 px. |

See [icons.md](./icons.md).

## Accessibility checklist

Every component (library or page) must meet all of these. The e2e suite runs
axe (WCAG 2.2 AA) on every page in light and dark mode, but axe catches only
part of the list: check the rest by hand with the keyboard and a screen reader.

1. **Accessible name.** Every control has one: a visible `<label>` (via
   `UiFormField`), visible text, or `aria-label` for icon-only buttons.
2. **Labels are associated**, not just placed nearby: `UiFormField` does it.
   Never use `placeholder` as the only label.
3. **Descriptions and state** are wired: hints and errors through
   `aria-describedby`, invalid fields with `aria-invalid="true"`, required
   fields with native `required`.
4. **Keyboard.** Everything works with Tab / Shift+Tab / Enter / Space (and
   Esc for overlays). Tab order follows the visual order; never use a positive
   `tabindex`. Use native `<button>`, `<a>`, `<input>` before ARIA roles.
5. **Visible focus.** The global `:focus-visible` ring (`src/styles/main.css`)
   must stay visible; never `outline-none` without a replacement.
6. **Target size** of at least 24×24px for pointer targets (`UiButton` sizes
   already do), except inline text links.
7. **Contrast** through the token recipes ([design-tokens.md](./design-tokens.md#recipes)):
   4.5:1 for text, 3:1 for field borders, focus rings and meaningful icons.
8. **Color is never the only signal.** Errors have text, not just a red border;
   status has words, not just a colored dot.
9. **Icons** are decorative (`aria-hidden`) unless labelled.
10. **Lists keep their semantics.** Tailwind's preflight removes list styles,
    and Safari then drops list semantics: add `role="list"` to a styled
    `<ul>`/`<ol>`.
11. **Headings and landmarks.** One `<h1 tabindex="-1">` per page (the router
    focuses it); headings don't skip levels; layouts provide `<header>`,
    `<nav aria-label>`, `<main id="main">`.
12. **Hidden text** for screen readers uses `sr-only` (`focus:not-sr-only` if it
    must appear on focus, like the skip link).
13. **Motion** respects `prefers-reduced-motion` (handled globally; don't
    override it with inline animation styles).
14. **Announcements** follow the next section.

## Live regions: alert, status, aria-live

- **`role="alert"`** (assertive): errors the user must know now. Insert the
  element with `v-if` when the error appears (`UiAlert tone="error"`,
  `UiFormField` `error`).
- **`role="status"`** (polite): non-urgent state such as connection status or
  "Saved". The element may stay in the DOM and change its text.
- **`aria-live="polite"` region**: for things that happen without user action
  (an inbound message). It must **exist before** its text changes, so keep it
  always rendered and update its content. Keep **one** per page: on the chat
  pages `pages/chat.vue` owns it (so it survives switching rooms), and the e2e
  tests assert there is exactly one. Announce messages from **other people**
  only, one at a time live, and a single summary for a catch-up backlog
  ("3 new messages while you were away"). Presence and typing are visible but
  not announced: people coming and going would be constant chatter.
- Don't announce what the user just did and can already see (e.g. their own
  sent message).

## Adding a library component

1. `src/components/lib/Ui<Name>.vue`, following the [conventions](#library-conventions).
2. Export it from `src/components/lib/index.ts`.
3. Meet the [accessibility checklist](#accessibility-checklist); prefer native
   elements; wire `useFormField()` if it is a form control.
4. Add a section to this document (props table, slots, example, a11y notes).
5. Use it somewhere covered by an e2e axe scan, or add a scan.

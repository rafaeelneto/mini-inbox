# Design tokens

**Purpose.** This document explains the color system of MiniInbox.Client: which
color classes exist, how to combine them, and why. The system exists for one
reason: **every background/content pair you can build from it keeps a readable
contrast (WCAG 2.2 AA) in both light and dark mode**, without anyone checking
contrast by hand or writing `dark:` variants. Read it before styling anything.

## Table of contents

- [Why semantic tokens](#why-semantic-tokens)
- [Where the tokens live](#where-the-tokens-live)
- [The scales](#the-scales)
  - [surface and content (neutrals)](#surface-and-content-neutrals)
  - [Accent scales](#accent-scales)
- [Pairing rules](#pairing-rules)
  - [The same-index rule](#the-same-index-rule)
  - [Recipes](#recipes)
- [Scale guidance](#scale-guidance)
- [Available Tailwind utilities](#available-tailwind-utilities)
- [Anti-patterns](#anti-patterns)
- [Dark mode](#dark-mode)
- [Adding or changing a token](#adding-or-changing-a-token)
- [Origin and differences from well-profiler](#origin-and-differences-from-well-profiler)

## Why semantic tokens

A class like `text-gray-600` names a color. A class like `text-content-300`
names a **role**: "muted text that sits on a surface". The role stays the same
in dark mode while the color behind it changes, so the contrast between a
background and the content on it is preserved by construction.

This matters most for **background vs. content**: text, icons and field borders
must stay distinguishable from whatever they sit on (WCAG 1.4.3 text contrast
≥ 4.5:1, 1.4.11 non-text contrast ≥ 3:1). With raw colors every new screen has
to re-prove that, and dark mode doubles the work. With tokens, following the
[pairing rules](#pairing-rules) is enough, and the axe scans in `e2e/chat.spec.ts`
check both modes.

## Where the tokens live

| File | Role |
| --- | --- |
| `src/styles/tokens.css` | The values: CSS variables `--color-<scale>-<step>` as RGB channels, in `:root` (light) and `.dark-mode` (dark). Single source of truth. |
| `tailwind.config.ts` | Maps each variable to a utility (`bg-surface-0`, `text-error-700`…) as `rgb(var(--color-x) / <alpha-value>)`, so opacity modifiers like `bg-primary-600/10` work. Exception: `ringOffsetColor.DEFAULT` is plain `rgb(var(--color-surface-0))`, because Tailwind copies that default into its base reset without filling in `<alpha-value>`, and the invalid color would hide every focus ring. **Replaces** Tailwind's palette: `gray`, `white`, `blue`… do not exist. |
| `src/styles/main.css` | Imports the tokens, Tailwind's layers, and the base styles (page colors, focus ring, reduced motion). |

## The scales

### surface and content (neutrals)

Two mirrored scales cover every neutral color. **`surface`** is for backgrounds;
**`content`** is for text, borders and icons. `content-N` is the color of
`surface-(950−N)`, and both flip in dark mode.

| Token | Light | Dark |
| --- | --- | --- |
| `surface-0` | `#ffffff` | `#0d1218` |
| `surface-100` | `#eef0f3` | `#1a2230` |
| `surface-200` | `#d8dde3` | `#2a3344` |
| `content-0` | `#0d1218` | `#ffffff` |
| `content-300` | `#3d4a60` | `#b9c0c8` |
| `content-400` | `#4f5d75` | `#7888a0` |
| `content-600` | `#b9c0c8` | `#3d4a60` |

Steps: `0, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950`.

### Accent scales

`primary`, `error`, `warning`, `success`, `info`, each with steps
`50 … 950`. In this project **the accent scales mirror in dark mode too**
(`error-700` is dark red in light mode and light red in dark mode), so the same
recipe works on both. See [Origin](#origin-and-differences-from-well-profiler).

## Pairing rules

### The same-index rule

`surface-N` and `content-N` at the **same index** always contrast: the scales
are inverses. A slight offset toward a higher content index for hierarchy is
fine (`surface-0` + `content-300`); a large gap breaks contrast in one mode:

```
bg-surface-100 text-content-100   ✓ contrast in both modes
bg-surface-100 text-content-900   ✗ dark mode: near-black on near-black
```

A gap of more than 400 steps is a bug.

### Recipes

Use these and you never need to check contrast yourself. Ratios are the worst
of the two modes against `surface-0`.

| What | Classes | Contrast |
| --- | --- | --- |
| Body text | `text-content-0` on `bg-surface-0…100` | ≥ 15:1 |
| Secondary / muted text, placeholders | `text-content-300` (or `400` at most) | ≥ 5.2:1 |
| Accent text (status, error message, link) | `text-<tone>-700` | ≥ 7:1 |
| Tinted message box | `bg-<tone>-50 text-<tone>-800 border-<tone>-200` | ≥ 10:1 |
| Solid button / badge | `bg-<tone>-600 text-surface-0` (hover `700`) | ≥ 4.5:1 |
| Field border (must be ≥ 3:1) | `border-content-400` | ≥ 5.2:1 |
| Decorative divider (no contrast requirement) | `border-surface-200` | n/a |
| Focus ring | `ring-primary-600` (the global default) | ≥ 3:1 |

`text-surface-0` on a solid fill reads as "the page color": white on the light
theme's dark-blue button, near-black on the dark theme's light-blue button.

## Scale guidance

- **`surface 0–200`**: normal UI range. Higher values mean a deliberate
  inversion (a dark hero, an inverted sidebar); rare.
- **`content 0`**: primary text. `100–200` secondary, `300–400` muted, `600–700`
  decorative borders only. `800+` is almost always wrong.
- **`primary`**: CTAs, active states, focus, links.
- **`error / warning / success / info`**: state only. `700` for text on a
  surface, `50–100` for tint backgrounds with `800` text, `600` for solid fills.
- **Never use step `500` for text.** It sits in the middle of the mirror and is
  near 3:1 against the page in one of the two modes.

## Available Tailwind utilities

```
bg-surface-{0|50|100|…|950}   text-surface-*   border-surface-*
bg-content-{0|50|100|…|950}   text-content-*   border-content-*
bg-primary-{50…950}   text-primary-*   border-primary-*   ring-primary-*
bg-error-{50…950}     text-error-*
bg-warning-{50…950}   text-warning-*
bg-success-{50…950}   text-success-*
bg-info-{50…950}      text-info-*
```

Plus `transparent`, `current` and `inherit`. Opacity modifiers work
(`bg-primary-600/10`), but a translucent color's contrast depends on what is
behind it: don't use them for text.

## Anti-patterns

| Wrong | Right |
| --- | --- |
| `text-gray-600`, `bg-white`, `bg-zinc-900` (they don't exist here anyway) | `text-content-300`, `bg-surface-0` |
| `bg-white dark:bg-zinc-900` | `bg-surface-0` (no `dark:` for neutrals) |
| Hardcoded `#hex` / `rgb()` in a class or `style` | A token |
| Arbitrary values: `text-[#333]`, `w-[37px]`, `text-[14px]` | The nearest canonical class |
| `text-error-500` for an error message | `text-error-700` |
| `bg-surface-100 text-content-900` | `bg-surface-100 text-content-100` |
| `bg-surface-700` for a normal card | `bg-surface-50` |
| `border-content-600` around an input | `border-content-400` (needs 3:1) |

For a third-party library that needs a literal color, read the variable at
runtime: `` `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--color-primary-600')})` ``.

## Dark mode

- Dark mode is the **`.dark-mode` class on `<html>`** (`darkMode: ['class', '.dark-mode']`).
- `src/composables/useColorScheme.ts` owns it: preference `light | dark | system`,
  saved in `localStorage` under `color-scheme`, following `prefers-color-scheme`
  when no choice was saved. The toggle is in the signed-in header.
- An inline script in `index.html` applies the class before the first paint,
  so the page never flashes the wrong theme. Keep it in sync with the composable.
- You should almost never need a `dark:` variant: tokens already flip. Use
  `dark:` only for things that are not color (e.g. swapping an illustration).

## Adding or changing a token

1. Edit `src/styles/tokens.css`. Write the value as RGB channels (`47 95 174`).
2. Add it to **both** `:root` and `.dark-mode`, keeping the mirror (dark step N = light step 950−N).
3. Keep the file **outside any `@layer`**: unlayered CSS wins over Tailwind's layers.
4. A new scale also needs an entry in `tailwind.config.ts` (`colors`).
5. Run the e2e axe scans (`npm run e2e`), which cover both modes.

## Origin and differences from well-profiler

The palette is ported from well-profiler (`packages/vue/src/theme/tokens.css`,
documented in `apps/profiler/README.md`). Differences:

- **Tailwind v3, not v4.** Values are RGB channels wired through
  `tailwind.config.ts` instead of a CSS `@theme` block (v4 needs newer browsers).
  The oklch accent values were converted to sRGB once; the source value is in a
  comment next to each token.
- **Accent scales mirror in dark mode.** well-profiler keeps accents fixed, which
  makes `text-error-500` ≈ 2.8:1 on the dark page, failing AA. Mirroring them
  lets one set of recipes pass in both modes.

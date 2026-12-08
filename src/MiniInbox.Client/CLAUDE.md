# MiniInbox.Client: engineering guidelines

**Purpose.** These are the rules for working on the MiniInbox web client (Vue 3,
Tailwind v3, vue-router file routing). They are short on purpose: each rule
links to the document that explains it. Follow them for every change; if a
rule blocks you, change the rule and its doc in the same change instead of
working around it.

## Table of contents

- [Before you start](#before-you-start)
- [Styling](#styling)
- [Components](#components)
- [Routing and pages](#routing-and-pages)
- [Accessibility](#accessibility)
- [Errors](#errors)
- [Icons](#icons)
- [Documentation](#documentation)
- [Done means](#done-means)

## Before you start

- Read the doc for the area you touch: [design tokens](docs/design-tokens.md),
  [components](docs/components.md), [routing](docs/routing.md), [icons](docs/icons.md).
- Reuse before creating: check `src/components/lib`, `src/composables`, `src/utils`.

## Styling

- **Semantic tokens only**: `surface-*` for backgrounds, `content-*` for text,
  borders and icons, `primary/error/warning/success/info` for accents. Tailwind's
  default palette is removed on purpose. [design-tokens.md](docs/design-tokens.md)
- Use the **pairing recipes**: same index for surface/content, accent text at
  `700`, tints `50` + text `800`, solid `600` + `text-surface-0`, field borders
  `content-400`. Never `500` for text. [Recipes](docs/design-tokens.md#recipes)
- No hex, no `style="color:…"`, no arbitrary values (`w-[37px]`), no `dark:`
  variants for colors (tokens already flip).
- New tokens go in `src/styles/tokens.css`, in both `:root` and `.dark-mode`.

## Components

- Base components live in `src/components/lib` with the **`Ui` prefix** and are
  exported from its `index.ts`. Page-only components live in
  `src/pages/<page>/_components/`. [Where components live](docs/components.md#where-components-live)
- **Every labelled control goes through `UiFormField`**; never hand-write
  `<label>` + `<input>`. Custom controls wire themselves with `useFormField()`.
- Buttons are `UiButton` (default `type="button"`); messages are `UiAlert`.
- Follow the library conventions: `defineModel`, typed props, adjective
  booleans, attributes falling through to the native element.
- A caller's `class` is appended, not merged: it cannot override a component's
  own utilities. Use it for placement (margin, alignment, max width); anything
  visual becomes a prop. [Library conventions](docs/components.md#library-conventions)

## Routing and pages

- A page is a file in `src/pages/`; anything starting with `_` is not a route.
  [routing.md](docs/routing.md)
- Each page calls `definePage({ name, meta: { title, … } })` with **literals only**.
- Public pages set `meta.public: true` and usually `layout: 'auth'`; everything
  else uses the signed-in `default` layout.
- Navigate by route **name**, never by hard-coded path.
- One `<h1 tabindex="-1">` per page, inside the layout's `<main id="main">`.
- The document never scrolls (`html`/`body`/`#app` are `h-dvh w-dvw overflow-hidden`):
  layouts and pages own their scroll containers (`min-h-0 flex-1 overflow-y-auto`).
  Never `h-screen`. [Scrolling](docs/routing.md#scrolling)

## Accessibility

Target: WCAG 2.2 AA in light and dark mode. The full list is the
[accessibility checklist](docs/components.md#accessibility-checklist). The rules
most often broken:

- Every control has an accessible name; icon-only buttons need `aria-label`.
- Hints/errors linked with `aria-describedby`; invalid fields `aria-invalid`.
- Keyboard works and focus stays visible; no positive `tabindex`.
- Errors use `role="alert"`; passive updates use `role="status"` or the page's
  single `aria-live="polite"` region. [Live regions](docs/components.md#live-regions-alert-status-aria-live)
- Styled lists get `role="list"`; screen-reader-only text uses `sr-only`.
- Don't break what the e2e suite relies on: route names, `returnUrl`,
  `data-hub-status`, `data-room-status`, the single polite live region, the
  textarea → Send tab order.

## Errors

- Show API and hub failures with `apiErrorMessage(e, fallback, { status: message })` from
  `src/utils/apiError.ts`; never read `e.message` by hand. It prefers the server's own
  ProblemDetails text and hides framework defaults ("Not Found") behind a readable sentence.
- Catch errors the user can act on next to the action. Anything uncaught reaches the global
  handler (`src/core/errorHandler.ts`), which logs it and shows a dismissible alert.

## Icons

Phosphor only (`import PhX from '~icons/ph/x'`), rendered through `UiIcon` or a
`UiButton`'s `icon` prop; decorative unless labelled. [icons.md](docs/icons.md)

## Documentation

- Every Markdown doc starts with an H1, a **Purpose** paragraph, and a linked
  **Table of contents**, all within the first 100 lines.
- Changing a component, token, route convention or rule? Update its doc in the
  same change. New library components get a section in `docs/components.md`.

## Done means

- `npm run build` (type-check + build) and `npm run test:run` pass.
- `npm run lint:check` has no errors and `npm run format:check` passes.
- `npm run e2e` passes, including the axe scans in both color schemes. UI
  changes add or extend a test.
- Checked by keyboard: reachable, operable, visible focus, logical order.

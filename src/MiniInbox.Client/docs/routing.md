# Routing and layouts

**Purpose.** This document explains how URLs map to files in MiniInbox.Client:
file-based routing from `src/pages/`, how a page declares its name, title and
access rules, how layouts wrap pages, and which files are kept out of routing.
Read it before adding or moving a page.

## Table of contents

- [How it works](#how-it-works)
- [Files become routes](#files-become-routes)
- [Private files: the `_` prefix](#private-files-the-_-prefix)
- [definePage: name, meta, redirect](#definepage-name-meta-redirect)
  - [Literals only](#literals-only)
  - [Route meta](#route-meta)
- [Layouts](#layouts)
  - [Adding a layout](#adding-a-layout)
  - [Scrolling](#scrolling)
  - [Narrow screens and zoom](#narrow-screens-and-zoom)
- [Guards and focus management](#guards-and-focus-management)
- [Checklist for a new page](#checklist-for-a-new-page)

## How it works

vue-router 5 has file-based routing built in (no extra package). The Vite
plugin in `vite.config.ts` (`VueRouter` from `vue-router/vite`) scans
`src/pages/`, generates the route table that `src/router/index.ts` imports from
`vue-router/auto-routes`, and writes `src/typed-router.d.ts` so `router.push({ name })`
and `RouterLink :to` are type-checked. The `.d.ts` is generated on `npm run dev`
/ `build` and is committed, so `vue-tsc` works before Vite has run.

## Files become routes

| File | URL | Name |
| --- | --- | --- |
| `src/pages/index.vue` | `/` (redirects to `chat`) | n/a |
| `src/pages/login.vue` | `/login` | `login` |
| `src/pages/chat.vue` | parent of `/chat*`, renders `<RouterView />` | none (see below) |
| `src/pages/chat/index.vue` | `/chat` | `chat` |
| `src/pages/chat/[id].vue` | `/chat/:id` | `chat-room` |
| `src/pages/[...path].vue` | anything else | `not-found` |

Conventions: `index.vue` is the folder's URL, `[id].vue` is a param
(`route.params.id`), `[...path].vue` is a catch-all. A `foo.vue` **next to** a
`foo/` folder becomes a parent route that must render `<RouterView />` for its
children (use it for tabs or nested sections).

## Private files: the `_` prefix

Any file or folder whose name starts with `_` is **not** a route. Use it to keep
things that belong to one page next to that page:

```
src/pages/chat/
  index.vue                    → /chat
  [id].vue                     → /chat/:id
  _components/MessageList.vue  → not a route; used only by the chat pages
  _composables/…               → not a route
  _tabs/…                      → not a route
```

This is the `exclude: ['**/_*', '**/_*/**']` option in `vite.config.ts`. Those
globs are relative to the project root, which is why they start with `**/`.
`e2e/chat.spec.ts` checks that `/chat/_components/MessageList` is a 404.

Where a component goes is described in [components.md](./components.md#where-components-live).

## definePage: name, meta, redirect

Each page declares its route options with the `definePage()` macro in
`<script setup>`. It is compiled away at build time:

```vue
<script setup lang="ts">
definePage({
  name: 'login',
  meta: { title: 'Sign in', public: true, layout: 'auth' },
})
</script>
```

Always set a `name` and navigate by name (`{ name: 'chat-room', params: { id } }`),
never by a hard-coded path: names survive a file move.

**Exception: a parent route** (`chat.vue` next to `chat/`) gets no name. Its
`index.vue` child takes the URL and the name (`chat`). Navigating to a named
parent would render it without a child, and vue-router warns about exactly
that. A parent route holds what must outlive switching between its children:
`chat.vue` keeps the sidebar, the connection status, the page's live region and
the SignalR connection alive while you move from room to room.

### Literals only

`definePage()` is extracted from the file at build time, so it can only contain
**literal values**. No variables, imports, function calls or spreads. A
non-literal value can make the macro drop the whole object without an error,
and the page silently loses its name and meta.

### Route meta

Declared in `src/router/index.ts` (`RouteMeta`):

| Key | Type | Meaning |
| --- | --- | --- |
| `title` | `string` | Document title, shown as `"<title> · Mini Inbox"`. Every page sets it. |
| `public` | `boolean` | Reachable without signing in. Default: requires sign-in. |
| `layout` | `'default' \| 'auth'` | Which file in `src/layouts/` wraps the page. Default: `default`. |
| `fill` | `boolean` | The page fills `<main>` edge to edge (no padding, no scrolling of its own) and creates its own scroll regions. See [Scrolling](#scrolling). Child routes inherit it. |

## Layouts

A layout is a component in `src/layouts/` that renders `<slot />` where the
page goes. `src/App.vue` picks it from `route.meta.layout`:

| Layout | Used for | Contains |
| --- | --- | --- |
| `default.vue` | Every signed-in page (the default) | Skip link, header with `<nav aria-label="Main">`, user name, theme toggle, sign out, `<main id="main">` |
| `auth.vue` | Sign-in and other public pages (`layout: 'auth'`) | Skip link, a centered card inside `<main id="main">` |

Every layout must render exactly one `<main id="main">` (the skip-link target)
and put the page inside it: the router focuses `main h1` after each navigation.
Pieces shared by layouts live in `src/layouts/_components/` (e.g. `SkipLink.vue`).
Only top-level `src/layouts/*.vue` files are layouts.

### Adding a layout

1. Create `src/layouts/<name>.vue` with a skip link and `<main id="main"><slot /></main>`.
2. Add `'<name>'` to the `layout` union in `RouteMeta` (`src/router/index.ts`).
3. Set `meta: { layout: '<name>' }` in the pages that use it.

### Scrolling

The document never scrolls. `html`, `body` and `#app` (in `index.html`) are
`h-dvh w-dvw overflow-hidden`: exactly the viewport. `dvh`/`dvw` follow the
mobile browser bars as they show and hide, unlike `vh`/`vw`, which assume the
largest viewport and push content under the bars.

So **every layout must create its own scroll container**, or anything past
the fold is cut off:

```vue
<div class="flex h-full flex-col">
  <header class="shrink-0">…</header>                    <!-- stays put -->
  <main id="main" class="min-h-0 flex-1 overflow-y-auto"> <!-- scrolls -->
    <div class="mx-auto max-w-3xl px-4 py-6"><slot /></div>
  </main>
</div>
```

- `min-h-0` lets a flex child shrink below its content height. Without it,
  `overflow-y-auto` never kicks in.
- Put the scroll container full-width and center the content inside it, so the
  scrollbar sits at the window edge.
- A page can split `<main>` further (a fixed composer under a scrolling
  message list) with the same `flex-col` + `min-h-0 flex-1 overflow-y-auto`
  pattern. Set `meta: { fill: true }`: the default layout then renders
  `<main id="main" class="flex min-h-0 flex-1 flex-col">` with no padded
  wrapper and no scrolling, so the page's own regions do the scrolling (the
  chat pages do this).
- Never use `h-screen` (`100vh`) for app regions: use `h-full` inside the
  shell, or `h-dvh`.
- A scroll container must contain something focusable, or keyboard users
  can't scroll it (axe `scrollable-region-focusable`). `<main>` always contains
  the focused `h1` and the page controls.

### Narrow screens and zoom

Below Tailwind's `md` (768 CSS px), multi-pane pages show **one pane at a
time**. That covers phones, and also a desktop zoomed to 200% (a 1280px screen
is 640 CSS px wide then, the WCAG 1.4.10 Reflow case). Stacking the panes would
leave the main one with almost no height.

- When the decision changes *what renders* (not only how it looks), use
  `useWideLayout()` from `src/composables`. It wraps VueUse `useBreakpoints`
  with Tailwind's breakpoints, so it agrees with `md:` classes. Prefer `v-if` over
  hiding with CSS: a hidden pane shouldn't stay in the tab order or the
  accessibility tree.
- Purely visual tweaks (padding, font size) stay as `md:` classes.
- The chat follows a master/detail pattern. `/chat` shows the conversation list
  under the page `h1`. `/chat/:id` shows only the room, with an "All
  conversations" link back. The e2e suite checks this at 640×360.

## Guards and focus management

`src/router/index.ts`:

- **`beforeEach`**: loads the session (`useAuthStore().load()`, cached for 5
  minutes). A non-public page without a user redirects to
  `{ name: 'login', query: { returnUrl } }`; a signed-in user visiting `login`
  goes to `chat`. This is UX only: the API enforces `[Authorize]`.
- **`afterEach`**: sets `document.title` from `meta.title`, then moves focus to
  `main h1`. A SPA navigation is otherwise silent for screen-reader users, so
  **every page needs one `<h1 tabindex="-1">`** inside the layout's `<main>`.

## Checklist for a new page

- [ ] File in `src/pages/`; page-only pieces under a `_` folder next to it.
- [ ] `definePage({ name, meta: { title, … } })`, literals only.
- [ ] `public: true` and `layout: 'auth'` if it is reachable signed out.
- [ ] Exactly one `<h1 tabindex="-1">`.
- [ ] Links and redirects use the route **name**.
- [ ] An e2e test, with an axe scan if the page has new UI.

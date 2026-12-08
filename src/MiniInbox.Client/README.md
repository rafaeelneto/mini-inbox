# MiniInbox.Client

**Purpose.** This is the README of the MiniInbox web client: a Vue 3 single-page
app for multi-user chat rooms (create, join and leave rooms; send messages that
everyone in the room receives in real time over SignalR, with presence, typing
indicators and catch-up after a reconnect). It explains how to run, test and build the client, how the source is
organized, and where the detailed engineering guidelines live. The API is in
`../MiniInbox.Api`.

## Table of contents

- [Stack](#stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Guidelines](#guidelines)
- [Testing](#testing)

## Stack

| Concern | Tool |
| --- | --- |
| Framework | Vue 3 (`<script setup>`, TypeScript), Vite |
| Routing | vue-router 5 file-based routing (`src/pages/`, layouts in `src/layouts/`) |
| State | Pinia |
| Styling | Tailwind CSS **v3** with semantic color tokens and dark mode (v4 needs newer browsers) |
| Icons | Phosphor via `unplugin-icons` |
| API | axios, types generated from the OpenAPI spec (`openapi-typescript`) |
| Real time | `@microsoft/signalr` |
| Tests | Vitest (unit), Playwright + axe-core (end-to-end and accessibility) |

## Getting started

Prerequisites: Node 22+, the .NET SDK from `global.json` (for the API).

```sh
npm install
dotnet run --project ../MiniInbox.Api --launch-profile http   # API on :5071
npm run dev                                                   # app on :5173
```

Vite proxies `/api` and `/hubs` to the API, so the browser only talks to
`:5173` and cookies, XSRF and WebSockets work without CORS. Sign in with the
demo user configured in the API (`DemoUser` section; password in user secrets).

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with HMR on port 5173. |
| `npm run build` | Type-check (`vue-tsc`) and build to `dist/`. |
| `npm run preview` | Serve the production build. |
| `npm run test` / `test:run` | Vitest, watch / once. |
| `npm run lint` / `lint:check` | ESLint (Vue + TypeScript rules), fixing / reporting only. |
| `npm run format` / `format:check` | Prettier, writing / checking. Markdown is excluded: docs hand-align their code samples. |
| `npm run e2e` | Playwright against the API and dev server (starts them if needed). Needs `E2E_PASSWORD`. |
| `npm run e2e:report` | Open the last Playwright report. |
| `npm run api` | Download the OpenAPI spec from the running API and regenerate `src/api/schema.d.ts`. |

## Project structure

```
src/
  api/              axios client, generated OpenAPI types
  components/lib/   base component library (Ui*): accessible, generic
  composables/      shared composables (useChatHub, useEventBus, useColorScheme)
  core/EventBus/    typed app-wide event bus (auth:logout, chat:incoming, chat:removed)
  layouts/          default.vue (signed-in shell), auth.vue (public screens)
  pages/            file-based routes; _-prefixed files/folders are not routes
    chat.vue        parent of /chat*: sidebar, connection status, the live region, the hub
    chat/
      index.vue     /chat (empty state)
      [id].vue      /chat/:id (a room)
      _components/  components used only by these pages
  router/           router instance, auth guard, focus management
  services/         API calls per resource
  stores/           Pinia stores
  styles/           tokens.css (colors), main.css (Tailwind entry)
  utils/            pure helpers (+ unit tests)
docs/               engineering guidelines (see below)
e2e/                Playwright specs
```

## Guidelines

Read these before changing the matching area. `CLAUDE.md` summarizes the hard rules.

| Document | Covers |
| --- | --- |
| [docs/design-tokens.md](docs/design-tokens.md) | Color tokens, pairing rules for background/content contrast, dark mode. |
| [docs/components.md](docs/components.md) | Where components live, the `Ui*` library, the accessibility checklist. |
| [docs/routing.md](docs/routing.md) | File-based routing, `definePage`, layouts, guards, focus management. |
| [docs/icons.md](docs/icons.md) | Phosphor icons and how to keep them accessible. |

Every document in this project starts with a **Purpose** paragraph and a
**Table of contents**, both within its first 100 lines.

## Testing

- **Unit** (`src/**/*.test.ts`): pure logic and stores: SMS segment counting,
  message dedupe and catch-up, the presence snapshot race, typing expiry, the event bus.
- **End-to-end** (`e2e/`): the real browser against the real API. A setup
  project signs in once (`E2E_PASSWORD`, optional `E2E_EMAIL`) and reuses the
  session.
- **Two users**: separate browser contexts (two people, two WebSockets) check
  messages, presence, typing, announcements, and catch-up after a dropped socket.
- **Accessibility**: axe scans for WCAG 2.2 AA on `/login` and a chat room, in
  light **and** dark mode, plus keyboard-only and live-region tests. A UI
  change is not done until these pass.

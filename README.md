# MiniInbox

**Purpose.** MiniInbox is a small multi-user chat app: an ASP.NET Core API
(EF Core + SQLite, cookie auth, SignalR) and a Vue 3 single-page client. Users
sign in, create, join and leave rooms, and exchange messages in real time with
presence, typing indicators and catch-up after a reconnect. This README covers
the whole repository: how to run it, how the two projects fit together, and
where each project's detailed docs live.

## Table of contents

- [MiniInbox](#miniinbox)
  - [Table of contents](#table-of-contents)
  - [Repository layout](#repository-layout)
  - [Prerequisites](#prerequisites)
  - [Getting started](#getting-started)
  - [How it fits together](#how-it-fits-together)
  - [API surface](#api-surface)
  - [Database](#database)
  - [Testing](#testing)
  - [Building for production](#building-for-production)
  - [Further reading](#further-reading)

## Repository layout

```
MiniInbox.slnx           solution file
global.json              pinned .NET SDK (10.0.x)
dotnet-tools.json        local tools (dotnet-ef)
src/
  MiniInbox.Api/         ASP.NET Core API, SignalR hub, EF Core + SQLite
    Controllers/         AuthController (/api/auth), ConversationsController (/api/conversations)
    Data/                AppDbContext, entities, migrations, demo seed
    Hubs/                ChatHub (/hubs/chat), notifier, connection registry
    Infrastructure/      XSRF cookie, claims helpers, OpenAPI transformer
    Services/            ChatService (conversations and messages)
  MiniInbox.Client/      Vue 3 + Vite SPA (see its README)
```

## Prerequisites

- .NET SDK 10 (the version in `global.json`)
- Node 22+

## Getting started

From the repository root:

```sh
dotnet tool restore

# Demo users share one password, kept in user secrets (never in appsettings)
dotnet user-secrets set DemoUsers:Password <password> --project src/MiniInbox.Api

# Terminal 1: the API on http://localhost:5071
dotnet run --project src/MiniInbox.Api --launch-profile http

# Terminal 2: the client on http://localhost:5173
cd src/MiniInbox.Client
npm install
npm run dev
```

Open <http://localhost:5173> and sign in as one of the demo users from
`appsettings.Development.json` (for example `ana@demo.edu`) with the password
you set. Sign in as another user in a second browser or private window to see
messages, presence and typing move between them.

In development the Swagger UI is at <http://localhost:5071/swagger> and the
OpenAPI document at `/api-docs/v1.json`.

## How it fits together

- **Same origin.** In development Vite proxies `/api` and `/hubs` (including
  WebSockets) to the API, so the browser only talks to `:5173`. In production
  the API serves the built SPA from `wwwroot`. Either way there is no CORS.
- **Auth.** A cookie session (`MiniInbox.Session`, HttpOnly, 8 hours sliding).
  State-changing requests carry an `X-XSRF-TOKEN` header read from the XSRF
  cookie. Unauthenticated API and hub calls get a 401, never a redirect.
- **REST for state, SignalR for pushes.** Messages are sent with a POST and
  stored in SQLite; the hub then pushes them to everyone in the room. Each
  message has a client-generated `clientMessageId`, so the client can match the
  push and the POST response without showing duplicates.
- **Reconnects.** After a dropped socket, the client rejoins its open rooms
  and fetches what it missed with `GET .../messages?afterId=`.
- **Typed contract.** The client's TypeScript types are generated from the
  API's OpenAPI document, including the SignalR payload DTOs. After changing a
  DTO, run `npm run api` in the client with the API running.

## API surface

| Endpoint | Purpose |
| --- | --- |
| `GET /api/auth/session` | Current user, or anonymous. Also issues the XSRF cookie. |
| `POST /api/auth/login`, `POST /api/auth/logout` | Start and end the cookie session. |
| `GET /api/conversations`, `GET /api/conversations/{id}` | List rooms, get one room. |
| `POST /api/conversations` | Create a room. |
| `POST /api/conversations/{id}/join`, `.../leave` | Join or leave a room. |
| `GET /api/conversations/{id}/messages` | Message history; `afterId` for catch-up. |
| `POST /api/conversations/{id}/messages` | Send a message. |

The hub at `/hubs/chat` accepts `JoinConversation` (returns a presence
snapshot), `LeaveConversation` and `Typing`, and pushes `MessageCreated`,
`PresenceChanged`, `UserTyping` and `RemovedFromConversation`.

## Database

SQLite at `src/MiniInbox.Api/App_Data/miniinbox.db` (git-ignored). Migrations are applied at startup, and the demo users plus a "General" room are seededinto an empty database. To start over, stop the API and delete the file.

To add a migration:

```sh
dotnet ef migrations add <Name> --project src/MiniInbox.Api --output-dir Data/Migrations
```

## Testing

All tests live in the client project:

```sh
cd src/MiniInbox.Client
npm run test:run                 # Vitest unit tests
E2E_PASSWORD=<password> npm run e2e   # Playwright, starts the API and Vite if needed
```

The end-to-end suite uses two browser contexts to test chat between two users,
and runs axe accessibility scans in light and dark mode. See the
[client README](src/MiniInbox.Client/README.md#testing) for details.

## Building for production

```sh
dotnet publish src/MiniInbox.Api -c Release -o publish
```

`dotnet publish` runs `npm ci` and `npm run build` in the client and copies
`dist/` into the published `wwwroot`. Plain `dotnet build` and `dotnet run`
never touch npm. In production the session cookie requires HTTPS, and no demo
data is seeded because `DemoUsers` is only configured for Development.

## Further reading

- [src/MiniInbox.Client/README.md](src/MiniInbox.Client/README.md): client stack, scripts, structure
- [src/MiniInbox.Client/CLAUDE.md](src/MiniInbox.Client/CLAUDE.md): client engineering rules
- [src/MiniInbox.Client/docs/](src/MiniInbox.Client/docs/): design tokens, components, routing, icons

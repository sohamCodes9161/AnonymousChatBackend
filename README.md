# Anonymous Chat — Backend

![CI](https://github.com/sohamCodes9161/AnonymousChatBackend/actions/workflows/ci.yml/badge.svg)

REST + real-time API for a social chat app with a privacy-first **Incognito mode**: conversations that can be made temporary, with messages and media permanently deleted when the session ends.

**Live app:** https://anonymous-chat-frontend-inky.vercel.app/ · **Frontend repo:** [AnonymousChatFrontend](https://github.com/sohamCodes9161/AnonymousChatFrontend)

## Features

- **Auth** – register / login / logout, short-lived JWT access tokens, rotating refresh tokens in an httpOnly cookie
- **Friends** – requests, accept / reject / cancel, remove, block / unblock
- **Chats** – direct and group chats; mute, archive, pin, clear-for-me, unread counts
- **Groups** – owner / admin / member roles, add / remove / promote / demote, avatars, friends-only membership
- **Messages** – text, GIFs (GIPHY links only), images, voice notes; reply, edit, delete for me / for everyone, reactions, forwarding, `@mentions`, search (per chat and global)
- **Incognito mode** – session-scoped messages that are hard-deleted when the session ends (see below)
- **Real-time** – Socket.IO events for messages, reactions, read receipts, typing, presence, notifications
- **Notifications** and per-user **settings**; **account deletion** that anonymises the user and removes their data and media

## Tech stack

Node.js · Express · MongoDB (Atlas) + Mongoose · Socket.IO · Zod · argon2 · JSON Web Tokens · Cloudinary · Vitest + Supertest

## Engineering notes

- **Incognito is a session entity, not a flag.** Messages sent during a session are tagged with its id. Ending it hard-deletes them inside a MongoDB transaction, and Cloudinary files are purged only *after* the commit succeeds. A partial unique index guarantees one active session per chat.
- **Grace period that survives restarts.** When fewer than two members are online, a 2-minute grace period starts. Its expiry is stored in the database and enforced by a sweep job, so a server restart can't leave a session stuck.
- **Auth hardening.** argon2id password hashing; refresh tokens stored only as SHA-256 hashes and rotated on every use; **reuse of a rotated token revokes all of that user's sessions**; login lockout after repeated failures; identical errors for unknown user and wrong password (no username enumeration).
- **Idempotent sends.** A unique partial index on `(chatId, senderId, clientMessageId)` makes retried requests safe — no duplicate messages.
- **Real-time design.** Socket handshake is authenticated once; users join a room per chat plus a personal room; presence is multi-device aware and only broadcast to friends. Catch-up after reconnect uses REST, not replayed events.
- **Decoupled modules.** Friend and group modules publish to an in-process domain event bus; notifications and socket delivery subscribe independently.
- **Media lifecycle.** Deleting a message, ending Incognito, deleting a group or an account removes the matching Cloudinary assets, and a daily sweep removes orphans (disable with `MEDIA_SWEEP_ENABLED=false`).
- **Validation and errors.** Zod validates every request body; all errors use one `{ success, error: { code, message } }` envelope.
- **Security basics.** Helmet, CORS restricted to the frontend origin, rate limiting (stricter on auth routes), uploads verified by magic bytes.

The in-memory presence map is intentionally behind a small interface: scaling to several instances means adding Socket.IO's Redis adapter, not rewriting application logic.

## API overview

All routes are under `/api/v1` and return JSON. Everything except `auth` requires `Authorization: Bearer <accessToken>`.

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` |
| Users | `GET /users/search`, `GET /users/:id`, `PATCH /users/me`, `POST /users/me/avatar`, `DELETE /users/me` |
| Friends | `GET /friends`, `/friends/requests/incoming`, `/friends/requests/outgoing`, `/friends/blocked`; `POST /friends/requests`, `…/:id/accept`, `…/:id/reject`; `DELETE /friends/:userId`; `POST/DELETE /friends/:userId/block` |
| Chats | `GET/POST /chats`, `POST /chats/direct`, `POST /chats/group`, `GET /chats/:id`, members, read / mute / archive / pin / clear |
| Incognito | `GET /chats/:id/incognito`, `POST …/incognito/start`, `POST …/incognito/end` |
| Messages | `GET/POST /chats/:id/messages`, `…/image`, `…/voice`, `…/forward`, `…/delete-for-me`, `…/search`; `GET /chats/search/messages`; `PATCH/DELETE /messages/:id`; `POST /messages/:id/reactions` |
| Notifications | `GET /notifications`, `/notifications/unread-count`, `POST …/:id/read`, `…/read-all` |
| Settings | `GET/PATCH /settings` |
| Health | `GET /health` |

## Getting started

**Prerequisites:** Node.js 20+, a MongoDB database (a free MongoDB Atlas cluster works), a Cloudinary account.

```bash
git clone https://github.com/sohamCodes9161/AnonymousChatBackend.git
cd AnonymousChatBackend
npm install
cp .env.example .env     # then fill in the values below
npm run dev              # http://localhost:3000
curl http://localhost:3000/health
```

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `mongoUrl` | yes | MongoDB connection string |
| `JWT_ACCESS_SECRET` | yes | Secret for access tokens |
| `JWT_REFRESH_SECRET` | yes | Secret for refresh tokens |
| `FRONTEND_URL` | yes | Allowed CORS origin, e.g. `http://localhost:5173` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for uploads | Image and voice storage |
| `JWT_ACCESS_EXPIRY` / `JWT_REFRESH_EXPIRY` | no | Defaults `15m` / `30d` |
| `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCKOUT_DURATION` | no | Defaults `5`, `15m` |
| `COOKIE_DOMAIN`, `COOKIE_SECURE` | no | Leave `COOKIE_DOMAIN` unset unless frontend and backend share a parent domain |
| `MEDIA_SWEEP_ENABLED` | no | Set `false` to disable the orphan-media sweep |
| `PORT` | no | Default `3000` |

The server refuses to start if a required variable is missing. See `.env.example` for the full list.

## Testing

```bash
npm test                  # everything
npm run test:unit         # fast, no database
npm run test:integration  # in-memory MongoDB replica set
```

Unit tests cover utilities, validation, presence, socket auth and error handling. Integration tests run the real Express app against `mongodb-memory-server` (a replica set, so transactions behave as in production) and cover auth flows, Incognito lifecycle and message sending. They never touch your real database. CI runs both on every push and pull request — see `.github/workflows/ci.yml` and `TESTING.md`.

## Project structure

```
src/
  app.js, server.js        Express app (testable) / HTTP + Socket.IO bootstrap
  config/                  Environment loading and validation
  modules/                 auth · users · friends · chats · groups · messages ·
                           incognito · notifications · settings
                           (each: routes → controller → service → model)
  sockets/                 Handshake auth, connection handler, presence, notification bridge
  events/                  Domain event bus
  jobs/                    Orphan-media sweep
  middleware/, utils/      Auth, validation, uploads, errors, Cloudinary helpers
tests/                     unit/ and integration/
```

## Deployment

The API runs on **Render**; the database is **MongoDB Atlas**. In production set `NODE_ENV=production` (cookies become `Secure` and `SameSite=None`) and add all required variables in the Render dashboard.

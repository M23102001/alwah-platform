# ALWAH CONNECT — INITIAL AUDIT (Phase 0)

Date: 2026-12-30 · Repo: `M23102001/alwah-platform` @ `feat/alwah-ai-platform` (`01d1667`)
Scope: the existing session/communication system, measured before any change.

---

## 1. Current Architecture

| Layer | Stack | Evidence |
|---|---|---|
| Frontend | React 19.0, react-router-dom 7.2, Tailwind v4, Vite, TypeScript strict | `frontend/package.json` |
| Frontend deps (total) | `lucide-react`, `pdfjs-dist`, `react`, `react-dom`, `react-router-dom` | `frontend/package.json` |
| Backend | Cloudflare Workers + Hono + TypeScript strict (`noUncheckedIndexedAccess`, `noImplicitReturns`) | `backend/package.json`, `backend/tsconfig.json` |
| Data | D1 (`alwah-db`, id `62da412c-…`), 23 migrations, Durable Object `ROOM_HUB` | `backend/wrangler.toml`, `backend/migrations/` |
| Deploy | Single Worker `alwah` serving `../frontend/dist` assets with `run_worker_first = ["/api/*"]` | `backend/wrangler.toml` |
| Routing | 43 `<Route>` entries in one declarative tree | `frontend/src/App.tsx` |

**Not installed (contrary to the brief's assumptions):** shadcn/ui, Radix/Base UI, Zustand, TanStack Query,
react-hook-form, zod (frontend), sonner, date-fns, recharts, Motion. `zod` exists only in the backend.
The UI kit is a home-grown `frontend/src/components/ui` (`Button`, `Card`, `Input`, `Badge`, `Skeleton`).

---

## 2. Existing Communication Implementation

The session feature is **not** a Jitsi iframe. `JitsiMeeting.tsx` (2 847 lines) is a hand-written
**WebRTC mesh + optional SFU** client whose name is historical.

```
frontend/src/pages/SessionRoomPage.tsx        563 lines  page shell, panels, auth gate
frontend/src/components/JitsiMeeting.tsx     2847 lines  RTCPeerConnection mesh + SFU publish/subscribe
frontend/src/components/SessionRecorder.tsx   360 lines  getDisplayMedia / MediaRecorder
frontend/src/components/SessionGamesPanel.tsx 1621 lines games (+ getUserMedia)
frontend/src/components/PersistentSessionHost.tsx 88     keeps the room alive when navigating away
backend/src/roomHub.ts                        431 lines  Durable Object signalling hub
backend/src/routes/session.routes.ts          495 lines  REST + WS + ICE/TURN + D1 signalling
backend/src/services/session.service.ts       196 lines  session CRUD
```

WebRTC surface actually present:

| Concern | Location |
|---|---|
| `RTCPeerConnection` (mesh + SFU) | `JitsiMeeting.tsx:429,430,651,921` |
| `RTCIceCandidate`, `RTCSessionDescription` | `JitsiMeeting.tsx:643,803,874` |
| STUN list (hardcoded) | `JitsiMeeting.tsx:99-100` — `stun.cloudflare.com:3478/443`, `stun.l.google.com:19302` |
| TURN credentials | `session.routes.ts` `/rtc/ice` → `getIceServers()` (`TURN_KEY_ID`, `TURN_KEY_API_TOKEN`) |
| SFU mode | `session.routes.ts` `/rtc/config` → `CF_CALLS_APP_ID` + `CF_CALLS_APP_SECRET` |
| Signalling (WS) | `GET /api/sessions/:slug/rtc/ws` → Durable Object `ROOM_HUB` per slug |
| Signalling (fallback) | D1-backed polling path in `session.routes.ts` (`/rtc/ws` failure path) |
| Media capture | `getUserMedia` in `JitsiMeeting.tsx`, `SessionGamesPanel.tsx`; `getDisplayMedia` in `SessionRecorder.tsx`, `JitsiMeeting.tsx` |

Mode selection is dynamic: `mode = sfuEnabled ? 'sfu' : 'mesh'` (`session.routes.ts:219`).

---

## 3. Existing APIs (communication-relevant)

| Method | Path | Auth |
|---|---|---|
| GET | `/api/sessions` | `requireAuth()` |
| GET | `/api/sessions/:slug` | `optionalAuth()` |
| POST | `/api/sessions` | `requireAuth()` + `requireRole('teacher','admin')` |
| POST | `/api/sessions/:slug/invite` | teacher/admin |
| PATCH | `/api/sessions/:id/toggle` | teacher/admin |
| DELETE | `/api/sessions/:id` | teacher/admin |
| GET | `/api/sessions/:slug/rtc/ws` (WebSocket upgrade) | `optionalAuth()` |
| GET | `/api/sessions/:slug/rtc/config` | `optionalAuth()` |
| GET | `/api/sessions/:slug/rtc/ice` | rate-limited 30/min |
| GET/POST | `/api/sessions/:slug/rtc/*` (D1 signalling) | `optionalAuth()` + rate limit |

---

## 4. Database Dependencies

| Table | Migration | Used by |
|---|---|---|
| `online_sessions` (`title`, `teacher_id`, `room_slug` UNIQUE, `scheduled_at`, `type ∈ {class, maqraa, lesson}`, `is_active`) | `0001_initial_schema.sql:121` | session CRUD, room existence check |
| `daily_recitations`, `teacher_attendance` | `0001`/later | attendance, evaluation panels |
| `users` (`id`, `role ∈ {student, teacher, parent, admin}`), `students` | `0001` | identity + permissions |

Room identity is `room_slug`, resolved from `online_sessions`. Any new communication layer must keep
`online_sessions` as the academic source of truth (brief Phase 17).

---

## 5. Authentication Flow

1. `POST /api/auth/login` → `auth.controller.ts` signs a JWT with `c.env.JWT_SECRET` (64-hex secret, `wrangler secret`).
2. Token stored client-side, sent as `Authorization: Bearer`; `middlewares/auth.ts:18 requireAuth()` verifies it and sets `c.set('user', …)`.
3. `optionalAuth()` allows guest access to a room by `room_slug` (guest display name via query param, `roomHub` receives `x-alwah-role` / `x-alwah-uid` headers).
4. Roles: `student | teacher | parent | admin`; `requireRole()` gates teacher/admin operations.

---

## 6. Existing Reusable Components

- UI kit: `frontend/src/components/ui/*` (Button, Card, Input, Badge, Skeleton, Modal…).
- Hooks: `useAuth`, `useThemeAndLang` (ar/en + RTL), `useToast`.
- Services: `services/session.api.ts`, `services/portal.api.ts`, `apiRequest` wrapper (JWT injection).
- Academic panels already built: `SessionLibraryPanel` (Mushaf/books), `SessionStudentEvaluationPanel`, `SessionGamesPanel`.
- `PersistentSessionHost`: keep-alive room pattern worth preserving for the new meeting shell.

---

## 7. Files to Replace / Preserve

**Replace (communication plane only)**

| File | Action |
|---|---|
| `components/JitsiMeeting.tsx` | delete after the MoQ path passes integration tests |
| `pages/SessionRoomPage.tsx` | re-implement as the Alwah Connect shell (keep its library/evaluation/games panels) |
| `backend/src/roomHub.ts` (signalling DO) | retire; replaced by relay + HTTP control plane |
| `routes/session.routes.ts` `/rtc/*` (ws, config, ice, D1 signalling) | retire |

**Preserve (academic plane)** — `online_sessions` CRUD, `/api/sessions` list/detail/invite, `SessionLibraryPanel`,
`SessionStudentEvaluationPanel`, `SessionGamesPanel` (its `getUserMedia` usage must be reviewed), `PersistentSessionHost`,
auth middleware, all non-session routes, the AI platform (`backend/src/services/ai`).

---

## 8. Cloudflare Compatibility (verified)

Cloudflare Workers expose **outbound TCP only** — `connect()` is documented as "Use the connect() API to create
outbound TCP connections from Workers" (`developers.cloudflare.com/workers/runtime-apis/tcp-sockets/`, page
`dateModified 2026-12-22`). There is no inbound TCP/UDP listener. Therefore:

- A Rust `moq-relay` **cannot** run inside a Worker (it binds QUIC/UDP and TCP listeners).
- A Worker **can** proxy a WebSocket to the relay, and **can** serve the React app and the control-plane API.

Resulting split (see `ALWAH_CONNECT_ARCHITECTURE.md`): app + API stay on Cloudflare; the relay runs as a
separate process on a host with a public address and is reached directly (or through a Worker WS proxy).

---

## 9. MoQ Integration Plan (verified against published artefacts, not assumptions)

All ten packages named in the brief exist on npm and are published from `github.com/moq-dev/moq`
(checked against `registry.npmjs.org` on 2026-12-30):

| Package | Latest | Deps that matter |
|---|---|---|
| `@moq/net` | 0.22.3 | `@moq/qmux`, `@moq/clock`, `@moq/signals` |
| `@moq/room` | 0.22.1 | `@moq/net`, `@moq/hang`, `@moq/json`, `@moq/watch`, `@moq/publish`, `zod` |
| `@moq/publish` | 0.22.2 | `mediabunny`, `@moq/libav`, `@kixelated/libavjs-webcodecs-polyfill` |
| `@moq/watch` | 0.22.1 | `@moq/msf`, `media-captions` |
| `@moq/auth` | 0.22.1 | `jose`, `zod` |
| `@moq/hang` | 0.22.2 | `@moq/json` |
| `@moq/json` | 0.22.2 | `@moq/net` |
| `@moq/signals` | 0.22.1 | `@moq/clock` |
| `@moq/qmux` | 0.4.2 | `@moq/clock` |
| `@moq/libav` | 0.22.0 | `@libav.js/types` |

No peer-dependency conflicts with React 19: none of them declare React peers (all are framework-agnostic).

**Relay:** no `@moq/relay` npm package exists. The relay is a Rust binary. `crates.io/moq-relay` max version
0.22.6; prebuilt Linux archives are published as GitHub release assets (`moq-relay-v0.22.6-x86_64-unknown-linux-gnu.tar.gz`).
The only argument is a TOML config file. Relevant options: `--listen` (QUIC/UDP), `--web-https-listen`
(HTTPS listener) and the TOML `[web.http] listen` **plain HTTP + WebSocket** listener, plus `[auth] public`
and `--auth-url`/`--auth-public*` for room-scoped authorization.

**Token model:** `@moq/room` exports `claims(room, identity)` → `{ root, subscribe[], publish[] }`, signed with
`@moq/auth` on the trusted backend; the browser dials `new Connection({ url, tokens: [jwt], publish, consume })`.
A room is a path prefix; a participant publishes `{identity}/camera.hang` and `{identity}/screen.hang`.

**Verified in this environment (PoC, 2026-12-30):** the relay binary runs, serves plain HTTP, and the official SDK
connects over the WebSocket fallback with `ALPN moq-lite-07`; a chat track published by one connection was received
by a second connection through the relay (`{"push":{"index":0,"value":"…"}}`). Details in
`ALWAH_CONNECT_ARCHITECTURE.md §6`.

---

## 10. Risks and Limitations

1. **Relay hosting** — Cloudflare cannot host it; a VM/container with public UDP (QUIC) and TCP (WS) is required.
   In this sandbox only HTTP(S) is reachable, so QUIC/WebTransport cannot be exercised end-to-end here; WebSocket is.
2. **Browser codec support** — publishing needs `WebCodecs` + `MediaStreamTrackProcessor`; Safari/iOS support is
   partial, Firefox has no `MediaStreamTrackProcessor`. A clear capability gate is mandatory (brief Phase 14).
3. **Scale** — mesh WebRTC is being replaced by an SFU-less relay (each participant publishes once, the relay fans out),
   but the relay's fan-out capacity per host is finite and must be measured, not claimed.
4. **Recording** — the relay forwards live tracks; recording/playback needs an extra component (brief Phase 9).
5. **Migration risk** — `JitsiMeeting.tsx` is the only working media path today; it must stay until the MoQ path is
   proven, so both live side by side behind a flag, then WebRTC is removed (brief Phase 19).
6. **Existing UI conventions** — no shadcn/Radix/Zustand installed; adding them is allowed but increases bundle size
   and must not collide with the home-grown UI kit.

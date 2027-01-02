# ALWAH CONNECT — PHASE 1 (INTEGRATION)

Date: 2026-12-29 · Repo: `M23102001/alwah-platform`
Scope: put the Phase B PoC into the real session room — `/session/:roomSlug` now runs its live
media over the MoQ relay, behind the Worker's own grant tokens, with WebRTC as the fallback.

**Status: shipped.** `npm run test:session-moq` (frontend) drives a teacher and a student
through the real login and session page and asserts that each paints the other's 1280×720 video.

---

## 1. What changed

| Layer | Change |
|---|---|
| Relay auth | `POST /api/moq/auth` answers the relay's `--auth-url` contract (one JSON POST per `connect`/`attach`/`revalidate`/`end`) |
| Grant tokens | `POST /api/sessions/:slug/moq-token` mints an HS256 token scoped to one room and one identity |
| Data | `online_sessions.transport` (`webrtc` \| `moq`) and `online_sessions.moq_room` (migration `0023`) |
| Room UI | `frontend/src/modules/alwah-connect/MoqMeeting.tsx` — RTL tiles, mic/camera dock, roster, status |
| Transport choice | `/session/:slug` probes `/api/moq/config`; signed-in participants get MoQ, guests keep the WebRTC lobby, moderators can flip the transport pill |
| Fallback | If the token request fails, the relay is unreachable within 9 s, or the transport errors, the room re-renders on WebRTC and tells the user why |

The WebRTC mesh (`JitsiMeeting.tsx`), the games, the whiteboard, the mushaf panels and the
recorder are untouched; MoQ rooms reuse the same page chrome and side panels.

---

## 2. Authorization model

```
teacher/student ──POST /api/sessions/:slug/moq-token──► Worker
                                                        │ HS256 token:
                                                        │   aud = alwah-moq
                                                        │   sid = <room slug>
                                                        │   publish   = alwah/<slug>/u<id>
                                                        │   subscribe = alwah/<slug>
                                                        │   exp = +2h
                                                        ▼
                             browser ──QUIC/WebTransport──► moq-relay ──POST /api/moq/auth──► Worker
                                                                              │ verifies the token,
                                                                              │ re-checks the room in D1,
                                                                              ▼ answers the grant
```

Rules the Worker enforces on every auth event:

1. The token must verify (HS256, `aud = alwah-moq`, not expired) — `MOQ_TOKEN_SECRET` if set, else `JWT_SECRET`.
2. `publish` must be exactly `alwah/<sid>/<identity>`, so a token can never be widened after issue.
3. The room must still exist and be active in D1, so ending a session cuts new connections.
4. `end` events answer with an empty grant (they are informational); anything unverifiable gets 401.

Guests are deliberately excluded: the relay grants access at connect time, and there is no
equivalent of the WebRTC lobby where a teacher admits a guest. Guest links keep working, on
WebRTC, exactly as before.

Known limit: the relay re-asks only on `connect`/`attach`, so a live session outlives its token
until the peer reconnects. Tokens are therefore short (2 h) and the room reconnects with a fresh
one; add a `revalidate` cadence to the grant once the relay's duration encoding is confirmed.

---

## 3. Operating the relay

```toml
# relay.toml
[listen]
bind = "0.0.0.0:4443"
tls.cert = "/etc/moq/cert.pem"
tls.key = "/etc/moq/key.pem"

[web.http]
listen = "0.0.0.0:8080"

[auth]
url = "https://alwah.example.com/api/moq/auth"
```

Then in `backend/wrangler.toml` (or as a secret):

```bash
wrangler secret put MOQ_RELAY_URL      # https://relay.example.com:4443
wrangler secret put MOQ_TOKEN_SECRET   # optional, defaults to JWT_SECRET
```

`MOQ_RELAY_URL` unset ⇒ `/api/moq/config` reports `enabled: false` and every room stays on the
WebRTC mesh, so the relay can be rolled out per environment.

For a local self-signed relay, also set `MOQ_CERT_HASH` to the DER SHA-256; the browser pins it
through `webtransport.serverCertificateHashes`. Use `https://127.0.0.1:4443`, never
`localhost` — Chromium resolves the latter to `::1` and fails with `ERR_ADDRESS_INVALID`.

---

## 4. Tests

| Command | Covers |
|---|---|
| `cd backend && npm run test:e2e` | token issue, grant scoping, tampered/absent token refusal, unknown room, guest refusal (plus the AI-platform suite) |
| `cd frontend && npm run test:session-moq` | two signed-in browsers on `/session/:slug`: transport pill, connection, 1280×720 video both ways, roster count, no page errors |
| `cd frontend && npm run test:connect-poc` | the Phase B harness: raw relay, no app auth, fake camera |

Both browser suites need the dev server (`:12000`), a relay, and the seeded demo accounts.

---

## 5. Next

1. **Recording**: subscribe on the relay (or run a headless MoQ client) instead of
   `MediaRecorder` in one participant's tab — `SessionRecorder` is intentionally not in the MoQ dock.
2. **Moderation parity**: mute/remove a participant, spotlight, and the teacher-admit lobby that
   MoQ currently cannot express.
3. **Data channels**: the games/whiteboard sync still travels over the `ROOM_HUB` WebSocket; move
   it to MoQ JSON tracks once the panels are re-plumbed.
4. **Revalidation**: add `revalidate` to the grant so a revoked token ends a live session.

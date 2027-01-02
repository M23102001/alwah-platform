# ALWAH CONNECT — PHASE B (MoQ PROOF OF CONCEPT)

Date: 2026-12-29 · Repo: `M23102001/alwah-platform`
Scope: prove that a browser can publish and receive live audio/video through a self-hosted
MoQ relay with **no WebRTC**, then decide whether Phase 1 (replacing the mesh) is worth it.

**Status: PASS.** Two browser contexts exchange live 1280×720 H.264 video and Opus audio
through `moq-relay` over QUIC/WebTransport, with the same code path the session room will use.

---

## 1. What was built

| Artifact | Purpose |
|---|---|
| `frontend/src/modules/alwah-connect/poc/MoqPocPage.tsx` | Standalone `/connect-poc` page: connect, join a room, publish camera/mic, watch peers |
| `frontend/scripts/test-connect-poc.mjs` | Two-context Playwright acceptance test (`npm run test:connect-poc`) |
| `ALWAH_CONNECT_INITIAL_AUDIT.md` | Phase 0 audit of the existing session stack |

Stack used by the page: `@moq/net` (connection), `@moq/room` (`Local`, `Room`, `Member`,
`Roster`), `@moq/publish` (`Camera`/`Microphone` sources), `@moq/watch` (`Player`), all 0.22.x.

Relay: `moq-relay` 0.22.6 (Rust), QUIC on `127.0.0.1:4443`, HTTP/WS fallback on `:12001`.

---

## 2. Verified results

```
alice.status      connected            (transport = WebTransport over QUIC)
bob.status        connected
roster            both participants discovered
alice.localTracks ["video:live"]
alice.seesBob     { ok: true, size: [1280, 720], sum: 786226 }
bob.seesAlice     { ok: true, size: [1280, 720], sum: 785507 }
page errors       []
RESULT: PASS
```

Measured bandwidth claim for one 720p rendition: **4.17 Mbit/s** (`grant`), negotiated by the
relay's PROBE estimate — no manual bitrate configuration.

Encoding is WebCodecs (`avc3.640028`, `video/hd` 1280×720 @3.3 Mbit/s, `video/sd` 640×352
@1.2 Mbit/s), so the browser ladder comes from `@moq/publish` and the receiver picks a
rendition that fits its grant.

---

## 3. Pitfalls found (each cost a debugging round)

1. **WebTransport needs a pinned certificate.** A browser refuses `https://` QUIC to a
   self-signed relay. Pin the DER SHA-256:
   `webtransport: { serverCertificateHashes: [{ algorithm: 'sha-256', value: '<hex>' }] }`.
   Use `https://127.0.0.1:4443`, not `localhost` — Chromium resolves the latter to `::1` and
   fails with `ERR_ADDRESS_INVALID` when the relay binds IPv4 only.
2. **WebSocket is not a video fallback.** Over WS the receiver's PROBE estimate never
   materialises, the player's grant stays at its 32 kbit/s default, and no video rendition fits.
   Roster, chat and JSON tracks work fine — video does not.
3. **`subscribe()` reports changes only.** A `Member` that already exists when a component
   subscribes never fires, so its canvas is never attached. Read `signal.peek()` once, then
   subscribe.
4. **`Room.out.remotes` is replaced wholesale on every roster change.** Holding a `Remote`
   captured from an older map keeps a dead object that never updates; keep the map itself in
   React state and re-render from it.
5. **Attaching a canvas is what starts video.** Until `member.canvas.set(canvas)` runs, the
   player claims only audio bandwidth, so nothing is downloaded. A black tile usually means
   "no canvas", not "no network".
6. **WebCodecs is required** (encode and decode). Chromium has it; older Safari and some
   embedded webviews do not — those peers need a fallback.

---

## 4. Why this matters for Alwah

The current session room runs a hand-written WebRTC mesh (`JitsiMeeting.tsx`, 2 847 lines)
plus a Durable Object signalling hub, STUN/TURN credentials and an optional SFU. MoQ replaces
that with:

- **one relay** instead of peer connections: no mesh fan-out, no per-peer bitrate drift,
  server-side recording and fan-out become relay concerns;
- **no signalling protocol**: names are paths (`room/identity/camera`), so the roster is an
  announce stream, not a WS message schema;
- **one bandwidth budget**: the relay probes and allocates, instead of every client guessing.

Costs: a Rust relay must be operated (or MoQ Cloud used), WebCodecs support becomes a hard
requirement, and the existing recording/games panels must be re-plumbed.

---

## 5. Phase 1 plan (delivered — see `ALWAH_CONNECT_PHASE_1.md`)

1. **Transport**: `/session/:roomSlug` opens a MoQ room `alwah/<slug>`; keep WebRTC behind a
   feature flag for one release.
2. **Auth**: the relay accepts a JWT (`tokens` on the connection, verified by the relay's auth
   hook). Issue a short-lived token from `POST /api/sessions/:slug/token`, signed with the
   Worker's secret, scoped to `alwah/<slug>/<identity>`.
3. **Data**: `online_sessions` gains `transport` (`webrtc` | `moq`) and `moq_room`; the D1
   roster becomes advisory — presence comes from the relay.
4. **UI**: RTL grid of `Member` tiles, teacher controls (mute, spotlight), reuse
   `MushafReader`/`BookReaderModal` as side panels.
5. **Recording**: subscribe on the relay (or a headless MoQ client) instead of
   `MediaRecorder` in one participant's tab.
6. **Rollout**: relay behind a health check, client falls back to WebRTC when the QUIC
   handshake fails.

---

## 6. Reproducing the PoC

```bash
# relay (self-signed cert for pinning, 7-day validity, ECDSA P-256)
openssl ecparam -name prime256v1 -genkey -noout -out /tmp/moq-tls/key.pem
openssl req -new -x509 -key /tmp/moq-tls/key.pem -out /tmp/moq-tls/cert.pem \
  -days 7 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
moq-relay relay.toml   # [listen] bind = "127.0.0.1:4443", tls.cert/key, [web.http] listen = "0.0.0.0:12001"

# test
cd frontend
CERT_HASH=$(openssl x509 -in /tmp/moq-tls/cert.pem -outform der | sha256sum | cut -d' ' -f1) \
RELAY=https://127.0.0.1:4443 npm run test:connect-poc
```

Open `/connect-poc?relay=https://127.0.0.1:4443&wt=<hash>&room=alwah/demo&identity=teacher`
in two tabs to use it by hand.

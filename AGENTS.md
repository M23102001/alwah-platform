# AGENTS.md — Alwah platform (أكاديمية أَلْوَاح)

## Stack
- Backend: Cloudflare Workers + Hono + TypeScript + D1 (`backend/`), wrangler dev on port 12000 serving `frontend/dist`.
- Frontend: React + TS + Tailwind + Vite (`frontend/`).
- Auth: cookie session, roles `admin | teacher | student | parent`.
- TypeScript is strict: `strict`, `noUncheckedIndexedAccess`, `noImplicitReturns` in backend.

## Commands
- Typecheck: `cd backend && npx tsc --noEmit` · `cd frontend && npx tsc --noEmit`
- Build: `cd frontend && npm run build` (emits `dist/`, served by wrangler)
- Tests: `cd backend && npm run test:ai` (routing) · `npm run test:genui` (GenUI validator) · `npm run test:e2e` (API end-to-end, needs the dev server)
- Dev server: `cd backend && npx wrangler dev -c wrangler.local.toml --port 12000 --ip 0.0.0.0`
- Local D1 file: `backend/.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite`
  - `wrangler d1 execute --file` fails with `SQLITE_TOOBIG` for large seeds (Quran JSON); write directly with `python3` + `sqlite3` while the dev server is stopped.

## AI platform (multi-provider: routing, failover, usage)
- Modules under `backend/src/services/ai/`:
  - `providers.ts` — CRUD for `ai_providers` (protocol `openai | anthropic | gemini`, base URL, key, status). Keys are encrypted at rest with `AI_SECRET_KEY` (AES-GCM; falls back to a `JWT_SECRET`-derived key, flagged as weak); API responses only expose `hasKey` + a fingerprint, never the key.
  - `adapters.ts` — provider discovery (`GET /models` normalised across the three protocols), `classifyPricing` (`free` only when both input and output are exactly 0; missing pricing is `unknown`, never `free`), `inferCapabilities` from the model id.
  - `models.ts` — the `ai_models` catalogue (enable/disable, favourite, manual add, test, price labels).
  - `classify.ts` — `analyzeTask()`: deterministic task profile (`quick_qa | analysis | coding | vision | research | planning | summarize | translation`, complexity, needsVision/Tools/LongContext/Reasoning). No model call.
  - `router.ts` — `rankCandidates()` scores every eligible model on quality, price, latency and measured reliability with per-mode weights (`auto | fast | quality | economy | free | manual`). Price is one signal, never the deciding one; `manual` pins the chosen model first and keeps ranked fallbacks behind it.
  - `circuit.ts` — per-provider breaker in `ai_provider_health` (`FAILURE_THRESHOLD = 3`, `OPEN_MS = 60s`); an open breaker hides the provider until `nextProbeAt`, then one probe is allowed.
  - `orchestrator.ts` — `executeWithFailover()`: classify → rank → call → classify failure (`server | rate_limit | timeout | auth | network`) → switch. Auth failures never fail over (a bad key must be fixed, not routed around); `policy.maxSwitches`, `timeoutMs`, `retryDelayMs`, cost caps and budget apply. Also owns the routing policy (`ai_routing_policy`) and `previewRouting()`.
  - `usage.ts` — per-request ledger (`ai_usage`) feeding the usage page: tokens, latency, cost (only when a price is known), failover log.
- Agent bridge: `backend/src/services/ai/agent-bridge.ts` exposes the orchestrator to the agent engine as Gemini-shaped parts, so tool-calling, GenUI and SSE stay unchanged.
- Endpoints (all under `/api/ai`, admin only except `routing/preview`):
  `GET|POST /providers`, `GET|PUT|DELETE /providers/:id`, `POST /providers/:id/test`, `POST /providers/:id/models/discover`, `POST /providers/:id/models/sync`, `POST /providers/:id/health/reset`, `GET /providers/health`,
  `GET /models`, `POST /models`, `PUT|DELETE /models/:id`, `POST /models/:id/test`,
  `GET|PUT /routing`, `POST /routing/preview`, `GET /usage/summary`, `GET /usage/failovers`.
- Security: admin-only + `apiRateLimit` (`ai-platform` bucket), SSRF guard in `services/ai/ssrf.ts` (private + `http:` blocked unless `AI_ALLOW_PRIVATE_URLS=1`, which is a local-dev-only flag), every mutation writes `audit_logs` (`AI_PROVIDER_*`, `AI_MODEL_TEST`, `AI_ROUTING_UPDATE`, `AI_BREAKER_RESET`).
- UI: `/admin/ai-providers`, `/admin/ai-models`, `/admin/ai-routing`, `/admin/ai-usage` (`frontend/src/pages/admin/AdminAi*.tsx` + `AiAdminTabs.tsx`, client in `services/aiPlatform.api.ts`). The assistant message header shows the provider that actually answered (e.g. `Failover B`), and a failover step appears in the timeline when a switch happened.
- `npm run test:e2e` is self-contained: it starts a throwaway OpenAI-compatible provider on `127.0.0.1`, syncs + pins it through the routing policy, runs the agent twice (normal model and a model stuck in a tool loop), asserts one executed step per run, GenUI blocks, reported provider, usage ledger growth and audit entries, then restores the policy and deletes the provider. It needs `AI_ALLOW_PRIVATE_URLS=1` on the dev server (the SSRF guard rejects loopback base URLs otherwise), so it cannot run against production.
- Tests: `cd backend && npm run test:ai` (esbuild bundle + node, no framework) covers pricing classification, capability inference, task profiling, ranking (free-only, breaker, manual pinning, capability filters) and breaker windows.

## AI agent (page `/assistant`)
- `backend/src/services/agent/tools.ts` — tool registry; each tool = real D1 query + `summary` (shown in the UI operation card) + `forModel` (markdown for the LLM).
- `backend/src/services/agent/engine.ts` — `runAgent()` emits SSE events (`start`, `plan`, `step`, `delta`, `done`, `error`).
  - Gemini function-calling loop (`gemini-2.5-flash`) when `GEMINI_API_KEY` is set; the model writes each operation title.
  - Local deterministic planner + composer fallback (no key) so the page always works; Workers AI (`AI` binding) optionally rewrites the answer.
  - `visionBlocked` guard: attachments without OCR engine produce an explanation instead of random tools.
  - Duplicate-call guard: identical `name + args` calls replay the stored tool result instead of re-querying D1, and after `MAX_REPEATED_CALLS` (2) the loop stops and asks the model for the final answer — a model stuck in a tool loop can no longer emit the same operation card five times. Repeated `render_ui` payloads are rendered once.
- `backend/src/services/agent/vision.ts` — OCR for images/PDF (Gemini inline data, else Workers AI vision for images only).
- `frontend/src/services/ocr.client.ts` — browser OCR fallback used when no server key exists: Tesseract.js (`ara` for Arabic UI, `eng` otherwise) for images, bundled `pdfjs-dist` for text PDFs (scanned pages fall back to Tesseract). PDF text is reversed/NFKC-normalized because Chrome/Word write Arabic glyphs in visual order. Extracted text travels in `attachments[].text` (`provider: 'browser'`).
- `knowledge_search` tool uses `instr(lower(...))` instead of `LIKE` — D1 rejects long Arabic LIKE patterns with `LIKE or GLOB pattern too complex`.
- Endpoints: `POST /api/ai/agent` (SSE, emits `start|plan|step|suggestions|delta|done|error`), `POST /api/ai/ocr`, `GET /api/ai/status`, `GET /api/ai/tools`.
- Frontend: `frontend/src/pages/AssistantPage.tsx` + `frontend/src/components/ai/*`:
  - `Avatar.tsx` / `ProfileDialog.tsx` + `hooks/useAgentPreferences.ts` — user & agent avatars (gradient, emoji, uploaded photo), stored per user.
  - `HistoryDrawer.tsx` — threads open from an edge tab (`alwah-history-drawer`, `alwah-history-tab`). Both are pinned to the inline-end edge with `[dir='rtl']` / `[dir='ltr']` rules in `index.css`, so the tab sits on the left in Arabic and on the right in English; chat itself stays full width.
  - `OperationsTimeline.tsx` — stage-by-stage view (only the running operation is expanded, with spinner + live timer), narration line for the last finished stage, progress bar, raw tool output panel with copy, and **auto-collapse ~1.2s after the run finishes**. AI messages render full width with no avatar.
  - `MessageActions.tsx` — per-message options (copy, edit & resend, quote, regenerate, read aloud via speechSynthesis, 👍/👎, export, delete).
  - `CommandPalette.tsx` (Ctrl/⌘+K), `ToolsDrawer.tsx` (live `/api/ai/tools` catalog), `Composer.tsx` (attachments, OCR, voice input).
  - Threads persist in `localStorage` under `alwah_agent_threads_v2:<userId>` with attachment payloads stripped.
- `DashboardLayout` renders `/assistant` edge-to-edge (`p-0`, no `max-w-7xl`) so the workspace fills the viewport.
- The composer floats over the conversation (`alwah-composer-glass`: translucent gradient + `backdrop-filter`, solid fallback under `@supports not`). Every layer inside it must stay translucent or the messages behind it disappear; the scroll container carries `pb-[190px]` so the last message can always clear it.
- Animations/utilities live at the end of `frontend/src/index.css` (`alwah-fade-up`, `alwah-aurora-blob`, `alwah-thread-drawer`, …).

## Generative UI (GenUI)
- Protocol: `backend/src/services/genui/blocks.ts` — a declarative tree of typed nodes (`kpi`, `bar`, `donut`, `line`, `table`, `timeline`, `checklist`, `progress`, `callout`, `cards`, `tabs`, `kv`, `code`, `actions`, `form`, `heading`, `text`, `carousel`, `gallery`, `flow`, `quiz`, `flashcards`, `math`, `file`). No HTML/CSS/JS ever reaches the browser; unknown or malformed nodes are dropped by `sanitizeBlocks()` (limits in `GENUI_LIMITS`: 40 nodes, depth 3, 200 rows, 96 KB payload).
- Producers:
  - Deterministic — `backend/src/services/genui/from-tools.ts` maps real D1 tool results to blocks; tools return them as `ToolResult.ui`. The model never supplies the numbers.
  - LLM-driven — the Gemini path exposes a `render_ui` tool taking `blocks_json`; the engine parses, sanitizes and emits. Invalid JSON gets an error response so the model falls back to Markdown.
- Transport: SSE event `{type:'ui', id, source, blocks}`; the client appends blocks to the message (`ChatMessage.blocks`) and persists them with the thread.
- Rendering: `frontend/src/components/genui/` — `GenUiRenderer` (per-node error boundary + text fallback) → `registry.tsx` (type → component) → `charts.tsx` (inline SVG, no chart dependency), `DataTable.tsx` (sort/search/pagination/CSV with BOM), `interactive.tsx` (checklist, form, actions, cards), `media.tsx` (carousel, gallery + lightbox, flow, quiz, flashcards, `MathExpression`, file card).
- Media safety: `gallery`/`file` URLs pass `safeUrl()` — only `http(s)://`, root-relative `/…` and `data:image/(png|jpeg|webp|gif);base64` survive; `quiz` is rejected unless exactly one option is marked `correct`. `math` renders a LaTeX subset (fractions, roots, scripts, Greek) to React nodes, never HTML.
- Catalogue: `/admin/ai-components` (`AdminAiComponentsPage`) renders every node type through the real registry with an action echo — use it to eyeball a component change without seeding a conversation.
- Interactions return as structured turns: `GenUiAction` is either `{kind:'prompt'}` (quick reply) or `{kind:'state'}` (component state serialized into the next user message), handled by `handleGenUiAction` in `AssistantPage.tsx`.
- Test hooks: `.alwah-genui-node` (one per rendered block, with `data-genui-type`) and `li[data-agent-step]` (operation cards) — use them in Playwright checks.
- Tests: `npm run test:genui` in `backend/` (node --experimental-strip-types, no framework) covers the validator — unknown types, hostile strings, `javascript:` links, row/depth/payload limits.

## Layout rules (scrolling)
- Two-column pages scroll each column on its own instead of scrolling the whole page:
  - `/login`: `lg:h-dvh lg:overflow-hidden` on the grid, the hero column scrolls, the form column scrolls inside `lg:pt-10` (keeps the theme/lang buttons pinned).
  - `AdminBotControlPage`: the add-forms are `lg:sticky lg:top-24 lg:self-start` next to the long lists.

## Session rooms (list pages)
- Dates are formatted with `toLocaleString(isAr ? 'ar-EG' : 'en-GB', {...})`; never print `scheduled_at` raw — the ISO `T`/`Z` tokens flip inside RTL text and read as garbage.
- Room cards use theme-aware colours (`text-[#0F1B17] dark:text-[#F3F1EA]`, `text-[#5E6D67] dark:text-[#8FA39B]`). Plain `text-slate-900` is invisible on the dark card surface.
- Card header: `min-w-0 flex-1` on the text column, `shrink-0` on the badge column, `line-clamp-2 break-words` on the title. A `truncate` flex child collapses to zero width when the row wraps.
- `session_invitations` (migration `0024`) backs "دعوة طلاب"; the student list query joins it, so a missing table 500s `/api/sessions` for every student.

## Conventions
- RTL-first: use logical utilities (`ms-*`, `me-*`, `start-*`, `end-*`, `ps-*`, `pe-*`).
- Arabic UI copy uses Egyptian-friendly MSA; API messages are Arabic too.
- All user-facing numbers must come from D1 queries — never hardcode demo values in the agent.

## Alwah Connect (MoQ media transport — the only transport)
- MoQ is the only media transport: `MoqMeeting.tsx` is what `/session/:roomSlug` renders, and there is no WebRTC mesh behind it. When the relay is unreachable the room shows a retry card (`moqError`) instead of degrading to another transport. `relayReachableFrom()` in `moq.service.ts` keeps `/api/moq/config` from advertising a loopback relay to remote browsers.
- The relay's `[web.http]` listener is what browsers reach: WebTransport first, then a WebSocket upgrade on the same origin (the sandbox maps it to `https://work-2-<sandbox>.prod-runtime.all-hands.dev`). Point `MOQ_RELAY_URL` at a host browsers can open, not at loopback.
- Video tiles pin the renderer to Canvas2D (`localStorage.alwah.renderer = 'auto'` opts back into WebGPU). Drawing a `VideoFrame` through WebGPU renders green on several GPU drivers, which looks exactly like a broken camera.
- A remote tile covers its canvas until `player.video.source.out.track` names a rendition, so an idle or undecodable camera shows the participant's initial and the decode error instead of a blank or green rectangle. `member.player` is undefined, and some of its getters throw, until the member's catalog arrives — every access is guarded.
- The session page has no chrome of its own: the room fills the viewport and its header carries the title, the live timer, the connection state and the headcount. Do not add a second bar above it.
- `PlugNmeetRoom` animates through `motion/react`; the level is a user setting (`alwah.room.prefs`, three levels) so a machine that stutters can turn it off without a rebuild.
- Room keyboard shortcuts: `m` mic, `v` camera, `c` chat, `b` board, `p` people, `Esc` closes the panel. They are ignored while a text field has focus.
- A green tile is a decode that painted nothing. Remote tiles draw through Canvas2D — set `player.renderer.in.backend` **before** `member.canvas.set(canvas)`, because the backend is read when the canvas is assigned and a canvas keeps the context it was given. The WebGPU path is what paints green on several drivers, so it is opt-in from the Display sheet.
- `isFlatGreen` separates a broken decode (uniform mid-green, near-zero variance) from a camera pointed at something green (which has variance), so the watchdog in `RoomTiles` does not fire on a real picture: a flat green remote tile gets a fresh canvas and one retry, a flat green local tile gets `camera.source.retry()` and then a message telling the user the camera is unusable.
- Remote audio plays through an AudioContext the browser may create suspended, because the room connects after an `await` and Chrome only lets a context start inside a gesture. `useRemoteAudio` in `roomAudio.ts` resumes every context on the first pointerdown/keydown, forces volume to 1, and reports when a context stays suspended so the room can show the "تشغيل الصوت" button.
- Tiles live in `frontend/src/modules/alwah-connect/RoomTiles.tsx`; the shell in `PlugNmeetRoom.tsx` only arranges them.
- The room shell is `frontend/src/modules/alwah-connect/PlugNmeetRoom.tsx`: plugnmeet-client's layout (header with live timer and connection chip, centred tile grid, docked side column, footer dock) over MoQ media. Its design tokens are copied from plugnmeet-client (MIT) into `frontend/src/styles/plugnmeet-tokens.css`, which `src/index.css` imports so Tailwind v4 merges the `@theme` block.
- The session page opens one room socket and passes it into the room as `bus`; the hub keys peers by client, so a second socket from the room steals the first and chat silently stops crossing clients.
- Chat, whiteboard and roster are `frontend/src/components/SessionStudio.tsx`; the room renders it docked and keeps it mounted while closed, because the bus only delivers to live subscriptions and the panel holds the log.
- Room data does not ride MoQ yet: chat, the whiteboard, mushaf/game sync and presence go over the room's Durable Object socket (`/api/sessions/:slug/rtc/ws`, `useRoomBus` in `frontend/src/hooks/useRoomBus.ts`), which fans `{kind, payload}` out to every peer. Media stays on MoQ; the two paths are independent.
- `SessionStudio.tsx` is the collaboration panel (ChatScope chat, Excalidraw board, roster), lazy-loaded because Excalidraw is ~3 MB. Board snapshots are sent on a 400 ms trailing timer and skipped past 48 KB so the hub's 64 KB frame limit never trips.
- Auth is two-sided and must stay that way: `POST /api/sessions/:slug/moq-token` (signed-in participants only) mints an HS256 token scoped to `alwah/<slug>/u<id>`, and the relay calls `POST /api/moq/auth` on every session event, where `backend/src/services/moq.service.ts` re-checks the token, the publish prefix and the room's `is_active` row. Anonymous guests are gone with WebRTC: the room shows a sign-in card instead of a name form.
- Relay config lives in `backend/.dev.vars` / `wrangler.toml`: `MOQ_RELAY_URL`, `MOQ_CERT_HASH` (dev self-signed pinning), `MOQ_TOKEN_SECRET` (defaults to `JWT_SECRET`). Unset ⇒ `/api/moq/config` reports `enabled: false` and nothing changes for users.
- The relay's auth contract answers with plain prefix arrays: `{"publish": ["alwah/<slug>/u1"], "subscribe": ["alwah/<slug>"]}`. An object such as `{"publish": {"path": [...]}}` is rejected with "a publish object names a `rate` or `exclude_hidden`".
- WebTransport only for video: over the relay's WebSocket fallback the PROBE estimate never arrives, the player's grant stays at 32 kbit/s and no video rendition fits (audio and JSON tracks still work). Self-signed relay certs must be pinned via `webtransport.serverCertificateHashes`, and the URL must be `https://127.0.0.1:4443` — `localhost` resolves to `::1` and fails with `ERR_ADDRESS_INVALID`.
- `@moq/signals` `subscribe()` fires on changes only: read `signal.peek()` once and then subscribe, or a `Member` that already exists never gets its canvas.
- `Room.out.remotes` is replaced wholesale on every roster change; keep the map in React state (`useRemotes`) instead of capturing `Remote` objects from a `peek()` snapshot, otherwise the tile keeps a dead `Remote` that never updates. Member names come from the `user.name` signal, which arrives after the first roster event — subscribe to it per tile.
- A black remote tile almost always means "no canvas attached": `member.canvas.set(canvas)` is what makes the player claim video bandwidth (grant went 32 kbit/s → 4.17 Mbit/s once attached).
- Tests: `cd backend && npm run test:e2e` (token/grant rules, plus the AI suite) and `cd frontend && npm run test:session-moq` (teacher + student on the real page, asserts both see 1280×720). `npm run test:connect-poc` is the raw-relay harness without app auth. Both browser suites need the dev server on `:12000` and a relay. Background: `ALWAH_CONNECT_INITIAL_AUDIT.md`, `ALWAH_CONNECT_PHASE_B.md`, `ALWAH_CONNECT_PHASE_1.md`.

/**
 * End-to-end checks for the AI platform against a running dev server.
 *
 *   cd backend && npm run test:e2e
 *   BASE=http://127.0.0.1:8787 E2E_PHONE=... E2E_PASSWORD=... npm run test:e2e
 *
 * The run is self-contained: it starts a throwaway OpenAI-compatible provider on localhost,
 * registers it, pins it through the routing policy, exercises the agent SSE stream (including a
 * model that keeps asking for the same tool), then restores the policy and deletes the provider.
 * The SSRF guard rejects loopback base URLs unless the server runs with AI_ALLOW_PRIVATE_URLS=1,
 * which keeps this script from ever touching production. Set E2E_READ_ONLY=1 to skip the
 * throwaway-provider section and only run the checks that are safe against a live deployment.
 */
import http from 'node:http';

const BASE = (process.env.BASE ?? 'http://127.0.0.1:12000').replace(/\/+$/, '');
const PHONE = process.env.E2E_PHONE ?? '01000000001';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Admin@123456';
const READ_ONLY = process.env.E2E_READ_ONLY === '1';
const MOCK_MODEL = 'e2e-mock-model';
const PROVIDER_NAME = 'E2E Mock Provider';

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}

const checks: Check[] = [];
function expect(name: string, ok: boolean, detail = ''): void {
  checks.push({ name, ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function api(
  method: string,
  path: string,
  options: { body?: unknown; cookie?: string } = {}
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.cookie) headers.Cookie = options.cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function login(phone = PHONE, password = PASSWORD): Promise<string> {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, password }),
  });
  if (!res.ok) throw new Error(`login failed: ${res.status} ${await res.text()}`);
  const raw = res.headers.get('set-cookie') ?? '';
  const match = raw.match(/alwah_token=([^;]+)/);
  if (!match) throw new Error('login did not return an alwah_token cookie');
  return `alwah_token=${match[1]}`;
}

interface MockHandle {
  port: number;
  state: { loop: boolean; calls: number };
  close: () => Promise<void>;
}

async function startMockProvider(): Promise<MockHandle> {
  const state = { loop: false, calls: 0 };
  const server = http.createServer((req, res) => {
    const send = (status: number, payload: unknown) => {
      const body = JSON.stringify(payload);
      res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
      res.end(body);
    };
    if (req.method === 'GET' && req.url?.startsWith('/v1/models')) {
      send(200, {
        object: 'list',
        data: [
          {
            id: MOCK_MODEL,
            object: 'model',
            name: 'E2E Mock Model',
            context_length: 32_000,
            pricing: { prompt: '0', completion: '0' },
            architecture: { input_modalities: ['text'], output_modalities: ['text'] },
          },
        ],
      });
      return;
    }
    if (req.method === 'POST' && req.url?.startsWith('/v1/chat/completions')) {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        state.calls += 1;
        const payload = raw ? JSON.parse(raw) : {};
        const messages: Array<{ role?: string }> = Array.isArray(payload.messages) ? payload.messages : [];
        const tools: Array<{ function?: { name?: string } }> = Array.isArray(payload.tools) ? payload.tools : [];
        const sawToolResult = messages.some((message) => message.role === 'tool');
        // `loop` mimics a model that never stops asking for the same tool.
        if (tools.length > 0 && (state.loop || !sawToolResult)) {
          send(200, {
            choices: [
              {
                message: {
                  content: null,
                  tool_calls: [
                    {
                      id: 'call_e2e_1',
                      type: 'function',
                      function: { name: tools[0]?.function?.name ?? 'academy_overview', arguments: '{"scope":"academy"}' },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
            usage: { prompt_tokens: 11, completion_tokens: 5, total_tokens: 16 },
          });
          return;
        }
        send(200, {
          choices: [{ message: { content: 'إجابة اختبار نهاية إلى نهاية' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 9, completion_tokens: 3, total_tokens: 12 },
        });
      });
      return;
    }
    send(404, { error: { message: 'not found' } });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    port,
    state,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

interface AgentRun {
  steps: Array<{ title: string; status: string }>;
  blocks: Array<{ type: string }>;
  done: Record<string, unknown> | null;
  error: unknown;
  text: string;
}

async function runAgent(cookie: string, message: string): Promise<AgentRun> {
  const res = await fetch(`${BASE}/api/ai/agent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', Cookie: cookie },
    body: JSON.stringify({ message, mode: 'analyst', lang: 'ar', history: [] }),
  });
  const body = await res.text();
  const events = body
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .filter((payload) => payload && payload !== '[DONE]')
    .flatMap((payload) => {
      try {
        return [JSON.parse(payload)];
      } catch {
        return [];
      }
    });
  const steps = events.filter((event) => event.type === 'step' && event.status === 'done');
  const blocks = events.filter((event) => event.type === 'ui').flatMap((event) => event.blocks ?? []);
  const done = events.find((event) => event.type === 'done') ?? null;
  const error = events.find((event) => event.type === 'error') ?? null;
  return { steps, blocks, done, error, text: typeof done?.text === 'string' ? done.text : '' };
}

const POLICY_FIELDS = [
  'mode',
  'primaryProviderId',
  'primaryModel',
  'secondaryProviderId',
  'secondaryModel',
  'allowedProviderIds',
  'disallowedProviderIds',
  'taskModels',
  'failoverEnabled',
  'maxRetries',
  'maxSwitches',
  'retryDelayMs',
  'timeoutMs',
  'maxCostPerRequest',
  'monthlyBudget',
  'preferLatency',
] as const;

async function main(): Promise<void> {
  const cookie = await login();

  /* ---------------------------------------------------------------- auth */
  const anonymous = await api('GET', '/api/ai/providers');
  expect('auth: providers are admin-only', anonymous.status === 401, `status=${anonymous.status}`);

  /* ----------------------------------------------------------- providers */
  const providers = await api('GET', '/api/ai/providers', { cookie });
  const providerList: any[] = providers.json?.data?.providers ?? [];
  const leaks = providerList.filter(
    (provider) => 'apiKey' in provider || 'api_key' in provider || 'key' in provider || typeof provider.hasKey !== 'boolean'
  );
  expect('providers: response carries hasKey only, never the key', providers.status === 200 && leaks.length === 0, `providers=${providerList.length}`);

  /* ------------------------------------------------------------- routing */
  const routing = await api('GET', '/api/ai/routing', { cookie });
  const savedPolicy = routing.json?.data?.policy ?? null;
  expect('routing: policy is readable', routing.status === 200 && savedPolicy !== null);

  const preview = await api('POST', '/api/ai/routing/preview', {
    cookie,
    body: { message: 'حلّل لي أداء الطلاب هذا الشهر', mode: 'free' },
  });
  const previewData = preview.json?.data ?? {};
  const previewOk =
    preview.status === 200 &&
    typeof previewData.profile?.taskType === 'string' &&
    Array.isArray(previewData.candidates) &&
    previewData.candidates.every((candidate: any) => candidate.priceStatus.startsWith('free'));
  expect('routing: free preview only offers free models', previewOk, `candidates=${previewData.candidates?.length ?? 0}`);

  /* --------------------------------------------------------------- moq */
  const moqConfig = await api('GET', '/api/moq/config');
  if (!moqConfig.json?.data?.enabled) {
    expect('moq: relay unset, every room stays on the WebRTC mesh', moqConfig.status === 200);
  } else {
    const slug = process.env.E2E_ROOM_SLUG ?? 'alwah-noor-evening';
    const issued = await api('POST', `/api/sessions/${slug}/moq-token`, { cookie, body: {} });
    const data = issued.json?.data ?? {};
    const issuedOk =
      issued.status === 200 &&
      data.enabled === true &&
      typeof data.token === 'string' &&
      data.room === `alwah/${slug}` &&
      typeof data.identity === 'string';
    expect('moq: a participant token is issued for the room', issuedOk, issuedOk ? `identity=${data.identity}` : `status=${issued.status}`);

    if (issuedOk) {
      const b64 = (value: string) => Buffer.from(value, 'utf8').toString('base64url');
      const grant = await api('POST', '/api/moq/auth', {
        body: { event: 'connect', token: { kind: 0, value: b64(data.token) } },
      });
      const scoped =
        grant.status === 200 &&
        grant.json?.publish?.[0] === `${data.room}/${data.identity}` &&
        grant.json?.subscribe?.[0] === data.room;
      expect('moq: the relay grant is scoped to the participant path', scoped, JSON.stringify(grant.json));

      const forged = await api('POST', '/api/moq/auth', {
        body: { event: 'connect', token: { kind: 0, value: b64(`${data.token.slice(0, -4)}beef`) } },
      });
      expect('moq: a tampered token is refused', forged.status === 401, `status=${forged.status}`);

      const anonymous = await api('POST', '/api/moq/auth', { body: { event: 'connect' } });
      expect('moq: a session without a token is refused', anonymous.status === 401, `status=${anonymous.status}`);

      const unknown = await api('POST', '/api/sessions/no-such-room/moq-token', { cookie, body: {} });
      expect('moq: unknown rooms get no token', unknown.status === 404, `status=${unknown.status}`);

      const guest = await api('POST', `/api/sessions/${slug}/moq-token`, { body: {} });
      expect('moq: guests get no token (they keep the WebRTC lobby)', guest.status === 401, `status=${guest.status}`);
    }
  }

  /* ---------------------------------------------------- session rooms */
  const teacherCookie = await login(
    process.env.E2E_TEACHER_PHONE ?? '01000000002',
    process.env.E2E_TEACHER_PASSWORD ?? 'Teacher@123456'
  );
  const roomList = await api('GET', '/api/sessions', { cookie: teacherCookie });
  const rooms: any[] = roomList.json?.data?.sessions ?? [];
  const roomsOk =
    roomList.status === 200 && rooms.length > 0 && rooms.every((room) => typeof room.transport === 'string');
  expect('sessions: the teacher sees rooms with their transport', roomsOk, `status=${roomList.status} rooms=${rooms.length}`);

  const room = rooms[0];
  if (room) {
    const invited = await api('POST', `/api/sessions/${room.room_slug}/invite`, {
      cookie: teacherCookie,
      body: { student_ids: [1] },
    });
    expect(
      'sessions: a teacher can invite a student into a room',
      invited.status === 200 && invited.json?.data?.invited === 1,
      `status=${invited.status}`
    );

    const studentCookie = await login(
      process.env.E2E_STUDENT_PHONE ?? '01000000003',
      process.env.E2E_STUDENT_PASSWORD ?? 'Student@123456'
    );
    const studentList = await api('GET', '/api/sessions', { cookie: studentCookie });
    const studentRooms: any[] = studentList.json?.data?.sessions ?? [];
    const seesRoom = studentList.status === 200 && studentRooms.some((row) => row.room_slug === room.room_slug);
    expect('sessions: the invited student lists the room', seesRoom, `status=${studentList.status} rooms=${studentRooms.length}`);
  }

  if (READ_ONLY) {
    const health = await api('GET', '/api/health');
    expect('health: reports ok', health.status === 200 && health.json?.data?.status !== 'error', `status=${health.status}`);
    console.log('\nread-only mode: skipping provider pinning and agent runs');
    return;
  }

  /* ------------------------------------------------- pinned mock provider */
  const mock = await startMockProvider();
  let providerId: number | null = null;
  try {
    const created = await api('POST', '/api/ai/providers', {
      cookie,
      body: {
        name: PROVIDER_NAME,
        baseUrl: `http://127.0.0.1:${mock.port}/v1`,
        apiKey: 'e2e-test-key',
        protocol: 'openai',
      },
    });
    providerId = created.json?.data?.provider?.id ?? null;
    if (created.status !== 201 || !providerId) {
      expect('setup: throwaway provider is accepted', false, `status=${created.status} ${JSON.stringify(created.json?.error ?? {})}`);
      return;
    }

    const synced = await api('POST', `/api/ai/providers/${providerId}/models/sync`, { cookie });
    const models: any[] = synced.json?.data?.models ?? synced.json?.data?.created ?? [];
    const model = models.find((row) => row.modelId === MOCK_MODEL) ?? null;
    expect('setup: model discovery sees the mock model', model !== null, `models=${models.length}`);
    if (model?.id) {
      await api('PUT', `/api/ai/models/${model.id}`, { cookie, body: { isEnabled: true, priceStatus: 'free' } });
    }

    const pinned = await api('PUT', '/api/ai/routing', {
      cookie,
      body: {
        mode: 'manual',
        primaryProviderId: providerId,
        primaryModel: MOCK_MODEL,
        secondaryProviderId: null,
        secondaryModel: null,
        failoverEnabled: false,
        maxSwitches: 0,
      },
    });
    expect('routing: policy can pin the mock provider', pinned.status === 200, `mode=${pinned.json?.data?.policy?.mode}`);

    const usageBefore = await api('GET', '/api/ai/usage/summary?days=1', { cookie });
    const requestsBefore = usageBefore.json?.data?.summary?.totalRequests ?? 0;

    /* -------------------------------------------------------- agent run */
    mock.state.loop = false;
    const normal = await runAgent(cookie, 'كم عدد الطلاب في الأكاديمية؟');
    expect('agent: no transport error', normal.error === null, JSON.stringify(normal.error ?? {}).slice(0, 120));
    expect('agent: runs the tool exactly once', normal.steps.length === 1, `steps=${normal.steps.length}`);
    expect('agent: streams GenUI blocks from the tool result', normal.blocks.length > 0, `blocks=${normal.blocks.map((b) => b.type).join(',')}`);
    expect('agent: reports the provider that answered', normal.done?.provider === PROVIDER_NAME, `provider=${String(normal.done?.provider)}`);
    expect('agent: returns final text', normal.text.trim().length > 0, normal.text.slice(0, 60));

    /* -------------------------------------------------- duplicate guard */
    mock.state.loop = true;
    const looping = await runAgent(cookie, 'كم عدد الطلاب في الأكاديمية؟');
    mock.state.loop = false;
    expect('agent: a looping model still runs the tool once', looping.steps.length === 1, `steps=${looping.steps.length}`);
    expect('agent: looping run still answers', looping.text.trim().length > 0, looping.text.slice(0, 60));

    const usageAfter = await api('GET', '/api/ai/usage/summary?days=1', { cookie });
    const requestsAfter = usageAfter.json?.data?.summary?.totalRequests ?? 0;
    expect('usage: ledger records both runs', requestsAfter >= requestsBefore + 2, `${requestsBefore} → ${requestsAfter}`);

    const audit = await api('GET', '/api/portal/audit-logs?limit=50', { cookie });
    const actions: string[] = (audit.json?.data?.logs ?? []).map((row: any) => row.action);
    expect('audit: provider + routing changes are logged', actions.includes('AI_PROVIDER_CREATE') && actions.includes('AI_ROUTING_UPDATE'), actions.slice(0, 5).join(','));
  } finally {
    if (providerId) await api('DELETE', `/api/ai/providers/${providerId}`, { cookie });
    if (savedPolicy) {
      const restore: Record<string, unknown> = {};
      for (const field of POLICY_FIELDS) if (field in savedPolicy) restore[field] = savedPolicy[field];
      await api('PUT', '/api/ai/routing', { cookie, body: restore });
    }
    await mock.close();
  }
}

main()
  .catch((err) => {
    console.error('e2e crashed:', err);
    checks.push({ name: 'crashed', ok: false, detail: String(err) });
  })
  .finally(() => {
    const failed = checks.filter((check) => !check.ok);
    console.log(`\napi e2e: ${checks.length - failed.length} passed, ${failed.length} failed`);
    if (failed.length > 0) process.exitCode = 1;
  });

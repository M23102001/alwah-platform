#!/usr/bin/env node
/**
 * Alwah Connect — Phase B acceptance test.
 *
 * Drives two independent browser contexts against the real relay: each joins the
 * same room with the fake camera/mic, then the test asserts that
 *   1. both transports connect,
 *   2. each roster discovers the other participant,
 *   3. each side paints the other's camera into a canvas (non-black pixels),
 *   4. the local capture track is live.
 *
 * Nothing here is mocked: real WebCodecs encoding, real relay, real decoding.
 *
 *   RELAY=https://127.0.0.1:4443 CERT_HASH=<sha256 of the relay cert DER> \
 *     APP=http://127.0.0.1:12000 node scripts/test-connect-poc.mjs
 *
 * Without CERT_HASH the test uses the relay's WebSocket fallback (`RELAY` as http).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const APP = process.env.APP ?? 'http://127.0.0.1:12000';
const RELAY = process.env.RELAY ?? 'http://127.0.0.1:12001';
const CERT_HASH = process.env.CERT_HASH ?? '';
const ROOM = process.env.ROOM ?? `alwah/poc-${Date.now()}`;
const ARTIFACTS = process.env.ARTIFACTS ?? '.artifacts';

const MEDIA_ARGS = [
  '--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
];

function query(identity) {
  const params = new URLSearchParams({ relay: RELAY, room: ROOM, identity });
  if (CERT_HASH) params.set('wt', CERT_HASH);
  return `${APP}/connect-poc?${params.toString()}`;
}

async function open(browser, identity) {
  const context = await browser.newContext({ permissions: ['camera', 'microphone'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(query(identity));
  await page.getByTestId('join').click();
  return { page, errors };
}

async function canvasLuma(page, identity) {
  return page.evaluate(async (id) => {
    for (let attempt = 0; attempt < 60; attempt++) {
      const canvas = document.querySelector(`[data-testid="remote-${id}"] canvas`);
      if (canvas && canvas.width > 0 && canvas.height > 0) {
        const data = canvas
          .getContext('2d')
          .getImageData(0, 0, Math.min(canvas.width, 64), Math.min(canvas.height, 64)).data;
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
        if (sum > 1000) return { ok: true, size: [canvas.width, canvas.height], sum };
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const canvas = document.querySelector(`[data-testid="remote-${id}"] canvas`);
    return { ok: false, size: canvas ? [canvas.width, canvas.height] : null };
  }, identity);
}

const browser = await chromium.launch({ args: MEDIA_ARGS });
const failures = [];
const results = {};

try {
  const alice = await open(browser, 'alice');
  const bob = await open(browser, 'bob');

  for (const [name, side] of [['alice', alice], ['bob', bob]]) {
    await side.page.waitForFunction(
      () => document.querySelector('[data-testid="status"]')?.textContent?.includes('connected'),
      null,
      { timeout: 25000 },
    );
    results[`${name}.status`] = 'connected';
  }

  await alice.page.waitForSelector('[data-testid="remote-bob"]', { timeout: 30000 });
  await bob.page.waitForSelector('[data-testid="remote-alice"]', { timeout: 30000 });
  results.roster = 'both participants discovered';

  results['alice.localTracks'] = await alice.page.evaluate(() => {
    const stream = document.querySelector('[data-testid="local-video"]')?.srcObject;
    return stream ? stream.getTracks().map((track) => `${track.kind}:${track.readyState}`) : [];
  });
  if (!results['alice.localTracks'].some((track) => track.startsWith('video:live'))) {
    failures.push('alice has no live local video track');
  }

  results['alice.seesBob'] = await canvasLuma(alice.page, 'bob');
  results['bob.seesAlice'] = await canvasLuma(bob.page, 'alice');
  if (!results['alice.seesBob'].ok) failures.push('alice never painted bob');
  if (!results['bob.seesAlice'].ok) failures.push('bob never painted alice');

  results.errors = [...alice.errors, ...bob.errors].filter(
    (message) => !message.includes('Permissions policy violation'),
  );
  if (results.errors.length > 0) failures.push(`page errors: ${results.errors.join('; ')}`);

  await mkdir(ARTIFACTS, { recursive: true });
  await alice.page.screenshot({ path: `${ARTIFACTS}/connect-poc-alice.png`, fullPage: true });
  await bob.page.screenshot({ path: `${ARTIFACTS}/connect-poc-bob.png`, fullPage: true });
} finally {
  await browser.close();
}

await mkdir(ARTIFACTS, { recursive: true });
await writeFile(`${ARTIFACTS}/connect-poc.json`, `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results, null, 2));
console.log(failures.length === 0 ? 'RESULT: PASS' : `RESULT: FAIL — ${failures.join('; ')}`);
process.exit(failures.length === 0 ? 0 : 1);

/**
 * Acceptance test for the MoQ session room: two guests join the real `/session/:slug` page and
 * must see each other's video through the relay.
 *
 *   cd frontend && npm run test:session-moq
 *   BASE=http://127.0.0.1:12000 SLUG=alwah-noor-evening npm run test:session-moq
 *
 * Requires a running Alwah dev server with MOQ_RELAY_URL set (see backend/.dev.vars), a
 * reachable relay, and the seeded demo accounts (teacher 01000000002, student 01000000003).
 * Guests are excluded from MoQ on purpose — they keep the WebRTC lobby.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const BASE = (process.env.BASE ?? 'http://127.0.0.1:12000').replace(/\/+$/, '');
const SLUG = process.env.SLUG ?? 'alwah-noor-evening';
const ARTIFACTS = new URL('../.artifacts/', import.meta.url);
const TEACHER = { phone: process.env.E2E_TEACHER_PHONE ?? '01000000002', password: process.env.E2E_TEACHER_PASSWORD ?? 'Teacher@123456' };
const STUDENT = { phone: process.env.E2E_STUDENT_PHONE ?? '01000000003', password: process.env.E2E_STUDENT_PASSWORD ?? 'Student@123456' };

const failures = [];
function expect(name, ok, detail = '') {
  if (!ok) failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function joinAs(browser, account) {
  const context = await browser.newContext({ permissions: ['camera', 'microphone'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  const phone = page.locator('form input').nth(0);
  await phone.waitFor({ timeout: 30_000 });
  await phone.fill(account.phone);
  await page.locator('form input[type=password]').first().fill(account.password);
  await page.getByRole('button', { name: /دخول إلى المنصة|Sign in|Login/ }).first().click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30_000 });

  await page.goto(`${BASE}/session/${SLUG}`, { waitUntil: 'domcontentloaded' });
  return { context, page, errors };
}

async function waitConnected(page) {
  try {
    await page.locator('[data-testid=moq-status]').waitFor({ timeout: 30_000 });
    await page.waitForFunction(
      () => document.querySelector('[data-testid=moq-status]')?.textContent?.includes('connected'),
      null,
      { timeout: 30_000 }
    );
    return true;
  } catch {
    return false;
  }
}

/** Resolves with the painted canvas size once a remote tile carries real pixels. */
async function waitRemoteVideo(page) {
  try {
    await page.locator('[data-testid^=moq-remote-] canvas').first().waitFor({ timeout: 30_000 });
    await page.waitForFunction(
      () => {
        const canvas = document.querySelector('[data-testid^=moq-remote-] canvas');
        if (!canvas || !canvas.width || !canvas.height) return false;
        const context = canvas.getContext('2d');
        if (!context) return false;
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let sum = 0;
        for (let i = 0; i < data.length; i += 4000) sum += data[i] ?? 0;
        return sum > 1000;
      },
      null,
      { timeout: 40_000 }
    );
    return page.evaluate(() => {
      const canvas = document.querySelector('[data-testid^=moq-remote-] canvas');
      return [canvas?.width ?? 0, canvas?.height ?? 0];
    });
  } catch {
    return null;
  }
}

async function main() {
  await mkdir(ARTIFACTS, { recursive: true });
  const browser = await chromium.launch({
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });

  try {
    const teacher = await joinAs(browser, TEACHER);
    const student = await joinAs(browser, STUDENT);

    const pill = await teacher.page.locator('[data-testid=transport-pill]').textContent().catch(() => null);
    expect('room negotiates the MoQ transport', pill?.includes('MoQ') ?? false, `pill=${pill?.trim() ?? 'missing'}`);

    expect('teacher connects', await waitConnected(teacher.page));
    expect('student connects', await waitConnected(student.page));

    const teacherRemote = await waitRemoteVideo(teacher.page);
    const studentRemote = await waitRemoteVideo(student.page);
    expect('teacher sees the student', teacherRemote !== null, teacherRemote ? `${teacherRemote[0]}x${teacherRemote[1]}` : 'no video');
    expect('student sees the teacher', studentRemote !== null, studentRemote ? `${studentRemote[0]}x${studentRemote[1]}` : 'no video');

    const header = await teacher.page.locator('[data-testid=moq-status]').locator('xpath=..').textContent();
    expect('teacher roster holds two participants', (header ?? '').includes('2'), `header=${header?.trim()}`);

    expect('no page errors on the teacher', teacher.errors.length === 0, teacher.errors.join(' | '));
    expect('no page errors on the student', student.errors.length === 0, student.errors.join(' | '));

    await teacher.page.screenshot({ path: new URL('session-moq-teacher.png', ARTIFACTS).pathname });
    await student.page.screenshot({ path: new URL('session-moq-student.png', ARTIFACTS).pathname });

    await writeFile(
      new URL('session-moq.json', ARTIFACTS),
      JSON.stringify({ base: BASE, slug: SLUG, transport: pill?.trim() ?? null, teacherRemote, studentRemote, failures }, null, 2)
    );

    await teacher.context.close();
    await student.context.close();
  } finally {
    await browser.close();
  }
}

await main();
if (failures.length > 0) {
  console.error(`\nRESULT: FAIL\n${failures.map((line) => ` - ${line}`).join('\n')}`);
  process.exit(1);
}
console.log('\nRESULT: PASS');

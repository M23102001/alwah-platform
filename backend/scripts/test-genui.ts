/**
 * GenUI protocol tests — run with: npm run test:genui
 * (node --experimental-strip-types, no test framework needed)
 */
import assert from 'node:assert/strict';
import { GENUI_LIMITS, countNodes, sanitizeBlocks, ui } from '../src/services/genui/blocks.ts';

let passed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

test('accepts a well-formed node set', () => {
  const { blocks, dropped } = sanitizeBlocks([
    ui.kpi([{ label: 'طلاب', value: '12' }]),
    ui.bar([{ label: 'إيرادات', value: 100 }], { title: 'ميزانية' }),
    ui.table([{ key: 'name', label: 'الطالب' }], [{ name: 'أحمد' }], { searchable: true }),
  ]);
  assert.equal(dropped, 0);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0]?.type, 'kpi');
});

test('drops unknown node types instead of rendering them', () => {
  const { blocks, dropped } = sanitizeBlocks([
    { type: 'html', html: '<img src=x onerror=alert(1)>' },
    { type: 'script', code: 'alert(1)' },
    { type: 'iframe', src: 'https://evil.test' },
  ]);
  assert.equal(blocks.length, 0);
  assert.equal(dropped, 3);
});

test('keeps hostile strings as inert text', () => {
  const payload = '<script>alert(1)</script>';
  const { blocks } = sanitizeBlocks([{ type: 'text', text: payload }]);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]?.type, 'text');
  assert.equal((blocks[0] as { text: string }).text, payload);
  // Only a whitelisted type survives, and its content is a plain string field.
  assert.deepEqual(Object.keys(blocks[0] as object).sort(), ['muted', 'text', 'type']);
});

test('rejects javascript: links and event handler attributes', () => {
  const { blocks } = sanitizeBlocks([
    { type: 'actions', items: [{ label: 'x', prompt: 'javascript:alert(1)', href: 'javascript:alert(1)' }] },
  ]);
  assert.equal(blocks.length, 1);
  assert.deepEqual(Object.keys((blocks[0] as { items: object[] }).items[0] as object).sort(), ['label', 'prompt']);
});

test('clamps oversized tables', () => {
  const rows = Array.from({ length: 500 }, (_, index) => ({ name: `student-${index}` }));
  const { blocks } = sanitizeBlocks([{ type: 'table', columns: [{ key: 'name', label: 'Name' }], rows }]);
  const table = blocks[0] as { rows: unknown[] };
  assert.equal(table.rows.length, GENUI_LIMITS.maxRows);
});

test('ignores cells that are not part of a declared column', () => {
  const { blocks } = sanitizeBlocks([
    {
      type: 'table',
      columns: [{ key: 'name', label: 'Name' }],
      rows: [{ name: 'ok', secret: 'leak' }],
    },
  ]);
  assert.deepEqual((blocks[0] as { rows: unknown[] }).rows, [{ name: 'ok' }]);
});

test('drops non-finite numbers', () => {
  const { blocks, dropped } = sanitizeBlocks([{ type: 'bar', data: [{ label: 'x', value: Number.POSITIVE_INFINITY }] }]);
  assert.equal(blocks.length, 0);
  assert.equal(dropped, 1);
});

test('enforces nesting depth', () => {
  const three = {
    type: 'tabs',
    tabs: [{ label: 'a', blocks: [{ type: 'tabs', tabs: [{ label: 'b', blocks: [{ type: 'text', text: 'ok' }] }] }] }],
  };
  assert.equal(countNodes(sanitizeBlocks([three]).blocks), 3, 'three levels render');

  const four = {
    type: 'tabs',
    tabs: [
      {
        label: 'a',
        blocks: [
          { type: 'tabs', tabs: [{ label: 'b', blocks: [{ type: 'tabs', tabs: [{ label: 'c', blocks: [{ type: 'text', text: 'deep' }] }] }] }] },
        ],
      },
    ],
  };
  assert.equal(sanitizeBlocks([four]).blocks.length, 0, 'a fourth level collapses the branch');
});

test('rejects an oversized payload entirely', () => {
  const huge = Array.from({ length: 40 }, (_, index) => ({
    type: 'text',
    text: `${index}-`.padEnd(GENUI_LIMITS.maxString, 'x'),
  }));
  const { blocks } = sanitizeBlocks(huge);
  assert.equal(blocks.length, 0, 'a payload above maxPayloadBytes must not reach the client');
});

test('form nodes need an id and at least one field', () => {
  assert.equal(sanitizeBlocks([{ type: 'form', fields: [{ id: 'a', label: 'A' }] }]).blocks.length, 0);
  assert.equal(sanitizeBlocks([{ type: 'form', id: 'f' }]).blocks.length, 0);
  const { blocks } = sanitizeBlocks([{ type: 'form', id: 'f', fields: [{ id: 'a', label: 'A', type: 'number' }] }]);
  assert.equal(blocks.length, 1);
});

test('truncates long strings instead of failing the node', () => {
  const { blocks } = sanitizeBlocks([{ type: 'text', text: 'x'.repeat(10_000) }]);
  assert.equal((blocks[0] as { text: string }).text.length, GENUI_LIMITS.maxString);
});

test('ignores junk input without throwing', () => {
  for (const input of [null, undefined, 42, 'text', [], [null, 1, 'x'], { type: null }]) {
    const result = sanitizeBlocks(input);
    assert.ok(Array.isArray(result.blocks));
  }
});

test('counts nested nodes for budget checks', () => {
  const { blocks } = sanitizeBlocks([
    ui.tabs([
      { label: 'a', blocks: [ui.text('one'), ui.text('two')] },
      { label: 'b', blocks: [ui.text('three')] },
    ]),
  ]);
  assert.equal(countNodes(blocks), 4);
});

test('gallery only accepts http(s), root-relative and raster data URLs', () => {
  const { blocks } = sanitizeBlocks([
    {
      type: 'gallery',
      images: [
        { src: 'https://cdn.example.com/a.jpg', alt: 'remote' },
        { src: '/banners/banner-mushaf.jpg', alt: 'local' },
        { src: 'javascript:alert(1)', alt: 'js' },
        { src: 'data:text/html;base64,PHNjcmlwdD4=', alt: 'html data' },
        { src: '//evil.test/x.png', alt: 'protocol relative' },
        { src: 'data:image/png;base64,iVBORw0KGgo=', alt: 'png data' },
      ],
    },
  ]);
  const images = (blocks[0] as { images: Array<{ src: string }> }).images;
  assert.deepEqual(
    images.map((image) => image.src),
    ['https://cdn.example.com/a.jpg', '/banners/banner-mushaf.jpg', 'data:image/png;base64,iVBORw0KGgo=']
  );
});

test('quiz must carry a question, two options and one correct answer', () => {
  const base = { type: 'quiz', id: 'q1', question: 'Q?' };
  assert.equal(sanitizeBlocks([{ ...base, options: [{ id: 'a', label: 'A' }] }]).blocks.length, 0);
  assert.equal(
    sanitizeBlocks([{ ...base, options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] }]).blocks.length,
    0,
    'no correct option means the client cannot reveal an answer'
  );
  const ok = sanitizeBlocks([
    { ...base, options: [{ id: 'a', label: 'A', correct: true }, { id: 'b', label: 'B' }] },
  ]);
  assert.equal(ok.blocks.length, 1);
});

test('file nodes keep only whitelisted kinds and safe hrefs', () => {
  const { blocks } = sanitizeBlocks([
    { type: 'file', name: 'report.pdf', kind: 'pdf', href: 'javascript:alert(1)' },
    { type: 'file', name: 'weird.bin', kind: 'exe' },
  ]);
  assert.deepEqual(blocks[0], { type: 'file', name: 'report.pdf', kind: 'pdf', size: undefined, href: undefined });
  assert.equal((blocks[1] as { kind: string }).kind, 'other');
});

test('carousel and flow drop items without a title', () => {
  const { blocks } = sanitizeBlocks([
    { type: 'carousel', items: [{ title: 'ok', text: 'x' }, { text: 'no title' }] },
    { type: 'flow', steps: [{ title: 'a' }, { text: 'b' }] },
  ]);
  assert.equal((blocks[0] as { items: unknown[] }).items.length, 1);
  assert.equal((blocks[1] as { steps: unknown[] }).steps.length, 1);
});

test('flashcards need both sides of the card', () => {
  const { blocks } = sanitizeBlocks([
    { type: 'flashcards', id: 'f', cards: [{ front: 'q', back: 'a' }, { front: 'q2' }] },
  ]);
  assert.equal((blocks[0] as { cards: unknown[] }).cards.length, 1);
});

test('math expressions are length-capped plain text', () => {
  const { blocks } = sanitizeBlocks([{ type: 'math', expression: 'x'.repeat(2000) }]);
  assert.equal((blocks[0] as { expression: string }).expression.length, 500);
});

console.log(`\nGenUI protocol: ${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.error(`  ✗ ${failure}`);
if (failures.length > 0) process.exit(1);

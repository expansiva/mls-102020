/// <mls fileReference="_102020_/l2/aura/plugins/pageDefinitionRead.test.ts" enhancement="_blank" />
// The three results of reading a page's shared definition as text: a definition, none, and unreadable.
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { readPageDefinition } from '/_102020_/l2/aura/plugins/pageDefinitionRead.js';

const PATH = '_102047_/l2/tarefas/web/shared/home.defs.ts';

type StoredFile = { status?: string; getContent: () => Promise<string> };

/** A store holding one file, or nothing, under PATH. */
function store(file: StoredFile | null): void {
  (globalThis as unknown as { mls: unknown }).mls = {
    stor: {
      files: file ? { [PATH]: file } : {},
      convertFileReferenceToFile: (reference: string) => ({ reference }),
      getKeyToFile: (info: { reference: string }) => info.reference,
    },
  };
}

const holding = (source: string): StoredFile => ({ getContent: async () => source });

function errors(context: TestContext): string[] {
  const logged: string[] = [];
  context.mock.method(console, 'error', (message: string) => { logged.push(message); });
  return logged;
}

const HEADER = `/// <mls fileReference="${PATH}" enhancement="_blank"/>\n\n`;

test('definition: the declared object, also with a pipeline after it', async context => {
  const logged = errors(context);
  store(holding(`${HEADER}export const definition = {\n  "a": "{ not a brace",\n  "b": [1]\n} as const;\n\n`
    + 'export const pipeline = [\n  { "id": "x" }\n] as const;\n'));
  assert.deepEqual(await readPageDefinition(PATH), { kind: 'definition', definition: { a: '{ not a brace', b: [1] } });
  assert.deepEqual(logged, []);
});

test('definition: the one named so, not an object exported before it', async () => {
  store(holding(`${HEADER}export const pipeline = [{ "id": "x" }] as const;\nexport const definition = { "a": 1 } as const;\n`));
  assert.deepEqual(await readPageDefinition(PATH), { kind: 'definition', definition: { a: 1 } });
});

test('none: no file, a deleted file, and a file with no definition', async context => {
  const logged = errors(context);
  store(null);
  assert.deepEqual(await readPageDefinition(PATH), { kind: 'none' });
  store({ ...holding('export const definition = { "a": 1 } as const;'), status: 'deleted' });
  assert.deepEqual(await readPageDefinition(PATH), { kind: 'none' });
  store(holding(`${HEADER}export const skill = \`\n# Page { x }\n\`;\n`));
  assert.deepEqual(await readPageDefinition(PATH), { kind: 'none' });
  assert.deepEqual(logged, []);
});

test('unreadable: the file does not read', async context => {
  const logged = errors(context);
  store({ getContent: async () => { throw new Error('boom'); } });
  assert.deepEqual(await readPageDefinition(PATH), { kind: 'unreadable' });
  assert.equal(logged.length, 1);
  assert.ok(logged[0].includes(PATH), logged[0]);
});

test('unreadable: a declared definition that does not parse', async context => {
  const logged = errors(context);
  for (const source of [
    'export const definition = {\n  "a": 1,\n',
    'export const definition = { a: 1 } as const;\n',
    'export const definition = {\n  "a": \n} as const;\nexport const pipeline = [{ "id": "x" }] as const;\n',
  ]) {
    store(holding(HEADER + source));
    assert.deepEqual(await readPageDefinition(PATH), { kind: 'unreadable' }, source);
  }
  assert.equal(logged.length, 3);
  assert.ok(logged.every(line => line.includes(PATH)), logged.join('\n'));
});

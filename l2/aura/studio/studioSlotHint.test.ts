/// <mls fileReference="_102020_/l2/aura/studio/studioSlotHint.test.ts" enhancement="_blank" />
// The hint that names a slot element in the picker's Slots tree, over a live slot whose children the
// molecule MOVED into what it renders (the source `<TableHead>` is left empty).
import assert from 'node:assert/strict';
import test from 'node:test';
import { projectedSlotText, slotHint } from '/_102020_/l2/aura/studio/studioSlotHint.js';

/** Just enough of an Element for these functions: tag, attributes, children, text, a query. */
class Fake {
  parentElement: Fake | null = null;
  children: Fake[] = [];
  attributes = new Map<string, string>();
  ownText = '';
  constructor(public tagName: string, init: { attrs?: Record<string, string>; text?: string; kids?: Fake[] } = {}) {
    this.tagName = tagName.toUpperCase();
    for (const [key, value] of Object.entries(init.attrs ?? {})) this.attributes.set(key, value);
    this.ownText = init.text ?? '';
    for (const kid of init.kids ?? []) this.append(kid);
  }
  append(kid: Fake): this {
    kid.parentElement = this;
    this.children.push(kid);
    return this;
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  get textContent(): string {
    return this.ownText + this.children.map((kid) => kid.textContent).join('');
  }
  querySelectorAll(selector: string): Fake[] {
    const attribute = /^\[([\w-]+)\]$/u.exec(selector)?.[1];
    const found: Fake[] = [];
    const walk = (node: Fake): void => {
      for (const kid of node.children) {
        if (attribute && kid.attributes.has(attribute)) found.push(kid);
        walk(kid);
      }
    };
    walk(this);
    return found;
  }
}

function molecule(slotTags: string[], extra: Record<string, unknown> = {}): Fake {
  return Object.assign(new Fake('groupviewtable--ml-data-table'), { slotTags }, extra);
}

const TAGS = new Set(['TABLEHEADER', 'TABLEROW', 'TABLEHEAD', 'TABLECELL', 'EMPTY']);
const asEl = (node: Fake) => node as unknown as HTMLElement;

test('a live table header: the source is empty, the molecule says what it shows', () => {
  const heads = ['Nome', 'Tarefas abertas', 'Descrição'].map(() => new Fake('TableHead'));
  const row = new Fake('TableRow', { kids: heads });
  const shown = new Map(heads.map((head, index) => [head, ['Nome', 'Tarefas abertas', 'Descrição'][index]]));
  const table = molecule(['TableHead'], { getLiveText: (source: Fake) => shown.get(source) ?? '' });
  table.append(new Fake('TableHeader', { kids: [row] }));

  // Before the fix the tree read `1 2 3`: the hint only looked at the empty source.
  assert.equal(slotHint(asEl(heads[0]), TAGS), '');
  assert.deepEqual(
    heads.map((head) => slotHint(asEl(head), TAGS, () => projectedSlotText(table as unknown as Element, head as unknown as Element))),
    ['Nome', 'Tarefas abertas', 'Descrição'],
  );
});

test('the source\'s own text and a naming attribute still come first', () => {
  const asked: string[] = [];
  const projected = () => {
    asked.push('x');
    return 'projected';
  };
  assert.equal(slotHint(asEl(new Fake('TableHead', { text: '  Own   text ' })), TAGS, projected), 'Own text');
  assert.equal(slotHint(asEl(new Fake('Tab', { attrs: { title: 'Geral' } })), TAGS, projected), 'Geral');
  assert.deepEqual(asked, [], 'nothing projected is read when the element names itself');
});

test('a slot holding slots stays unnamed — a row would read as all its cells', () => {
  const row = new Fake('TableRow', { kids: [new Fake('TableCell', { text: 'a' })] });
  assert.equal(slotHint(asEl(row), TAGS, () => 'a b c'), '');
});

test('a slot projected by tag name reads the anchor of ITS molecule, only when it has no same-name sibling', () => {
  const empty = new Fake('Empty');
  const nested = molecule(['Empty']);
  nested.append(new Fake('span', { attrs: { 'data-ml-live-slot': 'Empty' }, text: 'not ours' }));
  const table = molecule(['Empty']);
  table.append(empty);
  table.append(nested);
  table.append(new Fake('div', { kids: [new Fake('span', { attrs: { 'data-ml-live-slot': 'Empty' }, text: 'Nenhuma lista' })] }));
  assert.equal(projectedSlotText(table as unknown as Element, empty as unknown as Element), 'Nenhuma lista');

  const twin = new Fake('Empty');
  table.append(twin);
  assert.equal(projectedSlotText(table as unknown as Element, empty as unknown as Element), '', 'two same-name slots cannot share one anchor');
});

test('a molecule that throws while answering leaves the hint empty', () => {
  assert.equal(slotHint(asEl(new Fake('TableHead')), TAGS, () => {
    throw new Error('mid-update');
  }), '');
});

test('long text is cut like every other hint', () => {
  assert.equal(slotHint(asEl(new Fake('TableHead')), TAGS, () => 'Uma coluna com um título bem comprido'), 'Uma coluna com um título…');
});

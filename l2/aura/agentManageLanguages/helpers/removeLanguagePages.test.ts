/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/removeLanguagePages.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { sourceWithoutLanguage } from '/_102020_/l2/aura/agentManageLanguages/helpers/removeLanguagePages.js';

const root = new URL('./fixtures/d2_307/', import.meta.url);

function pages(): { name: string; source: string }[] {
  const found: { name: string; source: string }[] = [];
  for (const side of ['desktop', 'mobile']) {
    for (const file of readdirSync(new URL(side, root))) {
      if (!file.endsWith('.ts')) continue;
      found.push({ name: `${side}/${file}`, source: readFileSync(new URL(`${side}/${file}`, root), 'utf8') });
    }
  }
  return found;
}

/** The shape the translator leaves: `const pageMessage_es: PageMessageType = {…}` just before `const pageMessages`. */
function withEs(source: string): string {
  const match = /const pageMessage_pt_br: PageMessageType = (\{[\s\S]*?\n\});/.exec(source);
  if (!match) throw new Error('fixture has no pageMessage_pt_br');
  const body = match[1].replace(/'([^'\\]|\\.)*'/gu, (literal) => `'ES ${literal.slice(1)}`);
  const decl = `const pageMessage_es: PageMessageType = ${body};\n`;
  return source
    .replace(/const pageMessages\b/u, `${decl}const pageMessages`)
    .replace(
      /(const pageMessages: Record<string, PageMessageType> = \{[^}]*?)(\s*\};)/u,
      `$1, 'es': pageMessage_es$2`,
    );
}

test('removing es restores each slack page byte for byte', () => {
  const list = pages();
  assert.equal(list.length, 6);
  for (const page of list) {
    assert.equal(sourceWithoutLanguage(withEs(page.source), 'es', 'en'), page.source, page.name);
  }
});

test('removing the source language throws and writes nothing', () => {
  const page = pages()[0];
  assert.throws(() => sourceWithoutLanguage(withEs(page.source), 'en', 'en'), /língua de origem|source language/);
  assert.equal(sourceWithoutLanguage(page.source, 'es', 'en'), page.source);
});

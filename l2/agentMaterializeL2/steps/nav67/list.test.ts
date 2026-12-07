/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/nav67/list.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { composeM4ModuleEntry, type M4FinalizeSources } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/compose.js';
import { nav67ListFromEntry, nav67Skip, type Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';

interface Fixture extends M4FinalizeSources {
  current: Record<string, unknown>;
}

const fixture = (module: string): Fixture => JSON.parse(readFileSync(new URL(`../finalize70/fixtures/d2_270/${module}.json`, import.meta.url), 'utf8')) as Fixture;

function fileFrom(languages: string[], userLanguage: string, list: Nav67List): unknown {
  const items: Record<string, { label: Record<string, string>; description?: Record<string, string> }> = {};
  for (const item of list.items) {
    items[item.id] = { label: { [userLanguage]: item.label } };
    if (item.description) items[item.id].description = { [userLanguage]: item.description };
  }
  const pages: Record<string, { title: Record<string, string> }> = {};
  for (const page of list.pages) pages[page.pageId] = { title: { [userLanguage]: page.title } };
  return { schemaVersion: 'test', languages, userLanguage, items, pages };
}

test('the list is the label, the actor suffix and the description finalize70 writes, including external_systems', () => {
  const src = fixture('comandaRestaurante');
  const { current, ...sources } = src;
  const withExternal: M4FinalizeSources = {
    ...sources,
    externalSystemIds: ['erp'],
    menu: { ...(sources.menu as object), tree: [...((sources.menu as { tree: unknown[] }).tree), { id: 'external_systems', kind: 'group', label: 'Sistemas de fora', text: 'O admin configura os sistemas. O resto fica de fora.' }] },
  };
  const composed = composeM4ModuleEntry(withExternal, current);
  const list = nav67ListFromEntry(composed.entry);
  const navigation = composed.entry.navigation as Array<{ id: string; label: string; description?: string }>;
  assert.deepEqual(list.items.map(item => item.id), navigation.map(item => item.id));
  for (const item of navigation) {
    const listed = list.items.find(row => row.id === item.id)!;
    assert.equal(listed.label, item.label);
    if (item.description?.trim()) assert.equal(listed.description, item.description);
    else assert.equal(listed.description, undefined);
  }
  assert.equal(list.items.find(item => item.id === 'inicio_garcom')!.label, 'Início · Garçom');
  assert.equal(list.items.find(item => item.id === 'external_systems')!.label, 'Sistemas de fora');
  assert.equal(list.items.find(item => item.id === 'external_systems')!.description, 'O admin configura os sistemas.');
  const pages = (composed.entry.frontend as { pages: Array<{ pageId: string; title: string }> }).pages;
  assert.deepEqual(list.pages, pages.map(page => ({ pageId: page.pageId, title: page.title })));
  assert.equal(list.pages.find(page => page.pageId === 'inicio_garcom')!.title, 'Início · Garçom');
  assert.equal(list.pages.some(page => page.pageId === 'external_systems'), false);
});

test('one product language: no call and no file', () => {
  const list: Nav67List = { items: [{ id: 'inicio', label: 'Início', description: 'Abre.' }], pages: [{ pageId: 'inicio', title: 'Início' }] };
  assert.equal(nav67Skip(['pt-BR'], 'pt-BR', list, null), 'one-language');
  assert.equal(nav67Skip([], '', { items: [], pages: [] }, null), 'one-language');
});

test('an empty list does not call', () => {
  assert.equal(nav67Skip(['pt-BR', 'en'], 'pt-BR', { items: [], pages: [] }, null), 'empty');
});

test('a navigation.json with the same languages and the same source text does not call', () => {
  const languages = ['pt-BR', 'en'];
  const list: Nav67List = {
    items: [{ id: 'inicio', label: 'Início', description: 'Abre o painel.' }, { id: 'external_systems', label: 'Sistemas' }],
    pages: [{ pageId: 'inicio', title: 'Início' }],
  };
  const file = fileFrom(languages, 'pt-BR', list);
  assert.equal(nav67Skip(languages, 'pt-BR', list, file), 'reused');
  const changed = fileFrom(languages, 'pt-BR', list) as { items: Record<string, { label: Record<string, string> }> };
  changed.items.inicio.label['pt-BR'] = 'Começo';
  assert.equal(nav67Skip(languages, 'pt-BR', list, changed), null);
  const otherLanguages = fileFrom(['en', 'pt-BR'], 'pt-BR', list);
  assert.equal(nav67Skip(languages, 'pt-BR', list, otherLanguages), null);
});

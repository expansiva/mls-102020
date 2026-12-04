/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/d2_270_s1.test.ts" enhancement="_blank"/>

// d2_270 s1: a repeated label with one actor each gains ` · <actor title>`. Fixtures are copies of the
// current comanda, ordenServicio and repoHost entries (repoHost has no repeated label).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { composeM4ModuleEntry, type M4FinalizeSources } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/compose.js';

interface Fixture extends M4FinalizeSources {
  current: Record<string, unknown>;
}

const fixture = (module: string): Fixture => JSON.parse(readFileSync(new URL(`./fixtures/d2_270/${module}.json`, import.meta.url), 'utf8')) as Fixture;
const labels = (navigation: Array<{ id: string; label: string }>) => Object.fromEntries(navigation.map(item => [item.id, item.label]));
const titles = (entry: Record<string, unknown>) => {
  const frontend = entry.frontend as { pages: Array<{ pageId: string; title: string }> };
  return Object.fromEntries(frontend.pages.map(page => [page.pageId, page.title]));
};

test('comanda: the two Início items take the actor title, on the current entry and on the first generation', () => {
  const src = fixture('comandaRestaurante');
  const { current, ...sources } = src;
  const once = composeM4ModuleEntry(sources, current);
  const expected = { inicio_garcom: 'Início · Garçom', inicio_caixa: 'Início · Caixa' };
  assert.deepEqual(labels(once.navigation), expected);
  assert.equal(titles(once.entry).inicio_garcom, expected.inicio_garcom);
  assert.equal(titles(once.entry).inicio_caixa, expected.inicio_caixa);
  const fresh = composeM4ModuleEntry(sources);
  assert.deepEqual(labels(fresh.navigation), expected);
  const again = composeM4ModuleEntry(sources, once.entry);
  assert.deepEqual(again.navigation, once.navigation);
  assert.deepEqual(again.entry.frontend, once.entry.frontend);
  for (const id of ['inicio_garcom', 'inicio_caixa']) {
    const before = (current.navigation as Array<{ id: string; description: string }>).find(item => item.id === id)!;
    const after = once.navigation.find(item => item.id === id)!;
    assert.equal(after.description, before.description);
  }
});

test('ordenServicio: only the three Inicio items gain the actor; the shared items stay', () => {
  const { current, ...sources } = fixture('ordenServicio');
  const { navigation, entry } = composeM4ModuleEntry(sources, current);
  const before = labels(current.navigation as Array<{ id: string; label: string }>);
  const after = labels(navigation);
  assert.equal(after.inicio_recepcionista, 'Inicio · Recepcionista');
  assert.equal(after.inicio_tecnico, 'Inicio · Técnico');
  assert.equal(after.inicio_cliente, 'Inicio · Cliente');
  for (const id of Object.keys(before)) {
    if (id.startsWith('inicio_')) continue;
    assert.equal(after[id], before[id], id);
  }
  const pageTitles = titles(entry);
  assert.equal(pageTitles.inicio_recepcionista, after.inicio_recepcionista);
  assert.equal(pageTitles.inicio_tecnico, after.inicio_tecnico);
  assert.equal(pageTitles.inicio_cliente, after.inicio_cliente);
  assert.equal(pageTitles.mis_ordenes, before.mis_ordenes);
  const twice = composeM4ModuleEntry(sources, entry);
  assert.deepEqual(twice.navigation, navigation);
});

test('repoHost: no repeated label, so the navigation stays byte for byte', () => {
  const { current, ...sources } = fixture('repoHost');
  const { entry } = composeM4ModuleEntry(sources, current);
  assert.equal(JSON.stringify(entry.navigation), JSON.stringify(current.navigation));
});

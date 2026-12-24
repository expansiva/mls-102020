/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/input20/gate.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gateM4Input, m4ContextInputs, m4NestedContextInputs, m4RequiredParams, type M4GateInput, type M4InputProblem, type M4PageSources } from '/_102020_/l2/agentMaterializeL2/steps/input20/gate.js';
import { m4SharedRules } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';

// Real defs of mls-102047/l2/reembolsoDespesas as agentDefsL2 (d2_95) wrote them on 13/10/2026, in the frozen shared
// structure (no forms, no functions). The earlier fixture (controleEstoque, 30/09) had the old structure.
interface Fixture {
  project: number;
  module: string;
  defsPipelineStatus: string;
  knownMolecules: string[];
  knownTemplates: string[];
  pages: Record<string, { contract: string; shared: string; desktop: string; mobile: string }>;
}
const fixture = JSON.parse(readFileSync(new URL('./fixtures/reembolsoDespesas.json', import.meta.url), 'utf8')) as Fixture;
const ALL = ['despesas_aprovadas', 'despesas_da_equipe', 'inicio', 'minhas_despesas'];

function input(edit?: (pages: Record<string, M4PageSources['sources']>) => void, overrides: Partial<M4GateInput> = {}): M4GateInput {
  const pages: Record<string, M4PageSources['sources']> = {};
  for (const [pageId, row] of Object.entries(fixture.pages)) pages[pageId] = { ...row };
  edit?.(pages);
  return {
    project: fixture.project,
    module: fixture.module,
    defsPipelineStatus: fixture.defsPipelineStatus,
    pages: Object.entries(pages).map(([pageId, sources]) => ({ pageId, sources })),
    templateExists: category => fixture.knownTemplates.includes(category),
    moleculeExists: tag => fixture.knownMolecules.includes(tag),
    ...overrides,
  };
}
/** Edits the `definition` literal of a defs source and renders it back with the same header. */
function editDefinition(source: string, edit: (definition: Record<string, unknown>) => void): string {
  const start = source.indexOf('export const definition = ') + 'export const definition = '.length;
  const end = source.lastIndexOf(' as const;');
  const definition = JSON.parse(source.slice(start, end)) as Record<string, unknown>;
  edit(definition);
  return `${source.slice(0, start)}${JSON.stringify(definition, null, 2)}${source.slice(end)}`;
}
const codes = (problems: M4InputProblem[], page: string, severity: 'error' | 'warning') =>
  problems.filter(item => item.page === page && item.severity === severity).map(item => item.code).sort();
const find = (problems: M4InputProblem[], page: string, code: string) => problems.filter(item => item.page === page && item.code === code);

test('reembolsoDespesas as generated on 13/10: every page is accepted, with no refusal', () => {
  const result = gateM4Input(input());
  assert.deepEqual(result.accepted, ALL);
  assert.deepEqual(result.refused, []);
  assert.deepEqual(Object.keys(result.parsed).sort(), ALL, 'every file parses with the frozen grammar');
  assert.deepEqual(result.problems.filter(item => item.severity === 'error'), []);
  assert.equal(result.problems.filter(item => item.page === '*').length, 0);
});

test('a request whose id is also a state is served by f_<id> in page.methods', () => {
  const result = gateM4Input(input(pages => {
    pages.minhas_despesas.shared = editDefinition(pages.minhas_despesas.shared!, definition => {
      const states = definition.states as Record<string, unknown>;
      states.registrarDespesa = Object.values(states)[0];
    });
  }));
  assert.equal(result.parsed.minhas_despesas.methods.registrarDespesa, 'f_registrarDespesa');
  assert.equal(result.parsed.minhas_despesas.methods.salvarCorrecao, 'salvarCorrecao');
});

test('methods: every submit intent resolves to the request of its id', () => {
  const result = gateM4Input(input());
  assert.deepEqual(result.parsed.minhas_despesas.methods, {
    registrarDespesa: 'registrarDespesa', salvarCorrecao: 'salvarCorrecao', enviarParaAprovacao: 'enviarParaAprovacao', reenviarParaAprovacao: 'reenviarParaAprovacao',
  });
  assert.equal(result.parsed.despesas_aprovadas.methods.registrarPagamento, 'registrarPagamento');
});

// The frozen shared has no navigation function: a navigate intent becomes a shared method of its own id.
test('a navigate intent is a method of its own id, with the entry params of its target', () => {
  const result = gateM4Input(input());
  assert.equal(result.parsed.inicio.methods.abrirAnaliseDespesas, 'abrirAnaliseDespesas');
  assert.deepEqual(result.parsed.inicio.navigations, [{
    method: 'abrirAnaliseDespesas', organism: 'caixaDespesasPendentes', to: 'despesas_da_equipe',
    targetParams: ['page', 'despesaId'],
    targetParamDetails: [
      { name: 'page', effect: 'filter:despesasPendentes', sources: ['url', 'localStorage'] },
      { name: 'despesaId', effect: 'select:analiseDespesa', sources: ['url', 'localStorage'] },
    ],
    requiredIdParams: [],
  }]);
  assert.deepEqual(result.parsed.minhas_despesas.navigations, []);
});

test('a navigation carries every required url param of the target, including one whose name is not an id', () => {
  const result = gateM4Input(input(pages => {
    pages.despesas_da_equipe.shared = editDefinition(pages.despesas_da_equipe.shared!, definition => {
      const params = (definition.entry as { params: Record<string, { required?: boolean; sources: string[]; effect?: string; type?: string; persist?: boolean }> }).params;
      params.despesaId.required = true;
      params.periodo = { type: 'string', sources: ['url'], effect: 'filter:periodo', persist: false, required: true };
      params.semUrl = { type: 'string', sources: ['localStorage'], effect: 'filter:semUrl', persist: false, required: true };
      params.ordenServicioId = { type: 'string', sources: ['url'], effect: 'select:item', persist: false, required: false };
    });
  }));
  const nav = result.parsed.inicio.navigations.find(item => item.method === 'abrirAnaliseDespesas');
  assert.deepEqual(nav?.requiredIdParams, ['despesaId', 'periodo']);
});

test('a navigation to a page that does not exist refuses the page', () => {
  const result = gateM4Input(input(pages => {
    pages.inicio.desktop = pages.inicio.desktop!.replace('"to": "despesas_da_equipe"', '"to": "nao_existe"');
  }));
  assert.deepEqual(codes(result.problems, 'inicio', 'error'), ['M4_INPUT_NAVIGATE_TARGET']);
  assert.deepEqual(result.refused, ['inicio']);
});

test('an intent may name a request trigger: it resolves to the request (comandaRestaurante mesas, createMesa → criarMesa)', () => {
  const result = gateM4Input(input(pages => {
    pages.despesas_aprovadas.shared = editDefinition(pages.despesas_aprovadas.shared!, definition => {
      (definition.requests as Record<string, { trigger: string }>).registrarPagamento.trigger = 'pagarDespesa';
    });
    for (const device of ['desktop', 'mobile'] as const) pages.despesas_aprovadas[device] = pages.despesas_aprovadas[device]!.replace('"id": "registrarPagamento"', '"id": "pagarDespesa"');
  }));
  assert.ok(result.accepted.includes('despesas_aprovadas'));
  assert.equal(result.parsed.despesas_aprovadas.methods.pagarDespesa, 'registrarPagamento');
});

test('an intent that names nothing refuses only its page', () => {
  const result = gateM4Input(input(pages => {
    pages.minhas_despesas.desktop = pages.minhas_despesas.desktop!.replace('"id": "salvarCorrecao"', '"id": "naoExiste"');
  }));
  assert.deepEqual(codes(result.problems, 'minhas_despesas', 'error'), ['M4_INPUT_UNRESOLVED']);
  assert.deepEqual(result.refused, ['minhas_despesas']);
});

test('the old structure (forms, functions) is refused as a format error', () => {
  const result = gateM4Input(input(pages => {
    pages.inicio.shared = editDefinition(pages.inicio.shared!, definition => { definition.functions = {}; });
  }));
  assert.match(find(result.problems, 'inicio', 'M4_INPUT_DEFS_FORMAT')[0].message, /forbidden field functions/u);
  assert.deepEqual(result.refused, ['inicio']);
});

test('missing and malformed files are refused per page, not per module', () => {
  const result = gateM4Input(input(pages => {
    pages.inicio.contract = null;
    pages.minhas_despesas.mobile = pages.minhas_despesas.mobile!.replace('"intent":', '"intento":');
  }));
  assert.deepEqual(find(result.problems, 'inicio', 'M4_INPUT_DEFS_MISSING').map(item => item.path), ['contract:']);
  assert.match(find(result.problems, 'minhas_despesas', 'M4_INPUT_DEFS_FORMAT')[0].message, /forbidden field intento/u);
  assert.deepEqual(Object.keys(result.parsed).sort(), ['despesas_aprovadas', 'despesas_da_equipe']);
});

test('the module is blocked while agentDefsL2 has not completed', () => {
  const result = gateM4Input(input(undefined, { defsPipelineStatus: 'failed' }));
  assert.equal(find(result.problems, '*', 'M4_INPUT_DEFS_PIPELINE_INCOMPLETE').length, 1);
  assert.deepEqual(result.accepted, []);
});

// d2_395: agentDefsL2 removes its pipeline when it ends.
test('no agentDefsL2 pipeline is a finished run; an open or failed one blocks', () => {
  const none = gateM4Input({ ...input(), defsPipelineStatus: null });
  assert.equal(none.problems.some(item => item.code === 'M4_INPUT_DEFS_PIPELINE_INCOMPLETE'), false);
  assert.deepEqual(none.accepted, gateM4Input(input()).accepted);
  assert.ok(none.accepted.length > 0);
  for (const status of ['inProgress', 'failed']) assert.deepEqual(gateM4Input(input(undefined, { defsPipelineStatus: status })).accepted, []);
});

test('cross-references: a request with no route refuses; molecules and templates are notes', () => {
  const result = gateM4Input(input(pages => {
    pages.despesas_aprovadas.contract = pages.despesas_aprovadas.contract!.replace("'reembolsoDespesas.despesas_aprovadas.obterDespesaAprovada'", "'reembolsoDespesas.despesas_aprovadas.lerDespesa'");
    pages.despesas_aprovadas.desktop = pages.despesas_aprovadas.desktop!.replace('"preferred": "groupviewtable--ml-side-detail-table"', '"preferred": "groupviewtable--ml-nao-existe"');
  }, { templateExists: () => false }));
  assert.deepEqual(codes(result.problems, 'despesas_aprovadas', 'error'), ['M4_INPUT_ROUTE_MISSING']);
  const notes = codes(result.problems, 'despesas_aprovadas', 'warning');
  for (const code of ['M4_INPUT_ROUTE_EXTRA', 'M4_INPUT_MOLECULE_UNKNOWN', 'M4_INPUT_TEMPLATE_MISSING']) assert.ok(notes.includes(code), `${code} expected in ${notes.join(', ')}`);
});

// minhas_despesas: each command returns `item`, the list row next to the record, and no state reads it.
test('a command output member that no state reads is a note pointing at the route comment', () => {
  const notes = find(gateM4Input(input()).problems, 'minhas_despesas', 'M4_INPUT_RETURN_UNREAD');
  assert.deepEqual(notes.map(item => item.path).sort(), ['enviarParaAprovacao', 'reenviarParaAprovacao', 'registrarDespesa', 'salvarCorrecao'].map(id => `shared:requests.${id}.returns`));
  assert.match(notes[0].message, /returns \[despesa, item\]/u);
  assert.equal(notes[0].severity, 'warning');
});

test('molecules are optional: a page11 with no recommendation is accepted (controleEstoque test, 02/10/2026)', () => {
  const result = gateM4Input(input(pages => {
    for (const row of Object.values(pages)) {
      row.desktop = editDefinition(row.desktop!, definition => { delete definition.molecules; });
      row.mobile = editDefinition(row.mobile!, definition => { delete definition.molecules; });
    }
  }));
  assert.deepEqual(result.accepted, ALL);
  assert.deepEqual(result.parsed.inicio.page11.desktop.molecules, {});
});

test('desktop and mobile with different organisms is a note, not a refusal', () => {
  const result = gateM4Input(input(pages => {
    pages.despesas_aprovadas.mobile = editDefinition(pages.despesas_aprovadas.mobile!, definition => {
      delete (definition.organisms as Record<string, unknown>).despesaAprovadaDetalhe;
      for (const section of definition.sections as Array<{ organisms: string[] }>) section.organisms = section.organisms.filter(item => item !== 'despesaAprovadaDetalhe');
    });
  }));
  assert.ok(result.accepted.includes('despesas_aprovadas'));
  assert.equal(find(result.problems, 'despesas_aprovadas', 'M4_INPUT_DEVICE_ORGANISMS').length, 1);
});

// atendimento, 07/10/2026: lancarItem's input had comandaId, the entry param comandaId selected, and state
// selectedComanda was fed by it. The draft held comandaId, nobody filled it, and the command never left the browser.
test('a submitted command input member named like a selection entry param is context: listed and noted', () => {
  const result = gateM4Input(input(pages => {
    pages.despesas_da_equipe.shared = editDefinition(pages.despesas_da_equipe.shared!, definition => {
      const params = (definition.entry as { params: Record<string, unknown> }).params;
      params.id = params.despesaId;
      delete params.despesaId;
      (definition.states as Record<string, { source: string }>).selectedDespesa.source = 'entry.params.id';
    });
  }));
  assert.deepEqual(result.parsed.despesas_da_equipe.contextInputs.map(item => `${item.organism} ${item.method}.${item.member} ← ${item.state}`), [
    'decisaoDespesa aprovarDespesa.id ← selectedDespesa',
    'decisaoDespesa rejeitarDespesa.id ← selectedDespesa',
  ]);
  const notes = find(result.problems, 'despesas_da_equipe', 'M4_INPUT_CONTEXT_INPUT');
  assert.equal(notes.length, 2);
  assert.match(notes[0].message, /aprovarDespesa fills id from this\.selectedDespesa/u);
});

test('only a select: param is context; as generated (despesaId vs the input id) there is none', () => {
  const page = gateM4Input(input()).parsed.despesas_da_equipe;
  assert.deepEqual(page.contextInputs, []);
  const shared = structuredClone(page.shared);
  shared.entry.params.id = { ...shared.entry.params.despesaId, effect: 'filter:despesasPendentes' };
  shared.states.selectedDespesa = { ...shared.states.selectedDespesa, source: 'entry.params.id' };
  assert.deepEqual(m4ContextInputs({ shared, contract: page.contract, page11: page.page11 }), []);
});

// comandaRestaurante (d2_394): the contract writes the selected id inside an object, `comanda: { id }`.
test('a nested input member x.id with the selection entry param xId is noted, and stays out of contextInputs', () => {
  const page = gateM4Input(input()).parsed.despesas_da_equipe;
  const shared = structuredClone(page.shared);
  shared.entry.params.itemId = { ...shared.entry.params.despesaId, effect: 'select:despesas' };
  shared.states.selectedDespesa = { ...shared.states.selectedDespesa, source: 'entry.params.itemId' };
  const contract = structuredClone(page.contract);
  for (const route of contract.routes) route.inputMembers.push({ name: 'item', optional: false, type: '{ id: string }' });
  assert.deepEqual(m4ContextInputs({ shared, contract, page11: page.page11 }), []);
  assert.deepEqual(m4NestedContextInputs({ shared, contract, page11: page.page11 }).map(item => `${item.method}.${item.member} ← ${item.param} ${item.state}`), [
    'aprovarDespesa.item.id ← itemId selectedDespesa',
    'rejeitarDespesa.item.id ← itemId selectedDespesa',
  ]);
  shared.entry.params.itemId = { ...shared.entry.params.itemId, effect: 'filter:despesas' };
  assert.deepEqual(m4NestedContextInputs({ shared, contract, page11: page.page11 }), []);

  const result = gateM4Input(input(pages => {
    pages.despesas_da_equipe.shared = editDefinition(pages.despesas_da_equipe.shared!, definition => {
      const params = (definition.entry as { params: Record<string, unknown> }).params;
      params.itemId = params.despesaId;
      delete params.despesaId;
      (definition.states as Record<string, { source: string }>).selectedDespesa.source = 'entry.params.itemId';
    });
    pages.despesas_da_equipe.contract = pages.despesas_da_equipe.contract!.replace(/(\.aprovarDespesa': \{[\s\S]*?input: \{)/u, '$1 item: { id: string };');
  }));
  assert.ok(result.accepted.includes('despesas_da_equipe'));
  assert.deepEqual(result.parsed.despesas_da_equipe.contextInputs, []);
  const notes = find(result.problems, 'despesas_da_equipe', 'M4_INPUT_CONTEXT_INPUT');
  assert.equal(notes.length, 1);
  assert.match(notes[0].message, /aprovarDespesa fills item\.id from this\.selectedDespesa/u);
  assert.equal(notes[0].path, 'shared:requests.aprovarDespesa.input');
  assert.ok(m4SharedRules(result.problems).includes(notes[0]), 'the note reaches the shared request');
});

// 14/10/2026: a UX variant (web/<device>/page21/) is the same page with another page11; it reuses the page's shared.
const toVariant = (source: string, genome = 'page21') => source.replace(/\/page11\//u, `/${genome}/`).replace('"_102020_/l4/collabux/templates/approvalWorkflow/page21.md"', '"_102020_/l4/collabux/templatesTest/decisionFirst/page21.md"');
function withVariant(edit?: (sources: { desktop: string; mobile: string }) => void): M4GateInput {
  const base = input();
  return {
    ...base,
    templateExists: () => true,
    pages: base.pages.map(page => {
      if (page.pageId !== 'minhas_despesas') return page;
      const sources = { desktop: toVariant(page.sources.desktop!), mobile: toVariant(page.sources.mobile!) };
      edit?.(sources);
      return { ...page, variants: [{ genome: 'page21', sources }] };
    }),
  };
}

test('a variant whose intents are those of page11 is accepted, with its own page11 per device', () => {
  const result = gateM4Input(withVariant());
  assert.ok(result.accepted.includes('minhas_despesas'));
  assert.deepEqual(result.parsed.minhas_despesas.variants.map(item => item.genome), ['page21']);
  assert.equal(result.parsed.minhas_despesas.variants[0].page11.desktop.template.category, '_102020_/l4/collabux/templatesTest/decisionFirst/page21.md');
  assert.deepEqual(find(result.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_REFUSED'), []);
});

test('a variant that needs a new shared member, or names another folder, is left out; the page is still accepted', () => {
  const newIntent = gateM4Input(withVariant(sources => { sources.desktop = sources.desktop.replace('"id": "salvarCorrecao"', '"id": "duplicarDespesa"'); }));
  assert.ok(newIntent.accepted.includes('minhas_despesas'), 'page11 is never refused for its variant');
  assert.deepEqual(newIntent.parsed.minhas_despesas.variants, []);
  assert.match(find(newIntent.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_REFUSED')[0].message, /duplicarDespesa .* is not an intent of the primary page11/u);
  const wrongFolder = gateM4Input(withVariant(sources => { sources.mobile = sources.mobile.replace('/page21/', '/page31/'); }));
  assert.match(find(wrongFolder.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_REFUSED')[0].message, /does not name 102047\/reembolsoDespesas\/web\/mobile\/page21\/minhas_despesas/u);
});

test('a page11 file that names a variant folder is refused as the primary page', () => {
  const result = gateM4Input(input(pages => { pages.inicio.desktop = toVariant(pages.inicio.desktop!); }));
  assert.deepEqual(find(result.problems, 'inicio', 'M4_INPUT_DEFS_LOCATION').map(item => item.path), ['desktop:']);
});

// tarefas (16/10/2026): required params that feed only an action, or come from the session, must not block the page.
test('a required param gets a note with the inputs it feeds; only the opening load makes it a condition of opening', () => {
  const page = gateM4Input(input()).parsed.despesas_aprovadas;
  const shared = structuredClone(page.shared);
  const contract = structuredClone(page.contract);
  // colaboradorId is optional in the opening load of despesas_aprovadas; make one required and one that feeds an action
  shared.entry.params.colaboradorId = { ...shared.entry.params.colaboradorId, required: true };
  shared.entry.params.despesaId = { ...shared.entry.params.despesaId, required: true };
  contract.routes = contract.routes.map(route => route.requestId === 'listarDespesasAprovadas'
    ? { ...route, inputMembers: route.inputMembers.map(member => member.name === 'colaboradorId' ? { ...member, optional: false } : member), jsdoc: { raw: '', input: 'colaboradorId: o colaborador da sessão (vem do contexto); page e pageSize' } }
    : route.requestId === 'obterDespesaAprovada' ? { ...route, inputMembers: [{ name: 'despesaId', optional: false, type: 'string' }] } : route);
  const notes = m4RequiredParams({ shared, contract });
  const byParam = Object.fromEntries(notes.map(item => [item.param, item]));
  assert.equal(byParam.colaboradorId.opening, true, 'feeds a required input of the opening load (the generator reads the route comment)');
  assert.match(byParam.colaboradorId.message, /listarDespesasAprovadas\.colaboradorId \(the opening load; the route says: "colaboradorId: o colaborador da sessão \(vem do contexto\)"\)/u);
  assert.equal(byParam.despesaId.opening, false, 'feeds only an action');
  assert.match(byParam.despesaId.message, /obterDespesaAprovada\.despesaId \(started by obterDespesaAprovada\)/u);
  assert.deepEqual(notes.map(item => item.param).sort(), ['colaboradorId', 'despesaId']);
});

test('a page with no required param has no M4_INPUT_REQUIRED_PARAM note', () => {
  assert.deepEqual(find(gateM4Input(input()).problems, 'minhas_despesas', 'M4_INPUT_REQUIRED_PARAM'), []);
});

// TASK-102020-genome-ux-3 (22/10/2026), scope 5: a variant is generated, so its molecules must be in the catalog and in
// no group its template forbids (`## Molecule rules`, phase 2). mls-102047 page31/minhas_despesas had template
// decisionFirst (no table) with groupviewtable--ml-data-table.
const templateFile = (path: string) => readFileSync(new URL(`../../../../l4/collabux/${path}`, import.meta.url), 'utf8');
const DECISION_FIRST = '_102020_/l4/collabux/templates/approvalWorkflow/decisionFirst.md';
const LEGACY = '_102020_/l4/collabux/templatesTest/decisionFirst/page21.md';
const withTemplate = (category: string) => (sources: { desktop: string; mobile: string }) => {
  for (const device of ['desktop', 'mobile'] as const) sources[device] = sources[device].replace(`"${LEGACY}"`, `"${category}"`);
};
const templates: Record<string, string> = {
  [DECISION_FIRST]: templateFile('templates/approvalWorkflow/decisionFirst.md'),
  [LEGACY]: templateFile('templatesTest/decisionFirst/page21.md'),
};

test('variant with a molecule outside the catalog: refused with M4_INPUT_VARIANT_MOLECULE_UNKNOWN; the page is accepted', () => {
  const result = gateM4Input(withVariant(sources => { sources.mobile = sources.mobile.replace('"groupviewtable--ml-responsive-data-table"', '"groupviewtable--ml-nao-existe"'); }));
  assert.ok(result.accepted.includes('minhas_despesas'));
  assert.deepEqual(result.parsed.minhas_despesas.variants, []);
  const unknown = find(result.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_MOLECULE_UNKNOWN');
  assert.equal(unknown.length, 1);
  assert.equal(unknown[0].severity, 'warning');
  assert.match(unknown[0].message, /The mobile organism \w+ of variant page21 of minhas_despesas uses molecule groupviewtable--ml-nao-existe, which is not in its group index/u);
  assert.match(find(result.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_REFUSED')[0].message, /mobile molecule groupviewtable--ml-nao-existe of \w+ is not in the molecule catalog/u);
});

test('variant with a molecule of a group its template forbids (decisionFirst, groupViewTable): refused with M4_INPUT_VARIANT_MOLECULE_FORBIDDEN', () => {
  const result = gateM4Input({ ...withVariant(withTemplate(DECISION_FIRST)), templateText: category => templates[category] ?? null });
  assert.ok(result.accepted.includes('minhas_despesas'), 'the page is never refused for its variant');
  assert.deepEqual(result.parsed.minhas_despesas.variants, []);
  const forbidden = find(result.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_MOLECULE_FORBIDDEN');
  assert.ok(forbidden.length >= 2 && forbidden.every(item => item.severity === 'warning'));
  assert.ok(forbidden.some(item => /The desktop organism \w+ of variant page21 of minhas_despesas uses molecule groupviewtable--ml-data-table, of group groupviewtable, which template _102020_\/l4\/collabux\/templates\/approvalWorkflow\/decisionFirst\.md forbids/u.test(item.message)));
  assert.match(find(result.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_REFUSED')[0].message, /is of group groupviewtable, which template .*decisionFirst\.md forbids/u);
  assert.ok(result.parsed.minhas_despesas.page11.desktop.molecules, 'page11 is parsed as before');
});

test('variant without forbidden molecules under a template with rules is accepted', () => {
  const result = gateM4Input({
    ...withVariant(sources => {
      withTemplate(DECISION_FIRST)(sources);
      for (const device of ['desktop', 'mobile'] as const) sources[device] = sources[device].replace(/groupviewtable--[a-z-]+/gu, 'groupviewcard--ml-vertical-card');
    }),
    moleculeExists: () => true,
    templateText: category => templates[category] ?? null,
  });
  assert.deepEqual(result.parsed.minhas_despesas.variants.map(item => item.genome), ['page21']);
  assert.deepEqual(find(result.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_REFUSED'), []);
});

test('variant under a legacy template (no Molecule rules section) is accepted: no restriction', () => {
  const result = gateM4Input({ ...withVariant(), templateText: category => templates[category] ?? null });
  assert.deepEqual(result.parsed.minhas_despesas.variants.map(item => item.genome), ['page21']);
  assert.deepEqual(result.problems.filter(item => item.code.startsWith('M4_INPUT_VARIANT_')), []);
});

test('variant whose template rules cannot be read: refused with M4_INPUT_VARIANT_TEMPLATE_RULES', () => {
  const broken = '# t\n\n## Molecule rules\n\n```json\n{ "groups": \n```\n';
  const result = gateM4Input({ ...withVariant(), templateText: () => broken });
  assert.ok(result.accepted.includes('minhas_despesas'));
  assert.deepEqual(result.parsed.minhas_despesas.variants, []);
  const rules = find(result.problems, 'minhas_despesas', 'M4_INPUT_VARIANT_TEMPLATE_RULES');
  assert.deepEqual(rules.map(item => item.path), ['page21/desktop:template.category', 'page21/mobile:template.category']);
  assert.match(rules[0].message, /invalid JSON in "## Molecule rules"/u);
});

test('page11 is unaffected: its template forbidding a group it uses, and an unknown molecule, stay notes', () => {
  const result = gateM4Input(input(pages => {
    pages.minhas_despesas.desktop = pages.minhas_despesas.desktop!.replace('"groupviewtable--ml-view-table"', '"groupviewtable--ml-nao-existe"');
  }, { templateText: () => templates[DECISION_FIRST] }));
  assert.deepEqual(result.accepted, ALL);
  assert.deepEqual(result.problems.filter(item => item.code.startsWith('M4_INPUT_VARIANT_')), []);
  assert.equal(find(result.problems, 'minhas_despesas', 'M4_INPUT_MOLECULE_UNKNOWN').length, 1);
});

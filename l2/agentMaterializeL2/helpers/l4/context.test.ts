/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/l4/context.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { parseL2Contract } from '/_102020_/l2/agentMaterializeL2/helpers/defs/contract.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import type { L2ContractDefinition } from '/_102020_/l2/agentMaterializeL2/helpers/defs/contract.js';
import type { L2SharedDefinition } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { sha256Text, stableJson } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';
import { buildL4Module, l4RefsOf, parseL4Literal, readL4Module, renderL4Slice, resolveL4Refs, sliceL4ForPage, type L4Port } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';

const root = new URL('../../../../../mls-102047/', import.meta.url);
const path = (info: Ns5FileInfo) => new URL(`l${info.level}/${info.folder}/${info.shortName}${info.extension}`, root);
/** The real files of mls-102047 on disk, as the Studio port would serve them. */
const diskPort: L4Port = {
  listDefs: (_project, folder) => { const dir = new URL(`l4/${folder}/`, root); return existsSync(dir) ? readdirSync(dir).filter(name => name.endsWith('.defs.ts')).map(name => name.slice(0, -'.defs.ts'.length)) : []; },
  exists: info => existsSync(path(info)),
  read: async info => readFileSync(path(info), 'utf8'),
};
const l2 = (module: string, kind: 'contracts' | 'shared', pageId: string) => readFileSync(new URL(`l2/${module}/web/${kind}/${pageId}.defs.ts`, root), 'utf8');

test('parseL4Literal reads the JSON literal of an L4 defs file', () => {
  assert.deepEqual(parseL4Literal("import type { X } from 'y';\n\nexport const m = {\n  \"a\": [1]\n} as const satisfies X;\n"), { a: [1] });
  assert.equal(parseL4Literal('export const m = 1;'), null);
});

test('comandaRestaurante: module, ontology with field titles, rules, journeys and actors', async () => {
  const l4 = await readL4Module(102047, 'comandaRestaurante', diskPort);
  assert.deepEqual(l4.module.productLanguages, ['pt-BR']);
  assert.deepEqual(l4.entities.map(item => item.entityId).sort(), ['Comanda', 'ItemCardapio', 'ItemComanda', 'Mesa']);
  const mesa = l4.entities.find(item => item.entityId === 'Mesa')!;
  assert.equal(mesa.displayField, 'code');
  assert.equal(mesa.fields.find(field => field.path === 'code')?.title, 'Código da mesa');
  assert.equal(mesa.fields.find(field => field.path === 'details.disponivel')?.derived, true);
  assert.ok(l4.rules.mesaDisponivelParaAbrirComanda);
  assert.deepEqual(l4.journeys.map(item => item.journeyId).sort(), ['abrirComanda', 'cancelarItemComanda', 'fecharComanda', 'lancarItemComanda']);
  assert.deepEqual(l4.actors.map(item => item.actorId).sort(), ['caixa', 'garcom']);
});

// reembolsoDespesas (13/10/2026): the first module in the frozen shared structure; comandaRestaurante still has the old one.
const sliceOf = (l4: Awaited<ReturnType<typeof readL4Module>>, pageId: string) =>
  sliceL4ForPage(l4, parseL2Contract(l2('reembolsoDespesas', 'contracts', pageId)).definition, parseL2Shared(l2('reembolsoDespesas', 'shared', pageId)).definition);

test('the slice of a page holds only what it references', async () => {
  const l4 = await readL4Module(102047, 'reembolsoDespesas', diskPort);
  const aprovadas = sliceOf(l4, 'despesas_aprovadas');
  assert.deepEqual(aprovadas.entities.map(item => item.entityId), ['Despesa']);
  assert.deepEqual(aprovadas.actors.map(item => item.actorId), ['financeiro']);
  assert.deepEqual(aprovadas.journeys.map(item => item.journeyId).sort(), ['consultarDespesasAprovadas', 'registrarPagamentoDespesa']);
  // the rules of the shared are one list since 13/10/2026; they reach the slice next to the route rules
  for (const rule of ['financeApprovedExpenseAccess', 'paymentDateRequired']) assert.ok(Object.keys(aprovadas.rules).includes(rule), rule);
  assert.deepEqual(sliceOf(l4, 'inicio').journeys, [], 'inicio declares no journey');
  assert.ok(sliceOf(l4, 'despesas_da_equipe').entities.some(item => item.entityId === 'Colaborador'), 'the collaborator shown next to each expense');
  const text = renderL4Slice(aprovadas);
  assert.match(text, /## Entities \(meaning and field titles\)/u);
  assert.match(text, /## Journeys/u);
  assert.ok(!/GestorEquipe\*\*/u.test(renderL4Slice(sliceOf(l4, 'minhas_despesas'))), 'an unreferenced entity stays out');
});

test('a page that names no entity gets every entity by meaning only; the refs rebuild the same slice', async () => {
  const l4 = await readL4Module(102047, 'reembolsoDespesas', diskPort);
  const hubContract = '/// <mls fileReference="_102047_/l2/reembolsoDespesas/web/contracts/hub.defs.ts" enhancement="_blank"/>\n\nexport {};\n';
  const hubDefinition = { entry: { params: {} }, requests: {}, states: {}, journeys: [], rules: [], access: { actors: ['colaborador'], grants: [] } };
  const hubShared = `/// <mls fileReference="_102047_/l2/reembolsoDespesas/web/shared/hub.defs.ts" enhancement="_blank"/>\n\nexport const definition = ${JSON.stringify(hubDefinition, null, 2)} as const;\n`;
  const hub = sliceL4ForPage(l4, parseL2Contract(hubContract).definition, parseL2Shared(hubShared).definition);
  assert.equal(hub.wide, true);
  assert.match(renderL4Slice(hub), /meaning only/u);
  const aprovadas = sliceOf(l4, 'despesas_aprovadas');
  assert.equal(aprovadas.wide, false);
  assert.ok(!renderL4Slice(aprovadas).includes('`version`'), 'a field without title is left out');
  assert.equal(renderL4Slice(resolveL4Refs(l4, l4RefsOf(aprovadas))), renderL4Slice(aprovadas));
});

test('a module with no L4 gives an empty context, never a failure', async () => {
  const l4 = await readL4Module(102047, 'naoExiste', diskPort);
  assert.deepEqual(l4.entities, []);
  assert.deepEqual(l4.module.productLanguages, []);
});

test('a secret field is marked in the slice line; a slice with no secret field is unchanged', async () => {
  const secretPort: L4Port = {
    ...diskPort,
    read: async info => {
      const text = readFileSync(path(info), 'utf8');
      return info.shortName === 'Colaborador' ? text.replace(/("fields": \{[\s\S]*?"type": "string",)/u, '$1\n"secret": true,') : text;
    },
  };
  const plain = await readL4Module(102047, 'reembolsoDespesas', diskPort);
  const marked = await readL4Module(102047, 'reembolsoDespesas', secretPort);
  const flagged = marked.entities.flatMap(entity => entity.fields.filter(field => field.secret).map(field => `${entity.entityId}.${field.path}`));
  assert.equal(flagged.length, 1, 'exactly the one edited field is secret');
  assert.ok(plain.entities.every(entity => entity.fields.every(field => field.secret === false)));
  const text = (l4: typeof plain) => renderL4Slice({ ...l4, journeys: [], actors: [], wide: false });
  const withSecret = text(marked).split('\n').filter(line => line.includes(', secret)'));
  assert.equal(withSecret.length, 1);
  assert.equal(text(plain).includes('secret'), false, 'no secret field: no mention in the context');
  assert.equal(text(marked).replace(', secret)', ')'), text(plain), 'the only difference is the word secret on that line');
});

test('the display mark of a field is written in the slice line; no mark: the line is unchanged; a value outside the two is ignored', async () => {
  const withMark = (mark: string): L4Port => ({
    ...diskPort,
    read: async info => {
      const text = readFileSync(path(info), 'utf8');
      return info.shortName === 'Colaborador' ? text.replace(/("fields": \{[\s\S]*?"type": "string",)/u, `$1\n${mark}`) : text;
    },
  });
  const plain = await readL4Module(102047, 'reembolsoDespesas', diskPort);
  const text = (l4: typeof plain) => renderL4Slice({ ...l4, journeys: [], actors: [], wide: false });
  const lineOf = async (mark: string) => {
    const l4 = await readL4Module(102047, 'reembolsoDespesas', withMark(mark));
    return { l4, text: text(l4), flagged: l4.entities.flatMap(entity => entity.fields.filter(field => field.display).map(field => field.display)) };
  };
  const onRequest = await lineOf('"display": "onRequest",');
  assert.deepEqual(onRequest.flagged, ['onRequest']);
  assert.equal(onRequest.text.split('\n').filter(line => line.includes(', shown on request)')).length, 1);
  assert.equal(onRequest.text.includes('secret'), false, 'shown on request does not mention secret');
  assert.equal(onRequest.text.replace(', shown on request)', ')'), text(plain), 'the only difference is the note on that line');
  const never = await lineOf('"display": "never",');
  assert.equal(never.text.split('\n').filter(line => line.includes(', never shown after saving)')).length, 1);
  assert.equal(never.text.replace(', never shown after saving)', ')'), text(plain));
  const both = await lineOf('"secret": true, "display": "never",');
  assert.equal(both.text.split('\n').filter(line => line.includes(', secret, never shown after saving)')).length, 1);
  const ignored = await lineOf('"display": "always",');
  assert.deepEqual(ignored.flagged, []);
  assert.equal(ignored.text, text(plain), 'a value outside the two is ignored');
  assert.ok(plain.entities.every(entity => entity.fields.every(field => field.display === undefined)));
});

test('explain steps leave the page context and its data hash; a module without them is unchanged', async () => {
  const step = (kind: string, stepId: string) => ({ stepId, kind, entity: 'Despesa', title: stepId, description: kind === 'explain' ? 'the intent' : 'the operation' });
  const journey = (journeyId: string, steps: ReturnType<typeof step>[]) => ({ journeyId, business: { actorRef: 'financeiro', title: journeyId, goal: 'pay', steps } });
  const plainRows = [journey('pagar', [step('act', 'do')])];
  const withExplain = [journey('pagar', [step('act', 'do'), step('explain', 'why')]), journey('soExplica', [step('explain', 'only')])];
  const contract = { routes: [], projections: [] } as unknown as L2ContractDefinition;
  const shared = { rules: [], journeys: [{ step: 'pagar/do' }], access: { actors: ['financeiro'] } } as unknown as L2SharedDefinition;
  const page = (rows: Array<Record<string, unknown>>) => sliceL4ForPage(buildL4Module(null, [], null, rows, null), contract, shared);
  const plain = page(plainRows);
  const marked = page(withExplain);
  assert.deepEqual(marked, plain, 'the page context is the same with and without explain');
  assert.equal(await sha256Text(stableJson(marked)), await sha256Text(stableJson(plain)), 'the page data hash does not move');
  assert.equal(marked.journeys[0].steps.some(item => item.kind === 'explain'), false);
  assert.equal(buildL4Module(null, [], null, withExplain, null).journeys.some(item => item.journeyId === 'soExplica'), false, 'a journey that is only explain steps leaves the context');
  const empty = [journey('vazia', [])];
  assert.deepEqual(buildL4Module(null, [], null, empty, null).journeys.map(item => item.journeyId), ['vazia'], 'a journey that already had no steps stays');
});

test('a required field filled by the system is marked in the slice line as filled by the system and never in a form; without the mark the line is unchanged', () => {
  const entity = (extra: Record<string, unknown>) => ({ entityId: 'Item', title: 'Item', record: { fields: { code: { type: 'string', title: 'Code', required: true, ...extra } } } });
  const text = (l4: ReturnType<typeof buildL4Module>) => renderL4Slice({ ...l4, journeys: [], actors: [], wide: false });
  const plain = buildL4Module(null, [entity({})], null, [], null);
  const marked = buildL4Module(null, [entity({ filledBy: 'system' })], null, [], null);
  assert.equal(marked.entities[0].fields[0].filledBy, 'system');
  assert.equal(plain.entities[0].fields[0].filledBy, undefined);
  const line = text(marked).split('\n').filter(item => item.includes('`code`'));
  assert.deepEqual(line, ['  - `code` (string, filled by the system, never in a form, required) — Code']);
  assert.equal(text(plain).includes('filled by the system'), false);
  assert.equal(text(marked).replace(', filled by the system, never in a form', ''), text(plain), 'the only difference is the note on that line');
  assert.equal(buildL4Module(null, [entity({ filledBy: 'user' })], null, [], null).entities[0].fields[0].filledBy, undefined, 'another value is ignored');
});

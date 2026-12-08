/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_315.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { checkD2Bff, type D2BffCheckContext, type D2BffDesign, type D2BffLeaf, type D2Grant } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FROTA = path.resolve(HERE, '../../../../mls-102047/l4/manutencaoFrota');
const HIDDEN = 'Veiculo.details.manutencaoFrota.kmPrevistoProximaPreventiva';
const SHOWN = 'Veiculo.details.assetVehicle.plate';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const blankPage = (): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: {}, molecules: {} });
const emptyDraft = (): D2Page11Needs => ({ organisms: {} });

function defs(file: string): Record<string, unknown> {
  const parsed = parseNs4ClassicDefsSource<Record<string, unknown>>(readFileSync(file, 'utf8'));
  if (!parsed) throw new Error(`unreadable ${file}`);
  return parsed;
}

function loadFrota(): { entities: Record<string, Ns5OntologyAnyEntity>; grants: D2Grant[] } {
  const veiculo = defs(path.join(FROTA, 'ontology/Veiculo.defs.ts'));
  const entity = (veiculo.entity ?? veiculo) as Ns5OntologyAnyEntity;
  const access = defs(path.join(FROTA, 'access.defs.ts'));
  const rows = (access.grants ?? (access as { access?: { grants?: unknown } }).access?.grants) as D2Grant[];
  return { entities: { Veiculo: entity }, grants: rows };
}

function contextOf(actors: string[], loaded: ReturnType<typeof loadFrota>): D2BffCheckContext {
  return {
    page11: { desktop: blankPage(), mobile: blankPage() },
    drafts: { desktop: emptyDraft(), mobile: emptyDraft() },
    need: { pageId: 'inicio', actors, reads: [], writes: [] },
    menu: { tree: [], authorities: {} },
    entities: loaded.entities,
    grants: loaded.grants,
    rules: {},
  };
}

function designOf(origin: string): D2BffDesign {
  const leaf: D2BffLeaf = { name: 'campo', type: 'string', origin: { kind: 'field', paths: [origin] } };
  return {
    types: [],
    endpoints: [{ id: 'listar', kind: 'qry', when: 'onLoad', input: [], output: [leaf], rules: [], jsdoc }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
}

const frota = loadFrota();

void test('d2_315 s2: a field one page actor sees and another does not is refused, naming the actor', () => {
  const checked = checkD2Bff(designOf(HIDDEN), contextOf(['gestor', 'motorista'], frota));
  const grant = [...checked].filter(item => item.code === 'D2_BFF_ORIGIN_GRANT');
  assert.equal(grant.length, 1);
  assert.match(grant[0].message, new RegExp(`origin ${HIDDEN.replaceAll('.', '\\.')} is not visible to motorista by its grants`));
  assert.doesNotMatch(grant[0].message, /gestor/);
  assert.deepEqual(checked.warnings.filter(item => item.code === 'D2_BFF_ORIGIN_GRANT'), []);
});

void test('d2_315 s2: a field every page actor sees is kept, and the only actor who cannot see it is refused', () => {
  const both = checkD2Bff(designOf(SHOWN), contextOf(['gestor', 'motorista'], frota));
  assert.deepEqual([...both, ...both.warnings].filter(item => item.code === 'D2_BFF_ORIGIN_GRANT'), []);

  const one = checkD2Bff(designOf(HIDDEN), contextOf(['motorista'], frota));
  const grant = [...one].filter(item => item.code === 'D2_BFF_ORIGIN_GRANT');
  assert.equal(grant.length, 1);
  assert.match(grant[0].message, /not visible to motorista by its grants/);
  assert.deepEqual(one.warnings.filter(item => item.code === 'D2_BFF_ORIGIN_GRANT'), []);
});

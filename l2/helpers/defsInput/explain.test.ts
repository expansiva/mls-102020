/// <mls fileReference="_102020_/l2/helpers/defsInput/explain.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { ns4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import { parseP2L4Sources, type P2JourneyView } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { parseP2Grants, parseP2Processes } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { buildP2NeedsFile } from '/_102020_/l2/helpers/needs/build.js';
import { buildD2InputSnapshot } from '/_102020_/l2/helpers/defsInput/gate.js';
import { assertD2InputSourcesStable, readD2InputBundle } from '/_102020_/l2/helpers/defsInput/io.js';
import { pageUnitInputHash } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { bffUnitInputHash, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { PoolMenuFile } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXPENSE = path.join(HERE, '../../agentPlannerL2/steps/needs30/fixtures/p2_32/expense');
const ACADEMIA = path.join(HERE, '../../agentPlannerL2/steps/workspaces20/fixtures/mensalidadesAcademia');
const MENU = path.join(HERE, '../../agentPlannerL2/steps/needs30/fixtures/menu.json');
const WORKFLOWS = path.join(HERE, '../../agentPlannerL2/steps/menu20/fixtures/workflows.defs.ts');
const MODULE = 'reembolsoDespesas';
const IDENTITY = { project: 102047, module: MODULE };
const AT = new Date(Date.UTC(2026, 8, 21, 12, 0, 0));

const PAGE11: D2Page11Definition = {
  template: { category: 'record', experience: 'form' },
  intent: 'Registrar uma despesa.',
  sections: [{ id: 'main', priority: 'primary', purpose: 'form', organisms: ['form'] }],
  organisms: { form: { kind: 'form', text: 'Despesa', intents: [] } },
  molecules: {},
};

function readDefsJson(source: string): unknown {
  const assignment = source.search(/export\s+const\s+[A-Za-z_$][A-Za-z0-9_$]*\s*=/);
  const start = source.indexOf('{', Math.max(0, assignment));
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') { inString = true; continue; }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return JSON.parse(source.slice(start, index + 1));
    }
  }
  throw new Error('unbalanced defs json');
}

function expenseFiles(): Map<string, string> {
  const files = new Map<string, string>();
  const put = (rel: string, display: string) => files.set(display, readFileSync(path.join(EXPENSE, rel), 'utf8'));
  put('module.defs.ts', `l4/${MODULE}/module.defs.ts`);
  put('rules.defs.ts', `l4/${MODULE}/rules.defs.ts`);
  put('workflows.defs.ts', `l4/${MODULE}/workflows.defs.ts`);
  put('access.defs.ts', `l4/${MODULE}/access.defs.ts`);
  put('integration.defs.ts', `l4/${MODULE}/integration.defs.ts`);
  put('journeys/index.defs.ts', `l4/${MODULE}/journeys/index.defs.ts`);
  put('ontology/index.defs.ts', `l4/${MODULE}/ontology/index.defs.ts`);
  for (const name of readdirSync(path.join(EXPENSE, 'journeys'))) {
    if (!name.endsWith('.defs.ts') || name === 'index.defs.ts') continue;
    put(`journeys/${name}`, `l4/${MODULE}/journeys/${name}`);
  }
  for (const name of readdirSync(path.join(EXPENSE, 'ontology'))) {
    if (!name.endsWith('.defs.ts') || name === 'index.defs.ts') continue;
    put(`ontology/${name}`, `l4/${MODULE}/ontology/${name}`);
  }
  put('pool/menu.json', `l4/${MODULE}/pool/l2/web/menu.json`);
  put('pool/needs.json', `l4/${MODULE}/pool/l1/web/needs.json`);
  put('pool/backend.json', `l4/${MODULE}/pool/l2/web/backend.json`);
  put('pool/effort.json', `l4/${MODULE}/pool/l2/web/effort.json`);
  return files;
}

function withExplainOnly(files: Map<string, string>): Map<string, string> {
  const next = new Map(files);
  const indexPath = `l4/${MODULE}/journeys/index.defs.ts`;
  const index = next.get(indexPath) ?? '';
  next.set(indexPath, index.replace(
    '"journeys": [',
    '"journeys": [\n    { "journeyId": "porqueReembolso", "actorRef": "colaborador", "title": "Por que reembolso" },',
  ));
  const sample = next.get(`l4/${MODULE}/journeys/registrarEnviarDespesa.defs.ts`) ?? '';
  const parsed = readDefsJson(sample) as { journeyId: string; business: { steps: unknown[] } };
  parsed.journeyId = 'porqueReembolso';
  parsed.business.steps = [{
    stepId: 'porque', kind: 'explain', entity: 'Despesa', title: 'Por que', description: 'A intenção.',
  }];
  next.set(`l4/${MODULE}/journeys/porqueReembolso.defs.ts`, ns4ClassicDefsSource(
    { project: IDENTITY.project, level: 4, folder: `${MODULE}/journeys`, shortName: 'porqueReembolso', extension: '.defs.ts' },
    'porqueReembolsoJourney',
    parsed,
  ));
  return next;
}

function withExplainStep(files: Map<string, string>): Map<string, string> {
  const next = new Map(files);
  const file = `l4/${MODULE}/journeys/registrarEnviarDespesa.defs.ts`;
  const source = next.get(file) ?? '';
  next.set(file, source.replace(
    '"steps": [',
    `"steps": [\n      { "stepId": "porque", "kind": "explain", "entity": "Despesa", "title": "Por que", "description": "A intenção." },`,
  ));
  return next;
}

function mount(files: Map<string, string>): void {
  const stor = (globalThis as { mls: { stor: { getKeyToFile?: (info: Ns5FileInfo) => string; files: Record<string, unknown> } } }).mls.stor;
  const keyOf = (info: Ns5FileInfo) => `${info.project}|l${info.level}|${info.folder}|${info.shortName}${info.extension}`;
  stor.getKeyToFile = keyOf;
  const stored: Record<string, unknown> = {};
  for (const [display, content] of files) {
    const info = infoFromDisplay(display);
    stored[keyOf(info)] = { status: 'active', getValueInfo: async () => ({ content }) };
  }
  stor.files = stored;
}

function infoFromDisplay(display: string): Ns5FileInfo {
  const body = display.replace(/^l4\//, '');
  const extension = body.endsWith('.defs.ts') ? '.defs.ts' : '.json';
  const bare = body.slice(0, -extension.length);
  const slash = bare.lastIndexOf('/');
  return {
    project: IDENTITY.project,
    level: 4,
    folder: bare.slice(0, slash),
    shortName: bare.slice(slash + 1),
    extension,
  };
}

async function measured(files: Map<string, string>) {
  mount(files);
  const bundle = await readD2InputBundle(IDENTITY);
  await assertD2InputSourcesStable(bundle);
  const snapshot = await buildD2InputSnapshot(IDENTITY, bundle.artifacts);
  const pages: Record<string, string> = {};
  for (const page of snapshot.selection.pages) {
    pages[page.pageId] = await pageUnitInputHash({ page, artifacts: bundle.artifacts });
  }
  const bff: Record<string, string> = {};
  for (const page of snapshot.selection.pages) {
    const context = {
      identity: IDENTITY,
      inputHash: snapshot.snapshotHash,
      pageId: page.pageId,
      userLanguage: 'pt-BR',
      page11: { desktop: PAGE11, mobile: PAGE11 },
      page11Text: { desktop: '', mobile: '' },
      drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } },
      draftText: { desktop: '{}', mobile: '{}' },
      need: { pageId: page.pageId, actors: page.actors, reads: page.reads, writes: page.writes },
      menu: bundle.artifacts.menu,
      entities: bundle.artifacts.entities,
      grants: [],
      rules: {},
      journeys: page.journeyRefs.map(journeyId => {
        const value = bundle.artifacts.journeys[journeyId] as { business?: unknown };
        return { journeyId, business: value?.business ?? value };
      }),
      prompt: 'p',
      approved: null,
    } as unknown as D2BffContext;
    bff[page.pageId] = await bffUnitInputHash(context);
  }
  return { bundle, snapshot, pages, bff };
}

void test('explain journeys stay out of the defs hashes and the entry gate', async () => {
  const base = expenseFiles();
  const plain = await measured(base);
  const only = await measured(withExplainOnly(base));
  const mixed = await measured(withExplainStep(base));

  // The snapshotHash is the hash of the raw files (the index gains a row, the journey changes bytes), so it DOES move
  // when explain is added: shared60 and contracts30 write their receipt again, no model call. A module without
  // explain keeps the raw digests, so its snapshotHash is what it was (rule 13).
  assert.notEqual(only.snapshot.snapshotHash, plain.snapshot.snapshotHash);
  assert.notEqual(mixed.snapshot.snapshotHash, plain.snapshot.snapshotHash);
  const plainAgain = await measured(base);
  assert.equal(plainAgain.snapshot.snapshotHash, plain.snapshot.snapshotHash);
  assert.deepEqual(only.pages, plain.pages);
  assert.deepEqual(mixed.pages, plain.pages);
  assert.deepEqual(only.bff, plain.bff);
  assert.deepEqual(mixed.bff, plain.bff);
  assert.equal(only.bundle.artifacts.journeys.porqueReembolso, undefined);
  assert.equal(
    ((only.bundle.artifacts.journeyIndex as { journeys: Array<{ journeyId: string }> }).journeys)
      .some(row => row.journeyId === 'porqueReembolso'),
    false,
  );
  const steps = ((mixed.bundle.artifacts.journeys.registrarEnviarDespesa as { business: { steps: Array<{ kind: string }> } }).business.steps);
  assert.equal(steps.some(step => step.kind === 'explain'), false);
  assert.equal(steps.length, ((plain.bundle.artifacts.journeys.registrarEnviarDespesa as { business: { steps: unknown[] } }).business.steps).length);
});

function academiaSources() {
  const read = (rel: string) => readDefsJson(readFileSync(path.join(ACADEMIA, rel), 'utf8'));
  const names = (sub: string) => readdirSync(path.join(ACADEMIA, sub)).filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts').sort();
  return parseP2L4Sources({
    moduleName: (read('module.defs.ts') as { moduleName?: string }).moduleName,
    userLanguage: (read('module.defs.ts') as { userLanguage?: string }).userLanguage,
    journeyIndex: read('journeys/index.defs.ts'),
    journeys: names('journeys').map(name => read(`journeys/${name}`)),
    access: read('access.defs.ts'),
    ontologyIndex: read('ontology/index.defs.ts'),
    ontologyEntities: names('ontology').map(name => read(`ontology/${name}`)),
  });
}

void test('needs stay the same when a journey gains an explain step or an explain-only journey', () => {
  const sources = academiaSources();
  const grants = parseP2Grants(readDefsJson(readFileSync(path.join(ACADEMIA, 'access.defs.ts'), 'utf8')));
  const processes = parseP2Processes(readDefsJson(readFileSync(WORKFLOWS, 'utf8')));
  const menu = JSON.parse(readFileSync(MENU, 'utf8')) as PoolMenuFile;
  const plain = buildP2NeedsFile({ menu, sources, grants, processes, now: AT });
  const host = sources.journeys.find(journey => journey.steps.length > 0);
  assert.ok(host);
  const mixedSteps: P2JourneyView['steps'] = [...host.steps, { stepId: 'porque', kind: 'explain', entity: host.steps[0]?.entity || '', title: 'Por que' } as P2JourneyView['steps'][number]];
  const mixed = buildP2NeedsFile({
    menu,
    sources: { ...sources, journeys: sources.journeys.map(journey => journey.journeyId === host.journeyId ? { ...journey, steps: mixedSteps } : journey) },
    grants,
    processes,
    now: AT,
  });
  const only = buildP2NeedsFile({
    menu,
    sources: {
      ...sources,
      journeys: [...sources.journeys, { journeyId: 'porqueModulo', actorRef: host.actorRef, title: 'Por que', goal: '', steps: [{ stepId: 'porque', kind: 'explain', entity: 'Aluno' }] }],
    },
    grants,
    processes,
    now: AT,
  });
  assert.deepEqual(mixed.pages, plain.pages);
  assert.deepEqual(only.pages, plain.pages);
});

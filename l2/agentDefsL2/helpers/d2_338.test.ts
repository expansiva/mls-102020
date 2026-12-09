/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_338.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { D2BffDesign, D2Menu, D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { ns5RuleRecord } from '/_102035_/l2/solution/rulesView.js';
import type { Ns5ModuleArtifact, Ns5RulesAny } from '/_102035_/l2/solution/types.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const menu: D2Menu = { tree: [], authorities: {} };
const cited = 'rechazoCierraOrden';
const absent = 'reglaSinTexto';

function page(): D2Page11Definition {
  return { template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: { body: { kind: 'detail', text: 'body', intents: [] } }, molecules: {} };
}

function catalogDir(): string {
  const root = fileURLToPath(new URL('../../../../mls-102047/l4/', import.meta.url));
  const hit = readdirSync(root).find(name => {
    const file = path.join(root, name, 'rules.defs.ts');
    return existsSync(file) && readFileSync(file, 'utf8').includes(`"${cited}"`);
  });
  if (!hit) throw new Error(`D2_338_RULE_CATALOG: ${cited}`);
  return path.join(root, hit);
}

async function loadReal(): Promise<{ catalog: Record<string, string>; moduleArtifact: Ns5ModuleArtifact }> {
  const dir = catalogDir();
  const rules = (await import(pathToFileURL(path.join(dir, 'rules.defs.ts')).href)).default as Ns5RulesAny;
  const moduleArtifact = (await import(pathToFileURL(path.join(dir, 'module.defs.ts')).href)).default as Ns5ModuleArtifact;
  return { catalog: ns5RuleRecord(rules), moduleArtifact };
}

function inputFor(languages: readonly string[], language: string, moduleName: string, rules: Readonly<Record<string, string>> | undefined): D2SharedDeriveInput {
  const blank: D2Page11Needs = { organisms: { body: { reads: [], edits: [], selects: '', submits: [] } } };
  const design: D2BffDesign = {
    types: [],
    endpoints: [{
      id: 'cerrar', kind: 'cmd', when: 'interaction', writes: 'Orden.cerrar', rules: [cited, absent], jsdoc,
      input: [], output: [],
    }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
  return {
    pageId: 'pagina',
    page11: { desktop: page(), mobile: page() },
    drafts: { desktop: blank, mobile: blank },
    need: { pageId: 'pagina', actors: [], reads: [], writes: [] } satisfies D2NeedPage,
    menu,
    design,
    access: { actors: [], grants: [] },
    entities: {},
    siblings: [],
    labels: { module: moduleName, languages, language },
    ...(rules ? { rules } : {}),
  };
}

void test('d2_338: the real L4 sentence is stored for the cited rule, in the module language only', async () => {
  const { catalog, moduleArtifact } = await loadReal();
  const language = moduleArtifact.userLanguage;
  const shared = deriveD2Shared(inputFor(moduleArtifact.productLanguages, language, moduleArtifact.moduleName, catalog));
  assert.equal(shared.ruleLabels?.[language]?.[cited], catalog[cited]);
  assert.match(catalog[cited] ?? '', /se cierra/);
  assert.deepEqual(Object.keys(shared.ruleLabels?.[language] ?? {}), [cited]);

  const bilingual = deriveD2Shared(inputFor(['es', 'en'], language, moduleArtifact.moduleName, catalog));
  assert.equal(bilingual.ruleLabels?.[language]?.[cited], catalog[cited]);
  assert.equal('en' in (bilingual.ruleLabels ?? {}), false);
  assert.equal('ruleLabels' in deriveD2Shared(inputFor([language], language, moduleArtifact.moduleName, undefined)), false);
});

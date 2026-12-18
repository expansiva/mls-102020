/// <mls fileReference="_102020_/l2/helpers/toolSchemasForTest.ts" enhancement="_blank"/>

import { readFileSync } from 'node:fs';
import { bffSchemaFor, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { groupSchema, readPageSchema } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { d2FieldOriginsSchema } from '/_102020_/l2/agentDefsL2/steps/pages50/fieldOrigins.js';
import { withP2MenuEnums } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { P2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { helpToolSchema } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import { m4PageToolSchema } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { m4ReviewToolSchema } from '/_102020_/l2/agentMaterializeL2/steps/review55/run.js';
import { m4SharedToolSchema } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';

const blankPage: D2Page11Definition = { template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: {}, molecules: {} };

/** Declared `mls.stor` slots are const; the schema read swaps two of them and puts them back. */
type WritableStor = { -readonly [K in keyof typeof mls.stor]: (typeof mls.stor)[K] };

function schemaFile(shortName: string, text: string): mls.stor.IFileInfo {
  return {
    project: 102020, level: 2, shortName, folder: 'agentDefsL2/schemas', extension: '.json',
    versionRef: '1', projectDependencies: null, isLocalVersionOutdated: false, inLocalStorage: false,
    status: 'changed', hasError: false,
    getContent: async () => text,
    getHistory: async () => null,
    getHistoryContent: async () => null,
    saveContentInCacheIfNeed: async () => null,
    getOrCreateModel: async () => { throw new Error('schema fixture has no editor model'); },
  };
}

/** The nine L2 tool schemas as they go to the model, each built with the smallest context the builder accepts. */
export async function buildToolSchemas(): Promise<Record<string, unknown>> {
  const menu = JSON.parse(readFileSync(new URL('../agentPlannerL2/schemas/menu.schema.json', import.meta.url), 'utf8')) as Record<string, unknown>;
  const sources: P2L4Sources = { moduleName: 'mod', userLanguage: 'en', journeys: [], actors: [], entities: [], ontologyEntities: [] };
  const bff: D2BffContext = {
    identity: { project: 102020, module: 'mod' }, inputHash: '', pageId: 'page', userLanguage: 'en',
    page11: { desktop: blankPage, mobile: blankPage },
    page11Text: { desktop: '', mobile: '' },
    drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } },
    draftText: { desktop: '{}', mobile: '{}' },
    need: { pageId: 'page', actors: [], reads: [], writes: [] },
    menu: { tree: [], authorities: {} },
    entities: {}, grants: [], rules: {}, journeys: [], prompt: '', approved: null,
  };
  const field = { pageId: 'page', organismId: 'o', intentId: 'i', write: 'Item.create', entityId: 'Item', path: 'Item.title', fieldType: 'string', relationTargets: [], actors: [], grants: [] };
  const stor = mls.stor as WritableStor;
  const previousFiles = stor.files;
  const previousKey = stor.getKeyToFile;
  stor.getKeyToFile = info => info.shortName;
  stor.files = {
    page11V2: schemaFile('page11V2', readFileSync(new URL('../agentDefsL2/schemas/page11V2.json', import.meta.url), 'utf8')),
    page11NeedsV1: schemaFile('page11NeedsV1', readFileSync(new URL('../agentDefsL2/schemas/page11NeedsV1.json', import.meta.url), 'utf8')),
  };
  let pages: Record<string, unknown>;
  try { pages = await readPageSchema(); } finally { stor.files = previousFiles; stor.getKeyToFile = previousKey; }
  return {
    submitP2Menu: withP2MenuEnums(menu, sources, [], []),
    submitD2Pages: pages,
    submitD2MoleculeGroups: groupSchema,
    submitD2FieldOrigins: d2FieldOriginsSchema([field], [{ groupId: 'g', tags: ['t'] }]),
    submitD2Bff: bffSchemaFor(bff),
    submitSharedTs: m4SharedToolSchema,
    submitPageTs: m4PageToolSchema,
    submitPageReview: m4ReviewToolSchema,
    submitHelp: helpToolSchema(['en'], [{ pageId: 'page', steps: [{ stepId: 'step' }] }]),
  };
}

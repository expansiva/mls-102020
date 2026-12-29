/// <mls fileReference="_102020_/l2/helpers/contractRules.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { renderD2ContractV2 } from '/_102020_/l2/helpers/contractV2/render.js';
import type { D2ContractV2Definition } from '/_102020_/l2/helpers/contractV2/types.js';
import { readContractRules } from '/_102020_/l2/helpers/contractRules.js';

const PROJECT = 7;
const MODULE = 'modAlpha';
const OTHER = 'modBeta';
const ENTITY = 'Widget';

type Stor = {
  files: Record<string, unknown>;
  getKeyToFile?: (info: { project: number; level: number; folder: string; shortName: string; extension: string }) => string;
};

function stor(): Stor {
  return (globalThis as { mls: { stor: Stor } }).mls.stor;
}

function keyOf(info: { project: number; level: number; folder: string; shortName: string; extension: string }): string {
  return `${info.project}|l${info.level}|${info.folder}|${info.shortName}${info.extension}`;
}

function contract(module: string, pageId: string, routes: Array<{ route: string; rules: string[] }>): string {
  const definition: D2ContractV2Definition = {
    module,
    pageId,
    projections: [],
    routes: routes.map(item => ({
      route: item.route,
      kind: 'qry',
      input: '{}',
      output: '{ row: Row }',
      meta: { output: { row: { entity: ENTITY, many: false } }, lists: {}, params: {} },
      rules: item.rules,
      access: { actors: [], grants: [], scope: 'organization' },
    })),
  };
  return renderD2ContractV2({ project: PROJECT, module, pageId }, definition);
}

function emptyContract(module: string, pageId: string): string {
  return `/// <mls fileReference="_${PROJECT}_/l2/${module}/web/contracts/${pageId}.defs.ts" enhancement="_blank"/>\n\nexport {};\n`;
}

function mount(entries: Array<{ module: string; pageId: string; source: string; status?: string; project?: number; fail?: string }>): void {
  const store = stor();
  store.getKeyToFile = keyOf;
  const files: Record<string, unknown> = {};
  for (const entry of entries) {
    const info = {
      project: entry.project ?? PROJECT,
      level: 2,
      folder: `${entry.module}/web/contracts`,
      shortName: entry.pageId,
      extension: '.defs.ts',
    };
    files[keyOf(info)] = {
      ...info,
      status: entry.status ?? 'active',
      getValueInfo: async () => {
        if (entry.fail) throw new Error(entry.fail);
        return { content: entry.source };
      },
    };
  }
  store.files = files;
}

test('three pages show one entity and only the page that cites the rule returns it', async () => {
  const previous = stor().files;
  const previousKey = stor().getKeyToFile;
  mount([
    { module: MODULE, pageId: 'pageList', source: contract(MODULE, 'pageList', [{ route: 'loadRows', rules: [] }]) },
    { module: MODULE, pageId: 'pageForm', source: contract(MODULE, 'pageForm', [{ route: 'loadRow', rules: ['ruleKeep'] }]) },
    { module: MODULE, pageId: 'pageView', source: contract(MODULE, 'pageView', [{ route: 'showRow', rules: [] }]) },
  ]);
  try {
    const got = await readContractRules({ project: PROJECT, module: MODULE });
    assert.deepEqual(got, { pageForm: ['ruleKeep'], pageList: [], pageView: [] });
  } finally {
    stor().files = previous;
    stor().getKeyToFile = previousKey;
  }
});

test('a rule cited by two routes is returned once', async () => {
  const previous = stor().files;
  const previousKey = stor().getKeyToFile;
  mount([{
    module: MODULE,
    pageId: 'pageForm',
    source: contract(MODULE, 'pageForm', [
      { route: 'loadRow', rules: ['ruleOnce', 'ruleKeep'] },
      { route: 'saveRow', rules: ['ruleOnce'] },
    ]),
  }]);
  try {
    assert.deepEqual(await readContractRules({ project: PROJECT, module: MODULE }), { pageForm: ['ruleKeep', 'ruleOnce'] });
  } finally {
    stor().files = previous;
    stor().getKeyToFile = previousKey;
  }
});

test('the five contract situations', async () => {
  const previous = stor().files;
  const previousKey = stor().getKeyToFile;
  try {
    mount([
      { module: MODULE, pageId: 'pageForm', source: contract(MODULE, 'pageForm', [
        { route: 'loadRow', rules: ['ruleKeep'] },
        { route: 'saveRow', rules: ['ruleOnce', 'ruleKeep'] },
      ]) },
      { module: MODULE, pageId: 'pageBare', source: contract(MODULE, 'pageBare', [{ route: 'loadRow', rules: [] }]) },
      { module: MODULE, pageId: 'pageEmpty', source: emptyContract(MODULE, 'pageEmpty') },
    ]);
    const cited = await readContractRules({ project: PROJECT, module: MODULE });
    assert.deepEqual(cited.pageForm, ['ruleKeep', 'ruleOnce']);
    assert.deepEqual(cited.pageBare, []);
    assert.deepEqual(cited.pageEmpty, []);
    assert.equal(Object.hasOwn(cited, 'pageMissing'), false);

    mount([]);
    assert.deepEqual(await readContractRules({ project: PROJECT, module: MODULE }), {});

    mount([{ module: MODULE, pageId: 'pageBad', source: 'not a contract\n', fail: 'disk fail' }]);
    await assert.rejects(
      () => readContractRules({ project: PROJECT, module: MODULE }),
      (error: Error) => {
        assert.equal(error.message, 'CONTRACT_RULES_UNREADABLE: l2/modAlpha/web/contracts/pageBad.defs.ts: disk fail');
        return true;
      },
    );
  } finally {
    stor().files = previous;
    stor().getKeyToFile = previousKey;
  }
});

test('a contract read from disk that the reader rejects is an error', async () => {
  const previous = stor().files;
  const previousKey = stor().getKeyToFile;
  const whole = contract(MODULE, 'pageCut', [{ route: 'loadRow', rules: ['ruleKeep'] }]);
  const cut = whole.slice(0, Math.floor(whole.length / 2));
  mount([{ module: MODULE, pageId: 'pageCut', source: cut }]);
  try {
    await assert.rejects(
      () => readContractRules({ project: PROJECT, module: MODULE }),
      (error: Error) => {
        assert.equal(error.message, 'CONTRACT_RULES_UNREADABLE: l2/modAlpha/web/contracts/pageCut.defs.ts: D2_CONTRACT_V2_SOURCE_SHAPE');
        return true;
      },
    );
  } finally {
    stor().files = previous;
    stor().getKeyToFile = previousKey;
  }
});

test('a deleted file and a contract from another module stay out', async () => {
  const previous = stor().files;
  const previousKey = stor().getKeyToFile;
  mount([
    { module: MODULE, pageId: 'pageForm', source: contract(MODULE, 'pageForm', [{ route: 'loadRow', rules: ['ruleKeep'] }]) },
    { module: MODULE, pageId: 'pageGone', source: contract(MODULE, 'pageGone', [{ route: 'loadRow', rules: ['ruleGone'] }]), status: 'deleted' },
    { module: OTHER, pageId: 'pageOther', source: contract(OTHER, 'pageOther', [{ route: 'loadRow', rules: ['ruleOther'] }]) },
  ]);
  try {
    assert.deepEqual(await readContractRules({ project: PROJECT, module: MODULE }), { pageForm: ['ruleKeep'] });
  } finally {
    stor().files = previous;
    stor().getKeyToFile = previousKey;
  }
});

test('a contract stored with CRLF is read', async () => {
  const previous = stor().files;
  const previousKey = stor().getKeyToFile;
  const source = contract(MODULE, 'pageForm', [{ route: 'loadRow', rules: ['ruleKeep'] }]).replaceAll('\n', '\r\n');
  mount([{ module: MODULE, pageId: 'pageForm', source }]);
  try {
    assert.deepEqual(await readContractRules({ project: PROJECT, module: MODULE }), { pageForm: ['ruleKeep'] });
  } finally {
    stor().files = previous;
    stor().getKeyToFile = previousKey;
  }
});

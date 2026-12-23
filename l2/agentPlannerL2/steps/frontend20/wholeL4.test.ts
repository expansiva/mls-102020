/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.test.ts" enhancement="_blank"/>

/** Uses the recorded copy `needs30/fixtures/d2_206/l4/manutencaoFrota`, not the live tree. */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { loadWholeL4, wholeL4Text } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { setModuleRoot } from '/_102035_/l2/solution/fs.js';
import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = 'manutencaoFrota';
const FIXTURE = path.join(HERE, '../needs30/fixtures/d2_206/l4', MODULE);
const PROJECT = 102047;

/** Written by hand: what the request carries, in order. */
const ORDER = [
  'module.defs.ts',
  'access.defs.ts',
  'rules.defs.ts',
  'journeys/index.defs.ts',
  'journeys/registrarAbastecimento.defs.ts',
  'journeys/consultarMeusAbastecimentos.defs.ts',
  'journeys/cadastrarVeiculo.defs.ts',
  'journeys/cadastrarPlanoPreventiva.defs.ts',
  'journeys/abrirOrdemPlanoVencido.defs.ts',
  'journeys/abrirOrdemDefeito.defs.ts',
  'journeys/concluirOrdem.defs.ts',
  'journeys/acompanharPreventivasVencidas.defs.ts',
  'ontology/index.defs.ts',
  'ontology/Veiculo.defs.ts',
  'ontology/Motorista.defs.ts',
  'ontology/Oficina.defs.ts',
  'ontology/Abastecimento.defs.ts',
  'ontology/PlanoManutencao.defs.ts',
  'ontology/OrdemManutencao.defs.ts',
  'workflows.defs.ts',
  'integration.defs.ts',
];

type Stored = {
  project: number; level: number; folder: string; shortName: string; extension: string;
  status: string; versionRef: string; content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
};
type Info = Pick<Stored, 'project' | 'level' | 'folder' | 'shortName' | 'extension'>;
type Host = { reads: string[]; drop(relative: string): void; put(relative: string, content: string): void };

function keyOf(info: Info): string {
  return `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
}

function fixtureFiles(sub = ''): string[] {
  return readdirSync(path.join(FIXTURE, sub)).flatMap(name => {
    const relative = sub ? `${sub}/${name}` : name;
    return statSync(path.join(FIXTURE, relative)).isDirectory() ? fixtureFiles(relative) : [relative];
  });
}

function source(relative: string): string {
  return readFileSync(path.join(FIXTURE, relative), 'utf8');
}

/** `root` is the folder under `l4/`; `reads` records every file the loader opens. */
function installHost(root = MODULE): Host {
  const files: Record<string, Stored> = {};
  const reads: string[] = [];
  const infoOf = (relative: string): Info => {
    const full = `${root}/${relative}`;
    const slash = full.lastIndexOf('/');
    const name = full.slice(slash + 1);
    const dot = name.indexOf('.');
    return { project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: name.slice(0, dot), extension: name.slice(dot) };
  };
  const put = (relative: string, content: string): void => {
    const info = infoOf(relative);
    const read = async (): Promise<string> => {
      reads.push(relative);
      return content;
    };
    files[keyOf(info)] = {
      ...info,
      status: 'changed',
      versionRef: '1',
      content,
      getValueInfo: async () => ({ content: await read() }),
      getContent: read,
    };
  };
  for (const relative of fixtureFiles()) put(relative, source(relative));
  (globalThis as unknown as Record<string, unknown>).mls = {
    actualProject: PROJECT,
    stor: { files, getKeyToFile: keyOf },
  };
  return { reads, put, drop: relative => { delete files[keyOf(infoOf(relative))]; } };
}

function blocks(text: string): { title: string; json: string }[] {
  return text.split('\n\n').map(block => {
    const lines = block.split('\n');
    assert.equal(lines.length, 2, `one title and one compact JSON line: ${lines[0]}`);
    assert.ok(lines[0].startsWith('## '), lines[0]);
    return { title: lines[0].slice(3), json: lines[1] };
  });
}

test('the request carries every L4 file of the module, in order, and nothing else', async () => {
  const host = installHost();
  host.put('improve.defs.ts', source('module.defs.ts'));
  host.put('pipeline/pipeline.json', '{}');
  const text = wholeL4Text(await loadWholeL4(MODULE));
  assert.deepEqual(blocks(text).map(block => block.title), ORDER.map(relative => `l4/${MODULE}/${relative}`));
  assert.deepEqual([...host.reads].sort(), [...ORDER].sort());
});

test('each block is the object of its file without schemaVersion and moduleName', async () => {
  installHost();
  const text = wholeL4Text(await loadWholeL4(MODULE));
  blocks(text).forEach((block, index) => {
    const parsed = parseNs4ClassicDefsSource<Record<string, unknown>>(source(ORDER[index]));
    assert.ok(parsed, ORDER[index]);
    const { schemaVersion: _version, moduleName: _name, ...expected } = parsed;
    assert.equal(block.json, JSON.stringify(expected), ORDER[index]);
  });
});

test('a file that cannot be read stops the load and is named', async () => {
  const cases = [
    'journeys/concluirOrdem.defs.ts',
    'ontology/Oficina.defs.ts',
    'ontology/index.defs.ts',
    'rules.defs.ts',
  ];
  for (const relative of cases) {
    installHost().drop(relative);
    await assert.rejects(loadWholeL4(MODULE), { message: `frontend20 cannot read l4/${MODULE}/${relative}.` });
  }
  installHost().put('access.defs.ts', 'export const broken = 1;\n');
  await assert.rejects(loadWholeL4(MODULE), { message: `frontend20 cannot read l4/${MODULE}/access.defs.ts.` });
});

test('under a /candidate root the candidate files are read', async () => {
  const candidate = `${MODULE}/tobe/plan`;
  const host = installHost(candidate);
  host.put('module.defs.ts', source('module.defs.ts').replace('"Manutenção de Frota"', '"Frota candidata"'));
  setModuleRoot(MODULE, candidate);
  try {
    const l4 = await loadWholeL4(MODULE);
    assert.equal(l4.module.content.title, 'Frota candidata');
    assert.deepEqual(blocks(wholeL4Text(l4)).map(block => block.title), ORDER.map(relative => `l4/${candidate}/${relative}`));
  } finally {
    setModuleRoot(MODULE, null);
  }
  await assert.rejects(loadWholeL4(MODULE), /cannot read l4\/manutencaoFrota\/[a-z]+\.defs\.ts/);
});

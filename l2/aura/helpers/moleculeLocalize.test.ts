/// <mls fileReference="_102020_/l2/aura/helpers/moleculeLocalize.test.ts" enhancement="_blank"/>

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    groupByModule,
    importsSpecifier,
    isProjectPageFile,
    moduleOfFolder,
    moleculeImportSpecifier,
    repointImport,
    staleMoleculeImports,
    suggestCopyName,
    copyNameProblem,
    parseCopiedFrom,
    unrepointableImports,
} from '/_102020_/l2/aura/helpers/moleculeLocalize.js';

const BASE = '/_102040_/l2/molecules/groupviewtable/ml-data-table.js';
const COPY = '/_102052_/l2/molecules/groupviewtable/ml-data-table.js';

test('moleculeImportSpecifier: the path the pages import', () => {
    assert.equal(moleculeImportSpecifier({ project: 102040, folder: 'molecules/groupviewtable', shortName: 'ml-data-table' }), BASE);
    assert.equal(moleculeImportSpecifier({ project: 102052, folder: '/molecules/groupviewtable/', shortName: 'ml-data-table' }), COPY);
});

test('isProjectPageFile: pages and shared web files of the project, nothing else', () => {
    const f = (folder: string, shortName = 'consultas', extra: Record<string, unknown> = {}) =>
        ({ project: 102052, folder, shortName, extension: '.ts', ...extra });
    assert.equal(isProjectPageFile(f('agendaClinica/web/desktop/page11'), 102052), true);
    assert.equal(isProjectPageFile(f('agendaClinica/web/mobile/page21'), 102052), true);
    assert.equal(isProjectPageFile(f('agendaClinica/web/shared'), 102052), true);
    assert.equal(isProjectPageFile(f('agendaClinica/android'), 102052), true);
    assert.equal(isProjectPageFile(f('molecules/groupviewtable', 'ml-data-table'), 102052), false);
    assert.equal(isProjectPageFile(f('agendaClinica/web/desktop/page11', 'consultas.defs'), 102052), false);
    assert.equal(isProjectPageFile(f('agendaClinica/web/desktop/page11', 'consultas.test'), 102052), false);
    assert.equal(isProjectPageFile(f('agendaClinica/pipeline/agentMaterializeL2/pages50'), 102052), false);
    assert.equal(isProjectPageFile(f('agendaClinica/web/desktop/page11', 'consultas', { status: 'deleted' }), 102052), false);
    assert.equal(isProjectPageFile({ ...f('agendaClinica/web/desktop/page11'), project: 102040 }, 102052), false);
    assert.equal(isProjectPageFile({ ...f('agendaClinica/web/desktop/page11'), extension: '.less' }, 102052), false);
});

test('moduleOfFolder', () => {
    assert.equal(moduleOfFolder('agendaClinica/web/desktop/page11'), 'agendaClinica');
});

test('importsSpecifier: either quote, never a prefix of another path', () => {
    assert.equal(importsSpecifier(`import '${BASE}';`, BASE), true);
    assert.equal(importsSpecifier(`import "${BASE}";`, BASE), true);
    assert.equal(importsSpecifier(`import '/_102040_/l2/molecules/groupviewtable/ml-data-table-minimal.js';`, BASE), false);
});

test('repointImport: the import moves to the copy, everything else stays', () => {
    const source = [
        "import { html } from 'lit';",
        `import '${BASE}';`,
        "import '/_102040_/l2/molecules/grouptriggeraction/ml-button-standard.js';",
        '',
        'html`<groupviewtable--ml-data-table></groupviewtable--ml-data-table>`;',
    ].join('\n');
    const next = repointImport(source, BASE, COPY)!;
    assert.ok(next.includes(`import '${COPY}';`));
    assert.ok(!next.includes(BASE));
    assert.ok(next.includes("ml-button-standard.js"));
    assert.ok(next.includes('<groupviewtable--ml-data-table>'), 'the tag is the same, the markup does not change');
});

test('repointImport: double quotes keep double quotes', () => {
    assert.equal(repointImport(`import "${BASE}";\n`, BASE, COPY), `import "${COPY}";\n`);
});

test('repointImport: a file that already imports the copy ends with one import', () => {
    const source = `import '${COPY}';\nimport '${BASE}';\nconst x = 1;\n`;
    assert.equal(repointImport(source, BASE, COPY), `import '${COPY}';\nconst x = 1;\n`);
});

test('repointImport: CRLF sources keep CRLF', () => {
    const source = `import '${COPY}';\r\nimport '${BASE}';\r\nconst x = 1;\r\n`;
    assert.equal(repointImport(source, BASE, COPY), `import '${COPY}';\r\nconst x = 1;\r\n`);
});

test('repointImport: nothing to do gives null', () => {
    assert.equal(repointImport("import 'lit';\n", BASE, COPY), null);
    assert.equal(repointImport(`import '${BASE}';\n`, BASE, BASE), null);
});

test('staleMoleculeImports: library imports of molecules the project has a copy of', () => {
    const source = [
        `import '${BASE}';`,
        "import '/_102040_/l2/molecules/grouptriggeraction/ml-button-standard.js';",
        "import '/_102052_/l2/molecules/groupviewcard/ml-vertical-card.js';",
        `import "${BASE}";`,
    ].join('\n');
    const copies = new Set(['molecules/groupviewtable/ml-data-table', 'molecules/groupviewcard/ml-vertical-card']);
    const found = staleMoleculeImports(source, 102052, (folder, name) => copies.has(`${folder}/${name}`));
    assert.deepEqual(found, [{ from: BASE, to: COPY, folder: 'molecules/groupviewtable', shortName: 'ml-data-table' }]);
});

test('staleMoleculeImports: nothing when the project has no copy', () => {
    assert.deepEqual(staleMoleculeImports(`import '${BASE}';`, 102052, () => false), []);
});

test('groupByModule: modules and files in alphabetical order', () => {
    const files = [
        { folder: 'tarefas/web/desktop/page11', shortName: 'participantes' },
        { folder: 'agendaClinica/web/desktop/page11', shortName: 'profissionais' },
        { folder: 'agendaClinica/web/desktop/page11', shortName: 'consultas' },
    ];
    assert.deepEqual(groupByModule(files).map((g) => [g.module, g.files.map((f) => f.shortName)]), [
        ['agendaClinica', ['consultas', 'profissionais']],
        ['tarefas', ['participantes']],
    ]);
});

test('suggestCopyName: molecule name plus the page, in the ml- kebab shape', () => {
    assert.equal(suggestCopyName('ml-data-table', 'consultas'), 'ml-data-table-consultas');
    assert.equal(suggestCopyName('ml-data-table', 'listasTarefas'), 'ml-data-table-listas-tarefas');
    assert.equal(suggestCopyName('ml-data-table', 'minhas_despesas'), 'ml-data-table-minhas-despesas');
    assert.equal(suggestCopyName('ml-data-table', ''), 'ml-data-table-copy');
});

test('copyNameProblem: the same refusals as the copy agent', () => {
    const none = () => false;
    assert.equal(copyNameProblem('ml-data-table-consultas', 'ml-data-table', none), null);
    assert.equal(copyNameProblem('  ', 'ml-data-table', none), 'empty');
    assert.equal(copyNameProblem('DataTable', 'ml-data-table', none), 'format');
    assert.equal(copyNameProblem('ml-data-table', 'ml-data-table', none), 'same');
    assert.equal(copyNameProblem('ml-taken', 'ml-data-table', (n) => n === 'ml-taken'), 'exists');
});

test('parseCopiedFrom: the origin of a project copy, from its provenance line', () => {
    const header = '/// <mls fileReference="_102052_/l2/molecules/groupviewtable/ml-data-table.ts" enhancement="_102027_/l2/enhancementLit.ts"/>';
    const origin = { project: 102040, folder: 'molecules/groupviewtable', shortName: 'ml-data-table' };
    assert.deepEqual(parseCopiedFrom(`${header}\n// copiedFrom: _102040_/l2/molecules/groupviewtable/ml-data-table @ 2026-12-02\nimport x;`), origin);
    assert.deepEqual(parseCopiedFrom(`${header}\r\n// copiedFrom: _102040_/l2/molecules/groupviewtable/ml-data-table @ 2026-12-02\r\n`), origin);
    assert.deepEqual(
        parseCopiedFrom(`${header}\n// copiedFrom: _102040_/l2/molecules/groupviewtable/ml-data-table @ 2026-12-02 (casca achatada; corpo de _102040_/l2/molecules/groupviewtable/ml-table-base)`),
        origin,
    );
    assert.deepEqual(
        parseCopiedFrom('// copiedFrom: _102033_/l2/molecules/groupenternumber/ml-number-input @ 2026-11-30'),
        { project: 102033, folder: 'molecules/groupenternumber', shortName: 'ml-number-input' },
    );
    assert.equal(parseCopiedFrom(`${header}\nimport x;`), null);
    assert.equal(parseCopiedFrom('const note = "copiedFrom: _102040_/l2/molecules/a/ml-a @ 2026";'), null);
});

test('parseCopiedFrom + repointImport: the way back is the same rewrite, reversed', () => {
    const origin = parseCopiedFrom('// copiedFrom: _102040_/l2/molecules/groupviewtable/ml-data-table @ 2026-12-02')!;
    const page = `import '${COPY}';\nimport '/_102040_/l2/molecules/groupviewtable/ml-other.js';\n`;
    assert.equal(repointImport(page, COPY, moleculeImportSpecifier(origin)), `import '${BASE}';\nimport '/_102040_/l2/molecules/groupviewtable/ml-other.js';\n`);
});

const MOLECULE = { project: 102040, folder: 'molecules/groupviewtable', shortName: 'ml-data-table' };
const PAGE_DIR = { project: 102052, folder: 'agendaClinica/web/desktop/page11' };

test('unrepointableImports: the exact import moves, so it is not listed', () => {
    assert.deepEqual(unrepointableImports(`import '${BASE}';\nimport { MlDataTable } from "${BASE}";\n`, MOLECULE, PAGE_DIR), []);
});

test('unrepointableImports: forms the repoint would skip are listed, once each', () => {
    const source = [
        `import '/_102040_/l2/molecules/groupviewtable/ml-data-table';`,
        `import { MlDataTable } from "/_102040_/l2/molecules/groupviewtable/ml-data-table";`,
        `import type {\n    IRow,\n} from '/_102040_/l2/molecules/groupviewtable/ml-data-table.ts';`,
        `import '/_102040_/l3/molecules/groupviewtable/ml-data-table.js';`,
        `import '../../../../../../_102040_/l2/molecules/groupviewtable/ml-data-table.js';`,
        `import '/_102040_/l2/molecules/groupviewtable/ml-data-table';`,
    ].join('\n');
    assert.deepEqual(unrepointableImports(source, MOLECULE, PAGE_DIR), [
        '/_102040_/l2/molecules/groupviewtable/ml-data-table',
        '/_102040_/l2/molecules/groupviewtable/ml-data-table.ts',
        '/_102040_/l3/molecules/groupviewtable/ml-data-table.js',
        '../../../../../../_102040_/l2/molecules/groupviewtable/ml-data-table.js',
    ]);
});

test('unrepointableImports: a relative import resolves from the folder of the file', () => {
    const from = { project: 102040, folder: 'molecules/other' };
    assert.deepEqual(unrepointableImports(`import '../groupviewtable/ml-data-table.js';\n`, MOLECULE, from), ['../groupviewtable/ml-data-table.js']);
    assert.deepEqual(unrepointableImports(`import './ml-data-table.js';\n`, MOLECULE, from), []);
});

test('unrepointableImports: other molecules, folders and projects are not the molecule', () => {
    const source = [
        `import '/_102040_/l2/molecules/groupviewtable/ml-data-table-2';`,
        `import '/_102040_/l2/molecules/groupviewtable/ml-data';`,
        `import '/_102041_/l2/molecules/groupviewtable/ml-data-table';`,
        `import '/_102040_/l2/molecules/other/ml-data-table';`,
        `import x from './ml-data-table-2.js';`,
    ].join('\n');
    assert.deepEqual(unrepointableImports(source, MOLECULE, PAGE_DIR), []);
});

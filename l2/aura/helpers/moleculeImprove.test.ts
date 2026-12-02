/// <mls fileReference="_102020_/l2/aura/helpers/moleculeImprove.test.ts" enhancement="_blank"/>

import test from 'node:test';
import assert from 'node:assert/strict';
import { improvePrompt, readTriageTrace, routeOfRun, routeWrites } from '/_102020_/l2/aura/helpers/moleculeImprove.js';

test('improvePrompt: group/name, then the request', () => {
    assert.equal(improvePrompt('molecules/groupviewtable', 'ml-data-table', '  linhas zebradas  '), 'in groupviewtable/ml-data-table, linhas zebradas');
    assert.equal(improvePrompt('', 'ml-data-table', 'x'), 'in ml-data-table, x');
    assert.equal(improvePrompt('molecules/a/b', 'ml-x', 'y'), 'in ml-x, y');
});

test('readTriageTrace: the route and the rationale', () => {
    assert.deepEqual(readTriageTrace('route B · ts, less — linhas zebradas no corpo'), { route: 'B', rationale: 'linhas zebradas no corpo' });
    assert.deepEqual(readTriageTrace('route D — fora do escopo porque o contrato não declara density.'), { route: 'D', rationale: 'fora do escopo porque o contrato não declara density.' });
    assert.deepEqual(readTriageTrace('route E'), { route: 'E', rationale: '' });
});

test('readTriageTrace: a rationale with line breaks is kept whole', () => {
    assert.deepEqual(readTriageTrace('route D — primeira linha\nsegunda linha'), { route: 'D', rationale: 'primeira linha\nsegunda linha' });
});

test('readTriageTrace: other traces are not the triage', () => {
    assert.equal(readTriageTrace('summary rejected, retrying: x'), null);
    assert.equal(readTriageTrace('Router: route B planted'), null);
    assert.equal(readTriageTrace('route Z — x'), null);
});

test('routeOfRun: the first triage trace among all the completed ones', () => {
    assert.deepEqual(routeOfRun(['located ml-data-table', 'route B · less — estilo', 'Summary: ok']), { route: 'B', rationale: 'estilo' });
    assert.equal(routeOfRun(['located', 'Summary']), null);
});

test('routeWrites: B, C and E change files; A and D do not', () => {
    assert.deepEqual((['A', 'B', 'C', 'D', 'E'] as const).map(routeWrites), [false, true, true, false, true]);
});

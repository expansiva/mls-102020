/// <mls fileReference="_102020_/l2/aura/services/serviceGenomeTaskCard.test.ts" enhancement="_blank" />

// The Moléculas panel opens an agent task card in the app's Detail tab by calling 102033 `openTaskDetailsTab`
// DIRECTLY. Going through `environment.tasks.openTaskDetails` opened the tab the first time and the service area
// afterwards: two environments register into that global slot and the Studio's collab-messages service is the
// last to register. The card also needs the task fetched from the server and stored locally, or its checkpoint
// stays on "Processing...". serviceGenome is a Lit component that needs a DOM, so this guards the rules in its
// source; the opener itself is tested in 102033 runtimeMessagesEnvironment.test.ts.
//
// Also guarded here: the in-place editor selects again what it had selected when its region shows after another
// tab (studioEditor.setOverlayVisible), which is what keeps the molecule selected after the Detail tab.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = (file: string) => readFileSync(join(here, file), 'utf8').replace(/\r\n/g, '\n');

function methodBody(source: string, signature: string): string {
    const start = source.indexOf(signature);
    assert.ok(start >= 0, `${signature} not found`);
    return source.slice(start, source.indexOf('\n    }\n', start));
}

test('the panel opens the card with openTaskDetailsTab, never through the global environment', () => {
    const source = read('serviceGenome.ts');
    assert.match(source, /import \{ openTaskDetailsTab \} from '\/_102033_\/l2\/cbe\/runtimeMessagesEnvironment\.js';/);
    // A CALL through the global environment, or the environment imported at all (comments may name it).
    assert.doesNotMatch(source, /environment\??\.tasks\??\.openTaskDetails\s*\(/);
    assert.doesNotMatch(source, /from '\/_102036_\/l2\/environmentContract\.js'/);
    const body = methodBody(source, 'private async _openAgentTask(): Promise<void> {');
    assert.match(body, /await openTaskDetailsTab\(messageId, task, card\.message\)/);
});

test('the card gets the task from the server, stored locally, before it opens', () => {
    const body = methodBody(read('serviceGenome.ts'), 'private async _openAgentTask(): Promise<void> {');
    const fetch = body.indexOf('msgGetTaskUpdate(');
    const store = body.indexOf('addOrUpdateTask(');
    const open = body.indexOf('openTaskDetailsTab(');
    assert.ok(fetch > 0 && store > fetch && open > store, 'fetch, store, then open');
});

test('the card gets the creating message in the local store too (the "Processing..." of a panel-started task)', () => {
    const body = methodBody(read('serviceGenome.ts'), 'private async _openAgentTask(): Promise<void> {');
    const prepare = body.indexOf('await prepareTaskCard');
    const open = body.indexOf('openTaskDetailsTab(');
    assert.ok(prepare > 0 && open > prepare, 'prepareTaskCard runs before the card opens');
    assert.match(body, /fetchMessage: async[\s\S]*msgGetMessage\(/);
    assert.match(body, /storeMessage: async[\s\S]*addMessages\(/);
    assert.match(body, /openTaskDetailsTab\(messageId, task, card\.message\)/);
});

test('both panel buttons ("Abrir o card da tarefa" and "Acompanhar task") go through the same event', () => {
    const panel = read('../plugins/selectMolecule.ts');
    const dispatches = panel.match(/new CustomEvent\('molecule-open-task'/g) ?? [];
    assert.equal(dispatches.length, 2);
    assert.match(read('serviceGenome.ts'), /@molecule-open-task=\$\{\(\) => void this\._openAgentTask\(\)\}/);
});

test('the in-place editor selects again what it had when its region shows after another tab', () => {
    const editor = read('../studio/studioEditor.ts');
    const start = editor.indexOf('public setOverlayVisible(visible: boolean): void {');
    assert.ok(start > 0);
    const body = editor.slice(start, editor.indexOf('\n  }\n', start));
    assert.match(body, /else if \(this\.selectedPath && this\.mode !== 'off'\) \{[\s\S]*this\.restoreSelection\(this\.selectedPath, 0\);/);
    // Shown only when the region is on screen too: a publish while the Detail tab hides the page must not count.
    assert.match(body, /const hidden = !visible \|\| !this\.isHostVisible\(\);/);
});

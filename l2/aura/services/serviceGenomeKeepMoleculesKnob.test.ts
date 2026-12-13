/// <mls fileReference="_102020_/l2/aura/services/serviceGenomeKeepMoleculesKnob.test.ts" enhancement="_blank" />
// On the Molecules knob, selecting something that is not a molecule keeps the user there: the panel shows its empty
// state instead of jumping to UX.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const service = readFileSync(new URL('serviceGenome.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');

test('a selection that is not a molecule disables the knob but does not leave it', () => {
  const from = service.indexOf('private async _onPreviewSelectedElementChanged(tag: string) {');
  assert.ok(from >= 0);
  const body = service.slice(from, service.indexOf('\n    }\n', from));
  const noMolecule = body.slice(body.indexOf('if (!isWC || !actualGroup || !groupsMolecules.get(actualGroup)) {'));
  assert.ok(noMolecule.includes("this._moleculesConfig = DISABLED_CONFIG('molecules', reason);"));
  assert.ok(!/this\._selectedKnob\s*=/u.test(body), 'the selection never changes the knob');
});

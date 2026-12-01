/// <mls fileReference="_102020_/l2/aura/widgets/auraServiceIntro.test.ts" enhancement="_blank"/>
// The intro is a Lit element. Node has no DOM for it, so the guard pins the template the same way
// the other 102020 service tests pin a render: heading and help land in the header.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const SOURCE = readFileSync(new URL('auraServiceIntro.ts', import.meta.url), 'utf8');

test('the intro renders the heading and the help inside the header', () => {
    const render = SOURCE.slice(SOURCE.indexOf('render()'));
    assert.match(render, /<header class="aura-service-intro">/);
    assert.match(render, /<span>\$\{this\.heading\}<\/span>/);
    assert.match(render, /<p>\$\{this\.help\}<\/p>/);
    assert.match(SOURCE, /createRenderRoot\(\) \{ return this; \}/);
});

/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/pages50/gate.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseL2Page11 } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { M4_MOLECULE_LIBRARY, m4MoleculeProjects, m4ResolveMoleculeProject, m4TargetMoleculeImport, gateM4PageSource, htmlTemplates, m4BoundEvents, m4DomProperties, m4MoleculeEvents, m4MoleculeImport, m4MoleculeDetailEvents, m4MoleculeProperties, m4MoleculeSurfaceLine, m4PageOnlyRequests, m4OwnEventDrops, m4PageClassName, m4PageHistory, m4PageMoleculeTags, m4PagePath, m4PageTag, m4PageConnectionRefusedIssues, m4PageNavIdIssues, withoutExpressions, type M4PageTarget, m4PageRequiredInputs } from '/_102020_/l2/agentMaterializeL2/steps/pages50/gate.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { m4ConnectionCalls, m4RefusingConnections, m4ServedJourneySteps } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import type { L2ContractDefinition } from '/_102020_/l2/agentMaterializeL2/helpers/defs/contract.js';
import type { M4Navigation } from '/_102020_/l2/agentMaterializeL2/steps/input20/gate.js';
import { M4_DOM_PROPERTIES } from '/_102020_/l2/agentMaterializeL2/steps/pages50/domProperties.js';
import type { DefsHistoryEntry } from '/_102020_/l2/helpers/defsHistory/defsHistory.js';

const input = JSON.parse(readFileSync(new URL('../input20/fixtures/controleEstoque.json', import.meta.url), 'utf8')) as { pages: Record<string, { desktop: string; mobile: string }> };
// Hand-written reference desktop page of controleEstoque/produtos, typechecked with tsc against the reference shared.
const reference = (JSON.parse(readFileSync(new URL('./fixtures/produtosDesktop.json', import.meta.url), 'utf8')) as { source: string }).source;
const TOKENS = 'page-bg surface-bg surface-alt-bg input-bg text-strong text-default text-muted border-default border-subtle status-success-bg status-success-text status-error-bg status-error-text'.split(' ');

function target(): M4PageTarget {
  return {
    project: 102047, module: 'controleEstoque', pageId: 'produtos', device: 'desktop',
    page11: parseL2Page11(input.pages.produtos.desktop).definition,
    sharedClassName: 'ControleEstoqueProdutosShared', locales: ['pt-br'], tokens: TOKENS,
  };
}
// Errors refuse the page (contract); advisories are design observations kept in the receipt (01/10/2026).
const codes = (source: string) => gateM4PageSource(source, target()).filter(item => item.severity === 'error').map(item => item.code).sort();
const advisories = (source: string, at = target()) => gateM4PageSource(source, at).filter(item => item.severity === 'advisory').map(item => item.code).sort();

test('names: class, tag and molecule import path are derived from the path', () => {
  assert.equal(m4PageClassName('controleEstoque', 'desktop', 'produtos'), 'ControleEstoqueDesktopPage11ProdutosPage');
  assert.equal(m4PageTag(102047, 'controleEstoque', 'mobile', 'produtos'), 'controle-estoque--web--mobile--page11--produtos-102047');
  assert.equal(m4MoleculeImport('groupviewtable--ml-data-table'), '/_102040_/l2/molecules/groupviewtable/ml-data-table.js');
});

test('the reference desktop page passes the gate with no issue', () => {
  assert.deepEqual(gateM4PageSource(reference, target()), []);
});

test('organisms, intents and the molecule list are contract; sections and unused molecule entries are design', () => {
  const noSection = reference.replace('data-section-id="cadastro"', 'data-section-id="novo"');
  assert.deepEqual(codes(noSection), []);
  assert.deepEqual(advisories(noSection), ['M4_PAGE_SECTION']);
  assert.deepEqual(codes(reference.replace('data-organism-id="alertasSaldoBaixo"', 'data-organism-id="alertas"')), ['M4_PAGE_ORGANISM']);
  assert.deepEqual(codes(reference.replaceAll('this.abrirMovimentacoes()', 'this.selecionarProduto(null)')), ['M4_PAGE_INTENT']);
  const noCardGrid = reference.replaceAll('groupviewdata--ml-card-grid', 'groupviewdata--ml-calendar-view');
  assert.deepEqual(codes(noCardGrid), ['M4_PAGE_MOLECULE'], 'a tag outside the list is refused');
  assert.deepEqual(advisories(noCardGrid), ['M4_PAGE_MOLECULE_UNUSED'], 'an unserved entry is only observed');
  const notImported = reference.replace("import '/_102040_/l2/molecules/groupviewcard/ml-vertical-card.js';\n", '');
  assert.deepEqual(codes(notImported), ['M4_PAGE_MOLECULE_IMPORT']);
});

test('the alternative molecule of an entry is accepted instead of the preferred one', () => {
  const alternative = reference
    .replaceAll('groupviewmetric--ml-metric-card', 'groupviewmetric--ml-metric-big-number')
    .replace("'/_102040_/l2/molecules/groupviewmetric/ml-metric-card.js'", "'/_102040_/l2/molecules/groupviewmetric/ml-metric-big-number.js'");
  assert.deepEqual(codes(alternative), []);
});

test('the page holds no state, no backend call and no lifecycle', () => {
  assert.deepEqual(codes(reference.replace("import { html, nothing } from 'lit';", "import { html, nothing } from 'lit';\nimport { execBff } from '/_102029_/l2/bffClient.js';")), ['M4_PAGE_BACKEND', 'M4_PAGE_IMPORT']);
  assert.deepEqual(codes(reference.replace('  private msg: PageMessageType = pageMessage_pt_br;', "  private msg: PageMessageType = pageMessage_pt_br;\n  @state() private open = false;")), ['M4_PAGE_FORBIDDEN']);
  assert.deepEqual(codes(reference.replace('  renderLoadError() {', '  connectedCallback() { super.connectedCallback(); }\n\n  renderLoadError() {')), ['M4_PAGE_FORBIDDEN']);
});

test('visible text must come from the catalogue', () => {
  assert.deepEqual(codes(reference.replace("<Label>${this.msg['form.submit']}</Label>", '<Label>Cadastrar</Label>')), ['M4_PAGE_TEXT']);
  assert.deepEqual(codes(reference.replace("placeholder=${this.msg['lista.search.placeholder']}", 'placeholder="Nome do produto"')), ['M4_PAGE_TEXT']);
  assert.deepEqual(codes(reference.replace("const pageMessages: { [key: string]: PageMessageType } = { 'pt-br': pageMessage_pt_br };", "const pageMessage_en: PageMessageType = pageMessage_pt_br;\nconst pageMessages: { [key: string]: PageMessageType } = { 'pt-br': pageMessage_pt_br, 'en': pageMessage_en };")), ['M4_PAGE_I18N']);
  assert.deepEqual(codes(reference.replace('    this.msg = pageMessages[this.getMessageKey(pageMessages)];\n', '')), ['M4_PAGE_I18N']);
});

// 14/10/2026: the catalogue key is the whole locale code, as agentAddLanguage writes it; two letters made pt-BR and
// pt-PT one catalogue.
test('i18n: one catalogue per locale code, keyed by the code; two regions of one language are two catalogues', () => {
  const map = "const pageMessages: { [key: string]: PageMessageType } = { 'pt-br': pageMessage_pt_br };";
  const twoRegions = reference.replace(map, "const pageMessage_pt_pt: PageMessageType = pageMessage_pt_br;\nconst pageMessages: { [key: string]: PageMessageType } = { 'pt-br': pageMessage_pt_br, 'pt-pt': pageMessage_pt_pt };");
  assert.notEqual(twoRegions, reference);
  const both = { ...target(), locales: ['pt-br', 'pt-pt'] };
  assert.deepEqual(gateM4PageSource(twoRegions, both).filter(item => item.code === 'M4_PAGE_I18N'), []);
  // one catalogue for both regions is refused
  assert.match(gateM4PageSource(reference, both).find(item => item.code === 'M4_PAGE_I18N')!.message, /Locale pt-pt needs const pageMessage_pt_pt, keyed 'pt-pt'/u);
  // the two-letter key of before is not the code agentAddLanguage and the runtime look up
  const twoLetters = reference.replace(map, "const pageMessages: { [key: string]: PageMessageType } = { 'pt': pageMessage_pt_br };");
  assert.match(gateM4PageSource(twoLetters, target()).find(item => item.code === 'M4_PAGE_I18N')!.message, /must key pageMessage_pt_br as 'pt-br'/u);
});

test('i18n: the names are the contract, not the exact declaration text (movimentacoes/desktop, 01/10)', () => {
  for (const variant of [
    reference.replace('  private msg: PageMessageType = pageMessage_pt_br;', '  private msg = pageMessage_pt_br;'),
    reference.replace('  private msg: PageMessageType = pageMessage_pt_br;', '  private msg: typeof pageMessage_pt_br = pageMessage_pt_br;'),
    reference.replace("const pageMessages: { [key: string]: PageMessageType } = { 'pt-br': pageMessage_pt_br };", "const pageMessages: Record<string, PageMessageType> = { 'pt-br': pageMessage_pt_br };"),
    reference.replace('    this.msg = pageMessages[this.getMessageKey(pageMessages)];\n    // scenes:', '    // resolve the language first\n    this.msg = pageMessages[this.getMessageKey(pageMessages)];\n    // scenes:'),
  ]) {
    assert.notEqual(variant, reference);
    assert.deepEqual(codes(variant), [], variant.slice(0, 0));
  }
  const missingMsg = reference.replace('  private msg: PageMessageType = pageMessage_pt_br;\n', '');
  assert.match(gateM4PageSource(missingMsg, target()).find(item => item.code === 'M4_PAGE_I18N')!.message, /private msg: PageMessageType = pageMessage_<default locale>/u);
});

test('i18n: the type and the map sit inside the block, where agentAddLanguage rewrites (tarefas, 20/10)', () => {
  const declarations = "type PageMessageType = typeof pageMessage_pt_br;\nconst pageMessages: { [key: string]: PageMessageType } = { 'pt-br': pageMessage_pt_br };\n";
  const outside = reference.replace(`${declarations}/// **collab_i18n_end**\n`, `/// **collab_i18n_end**\n${declarations}`);
  assert.notEqual(outside, reference);
  assert.deepEqual(codes(outside), ['M4_PAGE_I18N']);
  assert.match(gateM4PageSource(outside, target()).find(item => item.code === 'M4_PAGE_I18N')!.message, /type PageMessageType and const pageMessages must sit inside the catalogue block/u);
  const mapOnly = reference.replace(`const pageMessages: { [key: string]: PageMessageType } = { 'pt-br': pageMessage_pt_br };\n/// **collab_i18n_end**\n`, `/// **collab_i18n_end**\nconst pageMessages: { [key: string]: PageMessageType } = { 'pt-br': pageMessage_pt_br };\n`);
  assert.match(gateM4PageSource(mapOnly, target()).find(item => item.code === 'M4_PAGE_I18N')!.message, /^const pageMessages must sit inside/u);
});

test('colors only through design tokens with theme-free fallbacks', () => {
  assert.deepEqual(codes(reference.replace('bg-[var(--surface-bg,transparent)] p-4', 'bg-white p-4')), ['M4_PAGE_STYLE']);
  assert.deepEqual(codes(reference.replace('bg-[var(--surface-bg,transparent)] p-4', 'bg-[var(--surface-bg,#ffffff)] p-4')), ['M4_PAGE_STYLE', 'M4_PAGE_TOKEN']);
  assert.deepEqual(codes(reference.replace('bg-[var(--surface-bg,transparent)] p-4', 'bg-[var(--card-bg,transparent)] p-4')), ['M4_PAGE_TOKEN']);
  assert.deepEqual(codes(reference.replace('text-[var(--text-muted,currentColor)]">${this.msg[\'alertas.title\']}', 'text-gray-500 dark:text-gray-300">${this.msg[\'alertas.title\']}')), ['M4_PAGE_STYLE', 'M4_PAGE_STYLE'], 'palette and dark: are two issues');
});

// Scenes are decided by the page (Guilherme, 01/10/2026): the desktop reference has none, the mobile one has three.
const mobileReference = (JSON.parse(readFileSync(new URL('./fixtures/produtosMobile.json', import.meta.url), 'utf8')) as { source: string }).source;
const mobileTarget = (): M4PageTarget => ({ ...target(), device: 'mobile', page11: parseL2Page11(input.pages.produtos.mobile).definition });
const mobileCodes = (source: string) => gateM4PageSource(source, mobileTarget()).filter(item => item.severity === 'error').map(item => item.code).sort();

test('scenes: both references use scenes, desktop included (Guilherme, 01/10: no "linguiça" page)', () => {
  assert.deepEqual(gateM4PageSource(mobileReference, mobileTarget()), []);
  assert.ok(reference.includes('<Scene value="cadastro"') && reference.includes("this.setScenario('cadastro')"));
});

test('scenes: where a task form lives is a design choice; no check and no observation (05/10)', () => {
  const stacked = reference
    .replace('            <Scene value="cadastro" title=${this.msg[\'scene.cadastro\']} nav="back">${this.renderSceneCadastro()}</Scene>\n', '')
    .replace("          ${this.renderDetalheProduto()}\n        </section>\n      </div>`;", "          ${this.renderDetalheProduto()}\n        </section>\n        ${this.renderSceneCadastro()}\n      </div>`;");
  assert.notEqual(stacked, reference);
  assert.deepEqual(codes(stacked), []);
  assert.ok(!gateM4PageSource(stacked, target()).some(item => item.code === 'M4_PAGE_TASK_SCENE'));
});

test('scenes: a form in a primary section is the purpose of the page and may be the base scene (movimentacoes, 01/10)', () => {
  const movimentacoes: M4PageTarget = { ...target(), pageId: 'movimentacoes', device: 'mobile', page11: parseL2Page11(input.pages.movimentacoes.mobile).definition };
  assert.equal(movimentacoes.page11.sections[0].priority, 'primary');
  assert.ok(movimentacoes.page11.sections[0].organisms.includes('formularioMovimentacao'));
  const source = [
    'render() {',
    "  // scenes: register — registering is the purpose of the page; history — the history is consulted on demand",
    "  return html`<molecules--ml-scenary-102020 mode=\"scenary\" .value=${this.scenary || 'register'} @change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) this.setScenario(e.detail.value); }}>",
    "    <Scene value=\"register\" title=${this.msg['scene.register']}>${this.renderSceneRegister()}</Scene>",
    "    <Scene value=\"history\" title=${this.msg['scene.history']} nav=\"back\">${this.renderSceneHistory()}</Scene>",
    '  </molecules--ml-scenary-102020>`;',
    '}',
    'renderSceneRegister() {',
    "  return html`<section data-section-id=\"registroMovimentacao\"><div data-organism-id=\"formularioMovimentacao\"></div><div data-organism-id=\"acoesRegistro\"></div></section>`;",
    '}',
    'renderSceneHistory() {',
    "  return html`<section data-section-id=\"historicoMovimentacoes\"><div data-organism-id=\"historicoMovimentacoes\"></div></section>`;",
    '}',
  ].join('\n');
  const codesOf = gateM4PageSource(source, movimentacoes).map(item => item.code);
  assert.ok(!codesOf.includes('M4_PAGE_TASK_SCENE'), 'the primary form may be the base scene');
  // Scene order wins over section order once the page has scenes: history before register is fine too.
  const swapped = source.replace('<Scene value="register"', '<Scene value="tmp"').replace('<Scene value="history"', '<Scene value="register"').replace('<Scene value="tmp"', '<Scene value="history"');
  assert.ok(!gateM4PageSource(swapped, movimentacoes).some(item => item.code === 'M4_PAGE_SECTION'));
});

test('scenes: a page without a host needs no comment; the design answer records the decision', () => {
  const page11 = parseL2Page11(input.pages.produtos.desktop).definition;
  const reading: M4PageTarget = { ...target(), page11: { ...page11, organisms: Object.fromEntries(Object.entries(page11.organisms).map(([id, row]) => [id, row.kind === 'form' ? { ...row, kind: 'detail' } : row])) } };
  const scenary = (source: string) => gateM4PageSource(source, reading).filter(item => item.code.startsWith('M4_PAGE_SCENARY') || item.code === 'M4_PAGE_TASK_SCENE').map(item => item.code);
  assert.deepEqual(scenary('render() {\n    return 1;\n}'), []);
  assert.deepEqual(scenary('render() {\n    return html`<Scene value="a"></Scene>`;\n}'), ['M4_PAGE_SCENARY'], 'a <Scene> outside the host is still refused');
});

test('scenes: when used, the host must be imported and bound to the shared state (contract)', () => {
  assert.deepEqual(mobileCodes(mobileReference.replace("import '/_102020_/l2/molecules/ml-scenary.js';\n", '')), ['M4_PAGE_SCENARY']);
  assert.deepEqual(mobileCodes(mobileReference.replace(".value=${this.scenary || 'base'}", 'value="base"')), ['M4_PAGE_SCENARY']);
  assert.deepEqual(mobileCodes(mobileReference.replace('@change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) this.setScenario(e.detail.value); }}', '')), ['M4_PAGE_SCENARY']);
  // produtos 02/10: Tab out of ml-number-input (change on blur, bubbling) switched the scene back
  const unguarded = mobileReference.replace('{ if (e.target === e.currentTarget) this.setScenario(e.detail.value); }', 'this.setScenario(e.detail.value)');
  assert.notEqual(unguarded, mobileReference);
  const bubble = gateM4PageSource(unguarded, mobileTarget()).filter(item => item.code === 'M4_PAGE_SCENARY_BUBBLE');
  assert.ok(bubble.length === 1 && bubble[0].always === true);
  assert.deepEqual(mobileCodes(mobileReference.replace(/^\s*\/\/ scenes:.*\n/mu, '\n')), [], 'the comment is no longer required');
  const oneScene = mobileReference
    .replace('            <Scene value="detalhe" title=${this.msg[\'scene.detalhe\']} nav="back">${this.renderSceneDetalhe()}</Scene>\n', '')
    .replace('            <Scene value="cadastro" title=${this.msg[\'scene.cadastro\']} nav="back">${this.renderSceneCadastro()}</Scene>\n', '');
  assert.deepEqual(mobileCodes(oneScene), []);
  assert.deepEqual(advisories(oneScene, mobileTarget()), [], 'one scene is a design choice (05/10)');
  assert.deepEqual(mobileCodes(mobileReference.replace("title=${this.msg['scene.detalhe']}", 'title="Produto"')), ['M4_PAGE_TEXT']);
});

test('scenes: the default may follow the selection, and leaving the record view may clear it (d2_117 s2)', () => {
  const withSelection = mobileReference
    .replace(".value=${this.scenary || 'base'}", ".value=${this.scenary || (this.selectedProduto !== null ? 'detalhe' : 'base')}")
    .replace(
      '@change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) this.setScenario(e.detail.value); }}',
      "@change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) { this.setScenario(e.detail.value); if (e.detail.value === 'base') this.selectProduto(null); } }}",
    );
  assert.notEqual(withSelection, mobileReference);
  const codes = gateM4PageSource(withSelection, mobileTarget()).map(item => item.code);
  assert.ok(!codes.includes('M4_PAGE_SCENARY_CUSTOM'));
  assert.ok(!codes.includes('M4_PAGE_SCENARY'));
  assert.ok(!codes.includes('M4_PAGE_SCENARY_BUBBLE'));
});

test('scenes: with a host, reading this.scenary in a variable or in the .value expression passes (d2_408 s3, was d2_118 s1)', () => {
  const local = mobileReference.replace(/^(import .*\n)(?!import)/mu, "$1const inicial = (page: { scenary?: string }) => page.scenary;\n")
    .replace(/(\n\s*render\(\)\s*\{)/u, "$1\n    const view = this.scenary || (this.selectedLista !== null ? 'editar' : 'fechado');");
  assert.match(local, /const view = this\.scenary/u);
  assert.ok(!gateM4PageSource(local, mobileTarget()).some(item => item.code === 'M4_PAGE_SCENARY_CUSTOM'));
  const inside = mobileReference.replace(
    ".value=${this.scenary || 'base'}",
    ".value=${this.scenary || (this.selectedLista !== null ? 'editar' : 'fechado')} ?hidden=${this.scenary === 'x'} data-view=\"v-${this.scenary}\"",
  );
  assert.notEqual(inside, mobileReference);
  assert.ok(!gateM4PageSource(inside, mobileTarget()).some(item => item.code === 'M4_PAGE_SCENARY_CUSTOM'));
});

test('scenes: with a host, this.scenary deciding a piece of the drawing is still a hand-made switch (d2_408 s3)', () => {
  for (const piece of ["${this.scenary === 'x' ? html`<p>a</p>` : nothing}", "${this.items.map(() => html`<p>${this.scenary}</p>`)}", "<p>${this.renderView(this.scenary)}</p>"]) {
    const page = mobileReference.replace('</molecules--ml-scenary-102020>', `</molecules--ml-scenary-102020>\n${piece}`);
    assert.notEqual(page, mobileReference);
    assert.ok(gateM4PageSource(page, mobileTarget()).some(item => item.code === 'M4_PAGE_SCENARY_CUSTOM' && item.always), piece);
  }
});

test('scenes: the host guard is read in the whole handler, at any distance (d2_408 s3)', () => {
  const guarded = '@change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) this.setScenario(e.detail.value); }}';
  const ask = `if (e.detail.value === 'base' && !window.confirm('${'x'.repeat(300)}')) { return; }`;
  const codes = (handler: string) => {
    const page = mobileReference.replace(guarded, `@change=\${(e: CustomEvent<{ value: string }>) => { ${handler} }}`);
    assert.notEqual(page, mobileReference);
    return gateM4PageSource(page, mobileTarget()).map(item => item.code).filter(code => code.startsWith('M4_PAGE_SCENARY'));
  };
  const set = 'this.setScenario(e.detail.value);';
  assert.deepEqual(codes(`if (e.target === e.currentTarget) { ${ask} ${set} }`), []);
  assert.deepEqual(codes(`if (e.target !== e.currentTarget) return; ${ask} ${set}`), []);
  assert.deepEqual(codes(`if (e.target !== e.currentTarget) { return; } ${set}`), []);
  assert.deepEqual(codes(`e.target === e.currentTarget && ${set}`), []);
  const refused = ['M4_PAGE_SCENARY_BUBBLE'];
  assert.deepEqual(codes(`${ask} ${set}`), refused);
  assert.deepEqual(codes(`if (e.target === e.currentTarget) { ${ask} } ${set}`), refused);
  assert.deepEqual(codes(`if (e.target !== e.currentTarget && x) return; ${set}`), refused);
  assert.deepEqual(codes(`if (e.target !== ev.currentTarget) return; ${set}`), refused);
  assert.deepEqual(codes(`${set} if (e.target !== e.currentTarget) return;`), refused);
});

test('scenes: the host guard may name its parameter freely and keep other statements (d2_118, tarefas desktop listas)', () => {
  const named = mobileReference.replace(
    '@change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) this.setScenario(e.detail.value); }}',
    "@change=${(event: CustomEvent<{ value: string }>) => {\n  if (event.target === event.currentTarget) {\n    this.setScenario(event.detail.value);\n    if (event.detail.value === 'base') this.selectProduto(null);\n  }\n}}",
  );
  assert.notEqual(named, mobileReference);
  assert.ok(!gateM4PageSource(named, mobileTarget()).some(item => item.code === 'M4_PAGE_SCENARY_BUBBLE'));
  const mixed = named.replace('event.target === event.currentTarget', 'event.target === e.currentTarget');
  assert.ok(gateM4PageSource(mixed, mobileTarget()).some(item => item.code === 'M4_PAGE_SCENARY_BUBBLE'));
});

test('views switch only through ml-scenary: hand-made switching is refused even with the gate off (02/10)', () => {
  // the Studio answer of 02/10: views rendered by a condition on this.scenary, without the host
  const handMade = reference.replace(
    /<molecules--ml-scenary-102020[\s\S]*?<\/molecules--ml-scenary-102020>/u,
    "${this.scenary === 'cadastro' ? this.renderSceneCadastro() : this.renderSceneBase()}",
  );
  assert.notEqual(handMade, reference);
  const issues = gateM4PageSource(handMade, target()).filter(item => item.code === 'M4_PAGE_SCENARY_CUSTOM');
  assert.ok(issues.length >= 1 && issues.every(item => item.always === true && item.severity === 'error'));
  assert.match(issues[0].message, /Views switch only through <molecules--ml-scenary-102020>/u);
  // reading the scene state for the host value is the one allowed read
  assert.ok(!gateM4PageSource(reference, target()).some(item => item.code === 'M4_PAGE_SCENARY_CUSTOM'));
});

test('any is refused even with the gate off', () => {
  // the Studio answer of 02/10: `(produto: any) => produto?.name` over ProdutoLoad rendered "—" in every cell
  const withAny = reference.replace(/^(import .*\n)(?!import)/mu, "$1const productName = (produto: any) => produto?.name ?? '';\nconst rowOf = (value: unknown) => value as any;\n");
  assert.notEqual(withAny, reference);
  const issues = gateM4PageSource(withAny, target()).filter(item => item.code === 'M4_PAGE_ANY');
  assert.equal(issues.length, 1);
  assert.ok(issues[0].always === true && issues[0].severity === 'error');
  assert.match(issues[0].message, /\(2×\)/u);
  assert.ok(!gateM4PageSource(reference, target()).some(item => item.code === 'M4_PAGE_ANY'));
});

test('template helpers: nested expressions are removed at any depth', () => {
  assert.equal(withoutExpressions('<p>${a ? html`<b>${x}</b>` : nothing}</p>'), '<p> </p>');
  assert.equal(htmlTemplates('const t = html`<a>${html`<b>z</b>`}</a>`;').length, 2);
});

// agendaClinica/consultas (08–09/10/2026): @search on ml-combobox (it emits input) and @input on
// ml-select-one-autocomplete (it stops the native input) compiled and did nothing, and the lists never loaded.
const molecule = (path: string) => readFileSync(new URL(`../../../../../mls-102040/l2/molecules/${path}.ts`, import.meta.url), 'utf8');

test('the events of a molecule are read from its code: literal CustomEvent names, and helper names when the name is a variable', () => {
  assert.deepEqual(m4MoleculeEvents(molecule('groupselectone/ml-combobox')), ['blur', 'change', 'focus', 'input']);
  assert.deepEqual(m4MoleculeEvents(molecule('groupselectone/ml-select-one-autocomplete')), ['blur', 'change', 'focus']);
  assert.deepEqual(m4MoleculeEvents("this.dispatchEvent(\n  new CustomEvent('row-click', { detail })\n); this.dispatchEvent(new Event('close'));"), ['close', 'row-click']);
  // `new CustomEvent(name, …)` behind a helper: the helper's literal arguments count, so a real event is never refused
  assert.deepEqual(m4MoleculeEvents("private emitRowEvent(name: string) { this.dispatchEvent(new CustomEvent(name, {})); }\nthis.emitRowEvent('save'); this.emitRowEvent('cancel');"), ['cancel', 'save']);
  assert.deepEqual(m4MoleculeEvents('export class Card {}'), []);
});

test('bound events are read from the opening tag only, past the ${…} expressions and quoted values in it', () => {
  const code = "html`<groupselectone--ml-combobox placeholder=\"a > b\" @input=${(e) => { if (a > b) this.x(); }} .items=${list.map(i => html`<Item @click=${() => 1}>x</Item>`)} @change=${this.y}><Label>@fake=${1}</Label></groupselectone--ml-combobox>`";
  assert.deepEqual(m4BoundEvents(code, 'groupselectone--ml-combobox'), ['input', 'change']);
  assert.deepEqual(m4BoundEvents(code, 'groupselectone--ml-select'), [], 'a tag that is only a prefix of another is not matched');
});

test('a listener for an event the molecule never dispatches is refused, even with the gate off; a subset of its events is fine', () => {
  const at = (events: Record<string, string[]>) => ({ ...target(), moleculeEvents: events });
  const unknown = (source: string, events: Record<string, string[]>) => gateM4PageSource(source, at(events)).filter(item => item.code === 'M4_PAGE_EVENT_UNKNOWN');
  const grid = { 'groupviewdata--ml-card-grid': ['row-click', 'selection-change'] };
  assert.deepEqual(unknown(reference, grid), [], 'listening to row-click only, not selection-change, passes');
  const search = reference.replace('<groupviewdata--ml-card-grid', '<groupviewdata--ml-card-grid @search=${() => this.carregarMais()}');
  assert.notEqual(search, reference);
  const refused = unknown(search, grid);
  assert.equal(refused.length, 1);
  assert.equal(refused[0].always, true);
  assert.match(refused[0].message, /<groupviewdata--ml-card-grid> never dispatches "search".*"row-click", "selection-change"/u);
  // native events bubble out of any molecule; a molecule absent from the map (source unread) is not checked
  assert.deepEqual(unknown(reference.replace('<groupviewdata--ml-card-grid', '<groupviewdata--ml-card-grid @click=${() => 1}'), grid), []);
  assert.deepEqual(unknown(search, {}), []);
  // input is a value event: it counts only when the molecule dispatches it (the autocomplete stops the native one)
  assert.equal(unknown(reference.replace('<groupviewdata--ml-card-grid', '<groupviewdata--ml-card-grid @input=${() => 1}'), grid).length, 1);
});

// agendaClinica/consultas (09/10/2026): the scheduling journey needed the patient and professional searches, and no
// control of the page called them, so both lists stayed empty. Since 13/10/2026 the defs have no functions: the
// requests themselves are what the page must start.
test('a request only the page can start must be called by the page; onLoad, the shared\'s own calls and intents are exempt', () => {
  const shared = {
    requests: {
      carregar: { kind: 'qry', trigger: 'onLoad', returns: ['agenda'] },
      buscar: { kind: 'qry', trigger: 'buscar', returns: ['pacientes'] },
      detalhar: { kind: 'qry', trigger: 'detalhar', returns: ['consulta'] },
      agendar: { kind: 'cmd', trigger: 'agendar', returns: ['consulta'], writes: 'Consulta.create' },
      exportar: { kind: 'qry', trigger: 'exportar', returns: ['arquivo'] },
    },
    states: {
      agenda: { source: 'carregar.agenda', description: '', organisms: ['agendaDia'] },
      pacientes: { source: 'buscar.pacientes', description: '', organisms: ['buscaPaciente'] },
      consulta: { source: 'detalhar.consulta', description: '', organisms: ['detalheConsulta'] },
    },
    journeys: [
      { step: 'agendar/localizarPaciente', organisms: ['buscaPaciente'] },
      { step: 'agendar/conferir', organisms: ['buscaPaciente', 'detalheConsulta'] },
    ],
  };
  const sharedSource = 'public selecionar(id: string): void { void this.detalhar(id); }';
  const collided = { ...shared, states: { ...shared.states, buscar: shared.states.pacientes } };
  assert.deepEqual(m4PageOnlyRequests(collided, sharedSource, ['f_buscar', 'agendar']).map(item => item.fn), ['exportar'], 'the colliding request is the method f_buscar');
  assert.deepEqual(m4PageOnlyRequests(shared, sharedSource, ['agendar']), [
    { fn: 'buscar', steps: ['agendar/localizarPaciente', 'agendar/conferir'] },
    { fn: 'exportar', steps: [] },
  ], 'carregar is onLoad, detalhar is called by the shared, agendar is an intent (M4_PAGE_INTENT)');

  const at = { ...target(), pageOnlyRequests: m4PageOnlyRequests(shared, sharedSource, ['agendar']) };
  const uncalled = (source: string) => gateM4PageSource(source, at).filter(item => item.code === 'M4_PAGE_REQUEST_UNCALLED');
  const refused = uncalled(reference);
  assert.deepEqual(refused.map(item => item.always), [true, true]);
  assert.match(refused[0].message, /^Nothing calls buscar: .*this\.buscar\(…\)\. The journey steps "agendar\/localizarPaciente", "agendar\/conferir" need it\./u);
  assert.match(refused[1].message, /^Nothing calls exportar: .*this\.exportar\(…\)\. Wire it/u);
  const wired = reference.replace('</main>', '<input @input=${() => this.buscar()}><button @click=${() => this.exportar()}></button></main>');
  assert.notEqual(wired, reference);
  assert.deepEqual(uncalled(wired), []);
});

// 14/10/2026: the shell swaps `--page11--` for `--page21--` (and `/page11/` for `/page21/`) to show a UX variant.
test('a variant page lives in its own folder and its tag differs only by the page folder', () => {
  assert.equal(m4PageTag(102047, 'reembolsoDespesas', 'desktop', 'minhas_despesas'), 'reembolso-despesas--web--desktop--page11--minhas_despesas-102047');
  assert.equal(m4PageTag(102047, 'reembolsoDespesas', 'desktop', 'minhas_despesas', 'page21'), 'reembolso-despesas--web--desktop--page21--minhas_despesas-102047');
  assert.equal(m4PagePath({ project: 102047, module: 'reembolsoDespesas', device: 'mobile', pageId: 'inicio', genome: 'page21' }), '_102047_/l2/reembolsoDespesas/web/mobile/page21/inicio.ts');
  assert.equal(m4PageClassName('reembolsoDespesas', 'mobile', 'inicio', 'page21'), 'ReembolsoDespesasMobilePage21InicioPage');
  assert.equal(m4PageClassName('reembolsoDespesas', 'mobile', 'inicio'), 'ReembolsoDespesasMobilePage11InicioPage', 'page11 keeps its class name');
});

// reembolsoDespesas/despesas_aprovadas page31 desktop (14/10/2026): the payment date never reached the draft.
test('a molecule handler that throws away its own event is refused; the harmless guards and the host guard pass', () => {
  const field = (handler: string) => `<groupenterdate--ml-date-picker .value=\${x} @change=\${${handler}}><Label>\${y}</Label></groupenterdate--ml-date-picker>`;
  const dropped = field('(e: CustomEvent<{ value: string | null }>) => {\n  if (e.target === e.currentTarget) return;\n  this.setRegistrarPagamentoDraft({ details: { dataPagamento: e.detail.value } });\n}');
  assert.deepEqual(m4OwnEventDrops(dropped).map(item => `${item.tag} ${item.event}`), ['groupenterdate--ml-date-picker change']);
  assert.equal(m4OwnEventDrops(field('(e) => { if (e.target !== e.currentTarget) { this.setDraft(e.detail.value); } }')).length, 1, 'acting only on bubbled events');
  for (const harmless of [
    '(e) => this.setDraft(e.detail.value)',
    '(e) => { if (e.target !== e.currentTarget) return; this.setDraft(e.detail.value); }',
    '(e) => { if (e.target === e.currentTarget) this.setDraft(e.detail.value); }',
    '(ev: Event) => { if (ev.target !== ev.currentTarget) { ev.stopPropagation(); return; } this.setDraft(1); }',
  ]) assert.deepEqual(m4OwnEventDrops(field(harmless)), [], harmless);
  // the scene host keeps its guard
  assert.deepEqual(m4OwnEventDrops('<molecules--ml-scenary-102020 .value=${v} @change=${(e) => { if (e.target === e.currentTarget) return; }}></molecules--ml-scenary-102020>'), []);
  // the gate refuses it even while the rest of the gate is off
  const page = reference.replace('</main>', `${dropped}</main>`);
  assert.notEqual(page, reference);
  const issue = gateM4PageSource(page, target()).find(item => item.code === 'M4_PAGE_OWN_EVENT_DROPPED');
  assert.ok(issue && issue.always);
  assert.match(issue.message, /use e\.detail directly/u);
});

test('readonly before : = or ? is the property name; readonly before another name stays a modifier', () => {
  assert.deepEqual(
    m4MoleculeProperties('@propertyDataSource({ type: Boolean }) readonly: boolean = false;'),
    ['readonly'],
  );
  assert.deepEqual(m4MoleculeProperties('@property() readonly foo = 1;'), ['foo']);
  const enter = molecule('groupentertext/ml-enter-text');
  assert.deepEqual(m4MoleculeProperties(enter), [
    'value', 'error', 'name', 'placeholder', 'maxLength', 'minLength', 'rows', 'autocomplete',
    'inputType', 'mask', 'isEditing', 'disabled', 'readonly', 'required', 'loading',
  ]);
});

test('M4_DOM_PROPERTIES matches HTMLElement, Element and Node in lib.dom.d.ts', () => {
  const lib = readFileSync(new URL('../../../../../node_modules/typescript/lib/lib.dom.d.ts', import.meta.url), 'utf8');
  assert.deepEqual(m4DomProperties(lib), [...M4_DOM_PROPERTIES]);
});

test('`return this.setX(…)` after the own-event check still does the work and passes (mobile page21, 14/10/2026)', () => {
  const field = '<groupenterdate--ml-date-shortcut-picker @change=${(e: CustomEvent<{ value: string | null }>) => { if (e.target === e.currentTarget) return this.setDraft(e.detail.value); }}></groupenterdate--ml-date-shortcut-picker>';
  assert.deepEqual(m4OwnEventDrops(field), []);
  assert.equal(m4OwnEventDrops(field.replace('return this.setDraft(e.detail.value);', '{ return; }')).length, 1);
});

test('d2_125: shorthand or spread `detail` is keys not read; no detail is an empty list', () => {
  const scenary = readFileSync(new URL('../../../molecules/ml-scenary.ts', import.meta.url), 'utf8');
  assert.match(m4MoleculeSurfaceLine('molecules--ml-scenary-102020', scenary), /\bchange \{keys not read\}/u);
  assert.deepEqual(m4MoleculeDetailEvents("new CustomEvent('x', { bubbles: true })"), [{ name: 'x', keys: [] }]);
  assert.deepEqual(m4MoleculeDetailEvents("new CustomEvent('x', { detail: { field, value } })"), [{ name: 'x', keys: ['field', 'value'] }]);
});

test('a molecule the user swapped to in the Studio (defs history) is allowed and serves the entry', () => {
  // TASK-102020-defs-edit-history: groupviewdata--ml-card-grid → ml-calendar-view on the whole page.
  const swap: DefsHistoryEntry = { kind: 'molecule', organism: null, target: 'groupviewdata--ml-card-grid', at: '2026-10-28T00:00:00Z', from: 'groupviewdata--ml-card-grid', to: 'groupviewdata--ml-calendar-view', scope: 'all' };
  const swapped = reference
    .replaceAll('groupviewdata--ml-card-grid', 'groupviewdata--ml-calendar-view')
    .replace("'/_102040_/l2/molecules/groupviewdata/ml-card-grid.js'", "'/_102040_/l2/molecules/groupviewdata/ml-calendar-view.js'");
  const withHistory = { ...target(), history: [swap] };
  assert.deepEqual(gateM4PageSource(swapped, withHistory).map(item => item.code), []);
  assert.deepEqual(codes(swapped).sort(), ['M4_PAGE_IMPORT', 'M4_PAGE_MOLECULE'], 'without the history the same page is outside its list');
  assert.ok(m4PageMoleculeTags(target().page11, [swap]).includes('groupviewdata--ml-calendar-view'));
});

test('history entries of an organism that left the page11, or of a molecule out of the catalog, are dropped with the reason', () => {
  const page11 = target().page11;
  const organism = Object.keys(page11.organisms)[0];
  const at = '2026-10-28T00:00:00Z';
  const keep: DefsHistoryEntry = { kind: 'class', organism, target: 'div', at, from: 'p-2', to: 'p-4', attribute: 'class' };
  const page: DefsHistoryEntry = { kind: 'text', organism: null, target: 'title', at, from: 'A', to: 'B', attribute: null, lang: 'pt-br' };
  const gone: DefsHistoryEntry = { kind: 'class', organism: 'naoExisteMais', target: 'div', at, from: 'a', to: 'b', attribute: 'class' };
  const unknown: DefsHistoryEntry = { kind: 'molecule', organism, target: 'x', at, from: 'groupviewdata--ml-card-grid', to: 'groupviewdata--ml-nao-existe', scope: 'one' };
  const result = m4PageHistory(page11, [keep, gone, page, unknown], tag => tag !== 'groupviewdata--ml-nao-existe');
  assert.deepEqual(result.kept, [keep, page]);
  assert.deepEqual(result.dropped.map(item => item.reason), ['organism naoExisteMais is not in the page11', 'molecule groupviewdata--ml-nao-existe is not in the catalog']);
});

test('requiredMissing with two or more form fields warns when the page never reads stateKeys', () => {
  const page = 'class Page { render() { return html``; } }';
  const unread = (sharedSource: string, device: 'desktop' | 'mobile' = 'desktop') => gateM4PageSource(page, { ...target(), device, sharedSource }).filter(item => item.code === 'M4_PAGE_REQUIRED_KEYS_UNREAD');
  const agentConfiguration = `
    public async saveAgentConfiguration(): Promise<void> {
      const missing: string[] = [];
      if (agentId === null) missing.push('agentId');
      if (draft.name === null || draft.name.trim() === '') missing.push('name');
      if (draft.isOn === null) missing.push('isOn');
      this.publish('saveAgentConfigurationError', { code: 'client.requiredMissing', message: '', details: { stateKeys: missing } });
    }`;
  for (const device of ['desktop', 'mobile'] as const) {
    const issues = unread(agentConfiguration, device);
    assert.equal(issues.length, 1);
    assert.equal(issues[0].severity, 'advisory');
    assert.match(issues[0].message, /Command saveAgentConfiguration asks for 2 fields; name the missing ones by the form labels, reading error\.details\.stateKeys \(name, isOn\)\./u);
  }
  const agentBehavior = `
    public async sendChange(): Promise<void> {
      const missing: string[] = [];
      if (draft.changeRequest === null) missing.push('agentBehaviorDraft.changeRequest');
      this.publish('sendChangeError', { code: 'client.requiredMissing', message: '', details: { stateKeys: missing } });
    }`;
  const myConduct = `
    public async saveMyConduct(): Promise<void> {
      const missing: string[] = [];
      if (agentId === null) missing.push('agentId');
      if (conduct === null) missing.push('conduct');
      if (changeRequest === null) missing.push('saveMyConductDraft.changeRequest');
      this.publish('saveMyConductError', { code: 'client.requiredMissing', message: '', details: { stateKeys: missing } });
    }`;
  assert.deepEqual(unread(agentBehavior), []);
  assert.deepEqual(unread(myConduct), []);
  const solicitacoes = `
    private requiredMissing(stateKeys: string[]): ErrorState {
      return { code: 'client.requiredMissing', message: '', details: { stateKeys } };
    }
    public async criarSolicitacao(): Promise<void> {
      const missing: string[] = [];
      if (produtoId === null) missing.push('criarSolicitacaoDraft.produtoId');
      if (quantidade === null) missing.push('criarSolicitacaoDraft.quantidade');
      if (justificativa === null) missing.push('criarSolicitacaoDraft.justificativa');
      if (dataNecessidade === null) missing.push('criarSolicitacaoDraft.dataNecessidade');
      this.publish('criarSolicitacaoError', this.requiredMissing(missing));
    }`;
  const created = unread(solicitacoes);
  assert.equal(created.length, 1);
  assert.equal(created[0].severity, 'advisory');
  assert.match(created[0].message, /Command criarSolicitacao asks for 3 fields[\s\S]*\(criarSolicitacaoDraft\.quantidade, criarSolicitacaoDraft\.justificativa, criarSolicitacaoDraft\.dataNecessidade\)\./u);
  const minhasTarefas = `
    private requiredMissing(id: CommandId, stateKeys: string[]): void {
      this.publish(COMMAND_ERROR_MEMBER[id], { code: 'client.requiredMissing', message: '', details: { stateKeys } });
    }
    public async cmdSalvarAlteracoes(): Promise<void> {
      const missing: string[] = [];
      if (draft.title === null) missing.push('salvarDraft.title');
      if (draft.detail === null) missing.push('salvarDraft.detail');
      this.requiredMissing('cmdSalvarAlteracoes', missing);
    }`;
  const readsKeys = `${page}\nconst keys = (error.details as { stateKeys?: unknown }).stateKeys;`;
  assert.deepEqual(gateM4PageSource(readsKeys, { ...target(), sharedSource: minhasTarefas }).filter(item => item.code === 'M4_PAGE_REQUIRED_KEYS_UNREAD'), []);
  const noMissing = `public async load(): Promise<void> { this.publish('loadError', { code: 'client.unexpected', message: '' }); }`;
  assert.deepEqual(unread(noMissing), []);
});

// Copies pinned from git, not the live trees: mls-102047@9e8b640a and mls-102039@812e46e.
const POSITION = 'the catalogue block must come before the page class (@customElement)';
const savedPage = (name: string) => readFileSync(new URL(`./fixtures/i18nPosition/${name}`, import.meta.url), 'utf8');
const position = (source: string) => gateM4PageSource(source, target()).some(item => item.message === POSITION);

test('i18n: a catalogue after the class is refused; one already before it, or a file with no markers, is not', () => {
  assert.equal(position(savedPage('agent_behavior.desktop.txt')), true);
  assert.equal(position(savedPage('agenda_diaria.mobile.txt')), true);
  assert.equal(position(savedPage('agent_behavior.mobile.txt')), false);
  assert.equal(position(savedPage('atendenteCatalogue.desktop.txt')), false);
  const bare = reference.replace(/\/\/\/ \*\*collab_i18n_start\*\*[\s\S]*?\/\/\/ \*\*collab_i18n_end\*\*\n/u, '');
  assert.notEqual(bare, reference);
  assert.match(gateM4PageSource(bare, target()).find(item => item.code === 'M4_PAGE_I18N')!.message, /The catalogue must sit between \/\/\/ \*\*collab_i18n_start\*\*/u);
  assert.equal(position(bare), false);
});

const field = (name: string) => ({ name, type: 'string', optional: false, readonly: false });
const withFields = (names: string[]): L2ContractDefinition => ({
  contractsInterface: 'AgentsContracts',
  projections: [{ name: 'Item', body: '', fields: names.map(field) }],
  routes: [],
});
const nav = (method: string, param: string): M4Navigation => ({ method, organism: 'list', to: 'record', targetParams: [param], requiredIdParams: [param] });

test('a list navigation passes the contract id, not the display name (calls copied from mls-102047@9e8b640a agents.ts)', () => {
  const contract = withFields(['agentId', 'draftId', 'name']);
  const recorded = [
    'this.openDraftReview(item.name)',
    'this.openAgentOverview(agent.name)',
    'this.openAgentActivity(agent.name)',
    'this.openDraftFromHistory(request.name)',
    'this.openMyConduct(agent.name)',
  ].join('\n');
  const navigations = ['openDraftReview', 'openAgentOverview', 'openAgentActivity', 'openDraftFromHistory', 'openMyConduct'].map(method => nav(method, method.startsWith('openDraft') || method === 'openDraftFromHistory' ? 'draftId' : 'agentId'));
  const issues = m4PageNavIdIssues(recorded, navigations, contract);
  assert.equal(issues.length, 5);
  assert.match(issues.find(item => item.message.startsWith('openAgentOverview'))!.message, /openAgentOverview is called with agent\.name; carry agentId \(the contract field\), not name/);
  assert.match(issues.find(item => item.message.startsWith('openDraftReview'))!.message, /carry draftId \(the contract field\), not name/);
  assert.deepEqual(m4PageNavIdIssues('this.openAgentOverview(agent.agentId)\nthis.openDraftReview(item.draftId)', navigations, contract), []);
  assert.deepEqual(m4PageNavIdIssues('this.openAgentOverview(agent.name)', [nav('openAgentOverview', 'agentId')], withFields(['name'])), [], 'no id field on the contract: the call is not refused');
  assert.deepEqual(m4PageNavIdIssues('this.openAgentOverview()\nthis.openAgentOverview(String(agent.name))\nthis.openAgentOverview(selected)', [nav('openAgentOverview', 'agentId')], contract), []);
  assert.equal(m4PageNavIdIssues('this.openAgentOverview(title)', [nav('openAgentOverview', 'agentId')], contract)[0].message.includes('title'), true);
});

// Copies pinned from git, not the live tree: mls-102047@9e8b640a. The catalogue is fixtures/connectionCalls/cm.ts (mls-102034@0fdb175).
const connectionPage = (name: string) => readFileSync(new URL(`./fixtures/connectionCalls/${name}`, import.meta.url), 'utf8');
const REFUSED_STATE = "cm.simulateAgent can answer refused; the page must handle code 'refused' as its own state";

test('a recorded page that calls simulateAgent must cite code \'refused\'; citing it passes; no refusing call leaves the page unchanged (d2_200)', () => {
  const desktop = connectionPage('web/desktop/page11/agent_simulation.ts');
  const mobile = connectionPage('web/mobile/page11/agent_simulation.ts');
  const draft = connectionPage('web/desktop/page11/draft_review.ts');
  const draftMobile = connectionPage('web/mobile/page11/draft_review.ts');
  for (const source of [desktop, mobile, draft, draftMobile]) {
    assert.deepEqual(m4PageConnectionRefusedIssues(source, ['cm.simulateAgent']).map(item => item.message), [REFUSED_STATE]);
  }
  const cited = `${desktop}\nif (error.code === 'refused') return this.msg['state.refused'];\n`;
  assert.deepEqual(m4PageConnectionRefusedIssues(cited, ['cm.simulateAgent']), []);
  const plain = target();
  assert.deepEqual(gateM4PageSource(desktop, plain), gateM4PageSource(desktop, { ...plain, refusingConnections: [] }));
  assert.equal(gateM4PageSource(desktop, { ...plain, refusingConnections: ['cm.simulateAgent'] }).some(item => item.message === REFUSED_STATE), true);
  assert.equal(gateM4PageSource(cited, { ...plain, refusingConnections: ['cm.simulateAgent'] }).some(item => item.code === 'M4_PAGE_CONNECTION_REFUSED'), false);
});

test('bench: recorded pages of 102047, 102039 and 102056, catalogue 0fdb175 — only a call whose description says refused is refused (d2_200)', () => {
  const show = (repo: string, rev: string, path: string) => execFileSync('git', ['-C', repo, 'show', `${rev}:${path}`], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  const catalogRev = '0fdb175921d2ea49eef92c8278d62e51bd5dbdba';
  const catalogRepo = '/Volumes/WagnerSSD1/collab/mls-base/mls-102034';
  const benches = [
    ['/Volumes/WagnerSSD1/collab/mls-base/mls-102047', '9e8b640a'],
    ['/Volumes/WagnerSSD1/collab/mls-base/mls-102039', '812e46e94daa744191f42b9984db518ff61a682a'],
    ['/Volumes/WagnerSSD1/collab/mls-base/mls-102056', '4c0b77f5ce4e0d94642a83492243f6e2d3a08f34'],
  ] as const;
  const catalogs = new Map<string, string | null>();
  const catalogOf = (connectionId: string): string | null => {
    if (catalogs.has(connectionId)) return catalogs.get(connectionId) ?? null;
    let text: string | null = null;
    try { text = show(catalogRepo, catalogRev, `l2/shared/contracts/connections/${connectionId}.ts`); } catch { text = null; }
    catalogs.set(connectionId, text);
    return text;
  };
  const refused: string[] = [];
  const falses: string[] = [];
  for (const [repo, rev] of benches) {
    const files = execFileSync('git', ['-C', repo, 'ls-tree', '-r', '--name-only', rev], { encoding: 'utf8' }).split('\n').filter(path => /\/web\/(?:desktop|mobile)\/page11\/[^/]+\.ts$/u.test(path) && !path.endsWith('.defs.ts'));
    for (const path of files) {
      const source = show(repo, rev, path);
      const sharedPath = path.replace(/\/(?:desktop|mobile)\/page11\/([^/]+)\.ts$/u, '/shared/$1.defs.ts');
      const moduleId = path.split('/')[1] ?? '';
      let integration: string | null = null;
      try { integration = show(repo, rev, `l4/${moduleId}/integration.defs.ts`); } catch { integration = null; }
      let steps: string[] = [];
      try { steps = m4ServedJourneySteps(parseL2Shared(show(repo, rev, sharedPath)).definition.journeys); } catch { steps = []; }
      const calls = m4ConnectionCalls(moduleId, steps, integration, new Map());
      const withCatalogs = m4ConnectionCalls(moduleId, steps, integration, new Map(calls.map(call => [call.id.split('.')[0], catalogOf(call.id.split('.')[0])])));
      const refusing = m4RefusingConnections(withCatalogs);
      const issues = m4PageConnectionRefusedIssues(source, refusing.length ? refusing : undefined);
      if (!issues.length) continue;
      refused.push(`${repo.split('/').pop()}:${path} [${refusing.join(', ')}]`);
      if (!refusing.length) falses.push(path);
    }
  }
  assert.deepEqual(falses, []);
  assert.deepEqual(refused.sort(), [
    'mls-102047:l2/agents/web/desktop/page11/agent_simulation.ts [cm.simulateAgent]',
    'mls-102047:l2/agents/web/desktop/page11/draft_review.ts [cm.simulateAgent]',
    'mls-102047:l2/agents/web/mobile/page11/agent_simulation.ts [cm.simulateAgent]',
    'mls-102047:l2/agents/web/mobile/page11/draft_review.ts [cm.simulateAgent]',
  ]);
});

// d2_291 (06/12/2026): a plain state a command requires and only the person fills (entry param or command input, feeding a
// form organism) must be set by the page; the input is only the `missing` list of the shared. Fixtures copied from 102047.
interface RequiredFixture { module: string; pageId: string; sharedSource: string; sharedDefs: string; page11: Record<'desktop' | 'mobile', string>; page: Record<'desktop' | 'mobile', string>; expect: Record<string, string> }
const requiredFixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/d2_291/${name}.json`, import.meta.url), 'utf8')) as RequiredFixture;
function requiredTarget(fixture: RequiredFixture, device: 'desktop' | 'mobile'): M4PageTarget {
  return {
    project: 102047, module: fixture.module, pageId: fixture.pageId, device,
    page11: parseL2Page11(fixture.page11[device]).definition,
    sharedClassName: 'X', locales: ['pt-br'], tokens: TOKENS,
    sharedSource: fixture.sharedSource, sharedDefs: parseL2Shared(fixture.sharedDefs).definition,
  };
}
const unset = (source: string, at: M4PageTarget) => gateM4PageSource(source, at).filter(item => item.code === 'M4_PAGE_REQUIRED_INPUT_UNSET');

test('a required plain state the page never sets is refused; a control that calls its setter passes (d2_291)', () => {
  const fixture = requiredFixture('requiredInputUnset');
  for (const device of ['desktop', 'mobile'] as const) {
    const at = requiredTarget(fixture, device);
    const inputs = m4PageRequiredInputs(at);
    assert.deepEqual(inputs.map(item => `${item.command} ${item.state} ${item.organisms.join(',')}`), [`${fixture.expect.command} ${fixture.expect.state} ${fixture.expect.organism}`], `${device}: the draft keys follow the existing path; only the plain state counts`);
    const refused = unset(fixture.page[device], at);
    assert.deepEqual(refused.map(item => [item.severity, item.always]), [['error', true]], device);
    const setter = inputs[0].setters[0];
    assert.ok(refused[0].message.startsWith(`Command ${fixture.expect.command} requires ${fixture.expect.state}, but the page never sets it: give the form ${fixture.expect.organism} a control that calls this.${setter}(…) with the value the person picks, as its JSDoc in the shared declaration describes. The form has molecules the page does not render: <${fixture.expect.controlTag}> (`), refused[0].message);
    const control = `<${fixture.expect.controlTag} .value=\${this.${fixture.expect.state}} @change=\${(e: CustomEvent<{ value: string | null }>) => this.${setter}(e.detail.value)}></${fixture.expect.controlTag}>\n`;
    const wired = fixture.page[device].replace(fixture.expect.insertBefore, `${control}${fixture.expect.insertBefore}`);
    assert.notEqual(wired, fixture.page[device], device);
    assert.deepEqual(unset(wired, at), [], `${device}: the combobox sets the state`);
    const reset = fixture.page[device].replace(fixture.expect.insertBefore, `<button @click=\${() => this.${setter}(null)}></button>\n${fixture.expect.insertBefore}`);
    assert.equal(unset(reset, at).length, 1, `${device}: a reset to null does not set it`);
    const noDefs = { ...at, sharedDefs: undefined };
    assert.deepEqual(unset(fixture.page[device], noDefs), [], 'without the shared defs the check is skipped');
    assert.deepEqual(noSetter(fixture.page[device], at), [], `${device}: with a setter there is no advisory`);
  }
});

const noSetter = (source: string, at: M4PageTarget) => gateM4PageSource(source, at).filter(item => item.code === 'M4_PAGE_REQUIRED_INPUT_NO_SETTER');

test('a required plain state with no public setter in the shared is an advisory, never an error (d2_291 s2b)', () => {
  const fixture = requiredFixture('requiredInputUnset');
  for (const device of ['desktop', 'mobile'] as const) {
    const at = requiredTarget(fixture, device);
    const setters = m4PageRequiredInputs(at)[0].setters;
    assert.ok(setters.length > 0, device);
    // Every setter declaration (with or without `public`) becomes private; the calls `this.<setter>(` stay.
    const sharedSource = setters.reduce((source, name) => source.replace(new RegExp(`(^|\\n)([ \\t]*)(?:public\\s+)?${name}\\s*\\(`, 'gu'), `$1$2private ${name}(`), fixture.sharedSource);
    const hidden: M4PageTarget = { ...at, sharedSource };
    assert.deepEqual(m4PageRequiredInputs(hidden).map(item => [item.command, item.state, item.setters]), [[fixture.expect.command, fixture.expect.state, []]], `${device}: the key still passes the 3 criteria, now with no setter`);
    const advisories = noSetter(fixture.page[device], hidden);
    assert.deepEqual(advisories.map(item => [item.severity, item.always]), [['advisory', undefined]], device);
    assert.equal(advisories[0].message, `Command ${fixture.expect.command} requires ${fixture.expect.state}, but the shared gives the person no way to fill it: no public method of the shared sets ${fixture.expect.state}, so the form ${fixture.expect.organism} cannot offer a control for it.`);
    assert.deepEqual(unset(fixture.page[device], hidden), [], `${device}: no error`);
  }
});

const selectIssues = (source: string) => gateM4PageSource(source, target()).filter(item => item.code === 'M4_PAGE_SELECT_VALUE_BINDING');

test('a select that binds .value is refused, on one line and across lines; the message names the line (d2_299)', () => {
  const anchor = 'html`';
  const oneLine = '<select .value=${this.chosen}></select>';
  const one = reference.replace(anchor, `html\`${oneLine}`);
  const oneHit = selectIssues(one);
  assert.equal(oneHit.length, 1);
  assert.deepEqual([oneHit[0].severity, oneHit[0].always], ['error', true]);
  const oneLineNo = one.split('\n').findIndex(line => line.includes(oneLine)) + 1;
  assert.match(oneHit[0].message, new RegExp(`^Line ${oneLineNo}: a <select> binds \\.value`));
  assert.match(oneHit[0].message, /\?selected=\$\{…\}/);

  const many = '<select\n  class="w-full"\n  .value=${this.chosen}\n>';
  const spread = reference.replace(anchor, `html\`${many}`);
  const spreadHit = selectIssues(spread);
  assert.equal(spreadHit.length, 1);
  const valueLine = spread.split('\n').findIndex(line => line.includes('.value=${this.chosen}')) + 1;
  assert.match(spreadHit[0].message, new RegExp(`^Line ${valueLine}:`));
});

test('?selected, .value on an input, a static value and handlers on the select pass (d2_299)', () => {
  const anchor = 'html`';
  const ok = [
    '<select @change=${(e: Event) => { (e.target as HTMLSelectElement).value = ""; }} @input=${(e: Event) => e}><option ?selected=${this.chosen === "a"} value="a"></option></select>',
    '<input .value=${this.chosen}><textarea .value=${this.note}></textarea>',
    '<select value="current"></select>',
    '<select value=${this.chosen}></select>',
  ];
  for (const snippet of ok) {
    assert.deepEqual(selectIssues(reference.replace(anchor, `html\`${snippet}`)), [], snippet);
  }
});

test('a field the shared fills from the journey is not in `missing`, so the page owes nothing for it (d2_291)', () => {
  const fixture = requiredFixture('requiredByJourney');
  const field = fixture.expect.journeyFixedField;
  assert.match(fixture.sharedSource, new RegExp(`\\b${field}:\\s*'`, 'u'), 'the shared fixes the field itself');
  assert.doesNotMatch(fixture.sharedSource, new RegExp(`missing\\.push\\([^)]*${field}`, 'u'));
  for (const device of ['desktop', 'mobile'] as const) {
    const at = requiredTarget(fixture, device);
    assert.deepEqual(m4PageRequiredInputs(at).filter(item => item.state.includes(field)), [], device);
    assert.deepEqual(unset(fixture.page[device], at), [], `${device}: the real page`);
    assert.deepEqual(unset('', at).filter(item => item.message.includes(field)), [], `${device}: even a page that sets nothing`);
  }
});

test('a molecule the project has its own copy of is imported from the project, never from the library', () => {
  const tag = 'groupviewcard--ml-vertical-card';
  const library = "'/_102040_/l2/molecules/groupviewcard/ml-vertical-card.js'";
  const copy = "'/_102052_/l2/molecules/groupviewcard/ml-vertical-card.js'";
  assert.equal(m4MoleculeImport(tag, 102052), copy.slice(1, -1));
  const withCopy = { ...target(), moleculeProjects: { [tag]: 102052 } };
  assert.equal(m4TargetMoleculeImport(withCopy, tag), copy.slice(1, -1));
  assert.equal(m4TargetMoleculeImport(target(), tag), library.slice(1, -1), 'no copy: the library, as before');
  assert.ok(reference.includes(library));
  // The page that imports the library version would hide the copy: refused with its own code and the right path.
  const issues = gateM4PageSource(reference, withCopy).filter(item => item.severity === 'error');
  assert.deepEqual(issues.map(item => item.code).sort(), ['M4_PAGE_MOLECULE_IMPORT', 'M4_PAGE_MOLECULE_LIBRARY_IMPORT']);
  assert.match(issues.find(item => item.code === 'M4_PAGE_MOLECULE_LIBRARY_IMPORT')!.message, /import \/_102052_\/l2\/molecules\/groupviewcard\/ml-vertical-card\.js instead/u);
  assert.deepEqual(gateM4PageSource(reference.replace(library, copy), withCopy), [], 'the copy import passes');
  assert.deepEqual(codes(reference.replace(library, copy)), ['M4_PAGE_IMPORT', 'M4_PAGE_MOLECULE_IMPORT'], 'without a copy the project path is refused');
});

test('a molecule resolves like the runtime: the project, then its dependencies, then the library', () => {
  const has = (...projects: number[]) => (project: number) => projects.includes(project);
  const tag = 'groupviewtable--ml-data-table';
  assert.equal(m4ResolveMoleculeProject(tag, [102052, 102033], has(102052, 102040)), 102052);
  assert.equal(m4ResolveMoleculeProject(tag, [102052, 102033], has(102033, 102040)), 102033);
  assert.equal(m4ResolveMoleculeProject(tag, [102052], has(102040)), M4_MOLECULE_LIBRARY);
  assert.equal(m4ResolveMoleculeProject(tag, [102052], has()), null);
  const where: Record<string, number | null> = { a: 102052, b: 102040, c: null };
  assert.deepEqual(m4MoleculeProjects(['a', 'b', 'c'], tag => where[tag]), { a: 102052 }, 'only what does not come from the library');
});

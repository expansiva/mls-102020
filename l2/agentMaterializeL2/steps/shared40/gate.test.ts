/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/shared40/gate.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gateM4Input } from '/_102020_/l2/agentMaterializeL2/steps/input20/gate.js';
import { gateM4SharedSource, m4FillStateJsdoc, m4SharedClassName, m4SharedNavIdIssues, m4SharedNavigateParamIssues, m4SharedUiMethods, methodBody, type M4SharedTarget } from '/_102020_/l2/agentMaterializeL2/steps/shared40/gate.js';
import type { M4Navigation } from '/_102020_/l2/agentMaterializeL2/steps/input20/gate.js';

interface InputFixture {
  project: number; module: string; defsPipelineStatus: string; knownMolecules: string[]; knownTemplates: string[];
  pages: Record<string, { contract: string; shared: string; desktop: string; mobile: string }>;
}
// The controleEstoque defs of 30/09/2026, with the shared converted to the frozen structure of 13/10/2026 (no forms, no functions).
const inputFixture = JSON.parse(readFileSync(new URL('../input20/fixtures/controleEstoque.json', import.meta.url), 'utf8')) as InputFixture;
// Hand-written reference shared of controleEstoque/produtos, typechecked with tsc against the real contract.
const reference = (JSON.parse(readFileSync(new URL('./fixtures/produtosShared.json', import.meta.url), 'utf8')) as { source: string }).source;

function target(pageId = 'produtos'): M4SharedTarget {
  const gate = gateM4Input({
    project: inputFixture.project, module: inputFixture.module, defsPipelineStatus: inputFixture.defsPipelineStatus,
    pages: Object.entries(inputFixture.pages).map(([id, sources]) => ({ pageId: id, sources })),
    templateExists: () => true, moleculeExists: () => true,
  });
  const parsed = gate.parsed[pageId];
  return {
    project: inputFixture.project, module: inputFixture.module, pageId,
    className: m4SharedClassName(inputFixture.module, pageId),
    shared: parsed.shared, contract: parsed.contract,
    rules: gate.problems.filter(item => item.page === pageId),
    methods: parsed.methods,
    navigations: parsed.navigations,
  };
}
const codes = (source: string) => gateM4SharedSource(source, target()).map(item => item.code).sort();

test('the reference produtos shared passes the gate with no issue', () => {
  assert.equal(m4SharedClassName('controleEstoque', 'produtos'), 'ControleEstoqueProdutosShared');
  assert.deepEqual(gateM4SharedSource(reference, target()), []);
});

test('a request whose id is also a state must be the method f_<id>, next to the state field', () => {
  const base = target();
  const sample = Object.values(base.shared.states)[0];
  const colliding = { ...base, shared: { ...base.shared, states: { ...base.shared.states, load: sample } } };
  const renamed = reference.replace('async load(', 'async f_load(').replaceAll('this.load(', 'this.f_load(');
  const accepted = renamed.replace(
    '@property({ attribute: false }) filtroBuscaProdutos',
    '@property({ attribute: false }) filtroBuscaProdutos\n\n  /** state load — source fixture */\n  @property({ attribute: false }) load: unknown = null;',
  );
  assert.notEqual(accepted, reference);
  assert.deepEqual(gateM4SharedSource(accepted, colliding), []);
  const missing = gateM4SharedSource(accepted.replace('async f_load(', 'async load('), colliding);
  const methodMissing = missing.filter(item => item.code === 'M4_SHARED_METHOD_MISSING');
  assert.equal(methodMissing.length, 1);
  assert.match(methodMissing[0].message, /named exactly f_load/u);
  assert.ok(!m4SharedUiMethods(accepted, colliding).includes('f_load'));
});

test('a missing state, request method or method the pages call is named', () => {
  const noState = reference.replace('@property({ attribute: false }) filtroBuscaProdutos', 'filtroBuscaProdutos');
  assert.deepEqual(codes(noState), ['M4_SHARED_STATE_MISSING']);
  // every request is a public method of its own id (frozen structure, 13/10/2026)
  const noRequestMethod = reference.replace('  async load(): Promise<void> {', '  async carregar(): Promise<void> {').replaceAll('this.load()', 'this.carregar()');
  assert.notEqual(noRequestMethod, reference);
  assert.deepEqual(codes(noRequestMethod), ['M4_SHARED_METHOD_MISSING']);
  // a method of the shared's own (selecionarProduto) is not prescribed: the defs no longer list functions
  assert.deepEqual(codes(reference.replace('selecionarProduto(produtoId: string | null): void {', 'selectProduto(produtoId: string | null): void {')), []);
  // 05/10/2026: no check by name; a resolved method (createX → criarX) must exist
  const withMethods = gateM4SharedSource(reference, { ...target(), methods: { createProduto: 'criarProduto' } }).map(item => item.code);
  assert.deepEqual(withMethods, ['M4_SHARED_METHOD_MISSING']);
});

test('routes: an unknown route and an uncalled request are refused', () => {
  const unknown = reference.replaceAll("'controleEstoque.produtos.cadastrarProduto'", "'controleEstoque.produtos.criarProduto'");
  assert.deepEqual(codes(unknown), ['M4_SHARED_ROUTE_UNKNOWN', 'M4_SHARED_ROUTE_UNUSED']);
});

test('the Studio answer of 01/10: literal localStorage keys <module>.<pageId>.<param> are not routes', () => {
  const literalKeys = reference.replace("    if (search !== null) this.publish('filtroBuscaProdutos', search);",
    "    try { window.localStorage.getItem('controleEstoque.produtos.search'); window.localStorage.getItem('controleEstoque.produtos.page'); } catch { /* none */ }\n    if (search !== null) this.publish('filtroBuscaProdutos', search);");
  assert.notEqual(literalKeys, reference);
  assert.deepEqual(codes(literalKeys), []);
  const realUnknown = reference.replace("'controleEstoque.produtos.load', this.loadInput(", "'controleEstoque.produtos.listar', this.loadInput(");
  assert.ok(codes(realUnknown).includes('M4_SHARED_ROUTE_UNKNOWN'), 'a real unknown route is still refused');
});

test('imports, rendering, console and user text are refused', () => {
  const extraImport = reference.replace("import { property } from 'lit/decorators.js';", "import { property } from 'lit/decorators.js';\nimport { html } from 'lit';");
  assert.deepEqual(codes(extraImport), ['M4_SHARED_IMPORT']);
  const rendering = reference.replace('  /** setter for the form draft', '  render() { return null; }\n\n  /** setter for the form draft');
  assert.deepEqual(codes(rendering), ['M4_SHARED_FORBIDDEN']);
  const text = reference.replace("{ code: 'client.requiredMissing', message: ''", "{ code: 'client.requiredMissing', message: 'Preencha os campos'");
  assert.deepEqual(codes(text), ['M4_SHARED_TEXT']);
  const logging = reference.replace('    if (!this.listaProdutosHasMore) return;', '    console.log(this.paginaProdutos);\n    if (!this.listaProdutosHasMore) return;');
  assert.deepEqual(codes(logging), ['M4_SHARED_FORBIDDEN']);
});

test('the scene state is always declared, for the pages to decide their scenes', () => {
  assert.deepEqual(codes(reference.replace("  @property({ attribute: false }) scenary = '';\n", '')), ['M4_SHARED_SCENARY']);
  assert.deepEqual(codes(reference.replace('  setScenario(value: string): void {', '  changeScene(value: string): void {')), ['M4_SHARED_SCENARY']);
});

test('the Studio answer of 01/10: a direct dynamic write this[member] = … is refused before compiling', () => {
  const direct = reference.replace('    (this as Record<string, unknown>)[member] = value;', '    this[member] = value;');
  assert.notEqual(direct, reference);
  assert.deepEqual(codes(direct), ['M4_SHARED_DYNAMIC_WRITE']);
});

test('header and class name are exact', () => {
  assert.deepEqual(codes(reference.replace('enhancement="_102020_/l2/enhancementAura"', 'enhancement="_blank"')), ['M4_SHARED_HEADER']);
  assert.deepEqual(codes(reference.replace('export class ControleEstoqueProdutosShared', 'export class ProdutosShared')), ['M4_SHARED_CLASS']);
});

test('a navigate intent is a method that calls auraNavigate to its target page', () => {
  assert.deepEqual(target().navigations, [{
    method: 'abrirMovimentacoes', organism: 'detalheProduto', to: 'movimentacoes',
    targetParams: ['produtoId', 'page'],
    targetParamDetails: [
      { name: 'produtoId', effect: 'filter:historicoMovimentacoes', sources: ['url', 'localStorage'] },
      { name: 'page', effect: 'filter:historicoMovimentacoes', sources: ['url', 'localStorage'] },
    ],
    requiredIdParams: [],
  }]);
  const wrongPage = reference.replace('movimentacoes?produtoId=${', 'produtos?produtoId=${');
  assert.deepEqual(codes(wrongPage), ['M4_SHARED_NAVIGATE']);
  // a query name the target does not list is refused (d2_298)
  assert.deepEqual(codes(reference.replace('movimentacoes?produtoId=${', 'movimentacoes?id=${')), ['M4_SHARED_NAVIGATE_PARAM']);
  const noMethod = reference.replace('  abrirMovimentacoes(): void {', '  irParaMovimentacoes(): void {');
  assert.notEqual(noMethod, reference);
  assert.ok(codes(noMethod).includes('M4_SHARED_METHOD_MISSING'));
});

test('a navigation query param must be a url entry param of the target (d2_298)', () => {
  const nav = (sources: readonly string[]): M4Navigation => ({
    method: 'openList', organism: 'row', to: 'records',
    targetParams: ['itemId', 'note'],
    targetParamDetails: [
      { name: 'itemId', effect: 'filter:recordList', sources },
      { name: 'note', effect: 'prefill:draft', sources: ['localStorage'] },
    ],
    requiredIdParams: [],
  });
  const source = (body: string) => `export class ListShared {\n  openList(): void {\n    ${body}\n  }\n}\n`;
  const issues = (body: string, sources: readonly string[] = ['url']) => m4SharedNavigateParamIssues(source(body), [nav(sources)]);
  assert.deepEqual(issues("auraNavigate(`/app/records?itemId=${encodeURIComponent(row.id)}`, { basePath: '/app' });"), []);
  const missing = issues("auraNavigate(`/app/records?otherId=${encodeURIComponent(row.id)}`, { basePath: '/app' });");
  assert.equal(missing.length, 1);
  assert.equal(missing[0].code, 'M4_SHARED_NAVIGATE_PARAM');
  assert.match(missing[0].message, /openList puts otherId on records/u);
  assert.match(missing[0].message, /itemId — filter:recordList/u);
  assert.doesNotMatch(missing[0].message, /note —/u);
  const noUrl = issues("auraNavigate(`/app/records?note=${encodeURIComponent(row.note)}`, { basePath: '/app' });");
  assert.equal(noUrl.length, 1);
  assert.match(noUrl[0].message, /puts note on records/u);
  assert.deepEqual(issues("const searchParams = new URLSearchParams(); searchParams.set('itemId', row.id); auraNavigate(`/app/records?${searchParams}`, { basePath: '/app' });"), []);
  assert.deepEqual(issues("navigateWith(target, 'itemId', row.id);"), []);
  assert.match(issues("auraNavigate('/app/records?missing=', { basePath: '/app' });")[0].message, /puts missing on records/u);
  assert.match(issues("searchParams.set('missing', row.id);")[0].message, /puts missing on records/u);
  assert.match(issues("navigateWith(target, 'missing', row.id);")[0].message, /puts missing on records/u);
  assert.deepEqual(issues('auraNavigate(`/app/records?${name}=${encodeURIComponent(row.id)}`, { basePath: \'/app\' });'), [], 'a name held in a variable is not checked');
  assert.deepEqual(issues('searchParams.set(name, row.id); navigateWith(target, name, row.id);'), []);
  const helperRewritesCurrentPage = `export class ListShared {
  openList(): void {
    this.publish('itemId', row.id);
    auraNavigate('/app/records', { basePath: '/app' });
  }
  private publish(name: string, value: string): void {
    const searchParams = new URLSearchParams(window.location.search);
    searchParams.set('draftId', value);
    history.replaceState(null, '', '?' + searchParams);
  }
}
`;
  assert.deepEqual(m4SharedNavigateParamIssues(helperRewritesCurrentPage, [nav(['url'])]), [], 'a helper that rewrites the current page url is not read');
});

test('rules are met through delegation to a private method or a module function (first Studio run, 30/09)', () => {
  const viaMethod = reference
    .replace("    auraNavigate(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`, { basePath: BASE_PATH });",
      "    this.navigateTo(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`);")
    .replace('  private loadInput(', '  private navigateTo(href: string): void {\n    auraNavigate(href, { basePath: BASE_PATH });\n  }\n\n  private loadInput(');
  assert.notEqual(viaMethod, reference);
  assert.deepEqual(codes(viaMethod), []);
  const viaFunction = reference
    .replace("    auraNavigate(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`, { basePath: BASE_PATH });",
      "    goTo('movimentacoes', { produtoId: this.produtoSelecionado });")
    .replace('function emptyProdutoCadastro(', "function goTo(page: string, params: Record<string, string>): void {\n  auraNavigate(`${BASE_PATH}/${page}?${new URLSearchParams(params)}`, { basePath: BASE_PATH });\n}\n\nfunction emptyProdutoCadastro(");
  assert.deepEqual(codes(viaFunction), [], 'a generic helper that receives the page and the carries is fine');
  const viaModuleArrow = reference
    .replace("    auraNavigate(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`, { basePath: BASE_PATH });",
      "    goToPage(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`);")
    .replace('function emptyProdutoCadastro(', "const goToPage = (href: string): void => { auraNavigate(href, { basePath: BASE_PATH }); };\n\nfunction emptyProdutoCadastro(");
  assert.deepEqual(codes(viaModuleArrow), [], 'module arrow with a block body');
  const viaFieldArrow = reference
    .replace("    auraNavigate(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`, { basePath: BASE_PATH });",
      "    void this.go(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`);")
    .replace('  private loadInput(', '  private readonly go = (href: string) => auraNavigate(href, { basePath: BASE_PATH });\n\n  private loadInput(');
  assert.deepEqual(codes(viaFieldArrow), [], 'class field arrow with an expression body');
  const noNavigation = reference.replace("    auraNavigate(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`, { basePath: BASE_PATH });", '');
  assert.ok(codes(noNavigation).includes('M4_SHARED_NAVIGATE'));
});

test('the Studio answer of 01/10: navigation by window.location.assign is refused with the exact fix', () => {
  const viaLocation = reference
    .replace("import { auraNavigate } from '/_102033_/l2/shared/layout/auraNavigate.js';\n", '')
    .replace("    auraNavigate(`${BASE_PATH}/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`, { basePath: BASE_PATH });",
      "    window.location.assign(`/controleEstoque/movimentacoes?produtoId=${encodeURIComponent(this.produtoSelecionado)}`);");
  const issues = gateM4SharedSource(viaLocation, target());
  assert.deepEqual(issues.map(item => item.code).sort(), ['M4_SHARED_LOCATION', 'M4_SHARED_NAVIGATE']);
  assert.match(issues.find(item => item.code === 'M4_SHARED_LOCATION')!.message, /window\.location\.assign\( is refused.*auraNavigate\(href, \{ basePath: '\/controleEstoque' \}\)/u);
  assert.match(issues.find(item => item.code === 'M4_SHARED_NAVIGATE')!.message, /never called in the file: add import \{ auraNavigate \}/u);
  for (const write of ['window.location.href = x;', 'location.replace(x);', 'history.pushState({}, \'\', x);']) {
    assert.ok(codes(reference.replace('    this.publish(\'movimentacoesProduto\', this.produtoSelecionado);', `    this.publish('movimentacoesProduto', this.produtoSelecionado);\n    ${write}`)).includes('M4_SHARED_LOCATION'), write);
  }
  assert.ok(reference.includes('window.location.search'), 'reading the query string stays allowed');
});

test('the Studio answer of 01/10: state JSDoc in a detached block does not reach the .d.ts', () => {
  const detached = reference.replace('  /** state filtroBuscaProdutos — source entry.params.search (filter:listaProdutos, persisted) */\n', '');
  assert.deepEqual(codes(detached), ['M4_SHARED_JSDOC']);
});

test('comments may hold prose; methodBody finds methods and ignores calls', () => {
  assert.ok(methodBody(reference, 'load')?.includes("'controleEstoque.produtos.load'"));
  assert.equal(methodBody(reference, 'naoExiste'), null);
});

test('any and the non-null assertion are refused; handleIcaStateChange keeps its value: any', () => {
  assert.ok(!codes(reference).includes('M4_SHARED_ANY'), 'the reference keeps only handleIcaStateChange(key: string, value: any)');
  const withAny = reference.replace('private loadInput(page: number | null)', 'private loadInput(page: any)');
  assert.ok(codes(withAny).includes('M4_SHARED_ANY'));
  const withBang = reference.replace("this.publish('produtoCadastrado', response.data.produto);", "this.publish('produtoCadastrado', response.data!.produto);");
  assert.notEqual(withBang, reference);
  assert.ok(codes(withBang).includes('M4_SHARED_NON_NULL'));
  assert.ok(!codes(reference).includes('M4_SHARED_NON_NULL'), 'a negation like !response is not an assertion');
});

test('publish must type the value by the member (fechamento 05/10: value: unknown)', () => {
  assert.ok(!codes(reference).includes('M4_SHARED_PUBLISH'));
  const untyped = reference.replace('private publish<M extends keyof this & string>(member: M, value: this[M]): void {', 'private publish<M extends keyof this & string>(member: M, value: unknown): void {');
  assert.notEqual(untyped, reference);
  assert.ok(codes(untyped).includes('M4_SHARED_PUBLISH'));
});

test('a fresh visit: connectedCallback must reset statuses, errors and the scene (06/10)', () => {
  assert.ok(!codes(reference).includes('M4_SHARED_VISIT_RESET'));
  const stale = reference.replace('    this.resetVisit();\n    subscribe([...STATE_KEYS], this);', '    subscribe([...STATE_KEYS], this);');
  assert.notEqual(stale, reference);
  assert.ok(codes(stale).includes('M4_SHARED_VISIT_RESET'));
});

// atendimento, 07/10/2026: the draft held comandaId, nobody filled it, and lancarItem refused itself in the browser.
test('a form input member that is the page selection must be read from its state', () => {
  const item = { organism: 'acoesCadastro', method: 'cadastrarProduto', route: 'controleEstoque.produtos.cadastrarProduto', member: 'contextoId', param: 'contextoId' };
  const read = gateM4SharedSource(reference, { ...target(), contextInputs: [{ ...item, state: 'produtoCadastro' }] }).map(issue => issue.code);
  assert.ok(!read.includes('M4_SHARED_CONTEXT_INPUT'), 'cadastrarProduto reads this.produtoCadastro');
  const unread = gateM4SharedSource(reference, { ...target(), contextInputs: [{ ...item, state: 'selectedContexto' }] });
  const issue = unread.find(row => row.code === 'M4_SHARED_CONTEXT_INPUT');
  assert.ok(issue, 'cadastrarProduto never reads this.selectedContexto');
  assert.match(issue.message, /cadastrarProduto must fill the input member contextoId of controleEstoque\.produtos\.cadastrarProduto from this\.selectedContexto/u);
  // a method the gate cannot find is reported by M4_SHARED_METHOD_MISSING, not here
  assert.ok(!gateM4SharedSource(reference, { ...target(), contextInputs: [{ ...item, method: 'naoExiste', state: 'selectedContexto' }] }).some(row => row.code === 'M4_SHARED_CONTEXT_INPUT'));
});

// agendaClinica/consultas, 07/10/2026: attempt 1 had every JSDoc, the repair dropped the seven state ones,
// and the page hit the repair limit on M4_SHARED_JSDOC alone. The defs hold the whole text of that line.
test('a state field with no JSDoc gets it back from the defs before the gate; one that has it is untouched', () => {
  assert.equal(m4FillStateJsdoc(reference, target()), reference, 'the reference already has every state JSDoc');
  const states = Object.keys(target().shared.states);
  const stripped = reference.split('\n').filter(line => !/^\s*\/\*\* state /u.test(line) || !states.some(id => line.includes(`/** state ${id} `))).join('\n');
  assert.notEqual(stripped, reference);
  assert.ok(codes(stripped).includes('M4_SHARED_JSDOC'));
  const filled = m4FillStateJsdoc(stripped, target());
  assert.ok(!codes(filled).includes('M4_SHARED_JSDOC'));
  for (const id of states) {
    const state = target().shared.states[id];
    const organisms = state.organisms.length ? `; organisms ${state.organisms.join(', ')}` : '';
    assert.ok(filled.includes(`/** state ${id} — ${state.description.replace(/\s+/gu, ' ').trim()}; source ${state.source}${organisms} */`), id);
  }
});

test('the filled JSDoc keeps the indentation, lists the organisms and cannot close itself early', () => {
  const base = target();
  const shared = structuredClone(base.shared);
  const [id] = Object.keys(shared.states);
  shared.states[id] = { ...shared.states[id], description: 'Holds */ the\nlist', organisms: ['lista', 'detalhe'] };
  const source = `export class X {\n    @property({ attribute: false }) ${id} = null;\n}\n`;
  assert.equal(m4FillStateJsdoc(source, { shared }).split('\n')[1], `    /** state ${id} — Holds * / the list; source ${shared.states[id].source}; organisms lista, detalhe */`);
  // a field the source does not declare is left to M4_SHARED_STATE_MISSING
  assert.equal(m4FillStateJsdoc('export class X {}\n', { shared }), 'export class X {}\n');
});

// Guilherme, 09/10/2026: "Item lançado" and old errors stayed on screen while the person edited the next item,
// picked another record or changed scene. Changing what a command acts on resets its result.
test('within a visit, every setter, selection and scene change resets the command results', () => {
  assert.deepEqual(m4SharedUiMethods(reference, target()), ['selecionarProduto', 'setProdutoCadastro', 'setScenario'], 'public is optional; requests, navigations, what reaches execBff (filter, load more) and the lifecycle are left out');
  assert.ok(!codes(reference).includes('M4_SHARED_RESULT_RESET'), 'the reference resets through resetCommandResults()');
  const unreset = reference.replace('  setProdutoCadastro(value: ProdutoCadastroDraft): void {\n    this.resetCommandResults();\n', '  setProdutoCadastro(value: ProdutoCadastroDraft): void {\n');
  assert.notEqual(unreset, reference);
  const issues = gateM4SharedSource(unreset, target()).filter(item => item.code === 'M4_SHARED_RESULT_RESET');
  assert.equal(issues.length, 1);
  assert.match(issues[0].message, /^setProdutoCadastro changes what the commands act on .*: cadastrarProdutoStatus, cadastrarProdutoError/u);
  // a private helper is not a page entry point, and a bare call is not a method
  assert.ok(!m4SharedUiMethods('class X {\n  private helper(): void {}\n  run(): void {\n    helper(1);\n  }\n}', { shared: { requests: {}, states: {} } }).includes('helper'));
});

test('entry params are applied again when the person comes back through the history', () => {
  assert.ok(!codes(reference).includes('M4_SHARED_ENTRY_PARAM'));
  const bare = reference
    .replace("    window.addEventListener('popstate', this.onPopState);\n", '')
    .replace("    window.removeEventListener('popstate', this.onPopState);\n", '');
  assert.notEqual(bare, reference);
  const issues = gateM4SharedSource(bare, target()).filter(item => item.code === 'M4_SHARED_ENTRY_PARAM' && item.message.includes('popstate'));
  assert.equal(issues.length, 1);
  assert.equal(issues[0].message, 'Entry params must be applied again when the person comes back to the page through the history (popstate): add the listener in connectedCallback and remove it in disconnectedCallback.');
  const empty = target();
  empty.shared = { ...empty.shared, entry: { ...empty.shared.entry, params: {} } };
  assert.ok(!gateM4SharedSource(bare, empty).some(item => item.message.includes('popstate')));
});

test('a param whose sources are only url is published with replaceState and refused when it uses localStorage', () => {
  const base = target();
  const [name, param] = Object.entries(base.shared.entry.params)[0];
  const urlOnly = {
    ...base,
    shared: {
      ...base.shared,
      entry: { ...base.shared.entry, params: { ...base.shared.entry.params, [name]: { ...param, sources: ['url'] as const, persist: false } } },
    },
  };
  const storageKey = `${base.module}.${base.pageId}.${name}`;
  const replaceState = "history.replaceState(null, '', window.location.pathname);";
  const accepted = reference.split(`'${storageKey}'`).join("'other.param'").replace('private publish<', `${replaceState}\n  private publish<`);
  assert.notEqual(accepted, reference);
  assert.deepEqual(gateM4SharedSource(accepted, urlOnly), []);
  const stored = reference.replace('URLSearchParams(window.location.search)', `URLSearchParams(window.location.search); window.localStorage.getItem('${storageKey}')`);
  const issues = gateM4SharedSource(stored, urlOnly);
  assert.ok(issues.some(item => item.code === 'M4_SHARED_ENTRY_PARAM' && item.message.includes(name) && item.message.includes('localStorage')));
  assert.ok(issues.some(item => item.code === 'M4_SHARED_ENTRY_PARAM' && item.message.includes('replaceState')));
});

test('navigateWith carries the contract id, not a name argument (calls copied from mls-102047@9e8b640a web/shared/agents.ts)', () => {
  const contract = {
    contractsInterface: 'AgentsContracts',
    projections: [
      { name: 'AgentCard', body: '', fields: [{ name: 'agentId', type: 'string', optional: false, readonly: false }, { name: 'name', type: 'string', optional: false, readonly: false }] },
      { name: 'DraftCard', body: '', fields: [{ name: 'draftId', type: 'string', optional: false, readonly: false }, { name: 'name', type: 'string', optional: false, readonly: false }] },
    ],
    routes: [],
  };
  const source = `
  public openAgentOverview(name: string | null): void {
    this.navigateWith('agent_overview', 'agentId', name);
  }
  public openDraftReview(name: string | null): void {
    this.navigateWith('draft_review', 'draftId', name);
  }
  public openPlain(page: string): void {
    this.navigateWith('tool_catalog', 'page', page);
  }
  `;
  const navigations = [
    { method: 'openAgentOverview', organism: 'agentsList', to: 'agent_overview', targetParams: ['agentId'], requiredIdParams: ['agentId'] },
    { method: 'openDraftReview', organism: 'draftsInbox', to: 'draft_review', targetParams: ['draftId'], requiredIdParams: ['draftId'] },
    { method: 'openPlain', organism: 'agentsList', to: 'tool_catalog', targetParams: ['page'], requiredIdParams: [] as string[] },
  ];
  const issues = m4SharedNavIdIssues(source, navigations, contract);
  assert.deepEqual(issues.map(item => item.message), [
    'openAgentOverview passes name to navigateWith as agentId; carry agentId (the contract field), not name.',
    'openDraftReview passes name to navigateWith as draftId; carry draftId (the contract field), not name.',
  ]);
  const carried = source.replace(/navigateWith\('agent_overview', 'agentId', name\)/u, "navigateWith('agent_overview', 'agentId', agentId)").replace('openAgentOverview(name:', 'openAgentOverview(agentId:');
  assert.deepEqual(m4SharedNavIdIssues(carried, navigations, contract).map(item => item.message), [
    'openDraftReview passes name to navigateWith as draftId; carry draftId (the contract field), not name.',
  ]);
  const noField = { ...contract, projections: contract.projections.map(item => ({ ...item, fields: item.fields.filter(row => row.name !== 'agentId') })) };
  assert.ok(!m4SharedNavIdIssues(source, navigations, noField).some(item => item.message.includes('agentId')));
  const itemId = { ...contract, projections: [{ name: 'OpenTab', body: '', fields: [{ name: 'id', type: 'string', optional: false, readonly: false }, { name: 'name', type: 'string', optional: false, readonly: false }] }] };
  const tabSource = `
  public openAgentOverview(name: string | null): void {
    this.navigateWith('fechar_comanda', 'tabId', name);
  }
  `;
  const tabNav = [{ method: 'openAgentOverview', organism: 'agentsList', to: 'fechar_comanda', targetParams: ['tabId'], requiredIdParams: ['tabId'] }];
  assert.deepEqual(m4SharedNavIdIssues(tabSource, tabNav, itemId).map(item => item.message), [
    'openAgentOverview passes name to navigateWith as tabId; carry id (the contract field) as tabId, not name.',
  ]);
  const optionalId = { ...itemId, projections: [{ name: 'OpenTab', body: '', fields: [{ name: 'id', type: 'string', optional: true, readonly: false }] }] };
  assert.deepEqual(m4SharedNavIdIssues(tabSource, tabNav, optionalId), []);
});

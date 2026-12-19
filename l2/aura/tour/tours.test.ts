/// <mls fileReference="_102020_/l2/aura/tour/tours.test.ts" enhancement="_blank" />
// The tours of this project's panels: every anchor marked in its panel, offered once, reopened by the "?", the knob
// tours chained into the editors they open, and every word in both catalogs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (name: string): string => readFileSync(new URL(name, import.meta.url), 'utf8').replace(/\r\n/gu, '\n');
/** The common engine, in 102027 (read as text: its own tests live there). */
const ENGINE = '../../../../mls-102027/l2/tour/tour.ts';

test('the Genome tour: anchors the panel marks, the selection step, the tabs it opens; texts in both catalogs', () => {
  const tours = read('tours.ts');
  for (const anchor of ['genome-pages', 'genome-app', 'genome-inspect', 'genome-tree', 'genome-tab-ai', 'genome-page-info', 'genome-device', 'genome-theme', 'genome-advanced', 'genome-versions']) {
    assert.ok(tours.includes(anchor), anchor);
  }
  assert.ok(tours.includes("advanceOn: 'selection'"));
  assert.ok(tours.includes("openTab: 'ai'") && tours.includes("openTab: 'page'"));
  const panel = read('../plugins/selectPage.ts');
  for (const mark of ['data-tour="genome-pages"', 'data-tour="genome-inspect"', 'data-tour="genome-tree"', 'data-tour="genome-versions"', 'data-tour="genome-tab-${id}"', 'data-tour="genome-page-info"', 'data-tour="genome-device"', 'data-tour="genome-theme"', 'data-tour="genome-advanced"']) {
    assert.ok(panel.includes(mark), mark);
  }
  const messages = read('tourMessages.ts');
  const keys = [...tours.matchAll(/'(tour\.[\w.]+)'/gu)].map(m => m[1]);
  assert.ok(keys.length >= 15);
  for (const key of new Set(keys)) assert.equal(messages.split(`'${key}':`).length - 1, 2, key);
});

test('the panel offers the tour only when nothing is going on, and the "?" reopens it', () => {
  const panel = read('../plugins/selectPage.ts');
  assert.ok(panel.includes("offerTour(GENOME_TOUR, { busy: this._tourBusy() })"));
  assert.ok(panel.includes('.tour=${GENOME_TOUR}'));
  const busy = panel.slice(panel.indexOf('private _tourBusy('), panel.indexOf('private _tourBusy(') + 600);
  assert.ok(busy.includes('isPageInReview') && busy.includes('this._editBusy') && busy.includes('this._batchBusy'));
  const engine = read(ENGINE);
  // The Studio embedded in a client server's app is where the tours are used most: no "studio client" gate.
  assert.ok(!engine.includes('isStudioClient'), 'offered in the Studio of the client app too');
  assert.ok(engine.includes("'studio-tour-open-tab'"));
  assert.ok(panel.includes('window.addEventListener(TOUR_OPEN_TAB_EVENT, this._onTourOpenTab);'));
});

test('the Design System and Assets tours: every anchor is marked in its panel, offered once, reopened by the "?"', () => {
  const tours = read('tours.ts');
  const anchorsOf = (id: string) => {
    const start = tours.indexOf(`export const ${id}`);
    const body = tours.slice(start, tours.indexOf('\n};', start));
    return [...body.matchAll(/data-tour="([\w-]+)"/gu)].map(m => m[1]);
  };
  const ds = read('../plugins/selectDesignSystem.ts');
  const dsAnchors = anchorsOf('DESIGN_SYSTEM_TOUR');
  assert.equal(dsAnchors.length, 13);
  for (const anchor of dsAnchors) {
    // The editor's tabs carry `ds-<tab>`, built from the tab list.
    const tab = anchor.startsWith('ds-') && ds.includes('data-tour=${`ds-${t}`}') && ds.includes(`const EDITOR_TABS: readonly EditorTab[] = `)
      && new RegExp(`EDITOR_TABS: readonly EditorTab\\[\\] = \\[[^\\]]*'${anchor.slice(3)}'`, 'u').test(ds);
    assert.ok(ds.includes(`data-tour="${anchor}"`) || ds.includes(`'${anchor}'`) || tab, anchor);
  }
  assert.ok(ds.includes('<details data-tour=${tour ?? nothing}'), 'the sections carry their mark');
  assert.ok(ds.includes("offerTour(DESIGN_SYSTEM_TOUR, { busy: this._generating || hasRunning('ds:generate') })"));
  assert.ok(ds.includes('.tour=${DESIGN_SYSTEM_TOUR}'));
  const media = read('../plugins/selectAssetsMedia.ts');
  const assetsAnchors = anchorsOf('ASSETS_TOUR');
  assert.equal(assetsAnchors.length, 5);
  for (const anchor of assetsAnchors) assert.ok(media.includes(`data-tour="${anchor}"`), anchor);
  assert.ok(media.includes('offerTour(ASSETS_TOUR, { busy: !!this._pending || this._uploadLoading })'));
  assert.ok(media.includes('.tour=${ASSETS_TOUR}'));
  // An empty project shows the way to the first upload, in the three languages of the panel.
  assert.ok(media.includes('@click=${() => this._openFilePicker()}>${this.msg.emptyAdd}</button>'));
  for (const key of ['emptyHint', 'emptyAdd']) assert.equal(media.match(new RegExp(`^ +${key}: '`, 'gmu'))?.length ?? 0, 3, key);
});

test('the Header tours: the knob ends on Edit and the editor in the details panel goes on from there', () => {
  const tours = read('tours.ts');
  const anchorsOf = (id: string) => {
    const start = tours.indexOf(`export const ${id}`);
    return [...tours.slice(start, tours.indexOf('\n};', start)).matchAll(/data-tour="([\w-]+)"/gu)].map(m => m[1]);
  };
  const knob = read('../plugins/selectHeader.ts');
  const knobAnchors = anchorsOf('HEADER_TOUR');
  assert.equal(knobAnchors.at(-1), 'header-edit', 'the last step is the way into the editor');
  for (const anchor of knobAnchors) assert.ok(knob.includes(`data-tour="${anchor}"`), anchor);
  assert.ok(knob.includes('offerTour(HEADER_TOUR, { busy: !!this._busy })') && knob.includes('.tour=${HEADER_TOUR}'));
  const editor = read('../plugins/pluginHeaderEditor.ts');
  for (const anchor of anchorsOf('HEADER_EDITOR_TOUR')) {
    assert.ok(editor.includes(`data-tour="${anchor}"`) || editor.includes(`'${anchor}'`), anchor);
  }
  assert.ok(editor.includes('continueTour(HEADER_TOUR, HEADER_EDITOR_TOUR, { busy: !!this._busy || !!this._previewTag })'));
  assert.ok(editor.includes('.tour=${HEADER_EDITOR_TOUR}'));
  const engine = read(ENGINE);
  const hand = engine.slice(engine.indexOf('export function continueTour('), engine.indexOf('export function startTour('));
  assert.ok(hand.indexOf("current.close('done');") < hand.indexOf('void current.go(0, 1);'), 'the knob tour ends as done, the editor one starts at its first step');
  assert.ok(hand.includes('offerTour(tour, context);'), 'reached another way, the editor tour is offered as usual');
});

test('the UX and Molecules tours (l3): every anchor marked in its panel, offered once, reopened by the "?"', () => {
  const tours = read('tours.ts');
  const anchorsOf = (id: string) => {
    const start = tours.indexOf(`export const ${id}`);
    return [...tours.slice(start, tours.indexOf('\n};', start)).matchAll(/data-tour="([\w-]+)"/gu)].map(m => m[1]);
  };
  const ux = read('../plugins/selectUx.ts');
  const uxAnchors = anchorsOf('UX_TOUR');
  assert.equal(uxAnchors.length, 5);
  for (const anchor of uxAnchors) assert.ok(ux.includes(`data-tour="${anchor}"`), anchor);
  assert.equal(ux.split('data-tour="ux-templates"').length - 1, 2, 'the templates section is marked in every state');
  assert.ok(ux.includes('offerTour(UX_TOUR, { busy: this._addSaving })') && ux.includes('.tour=${UX_TOUR}'));
  const mol = read('../plugins/selectMolecule.ts');
  const molAnchors = anchorsOf('MOLECULES_TOUR');
  assert.equal(molAnchors.length, 6);
  for (const anchor of molAnchors) assert.ok(mol.includes(`data-tour="${anchor}"`), anchor);
  assert.ok(mol.includes('if (this._tourOffered || !this.group || !this.files.length) return;'), 'offered only with a molecule selected');
  assert.ok(mol.includes('.tour=${MOLECULES_TOUR}'), 'the "?" works with nothing selected too');
});

test('the Module tour (l5): every anchor marked, the "?" on every view, offered once there are modules', () => {
  const tours = read('tours.ts');
  const start = tours.indexOf('export const MODULE_TOUR');
  const anchors = [...tours.slice(start, tours.indexOf('\n};', start)).matchAll(/data-tour="([\w-]+)"/gu)].map(m => m[1]);
  assert.equal(anchors.length, 7);
  const panel = read('../plugins/selectModule.ts');
  for (const anchor of anchors) assert.ok(panel.includes(`data-tour="${anchor}"`), anchor);
  assert.equal(panel.split('this._renderNav(').length - 1, 3, 'list, one module and new: all with the "?"');
  assert.ok(!panel.includes('<aura--plugins--nav-header-102020\n                    .fixedLabel'), 'no navigator left without it');
  assert.ok(panel.includes('offerTour(MODULE_TOUR, { busy: false })') && panel.includes('.tour=${MODULE_TOUR}'));
});

test('the menu editor tour: every anchor marked; the Module tour ends on the menu and goes on in the editor', () => {
  const tours = read('tours.ts');
  const start = tours.indexOf('export const MENU_EDITOR_TOUR');
  const anchors = [...tours.slice(start, tours.indexOf('\n};', start)).matchAll(/data-tour="([\w-]+)"/gu)].map(m => m[1]);
  assert.equal(anchors.length, 7);
  const editor = read('../plugins/pluginMenuEditor.ts');
  for (const anchor of anchors) assert.ok(editor.includes(`data-tour="${anchor}"`), anchor);
  assert.ok(editor.includes('continueTour(MODULE_TOUR, MENU_EDITOR_TOUR, { busy: this._busy })'));
  assert.ok(editor.includes('.tour=${MENU_EDITOR_TOUR}'));
  const moduleTour = tours.slice(tours.indexOf('export const MODULE_TOUR'), tours.indexOf('export const MENU_EDITOR_TOUR'));
  assert.ok(moduleTour.includes("tryKey: 'tour.module.menuTry'"), 'the last Module step invites to open the editor');
});

test('the Marketplace tour (l6): every anchor marked in the service, offered once, reopened by the "?"', () => {
  const tours = read('tours.ts');
  const start = tours.indexOf('export const MARKETPLACE_TOUR');
  const anchors = [...tours.slice(start, tours.indexOf('\n};', start)).matchAll(/data-tour="([\w-]+)"/gu)].map(m => m[1]);
  assert.equal(anchors.length, 7);
  const panel = read('../services/serviceMarketplace.ts');
  // The job card's mark is an expression: the preview card of the new-job screen carries none.
  for (const anchor of anchors) assert.ok(panel.includes(`data-tour="${anchor}"`) || panel.includes(`'${anchor}'`), anchor);
  assert.ok(panel.includes('offerTour(MARKETPLACE_TOUR,') && panel.includes('.tour=${MARKETPLACE_TOUR}'));
});

test('every tour id carries the project prefix (one browser record is shared by the tours of every project)', () => {
  const ids = [...read('tours.ts').matchAll(/^ {2}id: '([^']+)',$/gmu)].map(m => m[1]);
  assert.equal(ids.length, 12);
  for (const id of ids) assert.match(id, /^102020-[A-Za-z]+$/u, id);
  assert.equal(new Set(ids).size, ids.length, 'no two tours share an id');
});

test('the Organizations tour (l6): every anchor marked, the "?" on every view, offered once there are organizations', () => {
  const tours = read('tours.ts');
  const start = tours.indexOf('export const ORGANIZATIONS_TOUR');
  const anchors = [...tours.slice(start, tours.indexOf('\n};', start)).matchAll(/data-tour="([\w-]+)"/gu)].map(m => m[1]);
  assert.equal(anchors.length, 5);
  const panel = read('../plugins/selectOrganization.ts');
  for (const anchor of anchors) assert.ok(panel.includes(`data-tour="${anchor}"`), anchor);
  assert.equal(panel.split('this._renderNav(').length - 1, 3, 'every view has the "?"');
  assert.ok(panel.includes('offerTour(ORGANIZATIONS_TOUR, { busy: false })') && panel.includes('.tour=${ORGANIZATIONS_TOUR}'));
});

test('the Draft tour (l5 service): every anchor marked, the "?" in the actions and in the data view, offered only when visible', () => {
  const tours = read('tours.ts');
  const start = tours.indexOf('export const DRAFT_TOUR');
  const anchors = [...tours.slice(start, tours.indexOf('\n};', start)).matchAll(/data-tour="([\w-]+)"/gu)].map(m => m[1]);
  assert.equal(anchors.length, 8);
  const service = read('../services/serviceDraft.ts');
  for (const anchor of anchors) assert.ok(service.includes(`data-tour="${anchor}"`), anchor);
  assert.equal(service.split('.tour=${DRAFT_TOUR}').length - 1, 2, 'the "?" in the main view and in the data view');
  assert.ok(service.includes('if (!this.getClientRects().length) { this._tourOffered = false; return; }'), 'a hidden service does not offer');
  assert.ok(service.includes("offerTour(DRAFT_TOUR, { busy: this._phase !== 'idle' })"));
});

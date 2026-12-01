/// <mls fileReference="_102020_/l2/aura/tour/tours.ts" enhancement="_blank" />
// The guided tours of this project's Studio panels, as data for the common engine (102027 l2/tour). Each step points
// at an element by a `data-tour` mark the panels carry, so the tour follows the layout instead of positions; the
// words live in tourMessages.ts, next to this file.

import type { TourDef } from '/_102027_/l2/tour/tourCore.js';
import { TOUR_MESSAGES } from '/_102020_/l2/aura/tour/tourMessages.js';

/** The Genome (l3): choose the page, select, inspect, the tree, the AI, the versions. */
export const GENOME_TOUR: TourDef = {
  id: '102020-genome',
  version: 2,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.genome.kicker',
    titleKey: 'tour.genome.welcomeTitle',
    lineKeys: ['tour.genome.welcome1', 'tour.genome.welcome2', 'tour.genome.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="genome-pages"]', titleKey: 'tour.genome.pagesTitle', textKey: 'tour.genome.pagesText' },
    {
      // The app region of the client shell (102033) is the page itself; the mark comes first when a panel sets it.
      anchor: '[data-tour="genome-app"], main[data-region="content"]',
      titleKey: 'tour.genome.appTitle', textKey: 'tour.genome.appText', tryKey: 'tour.genome.appTry', advanceOn: 'selection',
    },
    { anchor: '[data-tour="genome-inspect"]', titleKey: 'tour.genome.inspectTitle', textKey: 'tour.genome.inspectText', openTab: 'visual' },
    { anchor: '[data-tour="genome-tree"]', titleKey: 'tour.genome.treeTitle', textKey: 'tour.genome.treeText', openTab: 'visual' },
    { anchor: '[data-tour="genome-tab-ai"]', titleKey: 'tour.genome.aiTitle', textKey: 'tour.genome.aiText', openTab: 'ai' },
    // The Page tab, one step per block (a block that is not on screen — e.g. the switches outside the client app's
    // studio mode — is skipped).
    { anchor: '[data-tour="genome-page-info"]', titleKey: 'tour.genome.pageInfoTitle', textKey: 'tour.genome.pageInfoText', openTab: 'page' },
    { anchor: '[data-tour="genome-device"]', titleKey: 'tour.genome.deviceTitle', textKey: 'tour.genome.deviceText', openTab: 'page' },
    { anchor: '[data-tour="genome-theme"]', titleKey: 'tour.genome.themeTitle', textKey: 'tour.genome.themeText', openTab: 'page' },
    { anchor: '[data-tour="genome-advanced"]', titleKey: 'tour.genome.advancedTitle', textKey: 'tour.genome.advancedText', openTab: 'page' },
    { anchor: '[data-tour="genome-versions"]', titleKey: 'tour.genome.versionsTitle', textKey: 'tour.genome.versionsText', openTab: 'page' },
  ],
};

/**
 * The Design System (l5). One tour for the three views of the panel: the list (all design systems), one design
 * system, and a new one — the steps of the view not on screen are skipped.
 */
export const DESIGN_SYSTEM_TOUR: TourDef = {
  id: '102020-designSystem',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.ds.kicker',
    titleKey: 'tour.ds.welcomeTitle',
    lineKeys: ['tour.ds.welcome1', 'tour.ds.welcome2', 'tour.ds.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="ds-nav"]', titleKey: 'tour.ds.navTitle', textKey: 'tour.ds.navText' },
    { anchor: '[data-tour="ds-list"]', titleKey: 'tour.ds.listTitle', textKey: 'tour.ds.listText' },
    { anchor: '[data-tour="ds-add"]', titleKey: 'tour.ds.addTitle', textKey: 'tour.ds.addText' },
    { anchor: '[data-tour="ds-palette"]', titleKey: 'tour.ds.paletteTitle', textKey: 'tour.ds.paletteText' },
    { anchor: '[data-tour="ds-ai"]', titleKey: 'tour.ds.aiTitle', textKey: 'tour.ds.aiText' },
    { anchor: '[data-tour="ds-scope"]', titleKey: 'tour.ds.scopeTitle', textKey: 'tour.ds.scopeText' },
    { anchor: '[data-tour="ds-filter"]', titleKey: 'tour.ds.filterTitle', textKey: 'tour.ds.filterText' },
    { anchor: '[data-tour="ds-inspect"]', titleKey: 'tour.ds.inspectTitle', textKey: 'tour.ds.inspectText' },
    { anchor: '[data-tour="ds-colors"]', titleKey: 'tour.ds.colorsTitle', textKey: 'tour.ds.colorsText' },
    { anchor: '[data-tour="ds-typography"]', titleKey: 'tour.ds.typographyTitle', textKey: 'tour.ds.typographyText' },
    { anchor: '[data-tour="ds-global"]', titleKey: 'tour.ds.globalTitle', textKey: 'tour.ds.globalText' },
    { anchor: '[data-tour="ds-components"]', titleKey: 'tour.ds.componentsTitle', textKey: 'tour.ds.componentsText' },
    { anchor: '[data-tour="ds-save"]', titleKey: 'tour.ds.saveTitle', textKey: 'tour.ds.saveText' },
  ],
};

/** Assets (l5), the Media panel: the sections, uploading, finding, the files. */
export const ASSETS_TOUR: TourDef = {
  id: '102020-assets',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.assets.kicker',
    titleKey: 'tour.assets.welcomeTitle',
    lineKeys: ['tour.assets.welcome1', 'tour.assets.welcome2', 'tour.assets.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="assets-nav"]', titleKey: 'tour.assets.navTitle', textKey: 'tour.assets.navText' },
    { anchor: '[data-tour="assets-add"]', titleKey: 'tour.assets.addTitle', textKey: 'tour.assets.addText' },
    { anchor: '[data-tour="assets-toolbar"]', titleKey: 'tour.assets.toolbarTitle', textKey: 'tour.assets.toolbarText' },
    { anchor: '[data-tour="assets-categories"]', titleKey: 'tour.assets.categoriesTitle', textKey: 'tour.assets.categoriesText' },
    { anchor: '[data-tour="assets-files"]', titleKey: 'tour.assets.filesTitle', textKey: 'tour.assets.filesText' },
  ],
};

/** The Header knob (l5): the headers of the app, the default one, and the way into the editor. */
export const HEADER_TOUR: TourDef = {
  id: '102020-header',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.header.kicker',
    titleKey: 'tour.header.welcomeTitle',
    lineKeys: ['tour.header.welcome1', 'tour.header.welcome2', 'tour.header.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="header-nav"]', titleKey: 'tour.header.navTitle', textKey: 'tour.header.navText' },
    { anchor: '[data-tour="header-list"]', titleKey: 'tour.header.listTitle', textKey: 'tour.header.listText' },
    { anchor: '[data-tour="header-add"]', titleKey: 'tour.header.addTitle', textKey: 'tour.header.addText' },
    { anchor: '[data-tour="header-name"]', titleKey: 'tour.header.nameTitle', textKey: 'tour.header.nameText' },
    { anchor: '[data-tour="header-band"]', titleKey: 'tour.header.bandTitle', textKey: 'tour.header.bandText' },
    { anchor: '[data-tour="header-default"]', titleKey: 'tour.header.defaultTitle', textKey: 'tour.header.defaultText' },
    // Opening the editor hands the tour over to the editor's own (continueTour in pluginHeaderEditor).
    { anchor: '[data-tour="header-edit"]', titleKey: 'tour.header.editTitle', textKey: 'tour.header.editText', tryKey: 'tour.header.editTry' },
  ],
};

/** The header editor, in the details panel on the right: applied, preview as, brand, generate, the draft. */
export const HEADER_EDITOR_TOUR: TourDef = {
  id: '102020-headerEditor',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.headerEditor.kicker',
    titleKey: 'tour.headerEditor.welcomeTitle',
    lineKeys: ['tour.headerEditor.welcome1', 'tour.headerEditor.welcome2', 'tour.headerEditor.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="header-editor-applied"]', titleKey: 'tour.headerEditor.appliedTitle', textKey: 'tour.headerEditor.appliedText' },
    { anchor: '[data-tour="header-editor-preview-as"]', titleKey: 'tour.headerEditor.previewAsTitle', textKey: 'tour.headerEditor.previewAsText' },
    { anchor: '[data-tour="header-editor-brand"]', titleKey: 'tour.headerEditor.brandTitle', textKey: 'tour.headerEditor.brandText' },
    { anchor: '[data-tour="header-editor-request"]', titleKey: 'tour.headerEditor.requestTitle', textKey: 'tour.headerEditor.requestText' },
    { anchor: '[data-tour="header-editor-bar"]', titleKey: 'tour.headerEditor.barTitle', textKey: 'tour.headerEditor.barText' },
  ],
};

/** The UX knob (l3): the UX of the app, using molecules, and the template of the page open. */
export const UX_TOUR: TourDef = {
  id: '102020-ux',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.ux.kicker',
    titleKey: 'tour.ux.welcomeTitle',
    lineKeys: ['tour.ux.welcome1', 'tour.ux.welcome2', 'tour.ux.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="ux-nav"]', titleKey: 'tour.ux.navTitle', textKey: 'tour.ux.navText' },
    { anchor: '[data-tour="ux-list"]', titleKey: 'tour.ux.listTitle', textKey: 'tour.ux.listText' },
    { anchor: '[data-tour="ux-name"]', titleKey: 'tour.ux.nameTitle', textKey: 'tour.ux.nameText' },
    { anchor: '[data-tour="ux-molecules"]', titleKey: 'tour.ux.moleculesTitle', textKey: 'tour.ux.moleculesText' },
    { anchor: '[data-tour="ux-templates"]', titleKey: 'tour.ux.templatesTitle', textKey: 'tour.ux.templatesText' },
  ],
};

/** The Molecules knob (l3): the variants of the molecule selected on the page, the preview, the swap. */
export const MOLECULES_TOUR: TourDef = {
  id: '102020-molecules',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.molecules.kicker',
    titleKey: 'tour.molecules.welcomeTitle',
    lineKeys: ['tour.molecules.welcome1', 'tour.molecules.welcome2', 'tour.molecules.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="mol-nav"]', titleKey: 'tour.molecules.navTitle', textKey: 'tour.molecules.navText' },
    { anchor: '[data-tour="mol-empty"]', titleKey: 'tour.molecules.emptyTitle', textKey: 'tour.molecules.emptyText' },
    { anchor: '[data-tour="mol-group"]', titleKey: 'tour.molecules.groupTitle', textKey: 'tour.molecules.groupText' },
    { anchor: '[data-tour="mol-all"]', titleKey: 'tour.molecules.allTitle', textKey: 'tour.molecules.allText' },
    { anchor: '[data-tour="mol-variants"]', titleKey: 'tour.molecules.variantsTitle', textKey: 'tour.molecules.variantsText' },
    { anchor: '[data-tour="mol-module-swap"]', titleKey: 'tour.molecules.moduleSwapTitle', textKey: 'tour.molecules.moduleSwapText' },
  ],
};

/** The Module knob (l5): the modules of the project, the module the Studio edits, its variations and its menu. */
export const MODULE_TOUR: TourDef = {
  id: '102020-module',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.module.kicker',
    titleKey: 'tour.module.welcomeTitle',
    lineKeys: ['tour.module.welcome1', 'tour.module.welcome2', 'tour.module.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="module-nav"]', titleKey: 'tour.module.navTitle', textKey: 'tour.module.navText' },
    { anchor: '[data-tour="module-search"]', titleKey: 'tour.module.searchTitle', textKey: 'tour.module.searchText' },
    { anchor: '[data-tour="module-list"]', titleKey: 'tour.module.listTitle', textKey: 'tour.module.listText' },
    { anchor: '[data-tour="module-select"]', titleKey: 'tour.module.selectTitle', textKey: 'tour.module.selectText' },
    { anchor: '[data-tour="module-detail"]', titleKey: 'tour.module.detailTitle', textKey: 'tour.module.detailText' },
    { anchor: '[data-tour="module-variations"]', titleKey: 'tour.module.variationsTitle', textKey: 'tour.module.variationsText' },
    // Opening the menu editor hands the tour over to the editor's own (continueTour in pluginMenuEditor).
    { anchor: '[data-tour="module-menu"]', titleKey: 'tour.module.menuTitle', textKey: 'tour.module.menuText', tryKey: 'tour.module.menuTry' },
  ],
};

/** The menu editor of a module, in the details panel on the right. */
export const MENU_EDITOR_TOUR: TourDef = {
  id: '102020-menuEditor',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.menuEditor.kicker',
    titleKey: 'tour.menuEditor.welcomeTitle',
    lineKeys: ['tour.menuEditor.welcome1', 'tour.menuEditor.welcome2', 'tour.menuEditor.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="menu-editor-issues"]', titleKey: 'tour.menuEditor.issuesTitle', textKey: 'tour.menuEditor.issuesText' },
    { anchor: '[data-tour="menu-editor-table"]', titleKey: 'tour.menuEditor.tableTitle', textKey: 'tour.menuEditor.tableText' },
    { anchor: '[data-tour="menu-editor-hidden"]', titleKey: 'tour.menuEditor.hiddenTitle', textKey: 'tour.menuEditor.hiddenText' },
    { anchor: '[data-tour="menu-editor-home"]', titleKey: 'tour.menuEditor.homeTitle', textKey: 'tour.menuEditor.homeText' },
    { anchor: '[data-tour="menu-editor-landings"]', titleKey: 'tour.menuEditor.landingsTitle', textKey: 'tour.menuEditor.landingsText' },
    { anchor: '[data-tour="menu-editor-preview"]', titleKey: 'tour.menuEditor.previewTitle', textKey: 'tour.menuEditor.previewText' },
    { anchor: '[data-tour="menu-editor-bar"]', titleKey: 'tour.menuEditor.barTitle', textKey: 'tour.menuEditor.barText' },
  ],
};

/**
 * The Marketplace (l6, service on the right): jobs to take and packs to add. The steps of Explore — filters, the job
 * and pack cards — are skipped on the other screens (Mine, a job, a pack, a new job).
 */
export const MARKETPLACE_TOUR: TourDef = {
  id: '102020-marketplace',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.marketplace.kicker',
    titleKey: 'tour.marketplace.welcomeTitle',
    lineKeys: ['tour.marketplace.welcome1', 'tour.marketplace.welcome2', 'tour.marketplace.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="mk-tabs"]', titleKey: 'tour.marketplace.tabsTitle', textKey: 'tour.marketplace.tabsText' },
    { anchor: '[data-tour="mk-search"]', titleKey: 'tour.marketplace.searchTitle', textKey: 'tour.marketplace.searchText' },
    { anchor: '[data-tour="mk-show"]', titleKey: 'tour.marketplace.showTitle', textKey: 'tour.marketplace.showText' },
    { anchor: '[data-tour="mk-job"]', titleKey: 'tour.marketplace.jobTitle', textKey: 'tour.marketplace.jobText' },
    { anchor: '[data-tour="mk-pack"]', titleKey: 'tour.marketplace.packTitle', textKey: 'tour.marketplace.packText' },
    { anchor: '[data-tour="mk-from-task"]', titleKey: 'tour.marketplace.fromTaskTitle', textKey: 'tour.marketplace.fromTaskText' },
    { anchor: '[data-tour="mk-new-job"]', titleKey: 'tour.marketplace.newJobTitle', textKey: 'tour.marketplace.newJobText' },
  ],
};

/** The Organizations knob of Explore Projects (l6): the organizations, the one in use, its summary and description. */
export const ORGANIZATIONS_TOUR: TourDef = {
  id: '102020-organizations',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.org.kicker',
    titleKey: 'tour.org.welcomeTitle',
    lineKeys: ['tour.org.welcome1', 'tour.org.welcome2', 'tour.org.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="org-nav"]', titleKey: 'tour.org.navTitle', textKey: 'tour.org.navText' },
    { anchor: '[data-tour="org-search"]', titleKey: 'tour.org.searchTitle', textKey: 'tour.org.searchText' },
    { anchor: '[data-tour="org-list"]', titleKey: 'tour.org.listTitle', textKey: 'tour.org.listText' },
    { anchor: '[data-tour="org-summary"]', titleKey: 'tour.org.summaryTitle', textKey: 'tour.org.summaryText' },
    { anchor: '[data-tour="org-description"]', titleKey: 'tour.org.descriptionTitle', textKey: 'tour.org.descriptionText' },
  ],
};

/** The Draft service (l5): saving, publishing and discarding the work, the test data, and the tree of drafts. */
export const DRAFT_TOUR: TourDef = {
  id: '102020-draft',
  version: 1,
  messages: TOUR_MESSAGES,
  welcome: {
    kickerKey: 'tour.draft.kicker',
    titleKey: 'tour.draft.welcomeTitle',
    lineKeys: ['tour.draft.welcome1', 'tour.draft.welcome2', 'tour.draft.welcome3'],
  },
  steps: [
    { anchor: '[data-tour="draft-save"]', titleKey: 'tour.draft.saveTitle', textKey: 'tour.draft.saveText' },
    { anchor: '[data-tour="draft-publish"]', titleKey: 'tour.draft.publishTitle', textKey: 'tour.draft.publishText' },
    { anchor: '[data-tour="draft-discard"]', titleKey: 'tour.draft.discardTitle', textKey: 'tour.draft.discardText' },
    { anchor: '[data-tour="draft-reset-db"]', titleKey: 'tour.draft.resetDbTitle', textKey: 'tour.draft.resetDbText' },
    { anchor: '[data-tour="draft-data"]', titleKey: 'tour.draft.dataTitle', textKey: 'tour.draft.dataText' },
    { anchor: '[data-tour="draft-tree"]', titleKey: 'tour.draft.treeTitle', textKey: 'tour.draft.treeText' },
    { anchor: '[data-tour="draft-node"]', titleKey: 'tour.draft.nodeTitle', textKey: 'tour.draft.nodeText' },
    { anchor: '[data-tour="draft-data-view"]', titleKey: 'tour.draft.dataViewTitle', textKey: 'tour.draft.dataViewText' },
  ],
};

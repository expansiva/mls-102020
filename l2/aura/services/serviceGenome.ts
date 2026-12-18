/// <mls fileReference="_102020_/l2/aura/services/serviceGenome.ts" enhancement="_102027_/l2/enhancementLit"/>

import { html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { ServiceBase, IService, IToolbarContent, IServiceMenu } from '/_102027_/l2/serviceBase.js';
import { subscribe, unsubscribe } from '/_102029_/l2/collabState.js';
import { AuraInitState, getAuraState, getAuraEdit, setAuraState, saveAuraProject, moduleScopeTitle, IAuraPage, type IAuraEditSelection } from '/_102020_/l2/aura/helpers/auraState.js';
import { sitesPageNumber, withUxFolder } from '/_102020_/l2/aura/helpers/pageCombination.js';
import { skills as listOfGroups } from '/_102020_/l2/aura/molecules/skills/index.js';
import { replaceComponentTag } from '/_102020_/l2/aura/helpers/moleculeTagSwap.js';
import { appliedVariantIndex, groupMoleculeVariants, type IMoleculeVariant, type MoleculeOrigin } from '/_102020_/l2/aura/helpers/moleculeVariants.js';
import { convertFileToTag, isPageFile } from '/_102020_/l2/utils.js';
import { getLastOpenedFiles, saveOpenedFile, openElementInServiceDetails } from '/_102027_/l2/libCommom.js';
import { createModel } from '/_102027_/l2/libModel.js';
import { getConfigProject } from '/_102027_/l2/libProjectConfig.js';
import { navigateAppToPage } from '/_102020_/l2/aura/helpers/pageNavigation.js';
import { compileAndApplyLiveUpdate, resetLiveUpdateDedup } from '/_102020_/l2/aura/studio/studioLiveUpdate.js';
import { compileAfterEdit, deriveSharedFolder, findPageElement, persistLocalEdit, resolveEditTarget, targetForFile, type IStudioEditTarget } from '/_102020_/l2/aura/studio/studioEditTarget.js';
import { recordEditInDefs } from '/_102020_/l2/aura/studio/studioDefsHistory.js';
import { ensurePageVersion, notePageEdit, versionedPage } from '/_102020_/l2/aura/studio/pageVersions.js';
import { isPageInReview } from '/_102020_/l2/aura/studio/studioPageReview.js';
import { t as tStudio, tr } from '/_102020_/l2/aura/studio/studioMessages.js';
import { resolveStructuralAnchor, scanTemplateTree } from '/_102020_/l2/aura/studio/studioClassEdit.js';
import { currentEditHost } from '/_102033_/l2/cbe/studioEditSlot.js';
import { MoleculePreview, moleculeModuleUrl } from '/_102020_/l2/aura/studio/studioMoleculePreview.js';
import { MoleculeCatalog, catalogFileOf } from '/_102020_/l2/aura/studio/studioMoleculeCatalog.js';
import { getGroupLabel, groupLabels } from '/_102020_/l2/aura/molecules/skills/groupLabels.js';
import { getMessageKey } from '/_102029_/l2/libCommom.js';

import '/_102020_/l2/aura/widgets/auraSelectKnob.js';
import '/_102020_/l2/aura/widgets/auraServiceIntro.js';
import '/_102020_/l2/aura/plugins/selectPage.js';
// selectLayout / selectLayoutRules are kept in the repo but no longer mounted: a UX is now a set of
// templates per page (selectUx), and the component rules come from the template.
import '/_102020_/l2/aura/plugins/selectUx.js';
import '/_102020_/l2/aura/plugins/selectMolecule.js';
import type { ICreate, ICustomize, IImprove, IModuleSwap, IRevert, IRevertFrom, IStaleImport } from '/_102020_/l2/aura/plugins/selectMolecule.js';
import { improvePrompt, routeOfRun, routeWrites } from '/_102020_/l2/aura/helpers/moleculeImprove.js';
import { copyNameProblem, groupByModule, importsSpecifier, isProjectPageFile, moleculeImportSpecifier, parseCopiedFrom, repointImport, staleMoleculeImports, suggestCopyName, unrepointableImports, type IStaleMoleculeImport } from '/_102020_/l2/aura/helpers/moleculeLocalize.js';
import { customizeAllOrNothing, repointAllOrNothing, type IRepointDeps, type IRepointFailure } from '/_102020_/l2/aura/helpers/moleculeCustomizeCore.js';
import { executeBeforePromptStream, loadAgent } from '/_102027_/l2/aiAgentOrchestration.js';
import { createThread, getUserId } from '/_102025_/l2/collabMessagesHelper.js';
import { addMessages, addOrUpdateTask, getMessage as getStoredMessage, getTask as getStoredTask, getThreadByName } from '/_102025_/l2/collabMessagesIndexedDB.js';
import { msgGetMessage, msgGetTaskUpdate } from '/_102025_/l2/shared/api.js';
import { prepareTaskCard } from '/_102020_/l2/aura/helpers/agentTaskCard.js';
import { openTaskDetailsTab } from '/_102033_/l2/cbe/runtimeMessagesEnvironment.js';
import { getTemporaryContext } from '/_102027_/l2/aiAgentHelper.js';
import { moleculeTagsIn } from '/_102020_/l2/aura/plugins/editBatchCore.js';
import { commitPageSource, snapshotPageFile } from '/_102020_/l2/aura/agentEditPage/editPageIo.js';

/** A molecule or page file, by where it lives. */
type IMoleculeRef = { project: number; folder: string; shortName: string };

// ─── i18n ─────────────────────────────────────────────────────────────
/// **collab_i18n_start**
// Display-only: the "layout" knob reads UX (full name on the tooltip). Internally everything is
// still layout (config keys, folders, args). The UI (design system) knob lives at project scope
// (l6 · serviceExploreProjects) — the genome only READS the selected DS.
const message_en = {
    svcTitle: 'Genome',
    intro: 'Choose the page, UX and molecules to inspect.',
    page: 'Pages',
    layout: 'UX',
    layoutFull: 'User Experience (layout)',
    molecules: 'Molecules',
    noPageSelected: 'No page selected',
    notAPage: 'Current file is not a page',
    // Why a knob is off. A dimmed control that says nothing sends the user looking for the defect in
    // the wrong place — every one of these is a different cause with a different fix.
    offNoProject: 'No project in context',
    offNoLayouts: 'This project declares no layout in project.json',
    offNoSelection: 'Nothing selected in the preview',
    offNotAMolecule: 'The selected element is not a molecule',
    offNoGroupMolecules: 'No molecule of this group was loaded (mls-102040)',
};
type MessageType = typeof message_en;
const messages: Record<string, MessageType> = {
    en: message_en,
    pt: {
        svcTitle: 'Genome',
        intro: 'Escolha a página, a UX e as moléculas para inspecionar.',
        page: 'Páginas',
        layout: 'UX',
        layoutFull: 'User Experience (layout)',
        molecules: 'Moléculas',
        noPageSelected: 'Nenhuma página selecionada',
        notAPage: 'O arquivo atual não é uma página',
        offNoProject: 'Nenhum projeto em contexto',
        offNoLayouts: 'Este projeto não declara nenhum layout no project.json',
        offNoSelection: 'Nada selecionado no preview',
        offNotAMolecule: 'O elemento selecionado não é uma molécula',
        offNoGroupMolecules: 'Nenhuma molécula deste grupo foi carregada (mls-102040)',
    },
    es: {
        svcTitle: 'Genome',
        intro: 'Elige la página, la UX y las moléculas para inspeccionar.',
        page: 'Páginas',
        layout: 'UX',
        layoutFull: 'User Experience (layout)',
        molecules: 'Moléculas',
        noPageSelected: 'Ninguna página seleccionada',
        notAPage: 'El archivo actual no es una página',
        offNoProject: 'Ningún proyecto en contexto',
        offNoLayouts: 'Este proyecto no declara ningún layout en project.json',
        offNoSelection: 'Nada seleccionado en la vista previa',
        offNotAMolecule: 'El elemento seleccionado no es una molécula',
        offNoGroupMolecules: 'Ninguna molécula de este grupo fue cargada (mls-102040)',
    },
};
/// **collab_i18n_end**

// ─── Types ───────────────────────────────────────────────────────────

interface IModule {
    name: string;
    path: string;
}

interface IKnobConfig {
    key: string;
    min: number;
    max: number;
    labels: Record<number, string>;
    disabled?: boolean;
    /** Message key explaining why it is off — the tooltip, and the console line next to it. */
    reason?: keyof MessageType;
}

// ─── Static configs ───────────────────────────────────────────────────

const DISABLED_CONFIG = (key: string, reason?: keyof MessageType): IKnobConfig => ({
    key,
    min: 1,
    max: 1,
    labels: {},
    disabled: true,
    reason,
});

/**
 * The project whose molecules this service offers.
 *
 * Its files have to be IN `mls.stor.files` for `_getMolecules` to find anything, and the stor only
 * carries the projects of the app that is running — which does not necessarily depend on this one.
 */
const MOLECULES_PROJECT = 102040;

/** How often "Nova molécula" looks for the new molecule, and for how long, after the agent's checkpoint. */
const CREATE_WATCH_INTERVAL_MS = 3000;
const CREATE_WATCH_MS = 20 * 60 * 1000;

// ─── Service ─────────────────────────────────────────────────────────

@customElement('aura--services--service-genome-102020')
export class ServiceGenome102020 extends ServiceBase {

    public details: IService = {
        icon: '&#xf568',
        state: 'foreground',
        position: 'right',
        tooltip: 'Genome',
        visible: true,
        widget: '_102020_/l2/aura/services/serviceGenome',
        level: [3],
    };

    public onClickMain(_op: string): void { }

    public menu: IServiceMenu = {
        title: '',
        main: {},
        tools: {},
        tabs: undefined,
        onClickMain: this.onClickMain.bind(this),
    };

    async onServiceClick(_visible: boolean, _reinit: boolean, _el: IToolbarContent | null) {
        this._pageReloadToken += 1; // re-scan the page list on each service (re)open
        const file = await this._pageInContext();
        // BEFORE the layout knob, and that order is the fix: `_initLayoutKnob` reads the project, and
        // the project of this service is settled by the file in the l3 and the module it implies.
        // Running it first asked a question nobody had answered yet, once per service open.
        await this._trySetActualModule(file);
        await this._updateCurrentPage(file);
        await this._initLayoutKnob();
        // The DS is chosen at project scope (l5) — reconcile whatever was picked/edited there.
        await this._syncWithProjectDs();
        await this._diagnose('onServiceClick');
    }

    /** nav-3 menu title: project + module this service is acting on. Prefers the module of the
     *  page ON SCREEN (fresher than aura state, which only follows the l5 module knob) — but a
     *  folder's first segment is only a MODULE when the ACTIVE project declares it, the same
     *  guard _trySetActualModule uses. A leftover l3 file from another project would otherwise
     *  print a module that does not belong to this project. */
    private _updateMenuTitle(): void {
        const segment = (this._currentPageFile?.folder ?? '').split('/')[0];
        const fromPage = segment && this._moduleNames.includes(segment) ? segment : null;
        this.menu.title = moduleScopeTitle(fromPage);
        this.menu.updateTitle?.();
    }

    // ─── State ────────────────────────────────────────────────────────

    @state() private msg: MessageType = message_en;

    @state() private _layoutValue: number | null = 0;
    @state() private _currentPageFile: mls.stor.IFileInfo | null = null;
    @state() private _isPageContext: boolean = true;
    @state() private _moleculesValue: number | null = null;
    @state() private _selectedKnob: string = 'page';

    @state() private _pageValue: number | null = 0;
    @state() private _pageConfig: IKnobConfig = { key: 'page', min: 0, max: 1, labels: { 0: 'All', 1: '+' } };
    @state() private _pageReloadToken: number = 0;
    private _pageEntries: Array<{ name: string; file: mls.stor.IFileInfo }> = [];
    private _moduleNames: string[] = [];
    private _moduleNamesProject: number | null = null;

    @state() private _layoutConfig: IKnobConfig = DISABLED_CONFIG('layout');

    @state() private _moleculesConfig: IKnobConfig = DISABLED_CONFIG('molecules');
    @state() private _selectedMoleculeGroup: string = '';
    @state() private _selectedMoleculeGroupDescription: string = '';
    @state() private _selectedMoleculeFiles: mls.stor.IFileInfo[] = [];
    /** Where each of `_selectedMoleculeFiles` lives, index for index. */
    @state() private _selectedMoleculeOrigins: MoleculeOrigin[] = [];
    @state() private _oldSelectedTag: string = '';
    @state() private _moleculeError: string = '';
    @state() private _moleculeReplaceMode: 'selected' | 'all' = 'selected';
    // After a swap: the other pages of the module still using the old molecule, offered to be swapped too.
    @state() private _moduleSwap: IModuleSwap | null = null;
    /** "Personalizar" of the applied library variant, as the panel shows it (null = only the button). */
    @state() private _customize: ICustomize | null = null;
    /** "Alterar com IA" of the applied project variant (null = only the button). */
    @state() private _improve: IImprove | null = null;
    /** "Nova molécula" in the selected element's group (null = only the button). */
    @state() private _create: ICreate | null = null;
    private _createWatch: ReturnType<typeof setInterval> | null = null;
    /**
     * The task of the last agent run of the panel, from the moment the agent creates it (not when it
     * ends: the runs take minutes and the user follows them in the task card), and which flow it is for.
     */
    @state() private _agentTask: { flow: 'customize' | 'improve' | 'create'; task: mls.msg.TaskData; message?: mls.msg.Message } | null = null;
    /** What "Personalizar" needs that the panel does not: the library file and the files to rewrite. */
    private _customizeRun: { base: { project: number; folder: string; shortName: string }; tag: string; files: Array<{ project: number; folder: string; shortName: string }> } | null = null;
    /** The page on screen still imports the library version of the selected molecule, which the project has a copy of. */
    @state() private _staleImport: IStaleImport | null = null;
    /** "Voltar para a biblioteca" of the applied project copy, as the panel shows it (null = only the button). */
    @state() private _revert: IRevert | null = null;
    /** Where the applied project variant was copied from, when it was (null = no button). */
    @state() private _revertFrom: IRevertFrom | null = null;
    /** What the way back needs that the panel does not: the copy, its origin and the files that import the copy. */
    private _revertRun: { copy: IMoleculeRef; origin: IMoleculeRef; files: IMoleculeRef[] } | null = null;
    private _staleImportRun: { files: Array<{ file: { project: number; folder: string; shortName: string }; items: IStaleMoleculeImport[] }> } | null = null;
    private _agentThread: Promise<any> | null = null;
    /** The tag "só nesta página" swapped the element to: its answer stays while that element is selected. */
    private _customizeKeepTag = '';
    /** The variant shown on the page without being applied (hover/focus in the panel); null = none. */
    @state() private _moleculePreviewValue: number | null = null;
    /** The variant whose on-screen preview could not be shown, for the panel to say so. */
    @state() private _moleculePreviewUnavailable: number | null = null;
    private readonly _moleculePreview = new MoleculePreview();
    private readonly _moleculeCatalog = new MoleculeCatalog();
    @state() private _actualPage: mls.editor.IModelBase | null = null;

    // ─── Selection ────────────────────────────────────────────────────
    //
    // The selection happens IN THE APP: the in-place editor (studioEditor) publishes
    // `aura.edit.selection`, which carries more than a tag — the page's own file and WHICH occurrence
    // of the tag it is, which is what the swap needs to rewrite the right one.

    /** The last selection published by the in-place editor. */
    @state() private _studioSelection: IAuraEditSelection | null = null;

    handleIcaStateChange(key: string, value: any) {
        if (key === 'aura.edit.selection') {
            const selection = (value ?? getAuraEdit().selection) as IAuraEditSelection | null;
            this._studioSelection = selection;
            this._oldSelectedTag = selection?.tag ?? '';
            void this._onPreviewSelectedElementChanged(selection?.tag ?? '');
        }
        if (key === 'aura.actualPage') void this._followPageOnScreen(value as IAuraPage | null);
    }

    /** Which page-on-screen change is the current one: the context refresh awaits, and tabs can switch meanwhile. */
    private _followToken = 0;
    /**
     * The page being followed and the `project:module` whose page list was asked for. Both are written BEFORE any
     * await: comparing against `_currentPageFile` (written after them) re-asked the list on every reload of it, and
     * the reload's automatic select came back here — a loop that froze the tab.
     */
    private _followedPage = '';
    private _pageListKey = '';

    /**
     * The page on screen changed without a file being opened — switching between nav3 tabs already open re-seeds
     * the Aura state from the tab's page, and nothing else tells this service. The panel takes that page as its
     * context, the same steps as `onServiceClick`; the page is NOT opened again (it is already on screen) and the
     * l3/l4 file editors are left alone.
     */
    private async _followPageOnScreen(page: IAuraPage | null): Promise<void> {
        // A module switch publishes null before the new page: only a real page moves the context.
        if (!page?.folder || !page.shortName) return;
        const pageId = `${page.project}:${page.folder}:${page.shortName}`;
        if (pageId === this._followedPage) return;
        this._followedPage = pageId;
        this._clearMoleculePreview();
        this._moleculeCatalog.close();
        // Another module (or project): the page knob lists the pages of the module it loaded, and choosing one of
        // those would navigate the app back to that module. Its list is re-read; within the module only the value moves.
        const listKey = `${page.project}:${page.folder.split('/')[0]}`;
        if (listKey !== this._pageListKey) {
            this._pageListKey = listKey;
            // Until the new list arrives (the knob panel may not even be mounted), the old entries must not be opened.
            this._pageEntries = [];
            this._pageValue = 0;
            this._pageReloadToken += 1;
        } else {
            this._syncPageValue();
        }
        const token = ++this._followToken;
        const file = { project: page.project, shortName: page.shortName, folder: page.folder, level: page.level, extension: page.extension } as mls.stor.IFileInfo;
        await this._trySetActualModule(file);
        if (token !== this._followToken) return;
        await this._updateCurrentPage(file);
        await this._initLayoutKnob();
        if (token !== this._followToken) return;
        this.requestUpdate();
    }

    // ─── Layout init from project.js ─────────────────────────────────

    /**
     * The project this service is acting on, and the config it declares.
     *
     * `getAuraState().actualProject` is written by the KNOBS (and seeded on studio entry), so it is
     * empty whenever nobody went through one — while `mls.actualProject` is the platform's own and is
     * always there. Reading only the first one is why the layout knob could stay disabled on a
     * perfectly normal project: the config never loaded, and nothing said so. `_loadModuleNames`, two
     * methods below, already used `mls.actualProject`; this aligns them.
     */
    private async _loadProjectConfig(): Promise<any> {
        const project = getAuraState().actualProject || mls.actualProject;
        if (!project) {
            console.warn('[serviceGenome] no project in context: the layout knob stays off');
            return null;
        }
        try {
            return await getConfigProject(project) ?? null;
        } catch (error) {
            console.warn(`[serviceGenome] could not read the config of ${project}`, error);
            return null;
        }
    }

    private async _initLayoutKnob() {
        const config = await this._loadProjectConfig();
        const layoutsMap: Record<number, { name: string }> = config?.layouts ?? {};
        const keys = Object.keys(layoutsMap).map(Number).sort((a, b) => a - b);
        if (!keys.length) {
            // It used to `return` here, leaving whatever config was there — which on the first run is
            // the disabled one, with no word about it. Two different causes, two different sentences,
            // and both on screen in the tooltip.
            this._layoutConfig = DISABLED_CONFIG('layout', config ? 'offNoLayouts' : 'offNoProject');
            console.warn(`[serviceGenome] layout knob off: ${config ? 'the project declares no layouts' : 'no project config'}`);
            // @ts-ignore
            this.requestUpdate();
            return;
        }

        const labels: Record<number, string> = { 0: 'All' };
        keys.forEach(k => { labels[k] = layoutsMap[k].name; });
        // Last slot = "+ Add layout".
        const addSlot = keys[keys.length - 1] + 1;
        labels[addSlot] = '+';

        this._layoutConfig = { key: 'layout', min: 0, max: addSlot, labels };
        const stateLayout = getAuraState().actualLayout;
        this._layoutValue = (stateLayout !== null && stateLayout > 0 && stateLayout < addSlot) ? stateLayout : 0;
        // @ts-ignore
        this.requestUpdate();
    }

    // ─── Molecule Logic ───────────────────────────────────────────────

    /**
     * Puts the molecule project's file list in the stor before anything looks for it.
     *
     * `_getMolecules` reads `mls.stor.files`, and the stor carries the projects of the app that is
     * RUNNING. The molecules live in another project, which the app under preview does not
     * necessarily depend on — so the scan came back empty and the knob stayed off as if the element
     * were not a molecule. Same call `resolveEditTarget` makes for the page's own project:
     * idempotent, and cheap once it is there.
     */
    private async _ensureMoleculesLoaded(): Promise<void> {
        try {
            await mls.stor.server.loadProjectInfoIfNeeded(MOLECULES_PROJECT);
        } catch (error) {
            console.warn(`[serviceGenome] could not load the file list of ${MOLECULES_PROJECT}`, error);
        }
    }

    /**
     * The molecule variants of every group, one per molecule (moleculeVariants.ts). A molecule the
     * project copied or created wins over the library's, in the order tags resolve: the current
     * project, its dependencies, then the molecules project this service loads on its own.
     */
    private _getMolecules(): Map<string, IMoleculeVariant<any>[]> {
        const current = mls.actualProject ?? null;
        let dependencies: number[] = [];
        if (current) {
            try {
                dependencies = mls.l5.getProjectDependencies(current, false) ?? [];
            } catch (error) {
                console.warn(`[serviceGenome] could not read the dependencies of ${current}`, error);
            }
        }
        const order = [...(current ? [current] : []), ...dependencies, MOLECULES_PROJECT];
        return groupMoleculeVariants(Object.values(mls.stor.files) as any[], current, order);
    }

    private _isWebComponent(tag: string): boolean {
        return !!(tag && typeof tag === 'string' && tag.includes('-'));
    }

    private _extractGroupFromTag(tag: string): string | null {
        if (!tag.includes('-')) return null;
        return tag.split('-')[0];
    }

    private async _onPreviewSelectedElementChanged(tag: string) {
        // Another selection: a preview of the previous one must not stay on the page.
        this._clearMoleculePreview();
        // The offer to swap in the other pages was about the previous swap.
        if (this._moduleSwap && !this._moduleSwap.busy) this._moduleSwap = null;
        // "Personalizar" belongs to the variant that was applied; a run in progress keeps going, and so
        // does the answer of "só nesta página" while the element it swapped is the one selected (the
        // swap remounts the page, and the editor publishes the selection again).
        const keepPageDone = this._customize?.step === 'done' && this._customize.mode === 'page' && this._customizeKeepTag === tag;
        // Losing the selection is not choosing something else: the panel goes away (the editor clears its
        // selection when its region is hidden, or the user clicked off), and selecting the element again must
        // find the run's answer still there. Only ANOTHER element resets them.
        const deselected = !tag;
        if (!deselected && this._customize?.step !== 'running' && !keepPageDone) { this._customize = null; this._customizeRun = null; this._customizeKeepTag = ''; }
        if (!deselected && this._improve?.step !== 'running') this._improve = null;
        if (!deselected && this._revert?.step !== 'running') { this._revert = null; this._revertRun = null; }
        if (this._revert?.step !== 'running') this._revertFrom = null;
        if (!this._staleImport?.busy) { this._staleImport = null; this._staleImportRun = null; }
        // Its catalog belongs to the group that was selected.
        if (!tag || this._extractGroupFromTag(tag) !== this._selectedMoleculeGroup) this._moleculeCatalog.close();
        await this._ensureMoleculesLoaded();
        const isWC = this._isWebComponent(tag);
        const groupsMolecules = this._getMolecules();
        const actualGroup = this._extractGroupFromTag(tag);

        if (!isWC || !actualGroup || !groupsMolecules.get(actualGroup)) {
            // THREE causes, three sentences: nothing is selected, what is selected is not a molecule,
            // or it is one and the catalog of its group did not load. Only the middle one is about
            // the element — saying it for the third sent the user looking at their markup.
            const reason: keyof MessageType = !tag
                ? 'offNoSelection'
                : (!isWC || !actualGroup) ? 'offNotAMolecule' : 'offNoGroupMolecules';
            if (reason === 'offNoGroupMolecules') {
                console.warn(`[serviceGenome] <${tag}> is a molecule of '${actualGroup}', but no molecule of that group is in the stor`);
            }
            this._moleculesConfig = DISABLED_CONFIG('molecules', reason);
            this._moleculesValue = null;
            this._selectedMoleculeGroup = '';
            this._selectedMoleculeGroupDescription = '';
            this._selectedMoleculeFiles = [];
            this._selectedMoleculeOrigins = [];
            this._moleculeError = '';
            // The knob the user is on stays: Molecules with nothing to offer shows its empty state (select a
            // web component), and selecting a molecule again fills it in place. Jumping to UX took the user
            // somewhere they did not ask to go.
            // @ts-ignore
            this.requestUpdate();
            void this._checkStaleImports();
            void this._diagnose('selection changed (no molecule)');
            return;
        }

        const variants = groupsMolecules.get(actualGroup)!;
        const widgetsFromGroup = variants.map((variant) => variant.file);
        const groupDescription = (listOfGroups as any[]).find(
            (item: any) => item.name.toLowerCase() === actualGroup
        )?.description || '';

        const labels: Record<number, string> = {};
        widgetsFromGroup.forEach((item, i) => { labels[i + 1] = item.shortName; });

        this._moleculesConfig = {
            key: 'molecules',
            min: 1,
            max: widgetsFromGroup.length,
            labels,
            disabled: false,
        };

        // The whole name of the tag, not the first molecule whose name it contains (moleculeVariants).
        const currentIndex = appliedVariantIndex(tag, actualGroup, widgetsFromGroup.map((item) => item.shortName));
        if (currentIndex !== -1) {
            this._moleculesValue = currentIndex + 1;
        } else if (this._moleculesValue === null || !labels[this._moleculesValue]) {
            this._moleculesValue = 1;
        }

        this._selectedMoleculeGroup = actualGroup;
        this._selectedMoleculeGroupDescription = groupDescription;
        this._selectedMoleculeFiles = widgetsFromGroup;
        this._selectedMoleculeOrigins = variants.map((variant) => variant.origin);
        this._moleculeError = '';
        // @ts-ignore
        this.requestUpdate();
        void this._checkStaleImports();
        void this._checkRevertFrom();
        void this._diagnose('selection changed');
    }

    /**
     * Shows variant `value` in place of the selected molecule, ON SCREEN ONLY (studioMoleculePreview),
     * or puts the page back with `null`. Nothing here reaches the source, the defs history or the undo
     * stack: the click on the variant is the real swap.
     */
    private async _onMoleculePreview(value: number | null): Promise<void> {
        const file = value ? this._selectedMoleculeFiles[value - 1] : null;
        const host = currentEditHost()?.host;
        const occurrence = this._studioSelection?.occurrence ?? -1;
        if (!file || !host || !this._oldSelectedTag) {
            this._clearMoleculePreview();
            return;
        }
        const result = await this._moleculePreview.show({
            host,
            fromTag: this._oldSelectedTag,
            occurrence,
            all: this._moleculeReplaceMode === 'all',
            toTag: convertFileToTag(file),
            moduleUrl: moleculeModuleUrl(file as { project: number; folder: string; shortName: string }),
        });
        if (result === 'stale') return;
        this._moleculePreviewValue = result === 'shown' ? value : null;
        this._moleculePreviewUnavailable = result === 'unavailable' ? value : null;
        if (result === 'unavailable') {
            console.warn(`[serviceGenome] molecule preview unavailable: <${this._oldSelectedTag}> #${occurrence} -> ${file.shortName}`);
        }
    }

    /**
     * The index page of the selected molecule's group, when the molecules project has one: that
     * page is the catalog "Ver catálogo" opens. The group folder is the one its molecules live in.
     */
    private _catalogFile(): { project: number; folder: string; shortName: string } | null {
        const folder = (this._selectedMoleculeFiles[0] as { folder?: string } | undefined)?.folder;
        if (!folder) return null;
        const file = catalogFileOf(MOLECULES_PROJECT, folder);
        if (!file) return null;
        const exists = (Object.values(mls.stor.files) as any[]).some((f) =>
            f.project === file.project && f.folder === file.folder && f.shortName === file.shortName && f.extension === '.ts');
        return exists ? file : null;
    }

    private async _openMoleculeCatalog(): Promise<void> {
        const file = this._catalogFile();
        const region = currentEditHost()?.host;
        if (!file || !region) return;
        // The catalog covers the page: a variant being previewed under it would only confuse.
        this._clearMoleculePreview();
        const label = getGroupLabel(this._selectedMoleculeGroup, getMessageKey(groupLabels));
        await this._moleculeCatalog.open({
            region,
            title: label?.title ?? this._selectedMoleculeGroup,
            group: this._selectedMoleculeGroup,
            variantCount: this._selectedMoleculeFiles.length,
            moduleUrl: moleculeModuleUrl(file),
            tag: convertFileToTag(file),
            moleculeUrls: this._selectedMoleculeFiles.map((f) =>
                moleculeModuleUrl(f as { project: number; folder: string; shortName: string })),
        });
    }

    private _clearMoleculePreview(): void {
        this._moleculePreview.clear();
        this._moleculePreviewValue = null;
        this._moleculePreviewUnavailable = null;
    }

    private async _onMoleculesChanged(value: number | null) {
        // The page goes back to what the source says before the source changes.
        this._clearMoleculePreview();

        // The FILE: the in-place editor already resolved which file renders the selection, so that
        // answer is used directly. Without one, the l3 file open in the editor is the fallback.
        const studio = this._studioSelection;
        const file = studio?.file
            ? { project: studio.file.project, shortName: studio.file.shortName, folder: studio.file.folder }
            : await this._pageInContext();
        if (!file) return;
        const storFiles = await mls.stor.getFiles({ ...file, level: 2, loadContent: false })
        // Bound to a local so the live-update call at the end of this method still knows it is there:
        // `storFiles.ts` is optional, and the assignment below narrows nothing for later statements.
        const pageStorFile = storFiles.ts;
        if (pageStorFile) this._actualPage = await pageStorFile.getOrCreateModel();

        if (!value || !this._actualPage) return;
        const selectedFile = this._selectedMoleculeFiles[value - 1];
        if (!selectedFile) return;

        this._moleculeError = '';

        const selector = this._selectorForSwap();
        const newTag = convertFileToTag(selectedFile);
        const tsModel = this._actualPage;
        const source = tsModel.model.getValue();

        // WHERE to write, before deciding WHAT to write. A refusal here is the point of this step:
        // the occurrence index the knob used to send counts elements on SCREEN, and the replacer
        // counts them in the TEXT — orders that have nothing to do with each other.
        const where = this._swapTargetOffset(source);
        if (!where.ok) {
            this._moleculeError = where.reason;
            console.warn(`[serviceGenome] molecule swap refused: ${where.reason}`
                + ` — ${this._oldSelectedTag} -> ${newTag}, mode ${this._moleculeReplaceMode}`);
            // @ts-ignore
            this.requestUpdate();
            return;
        }

        const result = replaceComponentTag(
            this._oldSelectedTag,
            newTag,
            source,
            selector,
            this._moleculeReplaceMode,
            where.offset,
        );

        if (!result.success) {
            // The replacer says exactly what went wrong (`tag not found in any template`, `oldTag and
            // newTag are the same`, …) and that was being thrown away for one sentence that fits
            // every failure and helps with none.
            this._moleculeError = result.error || 'Could not replace the molecule in the source.';
            console.warn(`[serviceGenome] molecule swap refused: ${result.error ?? '(no reason given)'}`
                + ` — ${this._oldSelectedTag} -> ${newTag}, mode ${this._moleculeReplaceMode}`);
            // @ts-ignore
            this.requestUpdate();
            return;
        }

        const newSource = result.newSource || source;

        // The AI change of this page is waiting for Apply / Discard in the AI tab: no swap lands on top of it.
        if (isPageInReview(file)) {
            this._moleculeError = tStudio('reason.pageInReview');
            // @ts-ignore
            this.requestUpdate();
            return;
        }

        // The page timeline: the page before the swap (if it has no version yet), then the swap itself.
        const versioned = versionedPage({ ...file, project: Number(file.project) });
        void ensurePageVersion(versioned, source);

        tsModel.model.pushEditOperations(
            [],
            [{ range: tsModel.model.getFullModelRange(), text: newSource }],
            () => null,
        );

        // The page defs history, so a regeneration redoes the swap (studioDefsHistory). "All" rewrites the tag
        // everywhere in the file, so it belongs to no organism and is addressed by the tag itself.
        const all = this._moleculeReplaceMode === 'all';
        await recordEditInDefs(file, {
            kind: 'molecule',
            organism: all ? null : studio?.organism ?? null,
            target: all || !studio?.organismPath ? this._oldSelectedTag : studio.organismPath,
            from: this._oldSelectedTag,
            to: newTag,
            at: new Date().toISOString(),
            scope: all ? 'all' : 'one',
        });

        notePageEdit(versioned, 'me', tStudio('versions.moleculeSwap', { from: this._oldSelectedTag, to: newTag }));

        // The other pages of the module that still use the old molecule: offered, never swapped without asking.
        void this._offerModuleSwap({ ...file, project: Number(file.project) }, this._oldSelectedTag, newTag);

        this._oldSelectedTag = newTag;
        // No reselect key is written: the in-place editor restores its own selection by POSITION
        // when the live update announces the remount.
        mls.editor.forceModelUpdate(tsModel.model)

        if (!pageStorFile) {
            // No stor file, no local copy and no compile: the swap lives in the Monaco model alone
            // and dies with the tab. Nothing else on this path would say so.
            console.debug(`[serviceGenome] molecule swap stayed in the model: the selection resolved no stor file — ${newTag}`);
            return;
        }

        const target = targetForFile(pageStorFile, tsModel);

        // THE LOCAL COPY IS WHAT A RELOAD READS, and it goes in here rather than in
        // `_applyToRunningPage`: that method is about the page already MOUNTED, and it gives up early
        // whenever the studio host is not armed — which left the swap in the model and nowhere else,
        // so F5 brought the old molecule back. Same order the class picker uses, ahead of libModel's
        // 400ms debounce (see `persistLocalEdit`).
        await persistLocalEdit(target, newSource);

        await this._applyToRunningPage(target);

    }

    // ─── Personalizar: the library molecule becomes the project's ───────
    //
    // The copy keeps the tag, so it replaces the library molecule in the WHOLE project: a tag has one
    // definition per window, and the app of a project is one window. Three steps, in this order:
    // the agent copies the files; every project file that imports the library module is rewritten
    // to import the copy, page by page, through the same write the module swap uses (model + local
    // copy + compile, a version before and after); then the LIVE UPDATE runs with the copy as the
    // edited file, so the page on screen is rebuilt with the copy's class — the same
    // `compileAndApplyLiveUpdate` a molecule swap and a class edit use. Measured in the test
    // project: with the imports alone, nothing changed on screen until a reload.

    private async _onCustomizeEvent(detail: { action: string; mode?: 'project' | 'page'; value?: string }): Promise<void> {
        const c = this._customize;
        switch (detail.action) {
            case 'open': return this._openCustomize();
            case 'mode':
                if (c?.step === 'choose' && (detail.mode === 'project' || detail.mode === 'page')) this._customize = { ...c, mode: detail.mode };
                return;
            case 'next':
                if (c?.step !== 'choose') return;
                if (c.mode === 'page') {
                    const page = this._studioSelection?.file?.shortName ?? this._currentPageFile?.shortName ?? '';
                    const newName = c.newName || suggestCopyName(c.name, page);
                    this._customize = { ...c, step: 'name', newName, nameProblem: this._copyNameProblem(newName) };
                } else if (!c.loadingPages) {
                    this._customize = { ...c, step: 'confirm' };
                }
                return;
            case 'name':
                if (c?.step === 'name') this._customize = { ...c, newName: detail.value ?? '', nameProblem: this._copyNameProblem(detail.value ?? '') };
                return;
            case 'back': if (c?.step === 'confirm' || c?.step === 'name') this._customize = { ...c, step: 'choose' }; return;
            case 'confirm':
                if (this._agentBusy()) return;
                if (c?.step === 'name') return this._runCustomizePage();
                return this._runCustomize();
            case 'cancel':
            case 'dismiss':
                if (this._customize?.step !== 'running') { this._customize = null; this._customizeRun = null; }
                return;
            case 'use-project-version': return this._applyStaleImport();
        }
    }

    /** A project file's source: the local copy (unsaved Studio edits) first, then the stor. */
    private async _readProjectSource(file: { project: number; folder: string; shortName: string }, extension = '.ts'): Promise<string | null> {
        const stor = mls.stor.files[mls.stor.getKeyToFiles(file.project, 2, file.shortName, file.folder, extension)] as
            (mls.stor.IFileInfo & { getValueInfo?: () => Promise<{ content?: unknown } | undefined> }) | undefined;
        if (!stor || stor.status === 'deleted') return null;
        try {
            const local = await stor.getValueInfo?.();
            if (typeof local?.content === 'string') return local.content;
        } catch { /* the stor next */ }
        try {
            const content = await stor.getContent();
            return typeof content === 'string' ? content : null;
        } catch {
            return null;
        }
    }

    /** The applied variant, when it is a library molecule the project could copy. */
    private _appliedLibraryVariant(): mls.stor.IFileInfo | null {
        const value = this._moleculesValue;
        if (!value) return null;
        const file = this._selectedMoleculeFiles[value - 1];
        if (!file || this._selectedMoleculeOrigins[value - 1] === 'project') return null;
        return file;
    }

    private async _openCustomize(): Promise<void> {
        const file = this._appliedLibraryVariant();
        const project = mls.actualProject;
        if (!file || !project) return;
        const base = { project: file.project, folder: file.folder, shortName: file.shortName };
        this._customizeRun = { base, tag: convertFileToTag(file), files: [] };
        this._customize = { name: file.shortName, step: 'choose', mode: 'project', pages: [], total: 0, loadingPages: true };

        // Every project file that imports the library module moves to the copy.
        const files = await this._projectFilesImporting(moleculeImportSpecifier(base));
        // The user may have closed it, or selected something else, while the scan ran.
        if (!this._customize || this._customize.name !== file.shortName || this._customizeRun?.base.shortName !== file.shortName) return;
        this._customizeRun = { ...this._customizeRun, files };
        this._customize = {
            ...this._customize,
            pages: groupByModule(files).map((g) => ({ module: g.module, files: g.files.map((f) => f.shortName) })),
            total: files.length,
            loadingPages: false,
        };
    }

    private async _runCustomize(): Promise<void> {
        const run = this._customizeRun;
        const view = this._customize;
        const project = mls.actualProject;
        if (!run || !view || view.step !== 'confirm' || !project) return;
        const copy = { project, folder: run.base.folder, shortName: run.base.shortName };
        const copySpecifier = moleculeImportSpecifier(copy);
        const fromSpecifier = moleculeImportSpecifier(run.base);
        const ref = `_${run.base.project}_/l2/${run.base.folder}/${run.base.shortName}`;

        // One transaction: every file that imported the library module imports the copy, or the
        // project stays exactly as it was (see moleculeCustomizeCore for why).
        this._customize = { ...view, step: 'running', phase: 'copy' };
        const outcome = await customizeAllOrNothing({
            files: run.files,
            candidates: this._projectPageFiles(),
            from: fromSpecifier,
            to: copySpecifier,
        }, {
            ...this._repointDeps(tStudio('versions.moleculeProject', { name: run.base.shortName }), (index, total) => {
                this._customize = { ...view, step: 'running', phase: 'pages', index, total };
            }),
            unrepointable: (source, f) => unrepointableImports(source, run.base, f),
            // The copy, by the agent that owns copying (no LLM generation; only its summary).
            copy: async () => {
                const result = await this._runAgent('agentCopyMolecule', `copie o componente ${ref}`, 'customize');
                const copied = mls.stor.files[mls.stor.getKeyToFiles(copy.project, 2, copy.shortName, copy.folder, '.ts')];
                return !copied || copied.status === 'deleted' ? { ok: false, error: result.failure } : { ok: true };
            },
            deleteCopy: async () => (await this._deleteMoleculeFiles(copy)).notDeleted,
        });

        if (!outcome.ok) {
            if (outcome.stage === 'copy') {
                this._customize = { ...view, step: 'failed', errorCode: outcome.error ? 'agent' : 'noCopy', error: outcome.error };
                return;
            }
            const error = outcome.stage === 'check'
                ? tStudio('customize.refusedCheck', { list: this._repointFailureList(outcome.problems, 'reason.stillImportsLibrary') })
                : this._customizeRolledBackText(outcome);
            // The list may have shown the copy for a moment; it shows what is there now.
            if (outcome.stage === 'pages') {
                this._customize = null;
                await this._onPreviewSelectedElementChanged(this._oldSelectedTag);
            }
            this._customize = { ...view, step: 'failed', error };
            void this._checkStaleImports();
            return;
        }
        const rewritten = outcome.rewritten;

        // The live update, with the copy as the edited file: the page on screen is rebuilt with it.
        this._customize = { ...view, step: 'running', phase: 'activate' };
        const live = await this._liveUpdateMolecule(copy);

        // The list now shows the copy, with the project badge.
        this._customize = null;
        await this._onPreviewSelectedElementChanged(this._oldSelectedTag);
        this._customize = { ...view, step: 'done', done: { pages: rewritten, failed: [], reload: !live.ok, liveMessage: live.ok ? undefined : live.message } };
        void this._checkStaleImports();
    }

    /**
     * The live update with a MOLECULE as the edited file: compiles it (its `.less` goes into the JS),
     * rebuilds the page on screen from the module graph and swaps the tag to the new class. The same
     * `compileAndApplyLiveUpdate` the molecule swap and the class picker call — with the page they
     * pass as the edited file, and the molecule here.
     */
    /** Why a name for "só nesta página" cannot be used (the copy agent refuses the same cases), or null. */
    private _copyNameProblem(name: string): ICustomize['nameProblem'] {
        const run = this._customizeRun;
        const project = mls.actualProject;
        if (!run || !project) return 'empty';
        return copyNameProblem(name, run.base.shortName, (candidate) => {
            const f = mls.stor.files[mls.stor.getKeyToFiles(project, 2, candidate, run.base.folder, '.ts')];
            return !!f && f.status !== 'deleted';
        });
    }

    /**
     * "Só nesta página": the library molecule becomes the starting point of ANOTHER molecule, with its
     * own name and tag, in the project. The copy agent writes it renamed (its object form `rename`);
     * then the selected element — or every occurrence on this page, with "aplicar a todas" — is
     * swapped to the new tag by the ordinary swap, which writes the project import, records the swap in
     * the defs history and runs the live update. The other pages keep the library molecule.
     */
    private async _runCustomizePage(): Promise<void> {
        const run = this._customizeRun;
        const view = this._customize;
        const project = mls.actualProject;
        if (!run || !view || view.step !== 'name' || !project) return;
        const name = (view.newName ?? '').trim();
        const problem = this._copyNameProblem(name);
        if (problem) { this._customize = { ...view, nameProblem: problem }; return; }
        const copy = { project, folder: run.base.folder, shortName: name };

        // 1. The renamed copy.
        this._customize = { ...view, step: 'running', phase: 'copy' };
        const ref = `_${run.base.project}_/l2/${run.base.folder}/${run.base.shortName}`;
        const result = await this._runAgent('agentCopyMolecule', `{ page: '${ref}', rename: '${name}' }`, 'customize');
        const copied = mls.stor.files[mls.stor.getKeyToFiles(copy.project, 2, copy.shortName, copy.folder, '.ts')];
        if (!copied || copied.status === 'deleted') {
            this._customize = { ...view, step: 'failed', errorCode: result.failure ? 'agent' : 'noCopy', error: result.failure };
            return;
        }

        // 2 and 3. The new molecule is served and the element is swapped to it. A copy no element uses
        // is not left behind: when the swap does not happen, the copy goes.
        const fromTag = this._oldSelectedTag;
        const newTag = convertFileToTag(copied);
        let swapProblem = '';
        try {
            // Its module is served before the page imports it.
            this._customize = { ...view, step: 'running', phase: 'activate' };
            const model = await this._syncModelWithFile(copy, '.ts');
            await this._syncModelWithFile(copy, '.less');
            if (model) await compileAfterEdit(targetForFile(copied, model));

            // The list now has the new molecule; the element is swapped to it.
            this._customize = { ...view, step: 'running', phase: 'apply' };
            await this._onPreviewSelectedElementChanged(fromTag);
            const index = this._selectedMoleculeFiles.findIndex((f) => f.project === project && f.shortName === name);
            if (index === -1) {
                swapProblem = tStudio('customize.copyNotListed');
            } else {
                this._customizeKeepTag = convertFileToTag(this._selectedMoleculeFiles[index]);
                this._moleculesValue = index + 1;
                await this._onMoleculesChanged(index + 1);
                // The swap sets the selected tag to the new one only when it wrote the page.
                if (this._oldSelectedTag !== newTag) swapProblem = this._moleculeError || tStudio('customize.swapNotDone');
            }
        } catch (error) {
            // After the page was written the copy is in use and stays; the live update then failed.
            const message = error instanceof Error ? error.message : String(error);
            if (this._oldSelectedTag !== newTag) swapProblem = message;
            else this._moleculeError = this._moleculeError || message;
        }
        if (swapProblem) {
            const { notDeleted } = await this._deleteMoleculeFiles(copy);
            this._customizeKeepTag = '';
            this._customize = null;
            await this._onPreviewSelectedElementChanged(this._oldSelectedTag);
            const parts = [tStudio('customize.pageNotSwapped', { reason: swapProblem })];
            if (notDeleted.length) parts.push(tStudio('customize.copyNotDeleted', { list: notDeleted.join(', ') }));
            this._customize = { ...view, step: 'failed', error: parts.join('\n') };
            return;
        }

        this._customize = { ...view, name, step: 'done', done: { pages: 1, failed: [], reload: !!this._moleculeError, liveMessage: this._moleculeError || undefined } };
    }

    /**
     * The editor model of a project file, holding what the file holds now (local copy first). An agent
     * that wrote the file left the model behind; this brings it up to date. Null when there is no file.
     */
    private async _syncModelWithFile(file: { project: number; folder: string; shortName: string }, extension: string): Promise<mls.editor.IModelBase | null> {
        const storFile = mls.stor.files[mls.stor.getKeyToFiles(file.project, 2, file.shortName, file.folder, extension)];
        if (!storFile || storFile.status === 'deleted') return null;
        const model = await createModel(storFile, false);
        if (!model) return null;
        const current = await this._readProjectSource(file, extension);
        if (current !== null && model.model.getValue() !== current) {
            model.model.pushEditOperations([], [{ range: model.model.getFullModelRange(), text: current }], () => null);
        }
        return model;
    }

    private async _liveUpdateMolecule(file: { project: number; folder: string; shortName: string }): Promise<{ ok: boolean; message: string }> {
        const storFile = mls.stor.files[mls.stor.getKeyToFiles(file.project, 2, file.shortName, file.folder, '.ts')];
        if (!storFile || storFile.status === 'deleted') return { ok: false, message: `${file.shortName}.ts not found` };
        // The agent writes the files, not the editor models. `createModel` hands back a model that already
        // exists as it is, so after a second run it still holds the FIRST version: the compile would build
        // that, and the live update would answer "already applied". The style model (the `.less` the compile
        // injects into the JS) goes stale the same way.
        await this._syncModelWithFile(file, '.less');
        const model = await this._syncModelWithFile(file, '.ts');
        if (!model) return { ok: false, message: `${file.shortName}.ts has no model` };
        const edited = targetForFile(storFile, model);

        const host = currentEditHost()?.host;
        const pageEl = host ? findPageElement(host) : null;
        const resolved = host ? await resolveEditTarget(host) : null;
        if (!pageEl || !resolved?.ok) {
            // No page on screen to rebuild: compile, so the next page that loads gets the new build.
            await compileAfterEdit(edited);
            return { ok: true, message: '' };
        }
        // The live update skips a source it already applied, keyed on the `.ts` text alone. A molecule's
        // CSS comes from its `.less`, injected at compile: a run that changed only the `.less` leaves the
        // `.ts` as it was and was answered "already applied" — ok, with the old page still on screen. This
        // is only called after a file of the molecule changed, so there is nothing to deduplicate.
        resetLiveUpdateDedup();
        const result = await compileAndApplyLiveUpdate({ edited, page: resolved.target, pageTag: pageEl.tagName.toLowerCase() });
        if (!result.ok) console.warn(`[serviceGenome] live update of ${file.shortName}: ${result.message}`);
        else console.debug(`[serviceGenome] live update of ${file.shortName}: ${result.message || 'applied'}`);
        return result;
    }

    /**
     * One file importing `from` now imports `to`: true when written, null when it had nothing to change,
     * the reason when it could not. A file that does not compile goes back as it was.
     */
    private async _repointFile(f: { project: number; folder: string; shortName: string }, from: string, to: string, name: string, note = tStudio('versions.moleculeProject', { name })): Promise<true | null | string> {
        try {
            if (isPageInReview(f)) return tStudio('reason.pageInReview');
            const source = await this._readProjectSource(f);
            if (source === null) return 'not found';
            const next = repointImport(source, from, to);
            if (next === null) return null;
            const versioned = versionedPage(f);
            await ensurePageVersion(versioned, source);
            const commit = await commitPageSource(f.project, f.folder, f.shortName, next);
            if (commit.errors.length) {
                await commitPageSource(f.project, f.folder, f.shortName, source);
                return commit.errors[0];
            }
            notePageEdit(versioned, 'me', note);
            return true;
        } catch (error) {
            return error instanceof Error ? error.message : String(error);
        }
    }

    /** The project files that can import a molecule (pages and shared web files), not deleted. */
    private _projectPageFiles(): IMoleculeRef[] {
        const project = mls.actualProject;
        if (!project) return [];
        return (Object.values(mls.stor.files) as mls.stor.IFileInfo[])
            .filter((f) => isProjectPageFile(f, project))
            .map((f) => ({ project: f.project, folder: f.folder, shortName: f.shortName }));
    }

    /**
     * The real reads and writes behind `repointAllOrNothing`: the same write `_repointFile` does (model +
     * local copy + compile, a version before and a note after), plus a note when a file goes back.
     */
    private _repointDeps(note: string, onProgress: (index: number, total: number) => void): IRepointDeps {
        return {
            read: (f) => this._readProjectSource(f),
            commit: (f, text) => commitPageSource(f.project, f.folder, f.shortName, text),
            inReview: (f) => isPageInReview(f),
            listImporters: (specifier) => this._projectFilesImporting(specifier),
            version: async (f, source) => { await ensurePageVersion(versionedPage(f), source); },
            noteEdit: (f) => notePageEdit(versionedPage(f), 'me', note),
            noteRollback: (f) => notePageEdit(versionedPage(f), 'me', tStudio('versions.moleculeUndone')),
            onProgress,
        };
    }

    /** `page (why); other (why)` for the failure screens. */
    private _repointFailureList(failures: IRepointFailure[], stillImportsId: string): string {
        return failures.map((f) => {
            const why = f.code === 'inReview' ? tStudio('reason.pageInReview')
                : f.code === 'unreadable' ? tStudio('reason.pageUnreadable')
                : f.code === 'unrepointable' ? tStudio('reason.importNotRepointable', { forms: f.detail ?? '' })
                : f.code === 'compile' ? tStudio('reason.pageNoCompile', { error: f.detail ?? '' })
                : f.code === 'stillImports' ? tStudio(stillImportsId)
                : f.detail ?? '';
            return f.file ? `${f.file.shortName} (${why})` : why;
        }).join('; ');
    }

    /** What the failure screen says after a run that moved some pages and had to undo them. */
    private _customizeRolledBackText(outcome: { failed: IRepointFailure[]; rollbackFailed: IMoleculeRef[]; copyKept: boolean; notDeleted: string[] }): string {
        const parts = [tStudio('customize.rolledBack', { list: this._repointFailureList(outcome.failed, 'reason.stillImportsLibrary') })];
        if (outcome.rollbackFailed.length) {
            parts.push(tStudio('customize.rollbackFailed', { list: outcome.rollbackFailed.map((f) => f.shortName).join(', ') }));
        }
        if (outcome.notDeleted.length) parts.push(tStudio('customize.copyNotDeleted', { list: outcome.notDeleted.join(', ') }));
        return parts.join('\n');
    }

    /**
     * Deletes a project molecule's files, the `.ts` last (it is what makes the molecule a variant in the
     * list). `published` = some file had been saved beyond this browser; `notDeleted` = what stayed.
     */
    private async _deleteMoleculeFiles(molecule: IMoleculeRef): Promise<{ published: boolean; notDeleted: string[] }> {
        let published = false;
        const notDeleted: string[] = [];
        try {
            const { deleteFile } = await import('/_102027_/l2/libStor.js');
            for (const extension of ['.defs.ts', '.less', '.html', '.ts']) {
                const storFile = mls.stor.files[mls.stor.getKeyToFiles(molecule.project, 2, molecule.shortName, molecule.folder, extension)];
                if (!storFile || storFile.status === 'deleted') continue;
                if (storFile.status !== 'new') published = true;
                try {
                    await deleteFile(storFile);
                } catch (error) {
                    notDeleted.push(`${molecule.shortName}${extension} (${error instanceof Error ? error.message : String(error)})`);
                }
            }
        } catch (error) {
            notDeleted.push(error instanceof Error ? error.message : String(error));
        }
        return { published, notDeleted };
    }

    /**
     * The files that make up the page on screen: the page itself, its shared file, and the file the
     * selection resolved to (an organism can live elsewhere). Any of them can import a molecule.
     */
    private _pageFilesOnScreen(): Array<{ project: number; folder: string; shortName: string }> {
        const refs: Array<{ project: number; folder: string; shortName: string }> = [];
        const add = (ref: { project: number; folder: string; shortName: string } | null | undefined) => {
            if (!ref?.folder || !ref.shortName) return;
            if (refs.some((r) => r.project === ref.project && r.folder === ref.folder && r.shortName === ref.shortName)) return;
            refs.push({ project: ref.project, folder: ref.folder, shortName: ref.shortName });
        };
        const page = this._currentPageFile;
        add(page);
        if (page) {
            const shared = deriveSharedFolder(page.folder);
            if (shared) add({ project: page.project, folder: shared, shortName: page.shortName });
        }
        add(this._studioSelection?.file);
        return refs;
    }

    /**
     * The page on screen still imports the LIBRARY version of a molecule the project has its own copy
     * of. One tag, one definition per window: until these imports point at the copy, which version
     * shows depends on what loads first. Checked for the whole page (every molecule import of every
     * file of it), on each selection and each page change.
     *
     * Not while "Personalizar" or "Voltar para a biblioteca" runs: halfway through, the pages are
     * moving between the two versions on purpose, and the warning would offer to undo the run. Both
     * check again when they end.
     */
    /** "Personalizar" or "Voltar para a biblioteca" is rewriting the project's imports right now. */
    private _importsMoving(): boolean {
        return this._customize?.step === 'running' || this._revert?.step === 'running';
    }

    private async _checkStaleImports(): Promise<void> {
        const project = mls.actualProject;
        if (!project || this._staleImport?.busy) return;
        if (this._importsMoving()) {
            this._staleImport = null;
            this._staleImportRun = null;
            return;
        }
        const hasCopy = (folder: string, shortName: string) => {
            const f = mls.stor.files[mls.stor.getKeyToFiles(project, 2, shortName, folder, '.ts')];
            return !!f && f.status !== 'deleted';
        };
        const files: Array<{ file: { project: number; folder: string; shortName: string }; items: IStaleMoleculeImport[] }> = [];
        const checked: string[] = [];
        for (const ref of this._pageFilesOnScreen()) {
            if (ref.project !== project) continue;
            const source = await this._readProjectSource(ref);
            checked.push(`${ref.folder}/${ref.shortName}${source === null ? ' (unreadable)' : ''}`);
            if (source === null) continue;
            const items = staleMoleculeImports(source, project, hasCopy);
            if (items.length) files.push({ file: ref, items });
        }
        if (!files.length) {
            console.debug(`[serviceGenome] no library import of a project molecule in ${checked.join(', ') || '(no page file on screen)'}`);
            if (!this._staleImport?.busy) { this._staleImport = null; this._staleImportRun = null; }
            return;
        }
        // A check that started before a run and ends during it has nothing to say either.
        if (this._importsMoving()) return;
        const names = [...new Set(files.flatMap((f) => f.items.map((i) => i.shortName)))];
        this._staleImportRun = { files };
        this._staleImport = { name: names.join(', '), busy: false };
    }

    private async _applyStaleImport(): Promise<void> {
        const run = this._staleImportRun;
        const view = this._staleImport;
        if (!run || !view || view.busy) return;
        this._staleImport = { ...view, busy: true, error: undefined };
        const errors: string[] = [];
        const molecules = new Map<string, { project: number; folder: string; shortName: string }>();
        for (const { file, items } of run.files) {
            for (const item of items) {
                molecules.set(item.to, { project: mls.actualProject!, folder: item.folder, shortName: item.shortName });
                const outcome = await this._repointFile(file, item.from, item.to, item.shortName);
                if (typeof outcome === 'string') errors.push(`${file.shortName} (${outcome})`);
            }
        }
        // The page now imports the copies: the live update rebuilds it with them.
        for (const molecule of molecules.values()) {
            const live = await this._liveUpdateMolecule(molecule);
            if (!live.ok) errors.push(`${molecule.shortName} (${live.message})`);
        }
        if (errors.length) {
            this._staleImport = { ...view, busy: false, error: errors.join('; ') };
            return;
        }
        this._staleImport = null;
        this._staleImportRun = null;
    }

    // ─── Voltar para a biblioteca ─────────────────────────────────────
    //
    // The way back of "Personalizar para o projeto inteiro", in the reverse order: every project file
    // that imports the copy imports the origin again (the `copiedFrom` line of the copy says which);
    // the live update runs with the ORIGIN as the edited file, so its module is evaluated again and
    // its class goes back behind the tag (the origin module may already be in the window's module
    // cache, and an import of the same URL would not define anything); then the copy's files are
    // deleted. The copy is deleted LAST and only when no file imports it any more: a page that could
    // not be rewritten (in AI review, does not compile) would otherwise be left with a broken import.

    /** The applied variant, when it is a copy in the project made from another molecule. */
    private async _checkRevertFrom(): Promise<void> {
        const project = mls.actualProject;
        const value = this._moleculesValue;
        const file = value ? this._selectedMoleculeFiles[value - 1] : null;
        if (!project || !file || this._selectedMoleculeOrigins[value! - 1] !== 'project' || file.project !== project) return;
        const source = await this._readProjectSource({ project: file.project, folder: file.folder, shortName: file.shortName });
        // The selection may have changed while the source was read.
        if (this._selectedMoleculeFiles[(this._moleculesValue ?? 0) - 1] !== file) return;
        const origin = source === null ? null : parseCopiedFrom(source);
        if (!origin) { this._revertFrom = null; return; }
        const originFile = mls.stor.files[mls.stor.getKeyToFiles(origin.project, 2, origin.shortName, origin.folder, '.ts')];
        this._revertFrom = { name: file.shortName, project: origin.project, available: !!originFile && originFile.status !== 'deleted' };
        this._revertOrigin = origin;
    }

    private _revertOrigin: IMoleculeRef | null = null;

    private async _onRevertEvent(detail: { action: string }): Promise<void> {
        switch (detail.action) {
            case 'open': return this._openRevert();
            case 'confirm':
                if (this._agentBusy() || this._revert?.step !== 'confirm' || this._revert.loadingPages) return;
                return this._runRevert();
            case 'cancel':
            case 'dismiss':
                if (this._revert?.step !== 'running') { this._revert = null; this._revertRun = null; }
                return;
        }
    }

    /** The project files whose source imports `specifier` (local copy first). */
    private async _projectFilesImporting(specifier: string): Promise<IMoleculeRef[]> {
        const files: IMoleculeRef[] = [];
        for (const f of this._projectPageFiles()) {
            const source = await this._readProjectSource(f);
            if (source !== null && importsSpecifier(source, specifier)) files.push({ project: f.project, folder: f.folder, shortName: f.shortName });
        }
        return files;
    }

    private async _openRevert(): Promise<void> {
        const from = this._revertFrom;
        const origin = this._revertOrigin;
        const project = mls.actualProject;
        const value = this._moleculesValue;
        const file = value ? this._selectedMoleculeFiles[value - 1] : null;
        if (!from?.available || !origin || !project || !file || file.shortName !== from.name || this._agentBusy()) return;
        const copy = { project, folder: file.folder, shortName: file.shortName };
        this._revertRun = { copy, origin, files: [] };
        this._revert = { name: copy.shortName, origin: String(origin.project), step: 'confirm', pages: [], total: 0, loadingPages: true };
        const files = await this._projectFilesImporting(moleculeImportSpecifier(copy));
        // The user may have closed it, or selected something else, while the scan ran.
        if (this._revert?.step !== 'confirm' || this._revertRun?.copy.shortName !== copy.shortName) return;
        this._revertRun = { ...this._revertRun, files };
        this._revert = {
            ...this._revert,
            pages: groupByModule(files).map((g) => ({ module: g.module, files: g.files.map((f) => f.shortName) })),
            total: files.length,
            loadingPages: false,
        };
    }

    private async _runRevert(): Promise<void> {
        const run = this._revertRun;
        const view = this._revert;
        if (!run || !view || view.step !== 'confirm') return;
        const copySpecifier = moleculeImportSpecifier(run.copy);
        const originSpecifier = moleculeImportSpecifier(run.origin);
        const note = tStudio('versions.moleculeLibrary', { name: run.copy.shortName });

        // 1. Every file that imports the copy imports the origin again — including one that started
        // importing it after the list was made (a page generated meanwhile): nothing may still import
        // the copy when it is deleted. All or nothing: a file that cannot move puts the others back.
        const moved = await repointAllOrNothing(run.files, copySpecifier, originSpecifier, this._repointDeps(note, (index, total) => {
            this._revert = { ...view, step: 'running', phase: 'pages', index, total };
        }));
        if (!moved.ok) {
            const failed = [{ name: moved.failed[0]?.file?.shortName ?? run.copy.shortName, reason: this._repointFailureList(moved.failed.map((f) => ({ ...f, file: null })), 'reason.stillImportsCopy') }];
            if (moved.rollbackFailed.length) {
                failed.push({ name: moved.rollbackFailed.map((f) => f.shortName).join(', '), reason: tStudio('reason.revertRollbackFailed') });
            }
            this._revert = { ...view, step: 'failed', failed, done: { pages: 0, reload: false, published: false } };
            void this._checkStaleImports();
            return;
        }
        const rewritten = moved.rewritten;

        // 2. The live update with the origin as the edited file: the page on screen gets its class back.
        this._revert = { ...view, step: 'running', phase: 'activate' };
        const live = await this._liveUpdateMolecule(run.origin);

        // 3. The copy's files.
        this._revert = { ...view, step: 'running', phase: 'delete' };
        const { published, notDeleted } = await this._deleteMoleculeFiles(run.copy);

        // The list now shows the origin again, without the project badge.
        this._revert = null;
        this._revertRun = null;
        await this._onPreviewSelectedElementChanged(this._oldSelectedTag);
        this._revert = {
            ...view,
            step: 'done',
            done: { pages: rewritten, reload: !live.ok, liveMessage: live.ok ? undefined : live.message, published, notDeleted },
        };
        void this._checkStaleImports();
    }

    /**
     * Runs an agent through the serviceGenome thread (the same host selectPage uses) and waits for the
     * whole stream: the agent's own steps run inside it. Returns the last failure it reported.
     */
    private async _runAgent(
        agentName: string,
        prompt: string,
        flow?: 'customize' | 'improve' | 'create',
    ): Promise<{ failure?: string; completed: string[]; waiting: boolean; task?: mls.msg.TaskData; message?: mls.msg.Message }> {
        const completed: string[] = [];
        let waiting = false;
        let task: mls.msg.TaskData | undefined;
        let message: mls.msg.Message | undefined;
        try {
            const fullName = '_102020_/l2/serviceGenome';
            if (!this._agentThread) {
                this._agentThread = (async () => (await getThreadByName(fullName)) ?? (await createThread(fullName, [], 'company')))();
            }
            const thread = await this._agentThread;
            const userId = getUserId();
            if (!userId || !thread?.threadId) return { failure: 'no user/thread for agent execution', completed, waiting };
            const agent = await loadAgent(agentName);
            if (!agent) return { failure: `agent ${agentName} not found`, completed, waiting };
            let failure: string | undefined;
            for await (const event of executeBeforePromptStream(agent, getTemporaryContext(thread.threadId, userId, prompt))) {
                if (event.type === 'task-created') {
                    task = event.task;
                    message = event.message;
                    if (flow && task) this._agentTask = { flow, task, message };
                } else if (event.type === 'hook-done') {
                    for (const intent of (event.intents ?? []) as any[]) {
                        if (intent?.type !== 'update-status') continue;
                        if (intent.status === 'failed' && intent.traceMsg) failure = String(intent.traceMsg);
                        else if (intent.status === 'completed' && typeof intent.traceMsg === 'string') completed.push(intent.traceMsg);
                        else if (intent.status === 'waiting_human_input') waiting = true;
                    }
                } else if (event.type === 'error') {
                    failure = String(event.error);
                }
            }
            return { failure, completed, waiting, task, message };
        } catch (error) {
            return { failure: error instanceof Error ? error.message : String(error), completed, waiting };
        }
    }

    // ─── Alterar com IA: a project molecule changed by agentImproveMolecule2 ──
    //
    // Only a molecule of the project: the agent looks for the molecule in the current project, and a
    // library molecule is changed by personalizing it first. When the run changed files (routes B, C,
    // E), the live update runs with the molecule as the edited file and the page on screen shows the
    // new version without a reload. Route D is a refusal and its rationale is the answer; route A
    // (the public definition changes) waits for a confirmation in the task card.

    private async _onImproveEvent(detail: { action: string; request?: string }): Promise<void> {
        const file = this._appliedProjectVariant();
        switch (detail.action) {
            case 'open':
                if (file && !this._agentBusy()) this._improve = { name: file.shortName, step: 'ask', request: '' };
                return;
            case 'cancel':
            case 'dismiss':
                if (this._improve?.step !== 'running') this._improve = null;
                return;
            case 'submit':
                if (file && detail.request?.trim()) await this._runImprove(file, detail.request.trim());
                return;
        }
    }

    /** The applied variant, when it is a molecule of the project (the only kind the agent can change). */
    private _appliedProjectVariant(): mls.stor.IFileInfo | null {
        const value = this._moleculesValue;
        if (!value) return null;
        const file = this._selectedMoleculeFiles[value - 1];
        return file && this._selectedMoleculeOrigins[value - 1] === 'project' ? file : null;
    }

    /** One agent at a time on the thread: two runs at once mix their steps. */
    private _agentBusy(): boolean {
        // A creation waiting for its checkpoint still owns the thread: the rest of its steps run there.
        return this._customize?.step === 'running' || this._improve?.step === 'running'
            || this._create?.step === 'running' || this._create?.step === 'waiting'
            || this._revert?.step === 'running';
    }

    private async _runImprove(file: mls.stor.IFileInfo, request: string): Promise<void> {
        if (this._agentBusy()) return;
        const name = file.shortName;
        this._improve = { name, step: 'running', request };
        const result = await this._runAgent('agentImproveMolecule2', improvePrompt(file.folder, name, request), 'improve');
        const triage = routeOfRun(result.completed);

        if (triage?.route === 'D') {
            this._improve = { name, step: 'refused', request, rationale: triage.rationale };
            return;
        }
        if (result.failure && (!triage || !routeWrites(triage.route))) {
            this._improve = { name, step: 'failed', request, error: result.failure };
            return;
        }
        if (result.waiting || (triage && !routeWrites(triage.route))) {
            this._improve = { name, step: 'waiting', request, rationale: triage?.rationale };
            return;
        }

        // The files changed: the page on screen is rebuilt with the new class.
        const live = await this._liveUpdateMolecule({ project: file.project, folder: file.folder, shortName: name });
        this._improve = {
            name,
            step: 'done',
            request,
            summary: result.completed[result.completed.length - 1] ?? '',
            warning: result.failure,
            reload: !live.ok,
            liveMessage: live.ok ? undefined : live.message,
        };
    }

    // ─── Nova molécula: a new molecule of the selected element's group ──
    //
    // agentNewMolecule2 with the group already chosen (its object form { group, prompt }). The agent
    // always stops at its checkpoint (name, requirements, layout axes), answered in the task card, and
    // the rest of the run happens after that, outside this call. So the panel watches the project for
    // the new molecule's `.html` — the file the variant list is built from — and offers it on the
    // element when it lands.

    private async _onCreateEvent(detail: { action: string; request?: string }): Promise<void> {
        const c = this._create;
        switch (detail.action) {
            case 'open':
                if (!this._agentBusy() && this._selectedMoleculeGroup) this._create = { group: this._selectedMoleculeGroup, step: 'ask', request: '' };
                return;
            case 'cancel':
            case 'dismiss':
                if (c?.step === 'running') return;
                this._stopCreateWatch();
                this._create = null;
                return;
            case 'submit':
                if (c?.step === 'ask' && detail.request?.trim()) await this._runCreate(c.group, detail.request.trim());
                return;
            case 'open-task':
                await this._openAgentTask();
                return;
            case 'use': {
                if (c?.step !== 'done' || !c.name) return;
                const project = mls.actualProject;
                const index = this._selectedMoleculeFiles.findIndex((f) => f.project === project && f.shortName === c.name);
                if (index === -1) return;
                this._moleculesValue = index + 1;
                this._create = null;
                await this._onMoleculesChanged(index + 1);
                return;
            }
        }
    }

    /** The project's molecules of a group folder (`molecules/<group>`), by the `.html` the list reads. */
    private _projectMoleculeNames(folder: string): Set<string> {
        const project = mls.actualProject;
        const names = new Set<string>();
        for (const f of Object.values(mls.stor.files) as mls.stor.IFileInfo[]) {
            if (f.project === project && f.folder === folder && f.extension === '.html' && f.shortName !== 'index' && f.status !== 'deleted') names.add(f.shortName);
        }
        return names;
    }

    private async _runCreate(group: string, request: string): Promise<void> {
        if (this._agentBusy()) return;
        const folder = `molecules/${group.toLowerCase()}`;
        const before = this._projectMoleculeNames(folder);
        this._create = { group, step: 'running', request };
        const result = await this._runAgent('agentNewMolecule2', JSON.stringify({ group, prompt: request }), 'create');

        if (result.failure && !result.waiting) {
            this._create = { group, step: 'failed', request, error: result.failure };
            return;
        }
        // Usually the run stopped at the checkpoint; the molecule shows up after the confirmation.
        this._create = { group, step: 'waiting', request };
        this._startCreateWatch(group, folder, before, request);
    }

    /** Checks the stor every few seconds for the new molecule; gives up after a while, saying so. */
    private _startCreateWatch(group: string, folder: string, before: Set<string>, request: string): void {
        this._stopCreateWatch();
        const deadline = Date.now() + CREATE_WATCH_MS;
        this._createWatch = setInterval(() => {
            const found = [...this._projectMoleculeNames(folder)].find((name) => !before.has(name));
            if (found) {
                this._stopCreateWatch();
                void this._onCreated(group, found, request);
            } else if (Date.now() > deadline) {
                this._stopCreateWatch();
                if (this._create?.step === 'waiting') this._create = { ...this._create, step: 'timeout' };
            }
        }, CREATE_WATCH_INTERVAL_MS);
    }

    private _stopCreateWatch(): void {
        if (this._createWatch) clearInterval(this._createWatch);
        this._createWatch = null;
    }

    private async _onCreated(group: string, name: string, request: string): Promise<void> {
        // The list is rebuilt for the element on screen; the new molecule appears with the project badge.
        if (this._selectedMoleculeGroup === group.toLowerCase() && this._oldSelectedTag) {
            const keep = this._create;
            await this._onPreviewSelectedElementChanged(this._oldSelectedTag);
            this._create = keep;
        }
        this._create = { group, step: 'done', request, name };
    }

    /**
     * The task card of the panel's last agent run: where it is followed, and where a checkpoint is answered.
     *
     * Opened the way the collab-messages chat opens it (onTaskClick), because only that way shows a
     * checkpoint. The card mounts the checkpoint with `getClarificationElement`, which wants the task as it
     * is NOW (in progress, with its pending front-end hook) and reads it again from the local store — and
     * swallows the error otherwise, leaving the card on "Processing...". The object kept from
     * `task-created` is the snapshot taken at birth, and the local store can be behind the server. So: the
     * task is fetched from the server, written to the local store, and the card gets that one, with the
     * message id the chat uses (`<threadId>/<createAt>`).
     *
     * And opened in the app's "Detail" tab, by calling 102033 `openTaskDetailsTab` DIRECTLY. Not through
     * `environment.tasks.openTaskDetails`: two environments register into that global slot and the last one
     * wins — the Studio's collab-messages service (102020 serviceCollabMessages) registers one that opens in
     * the service area, so the tab opened the first time and the service area after that. The service's own
     * detail area is only the fallback, when there is no unified shell (no nav3).
     */
    private async _openAgentTask(): Promise<void> {
        const info = this._agentTask;
        if (!info?.task?.PK) return;
        const taskId = info.task.PK;
        const thread = await this._agentThread;

        // The card mounts the checkpoint from the LOCAL store: the task as it is now AND the message that created
        // it. The agent ran on a temporary context, so that message exists only on the server until the thread
        // is synced (opening the task from collab-messages does that) — without it the card stays on
        // "Processing...". prepareTaskCard (agentTaskCard.ts) fetches and stores both. The 102036 store and API
        // type tasks and messages on their own; they are the same records.
        const card = await prepareTaskCard<mls.msg.TaskData, mls.msg.Message>({
            taskId,
            userId: getUserId() ?? '',
            task: info.task,
            message: info.message,
            threadId: thread?.threadId ?? '',
        }, {
            fetchTask: async (id, messageId, userId) => {
                const result = await msgGetTaskUpdate({ taskId: id, messageId, userId });
                return result.success && result.response?.task ? result.response.task as unknown as mls.msg.TaskData : null;
            },
            storeTask: async (task) => { await addOrUpdateTask(task as never); },
            readStoredTask: async (id) => ((await getStoredTask(id)) as unknown as mls.msg.TaskData) ?? null,
            readStoredMessage: async (id) => ((await getStoredMessage(id)) as unknown as mls.msg.Message) ?? null,
            fetchMessage: async (threadId, messageId, userId) => {
                const result = await msgGetMessage({ threadId, messageId, userId });
                return result.success && result.response?.message ? result.response.message as unknown as mls.msg.Message : null;
            },
            storeMessage: async (message) => { await addMessages([message as never]); },
        });
        if (card.problems.length) console.warn('[serviceGenome] the task card may not mount its checkpoint:', card.problems);
        const task = card.task;
        const messageId = card.messageId;
        this._agentTask = { ...info, task, message: card.message };

        try {
            if (await openTaskDetailsTab(messageId, task, card.message)) return;
        } catch (error) {
            console.warn('[serviceGenome] the Detail tab could not open the task card', error);
        }

        await import('/_102025_/l2/collabMessagesTaskInfo.js');
        const el = document.createElement('collab-messages-task-info-102025');
        el.setAttribute('messageId', messageId);
        el.setAttribute('taskId', taskId);
        (el as any)['task'] = task;
        (el as any)['message'] = card.message;
        openElementInServiceDetails(el);
    }

    // ─── The same swap in the other pages of the module (no AI) ──────────

    /** A page's source from its editor model (the local copy included); null when it cannot be read. */
    private async _pageSource(project: number, folder: string, shortName: string): Promise<string | null> {
        try {
            return (await snapshotPageFile(project, folder, shortName))?.source ?? null;
        } catch {
            return null;
        }
    }

    /**
     * After a swap on the page on screen: the other pages of the module that still use the old tag. They are the
     * siblings in the same folder (same device, same UX), so the swap means the same thing there.
     */
    private async _offerModuleSwap(file: { project: number; folder: string; shortName: string }, from: string, to: string): Promise<void> {
        const pages: IModuleSwap['pages'] = [];
        for (const entry of this._pageEntries) {
            if (entry.file.shortName === file.shortName) continue;
            const source = await this._pageSource(file.project, file.folder, entry.file.shortName);
            if (source !== null && moleculeTagsIn(source).includes(from)) pages.push({ name: entry.name, shortName: entry.file.shortName, picked: true });
        }
        this._moduleSwap = pages.length ? { from, to, project: file.project, folder: file.folder, pages, busy: false, done: null } : null;
    }

    private _onModuleSwapEvent(detail: { action: 'toggle'; name: string } | { action: 'apply' } | { action: 'dismiss' }): void {
        const swap = this._moduleSwap;
        if (!swap || swap.busy) return;
        if (detail.action === 'dismiss') { this._moduleSwap = null; return; }
        if (detail.action === 'toggle') {
            this._moduleSwap = { ...swap, pages: swap.pages.map(p => (p.name === detail.name ? { ...p, picked: !p.picked } : p)) };
            return;
        }
        void this._onModuleSwapApply();
    }

    /**
     * Every occurrence of the old tag in each ticked page, one page at a time: model + local copy + compile (as the
     * AI edit writes a page), a version before and after, and the defs history (`scope: 'all'`), so a regeneration
     * redoes it. A page that does not compile goes back as it was; a page in AI review is left alone.
     */
    private async _onModuleSwapApply(): Promise<void> {
        const swap = this._moduleSwap;
        if (!swap || swap.busy) return;
        this._moduleSwap = { ...swap, busy: true, done: null };
        const done: string[] = [];
        const failed: Array<{ name: string; reason: string }> = [];
        for (const page of swap.pages.filter(p => p.picked)) {
            const ref = { project: swap.project, folder: swap.folder, shortName: page.shortName };
            try {
                if (isPageInReview(ref)) { failed.push({ name: page.name, reason: tStudio('reason.pageInReview') }); continue; }
                const source = await this._pageSource(ref.project, ref.folder, ref.shortName);
                if (source === null) { failed.push({ name: page.name, reason: 'not found' }); continue; }
                const result = replaceComponentTag(swap.from, swap.to, source, undefined, 'all');
                if (!result.success || !result.newSource) { failed.push({ name: page.name, reason: result.error ?? '' }); continue; }
                const versioned = versionedPage(ref);
                await ensurePageVersion(versioned, source);
                const commit = await commitPageSource(ref.project, ref.folder, ref.shortName, result.newSource);
                if (commit.errors.length) {
                    await commitPageSource(ref.project, ref.folder, ref.shortName, source);
                    failed.push({ name: page.name, reason: commit.errors[0] });
                    continue;
                }
                await recordEditInDefs(ref, { kind: 'molecule', organism: null, target: swap.from, from: swap.from, to: swap.to, at: new Date().toISOString(), scope: 'all' });
                notePageEdit(versioned, 'me', tStudio('versions.moleculeSwap', { from: swap.from, to: swap.to }));
                done.push(page.name);
            } catch (error) {
                failed.push({ name: page.name, reason: error instanceof Error ? error.message : String(error) });
            }
        }
        this._moduleSwap = { ...swap, busy: false, done: { done, failed } };
    }

    /**
     * Puts the swap in the RUNNING page, and says so when it cannot.
     *
     * WHY THIS IS NOT LEFT TO THE WATCHER. Writing the Monaco model does eventually reach the page:
     * libModel's debounce compiles and fires `statusOrErrorChanged`, which StudioLiveUpdateWatcher
     * listens to. But "eventually" is the whole problem — the knob had no way to know whether
     * anything happened, and every refusal the live update produced (the edited file registers no
     * element, the swap is not armed in this session, the compile has TypeScript errors) died inside
     * a trigger with nowhere to show it. A swap that quietly does nothing is indistinguishable from
     * one that worked, which is exactly how this went unnoticed in real use.
     *
     * The duplicate the debounce then produces costs nothing: `compileAndApplyLiveUpdate` dedups on
     * the edited source, so the second arrival answers "already applied" instead of throwing the page
     * node away and building it again.
     *
     * NO HOST is not an error: when no app is running there is nothing to update. It is not a free
     * pass either — the COMPILE runs on every exit
     * here, because the service worker cache is what a reload is served from, and for a long time
     * this method was the only place the swap was ever compiled. The persistence moved out to the
     * caller for the same reason: neither of them may depend on the host being armed.
     */
    private async _applyToRunningPage(edited: IStudioEditTarget): Promise<void> {
        const host = currentEditHost()?.host;
        if (!host) {
            // Legitimate — there is no running app to update, so this is not the knob's error
            // line. The COMPILE still has to happen: it is what puts the new build in the service
            // worker cache, and a reload is served from there.
            await compileAfterEdit(edited);
            console.debug('[serviceGenome] no edit host: the swap was compiled but not applied to a running page');
            return;
        }

        const pageEl = findPageElement(host);
        const resolved = await resolveEditTarget(host);
        if (!pageEl || !resolved.ok) {
            // Here there IS an app and the swap still cannot reach it — the silence this method
            // exists to eliminate. Compile so a reload picks it up, and say why on the same line the
            // replacer's refusals use.
            await compileAfterEdit(edited);
            // `resolved.ok` means we are here for the missing page element; the resolver's own reason
            // is more specific than anything this method could word.
            const reason = resolved.ok ? tStudio('swap.noPageElement') : tr(resolved.reason);
            this._moleculeError = tStudio('swap.notReached', { reason });
            // @ts-ignore
            this.requestUpdate();
            return;
        }

        const live = await compileAndApplyLiveUpdate({
            edited,
            page: resolved.target,
            pageTag: pageEl.tagName.toLowerCase(),
        });

        // The knob already has somewhere to speak: the same line the replacer's refusals use.
        this._moleculeError = live.ok ? '' : live.message;
        // @ts-ignore
        this.requestUpdate();
    }

    // ─── Diagnosis ────────────────────────────────────────────────────
    //
    // WHY A DUMP AND NOT MORE WARNINGS
    // Each knob is off for one of several reasons, and every one of them is the END of a chain: the
    // project comes from one place, the module from another, the page context from a regex over a
    // folder, the molecule list from a scan of the stor. A warning at the point of failure says WHICH
    // step gave up and nothing about the step before it — and when the failure is upstream (no
    // project, no file in the l3) the warning does not fire at all, which reads as "no log, no
    // problem". This prints the whole chain, with the values, on every entry point.
    //
    // `window.auraGenomeDiagnose()` runs it on demand: select an element, then ask.

    /** Files of a project currently in `mls.stor.files` — the scans below all depend on this. */
    private _storCount(project: number): number {
        return (Object.values(mls.stor.files) as any[])
            .filter((f) => f && f.project === project).length;
    }

    /**
     * Whether the file `getConfigProject` reads is in the stor at all.
     *
     * It returns `undefined` when the file is missing and when the content does not parse, and those
     * are different problems — this separates them without touching the lib.
     */
    private _configInStor(): boolean {
        const project = (getAuraState().actualProject || mls.actualProject) as number;
        if (!project) return false;
        return Boolean(mls.stor.files[mls.stor.getKeyToFiles(project, 5, 'project', '', '.json')]);
    }

    /** The two halves of `isPageFile`, separately — an unset module fails EVERY folder. */
    private _pageContextDetail(folder: string): Record<string, unknown> {
        const match = folder.match(/^(.+?)\/(web\/desktop|web\/mobile|android|ios)\/page\d+$/);
        return {
            folder: folder || '(none)',
            'folder looks like a page': Boolean(match),
            'module in the folder': match?.[1] ?? '(no match)',
            'mls.actualModule': mls.actualModule || '(unset)',
            'both agree': Boolean(match && match[1] === mls.actualModule),
        };
    }

    private async _diagnose(where: string): Promise<void> {
        const aura = getAuraState();
        const file = this._currentPageFile;
        const tag = this._studioSelection?.tag ?? '';
        const config = await this._loadProjectConfig();
        const groups = this._getMolecules();
        const group = this._extractGroupFromTag(tag);

        /* eslint-disable no-console */
        console.groupCollapsed(`[serviceGenome] diagnosis @ ${where}`);
        console.table({
            'mls.actualProject': { value: String(mls.actualProject ?? '(unset)') },
            'auraState.actualProject': { value: String(aura.actualProject ?? '(unset)') },
            'mls.actualModule': { value: String(mls.actualModule ?? '(unset)') },
            'modules declared (l5/project.json)': { value: this._moduleNames.join(', ') || '(none loaded)' },
            'l5/project.json in the stor': { value: String(this._configInStor()) },
            'l3 file': { value: file ? `${file.project}:${file.folder}/${file.shortName}` : '(none)' },
            'page in context': { value: String(this._isPageContext) },
        });
        console.log('page context, step by step:', this._pageContextDetail(file?.folder ?? ''));
        console.log('LAYOUT knob:', {
            'project config read': Boolean(config),
            'layouts declared': config?.layouts ? Object.keys(config.layouts).join(', ') : '(none)',
            disabled: this._layoutConfig.disabled ?? false,
            reason: this._layoutConfig.reason ?? '(none)',
            'min..max': `${this._layoutConfig.min}..${this._layoutConfig.max}`,
            value: this._layoutValue,
            'dimmed by page context': !this._isPageContext,
        });
        console.log('MOLECULES knob:', {
            'selection channel': this._studioSelection
                ? 'aura.edit.selection (in-place editor)'
                : '(nothing has spoken yet)',
            'studio selection': this._studioSelection
                ? `<${this._studioSelection.tag}> #${this._studioSelection.occurrence} in ${this._studioSelection.file?.shortName ?? '(no file)'}`
                : '(none)',
            'selected tag': tag || '(nothing selected)',
            'is a web component': this._isWebComponent(tag),
            'group from the tag': group ?? '(none)',
            [`files of ${MOLECULES_PROJECT} in the stor`]: this._storCount(MOLECULES_PROJECT),
            'molecule groups found': groups.size,
            'groups (first 8)': [...groups.keys()].slice(0, 8).join(', ') || '(none)',
            'this group found': group ? Boolean(groups.get(group)) : false,
            disabled: this._moleculesConfig.disabled ?? false,
            reason: this._moleculesConfig.reason ?? '(none)',
            'dimmed by page context': !this._isPageContext,
        });
        console.groupEnd();
        /* eslint-enable no-console */
    }

    /**
     * WHICH occurrence of the tag the swap rewrites, in the shape `replaceComponentTag` reads.
     *
     * That function only looks at the last segment of the selector and pulls an `:nth-of-type(N)` out
     * of it — so a selector is, in practice, an occurrence index with CSS punctuation around it. The
     * in-place editor publishes that index directly (position among the elements with the same tag on
     * screen), and this puts it back in the shape the existing contract parses, instead of changing
     * the contract for one caller.
     *
     * THE LIMIT, and it is the same one the L3 selector always had: the index is of the ELEMENT on
     * screen, and `replaceComponentTag` uses it as an index of the occurrence in the SOURCE. One
     * source occurrence inside a `.map()` renders N elements, and the two stop lining up — out of
     * range it falls back to the first occurrence. Swapping "all" is the honest answer there, and it
     * is already an option in the panel.
     */
    /**
     * WHERE in the source the swap writes — an exact offset, or the reason there is none.
     *
     * THE DEFECT THIS REPLACES (102047/consultas): the in-place editor published the
     * element's position among its peers ON SCREEN, and `replaceComponentTag` read it as a position
     * among the occurrences IN THE TEXT. The source order follows the order the render helpers are
     * DECLARED; the screen order follows the order they are COMPOSED. On that page `render()` is
     * declared last and paints first, so screen 0 was text 5 — selecting the header button rewrote
     * the first button of `renderActions`, inside a table, off screen, in silence.
     *
     * The structural anchor answers the question the index only pretended to: it addresses the
     * element itself. When it cannot, the swap REFUSES. Writing somewhere is not better than
     * writing nowhere when the somewhere is wrong, and a silent wrong write is the hardest kind to
     * notice — it took a page whose two orders are almost reversed to expose this one.
     *
     * `all` does not target anything, so it falls through with no offset.
     */
    private _swapTargetOffset(source: string): { ok: true; offset?: number } | { ok: false; reason: string } {
        const studio = this._studioSelection;
        if (!studio || this._moleculeReplaceMode === 'all') return { ok: true };

        const path = studio.anchorPath;
        if (!path || path.length === 0) {
            // The picker usually knows WHY (the markup lives in a molecule's own file, the page has
            // no target file…). Saying "I do not know where it is" over an answer we were handed
            // sends the user looking in the wrong place.
            return {
                ok: false,
                reason: studio.refusal
                    ? tStudio('swap.noAnchorBecause', { reason: studio.refusal })
                    : tStudio('swap.noAnchor'),
            };
        }

        const resolved = resolveStructuralAnchor(scanTemplateTree(source), path);
        if (!resolved.ok) {
            return { ok: false, reason: tStudio('swap.anchorNotFound', { reason: tr(resolved.reason) }) };
        }

        // The anchor resolved, but to something else: the file changed under the selection. Saying
        // which tag is there beats rewriting it.
        const expected = this._oldSelectedTag.toLowerCase();
        if (resolved.element.tag !== expected) {
            return {
                ok: false,
                reason: tStudio('swap.anchorTagMismatch', { found: resolved.element.tag, expected }),
            };
        }

        return { ok: true, offset: resolved.element.openStart };
    }

    private _selectorForSwap(): string | undefined {
        const studio = this._studioSelection;
        if (!studio?.tag) return undefined;
        return studio.occurrence > 0 ? `${studio.tag}:nth-of-type(${studio.occurrence + 1})` : studio.tag;
    }

    // ─── Knob helpers ─────────────────────────────────────────────────

    private get _knobValues(): Record<string, number | null> {
        return {
            page: this._pageValue,
            layout: this._layoutValue,
            molecules: this._moleculesValue,
        };
    }

    private _getKnobConfig(key: string): IKnobConfig {
        switch (key) {
            case 'page': return this._pageConfig;
            case 'layout': return this._layoutConfig;
            case 'molecules': return this._moleculesConfig;
            default: return DISABLED_CONFIG(key);
        }
    }

    private _setKnobValue(key: string, value: number | null) {
        switch (key) {
            case 'page': {
                this._pageValue = value;
                // Selecting via the knob opens the page (the plugin's cards fire
                // select-page with the file; the knob only knows the index).
                const entry = value !== null && value > 0 && value <= this._pageEntries.length
                    ? this._pageEntries[value - 1] : null;
                if (entry?.file) this._openPage(entry.file);
                break;
            }
            case 'layout':
                this._layoutValue = value;
                // Real layouts only (1..max-1); the last slot (max) is "+ Add layout".
                if (value !== null && value > 0 && value < this._layoutConfig.max) {
                    setAuraState('actualLayout', value);
                    saveAuraProject();
                    this._notifySitesPage();
                    this._repaintPageForCombination();
                    this._pageReloadToken += 1; // page list re-scans for the new variation
                }
                break;
            case 'molecules':
                this._moleculesValue = value;
                this._onMoleculesChanged(value);
                return;
        }
        this.requestUpdate();
    }

    private async _onLayoutCreated(value: number) {
        // A new layout was persisted to project.json. Rebuild the layout knob so it
        // includes the new entry (and a fresh "+ Add" slot), then select it.
        await this._initLayoutKnob();
        this._setKnobValue('layout', value);
    }

    private _onKnobChange(key: string, e: CustomEvent) {
        this._selectedKnob = key;
        this._setKnobValue(key, e.detail.value);
    }

    // ─── Page knob (selectPage plugin) ────────────────────────────────

    private _onPageConfig(e: CustomEvent) {
        const { min, max, labels, pages } = e.detail;
        this._pageConfig = { key: 'page', min, max, labels };
        if (pages) this._pageEntries = pages;
        // A new list (another module) makes the old index meaningless: it points at the page on screen, or at none.
        this._syncPageValue();
        this.requestUpdate();
    }

    /** The page knob on the page on screen (aura.actualPage), or on "All" when the list does not have it. */
    private _syncPageValue(): void {
        const page = getAuraState()?.actualPage;
        const index = page ? this._pageEntries.findIndex(entry => entry.file.project === page.project && entry.file.shortName === page.shortName) : -1;
        this._pageValue = index >= 0 ? index + 1 : 0;
    }

    private _onPageSelect(e: CustomEvent) {
        // The list (re)loaded and pointed at the page already on screen: nothing to open, and opening it would
        // navigate the app and rebind the file editors.
        if (e.detail.auto) {
            this._pageValue = e.detail.value;
            this.requestUpdate();
            return;
        }
        this._pageValue = e.detail.value;
        const file = e.detail.file as mls.stor.IFileInfo | null;
        if (file) this._openPage(file);
        this.requestUpdate();
    }

    private _onKnobClick(key: string) {
        if (key !== 'molecules') { this._clearMoleculePreview(); this._moleculeCatalog.close(); }
        this._selectedKnob = key;
        this.requestUpdate();
    }

    // ─── Lifecycle ────────────────────────────────────────────────────

    private async setLastOpenedFileIfNeeded() {
        if (!mls.actual[3].path) return;
        const lastFileOpened = getLastOpenedFiles(mls.actualProject || 0);
        if (!lastFileOpened || !lastFileOpened[3]) return;
        mls.actual[3].setFullName(lastFileOpened[3] as string);
    }

    /**
     * The page this service acts on: the file open in the l3 editor or, when there is none, the page on
     * screen (`aura.actualPage`).
     *
     * After a reload the l3 editor has not reopened anything yet, and the page on screen was published
     * BEFORE this service subscribed to it — the subscription only hears later changes. With neither,
     * no page was in context, `mls.actualModule` was never set, and the UX and molecules knobs stayed
     * dimmed (even with a molecule selected) until something changed the page.
     */
    private async _pageInContext(): Promise<mls.stor.IFileInfo | null> {
        const file = await this._getActual3File();
        if (file) return file;
        const page = getAuraState().actualPage;
        if (!page?.folder || !page.shortName) return null;
        return {
            project: page.project,
            shortName: page.shortName,
            folder: page.folder,
            level: page.level,
            extension: page.extension,
        } as mls.stor.IFileInfo;
    }

    private async _getActual3File(): Promise<mls.stor.IFileInfo | null> {
        const fromStore = await mls.actual[3].getStorFile() ?? null;
        if (fromStore) return fromStore;
        const path: string = mls.actual[3]?.path ?? '';
        if (!path) return null;
        const lastSlash = path.lastIndexOf('/');
        if (lastSlash < 0) return null;
        const folder = path.substring(0, lastSlash);
        const shortName = path.substring(lastSlash + 1);
        if (!folder || !shortName) return null;
        return { project: mls.actual[3].project, folder, shortName, level: 3, extension: '.ts' } as mls.stor.IFileInfo;
    }

    /**
     * Module names declared by the ACTIVE project, cached per project.
     *
     * THIS LIST IS WHAT SWITCHES BOTH KNOBS ON. It is the guard `_trySetActualModule` uses, so an
     * empty list means `mls.actualModule` is never set, `isPageFile` answers false for EVERY folder,
     * `_isPageContext` goes false and the layout and molecules knobs render dimmed and unclickable.
     *
     * It used to read `l2/project.js` -> `projectConfig.modules`, and that array is `[]` in every
     * real project (checked across 102043/45/46/47/48/49/50/51): the modules live in
     * `l5/project.json`, which is where the Module knob of serviceProject reads them from, with the
     * shape `{ moduleName, backend, … }`. Two services, two sources, one of them empty by
     * construction — so this one now reads the same file as the other, and keeps the old source as a
     * fallback for whatever project still fills it in.
     */
    private async _loadModuleNames(): Promise<string[]> {
        const project = (getAuraState().actualProject || mls.actualProject) as number;
        if (!project) return [];
        if (this._moduleNamesProject === project) return this._moduleNames;

        const names: string[] = [];
        try {
            const config: any = await getConfigProject(project);
            for (const entry of (config?.modules ?? []) as any[]) {
                const name = entry?.moduleName ?? entry?.name ?? '';
                if (name) names.push(String(name));
            }
        } catch (error) {
            console.warn(`[serviceGenome] could not read the modules of ${project}`, error);
        }

        if (!names.length) {
            try {
                const mod = await import(`/_${project}_/l2/project.js`);
                for (const entry of (mod?.projectConfig?.modules ?? []) as IModule[]) {
                    if (entry?.name) names.push(entry.name);
                }
            } catch { /* the l5 answer is the one that counts; this is the fallback */ }
        }

        if (!names.length) {
            console.warn(`[serviceGenome] project ${project} declares no module: the layout and molecules knobs stay dimmed (no page context)`);
            return [];  // NOT cached: a project whose config is still loading has to be asked again
        }

        this._moduleNames = names;
        this._moduleNamesProject = project;
        return this._moduleNames;
    }

    private async _trySetActualModule(file: mls.stor.IFileInfo | null): Promise<void> {
        if (!file) return;
        const names = await this._loadModuleNames();
        const firstSegment = (file.folder ?? '').split('/')[0];
        if (!firstSegment) return;
        if (names.includes(firstSegment)) mls.setActualModule(firstSegment);
    }

    private async _updateCurrentPage(file: mls.stor.IFileInfo | null) {
        this._currentPageFile = file;
        this._updateMenuTitle(); // single choke point for the page in context
        if (!file) {
            this._actualPage = null;
            this._isPageContext = false;
            console.info('[serviceGenome] no l3 file in context: layout and molecules knobs stay off');
            return;
        }
        this._isPageContext = isPageFile(file.folder ?? '');
        // This ONE flag dims both the layout and the molecules knobs (and makes them unclickable), so
        // when it is false it has to say which half failed: `isPageFile` wants a folder shaped
        // `<module>/web/<device>/page<NN>` AND `mls.actualModule` set to that same module — an unset
        // module turns every file into "not a page".
        if (!this._isPageContext) {
            console.info(`[serviceGenome] '${file.folder}' is not a page of '${mls.actualModule || '(no module)'}': layout and molecules knobs stay off`);
        }
    }

    // ─── Repaint preview on layout/DS change ──────────────────────────

    /** Tell the runtime shell (mls.sites) which UX is active — UX 2 → setPage(21); the UI never
     *  picks a page. No-op until the base registers its handlers; fired even when the
     *  preview repaint is skipped (same folder), so the shell never drifts. */
    private _notifySitesPage(): void {
        const layout = getAuraState().actualLayout ?? 1;
        try { mls.sites.setPage(sitesPageNumber(layout)); } catch { /* base not registered */ }
    }

    /** Current page file in the folder of the current UX (page{UX}1): the UI only swaps tokens. */
    private _variationPageFile(): mls.stor.IFileInfo | null {
        const base = this._currentPageFile;
        if (!base || !base.folder) return null;
        if (!/page\d+(\/|$)/.test(base.folder)) return null; // no variation segment to swap
        const layout = getAuraState().actualLayout ?? 1;
        return { ...base, folder: withUxFolder(base.folder, layout) } as mls.stor.IFileInfo;
    }

    /** Repaint the preview for the current layout/DS combination — ALWAYS, even when the
     *  page doesn't exist for it yet (the preview shows its own "not found" state; keeping
     *  the old variation on screen reads as if the knob change did nothing). */
    private async _repaintPageForCombination(): Promise<void> {
        const file = this._variationPageFile();
        if (!file) return;
        // Already showing this combination → nothing to repaint.
        if (this._currentPageFile && file.folder === this._currentPageFile.folder) return;
        await this._openPage(file);
    }

    /**
     * Force the CURRENT page to re-render (e.g. after a DS save changed global.css).
     * Unlike _repaintPageForCombination, this has no "same folder" guard — it re-fires
     * the open action for the page already in view so the preview rebuilds (and re-reads
     * the regenerated global.css via buildFile).
     */
    private _repaintCurrentPage(): void {
        const file = this._currentPageFile;
        if (!file) return;
        const params: any = {
            action: 'open',
            level: mls.actualLevel,
            project: file.project,
            shortName: file.shortName,
            extension: file.extension,
            folder: file.folder,
            position: this.position,
        };
        mls.events.fire([mls.actualLevel], ['FileAction'], JSON.stringify(params), 0);
    }

    /**
     * Reconcile the preview with the DS picked at PROJECT scope (l6 · serviceExploreProjects).
     * The genome has no DS knob, so (re)entering the service is when we pick up whatever was
     * selected — or edited — there. The folder only changes with the UX; the SAME folder is
     * repainted anyway, since the DS tokens (and therefore global.css) may have changed.
     */
    private async _syncWithProjectDs(): Promise<void> {
        this._notifySitesPage();
        if (!this._isPageContext) return;
        const file = this._variationPageFile();
        if (!file) return;
        if (this._currentPageFile && file.folder !== this._currentPageFile.folder) {
            await this._repaintPageForCombination();
        } else {
            this._repaintCurrentPage();
        }
    }

    /** Open a page into the preview (single implementation since the Page knob moved here). */
    private async _openPage(file: mls.stor.IFileInfo, storFiles?: any): Promise<void> {
        let name = `_${file.project}_${file.shortName}`;
        if (file.folder) name = `_${file.project}_${file.folder}/${file.shortName}`;
        for (const lv of [3, 4]) {
            mls.actual[lv].setFullName(name);
            mls.actual[lv][this.position as ('right' | 'left')] = file;
        }

        const files = storFiles ?? await mls.stor.getFiles({ project: file.project, shortName: file.shortName, folder: file.folder, loadContent: false });
        if ([1, 2, 3, 4].includes(mls.actualLevel) && files.ts) await createModel(files.ts);
        if ([2, 3, 4].includes(mls.actualLevel) && files.less) await createModel(files.less);
        if ([2, 3, 4].includes(mls.actualLevel) && files.html) await createModel(files.html);

        saveOpenedFile(file.project, 4, mls.actual[4].getFullName());
        saveOpenedFile(file.project, 3, mls.actual[3].getFullName());

        const pageRef: IAuraPage = { project: file.project, shortName: file.shortName, folder: file.folder, level: file.level, extension: file.extension };
        setAuraState('actualPage', pageRef);
        saveAuraProject();

        this._updateCurrentPage(file);

        const params: any = {
            action: 'open',
            level: mls.actualLevel,
            project: file.project,
            shortName: file.shortName,
            extension: file.extension,
            folder: file.folder,
            position: this.position,
        };
        mls.events.fire([mls.actualLevel], ['FileAction'], JSON.stringify(params), 0);
        await this._navigateApp(file);
        this.requestUpdate();
    }

    /**
     * Takes the RUNNING APP to the page the knob selected.
     *
     * `_openPage` above opens the file in the l3/l4 editors — which is what the knob used to do, and
     * the whole of it: the editors changed and the app on screen stayed on whatever page it was
     * rendering. Two different things were being called "open the page".
     *
     * The app navigates by URL, and the route of each page is declared in `l5/config.json` under
     * `projects[<id>].modules[].frontend.pages[]`, keyed by the very file this knob holds (`source`).
     * Reading the route and navigating is shared with the serviceSource "Abrir página" action
     * (pageNavigation.ts), so both take the app to the same place.
     */
    private async _navigateApp(file: mls.stor.IFileInfo): Promise<void> {
        await navigateAppToPage(file, (getAuraState().actualProject || mls.actualProject) as number);
    }

    private _onFileActionGenome = async (ev: mls.events.IEvent) => {
        if (!ev.desc) return;
        try {
            const fa = JSON.parse(ev.desc) as mls.events.IFileAction;
            if (fa.action !== 'open' || fa.position !== 'left') return;
            const file = await this._pageInContext();
            this._updateCurrentPage(file);
            this.requestUpdate();
        } catch { /* ignore */ }
    };

    async connectedCallback() {
        super.connectedCallback();
        AuraInitState();
        subscribe('aura.edit.selection', this);
        subscribe('aura.actualPage', this);
        await this._loadModuleNames(); // warm the guard used by the menu title — BEFORE the knob
        await this.setLastOpenedFileIfNeeded();
        await this._initLayoutKnob();
        mls.events.addEventListener([this.level], ['FileAction'], this._onFileActionGenome);
        // On demand, from the console: select an element in the preview and ask.
        (window as unknown as Record<string, unknown>).auraGenomeDiagnose = () => this._diagnose('manual');
        await this._diagnose('connectedCallback');
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._clearMoleculePreview();
        this._stopCreateWatch();
        this._moleculeCatalog.close();
        delete (window as unknown as Record<string, unknown>).auraGenomeDiagnose;
        unsubscribe('aura.edit.selection', this);
        unsubscribe('aura.actualPage', this);
        // @ts-ignore
        mls.events.removeEventListener([this.level], ['FileAction'], this._onFileActionGenome);
    }

    async firstUpdated() {
        const file = await this._pageInContext();
        await this._trySetActualModule(file);
        await this._updateCurrentPage(file);
        // Same order as onServiceClick: the module has to be set before the project config is read.
        await this._initLayoutKnob();
        await this._syncWithProjectDs();
        await this._diagnose('firstUpdated');
    }

    // ─── Render ───────────────────────────────────────────────────────

    createRenderRoot() { return this; }

    render() {
        const lang = this.getMessageKey(messages);
        this.msg = messages[lang];

        return html`
            <div class="flex flex-col min-h-full bg-white dark:bg-gray-950 text-gray-800 dark:text-gray-200">
                ${this._renderKnobRow()}
                ${this._renderDetailsRow()}
            </div>
        `;
    }

    // ─── Knob Row ─────────────────────────────────────────────────────

    private _renderKnobRow() {
        return html`
            <aura--widgets--aura-service-intro-102020
                .heading=${this.msg.svcTitle}
                .help=${this.msg.intro}
            ></aura--widgets--aura-service-intro-102020>
            <div class="
                flex items-center justify-center
                px-2 pb-3 svc-knobs
                border-b border-gray-200 dark:border-gray-800
                gap-0
            " style="--knob-scale: 0.5">
                ${this._renderKnobItem('page')}
                ${this._renderKnobItem('layout')}
                ${this._renderKnobItem('molecules')}
            </div>
        `;
    }

    private _renderKnobItem(key: string) {
        const config = this._getKnobConfig(key);
        const value = this._knobValues[key];
        const isContext = this._selectedKnob === key;
        const isDisabled = config.disabled ?? false;
        // Page is always operable (it's how a page gets selected in the first place);
        // the other knobs only make sense with a page in context.
        const noContext = key !== 'page' && !this._isPageContext;

        const label = this.msg[key as keyof MessageType] || key;
        const fullLabel = this.msg[`${key}Full` as keyof MessageType] || label; // tooltip: name in full
        // WHY it is off, under the name. `noContext` wins when both apply: with no page in context
        // the knob would not operate even if its own list were fine.
        const off = noContext
            ? (this._currentPageFile ? this.msg.notAPage : this.msg.noPageSelected)
            : (isDisabled && config.reason ? this.msg[config.reason] : '');
        const title = off ? `${fullLabel} — ${off}` : fullLabel;

        return html`
            <div title=${title} class="flex flex-col items-center gap-0.5 ${isDisabled ? 'cursor-not-allowed' : ''} ${noContext ? 'opacity-30 pointer-events-none' : ''}">
                <aura--widgets--aura-select-knob-102020
                    .min=${config.min}
                    .max=${config.max}
                    .value=${value}
                    .step=${1}
                    .active=${true}
                    .disabled=${isDisabled}
                    .selected=${isContext}
                    .showTicks=${false}
                    @knob-change=${(e: CustomEvent) => this._onKnobChange(key, e)}
                ></aura--widgets--aura-select-knob-102020>

                <div
                    class="flex flex-col items-center gap-0.5 cursor-pointer"
                    @click=${() => this._onKnobClick(key)}
                >
                    <span class="
                        text-[9px] font-semibold uppercase tracking-wider
                        ${isContext
                ? 'text-gray-700 dark:text-gray-200'
                : 'text-gray-400 dark:text-gray-600'}
                        transition-colors duration-200
                    ">${label}</span>

                    <div class="
                        w-full h-0.5 rounded-full
                        transition-all duration-200
                        ${isContext
                ? 'bg-cyan-400 shadow-[0_0_4px_1px_rgba(34,211,238,0.6),0_0_8px_2px_rgba(34,211,238,0.3)]'
                : 'bg-transparent'}
                    "></div>
                </div>
            </div>
        `;
    }

    // ─── Details Row ──────────────────────────────────────────────────

    private _renderDetailsRow() {
        return html`
            <div class="flex flex-col flex-1">
                <div class="flex flex-col gap-3 px-4 py-4 flex-1"
                    @select-page=${(e: CustomEvent) => this._onPageSelect(e)}
                    @page-config=${(e: CustomEvent) => this._onPageConfig(e)}
                    @select-layout=${(e: CustomEvent) => this._setKnobValue('layout', e.detail.value)}
                    @layout-created=${(e: CustomEvent) => this._onLayoutCreated(e.detail.value)}
                    @layout-renamed=${() => this._initLayoutKnob()}
                    @select-molecule=${(e: CustomEvent) => this._setKnobValue('molecules', e.detail.value)}
                    @molecule-replace-mode=${(e: CustomEvent) => { this._clearMoleculePreview(); this._moleculeReplaceMode = e.detail.value; this.requestUpdate(); }}
                >
                    ${this._renderContextStatusArea()}
                </div>
            </div>
        `;
    }

    private _renderContextStatusArea() {
        // The page picker works without a page in context — it's how one gets selected.
        if (this._selectedKnob === 'page') return html`
            <aura--plugins--select-page-102020
                .value=${this._pageValue}
                .reloadToken=${this._pageReloadToken}
            ></aura--plugins--select-page-102020>
        `;
        if (!this._isPageContext) return html`
            <div class="rounded-lg border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 px-3 py-2.5">
                <span class="text-sm text-amber-600 dark:text-amber-400">
                    ${!this._currentPageFile ? this.msg.noPageSelected : this.msg.notAPage}
                </span>
            </div>
        `;
        switch (this._selectedKnob) {
            case 'layout': {
                // A UX is a set of templates per page: the plugin edits the template of the page in
                // context, keyed "<module>/<page>" (module = first folder segment).
                const folder = this._currentPageFile?.folder ?? '';
                const mod = folder.split('/')[0] || null;
                const page = this._currentPageFile?.shortName ?? null;
                return html`
                    <aura--plugins--select-ux-102020
                        .value=${this._layoutValue}
                        .module=${mod}
                        .page=${page}
                    ></aura--plugins--select-ux-102020>
                `;
            }
            case 'molecules':
                return html`
                    <aura--plugins--select-molecule-102020
                        .group=${this._selectedMoleculeGroup}
                        .description=${this._selectedMoleculeGroupDescription}
                        .files=${this._selectedMoleculeFiles}
                        .origins=${this._selectedMoleculeOrigins}
                        .value=${this._moleculesValue}
                        .replaceMode=${this._moleculeReplaceMode}
                        .error=${this._moleculeError}
                        .previewValue=${this._moleculePreviewValue}
                        .previewUnavailable=${this._moleculePreviewUnavailable}
                        .catalogAvailable=${!!this._catalogFile()}
                        .moduleSwap=${this._moduleSwap}
                        @molecule-module-swap=${(e: CustomEvent) => this._onModuleSwapEvent(e.detail)}
                        .customize=${this._customize}
                        .staleImport=${this._staleImport}
                        @molecule-customize=${(e: CustomEvent) => void this._onCustomizeEvent(e.detail)}
                        .revert=${this._revert}
                        .revertFrom=${this._revertFrom}
                        @molecule-revert=${(e: CustomEvent) => void this._onRevertEvent(e.detail)}
                        .improve=${this._improve}
                        @molecule-improve=${(e: CustomEvent) => void this._onImproveEvent(e.detail)}
                        .create=${this._create}
                        .taskFor=${this._agentTask?.flow ?? null}
                        @molecule-open-task=${() => void this._openAgentTask()}
                        @molecule-create=${(e: CustomEvent) => void this._onCreateEvent(e.detail)}
                        @molecule-catalog=${() => void this._openMoleculeCatalog()}
                        @molecule-preview=${(e: CustomEvent) => void this._onMoleculePreview(e.detail.value)}
                    ></aura--plugins--select-molecule-102020>
                `;
            default:
                return nothing;
        }
    }
}

/// <mls fileReference="_102020_/l2/aura/plugins/selectModule.ts" enhancement="_102027_/l2/enhancementLit.ts"/>

import { html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { StateLitElement } from '/_102029_/l2/stateLitElement.js';
import { setLastModule, openElementInServiceDetails } from '/_102027_/l2/libCommom.js';
import { getAuraState, setAuraState, saveAuraProject } from '/_102020_/l2/aura/helpers/auraState.js';
import {
    listVariationsStatus, variationAction, VARIATION_DEVICES,
    type ModuleVariationStatus, type PageVariationEntry, type PageVariationStatus, type VariationDevice,
} from '/_102020_/l2/aura/helpers/dsMatch/variationStatus.js';
import { setTask, getTask, subscribeTaskManager } from '/_102020_/l2/aura/helpers/taskManager.js';
import { getState, setState } from '/_102029_/l2/collabState.js';
import { executeBeforePromptStream, loadAgent } from '/_102027_/l2/aiAgentOrchestration.js';
import { createThread, getUserId } from '/_102025_/l2/collabMessagesHelper.js';
import { getThreadByName } from '/_102025_/l2/collabMessagesIndexedDB.js';
import { getTemporaryContext } from '/_102027_/l2/aiAgentHelper.js';
import '/_102020_/l2/aura/plugins/navHeader.js';
import '/_102020_/l2/aura/plugins/pluginMenuEditor.js';
import { offerTour } from '/_102027_/l2/tour/tour.js';
import '/_102027_/l2/tour/tourHelp.js';
import { MODULE_TOUR } from '/_102020_/l2/aura/tour/tours.js';
import { tryReadConfig } from '/_102020_/l2/aura/plugins/helpers/configIo.js';
import { findModuleEntry, readModuleMenu } from '/_102020_/l2/aura/plugins/helpers/menuConfigCore.js';
import type { INavOption } from '/_102020_/l2/aura/plugins/helpers/navHeaderList.js';

/** Tag of the menu editor the Menu section opens in the details area (it defines itself on import). */
const MENU_EDITOR_TAG = 'aura--plugins--plugin-menu-editor-102020';

/** What the Menu section shows: counts, or why the editor cannot open. */
type MenuSummary =
    | { kind: 'ready'; items: number; hidden: number; issues: number }
    | { kind: 'disabled'; reason: 'noEntry' | 'noPages' | 'error' };

// ─── i18n ─────────────────────────────────────────────────────────────
/// **collab_i18n_start**
const message_en = {
    title: 'Module',
    desc: 'A module organizes the project source files into logical areas, each with its own pages, components, and shared code.',
    allTitle: 'All Modules',
    allDesc: 'Overview of all modules in this project.',
    customTitle: 'New Module',
    customDesc: 'Add a new module to organize a new area of the project.',
    noModules: 'No modules found in this project.',
    noResults: 'No modules match your search.',
    createNew: 'New Module',
    searchPlaceholder: 'Search modules…',
    inDevelopment: 'In development',
    selectBtn: 'Select Module',
    actualModule: 'actual module',
    variationsTitle: 'Variations',
    variationsLoading: 'Checking variations…',
    variationsError: 'Could not load the variations.',
    statusFresh: 'up to date',
    statusMaterialize: 'materialize pending',
    statusGeneration: 'generation pending',
    statusStale: 'outdated',
    statusRefused: 'refused by the materializer',
    regenerateVariation: 'Regenerate refused pages',
    ownTemplatesWord: 'with own template',
    baseChoicesWord: 'with a new template to apply',
    newTemplate: 'new template',
    baseLabel: 'base',
    staleBecause: 'changed',
    deviceDesktop: 'desktop',
    deviceMobile: 'mobile',
    generateVariation: 'Generate variation',
    materializeVariation: 'Materialize',
    variationRunning: 'Running…',
    variationDone: 'Task finished',
    orphanLabel: 'orphan',
    pagesWord: 'pages',
    followTask: 'Follow task',
    menuTitle: 'Menu',
    menuEdit: 'Edit menu',
    menuItems: 'in the menu',
    menuHidden: 'hidden',
    menuIssues: 'inconsistencies',
    menuNoEntry: 'This module has no entry in l5/config.json.',
    menuNoPages: 'No page of this module is registered in l5/config.json yet.',
    menuError: 'Could not read l5/config.json.',
};
type MessageType = typeof message_en;
const messages: Record<string, MessageType> = {
    en: message_en,
    pt: {
        title: 'Módulo',
        desc: 'Um módulo organiza os arquivos fonte do projeto em áreas lógicas, cada uma com suas próprias páginas, componentes e código compartilhado.',
        allTitle: 'Todos os Módulos',
        allDesc: 'Visão geral de todos os módulos deste projeto.',
        customTitle: 'Novo Módulo',
        customDesc: 'Adicione um novo módulo para organizar uma nova área do projeto.',
        noModules: 'Nenhum módulo encontrado neste projeto.',
        noResults: 'Nenhum módulo corresponde à sua busca.',
        createNew: 'Novo Módulo',
        searchPlaceholder: 'Buscar módulos…',
        inDevelopment: 'Em desenvolvimento',
        selectBtn: 'Selecionar Módulo',
        actualModule: 'módulo atual',
        variationsTitle: 'Variações',
        variationsLoading: 'Verificando variações…',
        variationsError: 'Não foi possível carregar as variações.',
        statusFresh: 'atualizado',
        statusMaterialize: 'pendente materialize',
        statusGeneration: 'pendente geração',
        statusStale: 'desatualizada',
        statusRefused: 'recusada pelo materializador',
        regenerateVariation: 'Refazer páginas recusadas',
        ownTemplatesWord: 'com template próprio',
        baseChoicesWord: 'com template novo a aplicar',
        newTemplate: 'template novo',
        baseLabel: 'base',
        staleBecause: 'mudou',
        deviceDesktop: 'desktop',
        deviceMobile: 'mobile',
        generateVariation: 'Gerar variação',
        materializeVariation: 'Materializar',
        variationRunning: 'Executando…',
        variationDone: 'Task concluída',
        orphanLabel: 'órfã',
        pagesWord: 'páginas',
        followTask: 'Acompanhar task',
        menuTitle: 'Menu',
        menuEdit: 'Editar menu',
        menuItems: 'no menu',
        menuHidden: 'ocultas',
        menuIssues: 'inconsistências',
        menuNoEntry: 'Este módulo não tem entrada no l5/config.json.',
        menuNoPages: 'Nenhuma página deste módulo está registrada no l5/config.json ainda.',
        menuError: 'Não foi possível ler o l5/config.json.',
    },
    es: {
        title: 'Módulo',
        desc: 'Un módulo organiza los archivos fuente del proyecto en áreas lógicas, cada una con sus propias páginas, componentes y código compartido.',
        allTitle: 'Todos los Módulos',
        allDesc: 'Visión general de todos los módulos de este proyecto.',
        customTitle: 'Nuevo Módulo',
        customDesc: 'Añade un nuevo módulo para organizar una nueva área del proyecto.',
        noModules: 'No se encontraron módulos en este proyecto.',
        noResults: 'Ningún módulo coincide con su búsqueda.',
        createNew: 'Nuevo Módulo',
        searchPlaceholder: 'Buscar módulos…',
        inDevelopment: 'En desarrollo',
        selectBtn: 'Seleccionar Módulo',
        actualModule: 'módulo actual',
        variationsTitle: 'Variaciones',
        variationsLoading: 'Verificando variaciones…',
        variationsError: 'No se pudieron cargar las variaciones.',
        statusFresh: 'actualizado',
        statusMaterialize: 'materialize pendiente',
        statusGeneration: 'generación pendiente',
        statusStale: 'desactualizada',
        statusRefused: 'rechazada por el materializador',
        regenerateVariation: 'Rehacer páginas rechazadas',
        ownTemplatesWord: 'con plantilla propia',
        baseChoicesWord: 'con plantilla nueva por aplicar',
        newTemplate: 'plantilla nueva',
        baseLabel: 'base',
        staleBecause: 'cambió',
        deviceDesktop: 'desktop',
        deviceMobile: 'mobile',
        generateVariation: 'Generar variación',
        materializeVariation: 'Materializar',
        variationRunning: 'Ejecutando…',
        variationDone: 'Tarea finalizada',
        orphanLabel: 'huérfana',
        pagesWord: 'páginas',
        followTask: 'Seguir tarea',
        menuTitle: 'Menú',
        menuEdit: 'Editar menú',
        menuItems: 'en el menú',
        menuHidden: 'ocultas',
        menuIssues: 'inconsistencias',
        menuNoEntry: 'Este módulo no tiene entrada en l5/config.json.',
        menuNoPages: 'Ninguna página de este módulo está registrada en l5/config.json todavía.',
        menuError: 'No se pudo leer l5/config.json.',
    },
};
/// **collab_i18n_end**

// ─── Types ───────────────────────────────────────────────────────────

interface IModule {
    name: string;
    path: string;
}

// ─── Component ───────────────────────────────────────────────────────

@customElement('aura--plugins--select-module-102020')
export class PluginSelectModule extends StateLitElement {

    @property({ attribute: false }) modules: IModule[] = [];
    @property({ attribute: false }) value: number | null = null;
    @property({ attribute: false }) reloadToken: number = 0;

    @state() private _search: string = '';

    // ─── Variations panel state ───────────────────────────────────────
    @state() private _variations: ModuleVariationStatus[] | null = null;
    @state() private _varsLoading: boolean = false;
    @state() private _varsError: boolean = false;
    @state() private _expandedVariation: string | null = null;
    @state() private _expandedPage: string | null = null;
    private _varsLoadedFor: string | null = null;
    private _varsLoadSeq = 0;

    // ─── Menu section state (TASK-102020-config-menu-editor) ──────────
    @state() private _menu: MenuSummary | null = null;
    private _menuLoadedFor: string | null = null;
    private _menuLoadSeq = 0;
    private _threadCache = new Map<string, Promise<any>>();
    private _taskInfoByKey = new Map<string, { taskId: string; task?: mls.msg.TaskData; message?: mls.msg.Message }>();
    private _unsubTasks: (() => void) | undefined;

    connectedCallback() {
        super.connectedCallback();
        this._unsubTasks = subscribeTaskManager(() => this.requestUpdate());
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._unsubTasks?.();
    }

    willUpdate(changed: Map<string, unknown>) {
        if (changed.has('value')) this._search = '';
        // Service (re)open bumps the token: drop the guard so the stor is re-checked
        // (files may have been deleted/created outside this panel).
        if (changed.has('reloadToken')) {
            this._varsLoadedFor = null;
            this._menuLoadedFor = null;
        }
        this._maybeLoadVariations();
        this._maybeLoadMenu();
    }

    private get msg(): MessageType {
        const lang = this.getMessageKey(messages);
        return messages[lang];
    }

    private get _isAll(): boolean {
        return this.value === 0;
    }

    private get _isCustom(): boolean {
        return this.value !== null && this.value > this.modules.length;
    }

    private get _selectedModule(): IModule | null {
        if (this.value === null || this.value <= 0 || this.value > this.modules.length) return null;
        return this.modules[this.value - 1];
    }

    private _doSelectModule(name: string) {
        const actualPrj = getAuraState().actualProject
        if (!actualPrj) return;
        setLastModule(actualPrj, name);
        mls.setActualModule(name);
        setAuraState('actualModule', name);
        saveAuraProject();
        this.requestUpdate();
    }

    createRenderRoot() { return this; }

    // The first time the modules are on screen, their tour is offered (once per version: studioTour remembers).
    private _tourOffered = false;

    updated(changed: Map<string, unknown>) {
        super.updated(changed);
        if (this._tourOffered || !this.modules.length) return;
        this._tourOffered = true;
        setTimeout(() => offerTour(MODULE_TOUR, { busy: false }), 800);
    }

    render() {
        if (this._isAll) return this._renderAll();
        if (this._isCustom) return this._renderCustom();
        return this._renderSelected();
    }

    // ─── Scenario renders ─────────────────────────────────────────────

    private _renderSelected() {
        const module = this._selectedModule;
        const max = this.modules.length + 1;
        const isActual = module !== null && getAuraState().actualModule === module.name;
        return html`
            <div class="flex flex-col gap-3">
                ${this._renderNav(module?.name ?? '', this.msg.desc, this.value ?? 0, max)}
                ${module
                    ? isActual
                        ? html`<span data-tour="module-select" class="
                            self-end text-sm px-2 py-0.5 rounded-full font-medium
                            bg-emerald-100 dark:bg-emerald-900/30
                            text-emerald-600 dark:text-emerald-400
                        ">${this.msg.actualModule}</span>`
                        : html`<button
                            data-tour="module-select"
                            class="
                                self-end text-sm px-2.5 py-1 rounded
                                bg-indigo-500 dark:bg-indigo-600 text-white
                                hover:bg-indigo-600 dark:hover:bg-indigo-500
                                transition-colors whitespace-nowrap cursor-pointer
                            "
                            @click=${() => this._doSelectModule(module.name)}
                        >${this.msg.selectBtn}</button>`
                    : nothing}
                ${module ? this._renderModuleDetail(module) : nothing}
                ${module ? this._renderVariationsPanel(module) : nothing}
                ${module ? this._renderMenuPanel(module) : nothing}
            </div>
        `;
    }

    // ─── Menu panel ───────────────────────────────────────────────────
    // Summary of the module menu in l5/config.json (the source of truth of the menu) and the button that opens
    // pluginMenuEditor in the details panel, like the Header knob does with its editor.

    private _maybeLoadMenu(): void {
        const module = this._selectedModule;
        if (!module) {
            this._menuLoadedFor = null;
            this._menu = null;
            return;
        }
        if (module.name === this._menuLoadedFor) return;
        this._menuLoadedFor = module.name;
        void this._loadMenu(module.name);
    }

    private async _loadMenu(moduleName: string): Promise<void> {
        const seq = ++this._menuLoadSeq;
        this._menu = null;
        const project = getAuraState().actualProject;
        if (!project) return;
        const config = await tryReadConfig(project);
        if (seq !== this._menuLoadSeq) return; // superseded by a newer load
        if (config === undefined) {
            this._menu = { kind: 'disabled', reason: 'error' };
            return;
        }
        const entry = findModuleEntry(config, project, moduleName);
        if (!entry) {
            this._menu = { kind: 'disabled', reason: 'noEntry' };
            return;
        }
        const view = readModuleMenu(entry);
        this._menu = view.rows.length + view.hidden.length === 0
            ? { kind: 'disabled', reason: 'noPages' }
            : { kind: 'ready', items: view.rows.length, hidden: view.hidden.length, issues: view.issues.length };
    }

    private async _openMenuEditor(module: IModule): Promise<void> {
        const project = getAuraState().actualProject;
        if (!project) return;
        const element = document.createElement(MENU_EDITOR_TAG) as HTMLElement & { project?: number; moduleId?: string };
        element.setAttribute('autoPrepare', 'true');
        element.project = project;
        element.moduleId = module.name;
        // On the element, not left to bubble: the details host moves it out of this panel's DOM tree.
        element.addEventListener('menu-saved', () => {
            this._menuLoadedFor = null;
            this._maybeLoadMenu();
        });
        await openElementInServiceDetails(element);
    }

    private _renderMenuPanel(module: IModule) {
        const menu = this._menu;
        const reason = menu?.kind === 'disabled'
            ? { noEntry: this.msg.menuNoEntry, noPages: this.msg.menuNoPages, error: this.msg.menuError }[menu.reason]
            : '';
        return html`
            <div class="flex flex-col gap-1.5" data-tour="module-menu">
                <span class="text-xs font-semibold text-gray-600 dark:text-gray-300">${this.msg.menuTitle}</span>
                ${menu?.kind === 'ready'
                    ? html`
                        <div class="flex items-center gap-2 flex-wrap text-xs text-gray-600 dark:text-gray-400">
                            <span>${menu.items} ${this.msg.menuItems}</span>
                            ${menu.hidden ? html`<span>· ${menu.hidden} ${this.msg.menuHidden}</span>` : nothing}
                            ${menu.issues
                                ? html`<span class="px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">${menu.issues} ${this.msg.menuIssues}</span>`
                                : nothing}
                            <button
                                class="
                                    ml-auto text-sm px-2.5 py-1 rounded
                                    bg-indigo-500 dark:bg-indigo-600 text-white
                                    hover:bg-indigo-600 dark:hover:bg-indigo-500
                                    transition-colors whitespace-nowrap cursor-pointer
                                "
                                @click=${() => void this._openMenuEditor(module)}
                            >${this.msg.menuEdit}</button>
                        </div>`
                    : reason
                        ? html`<span class="text-xs text-gray-400 dark:text-gray-500 italic">${reason}</span>`
                        : nothing}
            </div>
        `;
    }

    // ─── Variations panel ─────────────────────────────────────────────
    // Consolidated per-UX status of the selected module (TASK-102020-genome-ux-3): UX 1 = page11 (the base),
    // UX N = page{N}1 (agentGenomeUx), both devices, plus orphan page* folders. Each page shows its status per
    // device and, when the materializer (input20) refused it, the reasons.

    private _maybeLoadVariations(): void {
        const module = this._selectedModule;
        if (!module) {
            this._varsLoadedFor = null;
            this._variations = null;
            return;
        }
        // Both devices are read: the key is the module only.
        const key = module.name;
        if (key === this._varsLoadedFor) return;
        this._varsLoadedFor = key;
        this._expandedVariation = null;
        this._expandedPage = null;
        this._loadVariations(module.name);
    }

    private _reloadVariations(): void {
        this._varsLoadedFor = null;
        this._maybeLoadVariations();
    }

    private async _loadVariations(moduleName: string): Promise<void> {
        const seq = ++this._varsLoadSeq;
        this._varsLoading = true;
        this._varsError = false;
        this._variations = null;
        const project = getAuraState().actualProject;
        if (!project) { this._varsLoading = false; return; }
        try {
            const variations = await listVariationsStatus(project, moduleName);
            if (seq !== this._varsLoadSeq) return; // superseded by a newer load
            this._variations = variations;
        } catch {
            if (seq !== this._varsLoadSeq) return;
            this._varsError = true;
        } finally {
            if (seq === this._varsLoadSeq) this._varsLoading = false;
        }
    }

    private _statusLabel(status: PageVariationStatus): string {
        switch (status) {
            case 'generation': return this.msg.statusGeneration;
            case 'materialize': return this.msg.statusMaterialize;
            case 'stale': return this.msg.statusStale;
            case 'refused': return this.msg.statusRefused;
            default: return this.msg.statusFresh;
        }
    }

    private _statusChipClass(status: PageVariationStatus): string {
        switch (status) {
            case 'generation': return 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400';
            case 'materialize': return 'bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400';
            case 'stale': return 'bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400';
            case 'refused': return 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400';
            default: return 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400';
        }
    }

    private _renderVariationsPanel(module: IModule) {
        return html`
            <div class="flex flex-col gap-1.5" data-tour="module-variations">
                <span class="text-xs font-semibold text-gray-600 dark:text-gray-300">${this.msg.variationsTitle}</span>
                ${this._varsLoading
                    ? html`<span class="text-xs text-gray-400 dark:text-gray-500 italic">${this.msg.variationsLoading}</span>`
                    : nothing}
                ${this._varsError
                    ? html`<span class="text-xs text-red-500 dark:text-red-400">${this.msg.variationsError}</span>`
                    : nothing}
                ${this._variations?.map(v => this._renderVariationRow(module, v)) ?? nothing}
            </div>
        `;
    }

    private _actionLabel(action: NonNullable<ReturnType<typeof variationAction>>): string {
        switch (action.kind) {
            case 'generate': return this.msg.generateVariation;
            case 'regenerate': return this.msg.regenerateVariation;
            default: return this.msg.materializeVariation;
        }
    }

    private _renderVariationRow(module: IModule, v: ModuleVariationStatus) {
        const taskKey = `variation:${module.name}:${v.variation}`;
        const task = getTask(taskKey);
        const running = task?.status === 'running';
        const total = v.pages.length;
        const affected = v.counts[v.status] ?? 0;
        const expanded = this._expandedVariation === v.variation;
        const action = variationAction(v.kind, v.pages);

        return html`
            <div class="rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 px-3 py-2 flex flex-col gap-1.5">
                <div
                    class="flex flex-col gap-0.5 cursor-pointer"
                    @click=${() => { this._expandedVariation = expanded ? null : v.variation; this._expandedPage = null; }}
                >
                    <div class="flex items-center gap-2">
                        <span class="text-sm font-mono font-semibold text-gray-700 dark:text-gray-200">${v.variation}</span>
                        <span class="ml-auto shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap ${this._statusChipClass(v.status)}">
                            ${this._statusLabel(v.status)}${v.status !== 'fresh' && total ? ` (${affected}/${total} ${this.msg.pagesWord})` : ''}
                        </span>
                    </div>
                    <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span class="text-xs text-gray-500 dark:text-gray-400">${v.layout !== null ? `UX ${v.layout} · ` : ''}${v.name}</span>
                        ${v.kind === 'base' ? html`
                            <span class="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                                ${this.msg.baseLabel}
                            </span>` : nothing}
                        ${v.orphan ? html`
                            <span class="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400">
                                ${this.msg.orphanLabel}
                            </span>` : nothing}
                        ${v.kind === 'ux' && v.ownTemplates ? html`
                            <span class="text-[10px] text-gray-400 dark:text-gray-500">${v.ownTemplates}/${total} ${this.msg.ownTemplatesWord}</span>
                        ` : nothing}
                        ${v.kind === 'base' && v.ownTemplates ? html`
                            <span class="text-[10px] text-gray-400 dark:text-gray-500">${v.ownTemplates}/${total} ${this.msg.baseChoicesWord}</span>
                        ` : nothing}
                    </div>
                </div>
                ${expanded ? html`
                    ${total ? html`
                        <div class="flex flex-col gap-1 pl-1">
                            ${v.pages.map(p => this._renderVariationPage(v, p))}
                        </div>
                    ` : nothing}
                    ${action ? html`
                        <button
                            class="
                                self-start text-xs px-2.5 py-1 rounded
                                bg-indigo-500 dark:bg-indigo-600 text-white
                                hover:bg-indigo-600 dark:hover:bg-indigo-500
                                disabled:opacity-50 disabled:cursor-not-allowed
                                transition-colors cursor-pointer
                            "
                            ?disabled=${running}
                            @click=${(e: Event) => { e.stopPropagation(); this._onVariationAction(module, v); }}
                        >${running ? this.msg.variationRunning : this._actionLabel(action)}</button>
                    ` : nothing}
                ` : nothing}
                ${task ? html`
                    <div class="flex items-center gap-2 text-xs">
                        ${task.status === 'running' ? html`<span class="text-indigo-500 dark:text-indigo-400 italic">${this.msg.variationRunning}</span>` : nothing}
                        ${task.status === 'done' ? html`<span class="text-emerald-600 dark:text-emerald-400">✓ ${this.msg.variationDone}</span>` : nothing}
                        ${task.status === 'error' ? html`<span class="text-red-500 dark:text-red-400 truncate">${task.message ?? 'error'}</span>` : nothing}
                        ${this._taskInfoByKey.get(taskKey)?.task ? html`
                            <button class="ml-auto text-indigo-500 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                                @click=${(e: Event) => { e.stopPropagation(); this._openTask(taskKey); }}>${this.msg.followTask}</button>
                        ` : nothing}
                    </div>
                ` : nothing}
            </div>
        `;
    }

    // One page of a variation: overall status; expanded, the status per device and why (stale reasons,
    // the input20 refusal messages, or the diagnostic when the page cannot be read).
    private _renderVariationPage(v: ModuleVariationStatus, p: PageVariationEntry) {
        const key = `${v.variation}/${p.page}`;
        const expanded = this._expandedPage === key;
        const deviceLabel = (device: VariationDevice) => device === 'desktop' ? this.msg.deviceDesktop : this.msg.deviceMobile;
        return html`
            <div class="flex flex-col gap-0.5">
                <div class="flex items-center gap-2 cursor-pointer"
                    @click=${(e: Event) => { e.stopPropagation(); this._expandedPage = expanded ? null : key; }}>
                    <span class="text-xs text-gray-600 dark:text-gray-300 truncate">${p.page}</span>
                    <span class="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap ${this._statusChipClass(p.status)}">
                        ${this._statusLabel(p.status)}
                    </span>
                </div>
                ${expanded ? html`
                    <div class="flex flex-col gap-0.5 pl-2 border-l border-gray-200 dark:border-gray-700">
                        ${VARIATION_DEVICES.map(device => html`
                            <div class="flex items-center gap-2">
                                <span class="text-[10px] text-gray-400 dark:text-gray-500">${deviceLabel(device)}</span>
                                <span class="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap ${this._statusChipClass(p.devices[device])}">
                                    ${this._statusLabel(p.devices[device])}
                                </span>
                            </div>
                        `)}
                        ${p.templateChoice ? html`
                            <span class="text-[10px] text-amber-600 dark:text-amber-400 break-all">${this.msg.newTemplate}: <span class="font-mono">${p.templateChoice.split('/').slice(-2).join('/')}</span></span>
                        ` : nothing}
                        ${p.staleReasons.length ? html`
                            <span class="text-[10px] text-rose-600 dark:text-rose-400">${this.msg.staleBecause}: ${p.staleReasons.join(', ')}</span>
                        ` : nothing}
                        ${p.refusedReasons.map(reason => html`
                            <span class="text-[10px] text-red-600 dark:text-red-400 break-words">${reason}</span>
                        `)}
                        ${p.diagnostic ? html`
                            <span class="text-[10px] font-mono text-amber-600 dark:text-amber-400 break-all">${p.diagnostic}</span>
                        ` : nothing}
                    </div>
                ` : nothing}
            </div>
        `;
    }

    // UX N: generate (agentGenomeUx, which chains agentMaterializeL2 --genome page{N}1 itself) or materialize only
    // (agentMaterializeL2 scoped to the variation's folder). UX 1 (page11): generate = agentGenomeUx base mode
    // (layout 1) for the pages with a UX 1 template choice or a stale base receipt (TASK-102020-genome-ux-4);
    // otherwise only materialized. Same shape as selectPage's _onRegenerate, but for every pending page of the UX.
    private async _onVariationAction(module: IModule, v: ModuleVariationStatus): Promise<void> {
        const taskKey = `variation:${module.name}:${v.variation}`;
        if (getTask(taskKey)?.status === 'running') return;
        const action = variationAction(v.kind, v.pages);
        if (!action) return;

        setTask(taskKey, { status: 'running', startedAt: Date.now() });
        // Pause the preview while the agent rewrites the defs (avoids repaint thrash); restore after.
        const prevPause = getState('preview.pausePreview');
        // Surface "Follow task" as soon as the primary agent task exists.
        const trackTask = (data: { taskId: string; task?: mls.msg.TaskData; message?: mls.msg.Message }) => {
            this._taskInfoByKey.set(taskKey, data);
            this.requestUpdate();
        };
        try {
            if (action.kind === 'materialize' || v.layout === null || v.kind === 'orphan') {
                // Defs already accepted — only the rendered .ts pages of this folder are missing.
                // agentMaterializeL2 takes '<module> [--page …] [--device …] [--genome pageNN] [--force] [--review]'.
                await this._executeAgent('agentMaterializeL2', `${module.name} --genome ${v.variation}`, trackTask);
            } else {
                const entry = {
                    module: module.name,
                    layout: v.layout,
                    pages: action.pages,
                    materialize: true,
                    // A refused page has a current receipt: force makes the agent choose its molecules again.
                    ...(action.kind === 'regenerate' ? { force: true } : {}),
                };
                setState('preview.pausePreview', true);
                await this._executeAgent('agentGenomeUx', JSON.stringify(entry), trackTask);
            }
            setTask(taskKey, { ...getTask(taskKey)!, status: 'done' });
        } catch (e: any) {
            setTask(taskKey, { ...getTask(taskKey)!, status: 'error', message: e?.message });
        } finally {
            setState('preview.pausePreview', prevPause ?? false);
            this._reloadVariations();
        }
    }

    private async _executeAgent(
        agentName: string,
        prompt: string,
        onTaskCreated?: (data: { taskId: string; task?: mls.msg.TaskData; message?: mls.msg.Message }) => void,
    ): Promise<void> {
        // Thread host: selectModule lives in serviceProject.
        const fullName = '_102020_/l2/serviceProject';
        let threadPromise = this._threadCache.get(fullName);
        if (!threadPromise) {
            threadPromise = (async () => {
                let thread = await getThreadByName(fullName);
                if (!thread) thread = await createThread(fullName, [], 'company');
                return thread;
            })();
            this._threadCache.set(fullName, threadPromise);
        }
        const thread = await threadPromise;
        const userId = getUserId();
        const threadId = thread?.threadId;
        if (!userId || !threadId) return;

        const moduleAgent = await loadAgent(agentName);
        if (!moduleAgent) throw new Error('Invalid agent');
        const context = getTemporaryContext(threadId, userId, prompt);

        for await (const event of executeBeforePromptStream(moduleAgent, context)) {
            if (event.type === 'task-created') {
                onTaskCreated?.({ taskId: event.taskId, task: event.task, message: event.message });
            }
        }
    }

    private async _openTask(taskKey: string): Promise<void> {
        const info = this._taskInfoByKey.get(taskKey);
        if (!info?.task) return;
        await import('/_102025_/l2/collabMessagesTaskInfo.js');
        const el = document.createElement('collab-messages-task-info-102025');
        el.setAttribute('messageId', info.message?.createAt ?? '');
        if (info.task.PK) el.setAttribute('taskId', info.task.PK);
        (el as any)['task'] = info.task;
        (el as any)['message'] = info.message;
        openElementInServiceDetails(el);
    }

    private _renderModuleDetail(module: IModule) {
        return html`
            <div data-tour="module-detail" class="
                rounded-lg border border-gray-200 dark:border-gray-800
                bg-gray-50 dark:bg-gray-900/50
                px-3 py-2.5
            ">
                <div class="flex items-center gap-2">
                    <span class="text-sm font-semibold text-gray-700 dark:text-gray-300">${module.name}</span>
                    <span
                        class="ml-auto text-sm font-mono text-gray-400 dark:text-gray-600"
                        style="max-width:180px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"
                    >${module.path}</span>
                </div>
            </div>
        `;
    }

    private _renderAll() {
        const q = this._search.toLowerCase();
        const actualModule = getAuraState().actualModule;
        const filtered = this.modules
            .map((m, i) => ({ m, selectValue: i + 1 }))
            .filter(({ m }) => !q || m.name.toLowerCase().includes(q) || m.path.toLowerCase().includes(q))
            .sort((a, b) => {
                if (a.m.name === actualModule) return -1;
                if (b.m.name === actualModule) return 1;
                return 0;
            });
        const max = this.modules.length + 1;

        return html`
            <div class="flex flex-col gap-3">
                ${this._renderNav(this.msg.allTitle, this.msg.allDesc, 0, max)}
                <button
                    class="
                        self-end text-sm px-2.5 py-1 rounded
                        bg-indigo-500 dark:bg-indigo-600 text-white
                        hover:bg-indigo-600 dark:hover:bg-indigo-500
                        transition-colors whitespace-nowrap
                    "
                    @click=${() => this._dispatchSelect(max)}
                >+ ${this.msg.createNew}</button>

                <input
                    type="text"
                    data-tour="module-search"
                    .value=${this._search}
                    placeholder=${this.msg.searchPlaceholder}
                    class="
                        w-full text-sm px-2.5 py-1.5 rounded-md
                        border border-gray-200 dark:border-gray-700
                        bg-white dark:bg-gray-900
                        text-gray-700 dark:text-gray-300
                        placeholder-gray-400 dark:placeholder-gray-600
                        focus:outline-none focus:ring-1 focus:ring-indigo-400 dark:focus:ring-indigo-600
                    "
                    @input=${(e: Event) => { this._search = (e.target as HTMLInputElement).value; }}
                />

                ${this.modules.length === 0
                    ? html`<span class="text-sm text-gray-400 dark:text-gray-600 italic">${this.msg.noModules}</span>`
                    : filtered.length === 0
                        ? html`<span class="text-sm text-gray-400 dark:text-gray-600 italic">${this.msg.noResults}</span>`
                        : html`
                            <div class="flex flex-col gap-1.5" data-tour="module-list">
                                ${filtered.map(({ m, selectValue }) => this._renderModuleCard(m, selectValue))}
                            </div>
                        `}
            </div>
        `;
    }

    private _renderCustom() {
        const max = this.modules.length + 1;
        return html`
            <div class="flex flex-col gap-3">
                ${this._renderNav(this.msg.customTitle, this.msg.customDesc, max, max)}
                <div class="
                    rounded-lg border border-amber-200 dark:border-amber-800/40
                    bg-amber-50 dark:bg-amber-900/10
                    px-3 py-2.5
                ">
                    <span class="text-sm text-amber-600 dark:text-amber-400">${this.msg.inDevelopment}</span>
                </div>
            </div>
        `;
    }

    // ─── Shared helpers ───────────────────────────────────────────────

    /** 0 is every module, 1..N are module names, and the last position is the new-module slot. */
    private _navOptions(max: number): INavOption[] {
        const options: INavOption[] = [{ value: 0, label: this.msg.allTitle }];
        this.modules.forEach((module, index) => options.push({ value: index + 1, label: module.name }));
        options.push({ value: max, label: this.msg.customTitle });
        return options;
    }

    /** The navigator of every view, with the "?" that reopens the tour. */
    private _renderNav(itemName: string, desc: string, value: number, max: number) {
        return html`
            <div class="flex items-start gap-1.5">
                <aura--plugins--nav-header-102020
                    class="flex-1 min-w-0"
                    data-tour="module-nav"
                    .fixedLabel=${this.msg.title}
                    .itemName=${itemName}
                    .desc=${desc}
                    .value=${value}
                    .min=${0}
                    .max=${max}
                    .options=${this._navOptions(max)}
                    @nav-change=${(e: CustomEvent) => this._dispatchSelect(e.detail.value)}
                ></aura--plugins--nav-header-102020>
                <collab-tour-help-102027 .tour=${MODULE_TOUR}></collab-tour-help-102027>
            </div>
        `;
    }

    private _renderModuleCard(module: IModule, selectValue: number) {
        const isActive = getAuraState().actualModule === module.name;
        return html`
            <div
                class="
                    rounded-lg border
                    ${isActive
                        ? 'border-emerald-200 dark:border-emerald-700/50 bg-emerald-50 dark:bg-emerald-900/10 hover:bg-emerald-100 dark:hover:bg-emerald-900/20'
                        : 'border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-800/70'}
                    px-3 py-2.5 flex items-center gap-2
                    cursor-pointer transition-colors
                "
                @click=${() => this._dispatchSelect(selectValue)}
            >
                ${isActive ? html`<div class="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0"></div>` : nothing}
                <span class="text-sm font-medium text-gray-700 dark:text-gray-300">${module.name}</span>
                <span
                    class="ml-auto text-sm font-mono text-gray-400 dark:text-gray-600"
                    style="max-width:150px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"
                >${module.path}</span>
            </div>
        `;
    }

    private _dispatchSelect(value: number) {
        this.dispatchEvent(new CustomEvent('select-module', {
            detail: { value },
            bubbles: true,
            composed: true,
        }));
    }
}

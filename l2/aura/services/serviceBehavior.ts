/// <mls fileReference="_102020_/l2/aura/services/serviceBehavior.ts" enhancement="_102027_/l2/enhancementLit"/>

import { html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { ServiceBase, IService, IToolbarContent, IServiceMenu } from '/_102027_/l2/serviceBase.js';
import { AuraInitState, getAuraState } from '/_102020_/l2/aura/helpers/auraState.js';
import {
    announceNewReleaseContext,
    NEW_RELEASE_TOBE_UPDATED_EVENT,
    type NewReleaseContext,
    type NewReleaseVersion,
} from '/_102035_/l2/newRelease/helpers/context.js';
import {
    listEligibleProjects,
    listReadableProjects,
    listNs5ModuleSummaries,
    type NewReleaseModuleData,
    type NewReleaseModuleSummary,
} from '/_102035_/l2/newRelease/helpers/l4Reader.js';
import { listReleaseChoices, revisionsForKnob, selectedRevisionIndex, type ReleaseChoice } from '/_102035_/l2/newRelease/helpers/revisionSelection.js';
import { readActiveL4Change } from '/_102035_/l2/solution/candidate/moduleRevision.js';
import { fileExists } from '/_102035_/l2/solution/fs.js';
import { executeBeforePromptStream, loadAgent } from '/_102027_/l2/aiAgentOrchestration.js';
import { createThread, getUserId } from '/_102025_/l2/collabMessagesHelper.js';
import { getThreadByName } from '/_102025_/l2/collabMessagesIndexedDB.js';
import { getTemporaryContext } from '/_102027_/l2/aiAgentHelper.js';
import { dispatchThreadOpen } from '/_102025_/l2/collabMessagesEvents.js';
import { modulePositionCount, hasNs5ControlToken, canSubmitNewModule, newModuleCommand, newModuleTaskFailure, threadTaskId } from './newModuleCore.js';
import type { INavOption } from '/_102020_/l2/aura/plugins/helpers/navHeaderList.js';
import type { CatalogCopySelection } from '/_102035_/l2/newRelease/widgets/catalog/browser.js';

import '/_102020_/l2/aura/widgets/auraSelectKnob.js';
import '/_102020_/l2/aura/widgets/auraServiceIntro.js';
import '/_102020_/l2/aura/plugins/navHeader.js';
import '/_102035_/l2/newRelease/widgets/catalog/browser.js';

/// **collab_i18n_start**
const message_en = {
    catalogMissing: 'Missing dependencies',
    catalogNotGenerated: 'Not generated yet',
    svcTitle: 'New release',
    intro: 'Choose the project, module and version to review.',
    project: 'Project',
    module: 'Module',
    version: 'Version',
    projectDesc: 'Projects with a materialized l5/config.json.',
    moduleDesc: 'Level 4 modules available for human review.',
    versionDesc: 'Current definition or a prepared future version.',
    current: 'Current',
    tobe: 'In progress',
    history: 'Snapshot {{id}} · {{date}}',
    historyUnverified: 'Local base; publication not verified',
    loading: 'Loading release context…',
    unsavedRequest: 'There is an unsaved request. The suggested adjustment was not pasted.',
    busyRequest: 'New Release is busy in this module. The suggested adjustment was not pasted.',
    empty: 'No eligible project was found.',
    moduleMap: 'Module blueprint',
    moduleMapDescription: 'Review the business, follow generation and prepare the next version in one place.',
    complete: 'Complete',
    failed: 'Failed',
    inProgress: 'In progress',
    awaitingStep: 'Awaiting review',
    unknown: 'No pipeline',
    compatibility: 'Project compatibility',
    ineligibleTitle: 'This project is not ready for New release yet.',
    missingL4: 'No reviewable root L4 module definition was found in the current project.',
    missingRuntime: 'The L4 definition exists, but l5/config.json has not been materialized with at least one module.',
    projectUnavailable: 'The current project could not be identified in Studio.',
    ineligibleHint: 'Complete the project structure and rebuild the release. The knobs remain available so you can inspect or select another compatible project.',
    newModule: 'New module', promptMode: 'New module with prompt', copyMode: 'New module by copying', back: 'Back', promptLabel: 'Describe the new module', credits: 'Creating a module consumes credits.', send: 'Create module', running: 'Creating module…', finished: 'Task finished. The new module was selected.', noNewModule: 'Task finished, but exactly one new module was not found. New module remains selected.', wrongProject: 'Select this project in Studio before creating its module.', createError: 'Could not create the module.', task: 'Open task', controlToken: 'Remove /rebuild all, /module or /fast from the description.', taskFailed: 'Module creation did not finish.',
};
type MessageType = typeof message_en;
const messages: Record<string, MessageType> = {
    en: message_en,
    pt: {
        catalogMissing: 'Dependências faltantes',
        catalogNotGenerated: 'Ainda não gerado',
        svcTitle: 'Nova versão',
        intro: 'Escolha o projeto, o módulo e a versão que deseja revisar.',
        project: 'Projeto',
        module: 'Módulo',
        version: 'Versão',
        projectDesc: 'Projetos com l5/config.json materializado.',
        moduleDesc: 'Módulos do nível 4 disponíveis para revisão humana.',
        versionDesc: 'Definição atual ou uma versão futura preparada.',
        current: 'Atual',
        tobe: 'Em alteração',
        history: 'Snapshot {{id}} · {{date}}',
        historyUnverified: 'Base local; publicação não verificada',
        loading: 'Carregando o contexto da release…',
        unsavedRequest: 'Há um pedido não salvo. O ajuste sugerido não foi colado.',
        busyRequest: 'O New Release deste módulo está ocupado. O ajuste sugerido não foi colado.',
        empty: 'Nenhum projeto elegível foi encontrado.',
        moduleMap: 'Mapa do módulo',
        moduleMapDescription: 'Revise o negócio, acompanhe a geração e prepare a próxima versão em um só lugar.',
        complete: 'Completo',
        failed: 'Falhou',
        inProgress: 'Em andamento',
        awaitingStep: 'Aguardando revisão',
        unknown: 'Sem pipeline',
        compatibility: 'Compatibilidade do projeto',
        ineligibleTitle: 'Este projeto ainda não está preparado para Nova versão.',
        missingL4: 'Nenhuma definição de módulo L4 revisável foi encontrada na raiz do projeto atual.',
        missingRuntime: 'A definição L4 existe, mas o l5/config.json ainda não foi materializado com pelo menos um módulo.',
        projectUnavailable: 'Não foi possível identificar o projeto atual no Studio.',
        ineligibleHint: 'Complete a estrutura do projeto e gere novamente a release. Os knobs continuam disponíveis para inspeção ou para selecionar outro projeto compatível.',
        newModule: 'Novo módulo', promptMode: 'Novo módulo com prompt', copyMode: 'Novo módulo por cópia', back: 'Voltar', promptLabel: 'Descreva o novo módulo', credits: 'Criar um módulo consome créditos.', send: 'Criar módulo', running: 'Criando módulo…', finished: 'Tarefa concluída. O novo módulo foi selecionado.', noNewModule: 'Tarefa concluída, mas não foi encontrado exatamente um módulo novo. Novo módulo continua selecionado.', wrongProject: 'Selecione este projeto no Studio antes de criar o módulo.', createError: 'Não foi possível criar o módulo.', task: 'Abrir tarefa', controlToken: 'Remova /rebuild all, /module ou /fast da descrição.', taskFailed: 'A criação do módulo não terminou.',
    },
    es: {
        catalogMissing: 'Dependencias faltantes',
        catalogNotGenerated: 'Aún sin generar',
        svcTitle: 'Nueva versión',
        intro: 'Elija el proyecto, el módulo y la versión que desea revisar.',
        project: 'Proyecto',
        module: 'Módulo',
        version: 'Versión',
        projectDesc: 'Proyectos con l5/config.json materializado.',
        moduleDesc: 'Módulos de nivel 4 disponibles para revisión humana.',
        versionDesc: 'Definición actual o una versión futura preparada.',
        current: 'Actual',
        tobe: 'En edición',
        history: 'Instantánea {{id}} · {{date}}',
        historyUnverified: 'Base local; publicación no verificada',
        loading: 'Cargando el contexto de la release…',
        unsavedRequest: 'Hay una solicitud sin guardar. No se pegó el ajuste sugerido.',
        busyRequest: 'New Release está ocupado en este módulo. No se pegó el ajuste sugerido.',
        empty: 'No se encontró ningún proyecto elegible.',
        moduleMap: 'Mapa del módulo',
        moduleMapDescription: 'Revise el negocio, acompañe la generación y prepare la próxima versión en un solo lugar.',
        complete: 'Completo',
        failed: 'Falló',
        inProgress: 'En curso',
        awaitingStep: 'Esperando revisión',
        unknown: 'Sin pipeline',
        compatibility: 'Compatibilidad del proyecto',
        ineligibleTitle: 'Este proyecto todavía no está preparado para Nueva versión.',
        missingL4: 'No se encontró una definición de módulo L4 revisable en la raíz del proyecto actual.',
        missingRuntime: 'La definición L4 existe, pero l5/config.json aún no fue materializado con al menos un módulo.',
        projectUnavailable: 'No fue posible identificar el proyecto actual en Studio.',
        ineligibleHint: 'Complete la estructura del proyecto y genere nuevamente la versión. Los knobs siguen disponibles para inspección o para seleccionar otro proyecto compatible.',
        newModule: 'Nuevo módulo', promptMode: 'Nuevo módulo con prompt', copyMode: 'Nuevo módulo por copia', back: 'Volver', promptLabel: 'Describa el nuevo módulo', credits: 'Crear un módulo consume créditos.', send: 'Crear módulo', running: 'Creando módulo…', finished: 'Tarea terminada. Se seleccionó el nuevo módulo.', noNewModule: 'La tarea terminó, pero no se encontró exactamente un módulo nuevo. Nuevo módulo sigue seleccionado.', wrongProject: 'Seleccione este proyecto en Studio antes de crear el módulo.', createError: 'No se pudo crear el módulo.', task: 'Abrir tarea', controlToken: 'Quite /rebuild all, /module o /fast de la descripción.', taskFailed: 'La creación del módulo no terminó.',
    },
};
/// **collab_i18n_end**

type ContextKey = 'project' | 'module' | 'version';

interface IKnobConfig {
    min: number;
    max: number;
    value: number;
    disabled: boolean;
}

@customElement('aura--services--service-behavior-102020')
export class ServiceBehavior102020 extends ServiceBase {

    public details: IService = {
        icon: '&#xf0f6',
        state: 'foreground',
        position: 'left',
        tooltip: 'Nova versão',
        visible: true,
        widget: '_102020_/l2/aura/services/serviceBehavior',
        level: [4],
    };

    public onClickMain(_op: string): void {
        if (this.menu.setMode) this.menu.setMode('initial');
    }

    public menu: IServiceMenu = {
        title: '',
        main: {},
        tools: {},
        tabs: undefined,
        onClickMain: this.onClickMain.bind(this),
    };

    @state() private msg: MessageType = message_en;
    @state() private _projects: number[] = [];
    @state() private _readableProjects: number[] = [];
    @state() private _eligibleProjects: number[] = [];
    @state() private _modules: NewReleaseModuleSummary[] = [];
    @state() private _releases: ReleaseChoice[] = [];
    @state() private _projectValue = 1;
    @state() private _moduleValue = 1;
    @state() private _versionValue = 1;
    @state() private _selectedKnob: ContextKey = 'module';
    @state() private _loading = true;
    @state() private _creationMode: 'choices' | 'prompt' | 'search' = 'choices';
    @state() private _description = '';
    @state() private _creating = false;
    @state() private _copying = false;
    @state() private _catalogCopy: CatalogCopySelection | null = null;
    @state() private _creationFeedback = '';
    @state() private _unsavedModuleRequest: string | null = null;
    @state() private _busyModuleRequest: string | null = null;
    @state() private _taskId = '';
    private _taskThreadId = '';

    private _loadToken = 0;
    private _moduleRequestObserver?: MutationObserver;
    private readonly _preferredModules = new Map<number, string>();

    private get _project(): number {
        return this._projects[this._projectValue - 1] ?? 0;
    }

    private get _module(): NewReleaseModuleSummary | null {
        return this._modules[this._moduleValue - 1] ?? null;
    }

    private get _isNewModule(): boolean {
        return this._projectEligible && this._moduleValue === this._modules.length + 1;
    }

    private get _projectEligible(): boolean {
        return this._eligibleProjects.includes(this._project);
    }

    private get _versions(): NewReleaseVersion[] {
        return revisionsForKnob(this._releases);
    }

    private get _version(): NewReleaseVersion {
        return this._versions[this._versionValue - 1] ?? 'asis';
    }

    connectedCallback() {
        super.connectedCallback();
        AuraInitState();
        window.addEventListener(NEW_RELEASE_TOBE_UPDATED_EVENT, this._onTobeUpdated as EventListener);
        window.addEventListener('nr-open-module-request', this._onOpenModuleRequest);
    }

    disconnectedCallback() {
        window.removeEventListener(NEW_RELEASE_TOBE_UPDATED_EVENT, this._onTobeUpdated as EventListener);
        window.removeEventListener('nr-open-module-request', this._onOpenModuleRequest);
        this._moduleRequestObserver?.disconnect();
        super.disconnectedCallback();
    }

    private _onTobeUpdated = async (event: Event) => {
        const detail = (event as CustomEvent<{ project?: number; moduleName?: string; version?: NewReleaseVersion }>).detail;
        const currentModule = this._module;
        if (!currentModule || detail?.project !== this._project || detail?.moduleName !== currentModule.name) return;
        const selected = currentModule.name;
        const project = this._project;
        const token = ++this._loadToken;
        await this._loadModules(selected, token, detail.version === 'asis' ? 'asis' : 'tobe');
        if (token !== this._loadToken || this._project !== project || this._module?.name !== selected) return;
        this._announceContext();
    };

    private _onOpenModuleRequest = async (event: Event): Promise<void> => {
        const detail = (event as CustomEvent<{ moduleName: string; text: string }>).detail;
        const source = this._context();
        if (!source || this._loading || this._copying || typeof detail?.text !== 'string' || !detail.text.trim()
            || !this._modules.some(module => module.name === detail.moduleName)) return;

        const root = document.querySelector<HTMLElement & NewReleaseContext & {
            data: NewReleaseModuleData | null;
            requestBusy: boolean;
            updateComplete: Promise<boolean>;
        }>('new-release--widgets--index-102035');
        if (!root || root.project !== source.project || root.moduleName !== source.moduleName || root.version !== source.version) return;
        this._moduleRequestObserver?.disconnect();
        this._unsavedModuleRequest = null;
        this._busyModuleRequest = null;
        const token = ++this._loadToken;
        await this._loadModules(detail.moduleName, token);
        const context = this._context();
        if (token !== this._loadToken || !root.isConnected || context?.project !== source.project
            || context.moduleName !== detail.moduleName) return;

        this._selectedKnob = 'module';
        // The mounted widget keeps request drafts for all contexts it has visited.
        this._announceContext();
        root.dispatchEvent(new CustomEvent('nr-navigate', { detail: { tab: 'general' } }));
        await root.updateComplete;
        if (token !== this._loadToken || !root.isConnected) return;

        const deliverRequest = () => {
            if (token !== this._loadToken || !root.isConnected || root.project !== context.project
                || root.moduleName !== context.moduleName || root.version !== context.version) {
                observer.disconnect();
                return;
            }
            if (!root.data?.module) return;
            if (root.requestBusy) {
                observer.disconnect();
                this._busyModuleRequest = context.moduleName;
                return;
            }
            const field = root.querySelector<HTMLTextAreaElement>('#nr-change-request');
            if (field?.disabled) {
                observer.disconnect();
                this._busyModuleRequest = context.moduleName;
                return;
            }
            if (!root.querySelector('.nr-index[aria-busy="false"] #nr-tab-general[aria-selected="true"]')) return;
            observer.disconnect();
            if (!field) return;
            if (field.value) {
                this._unsavedModuleRequest = context.moduleName;
                field.closest('details')?.setAttribute('open', '');
                return;
            }
            root.dispatchEvent(new CustomEvent('nr-request-change', { detail: { text: detail.text } }));
        };
        const observer = new MutationObserver(deliverRequest);
        this._moduleRequestObserver = observer;
        observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-busy', 'aria-selected'] });
        deliverRequest();
    };

    async onServiceClick(visible: boolean, _reinit: boolean, _el: IToolbarContent | null) {
        if (!visible || this._copying) return;
        await this._loadData();
        await this._openModuleBlueprint();
    }

    private async _loadData(): Promise<void> {
        const token = ++this._loadToken;
        const aura = getAuraState();
        this._loading = true;
        this._readableProjects = listReadableProjects();
        this._eligibleProjects = await listEligibleProjects();
        if (token !== this._loadToken) return;

        const actualProject = Number(aura.actualProject || 0);
        const actualModule = String(aura.actualModule || '');
        this._projects = actualProject > 0 && !this._eligibleProjects.includes(actualProject)
            ? [actualProject, ...this._eligibleProjects]
            : this._eligibleProjects;
        const preferredProject = this._projects.includes(actualProject)
            ? actualProject
            : this._projects[0] ?? 0;
        this._projectValue = Math.max(1, this._projects.indexOf(preferredProject) + 1);
        if (!this._projectEligible) this._selectedKnob = 'project';
        await this._loadModules(this._preferredModules.get(this._project) ?? actualModule, token);
        if (token !== this._loadToken) return;
        this._loading = false;
        this._updateMenuTitle();
        this.requestUpdate();
    }

    private async _loadModules(preferredModule = '', token = ++this._loadToken, preferredVersion?: NewReleaseVersion): Promise<void> {
        const modules = this._projectEligible ? await listNs5ModuleSummaries(this._project) : [];
        if (token !== this._loadToken) return;
        this._modules = modules;
        const preferredIndex = this._modules.findIndex(module => module.name === preferredModule);
        this._moduleValue = preferredIndex >= 0 ? preferredIndex + 1 : 1;
        if (this._module) this._preferredModules.set(this._project, this._module.name);
        else this._preferredModules.delete(this._project);
        await this._loadVersions(token, preferredVersion);
    }

    private async _loadVersions(token: number, preferredVersion?: NewReleaseVersion): Promise<void> {
        const project = this._project;
        const moduleName = this._module?.name;
        this._releases = [];
        const [releases, active] = moduleName
            ? await Promise.all([listReleaseChoices(project, moduleName), preferredVersion ? Promise.resolve(null) : readActiveL4Change(project, moduleName)])
            : [[], null];
        if (token !== this._loadToken || project !== this._project || moduleName !== this._module?.name) return;
        this._releases = releases;
        this._versionValue = selectedRevisionIndex(this._versions, preferredVersion ?? (active ? 'tobe' : 'asis'));
    }

    private _knobConfig(key: ContextKey): IKnobConfig {
        const count = key === 'project' ? this._projects.length : key === 'module' ? modulePositionCount(this._modules.length, this._projectEligible) : this._versions.length;
        const value = key === 'project' ? this._projectValue : key === 'module' ? this._moduleValue : this._versionValue;
        return { min: 1, max: Math.max(1, count), value, disabled: count <= 1 || this._copying };
    }

    private async _setKnobValue(key: ContextKey, value: number | null): Promise<void> {
        if (value === null || this._copying) return;
        this._moduleRequestObserver?.disconnect();
        this._unsavedModuleRequest = null;
        this._busyModuleRequest = null;
        const previousContext = this._context();
        this._selectedKnob = key;
        if (key === 'project' && value !== this._projectValue) {
            this._projectValue = value;
            await this._loadModules(this._preferredModules.get(this._project));
        } else if (key === 'module' && value !== this._moduleValue) {
            this._moduleValue = value;
            this._creationMode = 'choices';
            this._creationFeedback = '';
            if (this._module) this._preferredModules.set(this._project, this._module.name);
            this._versionValue = 1;
            await this._loadVersions(++this._loadToken);
        } else if (key === 'version') {
            this._versionValue = value;
        }
        this._announceContext();
        this._updateMenuTitle();
        this.requestUpdate();
        const context = this._context();
        if (this._isNewModule) this._clearModuleBlueprint();
        else if (context && (context.project !== previousContext?.project || context.moduleName !== previousContext?.moduleName || context.version !== previousContext?.version)) await this._openModuleBlueprint();
    }

    private _announceContext(): void {
        const context = this._context();
        if (!context || this._isNewModule) return;
        announceNewReleaseContext(context);
        this._updateMenuTitle();
        this.requestUpdate();
    }

    private _context(): NewReleaseContext | null {
        if (!this._project || !this._module) return null;
        return { project: this._project, moduleName: this._module.name, version: this._version };
    }

    private async _openModuleBlueprint(): Promise<void> {
        const context = this._context();
        if (!context) return;
        await import('/_102035_/l2/newRelease/widgets/index.js');
        const escapeAttribute = (value: unknown) => String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        const htmlText = `<new-release--widgets--index-102035 project="${escapeAttribute(context.project)}" module-name="${escapeAttribute(context.moduleName)}" version="${escapeAttribute(context.version)}"></new-release--widgets--index-102035>`;
        mls.events.fire(
            4,
            'PluginDetails' as any,
            JSON.stringify({
                project: 102035,
                shortName: 'l2/newRelease/widgets/index',
                htmlText,
            }),
            0,
        );
    }

    private _clearModuleBlueprint(): void {
        mls.events.fire(4, 'PluginDetails' as any, JSON.stringify({
            project: 102035,
            shortName: 'l2/newRelease/widgets/index',
            htmlText: '<div></div>',
        }), 0);
    }

    private _updateMenuTitle(): void {
        this.menu.title = this._project && this._module ? `${this._project}-${this._module.name}` : this.msg.svcTitle;
        this.menu.updateTitle?.();
    }

    private _selectCatalogCopy = async (copy: CatalogCopySelection): Promise<void> => {
        if (copy.project !== this._project || !this._isNewModule) return;
        const token = ++this._loadToken;
        const modules = await listNs5ModuleSummaries(copy.project);
        if (token !== this._loadToken || copy.project !== this._project) return;
        const index = modules.findIndex(module => module.name === copy.module);
        if (index < 0) throw new Error('Imported module missing from the selector');
        this._modules = modules;
        this._moduleValue = index + 1;
        this._versionValue = 1;
        this._selectedKnob = 'module';
        this._creationMode = 'choices';
        this._catalogCopy = copy;
        this._preferredModules.set(copy.project, copy.module);
        await this._loadVersions(token, 'asis');
        if (token !== this._loadToken) return;
        this._announceContext();
        await this._openModuleBlueprint();
    };

    private async _createModule(): Promise<void> {
        if (this._creating || !this._description.trim() || !this._isNewModule) return;
        if (hasNs5ControlToken(this._description)) {
            this._creationFeedback = this.msg.controlToken;
            return;
        }
        if (this._project !== Number(getAuraState().actualProject || 0) || this._project !== Number(mls.actualProject || 0)) {
            this._creationFeedback = this.msg.wrongProject;
            return;
        }
        const project = this._project;
        const before = new Set(this._modules.map(module => module.name));
        this._creating = true;
        this._creationFeedback = this.msg.running;
        this._taskId = '';
        this._taskThreadId = '';
        try {
            const fullName = '_102020_/l2/serviceProject';
            let thread = await getThreadByName(fullName);
            if (!thread) thread = await createThread(fullName, [], 'company');
            const userId = getUserId();
            if (!thread?.threadId || !userId) throw new Error(this.msg.createError);
            this._taskThreadId = thread.threadId;
            const agent = await loadAgent('agentNewSolution5');
            if (!agent) throw new Error(this.msg.createError);
            const context = getTemporaryContext(thread.threadId, userId, newModuleCommand(this._description));
            let failure = '';
            for await (const event of executeBeforePromptStream(agent, context)) {
                if (event.type === 'task-created') this._taskId = event.taskId;
                if (event.type === 'error') failure = String(event.error);
                if (event.type === 'hook-done') for (const intent of event.intents ?? []) {
                    const update = intent as { type?: string; status?: string; traceMsg?: string };
                    if (update.type === 'update-status' && update.status === 'failed') failure = update.traceMsg || this.msg.createError;
                }
            }
            if (failure) throw new Error(failure);
            const taskFailure = newModuleTaskFailure(context.task);
            if (taskFailure) throw new Error(taskFailure === 'failed' ? this.msg.taskFailed : taskFailure);
            const modules = await listNs5ModuleSummaries(project);
            if (this._project !== project) return;
            const added = modules.filter(module => !before.has(module.name));
            this._modules = modules;
            if (added.length === 1) {
                this._moduleValue = modules.findIndex(module => module.name === added[0].name) + 1;
                this._preferredModules.set(project, added[0].name);
                await this._loadVersions(++this._loadToken);
                this._announceContext();
                await this._openModuleBlueprint();
                this._creationFeedback = this.msg.finished;
            } else {
                this._moduleValue = modules.length + 1;
                this._creationFeedback = this.msg.noNewModule;
            }
        } catch (error) {
            this._creationFeedback = error instanceof Error ? error.message : this.msg.createError;
        } finally {
            this._creating = false;
        }
    }

    createRenderRoot() { return this; }

    render() {
        const lang = this.getMessageKey(messages);
        this.msg = messages[lang] ?? message_en;
        return html`
            <section class="nr-service">
                <aura--widgets--aura-service-intro-102020
                    .heading=${this.msg.svcTitle}
                    .help=${this.msg.intro}
                ></aura--widgets--aura-service-intro-102020>
                ${this._loading ? html`<div class="nr-service__loading">${this.msg.loading}</div>` : html`
                    <div class="nr-service__knobs" style="--knob-scale: 0.48">
                        ${this._renderKnob('project')}
                        ${this._renderKnob('module')}
                        ${this._renderKnob('version')}
                    </div>
                    ${this._projectEligible ? html`
                        ${this._renderNavigator()}
                        ${this._isNewModule ? this._renderNewModule() : this._renderContextCard()}
                        ${this._unsavedModuleRequest === this._module?.name ? html`<p role="status">${this.msg.unsavedRequest}</p>` : nothing}
                        ${this._busyModuleRequest === this._module?.name ? html`<p role="status">${this.msg.busyRequest}</p>` : nothing}
                    ` : this._renderCompatibilityCard()}
                `}
            </section>
        `;
    }

    private _renderKnob(key: ContextKey) {
        const config = this._knobConfig(key);
        return html`
            <div class="nr-service__knob ${this._selectedKnob === key ? 'is-selected' : ''}">
                <aura--widgets--aura-select-knob-102020
                    .min=${config.min}
                    .max=${config.max}
                    .value=${config.value}
                    .step=${1}
                    .active=${!config.disabled}
                    .disabled=${config.disabled}
                    .selected=${this._selectedKnob === key}
                    .showTicks=${false}
                    @knob-change=${(event: CustomEvent) => void this._setKnobValue(key, event.detail.value)}
                    @knob-click=${() => { this._selectedKnob = key; this.requestUpdate(); }}
                ></aura--widgets--aura-select-knob-102020>
                <button type="button" @click=${() => { this._selectedKnob = key; this.requestUpdate(); }}>${this.msg[key]}</button>
            </div>
        `;
    }

    /** Label of one knob position. The visible name uses the same rule. */
    private _labelAt(position: number): string {
        if (this._selectedKnob === 'project') {
            const project = this._projects[position - 1] ?? 0;
            return project ? String(project) : '—';
        }
        if (this._selectedKnob === 'module') {
            const last = modulePositionCount(this._modules.length, this._projectEligible);
            if (position === last && last > this._modules.length) return this.msg.newModule;
            return this._modules[position - 1]?.title ?? '—';
        }
        const version = this._versions[position - 1];
        if (version === 'tobe') return this.msg.tobe;
        const release = this._releases.find(item => item.version === version);
        return release ? this.msg.history.replace('{{id}}', release.baseId).replace('{{date}}', new Date(release.createdAt).toLocaleDateString(document.documentElement.lang || 'en-US')) : this.msg.current;
    }

    private _selectedLabel(): string {
        return this._labelAt(this._knobConfig(this._selectedKnob).value);
    }

    /** Positions of the selected knob, in knob order. */
    private _navigatorOptions(): INavOption[] {
        const config = this._knobConfig(this._selectedKnob);
        const options: INavOption[] = [];
        for (let value = config.min; value <= config.max; value += 1) options.push({ value, label: this._labelAt(value) });
        return options;
    }

    private _selectedDescription(): string {
        if (this._selectedKnob === 'project') return this.msg.projectDesc;
        if (this._selectedKnob === 'module') return this.msg.moduleDesc;
        const release = this._releases.find(item => item.version === this._version);
        return release?.provenance.status === 'unverified' ? this.msg.historyUnverified : this.msg.versionDesc;
    }

    private _renderNavigator() {
        const config = this._knobConfig(this._selectedKnob);
        return html`
            <div class="nr-service__navigator">
                <aura--plugins--nav-header-102020
                    .fixedLabel=${this.msg[this._selectedKnob]}
                    .itemName=${this._selectedLabel()}
                    .desc=${this._selectedDescription()}
                    .value=${config.value}
                    .min=${config.min}
                    .max=${config.max}
                    .options=${this._navigatorOptions()}
                    @nav-change=${(event: CustomEvent) => void this._setKnobValue(this._selectedKnob, event.detail.value)}
                ></aura--plugins--nav-header-102020>
            </div>
        `;
    }

    private _statusLabel(): string {
        const module = this._module;
        const status = module?.status ?? 'unknown';
        if (status === 'unknown' && module && fileExists({
            project: this._project, level: 4, folder: `${module.name}/pipeline/catalog`, shortName: 'origin', extension: '.json',
        })) {
            return this.msg.catalogNotGenerated;
        }
        return this.msg[status as keyof MessageType] || this.msg.unknown;
    }

    private _compatibilityReason(): string {
        if (!this._project) return this.msg.projectUnavailable;
        return this._readableProjects.includes(this._project) ? this.msg.missingRuntime : this.msg.missingL4;
    }

    private _renderCompatibilityCard() {
        return html`
            <article class="nr-service__compatibility" role="status">
                <span>${this.msg.compatibility}${this._project ? html` · ${this._project}` : nothing}</span>
                <h2>${this.msg.ineligibleTitle}</h2>
                <p>${this._compatibilityReason()}</p>
                <p>${this.msg.ineligibleHint}</p>
            </article>
        `;
    }

    private _renderContextCard() {
        const module = this._module?.module;
        if (!this._module || !module) return nothing;
        const copy = this._catalogCopy;
        const missing = copy?.project === this._project && copy.module === this._module.name ? copy.missing : [];
        return html`
            <article class="nr-service__context">
                <div class="nr-service__context-heading">
                    <div>
                        <span>${this.msg.moduleMap}</span>
                        <h2>${this._module.title}</h2>
                    </div>
                    <strong class="nr-service__status nr-service__status--${this._module.status}">${this._statusLabel()}</strong>
                </div>
                <p>${this.msg.moduleMapDescription}</p>
                ${missing.length ? html`<div role="status">
                    <strong>${this.msg.catalogMissing}</strong>
                    <ul>${missing.map(dependency => html`<li>${dependency}</li>`)}</ul>
                </div>` : nothing}
            </article>
        `;
    }

    private _renderNewModule() {
        return html`<article class="nr-service__create">
            <h2>${this.msg.newModule}</h2>
            ${this._creationMode === 'choices' ? html`<div class="nr-service__actions">
                <button type="button" @click=${() => { this._creationMode = 'prompt'; }}>${this.msg.promptMode}</button>
                <button type="button" @click=${() => { this._creationMode = 'search'; }}>${this.msg.copyMode}</button>
            </div>` : html`
                <button type="button" class=${this._creationMode === 'search' ? 'nr-service__catalog-back' : nothing} ?disabled=${this._creating || this._copying} @click=${() => { this._creationMode = 'choices'; }}>${this.msg.back}</button>
                ${this._creationMode === 'prompt' ? html`
                    <label>${this.msg.promptLabel}<textarea .value=${this._description} @input=${(event: Event) => { this._description = (event.target as HTMLTextAreaElement).value; }}></textarea></label>
                    ${hasNs5ControlToken(this._description) ? html`<p role="alert">${this.msg.controlToken}</p>` : nothing}
                    <p>${this.msg.credits}</p>
                    <button type="button" ?disabled=${!canSubmitNewModule(this._description, this._creating, this._isNewModule)} @click=${() => void this._createModule()}>${this.msg.send}</button>
                ` : html`<new-release--catalog-browser-102035
                    .project=${this._project}
                    .lang=${document.documentElement.lang || 'en'}
                    .onCopyBusy=${(busy: boolean) => { this._copying = busy; }}
                    .onCopyImported=${this._selectCatalogCopy}
                ></new-release--catalog-browser-102035>`}
            `}
            ${this._creationFeedback ? html`<p role="status">${this._creationFeedback}</p>` : nothing}
            ${this._taskId && this._taskThreadId ? html`<button type="button" @click=${() => dispatchThreadOpen(this._taskThreadId, threadTaskId(this._taskId))}>${this.msg.task}</button>` : nothing}
        </article>`;
    }
}

/// <mls fileReference="_102020_/l2/aura/services/serviceNavigationMap.ts" enhancement="_102027_/l2/enhancementLit"/>

// The complete navigation of one module, as a graph: where each actor enters, what the menu and the
// header open, and which screen each screen leads to (with the shared method, the params and the lines
// of the page that fire it). The person picks the module (and, optionally, an actor) and sees the whole
// path through the app. The graph itself is pure and tested (helpers/navigationGraph.ts); this file
// reads the stor, keeps the graph current and draws it.

import { html, nothing, svg } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { ServiceBase, IService, IToolbarContent, IServiceMenu } from '/_102027_/l2/serviceBase.js';
import { createModel } from '/_102027_/l2/libModel.js';
import { runWithConcurrency } from '/_102020_/l2/aura/helpers/runWithConcurrency.js';
import { navigateAppToPage } from '/_102020_/l2/aura/helpers/pageNavigation.js';
import { fileKey, type IFileRef, type IUsageSource } from '/_102020_/l2/aura/helpers/componentUsage.js';
import {
    actorsOf,
    buildNavigationGraph,
    layoutView,
    moduleView,
    type INavBox,
    type INavEdge,
    type INavGraph,
    type INavLayout,
    type INavNode,
    type INavTrigger,
    type INavView,
    type NavEdgeKind,
    type NavEdgeWarning,
    type NavNodeWarning,
} from '/_102020_/l2/aura/helpers/navigationGraph.js';

// ─── i18n ─────────────────────────────────────────────────────────────
/// **collab_i18n_start**
const message_en = {
    svcTitle: 'Navigation Map',
    module: 'Module',
    actor: 'Actor',
    allActors: 'all actors',
    graph: 'Graph',
    list: 'List',
    reload: 'Reload',
    fit: 'Fit',
    loading: 'Reading the files…',
    noProject: 'No project selected.',
    noModules: 'No module with pages in this project.',
    noPages: 'This module has no pages yet.',
    screens: 'screens',
    links: 'links',
    warnings: 'warnings',
    menu: 'Menu',
    header: 'Header',
    actorNode: 'actor',
    otherModule: 'other module',
    unknownRoute: 'route not found',
    unresolvedRoute: 'destination not identified',
    variations: 'variations',
    arrivesBy: 'Arrives by',
    goesTo: 'Goes to',
    nothingArrives: 'Nothing leads here.',
    nothingLeaves: 'No screen action leads elsewhere (only the menu).',
    openInApp: 'Open in the app',
    actors: 'Actors',
    everyone: 'everyone',
    sharedFiles: 'Shared',
    params: 'params',
    firedBy: 'fired by',
    kind_landing: 'entry',
    kind_menu: 'menu',
    kind_header: 'header',
    kind_action: 'action',
    w_noEntry: 'no entry: no landing, menu or action reaches this screen',
    w_noLanding: 'actor without a landing page',
    w_broken: 'broken link: no page has this route',
    w_unresolved: 'destination built at runtime: could not be identified',
    w_noTrigger: 'no line of the pages fires this navigation',
    w_outsidePattern: 'navigates outside auraNavigate',
    legend: 'Drag to move · wheel to zoom · click a screen or a line for details',
    staticOnly: 'Static reading of config.json and of the shared/page files: navigation built from data (a list of links handed to a molecule) does not show up.',
};
type MessageType = typeof message_en;
const messages: Record<string, MessageType> = {
    en: message_en,
    pt: {
        svcTitle: 'Mapa de navegação',
        module: 'Módulo',
        actor: 'Ator',
        allActors: 'todos os atores',
        graph: 'Grafo',
        list: 'Lista',
        reload: 'Recarregar',
        fit: 'Ajustar',
        loading: 'Lendo os arquivos…',
        noProject: 'Nenhum projeto selecionado.',
        noModules: 'Nenhum módulo com páginas neste projeto.',
        noPages: 'Este módulo ainda não tem páginas.',
        screens: 'telas',
        links: 'ligações',
        warnings: 'avisos',
        menu: 'Menu',
        header: 'Cabeçalho',
        actorNode: 'ator',
        otherModule: 'outro módulo',
        unknownRoute: 'rota inexistente',
        unresolvedRoute: 'destino não identificado',
        variations: 'variações',
        arrivesBy: 'Chega por',
        goesTo: 'Vai para',
        nothingArrives: 'Nada leva até aqui.',
        nothingLeaves: 'Nenhuma ação da tela leva a outra (só o menu).',
        openInApp: 'Abrir no app',
        actors: 'Atores',
        everyone: 'todos',
        sharedFiles: 'Shared',
        params: 'parâmetros',
        firedBy: 'disparada por',
        kind_landing: 'entrada',
        kind_menu: 'menu',
        kind_header: 'cabeçalho',
        kind_action: 'ação',
        w_noEntry: 'sem entrada: nenhuma landing, menu ou ação chega nesta tela',
        w_noLanding: 'ator sem página de entrada',
        w_broken: 'link quebrado: nenhuma página tem esta rota',
        w_unresolved: 'destino montado em tempo de execução: não foi possível identificar',
        w_noTrigger: 'nenhuma linha das páginas dispara esta navegação',
        w_outsidePattern: 'navega fora do auraNavigate',
        legend: 'Arraste para mover · roda do mouse para zoom · clique numa tela ou linha para ver detalhes',
        staticOnly: 'Leitura estática do config.json e dos arquivos shared/páginas: navegação montada a partir de dados (lista de links passada para uma molécula) não aparece.',
    },
    es: {
        svcTitle: 'Mapa de navegación',
        module: 'Módulo',
        actor: 'Actor',
        allActors: 'todos los actores',
        graph: 'Grafo',
        list: 'Lista',
        reload: 'Recargar',
        fit: 'Ajustar',
        loading: 'Leyendo los archivos…',
        noProject: 'Ningún proyecto seleccionado.',
        noModules: 'Ningún módulo con páginas en este proyecto.',
        noPages: 'Este módulo aún no tiene páginas.',
        screens: 'pantallas',
        links: 'enlaces',
        warnings: 'avisos',
        menu: 'Menú',
        header: 'Encabezado',
        actorNode: 'actor',
        otherModule: 'otro módulo',
        unknownRoute: 'ruta inexistente',
        unresolvedRoute: 'destino no identificado',
        variations: 'variaciones',
        arrivesBy: 'Llega por',
        goesTo: 'Va a',
        nothingArrives: 'Nada lleva hasta aquí.',
        nothingLeaves: 'Ninguna acción de la pantalla lleva a otra (solo el menú).',
        openInApp: 'Abrir en la app',
        actors: 'Actores',
        everyone: 'todos',
        sharedFiles: 'Shared',
        params: 'parámetros',
        firedBy: 'disparada por',
        kind_landing: 'entrada',
        kind_menu: 'menú',
        kind_header: 'encabezado',
        kind_action: 'acción',
        w_noEntry: 'sin entrada: ninguna landing, menú o acción llega a esta pantalla',
        w_noLanding: 'actor sin página de entrada',
        w_broken: 'enlace roto: ninguna página tiene esta ruta',
        w_unresolved: 'destino montado en tiempo de ejecución: no se pudo identificar',
        w_noTrigger: 'ninguna línea de las páginas dispara esta navegación',
        w_outsidePattern: 'navega fuera de auraNavigate',
        legend: 'Arrastre para mover · rueda del ratón para zoom · haga clic en una pantalla o línea para ver detalles',
        staticOnly: 'Lectura estática del config.json y de los archivos shared/páginas: la navegación montada a partir de datos (lista de enlaces pasada a una molécula) no aparece.',
    },
};
/// **collab_i18n_end**

// ─── Constants ───────────────────────────────────────────────────────

/** FileAction actions after which a file's content may be different. */
const CONTENT_ACTIONS = new Set(['changed', 'statusOrErrorChanged', 'updatedOnServer', 'new', 'delete', 'rename', 'undo']);

/** The l2 folders that take part in the navigation: shared files and page variations. */
const NAV_FOLDER = /^[^/]+\/web\/(?:shared|(?:desktop|mobile|android|ios)\/page\d+)$/;

/** Line chips shown per file before collapsing the rest into "+N". */
const MAX_LINES = 6;

/** Stroke colors per edge kind. Mid-tone hues: readable on light and dark backgrounds. */
const EDGE_COLOR: Record<NavEdgeKind | 'warn', string> = {
    landing: '#10b981',
    menu: '#38bdf8',
    header: '#a78bfa',
    action: '#0891b2',
    warn: '#ef4444',
};

const ERROR_EDGE: NavEdgeWarning[] = ['broken', 'unresolved'];

// ─── Types ───────────────────────────────────────────────────────────

/** Edges with the same ends and kind, drawn as one line. */
interface IEdgeGroup {
    id: string;
    kind: NavEdgeKind;
    from: string;
    to: string;
    edges: INavEdge[];
    label: string;
    crossModule: boolean;
    error: boolean;
}

type Selection = { type: 'node'; id: string } | { type: 'edge'; id: string } | null;

// ─── Service ─────────────────────────────────────────────────────────

@customElement('aura--services--service-navigation-map-102020')
export class ServiceNavigationMap102020 extends ServiceBase {

    public details: IService = {
        icon: '&#xf542',
        state: 'foreground',
        position: 'left',
        tooltip: 'Navigation Map',
        visible: true,
        widget: '_102020_/l2/aura/services/serviceNavigationMap',
        level: [2],
    };

    public onClickMain(_op: string): void { }

    public menu: IServiceMenu = {
        title: '',
        main: {},
        tools: {},
        tabs: undefined,
        onClickMain: this.onClickMain.bind(this),
    };

    async onServiceClick(visible: boolean, _reinit: boolean, _el: IToolbarContent | null) {
        if (visible) void this._load();
    }

    // ─── State ────────────────────────────────────────────────────────

    @state() private msg: MessageType = message_en;

    @state() private _graph: INavGraph | null = null;
    @state() private _loading = false;
    @state() private _module = '';
    @state() private _actor = '';
    @state() private _mode: 'graph' | 'list' = 'graph';
    @state() private _selection: Selection = null;
    @state() private _hover = '';
    @state() private _tx = 0;
    @state() private _ty = 0;
    @state() private _scale = 1;
    /** Files whose line chips are all shown ("+N" clicked). */
    @state() private _expandedLines = new Set<string>();

    private _project = 0;
    private _loadToken = 0;
    private _config: unknown = undefined;
    /** The `.ts` files read, by fileKey. Kept so a save rereads one file, not all. */
    private _sources = new Map<string, IUsageSource>();
    private _refreshTimer: ReturnType<typeof setTimeout> | undefined;
    private _pendingRefresh = new Set<string>();
    private _configDirty = false;
    private _drag: { x: number; y: number; tx: number; ty: number; moved: boolean } | null = null;
    private _needsFit = true;
    /** Markers are ids in the document: unique per instance, so two open maps do not share them. */
    private readonly _uid = `nm${Math.random().toString(36).slice(2, 8)}`;

    // Derived per render, cached by identity of their inputs.
    private _viewKey = '';
    private _view: INavView | null = null;
    private _layout: INavLayout | null = null;
    private _groups: IEdgeGroup[] = [];

    // ─── Lifecycle ────────────────────────────────────────────────────

    connectedCallback() {
        super.connectedCallback();
        void this._load();
        mls.events.addListener(2, 'FileAction', this._onFileAction);
        mls.events.addListener(5, 'FileAction', this._onFileAction);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        mls.events.removeEventListener([2, 5], ['FileAction'], this._onFileAction);
        clearTimeout(this._refreshTimer);
        window.removeEventListener('mousemove', this._onDragMove);
        window.removeEventListener('mouseup', this._onDragEnd);
    }

    createRenderRoot() { return this; }

    updated() {
        if (this._needsFit && this._mode === 'graph' && this._layout) {
            const canvas = this.querySelector<HTMLElement>('.nav-map-canvas');
            if (canvas && canvas.clientWidth > 0) {
                this._needsFit = false;
                this._fit();
            }
        }
    }

    // ─── Reading (mls.stor) ───────────────────────────────────────────

    private _storFile(ref: IFileRef): mls.stor.IFileInfo | undefined {
        const file = mls.stor.files[mls.stor.getKeyToFiles(ref.project, 2, ref.shortName, ref.folder, '.ts')];
        return file && file.status !== 'deleted' ? file : undefined;
    }

    private _isNavFile(file: { project: number; level: number; folder: string; shortName: string; extension: string; status?: string }): boolean {
        return file.project === this._project
            && file.level === 2
            && file.extension === '.ts'
            && file.status !== 'deleted'
            && !file.shortName.endsWith('.test')
            && !file.shortName.endsWith('.defs')
            && NAV_FOLDER.test(file.folder);
    }

    private async _read(file: mls.stor.IFileInfo): Promise<IUsageSource | undefined> {
        const content = await file.getContent();
        if (typeof content !== 'string') return undefined;
        return { project: file.project, folder: file.folder, shortName: file.shortName, content };
    }

    private async _readConfig(project: number): Promise<unknown> {
        const file = mls.stor.files[mls.stor.getKeyToFiles(project, 5, 'config', '', '.json')];
        if (!file) return undefined;
        try {
            return JSON.parse(String(await file.getContent()));
        } catch {
            return undefined;
        }
    }

    private async _load(force = false): Promise<void> {
        const project = mls.actualProject || 0;
        if (!project || (!force && this._project === project && (this._graph || this._loading))) return;
        const token = ++this._loadToken;
        if (this._project !== project) {
            this._module = '';
            this._actor = '';
            this._selection = null;
        }
        this._project = project;
        this._loading = true;
        this._graph = null;
        this._sources = new Map();
        this.requestUpdate();

        const files = Object.values(mls.stor.files).filter((file) => file && this._isNavFile(file));
        const [config, results] = await Promise.all([
            this._readConfig(project),
            runWithConcurrency(files, 8, (file) => this._read(file)),
        ]);
        if (token !== this._loadToken) return;
        for (const result of results) {
            if (result.ok && result.value) this._sources.set(fileKey(result.value), result.value);
        }
        this._config = config;
        this._rebuild();
        this._loading = false;
        this.requestUpdate();
    }

    private _rebuild(): void {
        this._graph = buildNavigationGraph({ project: this._project, config: this._config, sources: [...this._sources.values()] });
        const modules = this._modulesWithPages;
        if (!modules.includes(this._module)) {
            this._module = modules[0] ?? '';
            this._actor = '';
            this._selection = null;
            this._needsFit = true;
        }
        if (this._actor && !actorsOf(this._graph, this._module).includes(this._actor)) this._actor = '';
        this._viewKey = '';
    }

    // ─── Keeping it current: a saved file is reread alone ────────────

    private readonly _onFileAction = (ev: mls.events.IEvent): void => {
        if (!ev.desc) return;
        try {
            const fa = JSON.parse(ev.desc) as mls.events.IFileAction;
            if (!CONTENT_ACTIONS.has(fa.action) || fa.project !== this._project) return;
            if (fa.level === 5) {
                if (fa.shortName !== 'config') return;
                this._configDirty = true;
                this._scheduleRefresh();
                return;
            }
            if (fa.level !== 2 || fa.extension !== '.ts' || !NAV_FOLDER.test(fa.folder ?? '')) return;
            if (fa.action === 'rename' || fa.action === 'delete' || fa.action === 'new') {
                void this._load(true);
                return;
            }
            this._pendingRefresh.add(fileKey({ project: fa.project, folder: fa.folder ?? '', shortName: fa.shortName }));
            this._scheduleRefresh();
        } catch { /* ignore malformed events */ }
    };

    private _scheduleRefresh(): void {
        clearTimeout(this._refreshTimer);
        this._refreshTimer = setTimeout(() => void this._refreshPending(), 400);
    }

    private async _refreshPending(): Promise<void> {
        const keys = [...this._pendingRefresh];
        this._pendingRefresh.clear();
        let changed = false;
        if (this._configDirty) {
            this._configDirty = false;
            this._config = await this._readConfig(this._project);
            changed = true;
        }
        for (const key of keys) {
            const m = /^_(\d+)_\/l2\/(?:(.*)\/)?([^/]+)$/.exec(key);
            if (!m) continue;
            const file = this._storFile({ project: Number(m[1]), folder: m[2] ?? '', shortName: m[3] });
            const source = file ? await this._read(file) : undefined;
            const old = this._sources.get(key);
            if (source && source.content !== old?.content) { this._sources.set(key, source); changed = true; }
            if (!source && old) { this._sources.delete(key); changed = true; }
        }
        if (!changed) return;
        this._rebuild();
        this.requestUpdate();
    }

    // ─── Open the source (the other side), optionally at a line ──────

    /**
     * Same steps as the Component Explorer: the serviceSource only SHOWS models that already exist, so
     * create the models, point `mls.actual[2]` at the file, fire the standard 'open' FileAction for the
     * opposite side, then move the cursor once that editor shows the file.
     */
    private async _openFile(ref: IFileRef, line?: number): Promise<void> {
        const file = this._storFile(ref);
        if (!file) return;
        const position: 'left' | 'right' = this.position === 'right' ? 'left' : 'right';

        const files = await mls.stor.getFiles({ project: file.project, shortName: file.shortName, folder: file.folder, loadContent: false });
        if (files.ts) await createModel(files.ts);
        if (files.html) await createModel(files.html);
        if (files.less) await createModel(files.less);

        const name = file.folder ? `_${file.project}_${file.folder}/${file.shortName}` : `_${file.project}_${file.shortName}`;
        mls.actual[2].setFullName(name);
        mls.actual[2][position] = file;

        const params: mls.events.IFileAction = {
            action: 'open',
            level: 2,
            project: file.project,
            shortName: file.shortName,
            folder: file.folder,
            extension: '.ts',
            position,
        };
        mls.events.fire([2], ['FileAction'], JSON.stringify(params), 0);

        if (!line) return;
        const content = this._sources.get(fileKey(ref))?.content;
        if (content === undefined) return;
        let offset = 0;
        for (let current = 1; current < line; current++) {
            const next = content.indexOf('\n', offset);
            if (next === -1) break;
            offset = next + 1;
        }
        for (let tries = 0; tries < 30; tries++) {
            if (mls.editor.editors[position]?.ts?.storFile === file) break;
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        await mls.events.fireMonacoAction('gotoPosition', file, undefined, position, offset + 1);
    }

    private _openInApp(node: INavNode): void {
        const variation = node.page?.variations.find((v) => v.route) ?? node.page?.variations[0];
        if (variation) void navigateAppToPage(variation.ref, this._project);
    }

    // ─── Derived ──────────────────────────────────────────────────────

    private get _modulesWithPages(): string[] {
        const graph = this._graph;
        if (!graph) return [];
        return graph.modules.filter((m) => graph.nodes.some((n) => n.kind === 'page' && n.module === m));
    }

    private _ensureView(): void {
        const key = `${this._module}|${this._actor}`;
        if (!this._graph || (this._viewKey === key && this._view)) return;
        this._viewKey = key;
        this._view = moduleView(this._graph, this._module, this._actor);
        this._layout = layoutView(this._view);
        this._groups = this._groupEdges(this._view.edges);
    }

    private _groupEdges(edges: INavEdge[]): IEdgeGroup[] {
        const groups = new Map<string, IEdgeGroup>();
        for (const edge of edges) {
            const id = `${edge.kind}|${edge.from}|${edge.to}`;
            let group = groups.get(id);
            if (!group) {
                group = { id, kind: edge.kind, from: edge.from, to: edge.to, edges: [], label: '', crossModule: false, error: false };
                groups.set(id, group);
            }
            group.edges.push(edge);
            group.crossModule ||= edge.crossModule;
            group.error ||= edge.warnings.some((w) => ERROR_EDGE.includes(w));
        }
        for (const group of groups.values()) {
            if (group.kind !== 'action') continue;
            const names = [...new Set(group.edges.map((e) => e.label))];
            group.label = names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
        }
        return [...groups.values()];
    }

    private _node(id: string): INavNode | undefined {
        return this._view?.nodes.find((n) => n.id === id);
    }

    private _warningCount(): number {
        if (!this._view) return 0;
        const nodes = this._view.nodes.filter((n) => !this._view!.external.has(n.id)).reduce((sum, n) => sum + n.warnings.length, 0);
        const edges = this._view.edges.reduce((sum, e) => sum + e.warnings.length, 0);
        return nodes + edges;
    }

    private _nodeSubtitle(node: INavNode): string {
        switch (node.kind) {
            case 'actor': return this.msg.actorNode;
            case 'menu':
            case 'header': return '';
            case 'unknown': return node.route === '?' ? this.msg.unresolvedRoute : this.msg.unknownRoute;
            default:
                if (this._view?.external.has(node.id)) return `${this.msg.otherModule} · ${node.module}`;
                return node.page?.route ?? '';
        }
    }

    private _nodeLabel(node: INavNode): string {
        if (node.kind === 'menu') return this.msg.menu;
        if (node.kind === 'header') return this.msg.header;
        return node.label;
    }

    private _nodeWarningText(w: NavNodeWarning): string {
        return w === 'noEntry' ? this.msg.w_noEntry : this.msg.w_noLanding;
    }

    private _edgeWarningText(w: NavEdgeWarning): string {
        return this.msg[`w_${w}` as keyof MessageType] as string;
    }

    private _kindText(kind: NavEdgeKind): string {
        return this.msg[`kind_${kind}` as keyof MessageType] as string;
    }

    /** Ids touching the selected (or hovered) node — the rest is dimmed. */
    private _focusSet(): Set<string> | null {
        const sel = this._selection;
        const focus = this._hover || (sel?.type === 'node' ? sel.id : '');
        if (sel?.type === 'edge' && !this._hover) {
            const group = this._groups.find((g) => g.id === sel.id);
            return group ? new Set([group.from, group.to, group.id]) : null;
        }
        if (!focus) return null;
        const set = new Set([focus]);
        for (const g of this._groups) {
            if (g.from === focus || g.to === focus) { set.add(g.id); set.add(g.from); set.add(g.to); }
        }
        return set;
    }

    // ─── Pan and zoom ─────────────────────────────────────────────────

    private _fit(): void {
        const canvas = this.querySelector<HTMLElement>('.nav-map-canvas');
        const layout = this._layout;
        if (!canvas || !layout) return;
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const scale = Math.min(1.2, Math.max(0.3, Math.min(w / layout.width, h / layout.height)));
        this._scale = scale;
        this._tx = Math.max(0, (w - layout.width * scale) / 2);
        this._ty = Math.max(0, (h - layout.height * scale) / 2);
    }

    private _zoomBy(factor: number, cx?: number, cy?: number): void {
        const canvas = this.querySelector<HTMLElement>('.nav-map-canvas');
        const x = cx ?? (canvas ? canvas.clientWidth / 2 : 0);
        const y = cy ?? (canvas ? canvas.clientHeight / 2 : 0);
        const next = Math.min(2.5, Math.max(0.2, this._scale * factor));
        const k = next / this._scale;
        this._tx = x - (x - this._tx) * k;
        this._ty = y - (y - this._ty) * k;
        this._scale = next;
    }

    private readonly _onWheel = (e: WheelEvent): void => {
        e.preventDefault();
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        this._zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - rect.left, e.clientY - rect.top);
    };

    private readonly _onDragStart = (e: MouseEvent): void => {
        if (e.button !== 0) return;
        this._drag = { x: e.clientX, y: e.clientY, tx: this._tx, ty: this._ty, moved: false };
        window.addEventListener('mousemove', this._onDragMove);
        window.addEventListener('mouseup', this._onDragEnd);
    };

    private readonly _onDragMove = (e: MouseEvent): void => {
        const drag = this._drag;
        if (!drag) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        this._tx = drag.tx + dx;
        this._ty = drag.ty + dy;
    };

    private readonly _onDragEnd = (): void => {
        window.removeEventListener('mousemove', this._onDragMove);
        window.removeEventListener('mouseup', this._onDragEnd);
        // A click (no movement) on the background clears the selection; clicks on nodes stop here.
        if (this._drag && !this._drag.moved) this._selection = null;
        this._drag = null;
    };

    private _select(selection: Selection): void {
        this._selection = selection;
    }

    // ─── Render ───────────────────────────────────────────────────────

    render() {
        const lang = this.getMessageKey(messages);
        this.msg = messages[lang];

        if (!mls.actualProject) {
            return html`<div class="p-3 text-xs text-gray-400">${this.msg.noProject}</div>`;
        }
        if (this._loading || !this._graph) {
            return html`<div class="p-3 text-xs text-gray-400">${this.msg.loading}</div>`;
        }
        const modules = this._modulesWithPages;
        if (!modules.length) {
            return html`
                <div class="flex flex-col h-full min-h-full bg-white dark:bg-gray-950 text-gray-800 dark:text-gray-200">
                    ${this._renderToolbar(modules)}
                    <div class="p-4 text-xs text-gray-400">${this.msg.noModules}</div>
                </div>`;
        }
        this._ensureView();
        return html`
            <div class="flex flex-col h-full min-h-full bg-white dark:bg-gray-950 text-gray-800 dark:text-gray-200">
                ${this._renderToolbar(modules)}
                <div class="flex flex-1 min-h-0">
                    <div class="flex-1 min-w-0 flex flex-col">
                        ${this._mode === 'graph' ? this._renderGraph() : this._renderList()}
                    </div>
                    ${this._renderPanel()}
                </div>
            </div>
        `;
    }

    // ── Toolbar ──

    private _renderToolbar(modules: string[]) {
        const actors = this._graph && this._module ? actorsOf(this._graph, this._module) : [];
        const view = this._view;
        const screens = view ? view.nodes.filter((n) => n.kind === 'page' && !view.external.has(n.id)).length : 0;
        const warnings = this._warningCount();
        const select = 'text-xs px-2 py-1 rounded-md border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 focus:outline-none focus:ring-1 focus:ring-cyan-500';
        const tab = (mode: 'graph' | 'list', label: string) => html`
            <button
                class="px-2 py-1 ${this._mode === mode ? 'bg-cyan-50 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300' : 'hover:bg-gray-50 dark:hover:bg-gray-900'}"
                @click=${() => { this._mode = mode; if (mode === 'graph') this._needsFit = true; }}
            >${label}</button>`;
        return html`
            <div class="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-gray-200 dark:border-gray-800 text-xs">
                <label class="flex items-center gap-1">
                    <span class="text-gray-500">${this.msg.module}</span>
                    <select class=${select} .value=${this._module} @change=${(e: Event) => {
                        this._module = (e.target as HTMLSelectElement).value;
                        this._actor = '';
                        this._selection = null;
                        this._needsFit = true;
                    }}>
                        ${modules.map((m) => html`<option value=${m} ?selected=${m === this._module}>${m}</option>`)}
                    </select>
                </label>
                <label class="flex items-center gap-1">
                    <span class="text-gray-500">${this.msg.actor}</span>
                    <select class=${select} .value=${this._actor} @change=${(e: Event) => {
                        this._actor = (e.target as HTMLSelectElement).value;
                        this._selection = null;
                        this._needsFit = true;
                    }}>
                        <option value="" ?selected=${!this._actor}>${this.msg.allActors}</option>
                        ${actors.map((a) => html`<option value=${a} ?selected=${a === this._actor}>${a}</option>`)}
                    </select>
                </label>
                <div class="flex rounded-md border border-gray-200 dark:border-gray-800 overflow-hidden">
                    ${tab('graph', this.msg.graph)}
                    ${tab('list', this.msg.list)}
                </div>
                <div class="flex-1"></div>
                <span class="text-gray-500 tabular-nums">${screens} ${this.msg.screens} · ${view?.edges.length ?? 0} ${this.msg.links}</span>
                ${warnings ? html`<span class="text-amber-600 dark:text-amber-400 tabular-nums">⚠ ${warnings} ${this.msg.warnings}</span>` : nothing}
                <button
                    class="px-2 py-1 rounded-md border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900"
                    title=${this.msg.reload}
                    @click=${() => { this._needsFit = true; void this._load(true); }}
                >↻</button>
            </div>
        `;
    }

    // ── Graph ──

    private _renderGraph() {
        const view = this._view;
        const layout = this._layout;
        if (!view || !layout || !view.nodes.some((n) => n.kind === 'page')) {
            return html`<div class="p-4 text-xs text-gray-400">${this.msg.noPages}</div>`;
        }
        const focus = this._focusSet();
        const markers = (Object.keys(EDGE_COLOR) as (keyof typeof EDGE_COLOR)[]).map((kind) => svg`
            <marker id="${this._uid}-${kind}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill=${EDGE_COLOR[kind]}></path>
            </marker>`);
        // Menu lines go under the action lines: they are many and the actions are the flow.
        const order: NavEdgeKind[] = ['menu', 'header', 'landing', 'action'];
        const groups = [...this._groups].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));

        return html`
            <div
                class="nav-map-canvas relative flex-1 min-h-0 overflow-hidden select-none ${this._drag ? 'cursor-grabbing' : 'cursor-grab'} bg-gray-50 dark:bg-gray-900/40"
                @mousedown=${this._onDragStart}
                @wheel=${this._onWheel}
            >
                <svg class="absolute inset-0 w-full h-full">
                    <defs>${markers}</defs>
                    <g transform="translate(${this._tx} ${this._ty}) scale(${this._scale})">
                        ${groups.map((g) => this._renderEdge(g, layout, focus))}
                        ${view.nodes.map((n) => this._renderNode(n, layout.boxes.get(n.id), focus))}
                    </g>
                </svg>
                <div class="absolute right-2 top-2 flex flex-col rounded-md border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-sm overflow-hidden" @mousedown=${(e: Event) => e.stopPropagation()}>
                    <button class="px-2 py-0.5 hover:bg-gray-50 dark:hover:bg-gray-900" @click=${() => this._zoomBy(1.2)}>+</button>
                    <button class="px-2 py-0.5 hover:bg-gray-50 dark:hover:bg-gray-900" @click=${() => this._zoomBy(1 / 1.2)}>−</button>
                    <button class="px-2 py-0.5 text-[10px] hover:bg-gray-50 dark:hover:bg-gray-900" title=${this.msg.fit} @click=${() => this._fit()}>⤢</button>
                </div>
                ${this._renderLegend()}
            </div>
        `;
    }

    private _renderLegend() {
        const item = (color: string, label: string, dashed = false) => html`
            <span class="flex items-center gap-1">
                <svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke=${color} stroke-width="2" stroke-dasharray=${dashed ? '4 3' : 'none'}></line></svg>
                ${label}
            </span>`;
        return html`
            <div class="absolute left-2 bottom-2 right-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-gray-500 pointer-events-none">
                ${item(EDGE_COLOR.landing, this.msg.kind_landing)}
                ${item(EDGE_COLOR.menu, this.msg.kind_menu)}
                ${item(EDGE_COLOR.header, this.msg.kind_header)}
                ${item(EDGE_COLOR.action, this.msg.kind_action)}
                ${item(EDGE_COLOR.action, this.msg.otherModule, true)}
                ${item(EDGE_COLOR.warn, this.msg.unknownRoute)}
                <span class="basis-full">${this.msg.legend}</span>
            </div>`;
    }

    private _edgePath(from: INavBox, to: INavBox, bend: number): { d: string; mx: number; my: number } {
        const sy = from.y + from.h / 2;
        const ty = to.y + to.h / 2;
        if (to.column > from.column) {
            const sx = from.x + from.w;
            const tx = to.x;
            const dx = Math.max(40, (tx - sx) / 2);
            const d = `M${sx},${sy} C${sx + dx},${sy + bend} ${tx - dx},${ty + bend} ${tx},${ty}`;
            return { d, mx: (sx + tx) / 2, my: (sy + ty) / 2 + bend * 0.75 };
        }
        // Same column or backwards: loop out on the right side and come back into the target's right.
        const sx = from.x + from.w;
        const tx = to.x + to.w;
        const out = 50 + Math.abs(ty - sy) * 0.15 + bend;
        const d = `M${sx},${sy} C${sx + out},${sy} ${tx + out},${ty} ${tx},${ty}`;
        return { d, mx: Math.max(sx, tx) + out * 0.75, my: (sy + ty) / 2 };
    }

    private _renderEdge(group: IEdgeGroup, layout: INavLayout, focus: Set<string> | null) {
        const from = layout.boxes.get(group.from);
        const to = layout.boxes.get(group.to);
        if (!from || !to) return nothing;
        // Two action groups between the same pair in opposite directions: bend them apart.
        const reverse = this._groups.some((g) => g.from === group.to && g.to === group.from && g.kind === 'action' && group.kind === 'action');
        const { d, mx, my } = this._edgePath(from, to, reverse ? (group.from < group.to ? -14 : 14) : 0);
        const colorKey: keyof typeof EDGE_COLOR = group.error ? 'warn' : group.kind;
        const color = EDGE_COLOR[colorKey];
        const selected = this._selection?.type === 'edge' && this._selection.id === group.id;
        const dim = focus && !focus.has(group.id);
        const width = selected ? 3 : group.kind === 'action' ? 2 : 1.25;
        const opacity = dim ? 0.12 : group.kind === 'menu' && !focus ? 0.45 : 1;
        const label = group.label;
        const labelW = Math.min(150, label.length * 6 + 10);
        return svg`
            <g class="cursor-pointer" opacity=${opacity}
               @mousedown=${(e: Event) => e.stopPropagation()}
               @click=${(e: Event) => { e.stopPropagation(); this._select({ type: 'edge', id: group.id }); }}>
                <path d=${d} fill="none" stroke="transparent" stroke-width="12"></path>
                <path d=${d} fill="none" stroke=${color} stroke-width=${width}
                      stroke-dasharray=${group.crossModule || group.kind === 'header' ? '6 4' : 'none'}
                      marker-end="url(#${this._uid}-${colorKey})"></path>
                ${label ? svg`
                    <rect x=${mx - labelW / 2} y=${my - 9} width=${labelW} height="16" rx="4"
                          class="text-white dark:text-gray-950" fill="currentColor" stroke=${color} stroke-width="0.75"></rect>
                    <text x=${mx} y=${my + 3} text-anchor="middle" font-size="10" class="text-gray-700 dark:text-gray-200" fill="currentColor">${this._clip(label, 24)}</text>
                ` : nothing}
            </g>`;
    }

    private _clip(text: string, max: number): string {
        return text.length > max ? text.slice(0, max - 1) + '…' : text;
    }

    private _renderNode(node: INavNode, box: INavBox | undefined, focus: Set<string> | null) {
        if (!box) return nothing;
        const external = this._view?.external.has(node.id) ?? false;
        const selected = this._selection?.type === 'node' && this._selection.id === node.id;
        const dim = focus && !focus.has(node.id);
        const hasWarning = node.warnings.length > 0 && !external;

        let fillClass = 'text-white dark:text-gray-900';
        let strokeClass = 'text-gray-300 dark:text-gray-700';
        let dash = 'none';
        let rx = 6;
        if (node.kind === 'actor') { fillClass = 'text-emerald-50 dark:text-emerald-950'; strokeClass = 'text-emerald-400 dark:text-emerald-700'; rx = box.h / 2; }
        if (node.kind === 'menu' || node.kind === 'header') { fillClass = 'text-sky-50 dark:text-sky-950'; strokeClass = 'text-sky-300 dark:text-sky-800'; }
        if (external) { fillClass = 'text-gray-50 dark:text-gray-900'; dash = '5 3'; }
        if (node.kind === 'unknown') { fillClass = 'text-red-50 dark:text-red-950'; strokeClass = 'text-red-400 dark:text-red-700'; dash = '5 3'; }
        if (hasWarning) strokeClass = 'text-amber-500 dark:text-amber-500';
        if (selected) strokeClass = 'text-cyan-500 dark:text-cyan-400';

        const label = this._nodeLabel(node);
        const subtitle = this._nodeSubtitle(node);
        const chars = Math.floor((box.w - 20) / 6.6);
        const variations = node.page?.variations.length ?? 0;
        return svg`
            <g class="cursor-pointer" opacity=${dim ? 0.25 : 1}
               @mousedown=${(e: Event) => e.stopPropagation()}
               @mouseenter=${() => { this._hover = node.id; }}
               @mouseleave=${() => { if (this._hover === node.id) this._hover = ''; }}
               @click=${(e: Event) => { e.stopPropagation(); this._select({ type: 'node', id: node.id }); }}>
                <rect x=${box.x} y=${box.y} width=${box.w} height=${box.h} rx=${rx} class=${fillClass} fill="currentColor"></rect>
                <rect x=${box.x} y=${box.y} width=${box.w} height=${box.h} rx=${rx} class=${strokeClass} fill="none" stroke="currentColor"
                      stroke-width=${selected || hasWarning ? 2 : 1} stroke-dasharray=${dash}></rect>
                <text x=${box.x + 10} y=${box.y + (subtitle ? 19 : box.h / 2 + 4)} font-size="12" font-weight="600" class="text-gray-800 dark:text-gray-100" fill="currentColor">
                    ${hasWarning ? '⚠ ' : ''}${this._clip(label, hasWarning ? chars - 2 : chars)}
                </text>
                ${subtitle ? svg`<text x=${box.x + 10} y=${box.y + 34} font-size="10" class="text-gray-500 dark:text-gray-400" fill="currentColor">${this._clip(subtitle, chars + 4)}</text>` : nothing}
                ${variations > 1 && !external ? svg`
                    <text x=${box.x + box.w - 8} y=${box.y + 13} font-size="9" text-anchor="end" class="text-gray-400" fill="currentColor">${variations}×</text>` : nothing}
                <title>${label}${subtitle ? ` — ${subtitle}` : ''}${hasWarning ? '\n' + node.warnings.map((w) => this._nodeWarningText(w)).join('\n') : ''}</title>
            </g>`;
    }

    // ── List (same information, for a narrow panel or to read top to bottom) ──

    private _renderList() {
        const view = this._view;
        const layout = this._layout;
        if (!view || !layout) return nothing;
        const pages = view.nodes
            .filter((n) => n.kind === 'page' && !view.external.has(n.id))
            .sort((a, b) => {
                const ba = layout.boxes.get(a.id)!;
                const bb = layout.boxes.get(b.id)!;
                return ba.column - bb.column || ba.y - bb.y;
            });
        if (!pages.length) return html`<div class="p-4 text-xs text-gray-400">${this.msg.noPages}</div>`;
        return html`
            <div class="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
                ${pages.map((node) => {
                    const selected = this._selection?.type === 'node' && this._selection.id === node.id;
                    return html`
                    <div class="rounded-md border ${selected ? 'border-cyan-500' : node.warnings.length ? 'border-amber-400 dark:border-amber-600' : 'border-gray-200 dark:border-gray-800'} cursor-pointer"
                         @click=${() => this._select({ type: 'node', id: node.id })}>
                        <div class="px-3 py-2 flex items-baseline gap-2">
                            <span class="text-xs font-semibold">${node.warnings.length ? '⚠ ' : ''}${node.label}</span>
                            <span class="text-[10px] text-gray-400 truncate">${node.page?.route}</span>
                        </div>
                        <div class="px-3 pb-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[11px]">
                            <span class="text-gray-500">${this.msg.arrivesBy}</span>
                            <span>${this._summaryIn(node.id) || html`<span class="text-amber-600 dark:text-amber-400">${this.msg.nothingArrives}</span>`}</span>
                            <span class="text-gray-500">${this.msg.goesTo}</span>
                            <span>${this._summaryOut(node.id) || html`<span class="text-gray-400">—</span>`}</span>
                        </div>
                    </div>`;
                })}
            </div>`;
    }

    private _summaryIn(id: string): string {
        return this._groups.filter((g) => g.to === id && g.from !== id)
            .map((g) => {
                const from = this._node(g.from);
                const name = from ? this._nodeLabel(from) : g.from;
                return g.kind === 'action' ? `${name} (${g.label})` : name;
            })
            .join(' · ');
    }

    private _summaryOut(id: string): string {
        return this._groups.filter((g) => g.from === id)
            .map((g) => {
                const to = this._node(g.to);
                return `${to ? this._nodeLabel(to) : g.to} (${g.label})`;
            })
            .join(' · ');
    }

    // ── Side panel ──

    private _renderPanel() {
        const sel = this._selection;
        if (!sel) return nothing;
        const body = sel.type === 'node' ? this._renderNodePanel(sel.id) : this._renderEdgePanel(sel.id);
        if (body === nothing) return nothing;
        return html`
            <div class="w-80 shrink-0 border-l border-gray-200 dark:border-gray-800 overflow-y-auto text-xs relative">
                <button class="absolute right-2 top-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200" @click=${() => { this._selection = null; }}>✕</button>
                ${body}
            </div>`;
    }

    private _renderNodePanel(id: string) {
        const node = this._node(id);
        if (!node) return nothing;
        const page = node.page;
        const incoming = this._groups.filter((g) => g.to === id && g.from !== id);
        const outgoing = this._groups.filter((g) => g.from === id);
        const external = this._view?.external.has(id) ?? false;
        return html`
            <div class="p-3 border-b border-gray-200 dark:border-gray-800 pr-7">
                <div class="text-sm font-semibold">${this._nodeLabel(node)}</div>
                <div class="text-[11px] text-gray-400 break-all">${this._nodeSubtitle(node)}</div>
                ${page ? html`
                    <div class="mt-2 flex flex-wrap gap-1">
                        <button class="px-2 py-1 rounded-md border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900" @click=${() => this._openInApp(node)}>${this.msg.openInApp}</button>
                    </div>` : nothing}
            </div>
            ${!external && node.warnings.length ? html`
                <div class="px-3 py-2 border-b border-gray-200 dark:border-gray-800 text-amber-600 dark:text-amber-400">
                    ${node.warnings.map((w) => html`<div>⚠ ${this._nodeWarningText(w)}</div>`)}
                </div>` : nothing}
            ${page ? html`
                <div class="px-3 py-2 border-b border-gray-200 dark:border-gray-800 flex flex-col gap-1">
                    <div><span class="text-gray-500">${this.msg.actors}:</span> ${page.actors.length ? page.actors.join(', ') : this.msg.everyone}</div>
                    <div class="text-gray-500">${this.msg.variations}</div>
                    <div class="flex flex-wrap gap-1">
                        ${page.variations.map((v) => html`
                            <button class="px-1.5 rounded bg-gray-100 dark:bg-gray-800 hover:bg-cyan-100 dark:hover:bg-cyan-900"
                                    title="${v.ref.folder}/${v.ref.shortName}.ts${v.route ? ` · ${v.route}` : ''}"
                                    @click=${() => void this._openFile(v.ref)}>${v.variation.replace('/', ' · ')}</button>`)}
                    </div>
                    ${page.shared.length ? html`
                        <div class="text-gray-500">${this.msg.sharedFiles}</div>
                        <div class="flex flex-wrap gap-1">
                            ${page.shared.map((s) => html`
                                <button class="px-1.5 rounded bg-gray-100 dark:bg-gray-800 hover:bg-cyan-100 dark:hover:bg-cyan-900"
                                        title="${s.folder}/${s.shortName}.ts" @click=${() => void this._openFile(s)}>${s.shortName}</button>`)}
                        </div>` : nothing}
                </div>` : nothing}
            <div class="px-3 py-2 border-b border-gray-200 dark:border-gray-800">
                <div class="font-semibold mb-1">${this.msg.arrivesBy}</div>
                ${incoming.length ? incoming.map((g) => this._renderLink(g, g.from)) : html`<div class="text-gray-400">${this.msg.nothingArrives}</div>`}
            </div>
            <div class="px-3 py-2">
                <div class="font-semibold mb-1">${this.msg.goesTo}</div>
                ${outgoing.length ? outgoing.map((g) => this._renderLink(g, g.to)) : html`<div class="text-gray-400">${node.kind === 'page' ? this.msg.nothingLeaves : '—'}</div>`}
            </div>
        `;
    }

    /** One line of "arrives by" / "goes to": the other end (click selects it), the kind and the calls. */
    private _renderLink(group: IEdgeGroup, otherId: string) {
        const other = this._node(otherId);
        const color = EDGE_COLOR[group.error ? 'warn' : group.kind];
        return html`
            <div class="py-1 border-b last:border-b-0 border-gray-100 dark:border-gray-900">
                <div class="flex items-center gap-1.5">
                    <span class="inline-block w-2 h-2 rounded-full shrink-0" style="background:${color}"></span>
                    <button class="font-medium hover:text-cyan-600 dark:hover:text-cyan-400 truncate" @click=${() => this._select({ type: 'node', id: otherId })}>
                        ${other ? this._nodeLabel(other) : otherId}
                    </button>
                    <span class="text-[10px] text-gray-400">${this._kindText(group.kind)}${group.crossModule ? ` · ${this.msg.otherModule}` : ''}</span>
                    <button class="ml-auto text-[10px] text-gray-400 hover:text-cyan-600" @click=${() => this._select({ type: 'edge', id: group.id })}>›</button>
                </div>
                ${group.kind === 'action' ? group.edges.map((e) => this._renderCall(e)) : this._renderActors(group)}
            </div>`;
    }

    private _renderActors(group: IEdgeGroup) {
        const actors = [...new Set(group.edges.flatMap((e) => e.actors))];
        const label = group.edges.map((e) => e.label).filter(Boolean).join(', ');
        return html`<div class="pl-3.5 text-[11px] text-gray-500">${label ? `“${label}” · ` : ''}${actors.length ? actors.join(', ') : this.msg.everyone}</div>`;
    }

    private _renderCall(edge: INavEdge) {
        const call = edge.call;
        if (!call) return nothing;
        return html`
            <div class="pl-3.5 mt-0.5 text-[11px]">
                <div class="flex flex-wrap items-center gap-1">
                    <span class="font-mono">${edge.label}()</span>
                    ${call.params.length ? html`<span class="text-gray-500">${this.msg.params}: ${call.params.join(', ')}</span>` : nothing}
                    <button class="px-1 rounded tabular-nums text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950 hover:bg-cyan-100 dark:hover:bg-cyan-900"
                            title="${call.ref.folder}/${call.ref.shortName}.ts · ${call.via}"
                            @click=${() => void this._openFile(call.ref, call.line)}>${call.ref.shortName}:${call.line}</button>
                </div>
                ${call.target ? html`<div class="font-mono text-[10px] text-gray-400 break-all">${call.target}</div>` : nothing}
                ${edge.triggers.length
                ? html`<div class="text-gray-500">${this.msg.firedBy}:</div>${this._renderTriggers(edge)}`
                : nothing}
                ${edge.warnings.map((w) => html`<div class="text-amber-600 dark:text-amber-400">⚠ ${this._edgeWarningText(w)}</div>`)}
            </div>`;
    }

    /** Triggers grouped by file: `desktop · page11  123 240` with line chips that open the file there. */
    private _renderTriggers(edge: INavEdge) {
        const byFile = new Map<string, INavTrigger[]>();
        for (const t of edge.triggers) {
            const key = fileKey(t.ref);
            byFile.set(key, [...(byFile.get(key) ?? []), t]);
        }
        return html`${[...byFile.entries()].map(([key, triggers]) => {
            const ref = triggers[0].ref;
            const where = /\/web\/(.+)$/.exec(ref.folder)?.[1] ?? ref.folder;
            const id = `${edge.id}:${key}`;
            const all = this._expandedLines.has(id);
            const shown = all ? triggers : triggers.slice(0, MAX_LINES);
            const rest = triggers.length - shown.length;
            return html`
                <div class="flex flex-wrap items-center gap-1">
                    <span class="text-gray-400">${where.replace('/', ' · ')}</span>
                    ${shown.map((t) => html`
                        <button class="px-1 rounded tabular-nums text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950 hover:bg-cyan-100 dark:hover:bg-cyan-900"
                                title=${t.hint} @click=${() => void this._openFile(t.ref, t.line)}>${t.line}</button>`)}
                    ${rest > 0 ? html`<button class="px-1 text-gray-500" @click=${() => { this._expandedLines = new Set(this._expandedLines).add(id); }}>+${rest}</button>` : nothing}
                    <span class="text-[10px] text-gray-400 truncate">${[...new Set(shown.map((t) => t.hint).filter(Boolean))].join(', ')}</span>
                </div>`;
        })}`;
    }

    private _renderEdgePanel(id: string) {
        const group = this._groups.find((g) => g.id === id);
        if (!group) return nothing;
        const from = this._node(group.from);
        const to = this._node(group.to);
        const color = EDGE_COLOR[group.error ? 'warn' : group.kind];
        return html`
            <div class="p-3 border-b border-gray-200 dark:border-gray-800 pr-7">
                <div class="flex items-center gap-1.5 text-[11px] text-gray-500">
                    <span class="inline-block w-2 h-2 rounded-full" style="background:${color}"></span>
                    ${this._kindText(group.kind)}${group.crossModule ? ` · ${this.msg.otherModule}` : ''}
                </div>
                <div class="mt-1 text-sm font-semibold flex flex-wrap items-center gap-1">
                    <button class="hover:text-cyan-600" @click=${() => this._select({ type: 'node', id: group.from })}>${from ? this._nodeLabel(from) : group.from}</button>
                    <span class="text-gray-400">→</span>
                    <button class="hover:text-cyan-600" @click=${() => this._select({ type: 'node', id: group.to })}>${to ? this._nodeLabel(to) : group.to}</button>
                </div>
            </div>
            <div class="px-3 py-2">
                ${group.kind === 'action'
                ? group.edges.map((e) => html`<div class="py-1 border-b last:border-b-0 border-gray-100 dark:border-gray-900">${this._renderCall(e)}</div>`)
                : this._renderActors(group)}
                ${group.kind !== 'action' ? group.edges.flatMap((e) => e.warnings).map((w) => html`<div class="text-amber-600 dark:text-amber-400">⚠ ${this._edgeWarningText(w)}</div>`) : nothing}
            </div>
            <div class="px-3 pb-3 text-[10px] text-gray-400">${this.msg.staticOnly}</div>
        `;
    }
}

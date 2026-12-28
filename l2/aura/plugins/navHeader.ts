/// <mls fileReference="_102020_/l2/aura/plugins/navHeader.ts" enhancement="_102027_/l2/enhancementLit.ts"/>

import { html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { StateLitElement } from '/_102029_/l2/stateLitElement.js';
import type { INavOption } from '/_102020_/l2/aura/plugins/helpers/navHeaderList.js';
import { filterNavOptions, nextNavIndex } from '/_102020_/l2/aura/plugins/helpers/navHeaderList.js';

// ─── i18n ─────────────────────────────────────────────────────────────
/// **collab_i18n_start**
const message_en = {
    searchPlaceholder: 'Search…',
    noResults: 'No options match your search.',
    openList: 'Show options',
};
type MessageType = typeof message_en;
const messages: Record<string, MessageType> = {
    en: message_en,
    pt: {
        searchPlaceholder: 'Buscar…',
        noResults: 'Nenhuma opção corresponde à sua busca.',
        openList: 'Mostrar opções',
    },
    es: {
        searchPlaceholder: 'Buscar…',
        noResults: 'Ninguna opción coincide con su búsqueda.',
        openList: 'Mostrar opciones',
    },
};
/// **collab_i18n_end**

let navHeaderIds = 0;

// ─── Component ───────────────────────────────────────────────────────

@customElement('aura--plugins--nav-header-102020')
export class PluginNavHeader extends StateLitElement {

    @property({ attribute: false }) fixedLabel: string = '';
    @property({ attribute: false }) itemName: string = '';
    @property({ attribute: false }) desc: string = '';
    @property({ type: Number }) value: number = 0;
    @property({ type: Number }) min: number = 0;
    @property({ type: Number }) max: number = 1;
    /** Same positions and order as the knob. Empty, or a single option, keeps the header exactly as before. */
    @property({ attribute: false }) options: INavOption[] = [];
    /**
     * Opt-in rename of the current item: a ✎ next to the name (and a double click on it) swaps the name for an
     * input; Enter emits `name-change` ({ value, name }), Esc and blur cancel. Off by default, so every other
     * panel renders exactly as before.
     */
    @property({ type: Boolean }) editable: boolean = false;
    /** Accessible label of the ✎ button. */
    @property({ attribute: false }) editLabel: string = '';
    /** Keyboard hint shown under the navigator only while editing. */
    @property({ attribute: false }) editHint: string = '';

    @state() private _editing: boolean = false;
    @state() private _open: boolean = false;
    @state() private _query: string = '';
    @state() private _active: number = 0;
    private _listId: string = `nav-list-${++navHeaderIds}`;

    createRenderRoot() { return this; }

    connectedCallback() {
        super.connectedCallback();
        document.addEventListener('pointerdown', this._onPointerDown);
        this.addEventListener('keydown', this._onHostKeydown, true);
    }

    disconnectedCallback() {
        document.removeEventListener('pointerdown', this._onPointerDown);
        this.removeEventListener('keydown', this._onHostKeydown, true);
        super.disconnectedCallback();
    }

    willUpdate(changed: Map<string, unknown>) {
        // Navigating away (or turning the option off) drops an unfinished edit.
        if (changed.has('value') || (changed.has('editable') && !this.editable)) this._editing = false;
        if (changed.has('value') || (changed.has('options') && (!Array.isArray(this.options) || this.options.length <= 1))) {
            this._open = false;
        }
    }

    updated(changed: Map<string, unknown>) {
        super.updated(changed);
        // Focus goes into the list: not every browser focuses a clicked button, and Esc and the arrows need it.
        if (changed.has('_open') && this._open && !this._editing) {
            this.querySelector<HTMLElement>('input[data-nav-search], [role="listbox"]')?.focus();
        }
        if (this._open && (changed.has('_open') || changed.has('_active'))) {
            this.querySelector<HTMLElement>('[data-nav-active]')?.scrollIntoView({ block: 'nearest' });
        }
        if (changed.has('_editing') && this._editing) {
            const input = this.querySelector<HTMLInputElement>('input[data-nav-name]');
            input?.focus();
            input?.select();
        }
    }

    private get msg(): MessageType {
        return messages[this.getMessageKey(messages)];
    }

    render() {
        if (!Array.isArray(this.options)) {
            console.warn('navHeader: options is not an array');
            return this._renderClassic();
        }
        return this.options.length > 1 ? this._renderWithList() : this._renderClassic();
    }

    /** The header as it was before the option list: the name is plain text, not a button. */
    private _renderClassic() {
        const atMin = this.value <= this.min;
        const atMax = this.value >= this.max;
        const navBtn = (svg: unknown, target: number, disabled: boolean) => html`
            <button
                class="p-1 rounded transition-colors
                    ${disabled
                        ? 'text-gray-300 dark:text-gray-700 cursor-default'
                        : 'text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer'}"
                ?disabled=${disabled}
                @click=${() => { if (!disabled) this._dispatch(target); }}
            >${svg}</button>
        `;
        return html`
            <div class="flex flex-col gap-1 border-b border-gray-200 dark:border-gray-700 pb-4">
                <span class="text-base font-semibold text-gray-700 dark:text-gray-200 text-center">${this.fixedLabel}</span>
                <div class="flex items-center rounded-md bg-gray-100 dark:bg-gray-800/60 px-1 py-2">
                    <div class="flex items-center gap-0.5">
                        ${navBtn(this._iconFirst(), this.min, atMin)}
                        ${navBtn(this._iconPrev(), this.value - 1, atMin)}
                    </div>
                    ${this.editable ? this._renderEditableName() : html`
                        <span class="flex-1 text-center text-sm font-medium text-gray-600 dark:text-gray-300">${this.itemName}</span>
                    `}
                    <div class="flex items-center gap-0.5">
                        ${navBtn(this._iconNext(), this.value + 1, atMax)}
                        ${navBtn(this._iconLast(), this.max, atMax)}
                    </div>
                </div>
                ${this._editing && this.editHint ? html`
                    <span class="text-[10px] text-indigo-500 dark:text-indigo-400 text-center">${this.editHint}</span>
                ` : nothing}
                <span class="text-xs text-gray-400 dark:text-gray-500 leading-relaxed text-center">${this.desc}</span>
            </div>
        `;
    }

    /** List in the page flow, under the bar, so the service panel cannot clip it. */
    private _renderWithList() {
        const atMin = this.value <= this.min;
        const atMax = this.value >= this.max;
        const navBtn = (svg: unknown, target: number, disabled: boolean) => html`
            <button
                class="p-1 rounded transition-colors
                    ${disabled
                        ? 'text-gray-300 dark:text-gray-700 cursor-default'
                        : 'text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer'}"
                ?disabled=${disabled}
                @click=${() => { if (!disabled) this._dispatch(target); }}
            >${svg}</button>
        `;
        const filtered = filterNavOptions(this.options, this._query);
        const msg = this.msg;
        return html`
            <div class="flex flex-col gap-1 border-b border-gray-200 dark:border-gray-700 pb-4">
                <span class="text-base font-semibold text-gray-700 dark:text-gray-200 text-center">${this.fixedLabel}</span>
                <div class="flex items-center rounded-md bg-gray-100 dark:bg-gray-800/60 px-1 py-2">
                    <div class="flex items-center gap-0.5">
                        ${navBtn(this._iconFirst(), this.min, atMin)}
                        ${navBtn(this._iconPrev(), this.value - 1, atMin)}
                    </div>
                    ${this.editable ? this._renderEditableName() : this._renderListName()}
                    ${this.editable ? this._renderListChevron() : nothing}
                    <div class="flex items-center gap-0.5">
                        ${navBtn(this._iconNext(), this.value + 1, atMax)}
                        ${navBtn(this._iconLast(), this.max, atMax)}
                    </div>
                </div>
                ${this._open ? this._renderListPanel(filtered, msg) : nothing}
                ${this._editing && this.editHint ? html`
                    <span class="text-[10px] text-indigo-500 dark:text-indigo-400 text-center">${this.editHint}</span>
                ` : nothing}
                <span class="text-xs text-gray-400 dark:text-gray-500 leading-relaxed text-center">${this.desc}</span>
            </div>
        `;
    }

    private _renderListName() {
        return html`
            <button
                type="button"
                class="flex-1 min-w-0 flex items-center justify-center gap-1 text-sm font-medium text-gray-600 dark:text-gray-300 cursor-pointer"
                aria-expanded=${this._open ? 'true' : 'false'}
                aria-controls=${this._listId}
                @click=${() => this._toggleList()}
            >
                <span class="truncate">${this.itemName}</span>
                <span aria-hidden="true">▾</span>
            </button>
        `;
    }

    /** With `editable`, the name still renames; only this button opens the list. */
    private _renderListChevron() {
        return html`
            <button
                type="button"
                class="shrink-0 px-1 text-sm text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
                aria-label=${this.msg.openList}
                aria-expanded=${this._open ? 'true' : 'false'}
                aria-controls=${this._listId}
                @click=${() => this._toggleList()}
            >▾</button>
        `;
    }

    private _renderListPanel(filtered: readonly INavOption[], msg: MessageType) {
        const active = filtered.length === 0 ? -1 : Math.min(Math.max(this._active, 0), filtered.length - 1);
        const activeId = active >= 0 ? `${this._listId}-${filtered[active].value}` : nothing;
        return html`
            <div class="flex flex-col gap-1">
                ${this.options.length > 8 ? html`
                    <input
                        data-nav-search
                        type="search"
                        class="w-full text-sm px-2 py-1 rounded border border-gray-200 dark:border-gray-700
                            bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100 outline-none"
                        placeholder=${msg.searchPlaceholder}
                        .value=${this._query}
                        @input=${(event: Event) => this._onSearchInput(event)}
                    />
                ` : nothing}
                <div
                    id=${this._listId}
                    role="listbox"
                    tabindex="-1"
                    aria-activedescendant=${activeId}
                    class="flex flex-col max-h-64 overflow-y-auto rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
                >
                    ${filtered.length === 0 ? html`
                        <span class="px-2 py-1.5 text-sm text-gray-400 dark:text-gray-500 text-center">${msg.noResults}</span>
                    ` : filtered.map((option, index) => html`
                        <button
                            type="button"
                            id=${`${this._listId}-${option.value}`}
                            role="option"
                            ?data-nav-active=${index === active}
                            aria-selected=${option.value === this.value ? 'true' : 'false'}
                            class="flex items-center gap-2 w-full text-left px-2 py-1 text-sm cursor-pointer
                                ${index === active ? 'bg-indigo-50 dark:bg-indigo-950/40' : ''}
                                ${option.value === this.value
                                    ? 'font-semibold text-gray-800 dark:text-gray-100'
                                    : 'text-gray-600 dark:text-gray-300'}"
                            @click=${() => this._choose(option.value)}
                        >
                            <span class="w-8 shrink-0 text-xs tabular-nums text-gray-400 dark:text-gray-500">${option.value}</span>
                            <span class="truncate">${option.label}</span>
                        </button>
                    `)}
                </div>
            </div>
        `;
    }

    private _toggleList() {
        if (!Array.isArray(this.options) || this.options.length <= 1) return;
        if (this._open) {
            this._open = false;
            return;
        }
        this._query = '';
        const current = this.options.findIndex(option => option.value === this.value);
        this._active = current >= 0 ? current : 0;
        this._open = true;
    }

    private _onSearchInput(event: Event) {
        const target = event.target;
        if (!(target instanceof HTMLInputElement)) {
            console.warn('navHeader: search input event without an input');
            return;
        }
        this._query = target.value;
        this._active = filterNavOptions(this.options, this._query).length > 0 ? 0 : -1;
    }

    private _choose(value: number) {
        this._open = false;
        // The arrows never re-emit the current position; neither does the list.
        if (value !== this.value) this._dispatch(value);
    }

    // Esc closes the list and does not leave Studio. The rename input keeps its own Esc.
    private _onHostKeydown = (event: KeyboardEvent): void => {
        if (!this._open || !Array.isArray(this.options) || this.options.length <= 1) return;
        const target = event.target;
        if (target instanceof HTMLInputElement && target.hasAttribute('data-nav-name')) return;
        const filtered = filterNavOptions(this.options, this._query);
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this._open = false;
            return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            event.stopPropagation();
            this._active = nextNavIndex(this._active, event.key === 'ArrowDown' ? 1 : -1, filtered.length);
            return;
        }
        if (event.key !== 'Enter') return;
        const active = filtered.length === 0 ? -1 : Math.min(Math.max(this._active, 0), filtered.length - 1);
        const option = filtered[active];
        if (!option) {
            console.warn('navHeader: Enter with no option to choose');
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        this._choose(option.value);
    };

    private _onPointerDown = (event: Event): void => {
        if (!this._open) return;
        if (event.composedPath().includes(this)) return;
        this._open = false;
    };

    private _iconFirst() {
        return html`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/></svg>`;
    }
    private _iconPrev() {
        return html`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;
    }
    private _iconNext() {
        return html`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;
    }
    private _iconLast() {
        return html`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>`;
    }

    // ─── Rename (editable) ────────────────────────────────────────────

    private _renderEditableName() {
        if (this._editing) {
            return html`
                <input
                    data-nav-name
                    type="text"
                    class="flex-1 min-w-0 mx-1 text-center text-sm font-medium px-2 py-0.5 rounded border border-indigo-400 dark:border-indigo-500
                        bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100 outline-none"
                    .value=${this.itemName}
                    @keydown=${this._onNameKeydown}
                    @blur=${() => { this._editing = false; }}
                />
            `;
        }
        return html`
            <span
                class="group flex-1 min-w-0 flex items-center justify-center gap-1 text-sm font-medium text-gray-600 dark:text-gray-300"
                @dblclick=${() => { this._editing = true; }}
            >
                <span class="truncate">${this.itemName}</span>
                <button
                    type="button"
                    class="shrink-0 p-0.5 rounded text-gray-400 dark:text-gray-500 opacity-0 group-hover:opacity-100 focus:opacity-100
                        hover:text-indigo-500 dark:hover:text-indigo-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-opacity cursor-pointer"
                    title=${this.editLabel}
                    aria-label=${this.editLabel}
                    @click=${() => { this._editing = true; }}
                >${this._iconPen()}</button>
            </span>
        `;
    }

    private _onNameKeydown(e: KeyboardEvent) {
        if (e.key === 'Escape') {
            e.stopPropagation();
            this._editing = false;
            return;
        }
        if (e.key !== 'Enter') return;
        const name = (e.target as HTMLInputElement).value.trim();
        // Leave edit mode before the input goes away, so its blur is a no-op.
        this._editing = false;
        if (!name || name === this.itemName) return;
        this.dispatchEvent(new CustomEvent('name-change', {
            detail: { value: this.value, name },
            bubbles: true,
            composed: true,
        }));
    }

    private _iconPen() {
        return html`<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
    }

    private _dispatch(value: number) {
        this.dispatchEvent(new CustomEvent('nav-change', {
            detail: { value },
            bubbles: true,
            composed: true,
        }));
    }
}

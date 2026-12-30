import { css, define, submitForm, tr, uid, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { ICONS, ListField, emptyRow, fieldSheet, optionText, optionTick, optionsSheet, readChildOptions } from './utils/form-field';
import './spinner';
import { normalize } from './utils/helpers';

/** Un resultado: un objeto cualquiera (con labelKey / valueKey) o un texto */
export type SearchItem = Record<string, any> | string | number;

const searchInputSheet = createComponentSheet(css`
:where(:host) input{all:unset;flex:1;min-width:0;align-self:stretch;font:inherit;font-size:var(--fs);color:inherit}
:where(:host) input::placeholder{color:var(--fs-placeholder,var(--fs-text-subtle))}
.search-lens{display:inline-flex;color:var(--fs-text-muted)}
.search-lens svg{width:var(--is);height:var(--is)}
.search-lens[hidden]{display:none}
.search-tags{display:flex;flex-wrap:wrap;gap:6px}
.search-tags:empty{display:none}
.search-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 4px 2px 10px;border-radius:var(--fs-radius-full);font-size:12px;font-weight:600;
  background:color-mix(in srgb,var(--c-100) 12%,transparent);color:var(--c-fg);line-height:20px}
:where(:root) .search-tag:not(:has(button)){padding-inline-end:10px}
.search-tag button{all:unset;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;cursor:pointer;color:inherit}
.search-tag button:hover{background:color-mix(in srgb,var(--c-100) 20%,transparent)}
.search-tag button:focus-visible{box-shadow:0 0 0 2px var(--c-100)}
.search-tag svg{width:12px;height:12px}
:host([disabled]) .search-tag button,:host(:disabled) .search-tag button{display:none}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    .search-tag { --c-100: var(--fs-primary-100); --c-fg: color-mix(in srgb, var(--c-100) 72%, var(--fs-text)); }
    .field-secondary .search-tag, .search-tag-secondary { --c-100: var(--fs-secondary-100); }
    .field-control input[type="search"]::-webkit-search-cancel-button { cursor: pointer; }
    .field-control input[list]::-webkit-calendar-picker-indicator { display: none !important; }
    .search-tag > button > .yi { font-size: 12px; }
    .search-tag { cursor: default; }
    .field-control:has(> input[type="search"]) > .spinner { flex: none; }
}
`);

/**
 * Buscador con sugerencias: escribe, filtra la lista (sin acentos ni mayúsculas)
 * y elige un resultado; con `multiple` los elegidos quedan como etiquetas debajo. Para buscar en un servidor,
 * escucha `search` (llega tras `debounce` ms sin escribir), pon `remote` y asigna los resultados a `data`.
 *
 * Los resultados van en la propiedad `data` (objetos o textos) y/o como hijos <fs-option value="…">.
 * Dentro de un <form> envía el valor del elegido con su `name` (con multiple, una entrada por cada uno).
 * @attr label, placeholder, name, helper, error, required, disabled
 * @attr value - el valor del elegido al empezar (se busca en data / hijos)
 * @attr multiple - elegir varios (etiquetas debajo, con × para quitarlos)
 * @attr max-selected - con multiple: al llegar, la lista ya no se muestra
 * @attr label-key, value-key - campos de los objetos de `data` (por defecto "label" y "value")
 * @attr debounce - ms sin escribir antes de lanzar `search` (por defecto 300)
 * @attr remote - no filtra la lista (la filtra tu servidor)
 * @attr loading - indicador de carga en la lista (mientras llegan los resultados)
 * @attr clearable - botón × para borrar el texto (y lo elegido, sin multiple). Esc también borra
 * @attr empty-text - texto cuando no hay resultados (por defecto "Sin resultados")
 * @attr free-text - sin nada elegido, el formulario recibe el texto escrito (un buscador normal)
 * @attr variant - outline (por defecto), filled, underlined, rounded, unstyled (como fs-input)
 * @attr size - sm, md (por defecto), lg, xl
 * @attr float - etiqueta flotante, como en fs-input
 * @attr color-scheme - primary por defecto
 * @attr icon - icono de youricons a la izquierda (por defecto, una lupa)
 * @attr placement - bottom (por defecto) o top
 * @slot start, end - contenido dentro de la caja, a los lados
 * @csspart label, control, input, message, panel, listbox, option, tags, tag
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires search - tras `debounce` ms sin escribir. detail: { text }
 * @fires change - al elegir, quitar o borrar. detail: { value, item } (value: el valor; con multiple, un array)
 * @fires input - con cada tecla (el del <input> de dentro)
 * @example
 * <fs-search-input label="Ciudad" name="ciudad" clearable>
 *   <fs-option value="mad">Madrid</fs-option>
 *   <fs-option value="mlg">Málaga</fs-option>
 * </fs-search-input>
 */
export class FsSearchInput extends ListField {
    static delegatesFocus = true;
    static upgradeProps = ['data', 'filter', 'items', 'value', 'disabled'];
    static observedAttributes = ['label', 'placeholder', 'name', 'value', 'helper', 'error', 'required', 'disabled', 'multiple',
        'max-selected', 'label-key', 'value-key', 'debounce', 'remote', 'loading', 'clearable', 'empty-text', 'free-text', 'variant',
        'size', 'color-scheme', 'icon', 'placement', 'float'];
    static sheets = [fieldSheet, optionsSheet, searchInputSheet];
    static parts = ['control', 'input', 'label', 'listbox', 'message', 'option', 'panel', 'tag', 'tags', 'icon'];
    static root = 'field';
    static variants = { variant: '', size: '', error: true, float: true };

    private input!: HTMLInputElement;
    private lens!: HTMLSpanElement;
    private tagsEl!: HTMLDivElement;
    private listId = '';

    private _data: SearchItem[] | null = null;
    private _filter: ((item: SearchItem, text: string) => boolean) | false | null = null;
    /** Lo elegido: el objeto (o texto) de data, o la opción de un hijo */
    private chosen: SearchItem[] = [];
    private dirty = false;
    private text = '';
    /** Texto que se puso al elegir (si el usuario no lo cambió, no es una búsqueda) */
    private shownLabel: string | null = null;
    private shown: SearchItem[] = [];
    private timer: ReturnType<typeof setTimeout> | undefined;
    /** El usuario quiere ver la lista (tiene el foco y no la cerró con Esc) */
    private wantOpen = false;

    protected render() {
        const root = this.shadowRoot!;
        const id = uid('fs-search');
        this.listId = `${id}-list`;
        const q = this.build(`<label class="field-label" part="label" for="${id}"></label>`
            + `<div class="field-control" part="control"><span class="field-icon s"></span><span class="search-lens" aria-hidden="true">${ICONS.search}</span><slot name="start"></slot>`
            + `<input id="${id}" part="input" type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="false"`
            + ` aria-controls="${this.listId}" aria-describedby="${id}-msg">`
            + `<button type="button" class="field-clear" hidden>${ICONS.close}</button><slot name="end"></slot></div>`
            + `<div class="field-msg" part="message" id="${id}-msg"></div>`
            + `<div class="search-tags" part="tags"></div>`
            + `<div class="options-panel" part="panel"><div class="options-inner"><div class="options-list" part="listbox" role="listbox" id="${this.listId}"></div></div></div>`, () => { this.wantOpen = false; this.refreshList(); });
        this.input = q('input');
        this.lens = q('.search-lens');
        this.tagsEl = q('.search-tags');
        this.input.addEventListener('input', () => { this.onType(); this.raise(); });
        this.input.addEventListener('blur', () => this.raise());
        // Siempre hay algo a la izquierda (la lupa o el icono): la etiqueta flotante en reposo empieza después
        this.field.classList.add('field-has-start');
        this.input.addEventListener('focus', () => { this.wantOpen = true; this.raise(); this.refreshList(); });
        this.input.addEventListener('click', () => { if (!this.wantOpen) { this.wantOpen = true; this.refreshList(); } });
        this.input.addEventListener('keydown', (e) => this.onKey(e));
        this.clearBtn.addEventListener('click', () => { this.clearText(); this.input.focus(); });
        this.panel.addEventListener('pointerdown', (e) => e.preventDefault());
        this.list.addEventListener('click', (e) => {
            const i = this.rowAt(e);
            if (i >= 0) this.pick(this.shown[i]);
        });
        this.tagsEl.addEventListener('click', (e) => {
            const btn = (e.target as Element).closest<HTMLElement>('button');
            if (!btn) return;
            const i = Number(btn.dataset.i);
            this.chosen = this.chosen.filter((_, j) => j !== i);
            this.commit();
            this.input.focus();
        });
        root.addEventListener('focusout', (e) => {
            const to = (e as FocusEvent).relatedTarget as Node | null;
            if (to && (root.contains(to) || this.contains(to))) return;
            this.wantOpen = false;
            this.refreshList();
        });
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        clearTimeout(this.timer);
    }

    // --- Datos ---
    /** Campo de cada elemento que se muestra (atributo label-key, por defecto "label") */
    get labelKey(): string { return this.getAttribute('label-key') ?? 'label'; }
    set labelKey(v: string | null) { setAttr(this, 'label-key', v); }
    /** Campo de cada elemento que se usa como valor (atributo value-key, por defecto "value") */
    get valueKey(): string { return this.getAttribute('value-key') ?? 'value'; }
    set valueKey(v: string | null) { setAttr(this, 'value-key', v); }
    private getLabel(item: SearchItem): string {
        if (item !== null && typeof item === 'object') return String(item[this.labelKey] ?? item.label ?? '');
        return String(item ?? '');
    }
    private getValue(item: SearchItem): string {
        if (item !== null && typeof item === 'object') return String(item[this.valueKey] ?? item.value ?? this.getLabel(item));
        return String(item ?? '');
    }
    /** Todos los resultados: los de `data` y los de los hijos */
    private all(): SearchItem[] {
        return [...(this._data ?? []), ...readChildOptions(this)];
    }

    protected update() {
        const multiple = this.multiple;
        if (!this.dirty) {
            const v = this.getAttribute('value');
            const found = v === null || v === '' ? [] : this.all().filter((it) => (multiple ? v.split(',').map((s) => s.trim()) : [v]).includes(this.getValue(it)));
            this.chosen = multiple ? found : found.slice(0, 1);
            if (!multiple) this.showChosenText();
        }
        const label = this.paintField();
        const error = this.getAttribute('error');
        this.input.setAttribute('aria-invalid', String(error !== null));
        this.input.placeholder = this.getAttribute('placeholder') ?? '';
        if (!label) this.input.setAttribute('aria-label', this.input.placeholder || tr('Buscar', 'Search'));
        else this.input.removeAttribute('aria-label');
        this.input.disabled = this.isDisabled;
        this.input.required = this.flag('required');
        this.clearBtn.setAttribute('aria-label', tr('Borrar', 'Clear'));
        this.list.setAttribute('aria-label', label || tr('Resultados', 'Results'));
        const icon = this.getAttribute('icon');
        this.lens.hidden = !!icon;
        this.raise();
        this.renderTags();
        this.updateClear();
        this.refreshList();
        this.sync();
    }

    /** Sin multiple: el texto de la caja es el label del elegido */
    private showChosenText() {
        const item = this.chosen[0];
        if (item !== undefined) {
            this.shownLabel = this.getLabel(item);
            this.setText(this.shownLabel);
        } else if (this.shownLabel !== null) {
            if (this.text === this.shownLabel) this.setText('');
            this.shownLabel = null;
        }
    }

    private setText(t: string) {
        this.text = t;
        if (this.input && this.input.value !== t) this.input.value = t;
        this.raise();
    }

    /** La etiqueta flotante (float) sube con foco o con texto */
    private raise() {
        if (!this.field) return;
        const focused = this.shadowRoot!.activeElement === this.input;
        this.field.classList.toggle('field-raised', focused || this.input.value !== '');
    }

    private renderTags() {
        if (!this.multiple) { this.tagsEl.replaceChildren(); return; }
        this.tagsEl.replaceChildren(...this.chosen.map((item, i) => {
            const tag = document.createElement('span');
            tag.className = 'search-tag';
            tag.setAttribute('part', 'tag');
            const text = document.createElement('span');
            text.textContent = this.getLabel(item);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.i = String(i);
            btn.innerHTML = ICONS.close;
            btn.setAttribute('aria-label', `${tr('Quitar', 'Remove')} ${this.getLabel(item)}`);
            tag.append(text, btn);
            return tag;
        }));
    }

    private updateClear() {
        const show = this.flag('clearable') && !this.isDisabled && (this.text !== '' || (!this.multiple && this.chosen.length > 0));
        this.clearBtn.hidden = !show;
    }

    private maxReached() {
        const max = Number(this.getAttribute('max-selected'));
        return this.multiple && this.hasAttribute('max-selected') && max >= 0 && this.chosen.length >= max;
    }

    /** Los resultados que se ven: filtrados por el texto y sin los ya elegidos (con multiple) */
    private computeShown(): SearchItem[] {
        if (this.maxReached()) return [];
        const picked = new Set(this.multiple ? this.chosen.map((c) => this.getValue(c)) : []);
        const text = this.text;
        // Si el texto es el del elegido (sin multiple), se ve toda la lista: no es una búsqueda
        const searching = text !== '' && text !== this.shownLabel;
        const q = normalize(text);
        const custom = this._filter;
        const matches = custom === false || this.flag('remote') ? null
            : custom ?? ((item: SearchItem) => normalize(this.getLabel(item)).includes(q));
        return this.all().filter((item) => !picked.has(this.getValue(item)) && (!matches || !searching || matches(item, text)));
    }

    /** Dibuja la lista y la abre o cierra según haya algo que mostrar */
    private refreshList() {
        if (!this.dropdown) return;
        this.shown = this.computeShown();
        const loading = this.flag('loading');
        const searching = this.text !== '' && this.text !== this.shownLabel;
        const empty = !loading && !this.shown.length && !this.maxReached() && searching && this.getAttribute('empty-text') !== '';
        const frag = document.createDocumentFragment();
        if (loading) {
            const row = document.createElement('div');
            row.className = 'options-loading';
            row.setAttribute('role', 'presentation');
            row.innerHTML = `<fs-spinner size="sm" color-scheme="${this.getAttribute('color-scheme') ?? 'primary'}"></fs-spinner>`;
            frag.append(row);
        }
        const chosen = new Set(this.multiple ? [] : this.chosen.map((c) => this.getValue(c)));
        this.shown.forEach((item, i) => {
            const row = document.createElement('div');
            row.className = 'options-opt options-single';
            row.id = `${this.listId}-${i}`;
            row.dataset.i = String(i);
            row.setAttribute('role', 'option');
            row.setAttribute('part', 'option');
            const on = chosen.has(this.getValue(item));
            row.setAttribute('aria-selected', String(on));
            const disabled = typeof item === 'object' && item !== null && !!item.disabled;
            if (disabled) row.setAttribute('aria-disabled', 'true');
            row.append(optionText(this.getLabel(item), typeof item === 'object' && item !== null ? item.description : undefined));
            if (on) {
                row.append(optionTick());
            }
            frag.append(row);
        });
        if (empty) frag.append(emptyRow(this));
        this.list.replaceChildren(frag);
        const open = this.wantOpen && !this.isDisabled && this.isConnected && (this.shown.length > 0 || loading || empty);
        const placement = this.menuPlacement();
        if (open) {
            this.dropdown.show(placement);
            this.dropdown.reposition(placement);
        } else this.dropdown.hide();
        this.field.classList.toggle('field-open', open);
        this.input.setAttribute('aria-expanded', String(open));
        this.setActive(open ? Math.min(this.active, this.shown.length - 1) : -1, false);
    }

    private isEnabled(i: number) {
        const item = this.shown[i];
        return item !== undefined && !(typeof item === 'object' && item !== null && item.disabled);
    }

    private move(dir: 1 | -1) {
        const n = this.shown.length;
        if (!n) return;
        let i = this.active;
        for (let s = 0; s < n; s++) {
            i = i + dir;
            if (i >= n) i = 0;
            if (i < 0) i = n - 1;
            if (this.isEnabled(i)) { this.setActive(i, true); return; }
        }
    }

    private onType() {
        const t = this.input.value;
        // Escribir deja sin elegido (sin multiple): el texto ya no es el del elegido
        if (!this.multiple && this.chosen.length) {
            this.chosen = [];
            this.shownLabel = null;
            this.text = t;
            this.commit(false);
        }
        this.text = t;
        this.dirty = true;
        this.wantOpen = true;
        this.active = -1;
        this.updateClear();
        this.refreshList();
        this.sync();
        this.scheduleSearch();
    }

    private scheduleSearch() {
        clearTimeout(this.timer);
        const ms = Math.max(0, Number(this.getAttribute('debounce') ?? 300) || 0);
        const text = this.text;
        this.timer = setTimeout(() => this.dispatchEvent(new CustomEvent('search', { bubbles: true, detail: { text } })), ms);
    }

    private onKey(e: KeyboardEvent) {
        if (e.isComposing) return;
        const open = this.dropdown.isOpen;
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                if (!open) { this.wantOpen = true; this.refreshList(); }
                this.move(1);
                break;
            case 'ArrowUp':
                e.preventDefault();
                if (!open) { this.wantOpen = true; this.refreshList(); }
                this.move(-1);
                break;
            case 'Enter':
                if (open && this.active >= 0) { e.preventDefault(); this.pick(this.shown[this.active]); }
                // Sin resultado marcado, Enter envía el formulario (como un <input>)
                else if (this.form && !open) submitForm(this.form);
                break;
            case 'Escape':
                // Abierta: la cierra. Cerrada: borra el texto (como un buscador nativo)
                if (open) { e.preventDefault(); e.stopPropagation(); this.wantOpen = false; this.refreshList(); }
                else if (this.text !== '' || (!this.multiple && this.chosen.length)) { e.preventDefault(); e.stopPropagation(); this.clearText(); }
                break;
            case 'Backspace':
                // Con multiple y el texto vacío, quita la última etiqueta
                if (this.multiple && this.text === '' && this.chosen.length) {
                    this.chosen = this.chosen.slice(0, -1);
                    this.commit();
                }
                break;
            case 'Tab':
                this.wantOpen = false;
                this.refreshList();
                break;
        }
    }

    /** Elige un resultado, como el usuario */
    private pick(item: SearchItem | undefined) {
        if (item === undefined || this.isDisabled) return;
        if (typeof item === 'object' && item !== null && item.disabled) return;
        if (this.multiple) {
            if (this.maxReached()) return;
            this.chosen = [...this.chosen, item];
            this.setText('');
            this.commit();
            this.active = -1;
            this.refreshList();
        } else {
            this.chosen = [item];
            this.shownLabel = this.getLabel(item);
            this.setText(this.shownLabel);
            this.wantOpen = false;
            this.commit();
        }
    }

    /** Borra el texto (y, sin multiple, lo elegido) */
    private clearText() {
        const had = !this.multiple && this.chosen.length > 0;
        this.setText('');
        this.dirty = true;
        if (had) { this.chosen = []; this.shownLabel = null; this.commit(); }
        else { this.updateClear(); this.refreshList(); this.sync(); }
        this.scheduleSearch();
    }

    /** Guarda lo elegido y avisa (change) */
    private commit(refresh = true) {
        this.dirty = true;
        this.renderTags();
        this.updateClear();
        if (refresh) this.refreshList();
        this.sync();
        this.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { value: this.value, item: this.multiple ? [...this.chosen] : this.chosen[0] ?? null } }));
    }

    /** Valor y validez para el formulario */
    private sync() { this.send(this.chosen.map((c) => this.getValue(c)), this.flag('free-text') && this.text ? this.text : null); }
    protected focusable() { return this.input; }

    /** Los resultados (objetos con labelKey / valueKey, o textos). Se suman a los hijos <fs-option> */
    get data(): SearchItem[] { return this._data ?? []; }
    set data(v: SearchItem[]) { this._data = Array.isArray(v) ? v : null; if (this.isConnected) { this.ensureRendered(); this.update(); } }

    /** Cómo se filtra con el texto: (item, text) => boolean, o false para no filtrar */
    get filter() { return this._filter; }
    set filter(fn: ((item: SearchItem, text: string) => boolean) | false | null) { this._filter = fn; if (this.isConnected) { this.ensureRendered(); this.refreshList(); } }

    /** El valor del elegido ('' si no hay), o con multiple un array de valores */
    get value(): string | string[] {
        const values = this.chosen.map((c) => this.getValue(c));
        return this.multiple ? values : values[0] ?? '';
    }
    /** Elige por valor (se busca en data / hijos) */
    set value(v: string | string[] | null) {
        this.ensureRendered();
        const wanted = v == null || v === '' ? [] : (Array.isArray(v) ? v : this.multiple ? String(v).split(',') : [v]).map((s) => String(s).trim());
        const all = this.all();
        this.chosen = wanted.map((w) => all.find((it) => this.getValue(it) === w)).filter((x): x is SearchItem => x !== undefined);
        this.applyChosen();
    }

    /** Lo elegido tal cual (el objeto de data); con multiple, un array */
    get items(): SearchItem | SearchItem[] | null { return this.multiple ? [...this.chosen] : this.chosen[0] ?? null; }
    set items(v: SearchItem | SearchItem[] | null) {
        this.ensureRendered();
        this.chosen = v == null ? [] : Array.isArray(v) ? v : [v];
        this.applyChosen();
    }

    private applyChosen() {
        this.dirty = true;
        if (!this.multiple) { this.chosen = this.chosen.slice(0, 1); this.showChosenText(); }
        this.renderTags();
        this.updateClear();
        this.refreshList();
        this.sync();
    }

    /** El texto escrito */
    get searchText() { return this.text; }
    set searchText(v: string) { this.ensureRendered(); this.setText(v ?? ''); this.updateClear(); this.refreshList(); this.sync(); }

    get loading() { return this.flag('loading'); }
    set loading(v: boolean) { this.setFlag('loading', v); }


    formResetCallback() {
        this.field.classList.remove('field-invalid');
        this.dirty = false;
        this.shownLabel = null;
        this.setText('');
        this.wantOpen = false;
        this.update();
    }
}

define('fs-search-input', FsSearchInput);

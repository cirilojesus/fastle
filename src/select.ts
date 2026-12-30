import { css, define, focusRing, tr, uid } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { ICONS, ListField, emptyRow, fieldSheet, optionText, optionTick, optionsSheet, readChildOptions, type SelectOption } from './utils/form-field';
import './button';
import { iconNode } from './utils/icons';
import { normalize } from './utils/helpers';

export type { SelectOption } from './utils/form-field';
export { FsOption } from './utils/form-field';

const selectSheet = createComponentSheet(css`
.field-control{cursor:pointer}
:host([disabled]) .field-control,:host(:disabled) .field-control{pointer-events:none}
.select-trigger{flex:1;min-width:0;align-self:stretch;display:flex;align-items:center;outline:none;font-size:var(--fs);color:inherit}
.field-value{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.field-value.field-ph{color:var(--fs-placeholder,var(--fs-text-subtle))}
.select-chev{display:inline-flex;color:var(--fs-text-muted);transition:transform var(--fs-duration)}
.select-chev svg{width:18px;height:18px}
.field.field-open .select-chev{transform:rotate(180deg)}
@media (prefers-reduced-motion:reduce){.select-chev{transition:none}}
.select-search{display:flex;align-items:center;gap:8px;margin:4px 4px 0;height:36px;padding:0 10px;border-radius:calc(var(--fs-radius) - 2px);
  background:var(--fs-surface-50);color:var(--fs-text-muted);border:1px solid transparent;transition:border-color var(--fs-duration),box-shadow var(--fs-duration)}
.select-search:focus-within{border-color:var(--c-100);${focusRing}}
.select-search svg{width:16px;height:16px;flex:none}
.select-search input{all:unset;flex:1;min-width:0;height:100%;font:inherit;font-size:var(--fs);color:var(--fs-text)}
.select-search input::placeholder{color:var(--fs-placeholder,var(--fs-text-subtle))}
.select-search[hidden],.select-foot[hidden]{display:none}
.select-foot{display:flex;gap:8px;padding:8px;border-top:1px solid var(--fs-border)}
.select-foot .select-done{flex:1}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    .field-control select { all: unset; box-sizing: border-box; flex: 1; min-width: 0; align-self: stretch; min-height: calc(var(--h) - 2px);
        padding-inline-end: 26px; font: inherit; font-size: var(--fs); line-height: calc(var(--h) - 2px); color: inherit; cursor: pointer; }
    .field-control select option { color: var(--fs-text); background: var(--fs-surface); }
    .field-control select:disabled { opacity: .55; cursor: not-allowed; }
    .field-control:has(> select)::after { content: ""; flex: none; width: 8px; height: 8px; margin-block: -4px 0; margin-inline: -26px 3px; border: solid var(--fs-text-muted);
        border-width: 0 2px 2px 0; transform: rotate(45deg); pointer-events: none; }
    .field-control select:has(> option[value=""]:checked) { color: var(--fs-placeholder,var(--fs-text-subtle)); }
    .field-control:has(> select ~ .field-clear)::after { order: -1; }
    /* Lista propia: <div class="field-control"><button class="select-trigger" popovertarget="lista">…</button></div>
       <div class="options-panel" popover id="lista"><label class="options-opt"><input type="radio" name="pais">España</label></div> */
    button.select-trigger { all: unset; box-sizing: border-box; flex: 1; min-width: 0; min-height: calc(var(--h) - 2px); display: flex; align-items: center; gap: 8px; font: inherit; font-size: var(--fs); cursor: pointer; }
    button.select-trigger > .field-value { flex: 1; }
    .select-chev > .yi, .select-search > .yi { font-size: 18px; }
    .field:has(> .options-panel:popover-open) .select-chev { transform: rotate(180deg); }
    .field:has(> .options-panel:popover-open) .field-control { border-color: var(--c-100); }
}
`);

/**
 * Selector desplegable: búsqueda, selección múltiple, grupos, descripción e icono
 * por opción y botón para borrar. Funciona dentro de un <form> como un <select>: envía su valor con el `name`
 * (con multiple, una entrada por cada valor elegido), valida `required` y se limpia con reset.
 *
 * Las opciones van como hijos (<fs-option>, <option>, <optgroup label="…">) y/o en la propiedad `options`
 * (primero las de `options`). Los valores siempre se leen como texto.
 * @attr label, placeholder, name, helper, error, required, disabled
 * @attr value - el valor elegido; con multiple, separados por comas ("a,b")
 * @attr multiple - elegir varias (el panel no se cierra al elegir y tiene botón de Aceptar)
 * @attr max-selected - con multiple: cuántas como máximo (las demás se desactivan al llegar)
 * @attr searchable - buscador encima de la lista (sin acentos ni mayúsculas, en el label y la descripción)
 * @attr search-placeholder, empty-text - textos del buscador y de "Sin resultados"
 * @attr clearable - botón × para borrar lo elegido (también con Supr / Retroceso)
 * @attr close-on-select - cerrar al elegir: por defecto sí (con multiple, no). close-on-select="false" para no cerrar
 * @attr invalid - borde de error sin mensaje
 * @attr variant - outline (por defecto), filled, underlined, rounded, unstyled (como fs-input)
 * @attr size - sm, md (por defecto), lg, xl
 * @attr float - etiqueta flotante: hace de placeholder y sube al borde al abrir o con valor
 * @attr color-scheme - color del borde con foco y de lo elegido (primary por defecto)
 * @attr icon - icono de youricons a la izquierda
 * @attr placement - bottom (por defecto) o top
 * @slot start, end - contenido dentro de la caja, a los lados
 * @csspart label, control, trigger, value, message, panel, search, listbox, option
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires change - al elegir (detail: { value, option }; con multiple, value y option son arrays)
 * @fires open, close - al abrir y cerrar el panel
 * @example
 * <fs-select label="País" name="pais" searchable clearable>
 *   <fs-option value="es" group="Europa">España</fs-option>
 *   <fs-option value="mx" group="América">México</fs-option>
 * </fs-select>
 */
export class FsSelect extends ListField {
    static delegatesFocus = true;
    static upgradeProps = ['value', 'options', 'disabled', 'renderValue'];
    static observedAttributes = ['label', 'placeholder', 'value', 'name', 'multiple', 'max-selected', 'searchable', 'search-placeholder',
        'empty-text', 'clearable', 'close-on-select', 'required', 'disabled', 'helper', 'error', 'invalid', 'variant', 'size',
        'color-scheme', 'icon', 'placement', 'float'];
    static sheets = [fieldSheet, optionsSheet, selectSheet];
    static parts = ['control', 'label', 'listbox', 'message', 'option', 'panel', 'search', 'trigger', 'value', 'icon'];
    static root = 'field';
    static variants = { variant: '', size: '', error: true, float: true };

    private trigger!: HTMLDivElement;
    private valueEl!: HTMLSpanElement;
    private searchBox!: HTMLDivElement;
    private searchInput!: HTMLInputElement;
    private foot!: HTMLDivElement;
    private clearAll!: HTMLElement;
    private done!: HTMLElement;
    private ids = { label: '', value: '', list: '', msg: '' };

    private _options: SelectOption[] | null = null;
    private _renderValue: ((selected: SelectOption[]) => string | Node) | null = null;
    /** Todas las opciones (las de `options` y las de los hijos) */
    private items: SelectOption[] = [];
    /** Las que se ven en el panel, en el orden en que se ven (agrupadas y filtradas) */
    private visible: SelectOption[] = [];
    /** Los valores elegidos (como texto) */
    private selected: string[] = [];
    /** Ya eligió algo (o se asignó value): el atributo value y los selected de los hijos dejan de mandar */
    private dirty = false;
    /** Valor puesto desde código antes de que existan sus opciones (Angular [value] con @for): se aplica cuando aparecen */
    private wanted: string[] | null = null;
    private query = '';
    private typed = '';
    private typedTimer: ReturnType<typeof setTimeout> | undefined;

    protected render() {
        const root = this.shadowRoot!;
        const id = uid('fs-select');
        this.ids = { label: `${id}-label`, value: `${id}-value`, list: `${id}-list`, msg: `${id}-msg` };
        const q = this.build(`<label class="field-label" part="label" id="${this.ids.label}"></label>`
            + `<div class="field-control" part="control"><span class="field-icon s"></span><slot name="start"></slot>`
            + `<div class="select-trigger" part="trigger" role="combobox" tabindex="0" aria-haspopup="listbox" aria-expanded="false"`
            + ` aria-controls="${this.ids.list}" aria-describedby="${this.ids.msg}"><span class="field-value" part="value" id="${this.ids.value}"></span></div>`
            + `<button type="button" class="field-clear" tabindex="-1" hidden>${ICONS.close}</button>`
            + `<slot name="end"></slot><span class="select-chev" aria-hidden="true">${ICONS.chevron}</span></div>`
            + `<div class="field-msg" part="message" id="${this.ids.msg}"></div>`
            + `<div class="options-panel" part="panel"><div class="options-inner">`
            + `<div class="select-search" hidden>${ICONS.search}<input type="text" part="search" autocomplete="off" spellcheck="false"`
            + ` role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="${this.ids.list}"></div>`
            + `<div class="options-list" part="listbox" role="listbox" id="${this.ids.list}"></div>`
            + `<div class="select-foot" hidden><fs-button class="clr" variant="ghost" size="sm"></fs-button><fs-button class="select-done" size="sm"></fs-button></div>`
            + `</div></div>`, () => this.close(false));
        this.trigger = q('.select-trigger');
        this.valueEl = q('.field-value');
        this.searchBox = q('.select-search');
        this.searchInput = q('.select-search input');
        this.foot = q('.select-foot');
        this.clearAll = q('.clr');
        this.done = q('.select-done');
        this.control.addEventListener('click', () => {
            if (this.isDisabled) return;
            if (this.dropdown.isOpen) this.close(true); else this.show();
        });
        this.labelEl.addEventListener('click', () => this.trigger.focus());
        this.clearBtn.addEventListener('click', (e) => { e.stopPropagation(); this.userClear(); this.trigger.focus(); });
        this.trigger.addEventListener('keydown', (e) => this.onKey(e, false));
        this.searchInput.addEventListener('keydown', (e) => this.onKey(e, true));
        this.searchInput.addEventListener('input', () => { this.query = this.searchInput.value; this.renderList(true); });
        // El foco se queda en la caja (o en el buscador): pulsar en el panel no lo roba
        this.panel.addEventListener('pointerdown', (e) => { if (e.target !== this.searchInput) e.preventDefault(); });
        this.list.addEventListener('click', (e) => {
            const opt = this.visible[this.rowAt(e)];
            if (opt) this.pick(opt);
        });
        this.clearAll.addEventListener('click', () => this.userClear());
        this.done.addEventListener('click', () => this.close(true));
        // Al salir del componente con Tab (o pulsando en otro sitio), se cierra
        root.addEventListener('focusout', (e) => {
            const to = (e as FocusEvent).relatedTarget as Node | null;
            if (to && (root.contains(to) || this.contains(to))) return;
            if (this.dropdown.isOpen && to) this.close(false);
        });
    }

    /** Lee las opciones y, si el usuario no eligió nada aún, lo elegido al empezar */
    private collect() {
        this.items = [...(this._options ?? []), ...readChildOptions(this)];
        if (!this.dirty) this.selected = this.defaults();
        const known = new Set(this.items.map((o) => String(o.value)));
        if (this.wanted) {
            this.selected = [...this.wanted];
            if (this.wanted.every((v) => known.has(v))) this.wanted = null;
        }
        // Solo valores que existen (y uno, si no es múltiple)
        this.selected = [...new Set(this.selected)].filter((v) => known.has(v));
        if (!this.multiple) this.selected = this.selected.slice(0, 1);
    }

    protected update() {
        const multiple = this.multiple;
        this.collect();

        const label = this.paintField();
        const error = this.getAttribute('error');
        this.syncStart();

        const t0 = this.trigger;
        if (label) { t0.setAttribute('aria-labelledby', `${this.ids.label} ${this.ids.value}`); t0.removeAttribute('aria-label'); }
        else { t0.removeAttribute('aria-labelledby'); t0.setAttribute('aria-label', this.getAttribute('placeholder') ?? tr('Elegir', 'Select')); }
        t0.setAttribute('aria-invalid', String(error !== null || this.flag('invalid')));
        t0.setAttribute('aria-required', String(this.flag('required')));
        t0.setAttribute('aria-disabled', String(this.isDisabled));
        t0.tabIndex = this.isDisabled ? -1 : 0;
        this.list.setAttribute('aria-multiselectable', String(multiple));
        this.list.setAttribute('aria-label', label || tr('Opciones', 'Options'));
        this.clearBtn.setAttribute('aria-label', tr('Limpiar', 'Clear'));
        this.searchInput.placeholder = this.getAttribute('search-placeholder') ?? tr('Buscar', 'Search');
        this.searchInput.setAttribute('aria-label', this.searchInput.placeholder);
        this.searchBox.hidden = !this.flag('searchable');
        this.clearAll.textContent = tr('Limpiar', 'Clear');
        if (this.isDisabled && this.dropdown.isOpen) this.close(false);

        this.showValue();
        if (this.dropdown.isOpen) this.renderList(false);
        this.sync();
    }

    /** Hay algo a la izquierda (icono o slot start): la etiqueta flotante en reposo empieza después */
    private syncStart() {
        const slot = this.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="start"]');
        this.field.classList.toggle('field-has-start', !!this.getAttribute('icon') || !!slot?.assignedNodes().length);
    }

    /** Lo elegido al empezar: el atributo value, o los hijos con selected */
    private defaults(): string[] {
        const attr = this.getAttribute('value');
        if (attr !== null) return this.multiple ? attr.split(',').map((s) => s.trim()).filter(Boolean) : (attr === '' ? [] : [attr]);
        return this.items.filter((o) => o.selected).map((o) => String(o.value));
    }

    private byValue(v: string) { return this.items.find((o) => String(o.value) === v); }

    /** El texto (o lo que devuelva renderValue) en la caja */
    private showValue() {
        const sel = this.selectedOptions;
        const has = sel.length > 0;
        this.valueEl.classList.toggle('field-ph', !has);
        if (has && this._renderValue) {
            const out = this._renderValue(sel);
            if (typeof out === 'string') this.valueEl.textContent = out; else this.valueEl.replaceChildren(out);
        } else {
            this.valueEl.textContent = has ? sel.map((o) => String(o.label)).join(', ') : (this.getAttribute('placeholder') ?? '');
        }
        this.clearBtn.hidden = !(this.flag('clearable') && has && !this.isDisabled);
        this.field.classList.toggle('field-raised', has || this.open);
        if (this.multiple) {
            this.foot.hidden = false;
            this.clearAll.hidden = !has;
            this.done.textContent = `${tr('Aceptar', 'Done')}${has ? ` (${sel.length})` : ''}`;
        } else this.foot.hidden = true;
    }

    /** Dibuja las opciones del panel (filtradas por la búsqueda y agrupadas) */
    private renderList(resetActive: boolean) {
        this.collect();
        const q = normalize(this.query.trim());
        const shown = q ? this.items.filter((o) => normalize(o.label).includes(q) || normalize(o.description).includes(q)) : this.items;
        const groups = [...new Set(shown.map((o) => o.group))];
        const multiple = this.multiple;
        const full = this.isFull();
        const chosen = new Set(this.selected);
        this.visible = [];
        const frag = document.createDocumentFragment();
        for (const g of groups) {
            let parent: Element | DocumentFragment = frag;
            if (g) {
                const box = document.createElement('div');
                box.setAttribute('role', 'group');
                const head = document.createElement('div');
                head.className = 'options-group';
                head.id = uid('fs-select-g');
                head.textContent = g;
                head.setAttribute('role', 'presentation');
                box.setAttribute('aria-labelledby', head.id);
                box.append(head);
                frag.append(box);
                parent = box;
            }
            for (const o of shown) {
                if (o.group !== g) continue;
                const i = this.visible.push(o) - 1;
                const on = chosen.has(String(o.value));
                const row = document.createElement('div');
                row.className = `options-opt ${multiple ? 'multi' : 'options-single'}`;
                row.id = `${this.ids.list}-${i}`;
                row.dataset.i = String(i);
                row.setAttribute('role', 'option');
                row.setAttribute('part', 'option');
                row.setAttribute('aria-selected', String(on));
                if (o.disabled || (full && !on)) row.setAttribute('aria-disabled', 'true');
                const icon = document.createElement('span');
                icon.className = 'options-oi';
                if (o.icon) icon.append(iconNode(o.icon, 18));
                row.append(icon, optionText(String(o.label), o.description));
                if (multiple) {
                    const box = document.createElement('span');
                    box.className = 'options-box';
                    box.innerHTML = ICONS.boxCheck;
                    row.append(box);
                } else if (on) {
                    row.append(optionTick());
                }
                parent.append(row);
            }
        }
        if (!this.visible.length) frag.append(emptyRow(this));
        this.list.replaceChildren(frag);
        if (resetActive) {
            const first = this.visible.findIndex((o) => chosen.has(String(o.value)) && this.enabled(o));
            this.setActive(first >= 0 ? first : this.next(-1, 1), true);
        } else this.setActive(Math.min(this.active, this.visible.length - 1), false);
        this.dropdown.reposition(this.menuPlacement());
    }

    private isFull() {
        const max = Number(this.getAttribute('max-selected'));
        return this.multiple && this.hasAttribute('max-selected') && max >= 0 && this.selected.length >= max;
    }

    private enabled(o: SelectOption) {
        if (o.disabled) return false;
        return !(this.isFull() && !this.selected.includes(String(o.value)));
    }

    /** La siguiente opción activa en una dirección (salta las desactivadas) */
    private next(from: number, dir: 1 | -1): number {
        const n = this.visible.length;
        for (let i = from + dir; i >= 0 && i < n; i += dir) if (this.enabled(this.visible[i])) return i;
        return from >= 0 && from < n && this.enabled(this.visible[from]) ? from : -1;
    }

    private onKey(e: KeyboardEvent, inSearch: boolean) {
        if (this.isDisabled || e.isComposing) return;
        const open = this.dropdown.isOpen;
        const k = e.key;
        if (!open) {
            if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { e.preventDefault(); this.show(); return; }
            if ((k === 'Delete' || k === 'Backspace') && this.flag('clearable') && this.selected.length) { e.preventDefault(); this.userClear(); return; }
            if (this.isPrintable(e)) {
                if (this.flag('searchable')) { e.preventDefault(); this.show(k); }
                else if (!this.multiple) { e.preventDefault(); this.typeAhead(k, true); }
            }
            return;
        }
        switch (k) {
            case 'ArrowDown': e.preventDefault(); this.setActive(this.next(this.active, 1), true); break;
            case 'ArrowUp': e.preventDefault(); if (e.altKey) this.close(true); else this.setActive(this.next(this.active, -1), true); break;
            case 'PageDown': e.preventDefault(); this.setActive(this.next(Math.min(this.active + 9, this.visible.length), -1), true); break;
            case 'PageUp': e.preventDefault(); this.setActive(this.next(Math.max(this.active - 9, -1), 1), true); break;
            case 'Home': if (!inSearch) { e.preventDefault(); this.setActive(this.next(-1, 1), true); } break;
            case 'End': if (!inSearch) { e.preventDefault(); this.setActive(this.next(this.visible.length, -1), true); } break;
            case 'Enter': e.preventDefault(); if (this.visible[this.active]) this.pick(this.visible[this.active]); break;
            case ' ': if (!inSearch) { e.preventDefault(); if (this.visible[this.active]) this.pick(this.visible[this.active]); } break;
            // Esc se queda aquí: no cierra también un diálogo que contenga el select
            case 'Escape': e.preventDefault(); e.stopPropagation(); this.close(true); break;
            case 'Tab': this.close(false); break;
            default: if (!inSearch && this.isPrintable(e)) { e.preventDefault(); this.typeAhead(k, false); }
        }
    }

    private isPrintable(e: KeyboardEvent) { return e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey; }

    /** Escribir letras salta a la opción que empieza así (cerrado, la elige; abierto, la marca) */
    private typeAhead(char: string, choose: boolean) {
        clearTimeout(this.typedTimer);
        this.typed += normalize(char);
        this.typedTimer = setTimeout(() => (this.typed = ''), 500);
        const list = choose ? this.items : this.visible;
        const start = choose ? list.findIndex((o) => String(o.value) === this.selected[0]) : this.active;
        const n = list.length;
        // Con una letra se busca desde la siguiente (pulsar "a" varias veces recorre las que empiezan por a);
        // con varias, desde la actual
        const offset = this.typed.length > 1 ? 0 : 1;
        for (let s = 0; s < n; s++) {
            const i = (start + offset + s + n) % n;
            const o = list[i];
            if (o && this.enabled(o) && normalize(o.label).startsWith(this.typed)) {
                if (choose) this.pick(o); else this.setActive(i, true);
                return;
            }
        }
    }

    /** Elegir (o, con multiple, marcar / desmarcar) una opción, como el usuario */
    private pick(o: SelectOption) {
        if (!this.enabled(o)) return;
        this.wanted = null;
        const v = String(o.value);
        if (this.multiple) this.selected = this.selected.includes(v) ? this.selected.filter((x) => x !== v) : [...this.selected, v];
        else this.selected = [v];
        this.commit();
        const cos = this.getAttribute('close-on-select');
        const closeOnSelect = cos === null ? !this.multiple : cos !== 'false';
        if (closeOnSelect) this.close(true);
    }

    private userClear() {
        if (!this.selected.length) return;
        this.wanted = null;
        this.selected = [];
        this.commit();
    }

    /** Guarda lo elegido por el usuario y avisa */
    private commit() {
        this.dirty = true;
        this.showValue();
        if (this.dropdown.isOpen) this.renderList(false);
        this.sync();
        this.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { value: this.value, option: this.multiple ? this.selectedOptions : this.selectedOptions[0] ?? null } }));
    }

    /** Valor y validez para el formulario */
    private sync() { this.send(this.selected); }
    protected focusable() { return this.flag('searchable') ? this.searchInput : this.trigger; }
    protected anchor() { return this.trigger; }

    /** Abre el panel. `text`: empieza a buscar con ese texto */
    show(text?: string) {
        this.ensureRendered();
        if (this.isDisabled || this.dropdown.isOpen || !this.isConnected) return;
        this.query = text ?? '';
        this.searchInput.value = this.query;
        this.field.classList.add('field-open', 'field-raised');
        this.trigger.setAttribute('aria-expanded', 'true');
        this.dropdown.show(this.menuPlacement());
        this.renderList(true);
        if (this.flag('searchable')) this.searchInput.focus();
        this.emit('open');
    }

    /** Cierra el panel. `focus`: devuelve el foco a la caja */
    close(focus = false) {
        if (!this.dropdown?.isOpen) return;
        this.dropdown.hide();
        this.field.classList.remove('field-open');
        this.field.classList.toggle('field-raised', this.selected.length > 0);
        this.trigger.setAttribute('aria-expanded', 'false');
        this.trigger.removeAttribute('aria-activedescendant');
        this.searchInput.removeAttribute('aria-activedescendant');
        this.query = '';
        this.searchInput.value = '';
        if (focus) this.trigger.focus();
        this.emit('close');
    }

    /** Abre o cierra */
    toggle() { if (this.open) this.close(true); else this.show(); }

    /** Borra lo elegido (lanza change) */
    clear() { this.ensureRendered(); this.userClear(); }

    /** El panel está abierto */
    get open() { return !!this.dropdown?.isOpen; }

    /** Las opciones como array (se suman a las de los hijos) */
    get options(): SelectOption[] { return this._options ?? []; }
    set options(v: SelectOption[]) { this._options = Array.isArray(v) ? v : null; if (this.shadowRoot && this.isConnected) this.update(); }

    /** Lo que se muestra en la caja. Por defecto los labels separados por comas */
    get renderValue() { return this._renderValue; }
    set renderValue(fn: ((selected: SelectOption[]) => string | Node) | null) { this._renderValue = fn; if (this.isConnected) { this.ensureRendered(); this.showValue(); } }

    /** El valor: texto ('' si no hay), o con multiple un array de textos */
    get value(): string | string[] {
        if (this.isConnected) this.collect();
        return this.multiple ? [...this.selected] : (this.selected[0] ?? '');
    }
    set value(v: string | number | (string | number)[] | null) {
        this.dirty = true;
        const arr = v == null || v === '' ? [] : Array.isArray(v) ? v : this.multiple ? String(v).split(',') : [v];
        this.selected = arr.map((x) => String(x).trim()).filter((x) => x !== '');
        this.wanted = [...this.selected];
        if (this.isConnected) { this.ensureRendered(); this.update(); }
    }

    /** Las opciones elegidas (con su label, descripción…) */
    get selectedOptions(): SelectOption[] {
        if (this.isConnected) this.collect();
        return this.selected.map((v) => this.byValue(v)).filter((o): o is SelectOption => !!o);
    }



    formResetCallback() {
        this.field.classList.remove('field-invalid');
        this.dirty = false;
        this.wanted = null;
        this.close(false);
        this.update();
    }
}

define('fs-select', FsSelect);

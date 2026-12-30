import { say } from './i18n';
import { FastleElement, applyScheme, css, define, focusRing, tr, uid } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg } from './utils/icons';
import type { ListStore } from './async-list';
import './button';
import './input';
import './switch';
import './checkbox';
import './select';
import './search-input';
import './date-picker';
import './radio';
import { normalize } from './utils/helpers';

/* ---------------- Tipos ---------------- */

export type FilterOption = { label: string; value: string | number };

export type FilterFieldType = 'text' | 'select' | 'autocomplete' | 'date' | 'dateRange' | 'switch' | 'checkbox' | 'radio';

export type FilterField<R = any> = {
    /** Nombre del filtro (la clave en los valores) */
    name: string;
    /** Por defecto 'text' */
    type?: FilterFieldType;
    label?: string;
    placeholder?: string;
    /** Opciones de select, autocomplete y radio */
    options?: FilterOption[];
    defaultValue?: unknown;
    /** Ancho: 'full' (por defecto) o 'half' (dos por fila) */
    width?: 'full' | 'half';
    /** Cómo se muestra su valor en el chip de filtros activos */
    formatChip?: (value: any) => string;
    /**
     * Atributos o propiedades extra para el control (fs-input, <select>, <input type="date">…). Con
     * autocomplete, { multiple: true } permite elegir varias opciones
     */
    props?: Record<string, any>;
    /** filterData (datos locales): en qué campos de la fila busca. Por defecto el de su mismo nombre */
    searchIn?: (keyof R | string)[];
    /** filterData: cómo se compara a tu manera (fila, valor del filtro) => si pasa */
    match?: (row: R, value: any) => boolean;
    /** filterData en fechas: 'from' (>=, por defecto), 'to' (<=) o 'equal' */
    compare?: 'from' | 'to' | 'equal';
};

export type FilterValues = Record<string, any>;

/* ---------------- Utilidades (también públicas) ---------------- */

const isEmptyValue = (v: unknown) =>
    v === undefined || v === null || v === '' || v === false
    || (Array.isArray(v) && v.length === 0)
    || (typeof v === 'object' && !Array.isArray(v) && v !== null && 'start' in (v as any) && !(v as any).start && !(v as any).end);

const isMultiple = (f: FilterField) => f.type === 'autocomplete' && !!f.props?.multiple;

/** El vacío de cada tipo (lo que tiene un campo sin filtro) */
const emptyOf = (f: FilterField) => (f.type === 'switch' || f.type === 'checkbox' ? false : isMultiple(f) ? [] : null);

/** El valor tal y como se le pasa a la API (una opción { label, value } se queda en su value) */
const outValue = (_field: FilterField, v: any) => (Array.isArray(v) ? v.map(o => o?.value ?? o) : v && typeof v === 'object' && 'value' in v ? v.value : v);

/** Los filtros activos (sin vacíos, null ni false) de estos campos, listos para la API */
export const cleanFilters = (fields: FilterField[], values: FilterValues): FilterValues => Object.fromEntries(
    fields.filter(f => !isEmptyValue(values?.[f.name])).map(f => [f.name, outValue(f, values[f.name])]),
);

/** Cuántos filtros hay activos (para un "Filtros (2)" en tu botón) */
export const filterCount = (fields: FilterField[], values: FilterValues) => fields.filter(f => !isEmptyValue(values?.[f.name])).length;

const lang = () => (typeof document !== 'undefined' && document.documentElement.lang) || undefined;

/** "2025-03-14" → 14/3/2025 (con el idioma de la página; la fecha se lee como local, sin desfase de zona) */
const dateText = (iso: unknown) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
    const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(String(iso));
    return isNaN(d.getTime()) ? String(iso) : new Intl.DateTimeFormat(lang()).format(d);
};

/** El texto del chip de un filtro activo */
const chipText = (field: FilterField, v: any): string => {
    if (field.formatChip) return field.formatChip(v);
    const label = field.label ?? field.name;
    const option = (val: any) => field.options?.find(o => o.value == (val?.value ?? val))?.label ?? String(val?.label ?? val);
    switch (field.type) {
        case 'switch': case 'checkbox': return label;
        case 'select': case 'radio': return `${label}: ${option(v)}`;
        case 'autocomplete': return `${label}: ${Array.isArray(v) ? v.map(option).join(', ') : option(v)}`;
        case 'date': return `${label}: ${dateText(v)}`;
        case 'dateRange': return `${label}: ${v.start ? dateText(v.start) : '…'} – ${v.end ? dateText(v.end) : '…'}`;
        // Texto sin label (p. ej. la búsqueda): solo lo escrito
        default: return field.label ? `${label}: ${v}` : `“${v}”`;
    }
};

const day = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v ?? '')).slice(0, 10);

/**
 * Filtra datos locales (p. ej. las filas de un fs-table) con los valores de un fs-filter y sus campos. Texto: contiene
 * (sin mayúsculas ni acentos, en searchIn); select / radio / autocomplete: igual (o está entre los elegidos);
 * switch / checkbox: verdadero; fecha: desde (compare 'to' para hasta); rango: entre. match lo cambia por campo
 * @example filtro.addEventListener('change', e => tabla.data = filterData(productos, e.detail.values, CAMPOS));
 */
export function filterData<R>(rows: R[], values: FilterValues, fields: FilterField<R>[]): R[] {
    const active = fields.filter(f => !isEmptyValue(values?.[f.name]));
    if (!active.length) return rows;
    return rows.filter(row => active.every(f => {
        const raw = values[f.name];
        if (f.match) return f.match(row, outValue(f, raw));
        const keys = (f.searchIn?.length ? f.searchIn : [f.name]) as string[];
        const cell = (row as any)?.[keys[0]];
        switch (f.type ?? 'text') {
            case 'text': { const q = normalize(raw); return keys.some(k => normalize((row as any)?.[k]).includes(q)); }
            case 'select': case 'radio': return cell == raw;
            case 'autocomplete': { const v = outValue(f, raw); return Array.isArray(v) ? v.some(x => x == cell) : cell == v; }
            case 'switch': case 'checkbox': return !!cell;
            case 'date': { const a = day(cell), b = day(raw); return f.compare === 'to' ? a <= b : f.compare === 'equal' ? a === b : a >= b; }
            case 'dateRange': { const a = day(cell); return (!raw.start || a >= day(raw.start)) && (!raw.end || a <= day(raw.end)); }
            default: return true;
        }
    }));
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const ICON_X = () => iconSvg('x', 14);
const ICON_SEARCH = () => iconSvg('search', 16);

/** Pone en un control los atributos / propiedades de field.props */
function applyProps(el: HTMLElement, props: Record<string, any> | undefined) {
    if (!props) return;
    for (const [k, v] of Object.entries(props)) {
        if (k === 'multiple') continue;
        const attr = k.replace(/[A-Z]/g, m => `-${m.toLowerCase()}`);
        if (v === true) el.setAttribute(attr, '');
        else if (v === false || v == null) el.removeAttribute(attr);
        else if (typeof v === 'string' || typeof v === 'number') el.setAttribute(attr, String(v));
        else (el as any)[k] = v;
    }
}

/* ---------------- fs-filter-chips ---------------- */

const chipSheet = createComponentSheet(css`
.filter-chips{display:flex;flex-wrap:wrap;gap:6px}
.filter-chips:empty{display:none}
.filter-chip{display:inline-flex;align-items:center;gap:4px;max-width:260px;padding:4px 4px 4px 10px;border-radius:var(--fs-radius-full);
  background:var(--fs-surface-50);color:var(--fs-text);font-size:12px;line-height:1.4}
.filter-chip .filter-t{max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.filter-chip button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;flex:none;
  border-radius:50%;color:var(--fs-gray-100, var(--fs-text-muted));cursor:pointer;transition:background-color var(--fs-duration),box-shadow var(--fs-duration)}
.filter-chip button:hover{background:color-mix(in srgb,var(--fs-text) 10%,transparent);color:var(--fs-text)}
.filter-chip button:focus-visible{${focusRing}}
.filter-chip.filter-all{background:transparent;border:1px dashed var(--fs-border);color:var(--fs-text-muted)}
`);

type Chip = { text: string; label: string; remove: () => void; all?: boolean };

/** Pinta chips en `box` (cada uno con su ×); si el foco estaba en uno que desaparece, pasa al primero que quede */
function paintChipList(box: HTMLElement, chips: Chip[]) {
    const focused = (box.getRootNode() as ShadowRoot).activeElement as HTMLElement | null;
    const hadFocus = !!focused && box.contains(focused);
    box.replaceChildren();
    for (const ch of chips) {
        const c = document.createElement('span');
        c.className = `filter-chip${ch.all ? ' filter-all' : ''}`;
        c.setAttribute('role', 'listitem');
        c.setAttribute('part', 'chip');
        const t = document.createElement('span');
        t.className = 'filter-t';
        t.textContent = ch.text;
        t.title = ch.text;
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', ch.label);
        b.innerHTML = ICON_X();
        b.addEventListener('click', ch.remove);
        c.append(t, b);
        box.append(c);
    }
    if (hadFocus) box.querySelector<HTMLButtonElement>('button')?.focus();
}

/** Los chips de los filtros activos; onRemove recibe los nombres que se quitan */
function activeChips(fields: FilterField[], values: FilterValues, showClearAll: boolean, onRemove: (names: string[]) => void): Chip[] {
    const active = fields.filter(f => !isEmptyValue(values?.[f.name]));
    const chips: Chip[] = active.map(f => ({
        text: chipText(f, values[f.name]),
        label: `${tr('Quitar filtro', 'Remove filter')}: ${f.label ?? f.name}`,
        remove: () => onRemove([f.name]),
    }));
    if (showClearAll && active.length > 1) {
        const all = tr('Limpiar filtros', 'Clear filters');
        chips.push({ text: all, label: all, remove: () => onRemove(active.map(f => f.name)), all: true });
    }
    return chips;
}

const filterChipsSheet = createComponentSheet(css`:host{display:block}:host(:not([data-active])){display:none}`);

/**
 * Los filtros activos como chips (cada uno se quita con su ×). Va donde se quiera: p. ej. fuera del modal de filtros.
 * @attr show-clear-all - un chip más al final para quitar todos
 * @csspart chips, chip
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires change - detail: { values } (los valores sin el filtro quitado; con store se quita solo)
 * @example chips.fields = CAMPOS; chips.store = pedidos;
 */
export class FsFilterChips extends FastleElement {
    static upgradeProps = ['fields', 'value', 'store'];
    static observedAttributes = ['show-clear-all'];
    static sheets = [chipSheet, filterChipsSheet];
    static parts = ['actions', 'base', 'chip', 'chips', 'control', 'field', 'icon'];
    private box!: HTMLDivElement;
    private _fields: FilterField[] = [];
    private _value: FilterValues = {};
    private _store: ListStore<any, any> | null = null;
    private unsubscribe: (() => void) | null = null;

    get fields() { return this._fields; }
    set fields(v: FilterField[]) { this._fields = Array.isArray(v) ? v : []; this.refresh(); }
    /** Los valores (los de un fs-filter) */
    get value() { return this._store ? this._store.getState().params : this._value; }
    set value(v: FilterValues) { this._value = v ?? {}; this.refresh(); }
    /** Un ListStore: muestra sus params y al quitar un chip lo quita de sus params */
    get store() { return this._store; }
    set store(s: ListStore<any, any> | null) {
        this.unsubscribe?.();
        this.unsubscribe = null;
        this._store = s;
        if (s && this.isConnected) this.unsubscribe = s.subscribe(() => this.refresh());
        this.refresh();
    }

    protected render() {
        this.box = document.createElement('div');
        this.box.className = 'filter-chips';
        this.box.setAttribute('part', 'chips');
        this.box.setAttribute('role', 'list');
        say(this.box, 'aria-label', 'Filtros activos', 'Active filters');
        this.shadowRoot!.append(this.box);
    }

    connectedCallback() {
        super.connectedCallback();
        if (this._store && !this.unsubscribe) this.unsubscribe = this._store.subscribe(() => this.refresh());
    }
    disconnectedCallback() { this.unsubscribe?.(); this.unsubscribe = null; }

    protected update() { this.refresh(); }

    private refresh() {
        if (!this.box) return;
        const values = this.value;
        this.toggleAttribute('data-active', filterCount(this._fields, values) > 0);
        paintChipList(this.box, activeChips(this._fields, values, this.hasAttribute('show-clear-all'), (names) => {
            const next = { ...values };
            names.forEach(n => delete next[n]);
            if (this._store) this._store.setParams(Object.fromEntries(names.map(n => [n, undefined])));
            else this._value = next;
            this.emit('change', { values: cleanFilters(this._fields, next) });
            this.refresh();
        }));
    }
}

/* ---------------- fs-filter ---------------- */

type FieldUi = { field: FilterField; root: HTMLElement; write: (v: any) => void };

const filterSheet = createComponentSheet(css`
:host{display:block;color:var(--fs-text)}
.filter-base{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}
.filter-f{flex:1 1 100%;min-width:0}
.filter-f.filter-half{flex-basis:calc(50% - 5px);min-width:180px}
.filter-f > *{display:block;width:100%}
.filter-actions{flex:1 1 100%;display:flex;gap:8px}
.filter-actions fs-button{flex:1}
.filter-actions:empty{display:none}
.filter-chips{flex:1 1 100%}
:where(:host) [hidden]{display:none!important}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <form class="filter"> <label class="filter-option"><input type="checkbox" name="estado" value="pagado">Pagado</label> … </form> */
    .filter { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
    .filter > .field { flex: 1 1 180px; }
    .filter-options { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; border: 0; flex: 1 1 100%; }
    .filter-option { padding: 5px 12px; border: 1px solid var(--fs-border); border-radius: 999px; font-size: 13px; color: var(--fs-text-muted); cursor: pointer; }
    .filter-option input { position: absolute; opacity: 0; pointer-events: none; }
    .filter-option:hover { background: var(--fs-surface-50); }
    .filter-option:has(:checked) { border-color: var(--fs-primary-100); background: color-mix(in srgb, var(--fs-primary-100) 12%, transparent); color: var(--fs-text); font-weight: 600; }
    .filter-option:has(:focus-visible) { outline: 2px solid var(--fs-primary-100); outline-offset: 2px; }
}
`);

/**
 * Campos de filtro: texto, select, autocompletar, fecha, rango de fechas,
 * interruptor, casilla y radio. Avisa con los valores ya limpios (sin vacíos) o escribe directamente en los params
 * de un ListStore. Es solo el contenido: va donde se quiera (en la página, en un fs-collapse, en un modal).
 * Los campos van por propiedad: `filtro.fields = [{ name: 'q', placeholder: 'Buscar…' }, …]`.
 * @attr mode - live (por defecto): avisa al cambiar. apply: avisa al pulsar "Aplicar"
 * @attr debounce - espera tras dejar de escribir en los campos de texto (ms). Por defecto 400
 * @attr show-chips - chips con los filtros activos debajo (también existe <fs-filter-chips> para ponerlos en otra parte)
 * @attr show-clear - botón "Limpiar filtros": por defecto si hay más de un campo; show-clear="false" lo quita
 * @attr clear-text, apply-text - textos de los botones
 * @attr size - tamaño de los controles: sm, md (por defecto), lg
 * @attr color-scheme - color del foco, las casillas y los botones (primary por defecto)
 * @csspart base, field, control (el fs-input / fs-select / fs-date-picker… de cada campo), actions, chips, chip
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires change - detail: { values, all } (values: limpios, listos para la API; all: todos, también los vacíos)
 * @fires apply - detail: { values } al pulsar "Aplicar" (mode="apply"), p. ej. para cerrar el modal
 * @example
 * <fs-filter show-chips></fs-filter>
 * filtro.fields = [{ name: 'q', placeholder: 'Buscar…' }, { name: 'estado', type: 'select', label: 'Estado', options }];
 * filtro.addEventListener('change', e => tabla.data = filterData(pedidos, e.detail.values, filtro.fields));
 */
export class FsFilter extends FastleElement {
    /** filterData como método estático (lo usa el modo con clases: data-fs-filter con data-fs-target) */
    static filterData = filterData;
    static upgradeProps = ['fields', 'value', 'store'];
    static observedAttributes = ['mode', 'debounce', 'show-chips', 'show-clear', 'clear-text', 'apply-text', 'size', 'color-scheme'];
    static sheets = [chipSheet, filterSheet];
    static parts = ['actions', 'base', 'chip', 'chips', 'control', 'field', 'icon'];

    private base!: HTMLDivElement;
    private actions!: HTMLDivElement;
    private chipsBox!: HTMLDivElement;
    private _fields: FilterField[] = [];
    private values: FilterValues = {};
    /** Lo último aplicado (los chips muestran esto) */
    private applied: FilterValues = {};
    private ui = new Map<string, FieldUi>();
    private _store: ListStore<any, any> | null = null;
    private unsubscribe: (() => void) | null = null;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private pendingValue: FilterValues | null = null;

    /** Los campos */
    get fields() { return this._fields; }
    set fields(v: FilterField[]) {
        this._fields = Array.isArray(v) ? v : [];
        // Lo que tiene cada campo al empezar: lo que ya haya (value / params del store) o su defaultValue
        const source = this._store ? this._store.getState().params : this.pendingValue ?? this.values;
        this.values = Object.fromEntries(this._fields.map(f => [f.name, this.initialOf(f, source)]));
        this.applied = { ...this.values };
        this.build();
    }

    /** Todos los valores de ahora (también los vacíos). Al asignarlo se cargan sin avisar */
    get value(): FilterValues { return { ...this.values }; }
    set value(v: FilterValues) {
        this.pendingValue = v ?? {};
        this.load(this.pendingValue);
    }

    /**
     * Escribe directamente en los params de un ListStore (y vuelve a cargar). Solo toca sus campos: puede haber
     * varios fs-filter sobre el mismo store (p. ej. la búsqueda en la página y el resto en un modal)
     */
    get store() { return this._store; }
    set store(s: ListStore<any, any> | null) {
        this.unsubscribe?.();
        this.unsubscribe = null;
        this._store = s;
        if (s) {
            if (this.isConnected) this.unsubscribe = s.subscribe(() => this.fromStore());
            this.load(s.getState().params);
        }
    }

    private initialOf(f: FilterField, source: FilterValues | undefined) {
        const v = source?.[f.name];
        if (v === undefined || v === null) return f.defaultValue ?? emptyOf(f);
        return v;
    }

    /** Carga valores desde fuera sin volver a avisar */
    private load(source: FilterValues) {
        if (same(cleanFilters(this._fields, this.values), cleanFilters(this._fields, source))) return;
        clearTimeout(this.timer);
        this.values = Object.fromEntries(this._fields.map(f => [f.name, this.initialOf(f, source)]));
        this.applied = { ...this.values };
        this.writeAll();
    }

    private fromStore() { if (this._store) this.load(this._store.getState().params); }

    /* ----- Acciones ----- */

    /** Vacía todos los filtros (y avisa) */
    clear() { this.clearFields(this._fields.map(f => f.name)); }
    /** Avisa con lo que hay (mode="apply") y lanza apply */
    apply() {
        clearTimeout(this.timer);
        const values = this.emitChange();
        this.emit('apply', { values });
        return values;
    }
    /** Los valores limpios de ahora */
    getValues() { return cleanFilters(this._fields, this.values); }

    private clearFields(names: string[]) {
        clearTimeout(this.timer);
        for (const f of this._fields) if (names.includes(f.name)) this.values[f.name] = emptyOf(f);
        this.writeAll();
        this.emitChange();
    }

    private emitChange(): FilterValues {
        const all = { ...this.values };
        this.applied = all;
        const clean = cleanFilters(this._fields, all);
        // Con store: solo sus campos (los vacíos se quitan de los params; los de otros fs-filter se quedan)
        this._store?.setParams(Object.fromEntries(this._fields.map(f => [f.name, clean[f.name]])));
        this.paintChips();
        this.emit('change', { values: clean, all });
        return clean;
    }

    /** Un campo cambió (desde su control) */
    private set(name: string, v: any, typing = false) {
        if (same(this.values[name], v)) return;
        this.values[name] = v;
        if (this.getAttribute('mode') === 'apply') return;
        clearTimeout(this.timer);
        const ms = this.hasAttribute('debounce') ? Number(this.getAttribute('debounce')) || 0 : 400;
        if (typing && ms > 0) this.timer = setTimeout(() => this.emitChange(), ms);
        else this.emitChange();
    }

    /* ----- Ciclo de vida ----- */

    protected render() {
        this.base = document.createElement('div');
        this.base.className = 'filter-base';
        this.base.setAttribute('part', 'base');
        this.actions = document.createElement('div');
        this.actions.className = 'filter-actions';
        this.actions.setAttribute('part', 'actions');
        this.chipsBox = document.createElement('div');
        this.chipsBox.className = 'filter-chips';
        this.chipsBox.setAttribute('part', 'chips');
        this.chipsBox.setAttribute('role', 'list');
        say(this.chipsBox, 'aria-label', 'Filtros activos', 'Active filters');
        this.shadowRoot!.append(this.base);
        this.build();
    }

    connectedCallback() {
        super.connectedCallback();
        if (this._store && !this.unsubscribe) { this.unsubscribe = this._store.subscribe(() => this.fromStore()); this.fromStore(); }
    }
    disconnectedCallback() {
        this.unsubscribe?.();
        this.unsubscribe = null;
        clearTimeout(this.timer);
    }

    protected update() {
        applyScheme(this.base, this.getAttribute('color-scheme'));
        const size = this.getAttribute('size') ?? 'md';
        for (const el of this.base.querySelectorAll('fs-input,fs-select,fs-search-input,fs-date-picker,fs-radio-group,fs-switch,fs-checkbox')) el.setAttribute('size', size);
        this.paintActions();
        this.paintChips();
    }

    refreshTexts() { this.build(); }

    /** Crea los controles (una vez por cada `fields`) */
    private build() {
        if (!this.base) return;
        this.ui.clear();
        this.base.replaceChildren();
        for (const f of this._fields) {
            const ui = this.field(f);
            this.ui.set(f.name, ui);
            this.base.append(ui.root);
        }
        this.base.append(this.actions, this.chipsBox);
        this.writeAll();
        this.update();
    }

    private writeAll() {
        for (const [name, ui] of this.ui) ui.write(this.values[name]);
        this.paintChips();
    }

    private paintActions() {
        if (!this.actions) return;
        const showAttr = this.getAttribute('show-clear');
        const showClear = showAttr === null ? this._fields.length > 1 : showAttr !== 'false';
        const apply = this.getAttribute('mode') === 'apply';
        this.actions.replaceChildren();
        const scheme = this.getAttribute('color-scheme');
        const button = (text: string, variant: string, onClick: () => void) => {
            const b = document.createElement('fs-button');
            b.setAttribute('size', 'sm');
            b.setAttribute('variant', variant);
            if (scheme) b.setAttribute('color-scheme', scheme);
            b.textContent = text;
            b.addEventListener('click', onClick);
            this.actions.append(b);
        };
        if (showClear) button(this.getAttribute('clear-text') ?? tr('Limpiar filtros', 'Clear filters'), 'outline', () => this.clear());
        if (apply) button(this.getAttribute('apply-text') ?? tr('Aplicar', 'Apply'), 'solid', () => this.apply());
    }

    private paintChips() {
        if (!this.chipsBox) return;
        const show = this.hasAttribute('show-chips');
        this.chipsBox.hidden = !show;
        if (!show) return;
        // Quitar un chip vacía ese campo (y avisa)
        paintChipList(this.chipsBox, activeChips(this._fields, this.applied, false, (names) => this.clearFields(names)));
    }

    /* ----- Un campo ----- */

    private field(f: FilterField): FieldUi {
        const type = f.type ?? 'text';
        const root = document.createElement('div');
        root.className = `filter-f${f.width === 'half' ? ' filter-half' : ''}`;
        root.setAttribute('part', 'field');
        root.dataset.name = f.name;
        // Sin placeholder: el label en los de texto y "Selecciona" en los de elegir
        const placeholder = f.placeholder ?? (type === 'text' ? f.label : ['select', 'date', 'dateRange', 'autocomplete'].includes(type) ? tr('Selecciona', 'Select') : undefined);
        /** Un control de Fastle con label, placeholder, size y color-scheme */
        const control = <E extends HTMLElement>(tag: string): E => {
            const el = document.createElement(tag) as E;
            el.setAttribute('part', 'control');
            if (f.label) el.setAttribute('label', f.label);
            if (placeholder) el.setAttribute('placeholder', placeholder);
            const scheme = this.getAttribute('color-scheme');
            if (scheme) el.setAttribute('color-scheme', scheme);
            el.setAttribute('size', this.getAttribute('size') ?? 'md');
            return el;
        };
        const options = f.options ?? [];
        /** La posición de la opción con ese valor (los controles trabajan con texto; así se conserva el tipo del value) */
        const indexOf = (v: any) => (v == null ? -1 : options.findIndex(o => o.value == (v?.value ?? v)));
        // Los controles de Fastle lanzan su change dentro de esta sombra: no sale del fs-filter (sale el nuestro)
        const listen = (el: HTMLElement, fn: () => void) => el.addEventListener('change', (e) => { e.stopPropagation(); fn(); });

        switch (type) {
            case 'select': {
                const el = control<HTMLElement & { value: string; options: unknown[] }>('fs-select');
                el.options = options.map((o, i) => ({ label: o.label, value: String(i) }));
                applyProps(el, f.props);
                listen(el, () => this.set(f.name, el.value === '' ? null : options[Number(el.value)]?.value ?? null));
                root.append(el);
                return { field: f, root, write: (v) => { const i = indexOf(v); el.value = i < 0 ? '' : String(i); } };
            }
            case 'autocomplete': {
                // fs-search-input: se escribe y se elige una opción (con multiple, las elegidas como etiquetas debajo)
                const multiple = isMultiple(f);
                const el = control<HTMLElement & { data: unknown[]; items: any }>('fs-search-input');
                if (multiple) el.setAttribute('multiple', '');
                el.data = options;
                applyProps(el, f.props);
                listen(el, () => {
                    const items = el.items;
                    this.set(f.name, multiple ? (items as FilterOption[]).map(o => o.value) : (items as FilterOption | null)?.value ?? null);
                });
                root.append(el);
                return {
                    field: f, root, write: (v) => {
                        const list = (Array.isArray(v) ? v : v == null ? [] : [v]).map(x => options[indexOf(x)]).filter(Boolean);
                        el.items = multiple ? list : list[0] ?? null;
                    },
                };
            }
            case 'date':
            case 'dateRange': {
                // fs-date-picker: calendario o rango
                const el = control<HTMLElement & { value: any }>('fs-date-picker');
                if (type === 'dateRange') el.setAttribute('type', 'date-range');
                applyProps(el, f.props);
                listen(el, () => {
                    const raw = String(el.value ?? '');
                    if (type === 'date') return this.set(f.name, raw || null);
                    const [start, end] = raw.split('/');
                    this.set(f.name, start || end ? { start: start || null, end: end || null } : null);
                });
                root.append(el);
                return {
                    field: f, root, write: (v) => {
                        if (type === 'date') el.value = v ? day(v) : '';
                        else el.value = v?.start || v?.end ? { start: v.start ? day(v.start) : null, end: v.end ? day(v.end) : null } : '';
                    },
                };
            }
            case 'switch':
            case 'checkbox': {
                const el = document.createElement(type === 'switch' ? 'fs-switch' : 'fs-checkbox') as HTMLElement & { checked: boolean };
                el.textContent = f.label ?? f.name;
                el.setAttribute('part', 'control');
                const scheme = this.getAttribute('color-scheme');
                if (scheme) el.setAttribute('color-scheme', scheme);
                applyProps(el, f.props);
                listen(el, () => this.set(f.name, el.checked));
                root.append(el);
                return { field: f, root, write: (v) => { el.checked = !!v; } };
            }
            case 'radio': {
                // fs-radio-group con un fs-radio por opción (en fila)
                const el = control<HTMLElement & { value: string }>('fs-radio-group');
                el.removeAttribute('placeholder');
                el.setAttribute('orientation', 'horizontal');
                el.setAttribute('name', `${f.name}-${uid('r')}`);
                options.forEach((o, i) => {
                    const r = document.createElement('fs-radio');
                    r.setAttribute('value', String(i));
                    r.textContent = o.label;
                    el.append(r);
                });
                applyProps(el, f.props);
                listen(el, () => this.set(f.name, el.value === '' ? null : options[Number(el.value)]?.value ?? null));
                root.append(el);
                return { field: f, root, write: (v) => { const i = indexOf(v); el.value = i < 0 ? '' : String(i); } };
            }
            default: {
                // Texto: fs-input. Sin label es una búsqueda (con su lupa)
                const el = control<HTMLElement & { value: string }>('fs-input');
                if (!f.label) {
                    el.setAttribute('type', 'search');
                    el.setAttribute('aria-label', f.placeholder ?? f.name);
                    const icon = document.createElement('span');
                    icon.slot = 'start';
                    icon.style.cssText = 'display:inline-flex;color:var(--fs-silver-100, var(--fs-text-subtle))';
                    icon.innerHTML = ICON_SEARCH();
                    el.append(icon);
                }
                applyProps(el, f.props);
                el.addEventListener('input', () => this.set(f.name, el.value, true));
                // Enter: aplica ya (sin esperar al debounce)
                el.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && this.getAttribute('mode') !== 'apply') { clearTimeout(this.timer); this.emitChange(); }
                });
                root.append(el);
                return { field: f, root, write: (v) => { const s = v == null ? '' : String(v); if (el.value !== s) el.value = s; } };
            }
        }
    }
}

define('fs-filter-chips', FsFilterChips);
define('fs-filter', FsFilter);

import { say } from './i18n';
import { FastleElement, applyScheme, css, define, focusRing, tr as tr_, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg } from './utils/icons';
import { ICONS, type ListStore, type Renderable, errorBox, linkButton, project, spinnerBox, statusSheet } from './async-list';
import './checkbox';
import { compareValues } from './utils/helpers';

export { compareValues } from './utils/helpers';

/* ---------------- Tipos ---------------- */

export type TableAlign = 'left' | 'center' | 'right';

/** Estilos en línea: un texto CSS ("color:red") o un objeto ({ fontWeight: '700', '--x': '1' }) */
export type TableStyle = string | Record<string, string | number>;

export type TableColumn<T = any> = {
    /** Identificador de la columna (y el campo de la fila, si no se pasa value) */
    key: string;
    /** Título: texto o un nodo */
    title?: Renderable;
    /** El valor de la celda: un campo de la fila o una función. Por defecto row[key] */
    value?: keyof T | ((row: T) => unknown);
    /** Ancho fijo en px */
    width?: number;
    /** Parte del ancho sobrante que se lleva (por defecto 1) */
    flex?: number;
    /** Ancho mínimo (si no caben, la tabla hace scroll horizontal). Por defecto column-min-width de la tabla */
    minWidth?: number;
    align?: TableAlign;
    /** El valor como texto: (valor, fila, índice) => '12,50 €' */
    format?: (value: any, row: T, index: number) => string;
    /** La celda a tu manera: texto (se escapa) o un nodo (un fs-badge, un botón, una imagen…) */
    render?: (row: T, index: number, value: any) => Renderable;
    /** Se puede ordenar pulsando su cabecera */
    sortable?: boolean;
    /** Con qué se ordena (por defecto el valor de la celda) */
    sortValue?: (row: T) => string | number | Date | null | undefined;
    /** La celda de la fila de totales: algo fijo o calculado con todas las filas */
    footer?: Renderable | ((rows: T[]) => Renderable);
    /** Máximo de líneas del texto de la celda (con …) */
    numberOfLines?: number;
    /** La celda ocupa esta columna y las siguientes. Un número o según la fila: colSpan: (row) => row.resumen ? 3 : 1 */
    colSpan?: number | ((row: T, index: number) => number);
    /** La celda de totales de esta columna ocupa también las siguientes (p. ej. "Total" sobre 3 columnas) */
    footerColSpan?: number;
    /** Estilo de la cabecera */
    headerStyle?: TableStyle;
    /** Estilo de las celdas: fijo o según la fila */
    cellStyle?: TableStyle | ((row: T, index: number) => TableStyle | undefined);
};

/** Grupo de columnas: una cabecera encima de varias (p. ej. "Precio" sobre "Base" e "IVA") */
export type TableColumnGroup<T = any> = {
    title: Renderable;
    children: TableColumn<T>[];
    align?: TableAlign;
    headerStyle?: TableStyle;
};

export type TableSort = { key: string; direction: 'asc' | 'desc' } | null;

type Row<T> = { row: T; index: number; key: string };

/* ---------------- Utilidades ---------------- */

const CHECK_W = 44;
const EXPAND_W = 36;

const isGroup = <T,>(c: TableColumn<T> | TableColumnGroup<T>): c is TableColumnGroup<T> => Array.isArray((c as TableColumnGroup<T>).children);

const valueOf = <T,>(col: TableColumn<T>, row: T): unknown =>
    typeof col.value === 'function' ? col.value(row) : (row as any)?.[col.value ?? col.key];

const defaultKey = (row: any, index: number) => String(row?.id ?? row?.key ?? index);

function applyStyle(el: HTMLElement, style: TableStyle | undefined | null) {
    if (!style) return;
    if (typeof style === 'string') { el.style.cssText += `;${style}`; return; }
    for (const [k, v] of Object.entries(style)) {
        if (k.includes('-')) el.style.setProperty(k, String(v));
        else (el.style as any)[k] = typeof v === 'number' && !/^(opacity|zIndex|fontWeight|flex|lineHeight)$/.test(k) ? `${v}px` : String(v);
    }
}

/** Nombre válido para un part (cell-<key>) */
const partName = (key: string) => key.replace(/[^\w-]/g, '_');

/** El valor como texto: fechas y números con el idioma de la página */
function cellText(value: unknown): string {
    if (value == null) return '';
    const lang = typeof document !== 'undefined' ? document.documentElement.lang || undefined : undefined;
    if (value instanceof Date) return isNaN(value.getTime()) ? '' : value.toLocaleDateString(lang);
    return String(value);
}

const SORT_ICONS = {
    get none() { return iconSvg('chevrons-up-down', 14); },
    get asc() { return iconSvg('arrow-up', 14); },
    get desc() { return iconSvg('arrow-down', 14); },
};
const CHEVRON_RIGHT = () => iconSvg('chevron-right', 18);
const PAGER_ICONS = {
    get first() { return iconSvg('chevron-first', 18); },
    get prev() { return iconSvg('chevron-left', 18); },
    get next() { return iconSvg('chevron-right', 18); },
    get last() { return iconSvg('chevron-last', 18); },
};

/** Elementos que tienen su propio clic (no cuentan como clic en la fila) */
const INTERACTIVE = 'button,a,input,select,textarea,label,summary,[role="button"],[contenteditable],fs-button,fs-checkbox,fs-switch,fs-input';

/* ---------------- fs-table ---------------- */

const tableSheet = createComponentSheet(css`
:host{display:block;color:var(--fs-text)}
.table-wrap{border:1px solid var(--fs-table-border,var(--fs-border));border-radius:var(--fs-radius);overflow:hidden;background:var(--fs-table-bg,var(--fs-surface))}
.table-scroll{overflow:auto;position:relative}
:where(:host) table{border-collapse:separate;border-spacing:0;width:100%;font-size:var(--fs);line-height:1.4}
.table-wrap{--fs:14px;--px:12px;--py:10px}
:host([size="sm"]) .table-wrap{--fs:12px;--px:8px;--py:6px}
:host([size="lg"]) .table-wrap{--fs:15px;--px:14px;--py:14px}
:where(:host) th,:where(:host) td{padding:var(--py) var(--px);text-align:start;vertical-align:middle;border-bottom:1px solid var(--fs-table-border,var(--fs-border))}
:where(:host) th[data-align="right"],:where(:host) td[data-align="right"]{text-align:end}
:where(:host) th[data-align="center"],:where(:host) td[data-align="center"]{text-align:center}
:where(:host) td[data-align="right"]{font-variant-numeric:tabular-nums}
:where(:host) thead th{background:var(--fs-table-head,var(--fs-surface-50));font-size:calc(var(--fs) - 1px);font-weight:700;color:var(--fs-text-muted);white-space:nowrap}
thead th.table-group{padding-top:calc(var(--py) / 1.5);padding-bottom:calc(var(--py) / 1.5)}
:where(:host) th[aria-sort="ascending"],:where(:host) th[aria-sort="descending"]{color:var(--c-100)}
/* cabecera y totales fijos con height */
:host([height]) thead{position:sticky;top:0;z-index:2}
:host([height]) tfoot{position:sticky;bottom:0;z-index:2}
:where(:host) tbody tr:last-child > td{border-bottom:0}
:where(:host) tfoot td{background:var(--fs-table-head,var(--fs-surface-50));font-weight:700;border-bottom:0;border-top:1px solid var(--fs-table-border,var(--fs-border))}
:host([bordered]) th:not(:last-child),:host([bordered]) td:not(:last-child){border-inline-end:1px solid var(--fs-table-border,var(--fs-border))}
/* filas */
tr.table-data{transition:background-color var(--fs-duration)}
:host([striped]) tr.table-odd{background:var(--fs-table-stripe,var(--fs-surface-50))}
tr.table-clickable{cursor:pointer}
tr.table-clickable:hover{background:color-mix(in srgb,var(--fs-text) 4%,transparent)}
tr.table-clickable:focus-visible{outline:none;${focusRing};position:relative;z-index:1}
tr.table-selected,tr.table-selected:hover{background:color-mix(in srgb,var(--c-100) 12%,transparent)}
td.table-clamp > .table-txt{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden}
tr.table-exp > td{background:var(--fs-surface-50);padding:var(--py) var(--px)}
/* columnas de control */
.table-ctl{width:${CHECK_W}px;text-align:center;padding-inline-start:0;padding-inline-end:0}
.table-ctl.table-e{width:${EXPAND_W}px}
.table-ctl fs-checkbox{vertical-align:middle}
.table-ctl fs-checkbox.table-single::part(control){border-radius:50%}
.table-icon-btn{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:6px;
  color:var(--fs-text-muted);cursor:pointer;transition:background-color var(--fs-duration),transform var(--fs-duration),box-shadow var(--fs-duration)}
.table-icon-btn:hover{background:color-mix(in srgb,var(--fs-text) 7%,transparent)}
.table-icon-btn:focus-visible{${focusRing}}
.table-icon-btn[aria-expanded="true"] svg{transform:rotate(90deg)}
.table-icon-btn svg{transition:transform var(--fs-duration)}
/* ordenar */
.table-sort{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;cursor:pointer;border-radius:4px;max-width:100%;
  transition:box-shadow var(--fs-duration),color var(--fs-duration)}
.table-sort:hover{color:var(--fs-text)}
th[aria-sort="ascending"] .table-sort,th[aria-sort="descending"] .table-sort{color:var(--c-100)}
.table-sort:focus-visible{${focusRing}}
.table-sort .table-si{display:inline-flex;color:var(--fs-text-subtle)}
th[aria-sort="ascending"] .table-si,th[aria-sort="descending"] .table-si{color:inherit}
tr.table-gap > td{padding:0;border:0}
/* vacío y carga */
td.table-empty{text-align:center;padding:16px;color:var(--fs-text-subtle);border-bottom:0}
td.table-skc{padding:calc(var(--py) + 2px) var(--px)}
td.table-skc .async-list-sk{height:var(--fs);width:100%}
.table-more:empty{display:none}
.table-more{border-top:1px solid var(--fs-table-border,var(--fs-border))}
.table-sentinel{height:1px}
/* paginador */
.table-pager{display:flex;align-items:center;justify-content:flex-end;gap:4px;padding:6px 10px;border-top:1px solid var(--fs-table-border,var(--fs-border));
  font-size:12px;color:var(--fs-text-muted)}
.table-pager .table-range{margin-inline-end:8px;font-variant-numeric:tabular-nums}
.table-pager .table-icon-btn{color:var(--c-100)}
.table-pager .table-icon-btn:hover{background:var(--c-50)}
.table-pager .table-icon-btn:disabled{color:var(--fs-text-subtle);opacity:.45;cursor:default;background:none}
:where(:host) [hidden]{display:none!important}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <div class="table-wrap table-scroll"><table class="table table-striped"> … </table></div> */
    .table-wrap.table-scroll { overflow: auto; }
    .table { --fs: 14px; --px: 12px; --py: 10px; width: 100%; border-collapse: separate; border-spacing: 0; font-size: var(--fs); line-height: 1.4; }
    .table-sm { --fs: 12px; --px: 8px; --py: 6px; }
    .table-lg { --fs: 15px; --px: 14px; --py: 14px; }
    .table :is(th, td) { padding: var(--py) var(--px); text-align: start; border-bottom: 1px solid var(--fs-table-border,var(--fs-border)); }
    .table thead th { background: var(--fs-table-head,var(--fs-surface-50)); font-size: calc(var(--fs) - 1px); font-weight: 700; color: var(--fs-text-muted); white-space: nowrap; }
    .table tbody tr:last-child > td { border-bottom: 0; }
    .table tfoot td { background: var(--fs-table-head,var(--fs-surface-50)); font-weight: 700; border-bottom: 0; border-top: 1px solid var(--fs-table-border,var(--fs-border)); }
    .table .table-num { white-space: nowrap; text-align: end; font-variant-numeric: tabular-nums; }
    .table-striped tbody:only-of-type tr:nth-child(even) { background: var(--fs-table-stripe,var(--fs-surface-50)); }
    .table-bordered :is(th, td):not(:last-child) { border-inline-end: 1px solid var(--fs-table-border,var(--fs-border)); }
    .table-hover tbody tr:hover { background: color-mix(in srgb, var(--fs-text) 4%, transparent); }
    .table tbody tr:has(input:checked:not(.table-open)) { background: color-mix(in srgb, var(--fs-primary-100) 12%, transparent); }
    .table-fixed thead th { position: sticky; top: 0; z-index: 1; }
    .table input[type="checkbox"] { margin: 0; vertical-align: middle; }
    .table td:has(> input[type="checkbox"]) { width: 1px; }
    .table .table-group { text-align: center; }
    .table .table-none { padding: 18px; text-align: center; color: var(--fs-text-subtle); }
    .table-pages { display: flex; align-items: center; justify-content: flex-end; gap: 4px; padding: 6px 10px; border-top: 1px solid var(--fs-table-border,var(--fs-border)); font-size: 13px; color: var(--fs-text-muted); }
    .table input[type="checkbox"]:not(.table-open) { -webkit-appearance: none; appearance: none; width: 18px; height: 18px; border: 1px solid var(--fs-silver-100); border-radius: 4px; background: var(--fs-surface); cursor: pointer; }
    .table input[type="checkbox"]:not(.table-open):checked { border-color: var(--fs-primary-100); background: var(--fs-primary-100) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 12 5 5 9-10'/%3E%3C/svg%3E") center / 14px no-repeat; }
    .table input[type="checkbox"]:not(.table-open):indeterminate { border-color: var(--fs-primary-100); background: linear-gradient(#fff 0 0) center / 10px 2px no-repeat var(--fs-primary-100); }
    .table input[type="checkbox"]:focus-visible { outline: 2px solid var(--fs-primary-100); outline-offset: 2px; }
    .table th:has(> input[type="checkbox"]) { width: 1px; }
    /* Ordenar: <th aria-sort="none"><button class="table-sort">Cliente <i class="yi yi-chevrons-up-down"></i></button></th> */
    .table th[aria-sort="ascending"], .table th[aria-sort="descending"] { color: var(--fs-primary-100); }
    .table .table-sort { color: inherit; font: inherit; }
    .table-sort > .yi { color: var(--fs-text-subtle); }
    .table th:is([aria-sort="ascending"], [aria-sort="descending"]) .yi { color: inherit; }
    /* Filas que se abren: un <tbody> por fila, con <input type="checkbox" class="table-open"> y otra fila table-detail */
    .table-open { -webkit-appearance: none; appearance: none; width: 8px; height: 8px; margin: 4px; border: solid var(--fs-text-muted); border-width: 2px 2px 0 0; transform: rotate(45deg); transition: transform var(--fs-duration); cursor: pointer; }
    .table-open:dir(rtl) { transform: rotate(-135deg); }
    .table-open:checked { transform: rotate(135deg); }
    .table .table-detail { display: none; }
    .table tbody:has(.table-open:checked) .table-detail { display: table-row; }
    .table .table-detail > td { background: var(--fs-surface-50); }
    .table-striped tbody:nth-of-type(odd):has(.table-open) > tr { background: none; }
    .table-striped tbody:nth-of-type(even):has(.table-open) > tr { background: var(--fs-table-stripe,var(--fs-surface-50)); }
    .table tbody:has(+ tbody) > tr > td { border-bottom: 1px solid var(--fs-table-border,var(--fs-border)); }
    .table .table-minus { color: var(--fs-danger-100); }
    .table .table-sum > td { background: color-mix(in srgb, var(--fs-primary-100) 8%, transparent); font-weight: 700; }
    .table-pages > .btn { padding: 0; width: 28px; height: 28px; min-height: 0; }
    .table [hidden] { display: none; }
    .table .skeleton-block { min-height: 12px; margin-block: 3px; background: var(--fs-surface-50); }
}
`);

/**
 * Tabla de datos: ordenar al pulsar la cabecera, grupos de columnas, colspan, fila de totales,
 * selección con casillas, filas desplegables, paginación, cabecera fija con height, carga con esqueleto, estado vacío
 * y conexión a un ListStore (datos de una API con "Cargar más" o scroll infinito).
 * Las columnas, las filas y las funciones van por propiedades: `table.columns = [...]; table.data = [...]`.
 * Los render devuelven texto (se escapa) o un nodo; los nodos se ponen dentro del elemento (light DOM, con slot),
 * así que les llegan los estilos de tu página.
 * @attr striped - filas alternas con fondo
 * @attr bordered - bordes entre todas las celdas
 * @attr size - sm, md (por defecto), lg
 * @attr height - alto del cuerpo en px: la cabecera (y los totales) quedan fijos y las filas hacen scroll
 * @attr virtual - con height, solo se pintan las filas que se ven. Se activa solo con más de 200; virtual="false" lo quita
 * @attr column-min-width - ancho mínimo de las columnas sin minWidth (por defecto 100): si no caben, scroll horizontal
 * @attr key-field - el campo que hace de clave de cada fila (por defecto id o key, o su posición)
 * @attr selectable - casillas para elegir filas; selectable="single": solo una
 * @attr manual-sort - el orden lo hace el servidor: la tabla solo avisa con sort-change (no reordena)
 * @attr page-size - filas por página (con un paginador debajo). Sin él, todas
 * @attr loading - filas de carga en lugar de los datos
 * @attr empty-text - texto sin filas ("Sin datos" por defecto)
 * @attr clickable-rows - las filas se pueden pulsar (y enfocar con Tab): lanzan row-click
 * @attr color-scheme - color de las casillas, el orden activo y el paginador (primary por defecto)
 * @slot empty - contenido propio para la tabla sin filas
 * @csspart base, table, header-row, header-cell, header-<key>, row, cell, cell-<key>, expanded, footer-row, footer-cell, pagination
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires sort-change - detail: { sort } (cancelable: con preventDefault el orden no cambia y lo pones tú con table.sort)
 * @fires selection-change - detail: { keys, rows } (cancelable)
 * @fires expanded-change - detail: { keys } (cancelable)
 * @fires page-change - detail: { page } (cancelable; la primera página es la 0)
 * @fires row-click - detail: { row, index, key } (cancelable: con preventDefault no se despliega la fila)
 * @example
 * <fs-table striped page-size="10" selectable></fs-table>
 * table.columns = [
 *   { key: 'cliente', title: 'Cliente', sortable: true },
 *   { key: 'total', title: 'Total', align: 'right', format: v => eur.format(v), footer: rows => eur.format(sum(rows)) },
 * ];
 * table.data = pedidos;
 */
export class FsTable<T = any> extends FastleElement {
    static upgradeProps = ['columns', 'data', 'store', 'sort', 'selectedKeys', 'expandedKeys', 'page', 'keyExtractor', 'rowStyle', 'renderExpanded'];
    static observedAttributes = ['striped', 'bordered', 'size', 'height', 'virtual', 'column-min-width', 'key-field', 'selectable', 'manual-sort',
        'page-size', 'loading', 'empty-text', 'clickable-rows', 'color-scheme'];
    static sheets = [statusSheet, tableSheet];
    static parts = ['base', 'expanded', 'footer-cell', 'footer-row', 'header-cell', 'header-row', 'pagination', 'row', 'table', 'icon'];

    private _columns: (TableColumn<T> | TableColumnGroup<T>)[] = [];
    private _data: T[] = [];
    private _store: ListStore<T, any> | null = null;
    private _sort: TableSort = null;
    private _selected: string[] = [];
    private _expanded: string[] = [];
    private _page = 0;
    private unsubscribe: (() => void) | null = null;
    private resizeObserver: ResizeObserver | null = null;
    private io: IntersectionObserver | null = null;
    private width = 0;
    private wrap!: HTMLDivElement;
    private scroller!: HTMLDivElement;
    private tableEl!: HTMLTableElement;
    private more!: HTMLDivElement;
    private sentinel!: HTMLDivElement;
    private pager!: HTMLElement;
    /** Nodos de los render llevados a la página (con slot) en el último pintado */
    private projected: Element[] = [];
    private slotCount = 0;
    /** El final del cuerpo está a la vista (el observador solo avisa cuando cambia: tras cada página se mira esto) */
    private endVisible = false;
    private _keyExtractor: ((row: T, index: number) => string) | null = null;
    /** La clave de cada fila a tu manera (manda sobre key-field) */
    get keyExtractor(): ((row: T, index: number) => string) | null { return this._keyExtractor; }
    set keyExtractor(v: ((row: T, index: number) => string) | null) { this._keyExtractor = v; if (this.isConnected) this.paint(); }
    private _rowStyle: ((row: T, index: number) => TableStyle | undefined) | null = null;
    /** Estilo de cada fila según sus datos (p. ej. fondo para las filas de resumen o las vencidas) */
    get rowStyle(): ((row: T, index: number) => TableStyle | undefined) | null { return this._rowStyle; }
    set rowStyle(v: ((row: T, index: number) => TableStyle | undefined) | null) { this._rowStyle = v; if (this.isConnected) this.paint(); }
    private _renderExpanded: ((row: T, index: number) => Renderable) | null = null;

    /* ----- Propiedades ----- */

    /** Las columnas; un grupo ({ title, children }) pone una cabecera encima de varias */
    get columns() { return this._columns; }
    set columns(v: (TableColumn<T> | TableColumnGroup<T>)[]) { this._columns = Array.isArray(v) ? v : []; this.refresh(); }
    /** Las filas */
    get data(): T[] { return this._store ? this._store.getState().data : this._data; }
    set data(v: T[]) { this._data = Array.isArray(v) ? v : []; this.refresh(); }
    /** Filas de un ListStore (datos de una API): carga, "Cargar más" (o scroll infinito con height) y error con reintentar */
    get store() { return this._store; }
    set store(s: ListStore<T, any> | null) {
        if (s === this._store) return;
        this.unsubscribe?.();
        this.unsubscribe = null;
        this._store = s;
        if (this.isConnected) this.connectStore();
        this.refresh();
    }
    /** Orden actual: { key, direction: 'asc' | 'desc' } o null */
    get sort() { return this._sort; }
    set sort(v: TableSort) { this._sort = v ?? null; this.refresh(); }
    /** Claves de las filas elegidas */
    get selectedKeys() { return [...this._selected]; }
    set selectedKeys(v: string[]) { this._selected = Array.isArray(v) ? v.map(String) : []; this.refresh(); }
    /** Las filas elegidas */
    get selectedRows(): T[] { const set = new Set(this._selected); return this.rows().filter(r => set.has(r.key)).map(r => r.row); }
    /** Claves de las filas desplegadas */
    get expandedKeys() { return [...this._expanded]; }
    set expandedKeys(v: string[]) { this._expanded = Array.isArray(v) ? v.map(String) : []; this.refresh(); }
    /** Página actual (la primera es la 0) */
    get page() { return this._page; }
    set page(v: number) { this._page = Math.max(0, Math.floor(Number(v) || 0)); this.refresh(); }
    /** Contenido que se despliega bajo la fila (con una flecha al principio): texto o un nodo */
    get renderExpanded() { return this._renderExpanded; }
    set renderExpanded(fn: ((row: T, index: number) => Renderable) | null) { this._renderExpanded = fn; this.refresh(); }

    /* ----- Ciclo de vida ----- */

    protected render() {
        const wrap = document.createElement('div');
        wrap.className = 'table-wrap';
        wrap.setAttribute('part', 'base');
        wrap.innerHTML = '<div class="table-scroll"><table part="table"></table><div class="table-more"></div><div class="table-sentinel" aria-hidden="true"></div></div>'
            + `<nav class="table-pager" part="pagination" hidden></nav>`;
        this.shadowRoot!.append(wrap);
        this.wrap = wrap;
        this.scroller = wrap.querySelector('.table-scroll')!;
        this.tableEl = wrap.querySelector('table')!;
        this.more = wrap.querySelector('.table-more')!;
        this.sentinel = wrap.querySelector('.table-sentinel')!;
        this.pager = wrap.querySelector('.table-pager')!;
        say(this.pager, 'aria-label', 'Paginación', 'Pagination');
        this.scroller.addEventListener('scroll', this.onScroll, { passive: true });
        this.tableEl.addEventListener('click', (e) => this.onTableClick(e));
        this.tableEl.addEventListener('keydown', (e) => this.onTableKey(e));
        this.tableEl.addEventListener('change', (e) => this.onCheckboxChange(e));
    }

    connectedCallback() {
        super.connectedCallback();
        if (typeof ResizeObserver !== 'undefined' && !this.resizeObserver) {
            this.resizeObserver = new ResizeObserver((entries) => {
                const w = Math.floor(entries[entries.length - 1].contentRect.width);
                if (w !== this.width) { this.width = w; this.layoutColumns(); this.heights.clear(); this.onScroll(); }
            });
            this.resizeObserver.observe(this.scroller);
        }
        if (this._store && !this.unsubscribe) this.connectStore();
        this.observeEnd();
    }

    disconnectedCallback() {
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        this.io?.disconnect();
        this.io = null;
    }

    private connectStore() {
        const s = this._store!;
        this.unsubscribe = s.subscribe(() => this.refresh());
        if (s.status === 'idle') s.load();
    }

    /** Con store y height: al llegar al final del cuerpo, la siguiente página */
    private observeEnd() {
        this.io?.disconnect();
        this.io = null;
        if (typeof IntersectionObserver === 'undefined' || !this.hasAttribute('height')) return;
        this.io = new IntersectionObserver((entries) => {
            this.endVisible = entries[entries.length - 1].isIntersecting;
            if (this._store && this.endVisible) this._store.loadMore();
        }, { root: this.scroller, rootMargin: '200px' });
        this.io.observe(this.sentinel);
    }

    protected update() {
        applyScheme(this.wrap, this.getAttribute('color-scheme'));
        const h = Number(this.getAttribute('height'));
        this.scroller.style.maxHeight = h > 0 ? `${h}px` : '';
        if (this.isConnected) this.observeEnd();
        this.paint();
    }

    /* ----- Solo las filas que se ven ----- */

    /** Lo que hace falta para pintar una fila suelta al hacer scroll; null si se pintan todas */
    private long: { rows: Row<T>[]; body: HTMLElement; top: HTMLElement; bottom: HTMLElement; make: (item: Row<T>, position: number) => HTMLElement[]; drawn: Map<number, { rows: HTMLElement[]; nodes: Element[] }> } | null = null;
    /** El alto medido de cada fila, por su clave. Las que aún no se han visto usan la media */
    private heights = new Map<string, number>();
    private scrollFrame = 0;
    private onScroll = () => { if (this.long && !this.scrollFrame) this.scrollFrame = requestAnimationFrame(() => { this.scrollFrame = 0; this.paintLong(); }); };

    private isLong(count: number) {
        const v = this.getAttribute('virtual');
        return this.hasAttribute('height') && v !== 'false' && (v !== null || count > 200);
    }

    /** Pinta las filas que caben (y unas pocas más) y deja el hueco de las demás */
    private paintLong(scrollTop = this.scroller.scrollTop) {
        const { rows, body, top, bottom, make, drawn } = this.long!;
        let sum = 0;
        for (const h of this.heights.values()) sum += h;
        const usual = this.heights.size ? sum / this.heights.size : 41;
        const heightOf = (i: number) => this.heights.get(rows[i].key) ?? usual;
        const from = scrollTop - 400, to = scrollTop + Number(this.getAttribute('height')) + 400;
        let y = 0, start = 0;
        while (start < rows.length - 1 && y + heightOf(start) < from) y += heightOf(start++);
        // La rayada alterna depende de la posición real, no de esta ventana
        let end = start, below = y;
        while (end < rows.length && below < to) below += heightOf(end++);
        let rest = 0;
        for (let i = end; i < rows.length; i++) rest += heightOf(i);

        for (const [i, row] of drawn) if (i < start || i >= end) { row.rows.forEach((tr) => tr.remove()); row.nodes.forEach((node) => node.remove()); drawn.delete(i); }
        let after: Element = top;
        const fresh: number[] = [];
        for (let i = start; i < end; i++) {
            let row = drawn.get(i);
            if (!row) {
                const before = this.projected.length;
                const made = make(rows[i], i);
                made[0].setAttribute('aria-rowindex', String(i + 2));
                row = { rows: made, nodes: this.projected.splice(before) };
                drawn.set(i, row);
                after.after(...made);
                fresh.push(i);
            }
            after = row.rows[row.rows.length - 1];
        }
        const gap = (tr: HTMLElement, h: number) => { tr.hidden = h < 1; (tr.firstElementChild as HTMLElement).style.height = `${h}px`; };
        gap(top, y);
        gap(bottom, rest);
        if (after.nextElementSibling !== bottom) body.append(bottom);
        for (const i of fresh) {
            const h = drawn.get(i)!.rows.reduce((total, tr) => total + tr.getBoundingClientRect().height, 0);
            if (h) this.heights.set(rows[i].key, h);
        }
    }

    /** Vuelve a pintar (si ya está en la página) */
    private refresh() { if (this.shadowRoot && this.tableEl) this.paint(); }

    /** Vuelve a pintar la tabla: tras cambiar algo dentro de data sin asignar un array nuevo */
    requestRender() { this.refresh(); }

    /* ----- Datos derivados ----- */

    private leafColumns(): TableColumn<T>[] { return this._columns.flatMap(c => (isGroup(c) ? c.children : [c])); }

    private keyOf(row: T, index: number): string {
        if (this.keyExtractor) return this.keyExtractor(row, index);
        if (this._store) return this._store.keyOf(row, index);
        const field = this.getAttribute('key-field');
        return field ? String((row as any)?.[field] ?? index) : defaultKey(row, index);
    }

    private rows(): Row<T>[] { return this.data.map((row, index) => ({ row, index, key: this.keyOf(row, index) })); }

    /** Las filas en orden (sin paginar) */
    get sortedRows(): T[] { return this.sorted(this.rows()).map(r => r.row); }

    private sorted(rows: Row<T>[]): Row<T>[] {
        const sort = this._sort;
        if (!sort || this.hasAttribute('manual-sort')) return rows;
        const col = this.leafColumns().find(c => c.key === sort.key);
        if (!col) return rows;
        const get = (r: Row<T>) => (col.sortValue ? col.sortValue(r.row) : valueOf(col, r.row));
        const dir = sort.direction === 'desc' ? -1 : 1;
        return [...rows].sort((a, b) => compareValues(get(a), get(b)) * dir || a.index - b.index);
    }

    /** Lleva el scroll hasta una fila por su clave (con height) */
    scrollToRow(key: string) {
        const rows = this.sorted(this.rows()), i = rows.findIndex((row) => row.key === key);
        if (i < 0) return;
        const usual = this.heights.size ? [...this.heights.values()].reduce((a, b) => a + b, 0) / this.heights.size : 41;
        if (this.long) {
            // Dos veces: en la primera se miden las filas de alrededor
            for (let n = 0; n < 2; n++) {
                this.scroller.scrollTop = this.long.rows.slice(0, i).reduce((y, row) => y + (this.heights.get(row.key) ?? usual), 0);
                this.paintLong();
            }
        } else this.tableEl.querySelectorAll('tr.table-data')[i]?.scrollIntoView({ block: 'nearest' });
    }

    /** Filas por página (atributo page-size); null sin paginación */
    get pageSize(): number | null { const n = Number(this.getAttribute('page-size')); return n > 0 ? Math.floor(n) : null; }
    set pageSize(v: number | string | null) { setAttr(this, 'page-size', v); }
    private get selectMode(): false | 'multiple' | 'single' {
        const v = this.getAttribute('selectable');
        if (v === null || v === 'false') return false;
        return v === 'single' ? 'single' : 'multiple';
    }
    private get isLoading() {
        if (this.hasAttribute('loading')) return true;
        const st = this._store?.getState();
        return !!st && st.data.length === 0 && (st.status === 'loading' || st.status === 'idle');
    }

    /* ----- Acciones (con evento cancelable) ----- */

    /** Ordena por una columna: asc → desc → sin orden (como al pulsar su cabecera) */
    toggleSort(key: string) {
        const s = this._sort;
        const next: TableSort = s?.key !== key ? { key, direction: 'asc' } : s.direction === 'asc' ? { key, direction: 'desc' } : null;
        if (this.emit('sort-change', { sort: next })) { this._sort = next; this.refresh(); }
    }

    private setSelection(keys: string[]) {
        const set = new Set(keys);
        const rows = this.rows().filter(r => set.has(r.key)).map(r => r.row);
        if (this.emit('selection-change', { keys, rows })) { this._selected = keys; this.refresh(); }
    }
    /** Elige o quita una fila por su clave */
    toggleRow(key: string) {
        if (this.selectMode === 'single') return this.setSelection(this._selected[0] === key ? [] : [key]);
        this.setSelection(this._selected.includes(key) ? this._selected.filter(k => k !== key) : [...this._selected, key]);
    }
    /** Elige todas las filas (o ninguna, si ya estaban todas) */
    toggleAll() {
        const keys = this.rows().map(r => r.key);
        const all = keys.length > 0 && keys.every(k => this._selected.includes(k));
        this.setSelection(all ? [] : keys);
    }
    /** Despliega o pliega una fila por su clave */
    toggleExpanded(key: string) {
        const keys = this._expanded.includes(key) ? this._expanded.filter(k => k !== key) : [...this._expanded, key];
        if (this.emit('expanded-change', { keys })) { this._expanded = keys; this.refresh(); }
    }
    /** Va a una página (la primera es la 0) */
    goToPage(page: number) {
        if (this.emit('page-change', { page })) { this._page = page; this.refresh(); }
    }

    /* ----- Eventos del DOM ----- */

    private onTableClick(e: Event) {
        const target = e.target as HTMLElement;
        const action = target.closest<HTMLElement>('[data-action]');
        if (action) {
            const key = action.dataset.key!;
            if (action.dataset.action === 'sort') this.toggleSort(key);
            else if (action.dataset.action === 'expand') this.toggleExpanded(key);
            return;
        }
        if (target.closest(INTERACTIVE)) return;
        const tr = target.closest<HTMLTableRowElement>('tr.table-data');
        if (tr) this.rowClick(tr);
    }

    private onTableKey(e: KeyboardEvent) {
        const tr = e.target as HTMLElement;
        if (!tr.matches?.('tr.table-data.table-clickable') || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        this.rowClick(tr as HTMLTableRowElement);
    }

    private rowClick(tr: HTMLTableRowElement) {
        const key = tr.dataset.key!;
        const r = this.rows().find(x => x.key === key);
        if (!r) return;
        const go = this.emit('row-click', { row: r.row, index: r.index, key });
        if (go && this._renderExpanded) this.toggleExpanded(key);
    }

    private onCheckboxChange(e: Event) {
        const box = (e.target as HTMLElement).closest?.<HTMLElement>('fs-checkbox[data-select]');
        if (!box) return;
        e.stopPropagation();
        const key = box.dataset.select!;
        if (key === '*all') this.toggleAll(); else this.toggleRow(key);
    }

    /* ----- Anchos ----- */

    /** Anchos en px: los fijos, y el sobrante repartido por flex sin bajar del mínimo */
    private computeWidths(columns: TableColumn<T>[], width: number, extra: number): number[] {
        const minDefault = Number(this.getAttribute('column-min-width')) || 100;
        const out = columns.map(c => c.width ?? 0);
        let free = Math.max(0, width - columns.reduce((a, c) => a + (c.width ?? 0), extra));
        let pending = columns.map((_, i) => i).filter(i => columns[i].width == null);
        while (pending.length) {
            const totalFlex = pending.reduce((a, i) => a + (columns[i].flex ?? 1), 0) || 1;
            const min = (i: number) => columns[i].minWidth ?? minDefault;
            const short = pending.filter(i => (free * (columns[i].flex ?? 1)) / totalFlex < min(i));
            if (!short.length) {
                pending.forEach(i => { out[i] = Math.floor((free * (columns[i].flex ?? 1)) / totalFlex); });
                out[pending[pending.length - 1]] += free - pending.reduce((a, i) => a + out[i], 0);
                break;
            }
            short.forEach(i => { out[i] = min(i); free = Math.max(0, free - min(i)); });
            pending = pending.filter(i => !short.includes(i));
        }
        return out;
    }

    /** Pone los anchos en el <colgroup> (con el ancho medido; sin medir, el navegador reparte) */
    private layoutColumns() {
        const cols = Array.from(this.tableEl.querySelectorAll<HTMLTableColElement>('col'));
        if (!cols.length) return;
        this.width ||= Math.floor(this.scroller.clientWidth);
        const columns = this.leafColumns();
        const extra = (this.selectMode ? CHECK_W : 0) + (this._renderExpanded ? EXPAND_W : 0);
        const offset = cols.length - columns.length;
        if (this.width > 0) {
            const widths = this.computeWidths(columns, this.width, extra);
            const total = widths.reduce((a, b) => a + b, extra);
            this.tableEl.style.tableLayout = 'fixed';
            this.tableEl.style.width = `${total}px`;
            widths.forEach((w, i) => { cols[i + offset].style.width = `${w}px`; });
        } else {
            const minDefault = Number(this.getAttribute('column-min-width')) || 100;
            this.tableEl.style.tableLayout = '';
            this.tableEl.style.width = '';
            this.tableEl.style.minWidth = `${columns.reduce((a, c) => a + (c.width ?? c.minWidth ?? minDefault), extra)}px`;
            columns.forEach((c, i) => { cols[i + offset].style.width = c.width ? `${c.width}px` : ''; });
        }
    }

    /* ----- Pintar ----- */

    private paint() {
        // El foco se guarda y se devuelve al mismo control tras volver a pintar
        const active = (this.shadowRoot!.activeElement as HTMLElement | null)?.dataset?.fid;

        const columns = this.leafColumns();
        const select = this.selectMode;
        const expandable = !!this._renderExpanded;
        const rows = this.rows();
        const sorted = this.sorted(rows);
        const pageSize = this.pageSize;
        const pages = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
        const page = Math.min(Math.max(0, this._page), pages - 1);
        const visible = pageSize ? sorted.slice(page * pageSize, (page + 1) * pageSize) : sorted;
        const loading = this.isLoading;
        const totalCols = columns.length + (select ? 1 : 0) + (expandable ? 1 : 0);
        const selectedSet = new Set(this._selected);
        const expandedSet = new Set(this._expanded);

        const table = this.tableEl, scrollTop = this.scroller.scrollTop;
        table.replaceChildren();
        for (const { nodes } of this.long?.drawn.values() ?? []) nodes.forEach((node) => node.remove());
        this.long = null;
        this.projected.forEach(n => n.remove());
        this.projected = [];
        this.slotCount = 0;
        table.setAttribute('aria-busy', String(loading || !!this._store?.busy));
        if (select) table.setAttribute('aria-multiselectable', String(select === 'multiple')); else table.removeAttribute('aria-multiselectable');

        // Anchos
        const colgroup = document.createElement('colgroup');
        if (expandable) { const c = document.createElement('col'); c.style.width = `${EXPAND_W}px`; colgroup.append(c); }
        if (select) { const c = document.createElement('col'); c.style.width = `${CHECK_W}px`; colgroup.append(c); }
        columns.forEach(() => colgroup.append(document.createElement('col')));
        table.append(colgroup);

        table.append(this.header(rows, selectedSet));

        // Cuerpo
        const tbody = document.createElement('tbody');
        if (loading) {
            for (let i = 0; i < Math.min(pageSize ?? 5, 8); i++) {
                const tr = document.createElement('tr');
                tr.className = 'skel';
                const td = document.createElement('td');
                td.colSpan = totalCols;
                td.className = 'table-skc';
                td.innerHTML = '<span class="async-list-sk"></span>';
                tr.append(td);
                tbody.append(tr);
            }
        } else if (visible.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = Math.max(1, totalCols);
            td.className = 'table-empty';
            if (this._store?.status === 'error') td.append(errorBox(() => { this._store?.retry(); }));
            else if (this.querySelector('[slot="empty"]')) { const s = document.createElement('slot'); s.name = 'empty'; td.append(s); }
            else td.textContent = this.getAttribute('empty-text') ?? tr_('Sin datos', 'No data');
            tr.append(td);
            tbody.append(tr);
        } else {
            const make = (item: Row<T>, position: number): HTMLElement[] => {
                const out: HTMLElement[] = [];
                out.push(this.bodyRow(item, position, columns, select, expandable, selectedSet.has(item.key)));
                if (expandable && expandedSet.has(item.key)) {
                    const tr = document.createElement('tr');
                    tr.className = 'table-exp';
                    tr.setAttribute('part', 'expanded');
                    tr.id = this.rowId(item.key);
                    const td = document.createElement('td');
                    td.colSpan = totalCols;
                    td.append(this.out(this._renderExpanded!(item.row, item.index)));
                    tr.append(td);
                    out.push(tr);
                }
                return out;
            };
            if (this.isLong(visible.length)) {
                const gap = () => { const tr = document.createElement('tr'); tr.className = 'table-gap'; tr.setAttribute('aria-hidden', 'true'); tr.innerHTML = `<td colspan="${totalCols}"></td>`; return tr; };
                const top = gap(), bottom = gap();
                tbody.append(top, bottom);
                this.long = { rows: visible, body: tbody, top, bottom, make, drawn: new Map() };
            } else visible.forEach((item, position) => tbody.append(...make(item, position)));
        }
        table.append(tbody);
        setAttr(table, 'aria-rowcount', this.long ? visible.length + 1 : null);

        // Totales (con todas las filas en orden, no solo las de la página)
        if (columns.some(c => c.footer != null) && !loading && visible.length > 0) {
            const tfoot = document.createElement('tfoot');
            const tr = document.createElement('tr');
            tr.setAttribute('part', 'footer-row');
            if (expandable) tr.append(document.createElement('td'));
            if (select) tr.append(document.createElement('td'));
            const all = sorted.map(r => r.row);
            for (let i = 0; i < columns.length;) {
                const c = columns[i];
                const span = Math.max(1, Math.min(columns.length - i, Math.floor(c.footerColSpan ?? 1)));
                const td = document.createElement('td');
                td.setAttribute('part', 'footer-cell');
                if (span > 1) td.colSpan = span;
                if (c.align) td.dataset.align = c.align;
                const content = typeof c.footer === 'function' ? (c.footer as (rows: T[]) => Renderable)(all) : c.footer as Renderable;
                td.append(this.out(content));
                tr.append(td);
                i += span;
            }
            tfoot.append(tr);
            table.append(tfoot);
        }

        this.paintMore(visible.length);
        this.paintPager(page, pages, sorted.length, pageSize, loading);
        this.layoutColumns();
        if (this.long) {
            this.paintLong(scrollTop);
            // Con los altos ya medidos, el scroll vuelve a donde estaba
            if (this.scroller.scrollTop !== scrollTop) this.scroller.scrollTop = scrollTop;
        }

        if (active) {
            const el = Array.from(this.shadowRoot!.querySelectorAll<HTMLElement>('[data-fid]')).find(x => x.dataset.fid === active);
            el?.focus();
        }
    }

    /** Lo que devuelve un render: el texto dentro (escapado); los nodos, en la página con un slot (les llegan tus estilos) */
    private out(v: Renderable): Node { return project(this, v, `c${++this.slotCount}`, this.projected); }

    private rowId(key: string) { return `r-${partName(key)}-exp`; }

    private header(rows: Row<T>[], selectedSet: Set<string>): HTMLTableSectionElement {
        const thead = document.createElement('thead');
        const hasGroups = this._columns.some(isGroup);
        const top = document.createElement('tr');
        top.setAttribute('part', 'header-row');
        const bottom = document.createElement('tr');
        bottom.setAttribute('part', 'header-row');
        const rowspan = (th: HTMLTableCellElement) => { if (hasGroups) th.rowSpan = 2; return th; };

        if (this._renderExpanded) {
            const th = rowspan(document.createElement('th'));
            th.className = 'table-ctl table-e';
            th.innerHTML = `<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">${tr_('Desplegar', 'Expand')}</span>`;
            top.append(th);
        }
        if (this.selectMode) {
            const th = rowspan(document.createElement('th'));
            th.className = 'table-ctl';
            if (this.selectMode === 'multiple') {
                const all = rows.length > 0 && rows.every(r => selectedSet.has(r.key));
                const some = !all && rows.some(r => selectedSet.has(r.key));
                th.append(this.checkbox('*all', all, some, tr_('Elegir todas', 'Select all')));
            }
            top.append(th);
        }
        for (const c of this._columns) {
            if (!isGroup(c)) { top.append(rowspan(this.headerCell(c))); continue; }
            const th = document.createElement('th');
            th.colSpan = c.children.length;
            th.scope = 'colgroup';
            th.className = 'table-group';
            th.dataset.align = c.align ?? 'center';
            th.setAttribute('part', 'header-cell');
            th.append(this.out(c.title));
            applyStyle(th, c.headerStyle);
            top.append(th);
            c.children.forEach(child => bottom.append(this.headerCell(child)));
        }
        thead.append(top);
        if (hasGroups) thead.append(bottom);
        return thead;
    }

    private headerCell(c: TableColumn<T>): HTMLTableCellElement {
        const th = document.createElement('th');
        th.scope = 'col';
        th.setAttribute('part', `header-cell header-${partName(c.key)}`);
        if (c.align) th.dataset.align = c.align;
        const title = this.out(c.title ?? c.key);
        if (c.sortable) {
            const active = this._sort?.key === c.key ? this._sort.direction : null;
            th.setAttribute('aria-sort', active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : 'none');
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'table-sort';
            b.dataset.action = 'sort';
            b.dataset.key = c.key;
            b.dataset.fid = `sort:${c.key}`;
            const icon = document.createElement('span');
            icon.className = 'table-si';
            icon.innerHTML = SORT_ICONS[active ?? 'none'];
            b.append(title, icon);
            th.append(b);
        } else {
            th.append(title);
        }
        applyStyle(th, c.headerStyle);
        return th;
    }

    private checkbox(key: string, checked: boolean, indeterminate: boolean, label: string): HTMLElement {
        const box = document.createElement('fs-checkbox');
        box.setAttribute('size', 'sm');
        box.dataset.select = key;
        box.dataset.fid = `sel:${key}`;
        box.setAttribute('aria-label', label);
        const scheme = this.getAttribute('color-scheme');
        if (scheme) box.setAttribute('color-scheme', scheme);
        if (checked) box.setAttribute('checked', '');
        if (indeterminate) box.setAttribute('indeterminate', '');
        if (this.selectMode === 'single') box.className = 'table-single';
        return box;
    }

    private bodyRow(item: Row<T>, position: number, columns: TableColumn<T>[], select: false | 'multiple' | 'single', expandable: boolean, selected: boolean) {
        const { row, index, key } = item;
        const tr = document.createElement('tr');
        tr.className = 'table-data';
        tr.dataset.key = key;
        tr.setAttribute('part', 'row');
        if (position % 2 === 1) tr.classList.add('table-odd');
        if (selected) { tr.classList.add('table-selected'); }
        if (select) tr.setAttribute('aria-selected', String(selected));
        if (this.hasAttribute('clickable-rows') || expandable) {
            tr.classList.add('table-clickable');
            // Con teclado: solo las filas "pulsables" de verdad (clickable-rows); las desplegables ya tienen su botón
            if (this.hasAttribute('clickable-rows')) { tr.tabIndex = 0; tr.dataset.fid = `row:${key}`; }
        }
        applyStyle(tr, this.rowStyle?.(row, index));

        if (expandable) {
            const td = document.createElement('td');
            td.className = 'table-ctl table-e';
            const open = this._expanded.includes(key);
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'table-icon-btn';
            b.dataset.action = 'expand';
            b.dataset.key = key;
            b.dataset.fid = `exp:${key}`;
            b.setAttribute('aria-expanded', String(open));
            b.setAttribute('aria-label', open ? tr_('Plegar fila', 'Collapse row') : tr_('Desplegar fila', 'Expand row'));
            if (open) b.setAttribute('aria-controls', this.rowId(key));
            b.innerHTML = CHEVRON_RIGHT();
            td.append(b);
            tr.append(td);
        }
        if (select) {
            const td = document.createElement('td');
            td.className = 'table-ctl';
            td.append(this.checkbox(key, selected, false, tr_('Elegir fila', 'Select row')));
            tr.append(td);
        }
        for (let i = 0; i < columns.length;) {
            const c = columns[i];
            const raw = typeof c.colSpan === 'function' ? c.colSpan(row, index) : c.colSpan ?? 1;
            const span = Math.max(1, Math.min(columns.length - i, Math.floor(Number(raw) || 1)));
            const td = document.createElement('td');
            td.setAttribute('part', `cell cell-${partName(c.key)}`);
            if (span > 1) td.colSpan = span;
            if (c.align) td.dataset.align = c.align;
            const value = valueOf(c, row);
            if (c.render) {
                td.append(this.out(c.render(row, index, value)));
            } else {
                const text = c.format ? c.format(value, row, index) : cellText(value);
                if (c.numberOfLines) {
                    td.classList.add('table-clamp');
                    const s = document.createElement('span');
                    s.className = 'table-txt';
                    s.style.webkitLineClamp = String(c.numberOfLines);
                    s.textContent = text;
                    s.title = text;
                    td.append(s);
                } else td.textContent = text;
            }
            applyStyle(td, typeof c.cellStyle === 'function' ? c.cellStyle(row, index) : c.cellStyle);
            tr.append(td);
            i += span;
        }
        return tr;
    }

    /** Con store: spinner al cargar más, error con reintentar y (sin height) el botón "Cargar más" */
    private paintMore(count: number) {
        const more = this.more;
        more.replaceChildren();
        const store = this._store;
        if (!store || count === 0) return;
        const st = store.getState();
        if (this.io && this.endVisible && st.status === 'success' && st.hasMore) queueMicrotask(() => { if (this.endVisible) store.loadMore(); });
        if (st.status === 'loadingMore') more.append(spinnerBox());
        else if (st.status === 'error') more.append(errorBox(() => { store.retry(); }, true));
        else if (st.hasMore && st.status === 'success' && !this.io) {
            const wrap = document.createElement('div');
            wrap.className = 'async-list-st async-list-compact';
            wrap.append(linkButton(tr_('Cargar más', 'Load more'), ICONS.chevronDown(14), () => { store.loadMore(); }, 'more'));
            more.append(wrap);
        }
    }

    private paintPager(page: number, pages: number, total: number, pageSize: number | null, loading: boolean) {
        const nav = this.pager;
        nav.replaceChildren();
        nav.hidden = pageSize == null || loading || total === 0;
        if (nav.hidden) return;
        const nf = new Intl.NumberFormat(document.documentElement.lang || undefined);
        const from = page * pageSize! + 1;
        const to = Math.min(total, (page + 1) * pageSize!);
        const range = document.createElement('span');
        range.className = 'table-range';
        range.setAttribute('aria-live', 'polite');
        range.textContent = `${nf.format(from)}–${nf.format(to)} ${tr_('de', 'of')} ${nf.format(total)}`;
        nav.append(range);
        const labels = {
            first: tr_('Primera página', 'First page'), prev: tr_('Página anterior', 'Previous page'),
            next: tr_('Página siguiente', 'Next page'), last: tr_('Última página', 'Last page'),
        };
        for (const dir of ['first', 'prev', 'next', 'last'] as const) {
            const target = dir === 'first' ? 0 : dir === 'prev' ? page - 1 : dir === 'next' ? page + 1 : pages - 1;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'table-icon-btn';
            b.dataset.fid = `page:${dir}`;
            b.dataset.page = dir;
            b.setAttribute('aria-label', labels[dir]);
            b.title = labels[dir];
            b.innerHTML = PAGER_ICONS[dir];
            b.disabled = target < 0 || target > pages - 1 || target === page;
            b.addEventListener('click', () => this.goToPage(target));
            nav.append(b);
        }
    }
}

define('fs-table', FsTable);

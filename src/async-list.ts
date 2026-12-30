import { FastleElement, applyScheme, css, define, commonText, tr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg } from './utils/icons';
import './spinner';

/* ---------------- Store ---------------- */

export type ListStatus = 'idle' | 'loading' | 'refreshing' | 'loadingMore' | 'success' | 'error';

/** Lo que recibe fetch */
export type ListFetchArgs<P> = {
    page: number;
    pageSize: number;
    params: P;
    /** Se aborta si llega otra petición antes (fetch(url, { signal })) */
    signal: AbortSignal;
    /** Por qué se pide: primera carga, refresco o siguiente página */
    reason: 'load' | 'refresh' | 'more';
};

/** Lo que devuelve fetch: la página (si trae pageSize elementos, se entiende que hay más) o { data, hasMore, total } */
export type ListFetchResult<T> = T[] | { data: T[]; hasMore?: boolean; total?: number };

export type ListState<T, P> = {
    data: T[];
    /** Última página cargada (0 = ninguna) */
    page: number;
    hasMore: boolean;
    /** Total que dio la API (si lo da) */
    total: number | null;
    status: ListStatus;
    error: unknown;
    params: P;
    /** Los datos son de la caché (cacheKey) y todavía no han llegado los nuevos */
    fromCache: boolean;
};

export type ListStoreOptions<T, P> = {
    fetch: (args: ListFetchArgs<P>) => Promise<ListFetchResult<T>>;
    /** Por defecto 20 */
    pageSize?: number;
    /** Parámetros iniciales (filtros, orden...) */
    params?: P;
    /** El campo que hace de clave de cada elemento (para la lista, updateItem y removeItem). Por defecto id o key */
    keyField?: keyof T;
    /** La clave de cada elemento a tu manera (manda sobre keyField) */
    keyExtractor?: (item: T, index: number) => string;
    /** Al añadir una página, los elementos que ya estaban (misma clave) no se repiten. Por defecto true */
    dedupe?: boolean;
    /** Número de la primera página. Por defecto 1 */
    firstPage?: number;
    /** Guarda la primera página con esta clave y la muestra al abrir mientras llega la nueva */
    cacheKey?: string;
    /**
     * Dónde se guarda: 'memory' (por defecto): mientras la página está abierta. 'storage': en localStorage
     * (también al volver a abrir la web)
     */
    cacheStorage?: 'memory' | 'storage';
};

// La caché en memoria: vive mientras la página está abierta (compartida por todos los stores con la misma clave).
// Una entrada por clave y params: cada combinación de filtros tiene su primera página
const memoryCache = new Map<string, unknown[]>();
const memoryKey = (key: string, params: unknown) => `${key}|${JSON.stringify(params)}`;
// Como mucho estas entradas (de todas las listas): al pasarse, se van las más antiguas
const MEMORY_CACHE_MAX = 50;
const memorySet = (key: string, items: unknown[]) => {
    memoryCache.delete(key); // al final = la más reciente
    memoryCache.set(key, items);
    while (memoryCache.size > MEMORY_CACHE_MAX) memoryCache.delete(memoryCache.keys().next().value as string);
};
/** localStorage si existe (en el servidor o con el almacenamiento bloqueado, nada) */
const storage = (): Storage | null => {
    try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
};

const BUSY: ListStatus[] = ['loading', 'refreshing', 'loadingMore'];

/**
 * El estado de una lista paginada: datos, página, si hay más, estado y parámetros. Se escucha
 * con store.subscribe() o conectándolo a <fs-async-list>, <fs-table> o <fs-filter>.
 * @example
 * const pedidos = new ListStore({
 *   fetch: async ({ page, pageSize, params, signal }) => {
 *     const r = await fetch(`/api/pedidos?page=${page}&q=${params.q ?? ''}`, { signal }).then(r => r.json());
 *     return { data: r.items, total: r.total };
 *   },
 * });
 * lista.store = pedidos;
 */
export class ListStore<T = any, P extends Record<string, any> = Record<string, any>> {
    options: ListStoreOptions<T, P>;
    private state: ListState<T, P>;
    private listeners = new Set<() => void>();
    private controller: AbortController | null = null;
    private requestId = 0;
    private lastFailed: 'load' | 'refresh' | 'more' | null = null;

    constructor(options: ListStoreOptions<T, P>) {
        this.options = options;
        this.state = { data: [], page: 0, hasMore: true, total: null, status: 'idle', error: null, params: (options.params ?? {}) as P, fromCache: false };
        if (options.cacheKey) this.readCache(options.cacheKey);
    }

    /** Borra la caché de esta lista (memoria y localStorage) */
    clearCache = () => {
        const key = this.options.cacheKey;
        if (!key) return;
        [...memoryCache.keys()].filter(k => k.startsWith(`${key}|`)).forEach(k => memoryCache.delete(k));
        if (this.options.cacheStorage === 'storage') { try { storage()?.removeItem(key); } catch { /* sin almacenamiento */ } }
    };

    /* ----- Leer y escuchar ----- */

    getState = () => this.state;
    /** Avisa con cada cambio; devuelve la función para dejar de escuchar */
    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    };
    get data() { return this.state.data; }
    get status() { return this.state.status; }
    get params() { return this.state.params; }
    get busy() { return BUSY.includes(this.state.status); }

    private set(patch: Partial<ListState<T, P>>) {
        this.state = { ...this.state, ...patch };
        this.listeners.forEach(l => l());
    }

    /* ----- Cargar ----- */

    /** Primera página (si ya hay datos, se quedan hasta que llegan los nuevos) */
    load = () => this.request('load');
    /** Vuelve a pedir la primera página */
    refresh = () => this.request('refresh');
    /** Siguiente página (si hay más y no hay otra petición en curso) */
    loadMore = () => {
        const s = this.state;
        if (!s.hasMore || this.busy || s.page === 0 || (s.status === 'error' && this.lastFailed === 'more')) return Promise.resolve();
        return this.request('more');
    };
    /** Repite lo que falló */
    retry = () => this.request(this.lastFailed ?? 'load');

    /**
     * Cambia los parámetros (filtros) y vuelve a cargar desde la primera página. Se mezclan con los que hay (con
     * { replace: true } se sustituyen); los que lleguen como undefined, null o '' se quitan
     */
    setParams = (params: Partial<P> | ((prev: P) => P), options?: { replace?: boolean }) => {
        const merged = typeof params === 'function' ? params(this.state.params)
            : options?.replace ? params as P : { ...this.state.params, ...params };
        const next = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== undefined && v !== null && v !== '')) as P;
        if (JSON.stringify(next) === JSON.stringify(this.state.params)) return Promise.resolve();
        this.abort();
        this.set({ params: next, data: [], page: 0, hasMore: true, total: null, status: 'idle', error: null, fromCache: false });
        return this.load();
    };

    /**
     * Vacía la lista y cancela lo que se estuviera pidiendo. Los params se quedan como estén; con
     * { params: 'initial' } vuelven a los del principio, o se pasan unos nuevos
     */
    reset = (options?: { params?: P | 'initial' }) => {
        this.abort();
        const params = options?.params === 'initial' ? (this.options.params ?? {}) as P : options?.params ?? this.state.params;
        this.set({ data: [], page: 0, hasMore: true, total: null, status: 'idle', error: null, fromCache: false, params });
    };

    private abort() {
        this.requestId++;
        this.controller?.abort();
        this.controller = null;
    }

    private async request(reason: 'load' | 'refresh' | 'more') {
        if (reason !== 'more') this.abort();
        const id = ++this.requestId;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        this.controller = controller;
        const { pageSize = 20, firstPage = 1, fetch } = this.options;
        const page = reason === 'more' ? firstPage + this.state.page : firstPage;
        // Carga desde cero con caché en memoria para estos params: se ve al momento mientras llega la respuesta
        const cached = reason === 'load' && this.state.data.length === 0 && this.options.cacheKey && this.options.cacheStorage !== 'storage'
            ? memoryCache.get(memoryKey(this.options.cacheKey, this.state.params)) as T[] | undefined : undefined;
        const useCache = !!cached?.length;
        this.set({
            status: reason === 'load' ? 'loading' : reason === 'refresh' ? 'refreshing' : 'loadingMore', error: null,
            ...(useCache && { data: cached!, fromCache: true }),
        });
        try {
            const result = await fetch({ page, pageSize, params: this.state.params, signal: controller?.signal as AbortSignal, reason });
            // Llegó tarde (hubo otra petición, un reset o cambio de filtros después): se ignora
            if (id !== this.requestId) return;
            const items = Array.isArray(result) ? result : result?.data ?? [];
            const total = Array.isArray(result) ? null : result?.total ?? null;
            let data = reason === 'more' ? [...this.state.data, ...items] : items;
            if (reason === 'more' && this.options.dedupe !== false) {
                const seen = new Set<string>();
                data = data.filter((item, i) => { const k = this.keyOf(item, i); if (seen.has(k)) return false; seen.add(k); return true; });
            }
            const hasMore = !Array.isArray(result) && result?.hasMore != null ? result.hasMore
                : total != null ? data.length < total : items.length >= pageSize;
            this.lastFailed = null;
            this.set({ data, page: reason === 'more' ? this.state.page + 1 : 1, hasMore, total, status: 'success', fromCache: false });
            if (reason !== 'more' && this.options.cacheKey) this.writeCache(this.options.cacheKey, items);
        } catch (error) {
            if (id !== this.requestId) return;
            this.lastFailed = reason;
            this.set({ status: 'error', error });
        }
    }

    private writeCache(key: string, items: T[]) {
        if (this.options.cacheStorage === 'storage') { try { storage()?.setItem(key, JSON.stringify(items)); } catch { /* lleno o bloqueado */ } }
        else memorySet(memoryKey(key, this.state.params), items);
    }

    private readCache(key: string) {
        let cached: unknown = null;
        if (this.options.cacheStorage !== 'storage') cached = memoryCache.get(memoryKey(key, this.state.params));
        else { try { const raw = storage()?.getItem(key); cached = raw ? JSON.parse(raw) : null; } catch { /* JSON roto */ } }
        // Al momento (sin parpadeo al volver a la página)
        if (Array.isArray(cached) && cached.length) this.state = { ...this.state, data: cached as T[], fromCache: true };
    }

    /* ----- Cambios locales (sin pedir a la API) ----- */

    keyOf = (item: T, index: number) => {
        const { keyExtractor, keyField } = this.options;
        if (keyExtractor) return keyExtractor(item, index);
        const v = keyField != null ? (item as any)?.[keyField] : (item as any)?.id ?? (item as any)?.key;
        return String(v ?? index);
    };

    /** Cambia los datos a mano: un array o una función sobre los actuales */
    setData = (data: T[] | ((prev: T[]) => T[])) => this.set({ data: typeof data === 'function' ? data(this.state.data) : data });
    /** Añade elementos al principio (o al final con { end: true }) */
    addItems = (items: T | T[], options?: { end?: boolean }) => {
        const list = Array.isArray(items) ? items : [items];
        this.setData(prev => (options?.end ? [...prev, ...list] : [...list, ...prev]));
    };
    /** Cambia un elemento por su clave: con un objeto (se mezcla) o una función */
    updateItem = (key: string, patch: Partial<T> | ((item: T) => T)) =>
        this.setData(prev => prev.map((item, i) => (this.keyOf(item, i) !== key ? item : typeof patch === 'function' ? patch(item) : { ...item, ...patch })));
    /** Quita un elemento por su clave */
    removeItem = (key: string) => this.setData(prev => prev.filter((item, i) => this.keyOf(item, i) !== key));
}

/* ---------------- Utilidades compartidas (fs-table también las usa) ---------------- */

/** Lo que devuelve una función de pintar: texto (se escapa) o un nodo */
export type Renderable = string | number | Node | null | undefined;

/** Convierte lo que devuelve un render en un nodo (el texto nunca se interpreta como HTML) */
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && typeof (v as Node).nodeType === 'number';

export function toNode(v: Renderable): Node {
    if (isNode(v)) return v;
    return document.createTextNode(v == null ? '' : String(v));
}

/**
 * Lleva un nodo devuelto por un render a la página (light DOM del componente, con slot="name") y devuelve el <slot>
 * que lo muestra en su sitio: así le llegan los estilos de tu página (.card, .detalle…). El texto se queda dentro
 * (escapado). Los elementos llevados se apuntan en `track` para quitarlos al volver a pintar.
 */
export function project(host: HTMLElement, v: Renderable, name: string, track: Element[]): Node {
    if (!isNode(v)) return toNode(v);
    let el: Element;
    if (v.nodeType === 1) el = v as Element;
    else { el = document.createElement('span'); (el as HTMLElement).style.display = 'contents'; el.append(v); }
    el.setAttribute('slot', name);
    host.append(el);
    track.push(el);
    const slot = document.createElement('slot');
    slot.name = name;
    return slot;
}

/** Iconos del pie de carga y los estados (youricons) */
export const ICONS = {
    refresh: (s = 16) => iconSvg('refresh', s),
    inbox: (s = 16) => iconSvg('inbox', s),
    offline: (s = 16) => iconSvg('wifi-off', s),
    chevronDown: (s = 16) => iconSvg('chevron-down', s),
};

/** Estilos del pie de carga (spinner, error con reintentar, "Cargar más"), iguales en la lista y en la tabla */
export const statusSheet = createComponentSheet(css`
.async-list-st{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:24px;color:var(--fs-text-muted);font-size:14px;text-align:center}
.async-list-st.async-list-compact{padding:12px;gap:4px;font-size:13px}
.async-list-st .async-list-ico{color:var(--fs-text-subtle);display:inline-flex}
.async-list-st.async-list-row{flex-direction:row}
.async-list-st fs-spinner{color:var(--c-100)}
.async-list-link{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:var(--fs-radius);
  color:var(--c-100);font-weight:700;font-size:13px;cursor:pointer;transition:background-color var(--fs-duration),box-shadow var(--fs-duration)}
.async-list-link:hover{background:var(--c-50)}
.async-list-link:focus-visible{box-shadow:0 0 0 3px color-mix(in srgb,var(--c-100) 25%,transparent)}
.async-list-sk{display:block;border-radius:6px;background:var(--fs-surface-50);position:relative;overflow:hidden}
.async-list-sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);
  background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--fs-text) 6%,transparent),transparent);animation:fs-list-shimmer 1.2s infinite}
@keyframes fs-list-shimmer{to{transform:translateX(100%)}}
@media (prefers-reduced-motion: reduce){.async-list-sk::after{animation:none}}
`);

/** Un botón de texto con icono ("Reintentar", "Cargar más") */
export function linkButton(label: string, icon: string, onClick: () => void, fid?: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'async-list-link';
    if (fid) b.dataset.fid = fid;
    b.innerHTML = icon;
    b.append(label);
    b.addEventListener('click', onClick);
    return b;
}

/** Caja de error con "Reintentar" */
export function errorBox(onRetry: () => void, compact = false): HTMLElement {
    const box = document.createElement('div');
    box.className = `async-list-st${compact ? ' async-list-compact' : ''}`;
    box.setAttribute('role', 'alert');
    if (!compact) { const i = document.createElement('span'); i.className = 'async-list-ico'; i.innerHTML = ICONS.offline(36); box.append(i); }
    const p = document.createElement('span');
    p.textContent = tr('No se pudo cargar', 'Could not load');
    box.append(p, linkButton(tr('Reintentar', 'Retry'), ICONS.refresh(14), onRetry, 'retry'));
    return box;
}

/** Spinner centrado (compact: el de "cargando más"; sin él, el de la primera carga, con más aire) */
export function spinnerBox(text?: string, compact = true): HTMLElement {
    const box = document.createElement('div');
    box.className = `async-list-st async-list-row${compact ? ' async-list-compact' : ''}`;
    box.append(document.createElement('fs-spinner'));
    if (text) { const s = document.createElement('span'); s.textContent = text; box.append(s); }
    return box;
}

/* ---------------- fs-async-list ---------------- */

const asyncListSheet = createComponentSheet(css`
:host{display:block;color:var(--fs-text)}
.async-list-scroll{position:relative}
:host([height]) .async-list-scroll{overflow:auto;overscroll-behavior:contain}
.async-list-list{display:flex;flex-direction:column;gap:var(--list-gap,8px);margin:0;padding:0;list-style:none}
.async-list-list.async-list-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(var(--min),100%),1fr))}
.async-list-list:empty{display:none}
.async-list-item{min-width:0}
.async-list-skeletons{display:flex;flex-direction:column;gap:8px}
.async-list-skel{display:flex;flex-direction:column;gap:8px;padding:14px;border:1px solid var(--fs-border);border-radius:var(--fs-radius)}
.async-list-sentinel{height:1px}
:where(:host) [hidden]{display:none!important}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <ul class="list"><li class="list-item"> … </li></ul>  y sus estados: list-status, skeleton-block */
    .list { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .list-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(var(--min, 180px), 100%), 1fr)); }
    .list-scroll { max-height: var(--height, 320px); overflow: auto; overscroll-behavior: contain; }
    .list-item { min-width: 0; padding: 12px; border: 1px solid var(--fs-card-border, var(--fs-border)); border-radius: var(--fs-radius); background: var(--fs-card-bg, var(--fs-surface)); box-shadow: var(--fs-shadow-1); }
    .list-item small { display: block; font-size: 13px; color: var(--fs-text-muted); }
    .list-status { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 16px; font-size: 14px; color: var(--fs-text-muted); text-align: center; }
    /* El mensaje de lista vacía sale solo cuando no hay elementos */
    .list:has(> .list-item:not([hidden])) + .list-empty { display: none; }
    .list-status > .yi { font-size: 40px; color: var(--fs-text-subtle); }
    .list-status-col { flex-direction: column; }
    .list-item[hidden] { display: none; }
}
`);

/**
 * Lista que se carga por páginas desde una API: carga al conectarse, scroll infinito (IntersectionObserver),
 * vacío, error con reintentar, caché y rejilla automática.
 * Los datos van por propiedades: `store` (un ListStore, que se puede compartir con fs-table o fs-filter) o
 * `fetch` (la lista crea su propio store con page-size, first-page, cache-key…). renderItem devuelve texto (se escapa)
 * o un nodo; los nodos se ponen dentro del elemento (light DOM, con slot), así que les llegan los estilos de tu página.
 * @attr page-size - elementos por página (con `fetch`). Por defecto 20
 * @attr first-page - número de la primera página (con `fetch`). Por defecto 1
 * @attr cache-key, cache-storage - caché de la primera página: memory (por defecto) o storage (localStorage)
 * @attr key-field - el campo clave de cada elemento (por defecto id o key)
 * @attr auto-load - "false" para no cargar al conectarse
 * @attr reset-on-unmount - al quitarla de la página el store vuelve al principio (params iniciales). También reset-on-disconnect
 * @attr height - alto en px: la lista hace scroll dentro (sin él crece con la página y carga al llegar al final de la ventana)
 * @attr item-min-width - rejilla: tantas columnas como quepan de este ancho mínimo (px)
 * @attr skeleton - primera carga con elementos de carga: sin valor (6) o cuántos
 * @attr empty-text - texto sin resultados ("Sin resultados" por defecto)
 * @attr end-text - texto al final cuando ya no hay más (por defecto nada)
 * @attr color-scheme - color del spinner y de "Reintentar"
 * @slot empty, loading, error, end - contenido propio para cada estado
 * @csspart list, item, status
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires state-change - detail: el estado del store ({ data, status, page, hasMore, total… })
 * @example
 * const lista = document.querySelector('fs-async-list');
 * lista.fetch = ({ page, pageSize, signal }) => fetch(`/api/pedidos?page=${page}`, { signal }).then(r => r.json());
 * lista.renderItem = (pedido) => pedido.cliente;   // texto (se escapa) o un nodo
 */
export class FsAsyncList<T = any> extends FastleElement {
    static upgradeProps = ['store', 'fetch', 'renderItem', 'renderSkeleton', 'renderError', 'filterItems', 'keyExtractor', 'params'];
    static observedAttributes = ['height', 'item-min-width', 'skeleton', 'empty-text', 'end-text', 'color-scheme'];
    static sheets = [statusSheet, asyncListSheet];
    static parts = ['item', 'list', 'status', 'icon'];
    private _store: ListStore<T, any> | null = null;
    private ownStore = false;
    private _fetch: ListStoreOptions<T, any>['fetch'] | null = null;
    private unsubscribe: (() => void) | null = null;
    private observer: IntersectionObserver | null = null;
    private scroller!: HTMLDivElement;
    private listEl!: HTMLUListElement;
    private statusEl!: HTMLDivElement;
    private footerEl!: HTMLDivElement;
    private sentinel!: HTMLDivElement;
    /** Los <li> ya pintados por clave (al llegar otra página no se vuelven a pintar los de antes) */
    private nodes = new Map<string, { item: T; li: HTMLLIElement; light: Element[] }>();
    /** Nodos llevados a la página para los estados (carga, error): se quitan en cada pintado */
    private transient: Element[] = [];
    private slotCount = 0;
    /** El final de la lista está a la vista (el observador solo avisa cuando cambia: tras cada página se mira esto) */
    private endVisible = false;
    private _renderItem: ((item: T, index: number) => Renderable) | null = null;
    /** Cómo se pinta cada elemento: texto (se escapa) o un nodo */
    get renderItem(): ((item: T, index: number) => Renderable) | null { return this._renderItem; }
    set renderItem(v: ((item: T, index: number) => Renderable) | null) { this._renderItem = v; if (this.isConnected) this.paint(); }
    private _renderSkeleton: ((index: number) => Renderable) | null = null;
    /** Cómo es cada elemento de carga (por defecto dos líneas grises) */
    get renderSkeleton(): ((index: number) => Renderable) | null { return this._renderSkeleton; }
    set renderSkeleton(v: ((index: number) => Renderable) | null) { this._renderSkeleton = v; if (this.isConnected) this.paint(); }
    private _renderError: ((retry: () => void, error: unknown) => Renderable) | null = null;
    /** Error a tu manera: recibe retry y el error */
    get renderError(): ((retry: () => void, error: unknown) => Renderable) | null { return this._renderError; }
    set renderError(v: ((retry: () => void, error: unknown) => Renderable) | null) { this._renderError = v; if (this.isConnected) this.paint(); }
    private _filterItems: ((item: T) => boolean) | null = null;
    /** Filtro local sobre los datos cargados (sin pedir a la API) */
    get filterItems(): ((item: T) => boolean) | null { return this._filterItems; }
    set filterItems(v: ((item: T) => boolean) | null) { this._filterItems = v; if (this.isConnected) this.paint(); }
    private _keyExtractor: ((item: T, index: number) => string) | null = null;
    /** La clave de cada elemento a tu manera (con `fetch`; con `store`, la del store) */
    get keyExtractor(): ((item: T, index: number) => string) | null { return this._keyExtractor; }
    set keyExtractor(v: ((item: T, index: number) => string) | null) { this._keyExtractor = v; if (this.isConnected) this.paint(); }
    private _params: Record<string, any> | undefined;
    /** Params iniciales del store propio (con `fetch`) */
    get params(): Record<string, any> | undefined { return this._params; }
    set params(v: Record<string, any> | undefined) { this._params = v; }

    /** El ListStore conectado (con `fetch`, el que crea la lista) */
    get store(): ListStore<T, any> | null {
        if (!this._store && this._fetch) this.createStore();
        return this._store;
    }
    set store(s: ListStore<T, any> | null) {
        if (s === this._store) return;
        this.ownStore = false;
        this.connectStore(s);
    }

    /** Función que pide una página: ({ page, pageSize, params, signal, reason }) => elementos o { data, hasMore, total } */
    get fetch() { return this._fetch; }
    set fetch(fn: ListStoreOptions<T, any>['fetch'] | null) {
        this._fetch = fn;
        if (this.ownStore && this._store && fn) {
            // La lista ya tiene su store: siempre usa la última función
            this._store.options = { ...this._store.options, fetch: fn };
        } else if (fn && !this._store && this.isConnected) {
            this.createStore();
        }
    }

    private createStore() {
        const num = (name: string) => { const v = Number(this.getAttribute(name)); return Number.isFinite(v) && v > 0 ? v : undefined; };
        const keyField = this.getAttribute('key-field') ?? undefined;
        const store = new ListStore<T, any>({
            fetch: (args) => this._fetch!(args),
            pageSize: num('page-size'),
            firstPage: this.hasAttribute('first-page') ? Number(this.getAttribute('first-page')) : undefined,
            params: this.params,
            keyField: keyField as keyof T | undefined,
            keyExtractor: this.keyExtractor ?? undefined,
            cacheKey: this.getAttribute('cache-key') ?? undefined,
            cacheStorage: this.getAttribute('cache-storage') === 'storage' ? 'storage' : 'memory',
        });
        this.ownStore = true;
        this.connectStore(store);
    }

    private connectStore(s: ListStore<T, any> | null) {
        this.unsubscribe?.();
        this.unsubscribe = null;
        this._store = s;
        for (const e of this.nodes.values()) e.light.forEach(n => n.remove());
        this.nodes.clear();
        if (this.listEl) this.listEl.replaceChildren();
        if (s && this.isConnected) {
            this.unsubscribe = s.subscribe(() => this.paint());
            if (this.getAttribute('auto-load') !== 'false' && s.status === 'idle') s.load();
        }
        if (this.shadowRoot && this.listEl) this.paint();
    }

    protected render() {
        const root = this.shadowRoot!;
        this.scroller = document.createElement('div');
        this.scroller.className = 'async-list-scroll';
        this.scroller.innerHTML = '<div class="status" part="status"></div><ul class="async-list-list" part="list" role="list"></ul>'
            + '<div class="footer" part="status"></div><div class="async-list-sentinel" aria-hidden="true"></div>';
        root.append(this.scroller);
        this.statusEl = this.scroller.querySelector('.status')!;
        this.listEl = this.scroller.querySelector('.async-list-list')!;
        this.footerEl = this.scroller.querySelector('.footer')!;
        this.sentinel = this.scroller.querySelector('.async-list-sentinel')!;
    }

    connectedCallback() {
        super.connectedCallback();
        // Con fetch y sin store: la lista crea el suyo
        if (!this._store && this._fetch) this.createStore();
        else if (this._store && !this.unsubscribe) this.connectStore(this._store);
        this.observe();
    }

    disconnectedCallback() {
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.observer?.disconnect();
        this.observer = null;
        if (this.hasAttribute('reset-on-unmount') || this.hasAttribute('reset-on-disconnect')) this._store?.reset({ params: 'initial' });
    }

    /** Scroll infinito: al ver el final (con 300 px de margen) pide la siguiente página */
    private observe() {
        this.observer?.disconnect();
        this.observer = null;
        if (typeof IntersectionObserver === 'undefined') return;
        this.observer = new IntersectionObserver((entries) => {
            this.endVisible = entries[entries.length - 1].isIntersecting;
            if (this.endVisible) this.loadMore();
        }, { root: this.hasAttribute('height') ? this.scroller : null, rootMargin: '300px' });
        this.observer.observe(this.sentinel);
    }

    protected update() {
        applyScheme(this.scroller, this.getAttribute('color-scheme'));
        const h = Number(this.getAttribute('height'));
        this.scroller.style.maxHeight = h > 0 ? `${h}px` : '';
        const min = Number(this.getAttribute('item-min-width'));
        this.listEl.classList.toggle('async-list-grid', min > 0);
        if (min > 0) this.listEl.style.setProperty('--min', `${min}px`);
        // La raíz del observador cambia con height
        if (this.isConnected && this.observer) this.observe();
        this.paint();
    }

    /* ----- Acciones ----- */

    /** Vuelve a pedir la primera página (lo que en el móvil es "tirar para refrescar") */
    refresh() { return this.store?.refresh() ?? Promise.resolve(); }
    /** Siguiente página (si hay más) */
    loadMore() { return this.store?.loadMore() ?? Promise.resolve(); }
    /** Repite lo que falló */
    retry() { return this.store?.retry() ?? Promise.resolve(); }
    /** Vuelve a pintar los elementos (p. ej. si renderItem depende de algo que cambió) */
    requestRender() {
        for (const e of this.nodes.values()) e.light.forEach(n => n.remove());
        this.nodes.clear();
        this.listEl?.replaceChildren();
        this.paint();
    }

    /* ----- Pintar ----- */

    private paint() {
        if (!this.listEl) return;
        const store = this._store;
        const state = store?.getState();
        const all = state?.data ?? [];
        const data = this.filterItems ? all.filter(this.filterItems) : all;
        const status = state?.status ?? 'idle';
        const firstLoad = data.length === 0 && (status === 'loading' || status === 'idle') && !!store;
        this.setAttribute('aria-busy', String(!!store?.busy));

        // Estado de la lista vacía: cargando, error o sin resultados
        this.transient.forEach(n => n.remove());
        this.transient = [];
        const box = this.statusEl;
        box.replaceChildren();
        if (data.length === 0) {
            if (firstLoad) box.append(this.loadingContent());
            else if (status === 'error') box.append(this.errorContent(state!.error, false));
            else if (status === 'success') box.append(this.emptyContent());
        }

        // Elementos: los que ya estaban (mismo elemento) se reutilizan, en orden
        const keyOf = (item: T, i: number) => store?.keyOf(item, i) ?? String(i);
        const next = new Map<string, { item: T; li: HTMLLIElement; light: Element[] }>();
        const children: HTMLLIElement[] = [];
        data.forEach((item, i) => {
            let key = keyOf(item, i);
            if (next.has(key)) key = `${key}#${i}`;
            let entry = this.nodes.get(key);
            if (!entry || entry.item !== item) {
                if (entry) entry.light.forEach(n => n.remove());
                const li = document.createElement('li');
                li.className = 'async-list-item';
                li.setAttribute('part', 'item');
                const light: Element[] = [];
                const content = this.renderItem ? this.renderItem(item, i) : (typeof item === 'object' ? JSON.stringify(item) : String(item));
                li.append(project(this, content, `item-${++this.slotCount}`, light));
                entry = { item, li, light };
            }
            next.set(key, entry);
            children.push(entry.li);
        });
        // Los que ya no están: fuera también sus nodos de la página
        for (const [k, old] of this.nodes) if (next.get(k) !== old) old.light.forEach(n => n.remove());
        this.nodes = next;
        // Solo se toca el DOM si cambió algo (así no se pierde el foco ni el scroll)
        const current = Array.from(this.listEl.children);
        if (current.length !== children.length || children.some((c, i) => current[i] !== c)) this.listEl.replaceChildren(...children);

        // Pie: cargando más, error al cargar más, final o "Cargar más" (sin IntersectionObserver)
        const foot = this.footerEl;
        foot.replaceChildren();
        if (data.length > 0) {
            if (status === 'loadingMore') foot.append(spinnerBox());
            else if (status === 'error') foot.append(this.errorContent(state!.error, true));
            else if (state && !state.hasMore) {
                if (this.querySelector('[slot="end"]')) foot.append(this.slotEl('end'));
                else if (this.getAttribute('end-text')) foot.append(this.textBox(this.getAttribute('end-text')!));
            } else if (state?.hasMore && !this.observer && status === 'success') {
                const wrap = document.createElement('div');
                wrap.className = 'async-list-st async-list-compact';
                wrap.append(linkButton(tr('Cargar más', 'Load more'), ICONS.chevronDown(14), () => this.loadMore(), 'more'));
                foot.append(wrap);
            }
        }
        if (state) this.emit('state-change', state);
        // La página llegó y el final sigue a la vista (la lista no llena el alto): la siguiente
        if (this.endVisible && status === 'success' && state?.hasMore) queueMicrotask(() => { if (this.endVisible) this.loadMore(); });
    }

    private slotEl(name: string) {
        const s = document.createElement('slot');
        s.name = name;
        return s;
    }

    private textBox(text: string) {
        const d = document.createElement('div');
        d.className = 'async-list-st async-list-compact';
        d.textContent = text;
        return d;
    }

    private loadingContent(): Node {
        if (this.querySelector('[slot="loading"]')) return this.slotEl('loading');
        const attr = this.getAttribute('skeleton');
        const count = attr === null ? (this.renderSkeleton ? 6 : 0) : Number(attr) > 0 ? Number(attr) : 6;
        if (!count) return spinnerBox(`${commonText('loading')}…`, false);
        const wrap = document.createElement('div');
        wrap.className = 'async-list-skeletons';
        wrap.setAttribute('aria-label', commonText('loading'));
        for (let i = 0; i < count; i++) {
            if (this.renderSkeleton) { wrap.append(project(this, this.renderSkeleton(i), `skeleton-${i}`, this.transient)); continue; }
            const s = document.createElement('div');
            s.className = 'async-list-skel';
            s.innerHTML = '<span class="async-list-sk" style="width:60%;height:14px"></span><span class="async-list-sk" style="width:90%;height:12px"></span>';
            wrap.append(s);
        }
        return wrap;
    }

    private errorContent(error: unknown, compact: boolean): Node {
        const retry = () => { this.retry(); };
        if (!compact && this.querySelector('[slot="error"]')) return this.slotEl('error');
        if (!compact && this.renderError) return project(this, this.renderError(retry, error), 'error-content', this.transient);
        return errorBox(retry, compact);
    }

    private emptyContent(): Node {
        if (this.querySelector('[slot="empty"]')) return this.slotEl('empty');
        const box = document.createElement('div');
        box.className = 'async-list-st';
        const i = document.createElement('span');
        i.className = 'async-list-ico';
        i.innerHTML = ICONS.inbox(40);
        const p = document.createElement('span');
        p.textContent = this.getAttribute('empty-text') ?? tr('Sin resultados', 'No results');
        box.append(i, p);
        return box;
    }
}

define('fs-async-list', FsAsyncList);

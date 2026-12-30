import { say } from './i18n';
import { FastleElement, css, define, tr, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { svgIcon } from './utils/image-editor-icons';
import { openOverlay, type OverlayHandle } from './utils/image-viewer-overlay';
import './spinner';
import { clamp } from './utils/helpers';

/** Un PDF: su url, con cabeceras (p. ej. Authorization), su base64 o sus bytes. */
export type PDFSource = string | { uri: string; headers?: Record<string, string> } | { base64: string } | ArrayBuffer | Uint8Array | Blob;

export type PDFViewerError = { code: 'password' | 'invalid' | 'network' | 'lib' | 'unknown'; message: string };

export interface PDFViewerOptions {
    password?: string;
    initialPage?: number;
    fit?: 'width' | 'page';
    spacing?: number;
    maxZoom?: number;
    showPageIndicator?: boolean;
    showSearch?: boolean;
    textSelection?: boolean;
    backgroundColor?: string;
}


/* ---------------- pdf.js (opcional) ---------------- */

let registered: any = null;
/**
 * Registra pdf.js:
 * registerPdfJs(await import('pdfjs-dist'), workerUrl). Sin pdf.js, <fs-pdf-viewer> usa el visor del navegador
 */
export function registerPdfJs(lib: any, workerSrc?: string): void {
    registered = lib;
    if (lib && workerSrc) lib.GlobalWorkerOptions.workerSrc = workerSrc;
    // Los que ya se abrieron con el visor del navegador pasan a pdf.js
    if (lib && typeof document !== 'undefined') document.querySelectorAll('fs-pdf-viewer').forEach((viewer) => (viewer as FsPdfViewer)._pdfJsReady?.());
}

/** La carpeta de pdfjs-dist (para el worker, cmaps y fuentes): la de pdfjs-url o la del import map, si se puede saber */
let customBase: string | null = null;
function pdfjsBase(): string | null {
    if (customBase) return customBase;
    try {
        const url = (import.meta as any).resolve?.('pdfjs-dist') as string | undefined;
        return url ? url.replace(/build\/[^/]+$/, '') : null;
    } catch { return null; }
}

let loading: Promise<any> | null = null;
/**
 * Carga pdf.js: import dinámico de la dependencia opcional 'pdfjs-dist' o, con `pdfjsUrl`,
 * desde esa carpeta de pdfjs-dist (`${pdfjsUrl}/build/pdf.min.mjs`). null si no está
 */
function loadPdfJs(workerSrc?: string | null, pdfjsUrl?: string | null): Promise<any> {
    if (registered) return Promise.resolve(registered);
    if (!loading) {
        const base = pdfjsUrl ? `${pdfjsUrl.replace(/\/$/, '')}/` : null;
        // Especificador en una variable: TypeScript y los bundlers no exigen el paquete (es opcional)
        const spec = base ? `${base}build/pdf.min.mjs` : 'pdfjs-dist';
        loading = import(/* @vite-ignore */ /* webpackIgnore: true */ spec).then((m: any) => {
            const lib = m?.getDocument ? m : m?.default ?? null;
            if (lib && base) customBase = base;
            return lib;
        }).catch(() => null);
    }
    return loading.then(lib => {
        if (registered) return registered;
        if (lib && !lib.GlobalWorkerOptions.workerSrc) {
            const base = pdfjsBase();
            lib.GlobalWorkerOptions.workerSrc = workerSrc || (base ? `${base}build/pdf.worker.min.mjs` : '');
        }
        return lib;
    });
}

/* ---------------- Búsqueda (sin distinguir mayúsculas ni acentos) ---------------- */

/** Una letra sin acento y en minúscula (mismo largo que el original: las posiciones siguen valiendo) */
function foldText(s: string): string {
    let o = '';
    for (const c of s) {
        const f = c.normalize('NFD').charAt(0).toLowerCase();
        o += c.length === 2 ? f.padEnd(2, ' ') : f;
    }
    return o;
}

const b64ToBytes = (b: string) => {
    const bin = atob(b.replace(/^data:[^,]*,/, '')), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
};

type Page = {
    num: number; page: any; w: number; h: number; el: HTMLDivElement; canvas: HTMLCanvasElement | null; scale: number;
    task: any; taskScale: number; links: boolean; textLayer: HTMLDivElement | null; textScale: number; textTask: any;
};
type Match = { page: number; rects: Rect[]; els: HTMLElement[] };
type Rect = { l: number; t: number; w: number; h: number };

const pdfViewerSheet = createComponentSheet(css`
:host{display:block;position:relative;height:520px;background:var(--bg,#525659);color:#fff;overflow:hidden;border-radius:inherit}
.pdf{position:absolute;inset:0}
.pdf-scroll{direction:ltr;position:absolute;inset:0;overflow:auto;outline:none;touch-action:pan-x pan-y;overscroll-behavior:contain}
.pdf-scroll:focus-visible{box-shadow:inset 0 0 0 3px color-mix(in srgb,var(--fs-primary-100) 60%,transparent)}
.pdf-pages{direction:ltr;position:relative;transform-origin:0 0}
.pdf-page{position:relative;margin:0 auto;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}
.pdf-page canvas{position:absolute;left:0;top:0;width:100%;height:100%}
.pdf-link{position:absolute;display:block;z-index:3;cursor:pointer}
.pdf-link:hover{background:rgba(0,100,255,.08)}
.pdf-hl{position:absolute;background:rgba(255,213,0,.45);mix-blend-mode:multiply;border-radius:2px;pointer-events:none;z-index:1}
.pdf-hl.pdf-cur{background:rgba(255,120,0,.6)}
.pdf-native{position:absolute;inset:0;width:100%;height:100%;border:0;background:var(--bg,#525659)}
:where(:host) button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:#fff;
  transition:background-color var(--fs-duration),box-shadow var(--fs-duration)}
:where(:host) button:focus-visible{box-shadow:0 0 0 3px color-mix(in srgb,var(--fs-primary-100) 60%,transparent)}
.pdf-round{width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.55)}
.pdf-round:hover{background:rgba(0,0,0,.75)}
.pdf-round[aria-pressed="true"]{background:rgba(255,255,255,.3)}
.pdf-top{position:absolute;top:8px;left:8px;right:8px;z-index:4;display:flex;align-items:center;gap:8px;pointer-events:none}
.pdf-top>*{pointer-events:auto}
.pdf-grow{flex:1;pointer-events:none}
.pdf-group{display:flex;align-items:center;gap:4px;padding:3px;border-radius:22px;background:rgba(0,0,0,.55)}
.pdf-group .pdf-round{width:32px;height:32px;background:transparent}
.pdf-group .pdf-round:hover{background:rgba(255,255,255,.15)}
.pdf-zoom-label{min-width:48px;text-align:center;font-size:12px;font-variant-numeric:tabular-nums}
.pdf-search{display:flex;align-items:center;gap:2px;padding-inline-start:12px;border-radius:20px;background:rgba(0,0,0,.72);flex:0 1 380px;min-width:0}
.pdf-search input{all:unset;flex:1;min-width:0;padding:8px 0;color:#fff;font-size:14px}
.pdf-search input::placeholder{color:rgba(255,255,255,.6)}
.pdf-search .pdf-round{background:transparent;width:34px;height:34px}
.pdf-search .pdf-round:hover{background:rgba(255,255,255,.15)}
.pdf-found{font-size:12px;color:#ddd;margin:0 4px;white-space:nowrap}
.pdf-found:empty{display:none}
.pdf-indicator{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);z-index:4;font-size:13px;padding:4px 12px;border-radius:12px;
  background:rgba(0,0,0,.6);pointer-events:none;font-variant-numeric:tabular-nums}
.pdf-center{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center}
.pdf-center .pdf-small{font-size:12px;color:#ddd;max-width:420px}
.pdf-pill{padding:8px 16px;border-radius:18px;background:rgba(255,255,255,.18)}
.pdf-pill:hover{background:rgba(255,255,255,.28)}
.pdf-veil{background:rgba(0,0,0,.35)}
.pdf-card{width:100%;max-width:340px;padding:18px;display:flex;flex-direction:column;gap:12px;text-align:start;border-radius:14px;
  background:var(--fs-surface);color:var(--fs-text);box-shadow:var(--fs-shadow)}
.pdf-card b{font-size:15px}
.pdf-card input{all:unset;box-sizing:border-box;height:38px;padding:0 10px;border:1px solid var(--fs-border);border-radius:var(--fs-radius);background:var(--fs-surface);color:var(--fs-text)}
.pdf-card input:focus{border-color:var(--fs-primary-100);box-shadow:0 0 0 3px color-mix(in srgb,var(--fs-primary-100) 25%,transparent)}
.pdf-card .pdf-bad{border-color:var(--fs-danger-100)}
.pdf-card .pdf-err{font-size:12px;color:var(--fs-danger-100)}
.pdf-card .pdf-row{display:flex;justify-content:flex-end;gap:8px}
.pdf-card button{padding:8px 12px;border-radius:var(--fs-radius);color:var(--fs-text);font-weight:600;font-size:14px}
.pdf-card button.pdf-primary{color:var(--fs-primary-100)}
.pdf-card button:hover{background:var(--fs-surface-50)}
:where(:host) [hidden]{display:none!important}
/* Capa de texto de pdf.js (seleccionar y copiar): el texto, transparente, encima del dibujo */
:where(:host) .textLayer{position:absolute;text-align:initial;inset:0;overflow:clip;opacity:1;line-height:1;letter-spacing:normal;word-spacing:normal;
  -webkit-text-size-adjust:none;text-size-adjust:none;forced-color-adjust:none;transform-origin:0 0;z-index:2;color-scheme:only light;
  --min-font-size:1;--text-scale-factor:calc(var(--total-scale-factor) * var(--min-font-size));--min-font-size-inv:calc(1 / var(--min-font-size))}
:where(:host) .textLayer span,:where(:host) .textLayer br{color:transparent;position:absolute;white-space:pre;cursor:text;transform-origin:0% 0%;user-select:text;-webkit-user-select:text}
:where(:host) .textLayer>:not(.markedContent),:where(:host) .textLayer .markedContent span:not(.markedContent){z-index:1;--font-height:0;font-size:calc(var(--text-scale-factor) * var(--font-height));
  --scale-x:1;--rotate:0deg;transform:rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv))}
:where(:host) .textLayer .markedContent{display:contents}
:where(:host) .textLayer ::selection{background:rgba(0,80,255,.3);color:transparent}
:where(:host) .textLayer br::selection{background:transparent}
:where(:host) .textLayer .endOfContent{display:block;position:absolute;inset:100% 0 0;z-index:0;cursor:default;user-select:none;-webkit-user-select:none}
:where(:host) .textLayer.selecting .endOfContent{top:0}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <iframe class="pdf-frame" src="factura.pdf">: con el visor del navegador */
    .pdf-frame { display: block; width: 100%; height: var(--height, 520px); border: 1px solid var(--fs-border); border-radius: var(--fs-radius); background: #525659; }
}
`);

/**
 * Visor de PDF: páginas con scroll (solo se dibujan las cercanas), zoom (botones,
 * Ctrl + rueda, pellizco y doble toque), enlaces, buscar texto, seleccionar y copiar, contraseña e indicador de página.
 * Usa pdf.js si está instalado (`npm i pdfjs-dist`, dependencia opcional que se carga solo al usarlo); si no,
 * muestra el PDF con el visor del navegador. Para abrirlo a pantalla completa: openPDFViewer(fuente, opciones).
 * @attr src - la url del PDF (o la propiedad `source`: url, { uri, headers }, { base64 }, bytes o Blob)
 * @attr password - contraseña (si no se da y el PDF la pide, se pregunta)
 * @attr initial-page - página con la que empieza (desde 1)
 * @attr fit - width (por defecto: las páginas ocupan el ancho) o page (se ve la página entera)
 * @attr spacing - separación entre páginas en px. Por defecto 8
 * @attr max-zoom - zoom máximo. Por defecto 5
 * @attr double-tap-zoom - zoom del doble toque / doble clic. Por defecto 2.5
 * @attr show-page-indicator, show-search, show-zoom, text-selection - con ="false" se quitan
 * @attr closable - botón de cerrar (lanza "close"); openPDFViewer lo pone solo
 * @attr background-color - fondo. Por defecto gris oscuro, como los visores de PDF
 * @attr worker-src - url del worker de pdf.js (si no se puede deducir)
 * @attr pdfjs-url - carpeta de pdfjs-dist de donde cargar pdf.js si no está instalado (p. ej. la de un CDN); sin pdf.js, el visor del navegador
 * @csspart base, scroll, page, toolbar, button, indicator, search
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires load - detail: { numPages, title } (numPages 0 con el visor del navegador)
 * @fires page-change - detail: { page, numPages }
 * @fires zoom-change - detail: { zoom }
 * @fires error - detail: { code, message }
 * @fires link-press - detail: { url }. Cancelable: sin cancelar, se abre en otra pestaña
 * @fires text-select - detail: { text } el texto seleccionado ('' al quitarlo)
 * @fires close
 * @example <fs-pdf-viewer src="/factura.pdf" style="height:600px"></fs-pdf-viewer>
 */
export class FsPdfViewer extends FastleElement {
    static upgradeProps = ['source'];
    static observedAttributes = ['src', 'password', 'initial-page', 'fit', 'spacing', 'max-zoom', 'double-tap-zoom', 'show-page-indicator',
        'show-search', 'show-zoom', 'text-selection', 'closable', 'background-color', 'worker-src', 'pdfjs-url'];
    static sheets = [pdfViewerSheet];
    static parts = ['base', 'button', 'indicator', 'page', 'scroll', 'search', 'toolbar', 'icon'];

    private _source: PDFSource | null = null;
    private lib: any = null;
    private doc: any = null;
    private pages: Page[] = [];
    private zoomV = 1;
    private baseScale = 1;
    private current = 0;
    private gen = 0;
    private frame = 0;
    private status: 'idle' | 'loading' | 'ready' | 'error' | 'password' | 'native' = 'idle';
    private pendingPassword: ((p: string) => void) | null = null;
    private loadKey = '';
    private textCache = new Map<number, { str: string; items: { start: number; it: any }[]; styles: any; tc: any }>();
    private hits: Match[] = [];
    private cur = -1;
    private searchSeq = 0;
    private blobUrl = '';
    private lastSel = '';
    private selTimer: ReturnType<typeof setTimeout> | undefined;
    private ruler: CanvasRenderingContext2D | null = null;
    // DOM
    private scroller!: HTMLDivElement;
    private pagesEl!: HTMLDivElement;
    private native!: HTMLIFrameElement;
    private indicator!: HTMLDivElement;
    private center!: HTMLDivElement;
    private top!: HTMLDivElement;
    private closeBtn!: HTMLButtonElement;
    private searchBtn!: HTMLButtonElement;
    private searchBar!: HTMLDivElement;
    private searchInput!: HTMLInputElement;
    private found!: HTMLSpanElement;
    private zoomGroup!: HTMLDivElement;
    private zoomLabel!: HTMLSpanElement;
    private fitBtn!: HTMLButtonElement;

    private onSelection = () => {
        clearTimeout(this.selTimer);
        this.selTimer = setTimeout(() => {
            const root = this.shadowRoot as any;
            const sel: Selection | null = (typeof root?.getSelection === 'function' ? root.getSelection() : null) ?? document.getSelection();
            if (!sel || (sel.rangeCount && !this.pagesEl.contains(sel.getRangeAt(0).startContainer) && this.lastSel === '')) return;
            const text = sel.rangeCount && this.pagesEl.contains(sel.getRangeAt(0).startContainer) ? sel.toString() : '';
            if (text !== this.lastSel) { this.lastSel = text; this.emit('text-select', { text }); }
        }, 250);
    };

    protected render() {
        const root = this.shadowRoot!;
        const base = document.createElement('div');
        base.className = 'pdf';
        base.setAttribute('part', 'base');
        base.innerHTML = `<div class="pdf-scroll" part="scroll" tabindex="0"><div class="pdf-pages"></div></div>`
            + `<iframe class="pdf-native" hidden></iframe>`
            + `<div class="pdf-top" part="toolbar"><button class="pdf-round close" part="button">${svgIcon('x', 22)}</button><span class="pdf-grow"></span>`
            + `<div class="pdf-search" part="search" hidden><input type="search" enterkeyhint="search"><span class="pdf-found" aria-live="polite"></span>`
            + `<button class="pdf-round prev" part="button">${svgIcon('chevron-up', 20)}</button><button class="pdf-round next" part="button">${svgIcon('chevron-down', 20)}</button>`
            + `<button class="pdf-round shut" part="button">${svgIcon('x', 18)}</button></div>`
            + `<button class="pdf-round open-search" part="button">${svgIcon('search', 20)}</button>`
            + `<div class="pdf-group zoom"><button class="pdf-round out" part="button">${svgIcon('zoom-out', 18)}</button><span class="pdf-zoom-label"></span>`
            + `<button class="pdf-round in" part="button">${svgIcon('zoom-in', 18)}</button><button class="pdf-round fit" part="button"></button></div></div>`
            + `<div class="pdf-indicator" part="indicator" hidden></div><div class="pdf-center" hidden></div>`;
        root.append(base);
        const q = <T extends Element>(s: string) => base.querySelector(s) as T;
        this.scroller = q('.pdf-scroll');
        this.pagesEl = q('.pdf-pages');
        this.native = q('.pdf-native');
        this.indicator = q('.pdf-indicator');
        this.center = q('.pdf-center');
        this.top = q('.pdf-top');
        this.closeBtn = q('.close');
        this.searchBtn = q('.open-search');
        this.searchBar = q('.pdf-search');
        this.searchInput = q('.pdf-search input');
        this.found = q('.pdf-found');
        this.zoomGroup = q('.zoom');
        this.zoomLabel = q('.pdf-zoom-label');
        this.fitBtn = q('.fit');
        const label = (el: Element, es: string, en: string) => { say(el, 'aria-label', es, en); say(el, 'title', es, en); };
        label(this.closeBtn, 'Cerrar', 'Close');
        label(this.searchBtn, 'Buscar', 'Search');
        label(q('.pdf-search .prev'), 'Resultado anterior', 'Previous match');
        label(q('.pdf-search .next'), 'Resultado siguiente', 'Next match');
        label(q('.pdf-search .shut'), 'Cerrar la búsqueda', 'Close search');
        label(q('.zoom .out'), 'Alejar', 'Zoom out');
        label(q('.zoom .in'), 'Acercar', 'Zoom in');
        say(this.searchInput, 'placeholder', 'Buscar', 'Search');
        say(this.searchInput, 'aria-label', 'Buscar en el PDF', 'Search in PDF');
        this.native.title = 'PDF';
        this.scroller.setAttribute('aria-label', 'PDF');

        this.closeBtn.addEventListener('click', () => this.emit('close'));
        this.searchBtn.addEventListener('click', () => this.openSearch());
        q('.pdf-search .shut').addEventListener('click', () => this.closeSearch());
        q('.pdf-search .prev').addEventListener('click', () => this.searchPrev());
        q('.pdf-search .next').addEventListener('click', () => (this.hits.length ? this.searchNext() : this.search(this.searchInput.value)));
        this.searchInput.addEventListener('input', () => { this.found.textContent = ''; this.clearHighlights(); this.hits = []; this.cur = -1; });
        this.searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (this.hits.length && this.searchInput.value.trim()) (e.shiftKey ? this.searchPrev() : this.searchNext());
                else this.search(this.searchInput.value);
            } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closeSearch(); }
        });
        q('.zoom .out').addEventListener('click', () => this.setZoom(this.zoomV / 1.25));
        q('.zoom .in').addEventListener('click', () => this.setZoom(this.zoomV * 1.25));
        this.fitBtn.addEventListener('click', () => this.setAttribute('fit', this.fit === 'width' ? 'page' : 'width'));

        this.scroller.addEventListener('scroll', () => this.schedule(), { passive: true });
        this.scroller.addEventListener('wheel', (e) => {
            // Ctrl + rueda (y el pellizco del trackpad): zoom hacia el puntero
            if (!e.ctrlKey || this.status !== 'ready') return;
            e.preventDefault();
            const r = this.scroller.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
            this.setZoom(this.zoomV * Math.exp(-e.deltaY * 0.01), this.scroller.scrollLeft + sx, this.scroller.scrollTop + sy, sx, sy);
        }, { passive: false });
        this.scroller.addEventListener('dblclick', (e) => {
            if (this.status !== 'ready' || (e.target as Element).closest?.('.textLayer span')) return;
            const r = this.scroller.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
            this.setZoom(this.zoomV > 1.01 ? 1 : this.doubleTapZoom, this.scroller.scrollLeft + sx, this.scroller.scrollTop + sy, sx, sy);
        });
        this.touchGestures();
        this.addEventListener('keydown', (e) => this.onKey(e));
        if (typeof ResizeObserver !== 'undefined') {
            new ResizeObserver(() => { if (this.status === 'ready') { const p = this.current; this.layout(); this.goToPage(p || 1); } }).observe(this);
        }
    }

    connectedCallback() {
        super.connectedCallback();
        document.addEventListener('selectionchange', this.onSelection);
    }
    disconnectedCallback() {
        document.removeEventListener('selectionchange', this.onSelection);
    }

    protected update() {
        this.style.setProperty('--bg', this.getAttribute('background-color') ?? '#525659');
        this.closeBtn.hidden = !this.hasAttribute('closable');
        const fit = this.fit;
        this.fitBtn.innerHTML = svgIcon(fit === 'width' ? 'fit-page' : 'fit-width', 18);
        this.fitBtn.setAttribute('aria-label', fit === 'width' ? tr('Ver la página entera', 'Fit page') : tr('Ajustar al ancho', 'Fit width'));
        this.fitBtn.title = this.fitBtn.getAttribute('aria-label')!;
        this.paintChrome();
        if (this.status === 'ready') { this.layout(); this.schedule(); }
        const key = this.sourceKey();
        if (key !== this.loadKey) { this.loadKey = key; this.load(); }
    }

    /* ---------- Propiedades ---------- */

    /** El PDF: url, { uri, headers }, { base64 }, bytes (ArrayBuffer / Uint8Array) o un Blob / File */
    get source(): PDFSource | null { return this._source ?? this.getAttribute('src'); }
    set source(v: PDFSource | null) { this._source = v; if (this.scroller) this.update(); }
    /** Ajuste de las páginas: "width" (al ancho, por defecto) o "page" (la página entera) */
    get fit(): 'width' | 'page' { return this.getAttribute('fit') === 'page' ? 'page' : 'width'; }
    set fit(v: 'width' | 'page' | null) { setAttr(this, 'fit', v); }
    /** Separación entre páginas, en px (atributo spacing, por defecto 8) */
    get spacing(): number { const v = Number(this.getAttribute('spacing')); return Number.isFinite(v) && this.hasAttribute('spacing') ? Math.max(0, v) : 8; }
    set spacing(v: number | string | null) { setAttr(this, 'spacing', v); }
    /** Zoom máximo (atributo max-zoom, por defecto 5) */
    get maxZoom(): number { return Number(this.getAttribute('max-zoom')) || 5; }
    set maxZoom(v: number | string | null) { setAttr(this, 'max-zoom', v); }
    /** Zoom al hacer doble toque (atributo double-tap-zoom, por defecto 2.5) */
    get doubleTapZoom(): number { return Number(this.getAttribute('double-tap-zoom')) || 2.5; }
    set doubleTapZoom(v: number | string | null) { setAttr(this, 'double-tap-zoom', v); }
    /** La página que se ve (desde 1) */
    get page() { return this.current; }
    get numPages() { return this.pages.length; }
    /** Zoom (1 = ajustado) */
    get zoom() { return this.zoomV; }
    private on(attr: string) { return this.getAttribute(attr) !== 'false'; }

    private sourceKey(): string {
        const s = this.source;
        if (!s) return '';
        if (typeof s === 'string') return `u:${s}|${this.getAttribute('password') ?? ''}`;
        if (typeof Blob !== 'undefined' && s instanceof Blob) return `blob:${s.size}:${(s as any).name ?? ''}:${this.uid(s)}`;
        if (s instanceof ArrayBuffer || ArrayBuffer.isView(s)) return `bytes:${this.uid(s)}`;
        if ('base64' in s) return `b64:${s.base64.length}:${s.base64.slice(0, 64)}`;
        const u = s as { uri: string; headers?: Record<string, string> };
        return `u:${u.uri}|${JSON.stringify(u.headers ?? {})}`;
    }
    private ids = new WeakMap<object, number>();
    private nextId = 0;
    private uid(o: object) { if (!this.ids.has(o)) this.ids.set(o, ++this.nextId); return this.ids.get(o)!; }

    /* ---------- Cargar ---------- */

    private async load() {
        const my = ++this.gen;
        this.closeDoc();
        const src = this.source;
        if (!src) { this.setStatus('idle'); return; }
        this.setStatus('loading');
        const lib = await loadPdfJs(this.getAttribute('worker-src'), this.getAttribute('pdfjs-url'));
        if (my !== this.gen) return;
        if (!lib) { await this.openNative(src, my); return; }
        this.lib = lib;
        let params: any;
        try { params = await this.params(src); } catch (e: any) { if (my === this.gen) this.fail('network', e); return; }
        if (my !== this.gen) return;
        const base = pdfjsBase();
        const task = lib.getDocument({
            ...params, password: this.getAttribute('password') || undefined, isEvalSupported: false, enableXfa: false,
            ...(base ? { cMapUrl: `${base}cmaps/`, cMapPacked: true, standardFontDataUrl: `${base}standard_fonts/`, wasmUrl: `${base}wasm/` } : {}),
        });
        task.onPassword = (update: (p: string) => void, reason: number) => {
            if (my !== this.gen) return;
            this.pendingPassword = update;
            this.askPassword(reason === 2);
        };
        try {
            const doc = await task.promise;
            if (my !== this.gen) { doc.destroy(); return; }
            this.doc = doc;
            // Los tamaños de todas las páginas (para saber cuánto ocupa cada una antes de dibujarla)
            const list = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
            if (my !== this.gen) return;
            this.pages = list.map((pg: any, i: number) => {
                const vp = pg.getViewport({ scale: 1 });
                const el = document.createElement('div');
                el.className = 'pdf-page';
                el.setAttribute('part', 'page');
                el.setAttribute('role', 'img');
                say(el, 'aria-label', 'Página {{n}}', 'Page {{n}}', { n: i + 1 });
                this.pagesEl.append(el);
                return { num: i + 1, page: pg, w: vp.width, h: vp.height, el, canvas: null, scale: 0, task: null, taskScale: 0, links: false, textLayer: null, textScale: 0, textTask: null };
            });
            this.setStatus('ready');
            this.layout();
            this.goToPage(Number(this.getAttribute('initial-page')) || 1);
            this.update$();
            let title: string | undefined;
            try { const m = await doc.getMetadata(); title = m?.info?.Title || undefined; } catch { /* sin metadatos */ }
            if (my === this.gen) this.emit('load', { numPages: doc.numPages, title });
        } catch (e: any) {
            if (my !== this.gen) return;
            const n = e?.name;
            this.fail(n === 'PasswordException' ? 'password' : n === 'InvalidPDFException' ? 'invalid'
                : /Missing|Response/.test(n ?? '') ? 'network' : 'unknown', e);
        }
    }

    private async params(src: PDFSource): Promise<any> {
        if (typeof src === 'string') return { url: src };
        if (typeof Blob !== 'undefined' && src instanceof Blob) return { data: new Uint8Array(await src.arrayBuffer()) };
        if (src instanceof ArrayBuffer) return { data: new Uint8Array(src.slice(0)) };
        if (ArrayBuffer.isView(src)) return { data: new Uint8Array(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength) as ArrayBuffer) };
        if ('base64' in src) return { data: b64ToBytes(src.base64) };
        const u = src as { uri: string; headers?: Record<string, string> };
        return { url: u.uri, httpHeaders: u.headers };
    }

    /** @internal Lo llama registerPdfJs */
    _pdfJsReady() { if (this.status === 'native') void this.load(); }

    /** Sin pdf.js: el visor del navegador en un <iframe> */
    private async openNative(src: PDFSource, my: number) {
        let url = '';
        try {
            if (typeof src === 'string') url = src;
            else if ('uri' in (src as any) && !(src as any).headers) url = (src as any).uri;
            else {
                let blob: Blob;
                if (typeof Blob !== 'undefined' && src instanceof Blob) blob = src;
                else if (src instanceof ArrayBuffer || ArrayBuffer.isView(src)) blob = new Blob([src as BlobPart], { type: 'application/pdf' });
                else if ('base64' in (src as any)) blob = new Blob([b64ToBytes((src as any).base64) as BlobPart], { type: 'application/pdf' });
                else {
                    // Con cabeceras: se descarga aquí (el <iframe> no puede mandarlas)
                    const s = src as { uri: string; headers?: Record<string, string> };
                    const res = await fetch(s.uri, { headers: s.headers });
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    blob = new Blob([await res.arrayBuffer()], { type: 'application/pdf' });
                }
                this.blobUrl = URL.createObjectURL(blob);
                url = this.blobUrl;
            }
        } catch (e: any) { if (my === this.gen) this.fail('network', e); return; }
        if (my !== this.gen) return;
        const page = Number(this.getAttribute('initial-page')) || 1;
        this.native.src = page > 1 && !url.includes('#') ? `${url}#page=${page}` : url;
        this.setStatus('native');
        this.emit('load', { numPages: 0, title: undefined });
    }

    private closeDoc() {
        for (const p of this.pages) { try { p.task?.cancel(); } catch { /* ya terminó */ } this.release(p); }
        this.pages = [];
        this.pagesEl?.replaceChildren();
        this.textCache.clear();
        this.hits = [];
        this.cur = -1;
        this.current = 0;
        this.zoomV = 1;
        this.pendingPassword = null;
        if (this.doc) { try { this.doc.destroy(); } catch { /* nada */ } this.doc = null; }
        if (this.blobUrl) { URL.revokeObjectURL(this.blobUrl); this.blobUrl = ''; }
        if (this.native) { this.native.removeAttribute('src'); }
    }

    private fail(code: PDFViewerError['code'], e: unknown) {
        const message = String((e as any)?.message ?? e ?? code);
        this.setStatus('error');
        this.center.hidden = false;
        this.center.className = 'pdf-center';
        this.center.innerHTML = `${svgIcon('file-alert', 42, 1.6)}<div></div><div class="pdf-small"></div>`;
        this.center.children[1].textContent = tr('No se pudo abrir el PDF', 'Could not open the PDF');
        this.center.children[2].textContent = message;
        if (code !== 'invalid') {
            const retry = document.createElement('button');
            retry.className = 'pdf-pill';
            retry.textContent = tr('Reintentar', 'Retry');
            retry.addEventListener('click', () => this.load());
            this.center.append(retry);
        }
        this.emit('error', { code, message } satisfies PDFViewerError);
    }

    /** Contraseña: si no vino en el atributo, se pregunta */
    private askPassword(wrong: boolean) {
        this.setStatus('password');
        this.center.hidden = false;
        this.center.className = 'pdf-center pdf-veil';
        const form = document.createElement('form');
        form.className = 'pdf-card';
        form.innerHTML = `<b></b><input type="password" autocomplete="current-password"><span class="pdf-err" hidden></span>`
            + `<div class="pdf-row"><button type="button" class="cancel"></button><button type="submit" class="pdf-primary"></button></div>`;
        const input = form.querySelector('input')!;
        form.querySelector('b')!.textContent = tr('Este PDF tiene contraseña', 'This PDF is password protected');
        input.placeholder = tr('Contraseña', 'Password');
        say(input, 'aria-label', 'Contraseña', 'Password');
        const err = form.querySelector<HTMLSpanElement>('.pdf-err')!;
        err.textContent = tr('Contraseña incorrecta', 'Wrong password');
        err.hidden = !wrong;
        input.classList.toggle('pdf-bad', wrong);
        const cancel = form.querySelector<HTMLButtonElement>('.cancel')!;
        cancel.textContent = tr('Cancelar', 'Cancel');
        cancel.hidden = !this.hasAttribute('closable');
        cancel.addEventListener('click', () => this.emit('close'));
        form.querySelector<HTMLButtonElement>('.pdf-primary')!.textContent = tr('Abrir', 'Open');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const update = this.pendingPassword;
            this.pendingPassword = null;
            this.setStatus('loading');
            update?.(input.value);
        });
        this.center.replaceChildren(form);
        requestAnimationFrame(() => input.focus());
    }

    private setStatus(s: typeof this.status) {
        this.status = s;
        if (!this.center) return;
        if (s === 'loading') {
            this.center.hidden = false;
            this.center.className = 'pdf-center';
            this.center.innerHTML = '<fs-spinner color-scheme="white"></fs-spinner>';
        } else if (s === 'ready' || s === 'native' || s === 'idle') {
            this.center.hidden = true;
            this.center.replaceChildren();
        }
        this.native.hidden = s !== 'native';
        this.scroller.hidden = s === 'native';
        this.paintChrome();
    }

    private paintChrome() {
        if (!this.top) return;
        const ready = this.status === 'ready';
        this.searchBtn.hidden = !ready || !this.on('show-search') || !this.searchBar.hidden;
        if (!ready || !this.on('show-search')) this.searchBar.hidden = true;
        this.zoomGroup.hidden = !ready || !this.on('show-zoom');
        this.zoomLabel.textContent = `${Math.round(this.zoomV * 100)}%`;
        this.indicator.hidden = !ready || !this.on('show-page-indicator') || !this.pages.length;
        this.indicator.textContent = `${this.current || 1} / ${this.pages.length}`;
    }

    /* ---------- Tamaños y dibujo (solo las páginas cerca de la vista; las lejanas se sueltan) ---------- */

    private layout() {
        if (!this.pages.length) return;
        const cw = this.scroller.clientWidth || 800, ch = this.scroller.clientHeight || 600, sp = this.spacing;
        const maxW = Math.max(...this.pages.map(p => p.w));
        this.baseScale = this.fit === 'page' ? Math.min((cw - sp * 2) / maxW, (ch - sp * 2) / this.pages[0].h) : (cw - sp * 2) / maxW;
        const s = this.baseScale * this.zoomV;
        this.pagesEl.style.padding = `${sp}px 0`;
        this.pagesEl.style.width = `${Math.max(cw, maxW * s + sp * 2)}px`;
        this.pages.forEach((p, i) => {
            p.el.style.width = `${Math.floor(p.w * s)}px`;
            p.el.style.height = `${Math.floor(p.h * s)}px`;
            p.el.style.marginBottom = i < this.pages.length - 1 ? `${sp}px` : '0';
        });
    }

    private release(p: Page) {
        if (p.canvas) { p.canvas.width = 0; p.canvas.height = 0; p.canvas.remove(); p.canvas = null; }
        p.scale = 0;
        this.dropText(p);
    }

    private dropText(p: Page) {
        try { p.textTask?.cancel?.(); } catch { /* nada */ }
        p.textTask = null;
        p.textLayer?.remove();
        p.textLayer = null;
        p.textScale = 0;
    }

    /** Capa de texto: el texto de la página, invisible y encima del dibujo, para seleccionarlo y copiarlo */
    private addText(p: Page) {
        const s = this.baseScale * this.zoomV;
        if (!this.on('text-selection') || !this.lib?.TextLayer || (p.textLayer && Math.abs(p.textScale - s) / s < 0.01)) return;
        this.dropText(p);
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        layer.style.setProperty('--total-scale-factor', String(s));
        layer.style.setProperty('--scale-factor', String(s));
        layer.style.setProperty('--scale-round-x', '1px');
        layer.style.setProperty('--scale-round-y', '1px');
        p.textLayer = layer;
        p.textScale = s;
        p.el.append(layer);
        this.pageText(p).then(t => {
            if (p.textLayer !== layer) return;
            const tl = new this.lib.TextLayer({ textContentSource: t.tc, container: layer, viewport: p.page.getViewport({ scale: s }) });
            p.textTask = tl;
            return tl.render().then(() => {
                // Al final de la capa: al arrastrar la selección más allá del texto no se salta a otra página
                const end = document.createElement('div');
                end.className = 'endOfContent';
                layer.append(end);
            });
        }).catch(() => { /* la página se soltó */ });
    }

    private renderPage(p: Page) {
        const dpr = window.devicePixelRatio || 1;
        // A la resolución de la pantalla (con zoom), con un tope de píxeles: más allá se estira
        const s = Math.min(this.baseScale * this.zoomV * dpr, Math.sqrt(16e6 / (p.w * p.h)));
        if (p.scale && Math.abs(p.scale - s) / s < 0.05) { this.addText(p); return; }
        if (p.task) { if (Math.abs(p.taskScale - s) / s < 0.05) return; try { p.task.cancel(); } catch { /* nada */ } }
        const vp = p.page.getViewport({ scale: s });
        const c = document.createElement('canvas');
        c.width = Math.floor(vp.width);
        c.height = Math.floor(vp.height);
        const task = p.page.render({ canvas: c, viewport: vp });
        p.task = task;
        p.taskScale = s;
        task.promise.then(() => {
            p.task = null;
            // Se cambia cuando la nueva ya está (sin parpadeo en blanco al hacer zoom)
            if (p.canvas) { p.canvas.width = 0; p.canvas.remove(); }
            p.el.prepend(c);
            p.canvas = c;
            p.scale = s;
        }).catch(() => { if (p.task === task) p.task = null; });
        if (!p.links) this.addLinks(p);
        this.addText(p);
    }

    private update$() {
        this.frame = 0;
        if (!this.pages.length) return;
        const top = this.scroller.scrollTop, h = this.scroller.clientHeight || 600, mid = top + h / 2;
        let best = 0, bestD = Infinity;
        this.pages.forEach((p, i) => {
            const y = p.el.offsetTop, ph = p.el.offsetHeight;
            if (y + ph >= top - h && y <= top + h * 2) this.renderPage(p);
            else if (y + ph < top - h * 3 || y > top + h * 4) { try { p.task?.cancel(); } catch { /* nada */ } p.task = null; this.release(p); }
            const d = mid < y ? y - mid : mid > y + ph ? mid - y - ph : 0;
            if (d < bestD) { bestD = d; best = i; }
        });
        if (best + 1 !== this.current) {
            this.current = best + 1;
            this.paintChrome();
            this.emit('page-change', { page: this.current, numPages: this.pages.length });
        }
    }

    private schedule() {
        if (this.frame || this.status !== 'ready') return;
        this.frame = requestAnimationFrame(() => this.update$());
    }

    /** Va a una página (desde 1); y: altura dentro de la página (0 arriba, 1 abajo) */
    goToPage(n: number, y = 0) {
        const p = this.pages[clamp(Math.round(n) - 1, 0, this.pages.length - 1)];
        if (!p) return;
        this.scroller.scrollTop = p.el.offsetTop - this.spacing / 2 + y * p.el.offsetHeight;
        // Sin layout (pruebas) el scroll no cambia: la página actual se pone igual
        if (!this.scroller.clientHeight && p.num !== this.current) {
            this.current = p.num;
            this.paintChrome();
            this.emit('page-change', { page: p.num, numPages: this.pages.length });
        }
        this.schedule();
    }
    nextPage() { this.goToPage((this.current || 1) + 1); }
    prevPage() { this.goToPage((this.current || 1) - 1); }

    /* ---------- Enlaces ---------- */

    private pct(p: Page, r: number[]): Rect {
        const vp = p.page.getViewport({ scale: 1 }), q = vp.convertToViewportRectangle(r);
        const x = Math.min(q[0], q[2]), y = Math.min(q[1], q[3]);
        return { l: x / vp.width * 100, t: y / vp.height * 100, w: Math.abs(q[2] - q[0]) / vp.width * 100, h: Math.abs(q[3] - q[1]) / vp.height * 100 };
    }
    private place(el: HTMLElement, r: Rect) {
        el.style.left = `${r.l}%`; el.style.top = `${r.t}%`; el.style.width = `${r.w}%`; el.style.height = `${r.h}%`;
    }
    private async goDest(dest: any) {
        try {
            const exp = typeof dest === 'string' ? await this.doc.getDestination(dest) : dest;
            if (!exp?.length) return;
            const ref = exp[0];
            const i = typeof ref === 'object' ? await this.doc.getPageIndex(ref) : ref;
            const p = this.pages[i];
            let y = 0;
            // /XYZ izquierda arriba zoom: ir a esa altura de la página
            if (p && exp[1]?.name === 'XYZ' && exp[3] != null) y = clamp(1 - exp[3] / p.h, 0, 1);
            this.goToPage(i + 1, y);
        } catch { /* destino roto */ }
    }
    private addLinks(p: Page) {
        p.links = true;
        p.page.getAnnotations({ intent: 'display' }).then((list: any[]) => {
            for (const a of list) {
                if (a.subtype !== 'Link' || !(a.url || a.unsafeUrl || a.dest)) continue;
                const el = document.createElement('a');
                el.className = 'pdf-link';
                const url = a.url || a.unsafeUrl;
                if (url && /^(https?:|mailto:|tel:)/i.test(url)) { el.href = url; el.title = url; }
                else if (!url) say(el, 'aria-label', 'Ir a la página', 'Go to page');
                this.place(el, this.pct(p, a.rect));
                el.addEventListener('click', (e) => {
                    e.preventDefault();
                    if (url) {
                        // Solo webs, correo y teléfono; y si no lo cancelan, en otra pestaña
                        if (this.emit('link-press', { url }) && /^(https?:|mailto:|tel:)/i.test(url)) window.open(url, '_blank', 'noopener,noreferrer');
                    } else this.goDest(a.dest);
                });
                p.el.append(el);
            }
        }).catch(() => { /* sin anotaciones */ });
    }

    /* ---------- Zoom ---------- */

    /** Zoom (1 = ajustado). fx/fy: punto del contenido que se queda bajo sx/sy (de la vista) */
    setZoom(z: number, fx?: number, fy?: number, sx?: number, sy?: number) {
        z = clamp(z, 1, this.maxZoom);
        if (!this.pages.length) { this.zoomV = z; return; }
        if (fx == null || fy == null || sx == null || sy == null) {
            sx = this.scroller.clientWidth / 2; sy = this.scroller.clientHeight / 2;
            fx = this.scroller.scrollLeft + sx; fy = this.scroller.scrollTop + sy;
        }
        const k = z / this.zoomV;
        this.zoomV = z;
        this.layout();
        // El punto que había bajo el puntero se queda bajo el puntero
        this.scroller.scrollLeft = fx * k - sx;
        this.scroller.scrollTop = fy * k - sy;
        this.paintChrome();
        this.schedule();
        this.emit('zoom-change', { zoom: z });
    }
    zoomIn() { this.setZoom(this.zoomV * 1.25); }
    zoomOut() { this.setZoom(this.zoomV / 1.25); }

    /** Dos dedos (se estira con CSS mientras se pellizca y se vuelve a dibujar al soltar) y doble toque */
    private touchGestures() {
        let pinch: any = null, tap: any = null, lastTap: any = null;
        const dist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const rel = (x: number, y: number) => { const r = this.scroller.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; };
        const endPinch = () => {
            const p = pinch; pinch = null; this.pagesEl.style.transform = '';
            if (p && Math.abs(p.s - 1) > 0.01) this.setZoom(p.z0 * p.s, p.fx, p.fy, p.sx, p.sy);
        };
        this.scroller.addEventListener('touchstart', (e) => {
            if (this.status !== 'ready') return;
            if (e.touches.length === 2) {
                const a = e.touches[0], b = e.touches[1], m = rel((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
                pinch = { d0: dist(a, b) || 1, z0: this.zoomV, s: 1, sx: m.x, sy: m.y, fx: this.scroller.scrollLeft + m.x, fy: this.scroller.scrollTop + m.y };
                this.pagesEl.style.transformOrigin = `${pinch.fx}px ${pinch.fy}px`;
                tap = null;
                e.preventDefault();
            } else if (e.touches.length === 1) tap = { ...rel(e.touches[0].clientX, e.touches[0].clientY), t: Date.now() };
        }, { passive: false });
        this.scroller.addEventListener('touchmove', (e) => {
            if (pinch && e.touches.length === 2) {
                e.preventDefault();
                pinch.s = clamp(dist(e.touches[0], e.touches[1]) / pinch.d0, 1 / pinch.z0, this.maxZoom / pinch.z0);
                this.pagesEl.style.transform = `scale(${pinch.s})`;
            } else if (tap) {
                const p = rel(e.touches[0].clientX, e.touches[0].clientY);
                if (Math.abs(p.x - tap.x) + Math.abs(p.y - tap.y) > 12) tap = null;
            }
        }, { passive: false });
        this.scroller.addEventListener('touchend', (e) => {
            if (pinch) { if (e.touches.length < 2) endPinch(); return; }
            if (!tap || e.touches.length) return;
            const t = tap; tap = null;
            if (Date.now() - t.t > 300) return;
            if (lastTap && Date.now() - lastTap.t < 320 && Math.abs(lastTap.x - t.x) + Math.abs(lastTap.y - t.y) < 30) {
                // Doble toque: acercar ahí, o volver a ajustado
                lastTap = null;
                e.preventDefault();
                this.setZoom(this.zoomV > 1.01 ? 1 : this.doubleTapZoom, this.scroller.scrollLeft + t.x, this.scroller.scrollTop + t.y, t.x, t.y);
            } else lastTap = t;
        });
        this.scroller.addEventListener('touchcancel', () => { if (pinch) endPinch(); tap = null; });
    }

    /* ---------- Buscar ---------- */

    private async pageText(p: Page) {
        const cached = this.textCache.get(p.num);
        if (cached) return cached;
        const tc = await p.page.getTextContent();
        const items: { start: number; it: any }[] = [];
        let str = '';
        for (const it of tc.items) {
            if (it.str == null) continue;
            items.push({ start: str.length, it });
            str += it.str + (it.hasEOL ? ' ' : '');
        }
        const t = { str: foldText(str), items, styles: tc.styles, tc };
        this.textCache.set(p.num, t);
        return t;
    }

    private measure(s: string, serif: boolean) {
        if (!this.ruler) this.ruler = document.createElement('canvas').getContext?.('2d') ?? null;
        if (!this.ruler) return s.length;
        this.ruler.font = `100px ${serif ? 'serif' : 'sans-serif'}`;
        return this.ruler.measureText(s).width;
    }

    /** Rectángulos (en % de la página) de un trozo del texto */
    private rectsOf(p: Page, t: { items: { start: number; it: any }[]; styles: any }, start: number, end: number): Rect[] {
        const vp = p.page.getViewport({ scale: 1 }), out: Rect[] = [], styles = t.styles || {};
        for (const x of t.items) {
            const it = x.it, len = it.str.length, a = Math.max(start, x.start), b = Math.min(end, x.start + len);
            if (b <= a || !len) continue;
            const m = this.lib.Util.transform(vp.transform, it.transform), fh = Math.hypot(m[2], m[3]), W = it.width * vp.scale;
            const st = styles[it.fontName], serif = !!st && /serif/i.test(st.fontFamily) && !/sans/i.test(st.fontFamily), full = this.measure(it.str, serif) || 1;
            const x0 = this.measure(it.str.slice(0, a - x.start), serif) / full * W, x1 = this.measure(it.str.slice(0, b - x.start), serif) / full * W;
            out.push({ l: (m[4] + x0) / vp.width * 100, t: (m[5] - fh) / vp.height * 100, w: (x1 - x0) / vp.width * 100, h: fh * 1.2 / vp.height * 100 });
        }
        return out;
    }

    private clearHighlights() { for (const h of Array.from(this.pagesEl.querySelectorAll('.pdf-hl'))) h.remove(); }

    private showMatch() {
        for (const el of Array.from(this.pagesEl.querySelectorAll('.pdf-hl.pdf-cur'))) el.className = 'pdf-hl';
        const m = this.hits[this.cur];
        this.found.textContent = this.hits.length ? `${this.cur + 1}/${this.hits.length}` : tr('Sin resultados', 'No results');
        if (!m) return;
        for (const el of m.els) el.className = 'pdf-hl pdf-cur';
        const p = this.pages[m.page - 1], r = m.rects[0];
        this.scroller.scrollTop = p.el.offsetTop + r.t / 100 * p.el.offsetHeight - this.scroller.clientHeight / 3;
        this.scroller.scrollLeft = Math.max(0, p.el.offsetLeft + r.l / 100 * p.el.offsetWidth - this.scroller.clientWidth / 3);
    }

    /** Busca un texto (sin distinguir mayúsculas ni acentos): devuelve cuántas veces aparece y va a la primera */
    async search(query: string): Promise<number> {
        this.clearHighlights();
        this.hits = [];
        this.cur = -1;
        const needle = foldText(String(query ?? '').trim()), my = ++this.searchSeq, gen = this.gen;
        if (!needle || !this.doc) { this.found.textContent = ''; return 0; }
        for (const p of this.pages) {
            const t = await this.pageText(p);
            if (my !== this.searchSeq || gen !== this.gen) return 0;
            for (let at = t.str.indexOf(needle); at >= 0; at = t.str.indexOf(needle, at + needle.length)) {
                const rects = this.rectsOf(p, t, at, at + needle.length);
                if (!rects.length) continue;
                const els = rects.map(r => { const el = document.createElement('div'); el.className = 'pdf-hl'; this.place(el, r); p.el.append(el); return el; });
                this.hits.push({ page: p.num, rects, els });
            }
        }
        this.cur = this.hits.length ? 0 : -1;
        this.showMatch();
        return this.hits.length;
    }
    searchNext() { if (!this.hits.length) return; this.cur = (this.cur + 1) % this.hits.length; this.showMatch(); }
    searchPrev() { if (!this.hits.length) return; this.cur = (this.cur - 1 + this.hits.length) % this.hits.length; this.showMatch(); }
    clearSearch() { this.clearHighlights(); this.hits = []; this.cur = -1; if (this.found) this.found.textContent = ''; }
    /** Quita la selección de texto */
    clearSelection() { ((this.shadowRoot as any).getSelection?.() ?? document.getSelection())?.removeAllRanges(); }

    private openSearch() {
        if (this.status !== 'ready' || !this.on('show-search')) return;
        this.searchBar.hidden = false;
        this.paintChrome();
        this.searchInput.focus();
        this.searchInput.select();
    }
    private closeSearch() {
        this.searchBar.hidden = true;
        this.searchInput.value = '';
        this.clearSearch();
        this.paintChrome();
        this.searchBtn.focus();
    }

    /** El foco va a las páginas (así funcionan el teclado y el scroll con flechas) */
    focus(options?: FocusOptions) { this.ensureRendered(); (this.scroller.hidden ? this.native : this.scroller).focus(options); }

    private onKey(e: KeyboardEvent) {
        if (this.status !== 'ready') { if (e.key === 'Escape' && this.hasAttribute('closable')) this.emit('close'); return; }
        const inInput = (e.composedPath()[0] as HTMLElement)?.tagName === 'INPUT';
        const ctrl = e.ctrlKey || e.metaKey;
        if (ctrl && e.key.toLowerCase() === 'f') { e.preventDefault(); this.openSearch(); return; }
        if (inInput) return;
        if (ctrl && (e.key === '+' || e.key === '=')) { e.preventDefault(); this.zoomIn(); return; }
        if (ctrl && e.key === '-') { e.preventDefault(); this.zoomOut(); return; }
        if (ctrl && e.key === '0') { e.preventDefault(); this.setZoom(1); return; }
        if (ctrl || e.altKey) return;
        const map: Record<string, () => void> = {
            '+': () => this.zoomIn(), '=': () => this.zoomIn(), '-': () => this.zoomOut(), '0': () => this.setZoom(1),
            Home: () => this.goToPage(1), End: () => this.goToPage(this.pages.length),
            n: () => this.nextPage(), j: () => this.nextPage(), p: () => this.prevPage(), k: () => this.prevPage(),
            Escape: () => { if (this.hasAttribute('closable')) this.emit('close'); },
        };
        const fn = map[e.key];
        if (fn) { e.preventDefault(); fn(); }
    }
}

define('fs-pdf-viewer', FsPdfViewer);

/**
 * Abre el visor de PDF a pantalla completa (con botón de cerrar; Esc también cierra)
 * @example openPDFViewer('/manual.pdf', { initialPage: 3 })
 */
export function openPDFViewer(source: PDFSource, options: PDFViewerOptions = {}): OverlayHandle<null> {
    const el = document.createElement('fs-pdf-viewer') as FsPdfViewer;
    el.setAttribute('closable', '');
    const set = (attr: string, v: unknown) => { if (v != null) el.setAttribute(attr, String(v)); };
    set('password', options.password);
    set('initial-page', options.initialPage);
    set('fit', options.fit);
    set('spacing', options.spacing);
    set('max-zoom', options.maxZoom);
    set('background-color', options.backgroundColor);
    if (options.showPageIndicator === false) el.setAttribute('show-page-indicator', 'false');
    if (options.showSearch === false) el.setAttribute('show-search', 'false');
    if (options.textSelection === false) el.setAttribute('text-selection', 'false');
    el.source = source;
    // El visor gestiona Esc (primero cierra la búsqueda)
    const handle = openOverlay<null>(el, { label: 'PDF', background: options.backgroundColor ?? '#525659', escape: false });
    el.addEventListener('close', () => handle.close(null));
    return handle;
}

import { FastleElement, applyScheme, css, define, commonText } from './utils/base';
import { schemeCss, schemeOf } from './utils/scheme';
import { createComponentSheet } from './utils/styles';

/** Tamaños en px. small / large: 20 y 36 */
const SIZES: Record<string, number> = { small: 20, md: 24, large: 36 };

const spinnerSheet = createComponentSheet(css`
:host{display:inline-flex;vertical-align:middle;line-height:0}
/* <span class="spinner spinner-lg spinner-danger" role="status" aria-label="Cargando"></span> */
.spinner{display:inline-block;width:var(--spinner-size,24px);height:var(--spinner-size,24px);border-radius:50%;
  border:var(--spinner-width,3px) solid var(--spinner-track,var(--fs-border));border-top-color:var(--spinner-color,var(--c-100));animation:fs-spin .8s linear infinite}
.spinner-sm{--spinner-size:16px;--spinner-width:2px}
.spinner-lg{--spinner-size:36px;--spinner-width:4px}
.spinner-xl{--spinner-size:48px;--spinner-width:5px}
.spinner-slow{animation-duration:1.6s}
.spinner-fast{animation-duration:.4s}
${schemeCss('spinner')}
@keyframes fs-spin{to{transform:rotate(360deg)}}
:where(:root) {
    /* A pantalla completa: <div class="spinner-cover" popover="manual"><div class="spinner-cover-box"><span class="spinner spinner-lg"></span>Guardando…</div></div> */
    .spinner-cover { position: fixed; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; background: var(--fs-overlay,rgb(0 0 0 / .45)); color: var(--fs-text); font-size: 14px; }
    .spinner-cover-box { display: grid; justify-items: center; gap: 12px; min-width: 120px; padding: 20px; border-radius: 16px; background: var(--fs-surface); box-shadow: var(--fs-shadow-3); }
    .spinner-cover { place-content: center; opacity: 0; transition: opacity 180ms ease, display 180ms allow-discrete, overlay 180ms allow-discrete; }
    .spinner-cover:popover-open { display: grid; opacity: 1; }
    @starting-style { .spinner-cover:popover-open { opacity: 0; } }
    /* Con --time se va solo */
    .spinner-cover[style*="--time"]:popover-open { transition: none; animation: fs-spinner-cover 180ms ease, fs-spinner-cover 180ms ease var(--time) reverse forwards; }
}
@keyframes fs-spinner-cover { from { opacity: 0; pointer-events: none; } }
`);

/**
 * Indicador de carga: un anillo suave con un arco que gira.
 * @attr size - sm, md (por defecto), lg, xl, small / large o un número en px
 * @attr color-scheme - color del tema; primary por defecto (dentro de un botón, el del texto)
 * @attr speed - slow, fast
 * @attr label - texto para lectores de pantalla ("Cargando" por defecto)
 * @csspart spinner
 * @example <fs-spinner size="lg" color-scheme="secondary"></fs-spinner>
 */
export class FsSpinner extends FastleElement {
    static observedAttributes = ['variant', 'size', 'color-scheme', 'speed', 'label'];
    static sheets = [spinnerSheet];
    static parts = ['spinner'];
    static root = 'spinner';
    static variants = { variant: '', size: '', speed: '' };
    private el!: HTMLSpanElement;

    protected render() {
        this.el = document.createElement('span');
        this.el.className = 'spinner';
        this.el.setAttribute('part', 'spinner');
        this.el.setAttribute('role', 'status');
        this.shadowRoot!.append(this.el);
    }

    protected update() {
        const size = this.getAttribute('size');
        // sm, lg y xl son clases; los demás nombres y los números, en px
        const px = size ? SIZES[size] ?? Number(size) : 0;
        if (px) this.el.style.setProperty('--spinner-size', `${px}px`); else this.el.style.removeProperty('--spinner-size');
        const scheme = schemeOf(this);
        applyScheme(this.el, scheme, null);
        if (scheme) this.el.style.setProperty('--spinner-color', 'var(--c-100)'); else this.el.style.removeProperty('--spinner-color');
        this.el.setAttribute('aria-label', this.getAttribute('label') ?? commonText('loading'));
    }
}

define('fs-spinner', FsSpinner);

/* ================= Spinner a pantalla completa (showSpinner) ================= */

export type SpinnerOverlayOptions = {
    /** Texto debajo del spinner */
    message?: string;
    /** Se esconde solo a los X ms */
    duration?: number;
    /** No aparece hasta pasados X ms (si termina antes, no parpadea). Por defecto 0 */
    delay?: number;
    /** Una vez visible, se queda al menos X ms (sin destellos). Por defecto 300 */
    minDuration?: number;
    /** Progreso de 0 a 1 (muestra el %); se cambia con handle.update({ progress }) */
    progress?: number;
    /** Pulsar el fondo o Esc lo cierra y llama a onCancel. Por defecto false (bloquea) */
    cancelable?: boolean;
    onCancel?: () => void;
    /** 'card': spinner en una tarjeta (por defecto); 'plain': solo el spinner, en blanco, sobre un fondo más oscuro */
    variant?: 'card' | 'plain';
    /** Color del fondo que tapa la pantalla */
    backdropColor?: string;
    /** Tamaño del spinner (large por defecto) */
    size?: string | number;
    /** Color del tema del spinner (primary en card, white en plain) */
    colorScheme?: string;
};

export type SpinnerHandle = {
    /** Esconde este spinner (si hay otros abiertos, se sigue viendo hasta que terminen) */
    hide: () => void;
    /** Cambia su mensaje o progreso */
    update: (options: Partial<SpinnerOverlayOptions>) => void;
};

type Entry = { id: number; opts: SpinnerOverlayOptions; shown: boolean; timers: ReturnType<typeof setTimeout>[] };

createComponentSheet(css`
.spinner-overlay{position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;
  display:flex;align-items:center;justify-content:center;background:var(--bd,var(--fs-overlay,rgb(0 0 0 / .45)));color:var(--fs-text);
  font-family:var(--fs-font);opacity:0;transition:opacity 180ms ease;outline:none;overflow:hidden}
.spinner-overlay:not([open]){display:none}
.spinner-overlay::backdrop{background:transparent}
.spinner-overlay-in{opacity:1}
.spinner-overlay-box{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}
.spinner-overlay-card .spinner-overlay-box{background:var(--fs-surface);border-radius:16px;padding:20px;min-width:120px;box-shadow:var(--fs-shadow-3,0 4px 6px #00000033)}
.spinner-overlay-plain{--bd:rgba(0,0,0,.65);color:#fff}
.spinner-overlay-plain .spinner-overlay-text{font-weight:600}
.spinner-overlay-text{margin:0;max-width:260px;text-align:center;font-size:14px;line-height:1.4}
.spinner-overlay-percent{font-weight:600;font-size:14px}
.spinner-overlay-text:empty,.spinner-overlay-percent:empty{display:none}
@media (prefers-reduced-motion: reduce){.spinner-overlay{transition:none}}
`);

// Cada showSpinner es una entrada: se ve mientras quede alguna (si se solapan cargas, la primera en terminar no
// esconde las demás). Se pinta en la capa superior (un <dialog> modal), encima de todo, también de los modales
const entries = new Map<number, Entry>();
let nextId = 0;
let host: HTMLDialogElement | null = null;
let visible = false;
let shownAt = 0;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let current: SpinnerOverlayOptions = {};

function ensureHost(): HTMLDialogElement {
    if (host && host.isConnected) return host;
    const d = document.createElement('dialog');
    d.className = 'spinner-overlay spinner-overlay-card';
    d.setAttribute('aria-busy', 'true');
    d.innerHTML = '<div class="spinner-overlay-box" role="progressbar"><fs-spinner size="large"></fs-spinner><span class="spinner-overlay-percent"></span><p class="spinner-overlay-text"></p></div>';
    // Esc: solo si se puede cancelar
    d.addEventListener('cancel', (e) => { e.preventDefault(); cancel(); });
    d.addEventListener('click', (e) => { if (e.target === d) cancel(); });
    document.body.append(d);
    host = d;
    return d;
}

function cancel() {
    if (!current.cancelable) return;
    const onCancel = current.onCancel;
    hideSpinner();
    onCancel?.();
}

function paint(opts: SpinnerOverlayOptions) {
    const d = ensureHost();
    current = opts;
    const variant = opts.variant === 'plain' ? 'plain' : 'card';
    d.classList.toggle('spinner-overlay-card', variant === 'card');
    d.classList.toggle('spinner-overlay-plain', variant === 'plain');
    if (opts.backdropColor) d.style.setProperty('--bd', opts.backdropColor); else d.style.removeProperty('--bd');
    const sp = d.querySelector('fs-spinner')!;
    sp.setAttribute('size', String(opts.size ?? 'large'));
    sp.setAttribute('color-scheme', opts.colorScheme ?? (variant === 'plain' ? 'white' : 'primary'));
    const pct = opts.progress != null ? Math.round(Math.max(0, Math.min(1, opts.progress)) * 100) : null;
    d.querySelector('.spinner-overlay-percent')!.textContent = pct != null ? `${pct} %` : '';
    d.querySelector('.spinner-overlay-text')!.textContent = opts.message ?? '';
    const c = d.querySelector('.spinner-overlay-box')!;
    c.setAttribute('aria-label', opts.message ?? commonText('loading'));
    if (pct != null) { c.setAttribute('aria-valuemin', '0'); c.setAttribute('aria-valuemax', '100'); c.setAttribute('aria-valuenow', String(pct)); }
    else { c.removeAttribute('aria-valuenow'); c.removeAttribute('aria-valuemin'); c.removeAttribute('aria-valuemax'); }
}

function sync() {
    if (typeof document === 'undefined') return;
    const active = [...entries.values()].filter(e => e.shown);
    if (active.length) {
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
        paint(active[active.length - 1].opts);
        if (!visible) {
            visible = true;
            shownAt = Date.now();
            const d = host!;
            // Otra vez al final del <body>: así queda encima de lo que se abrió después
            if (!d.open) { document.body.append(d); try { d.showModal(); } catch { d.setAttribute('open', ''); } }
            (document.activeElement as HTMLElement | null)?.blur?.();
            requestAnimationFrame(() => requestAnimationFrame(() => { if (visible) d.classList.add('spinner-overlay-in'); }));
        }
        return;
    }
    if (!visible || hideTimer) return;
    // Lo que falte para el tiempo mínimo
    const wait = Math.max(0, (current.minDuration ?? 300) - (Date.now() - shownAt));
    hideTimer = setTimeout(() => {
        hideTimer = null;
        if ([...entries.values()].some(e => e.shown)) return;
        visible = false;
        const d = host;
        if (!d) return;
        d.classList.remove('spinner-overlay-in');
        const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        setTimeout(() => { if (!visible && d.open) d.close(); }, reduce ? 0 : 180);
    }, wait);
}

function remove(id: number) {
    const e = entries.get(id);
    if (!e) return;
    e.timers.forEach(clearTimeout);
    entries.delete(id);
    sync();
}

/**
 * Muestra un spinner que tapa toda la pantalla (y bloquea la página) desde cualquier parte.
 * Devuelve un control para esconderlo; hideSpinner() los esconde todos.
 * @example const s = showSpinner('Guardando…'); await guardar(); s.hide();
 * @example showSpinner({ message: 'Conectando…', duration: 3000 })
 */
export function showSpinner(options?: string | SpinnerOverlayOptions): SpinnerHandle {
    const opts: SpinnerOverlayOptions = typeof options === 'string' ? { message: options } : { ...options };
    const id = ++nextId;
    const entry: Entry = { id, opts, shown: false, timers: [] };
    entries.set(id, entry);
    const reveal = () => { if (!entries.has(id)) return; entry.shown = true; sync(); };
    if (opts.delay) entry.timers.push(setTimeout(reveal, opts.delay)); else reveal();
    if (opts.duration) entry.timers.push(setTimeout(() => remove(id), (opts.delay ?? 0) + opts.duration));
    return {
        hide: () => remove(id),
        update: (patch) => { if (!entries.has(id)) return; entry.opts = { ...entry.opts, ...patch }; if (entry.shown) sync(); },
    };
}

/** Esconde todos los spinners de pantalla completa */
export function hideSpinner(): void {
    entries.forEach(e => e.timers.forEach(clearTimeout));
    entries.clear();
    sync();
}

/** ¿Se está viendo? */
export const isSpinnerVisible = (): boolean => visible;

/**
 * Muestra el spinner mientras dura la promesa (o la función async) y lo esconde al terminar, salga bien o mal
 * @example const datos = await withSpinner(fetch('/pedidos').then(r => r.json()), 'Cargando pedidos…');
 */
export async function withSpinner<T>(task: Promise<T> | (() => Promise<T>), options?: string | SpinnerOverlayOptions): Promise<T> {
    const s = showSpinner(options);
    try { return await (typeof task === 'function' ? task() : task); } finally { s.hide(); }
}

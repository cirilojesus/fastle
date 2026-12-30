import './button';
import { FastleElement, applyScheme, css, define, focusRing, tr, uid, toBool, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg } from './utils/icons';
import { reducedMotion } from './utils/helpers';

/** Animación de entrada y salida */
export type ModalAnimation = 'slideUp' | 'slideDown' | 'slideLeft' | 'slideRight' | 'fade' | 'scale' | 'none';

/** Lo que recibe `renderer`: la data con la que se abrió y close(result) */
export interface ModalContext<T = any, R = any> {
    data: T;
    close: (result?: R) => void;
}

/** Contenido: texto, un nodo, o una función que recibe { data, close } */
export type ModalContent<T = any, R = any> = string | Node | ((ctx: ModalContext<T, R>) => string | Node | null | undefined);

/** Opciones de openModal({...}): las del modal más la data inicial */
export interface ModalOptions<T = any, R = any> {
    /** Título (texto) de la cabecera */
    label?: string;
    /** Cabecera propia (en lugar de label) */
    header?: string | Node;
    /** Contenido del cuerpo */
    children?: ModalContent<T, R>;
    /** Pie (botones…) */
    footer?: ModalContent<T, R>;
    data?: T;
    size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
    placement?: 'center' | 'top' | 'bottom' | 'left' | 'right';
    /** Botón × de cerrar (por defecto true) */
    buttonClose?: boolean;
    /** Tocar fuera no lo cierra */
    static?: boolean;
    /** Esc no lo cierra */
    noEsc?: boolean;
    animationType?: ModalAnimation;
    /** Duración de la animación en ms (por defecto 200) */
    duration?: number;
    colorScheme?: string;
    /** Clase(s) para el <fs-modal> creado */
    className?: string;
    /** El usuario pide cerrar (×, fuera, Esc) */
    onClose?: () => void;
    /** Terminó de abrirse; recibe la data */
    onOpen?: (data?: T) => void;
    /** Terminó de cerrarse; recibe el valor de close(result) */
    afterClose?: (result?: R) => void;
}

/** Control de un modal abierto con openModal({...}) */
export interface ModalHandle<T = any, R = any> {
    close: (result?: R) => void;
    /** Cambia opciones del modal abierto (su contenido, su data…) */
    update: (options: Partial<ModalOptions<T, R>>) => void;
    isOpen: () => boolean;
    /** El <fs-modal> creado */
    readonly element: FsModal;
    /** Se resuelve al terminar de cerrarse con el valor de close(result) */
    readonly result: Promise<R | undefined>;
}

const CLOSE_SVG = () => iconSvg('x', 18);


/** Modales conectados a la página (para openModal(id), closeModal(id)…) */
const mounted = new Set<FsModal>();
/** Abiertos ahora, en orden de apertura */
const openStack: FsModal[] = [];
/** Scroll de la página bloqueado mientras haya modales abiertos */
let savedOverflow: string | null = null;
let savedPadding = '';
function lockScroll(on: boolean) {
    const root = document.documentElement;
    if (on && savedOverflow === null) {
        // Al quitar la barra de scroll la página se ensancharía y saltaría: se compensa con padding
        const bar = window.innerWidth - root.clientWidth;
        savedOverflow = root.style.overflow;
        savedPadding = root.style.paddingRight;
        root.style.overflow = 'hidden';
        if (bar > 0) root.style.paddingRight = `calc(${getComputedStyle(root).paddingRight} + ${bar}px)`;
    } else if (!on && savedOverflow !== null && openStack.length === 0) {
        root.style.overflow = savedOverflow;
        root.style.paddingRight = savedPadding;
        savedOverflow = null;
    }
}

/** Convierte contenido (texto, nodo, función) en un nodo */
function toNode(content: ModalContent | undefined, ctx: ModalContext): Node | null {
    const v = typeof content === 'function' ? content(ctx) : content;
    if (v == null) return null;
    return typeof v === 'string' ? document.createTextNode(v) : v;
}

const modalSheet = createComponentSheet(css`
:host{display:contents}
/* Sin componente (ábrelo con data-modal="mi-modal" o fastle.showModal('mi-modal')):
   <dialog class="modal modal-sm" id="mi-modal">
       <div class="modal-panel">
           <div class="modal-header"><span class="modal-title">Título</span></div>
           <div class="modal-body">Contenido</div>
           <div class="modal-footer"><button class="btn" data-modal-close>Vale</button></div>
       </div>
   </dialog>
   modal-sm|lg|xl|full  modal-top|bottom|left|right  modal-anim-fade|scale|…  modal-fixed: en móvil no pasa a hoja inferior */
.modal{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:16px;border:0;
  background:transparent;color:var(--fs-text);font-family:var(--fs-font);outline:none;
  /* clip y no hidden: con hidden el foco de showModal desplaza el diálogo hacia el panel aún fuera de pantalla y la entrada no se ve */
  overflow:hidden;overflow:clip;
  display:flex;align-items:center;justify-content:center;z-index:1000}
.modal:not([open]){display:none}
.modal::backdrop{background:var(--fs-overlay,rgb(0 0 0 / .5));opacity:0;transition:opacity var(--d,200ms) var(--ease-in)}
.modal{--ease-in:cubic-bezier(.42,0,1,1);--ease-out:cubic-bezier(0,0,.58,1)}
.modal.modal-in::backdrop{transition-timing-function:var(--ease-out)}
.modal.modal-in::backdrop{opacity:1}
/* sin showModal (navegadores antiguos): fondo dibujado por el propio diálogo */
.modal.modal-fallback{background:var(--fs-overlay,rgb(0 0 0 / .5))}
.modal-panel{outline:none;position:relative;display:flex;flex-direction:column;width:100%;max-width:var(--w);max-height:100%;
  background:var(--fs-modal-bg,var(--fs-surface));color:var(--fs-text);border:1px solid var(--fs-border);
  border-radius:calc(var(--fs-radius) * 1.5);box-shadow:0 10px 40px rgb(0 0 0 / .25);
  opacity:var(--o);transform:var(--from);
  transition:opacity var(--d,200ms) var(--ease-in),transform var(--d,200ms) var(--ease-in)}
.modal.modal-in .modal-panel{opacity:1;transform:none;transition-timing-function:var(--ease-out)}
/* tamaños */
.modal-panel{--w:520px}
.modal.modal-sm .modal-panel{--w:400px}
.modal.modal-lg .modal-panel{--w:720px}
.modal.modal-xl .modal-panel{--w:960px}
.modal.modal-full{padding:0}
.modal.modal-full .modal-panel{--w:100%;height:100%;border-radius:0;border:0}
/* colocación */
.modal.modal-top{align-items:flex-start}
.modal.modal-bottom{align-items:flex-end;padding:0}
.modal.modal-bottom .modal-panel{--w:100%;max-height:90%;border-radius:20px 20px 0 0;border-width:1px 0 0}
.modal.modal-left,.modal.modal-right{padding:0;justify-content:flex-start}
.modal.modal-right{justify-content:flex-end}
.modal.modal-left .modal-panel,.modal.modal-right .modal-panel{height:100%;max-height:none;border-radius:0;border-width:0}
.modal.modal-left .modal-panel{--w:360px;border-right-width:1px}
.modal.modal-right .modal-panel{--w:360px;border-left-width:1px}
.modal.modal-left.modal-sm .modal-panel,.modal.modal-right.modal-sm .modal-panel{--w:280px}
.modal.modal-left.modal-lg .modal-panel,.modal.modal-right.modal-lg .modal-panel{--w:480px}
/* animaciones: --s es el recorrido (corto en el centro, toda la caja en hojas y paneles) y --o la opacidad inicial.
   Las hojas y paneles laterales entran y salen sólidos: solo se desvanece el fondo */
.modal-panel{--s:24px;--from:translateY(var(--s));--o:0}
.modal.modal-bottom .modal-panel,.modal.modal-left .modal-panel,.modal.modal-right .modal-panel{--s:100%;--o:1}
.modal.modal-anim-fade .modal-panel,.modal.modal-anim-scale .modal-panel{--o:0}
.modal.modal-anim-slideDown .modal-panel{--from:translateY(calc(var(--s) * -1))}
.modal.modal-anim-slideLeft .modal-panel{--from:translateX(var(--s))}
.modal.modal-anim-slideRight .modal-panel{--from:translateX(calc(var(--s) * -1))}
.modal.modal-anim-fade .modal-panel{--from:none}
.modal.modal-anim-scale .modal-panel{--from:scale(.92)}
.modal.modal-anim-none .modal-panel,.modal.modal-anim-none::backdrop{transition:none}
.modal.modal-left:not([class*="modal-anim-"]) .modal-panel{--from:translateX(-100%)}
.modal.modal-right:not([class*="modal-anim-"]) .modal-panel{--from:translateX(100%)}
.modal.modal-top:not([class*="modal-anim-"]) .modal-panel{--from:translateY(-24px)}
/* móvil (xs): el modal centrado sale como hoja inferior. responsive="false" lo evita */
@media (max-width: 575.98px){
  .modal:not(.modal-top,.modal-bottom,.modal-left,.modal-right,.modal-fixed){align-items:flex-end;padding:0}
  .modal:not(.modal-top,.modal-bottom,.modal-left,.modal-right,.modal-fixed,.modal-full) .modal-panel{
    --w:100%;max-height:90%;border-radius:20px 20px 0 0;border-width:1px 0 0;--s:100%;--o:1}
}
@media (prefers-reduced-motion: reduce){.modal-panel,.modal::backdrop{transition:none}}
/* partes */
.modal-header{display:flex;align-items:flex-start;gap:12px;padding:16px 20px 8px}
.modal-header[hidden]{display:none}
.modal-title{flex:1;min-width:0;font-size:18px;font-weight:700;line-height:1.35;padding-top:3px}
::slotted([slot="header"]){margin:0}
.modal-close{all:unset;box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;
  width:32px;height:32px;margin:-2px -8px 0 auto;border-radius:var(--fs-radius-full);color:var(--fs-text-muted);cursor:pointer;
  transition:background-color var(--fs-duration),color var(--fs-duration),box-shadow var(--fs-duration)}
.modal-close:hover{background:var(--fs-hover,var(--fs-surface-50));color:var(--fs-text)}
.modal-close:focus-visible{${focusRing}}
.modal-close[hidden]{display:none}
.modal-body{flex:1;min-height:0;overflow:auto;padding:8px 20px 20px;font-size:14px;line-height:1.55;color:var(--fs-text-muted)}
.modal-header[hidden] + .modal-body{padding-top:20px}
.modal-footer,.modal-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:12px 20px 16px;border-top:1px solid var(--fs-border)}
.modal-footer[hidden]{display:none}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <button popovertarget="aviso">…  <div class="modal" popover id="aviso"><div class="modal-panel">…: se cierra al pulsar fuera o con Esc */
    .modal[popover] { transition: display var(--d, 200ms) allow-discrete, overlay var(--d, 200ms) allow-discrete; }
    .modal[popover]::backdrop { transition: opacity var(--d, 200ms) var(--ease-in), display var(--d, 200ms) allow-discrete, overlay var(--d, 200ms) allow-discrete; }
    .modal[popover]:popover-open { display: flex; pointer-events: none; }
    .modal[popover]:popover-open::backdrop { opacity: 1; transition-timing-function: var(--ease-out); }
    .modal[popover]:popover-open > .modal-panel { opacity: 1; transform: none; pointer-events: auto; transition-timing-function: var(--ease-out); }
    @starting-style {
        .modal[popover]:popover-open::backdrop { opacity: 0; }
        .modal[popover]:popover-open > .modal-panel { opacity: var(--o); transform: var(--from); }
    }
    /* Firefox y Safari quitan el popover de golpe al cerrar: fastle.js lo deja (popover-leaving) hasta que termina la salida */
    .popover-leaving { z-index: 2147483647; pointer-events: none; }
    .modal.popover-leaving { animation: fs-modal-leave var(--d, 200ms) var(--ease-in); }
    /* La página de detrás no se mueve */
    :root:has(.modal[popover]:popover-open) { overflow: hidden; }
    .modal[popover="manual"]:popover-open { pointer-events: auto; }
    .modal-close > .yi { font-size: 20px; }
}
@keyframes fs-modal-leave { from { background: var(--fs-overlay,rgb(0 0 0 / .5)); } to { background: transparent; } }
`);

/**
 * Modal (diálogo) con cabecera, cuerpo y pie. Usa el <dialog> nativo: va en la capa superior, atrapa el foco
 * y lo devuelve al cerrar.
 * También se abre desde código: `openModal('id', data)` o `openModal({ label, children, footer })`.
 * @attr open - abierto (refleja el estado; ponerlo o quitarlo lo abre o lo cierra)
 * @attr heading, label - título de la cabecera (o usa el slot header)
 * @attr size - sm, md (por defecto), lg, xl, full
 * @attr placement - center (por defecto), top, bottom (hoja inferior, como en móvil), left, right (panel lateral)
 * @attr button-close - "false" quita el botón × (por defecto se muestra)
 * @attr static - tocar fuera no lo cierra
 * @attr persistent - las dos cosas: solo se cierra con sus botones
 * @attr no-esc - la tecla Esc no lo cierra
 * @attr animation-type - slideUp (por defecto), slideDown, slideLeft, slideRight, fade, scale, none
 * @attr responsive - "false": en móvil (xs) no pasa a hoja inferior
 * @attr duration - duración de la animación en ms (200 por defecto)
 * @attr color-scheme - color del anillo de foco del botón × (primary por defecto)
 * @slot - el cuerpo (pon autofocus en un campo para que reciba el foco al abrir; si no, lo recibe el panel)
 * @slot header - cabecera propia (en lugar de label)
 * @slot footer, actions - pie, normalmente botones (si no hay, no ocupa nada)
 * @csspart dialog, panel, header, title, close, body, footer
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires open - terminó de abrirse; detail: { data }
 * @fires close-request - el usuario pide cerrar (×, fuera o Esc). Cancelable: preventDefault() lo deja abierto
 * @fires close - terminó de cerrarse (por cualquier vía); detail: { result } con el valor de close(result)
 * @example <fs-modal id="borrar" label="¿Borrar?">No se puede deshacer.<fs-button slot="footer">Borrar</fs-button></fs-modal>
 */
export class FsModal<T = any, R = any> extends FastleElement {
    static upgradeProps = ['renderer'];
    static observedAttributes = ['open', 'heading', 'label', 'size', 'placement', 'responsive', 'button-close', 'animation-type', 'duration', 'color-scheme'];
    static sheets = [modalSheet];
    static root = 'modal';
    static variants = { size: '', placement: '', 'animation-type': 'anim-' };
    static parts = ['body', 'close', 'dialog', 'footer', 'header', 'panel', 'title', 'icon'];

    /** Función que pinta el cuerpo: recibe { data, close } cada vez que se abre */
    get renderer() { return this._renderer; }
    set renderer(fn: ((ctx: ModalContext<T, R>) => string | Node | null | undefined) | undefined) {
        this._renderer = fn;
        if (this.isOpen()) this.paint();
    }
    private _renderer?: (ctx: ModalContext<T, R>) => string | Node | null | undefined;

    private dialog!: HTMLDialogElement;
    private header!: HTMLDivElement;
    private titleEl!: HTMLDivElement;
    private closeBtn!: HTMLButtonElement;
    private footer!: HTMLDivElement;
    private headerSlot!: HTMLSlotElement;
    private rendered_?: HTMLElement;
    private state: 'closed' | 'opening' | 'open' | 'closing' = 'closed';
    private _data: T | undefined;
    private result: R | undefined;
    private timer = 0;
    private frame = 0;
    /** Evita que el reflejo del atributo open vuelva a llamar a open() / close() */
    private syncing = false;

    protected render() {
        const id = uid('fs-modal');
        const root = this.shadowRoot!;
        const d = document.createElement('dialog');
        d.className = 'modal';
        d.setAttribute('part', 'dialog');
        d.setAttribute('aria-labelledby', `${id}-t`);
        d.innerHTML = `<div class="modal-panel" part="panel box" tabindex="-1">`
            + `<div class="modal-header" part="header"><div class="modal-title" part="title" id="${id}-t"><slot name="header"></slot></div>`
            + `<button type="button" class="modal-close" part="close">${CLOSE_SVG()}</button></div>`
            + `<div class="modal-body" part="body content"><slot></slot></div>`
            + `<div class="modal-footer" part="footer" hidden><slot name="footer"></slot><slot name="actions"></slot></div></div>`;
        root.append(d);
        this.dialog = d;
        this.header = d.querySelector('.modal-header')!;
        this.titleEl = d.querySelector('.modal-title')!;
        this.closeBtn = d.querySelector('.modal-close')!;
        this.footer = d.querySelector('.modal-footer')!;
        this.headerSlot = d.querySelector('slot[name="header"]')!;

        this.closeBtn.addEventListener('click', () => this.requestClose());
        // Fuera del panel: el clic cae en el propio <dialog> (ocupa toda la pantalla)
        let downOnBackdrop = false;
        d.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === d; });
        d.addEventListener('click', (e) => {
            if (e.target === d && downOnBackdrop && !this.blocks('static')) this.requestClose();
            downOnBackdrop = false;
        });
        // Esc: lo gestionamos nosotros para animar el cierre
        d.addEventListener('cancel', (e) => {
            e.preventDefault();
            if (!this.blocks('no-esc')) this.requestClose();
        });
        // Sin showModal no hay evento cancel: Esc a mano
        d.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && d.classList.contains('modal-fallback')) {
                e.preventDefault();
                if (!this.blocks('no-esc')) this.requestClose();
            }
        });
        this.headerSlot.addEventListener('slotchange', () => this.syncHeader());
        const footerSlots = [...this.footer.querySelectorAll('slot')];
        const showFooter = () => { this.footer.hidden = footerSlots.every((slot) => slot.assignedNodes().length === 0); };
        for (const slot of footerSlots) slot.addEventListener('slotchange', showFooter);
    }

    connectedCallback() {
        mounted.add(this);
        super.connectedCallback();
    }

    disconnectedCallback() {
        mounted.delete(this);
        if (this.state !== 'closed') this.finishClose(true);
    }

    protected update() {
        applyScheme(this.dialog, this.getAttribute('color-scheme'));
        this.dialog.style.setProperty('--d', `${this.duration}ms`);
        this.closeBtn.hidden = this.getAttribute('button-close') === 'false';
        this.closeBtn.setAttribute('aria-label', tr('Cerrar', 'Close'));
        this.dialog.classList.toggle('modal-fixed', this.getAttribute('responsive') === 'false');
        this.syncHeader();
        if (this.syncing || !this.isConnected) return;
        const want = this.hasAttribute('open');
        const isOpen = this.state === 'open' || this.state === 'opening';
        // Abierto desde el HTML al aparecer (defaultOpen): sin animación de entrada
        if (want && !isOpen) this.show(undefined, this.state === 'closed' && !this.everOpened);
        else if (!want && isOpen) this.close();
    }
    private everOpened = false;

    /** El título: heading o label */
    private get heading() { return this.getAttribute('heading') ?? this.getAttribute('label') ?? ''; }
    /** persistent: no se cierra con Escape ni con un clic fuera (static y no-esc a la vez) */
    private blocks(attribute: 'static' | 'no-esc') { return this.hasAttribute(attribute) || this.hasAttribute('persistent'); }

    private syncHeader() {
        // El texto de label va como contenido por defecto del slot header
        if (this.headerSlot.textContent !== (this.heading)) this.headerSlot.textContent = this.heading;
        const hasTitle = !!this.heading || this.headerSlot.assignedNodes().length > 0;
        this.titleEl.hidden = !hasTitle;
        this.header.hidden = !hasTitle && this.closeBtn.hidden;
        if (hasTitle) this.dialog.setAttribute('aria-labelledby', this.titleEl.id);
        else this.dialog.removeAttribute('aria-labelledby');
    }

    /** Duración de la animación (0 sin animación o con movimiento reducido) */
    get duration(): number {
        if (this.getAttribute('animation-type') === 'none' || reducedMotion()) return 0;
        const n = Number(this.getAttribute('duration') ?? 200);
        return Number.isFinite(n) && n >= 0 ? n : 200;
    }
    set duration(v: number | string | null) { setAttr(this, 'duration', v); }

    /** La data de la apertura actual */
    get data(): T | undefined { return this._data; }


    /** Abierto o cerrado, igual que el atributo open: `el.open = true` lo abre (y vale `open={true}` en React, `:open` en Vue…) */
    get open(): boolean { return this.isOpen(); }
    set open(v: boolean) { this.toggleAttribute('open', toBool(v)); }
    /** Abre el modal; `data` llega a renderer({ data, close }) y al evento open */
    show(data?: T, instant = false): void {
        this.ensureRendered();
        this._data = data;
        this.result = undefined;
        this.paint();
        if (this.state === 'open' || this.state === 'opening') return;
        this.everOpened = true;
        clearTimeout(this.timer);
        cancelAnimationFrame(this.frame);
        const wasClosing = this.state === 'closing';
        this.state = 'opening';
        this.reflect(true);
        if (!openStack.includes(this)) openStack.push(this);
        lockScroll(true);
        const d = this.dialog;
        if (!d.open) {
            if (typeof d.showModal === 'function' && this.isConnected) {
                try { d.showModal(); } catch { d.setAttribute('open', ''); d.classList.add('modal-fallback'); }
            } else { d.setAttribute('open', ''); d.classList.add('modal-fallback'); }
            // Foco inicial: el elemento con autofocus de tu contenido o, si no hay, el propio panel (no la ×)
            const auto = this.querySelector<HTMLElement>('[autofocus]');
            const panel = d.querySelector<HTMLElement>('.modal-panel')!;
            (auto ?? panel).focus({ preventScroll: true });
            d.scrollTop = 0; d.scrollLeft = 0;
        }
        const done = () => {
            this.state = 'open';
            this.dispatchEvent(new CustomEvent('open', { detail: { data: this._data } }));
        };
        const ms = this.duration;
        if (instant || ms === 0) {
            d.classList.add('modal-in');
            done();
            return;
        }
        // Dos fotogramas: el navegador pinta el estado inicial y luego anima
        const start = () => { d.classList.add('modal-in'); this.timer = window.setTimeout(done, ms); };
        if (wasClosing) start();
        else this.frame = requestAnimationFrame(() => { this.frame = requestAnimationFrame(start); });
    }

    /** Cierra el modal; `result` llega al evento close (y a afterClose / result en openModal) */
    close(result?: R): void {
        if (this.state === 'closed' || this.state === 'closing') return;
        this.result = result;
        this.state = 'closing';
        this.reflect(false);
        clearTimeout(this.timer);
        cancelAnimationFrame(this.frame);
        this.dialog.classList.remove('modal-in');
        const ms = this.duration;
        if (ms === 0) this.finishClose();
        else this.timer = window.setTimeout(() => this.finishClose(), ms);
    }

    /** Abierto (o abriéndose) */
    isOpen(): boolean { return this.state === 'open' || this.state === 'opening'; }

    /** Cierre pedido por el usuario (×, fuera, Esc): se puede cancelar */
    requestClose(): void {
        if (!this.isOpen()) return;
        const ok = this.dispatchEvent(new CustomEvent('close-request', { cancelable: true }));
        if (ok) this.close();
    }

    private finishClose(silent = false) {
        clearTimeout(this.timer);
        this.state = 'closed';
        const d = this.dialog;
        d.classList.remove('modal-in', 'modal-fallback');
        if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open');
        const i = openStack.indexOf(this);
        if (i >= 0) openStack.splice(i, 1);
        lockScroll(false);
        const result = this.result;
        this.result = undefined;
        this._data = undefined;
        if (this.renderer) this.rendered_?.replaceChildren();
        if (!silent) this.dispatchEvent(new CustomEvent('close', { detail: { result } }));
    }

    private reflect(on: boolean) {
        this.syncing = true;
        this.toggleAttribute('open', on);
        this.syncing = false;
    }

    /** Pinta renderer({ data, close }) en el cuerpo (en el light DOM, así le llegan tus estilos) */
    private paint() {
        if (!this.renderer) return;
        if (!this.rendered_ || this.rendered_.parentNode !== this) {
            this.rendered_ = document.createElement('div');
            this.rendered_.setAttribute('data-fs-rendered', '');
            this.append(this.rendered_);
        }
        const node = toNode(this.renderer, { data: this._data as T, close: (r?: R) => this.close(r) });
        this.rendered_.replaceChildren(...(node ? [node] : []));
    }
}

define('fs-modal', FsModal);

/* ------------------ Control global por id ------------------ */

const byId = (id: string) => [...mounted].filter((m) => m.id === id);

/**
 * - openModal(id, data): abre el <fs-modal id="…"> (el último si hay varios). Devuelve false si no existe.
 * - openModal({...}): crea y abre un modal al vuelo; se quita de la página al cerrarse.
 * @example
 * const m = openModal({ label: 'Hola', children: ({ close }) => miBoton(close) });
 * const valor = await m.result;
 */
export function openModal<T = any>(id: string, data?: T): boolean;
export function openModal<T = any, R = any>(options: ModalOptions<T, R>): ModalHandle<T, R>;
export function openModal(arg: string | ModalOptions, data?: any): boolean | ModalHandle {
    if (typeof arg !== 'string') return openDynamic(arg);
    const modal = byId(arg).at(-1);
    modal?.show(data);
    return !!modal;
}

/** Cierra el modal (o modales) con ese id; devuelve false si no hay ninguno */
export function closeModal(id: string, result?: unknown): boolean {
    const list = byId(id);
    list.forEach((m) => m.close(result));
    return list.length > 0;
}

/** Hay algún modal con ese id abierto */
export const isModalOpen = (id: string): boolean => byId(id).some((m) => m.isOpen());

/** Cierra todos los modales abiertos (el último primero) */
export function closeAllModals(): void {
    [...openStack].reverse().forEach((m) => m.close());
}

function openDynamic<T, R>(initial: ModalOptions<T, R>): ModalHandle<T, R> {
    let opts: ModalOptions<T, R> = { ...initial };
    const el = document.createElement('fs-modal') as FsModal<T, R>;
    let settled = false;
    let final: R | undefined;
    let resolve: ((v: R | undefined) => void) | null = null;
    let promise: Promise<R | undefined> | null = null;

    const apply = () => {
        const set = (name: string, v: string | null | undefined) => (v == null ? el.removeAttribute(name) : el.setAttribute(name, v));
        set('label', opts.label);
        set('size', opts.size);
        set('placement', opts.placement);
        set('button-close', opts.buttonClose === false ? 'false' : null);
        set('animation-type', opts.animationType);
        set('duration', opts.duration == null ? null : String(opts.duration));
        set('color-scheme', opts.colorScheme);
        el.toggleAttribute('static', !!opts.static);
        el.toggleAttribute('no-esc', !!opts.noEsc);
        if (opts.className) el.className = opts.className;
        // Cabecera y pie en el light DOM con su slot
        el.querySelectorAll(':scope > [data-fs-part]').forEach((n) => n.remove());
        const ctx = () => ({ data: el.data as T, close: (r?: R) => el.close(r) });
        if (opts.header != null) {
            const h = document.createElement('div');
            h.slot = 'header';
            h.setAttribute('data-fs-part', 'header');
            h.append(opts.header);
            el.append(h);
        }
        if (opts.footer != null) {
            const f = document.createElement('div');
            f.slot = 'footer';
            f.setAttribute('data-fs-part', 'footer');
            f.style.cssText = 'display:contents';
            const n = toNode(opts.footer, ctx());
            if (n) f.append(n);
            el.append(f);
        }
        const children = opts.children;
        el.renderer = children == null ? undefined : (c) => toNode(children, c);
    };

    apply();
    el.addEventListener('close-request', () => opts.onClose?.());
    el.addEventListener('open', (e) => opts.onOpen?.((e as CustomEvent).detail.data));
    el.addEventListener('close', (e) => {
        const result = (e as CustomEvent).detail.result as R | undefined;
        opts.afterClose?.(result);
        settled = true;
        final = result;
        resolve?.(result);
        el.remove();
    });
    document.body.append(el);
    el.show(opts.data);

    return {
        element: el,
        close: (r) => el.close(r),
        update: (next) => {
            const dataChanged = 'data' in next;
            opts = { ...opts, ...next };
            apply();
            // Vuelve a pintar el cuerpo con la data nueva (o la de siempre)
            if (el.isOpen()) el.show(dataChanged ? next.data : el.data);
        },
        isOpen: () => el.isOpen(),
        get result() {
            if (!promise) promise = settled ? Promise.resolve(final) : new Promise((r) => (resolve = r));
            return promise;
        },
    };
}

/* ------------------ showModal, createModal y data-modal ------------------ */

export interface ModalAction {
    label: string;
    /** Variante o color del botón: outline, secondary, danger… */
    variant?: string;
    onClick?: () => void;
}

/** Las opciones de openModal con nombres más cortos: heading, content, actions y persistent */
export interface CreateModalOptions extends ModalOptions {
    heading?: string;
    content?: ModalContent;
    persistent?: boolean;
    /** Botones del pie; todos cierran el modal */
    actions?: ModalAction[];
}

/** Crea un modal que no existe en el HTML, lo abre y lo borra de la página al cerrarse */
export function createModal(options: CreateModalOptions): FsModal {
    const { heading, content, persistent, actions, ...rest } = options;
    const footer: ModalContent | undefined = actions?.length ? ({ close }) => {
        const buttons = document.createDocumentFragment();
        for (const action of actions) {
            const button = document.createElement('fs-button');
            button.textContent = action.label;
            if (action.variant) button.setAttribute('variant', action.variant);
            button.addEventListener('click', () => { action.onClick?.(); close(); });
            buttons.append(button);
        }
        return buttons;
    } : undefined;
    return openModal({
        ...(footer && { footer }),
        ...(heading != null && { label: heading }),
        ...(content != null && { children: content }),
        ...(persistent && { static: true, noEsc: true }),
        ...rest,
    }).element;
}

/** showModal('mi-modal') abre el <fs-modal> o <dialog> con ese id; showModal({ heading, ... }) crea uno nuevo */
export function showModal(target: string | CreateModalOptions, data?: unknown): FsModal | HTMLElement | undefined {
    if (typeof target !== 'string') return createModal(target);

    const modal = document.getElementById(target);
    if (modal instanceof FsModal) modal.show(data);
    else if (modal instanceof HTMLDialogElement) openDialog(modal);
    // <div class="modal" popover id="…">
    else if (modal?.popover) modal.showPopover();
    else {
        console.warn(`fastle: no hay ningún modal con id="${target}"`);
        return undefined;
    }
    return modal;
}

// <dialog class="modal"> normal: la clase modal-in lanza las mismas animaciones que fs-modal
const prepared = new WeakSet<HTMLDialogElement>();

function openDialog(dialog: HTMLDialogElement) {
    if (!prepared.has(dialog)) {
        prepared.add(dialog);
        dialog.addEventListener('cancel', (event) => {
            if (event.target !== dialog) return;
            event.preventDefault();
            closeDialog(dialog);
        });
        // Clic en el fondo oscuro
        dialog.addEventListener('click', (event) => { if (event.target === dialog) closeDialog(dialog); });
        dialog.addEventListener('close', () => dialog.classList.remove('modal-in'));
    }
    if (!dialog.open) dialog.showModal();
    requestAnimationFrame(() => requestAnimationFrame(() => dialog.classList.add('modal-in')));
}

async function closeDialog(dialog: HTMLDialogElement) {
    dialog.classList.remove('modal-in');
    await Promise.allSettled(dialog.getAnimations({ subtree: true })
        .filter((animation) => animation instanceof CSSTransition).map((animation) => animation.finished));
    if (!dialog.classList.contains('modal-in')) dialog.close();
}

// Conecta el HTML sin escribir JavaScript, con cualquier elemento:
//   <button data-modal="mi-modal">   abre ese modal
//   <button data-modal-close>        cierra el modal en el que está
function onDocumentClick(event: MouseEvent) {
    if (!(event.target instanceof Element)) return;
    const trigger = event.target.closest<HTMLElement>('[data-modal], [data-modal-close]');
    if (!trigger) return;

    if (trigger instanceof HTMLAnchorElement) event.preventDefault();
    if (trigger.hasAttribute('data-modal-close')) {
        const modal = trigger.closest('fs-modal, dialog');
        if (modal instanceof FsModal) modal.close();
        else if (modal instanceof HTMLDialogElement) closeDialog(modal);
    }
    if (trigger.dataset.modal) showModal(trigger.dataset.modal);
}
if (typeof document !== 'undefined') document.addEventListener('click', onDocumentClick);

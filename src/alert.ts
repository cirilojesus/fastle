import { FastleElement, applyScheme, css, define, focusRing, tr } from './utils/base';
import { schemeCss, schemeOf } from './utils/scheme';
import { createComponentSheet } from './utils/styles';
import { iconSvg, setIcon } from './utils/icons';
import { setPopover } from './utils/floating';
import { reducedMotion } from './utils/helpers';

/** Opciones extra de showAlert */
export interface AlertOptions {
    /** Título en negrita encima del mensaje */
    title?: string;
    /** Icono de youricons a la izquierda */
    icon?: string;
    /** solid (por defecto: fondo del color y texto blanco) o subtle */
    variant?: 'solid' | 'subtle';
    /** Arriba (por defecto) o abajo de la pantalla */
    position?: 'top' | 'bottom';
    /** Muestra el botón × (tocar el aviso también lo cierra) */
    closable?: boolean;
    /** Estilos en línea para el aviso (texto CSS u objeto) */
    style?: string | Partial<CSSStyleDeclaration>;
    /** Clase(s) del <fs-alert> */
    className?: string;
}

const CLOSE_SVG = () => iconSvg('x', 16);
const alertSheet = createComponentSheet(css`
:host{display:block}
.alert{display:flex;align-items:flex-start;gap:10px;padding:12px;border-radius:var(--fs-radius);font-size:14px;line-height:1.45;
  background:var(--c-100);color:var(--c-on);border:1px solid transparent}
.alert.alert-subtle{background:color-mix(in srgb,var(--c-100) 12%,var(--fs-surface));color:var(--c-fg);
  border-color:color-mix(in srgb,var(--c-100) 30%,transparent)}
.alert-icon{display:inline-flex;flex:none;margin-top:1px}
.alert-icon:empty{display:none}
.alert-text{flex:1;min-width:0}
.alert-title{font-weight:700;margin-bottom:2px}
.alert-title:empty{display:none}
.alert-close{all:unset;box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;
  margin:-2px -4px -2px 0;border-radius:var(--fs-radius-full);cursor:pointer;color:inherit;opacity:.8;
  transition:background-color var(--fs-duration),box-shadow var(--fs-duration)}
.alert-close:hover{opacity:1;background:color-mix(in srgb,currentColor 15%,transparent)}
.alert-close:focus-visible{${focusRing}}
.alert-close[hidden]{display:none}
/* <div class="alert alert-danger"><div class="alert-text"><div class="alert-title">Error</div>Mensaje</div></div> */
/* flotante: franja de todo el ancho pegada arriba (o abajo), sin redondeo, que baja apareciendo */
.alert.alert-toast{position:fixed;inset:0 0 auto 0;margin:0;width:auto;max-width:none;border-radius:0;border:0;padding:12px max(12px,env(safe-area-inset-right)) 12px max(12px,env(safe-area-inset-left));
  padding-top:max(12px,env(safe-area-inset-top));transform:translateY(-100%);opacity:0;cursor:pointer;z-index:2000;
  transition:opacity 200ms ease,transform 200ms ease}
.alert.alert-toast.alert-pos-bottom{inset:auto 0 0 0;transform:translateY(100%);padding-top:12px;padding-bottom:max(12px,env(safe-area-inset-bottom))}
.alert.alert-toast:not(.alert-shown){display:none}
.alert.alert-toast.alert-in{opacity:1;transform:none}
${schemeCss('alert')}
@media (prefers-reduced-motion: reduce){.alert.alert-toast{transition:none}}
:where(:root) {
    .alert-icon > .yi { font-size: 18px; }
    /* <label class="alert-close"><input type="checkbox" aria-label="Cerrar">×</label>: se quita al pulsarla */
    .alert-close { position: relative; font-size: 18px; }
    .alert-close > input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
    .alert-close:has(:focus-visible) { outline: 2px solid currentColor; }
    .alert:has(> .alert-close :checked) { display: none; }
    /* <button popovertarget="aviso">… <div class="alert" popover id="aviso">: sale arriba (o abajo, con alert-bottom) y se va solo */
    .alert[popover] { position: fixed; inset: 0 0 auto; width: auto; max-width: none; margin: 0; border: 0; border-radius: 0; padding: 12px; cursor: pointer; }
    .alert-bottom[popover] { inset: auto 0 0; --alert-from: 100%; }
    .alert[popover]:not(:popover-open) { display: none; }
    .alert[popover]:popover-open { animation: fs-alert-in 200ms ease, fs-alert-in 200ms ease calc(var(--alert-time, 3s) + 200ms) reverse forwards; }
    /* Con el ratón encima no se cierra */
    .alert[popover]:hover { animation-play-state: running, paused; }
}
@keyframes fs-alert-in { from { opacity: 0; transform: translateY(var(--alert-from, -100%)); pointer-events: none; } }
`);

/**
 * Aviso: una franja de color con un mensaje. En la página es un aviso fijo; con showAlert() es una franja de todo
 * el ancho pegada arriba (en la capa superior, encima de modales) que baja apareciendo en 200 ms, se cierra sola y al
 * tocarla.
 * @attr color-scheme - primary (por defecto), success, danger, warning, info…
 * @attr variant - solid (por defecto), subtle
 * @attr heading - título en negrita
 * @attr icon - icono de youricons
 * @attr closable - muestra el botón ×
 * @attr toast - modo flotante (lo pone showAlert)
 * @attr position - top (por defecto) o bottom (solo con toast)
 * @slot - el mensaje
 * @csspart base, title, message, close
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires close - al pulsar × (cancelable)
 * @example <fs-alert color-scheme="warning" heading="Atención">Tu plan caduca mañana.</fs-alert>
 */
export class FsAlert extends FastleElement {
    static observedAttributes = ['color-scheme', 'variant', 'heading', 'icon', 'closable', 'toast', 'position'];
    static sheets = [alertSheet];
    static parts = ['base', 'close', 'icon', 'message', 'title'];
    static root = 'alert';
    static variants = { variant: '', toast: true, position: 'pos-' };
    private box!: HTMLDivElement;
    private iconEl!: HTMLSpanElement;
    private titleEl!: HTMLDivElement;
    private closeBtn!: HTMLButtonElement;

    protected render() {
        const a = document.createElement('div');
        a.className = 'alert';
        a.setAttribute('part', 'base');
        a.innerHTML = `<span class="alert-icon"></span><div class="alert-text"><div class="alert-title" part="title"></div>`
            + `<div part="message"><slot></slot></div></div><button type="button" class="alert-close" part="close" hidden>${CLOSE_SVG()}</button>`;
        this.shadowRoot!.append(a);
        this.box = a;
        this.iconEl = a.querySelector('.alert-icon')!;
        this.titleEl = a.querySelector('.alert-title')!;
        this.closeBtn = a.querySelector('.alert-close')!;
        this.closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.emit('close')) this.hasAttribute('toast') ? hideAlert() : this.remove();
        });
    }

    protected update() {
        const scheme = schemeOf(this);
        applyScheme(this.box, scheme, null);
        // Rojo y amarillo interrumpen al lector de pantalla; el resto se anuncia sin cortar
        this.box.setAttribute('role', scheme === 'danger' || scheme === 'warning' ? 'alert' : 'status');
        this.titleEl.textContent = this.getAttribute('heading') ?? '';
        const icon = this.getAttribute('icon');
        if (!icon) this.iconEl.replaceChildren();
        else setIcon(this.iconEl, icon, 18);
        this.closeBtn.hidden = !this.hasAttribute('closable');
        this.closeBtn.setAttribute('aria-label', tr('Cerrar aviso', 'Dismiss'));
        // En modo flotante va en la capa superior (encima de modales y menús)
        if (this.hasAttribute('toast')) this.box.setAttribute('popover', 'manual');
        else this.box.removeAttribute('popover');
    }

    /** Muestra / oculta en modo flotante, con animación */
    show() {
        this.ensureRendered();
        this.box.classList.add('alert-shown');
        setPopover(this.box, true);
        requestAnimationFrame(() => requestAnimationFrame(() => this.box.classList.add('alert-in')));
    }
    hide(done?: () => void) {
        this.ensureRendered();
        this.box.classList.remove('alert-in');
        const end = () => { setPopover(this.box, false); this.box.classList.remove('alert-shown'); done?.(); };
        if (reducedMotion()) end(); else setTimeout(end, 200);
    }
}

define('fs-alert', FsAlert);

/* ------------------ showAlert / hideAlert ------------------ */

let current: FsAlert | null = null;
let timer = 0;

/**
 * Muestra un aviso flotante arriba de la pantalla desde cualquier parte. Se cierra solo a los `duration` ms
 * (0: no se cierra solo) o al tocarlo. Si ya hay uno, lo sustituye. Con el ratón encima no se cierra.
 * @example showAlert('Guardado', 'success');
 * showAlert('Sin conexión', 'danger', { title: 'Error', icon: 'wifi-off' }, 5000);
 */
export function showAlert(message: string, colorScheme = 'primary', options: AlertOptions = {}, duration = 3000): FsAlert {
    if (current) removeNow();
    const el = document.createElement('fs-alert') as FsAlert;
    el.setAttribute('toast', '');
    el.setAttribute('color-scheme', colorScheme);
    if (options.variant) el.setAttribute('variant', options.variant);
    if (options.position) el.setAttribute('position', options.position);
    if (options.title) el.setAttribute('heading', options.title);
    if (options.icon) el.setAttribute('icon', options.icon);
    if (options.closable) el.setAttribute('closable', '');
    if (options.className) el.className = options.className;
    if (typeof options.style === 'string') el.style.cssText = options.style;
    else if (options.style) Object.assign(el.style, options.style);
    el.textContent = message;
    el.addEventListener('click', () => hideAlert());
    const arm = () => { clearTimeout(timer); if (duration > 0) timer = window.setTimeout(hideAlert, duration); };
    // Con el ratón encima no se cierra (da tiempo a leerlo)
    el.addEventListener('pointerenter', () => clearTimeout(timer));
    el.addEventListener('pointerleave', arm);
    document.body.append(el);
    current = el;
    el.show();
    arm();
    return el;
}

/** Cierra el aviso que se esté mostrando (con su animación) */
export function hideAlert(): void {
    const el = current;
    if (!el) return;
    current = null;
    clearTimeout(timer);
    el.hide(() => el.remove());
}

function removeNow() {
    clearTimeout(timer);
    current?.remove();
    current = null;
}

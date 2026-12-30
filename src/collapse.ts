import { FastleElement, applyScheme, css, define } from './utils/base';
import { setIcon } from './utils/icons';
import { schemeCss, schemeOf } from './utils/scheme';
import { createComponentSheet } from './utils/styles';
import { reducedMotion } from './utils/helpers';

const DURATION = 250;

const collapseSheet = createComponentSheet(css`
:host{display:block}
/* Sin componente:
   <details class="collapse">
       <summary class="collapse-title">Título</summary>
       <div class="collapse-content">Contenido</div>
   </details>
   collapse-accent, collapse-filled, collapse-ghost, collapse-sm, collapse-lg   inert: desactivado   open   name="grupo" */
.collapse{--py:16px;--px:16px;--fs:16px;background:var(--fs-card-bg,var(--fs-surface));color:var(--fs-text);border:1px solid var(--fs-card-border,var(--fs-border));border-radius:var(--fs-radius)}
.collapse-sm{--py:10px;--px:12px;--fs:14px}
.collapse-lg{--py:20px;--px:20px;--fs:18px}
.collapse-title{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:var(--py) var(--px);font-size:var(--fs);font-weight:600;
  list-style:none;border-radius:inherit;cursor:pointer;-webkit-user-select:none;user-select:none}
.collapse-title::-webkit-details-marker{display:none}
.collapse-title:focus{outline:none}
.collapse-title:focus-visible{outline:2px solid var(--c-100)}
.collapse-label{flex:1;min-width:0}
.collapse-title:not(:has(.collapse-arrow))::after,
.collapse-arrow:empty{content:"";flex:none;width:10px;height:10px;border-right:2px solid var(--c-100);border-bottom:2px solid var(--c-100);
  transform:rotate(45deg);transition:transform var(--fs-speed)}
.collapse[open] > .collapse-title::after,
.collapse[open] > .collapse-title .collapse-arrow:empty{transform:rotate(225deg)}
/* Con icono propio */
.collapse-arrow{display:inline-flex;flex:none;color:var(--c-100);transition:transform var(--fs-speed)}
.collapse[open] > .collapse-title .collapse-arrow:not(:empty){transform:rotate(180deg)}
.collapse-arrow[hidden]{display:none}
/* El hueco de abajo va en ::after para que al cerrar pueda llegar a 0 */
.collapse-content{min-height:0;padding-inline:var(--px);overflow:hidden}
.collapse-content::after{content:"";display:block;height:var(--py)}
/* Abierto y quieto: sin recortar los anillos de foco del contenido */
.collapse-settled > .collapse-content{overflow:visible}
.collapse::details-content{display:grid;grid-template-rows:0fr;
  transition:grid-template-rows var(--fs-speed),content-visibility var(--fs-speed) allow-discrete}
.collapse[open]::details-content{grid-template-rows:1fr}
.collapse-accent{border-inline-start:4px solid var(--c-100)}
.collapse-filled{background:var(--fs-surface-50);border-color:transparent}
.collapse-ghost{background:none;border-color:transparent}
.collapse[inert] > .collapse-title,.collapse-title[inert]{opacity:.5}
${schemeCss('collapse')}
@media (prefers-reduced-motion:reduce){.collapse::details-content{transition:none}}
`);

/**
 * Contenido que se muestra y se oculta con una animación de altura. Por dentro es un <details class="collapse">.
 * @attr open - abierto (cambiarlo anima la altura)
 * @attr heading, label - texto del título (o usa slot="trigger")
 * @attr name - de los que comparten el mismo, solo uno abierto
 * @attr duration - duración de la animación en ms (250 por defecto)
 * @attr disabled - el título no responde
 * @attr lazy - el contenido que va en un <template> no se crea hasta la primera vez que se abre
 * @attr icon - icono de youricons en lugar de la flecha
 * @attr no-icon - sin flecha
 * @attr variant - accent (borde de color), filled (fondo gris), ghost (sin borde)
 * @attr size - sm, md (por defecto), lg
 * @attr color-scheme - color de la flecha, el borde accent y el foco (primary por defecto)
 * @slot - el contenido
 * @slot trigger - contenido del título (en lugar de heading)
 * @csspart trigger, title, content
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires toggle - al pedir abrir o cerrar, antes de cambiar. detail: { open }. preventDefault() lo impide
 * @fires open - cuando termina de abrirse
 * @fires close - cuando termina de cerrarse
 * @example <fs-collapse heading="Detalles del envío">Llega en 24-48 h.</fs-collapse>
 */
export class FsCollapse extends FastleElement {
    static delegatesFocus = true;
    static upgradeProps = ['open', 'disabled'];
    static observedAttributes = ['open', 'heading', 'label', 'duration', 'disabled', 'icon', 'no-icon', 'variant', 'size', 'color-scheme', 'lazy'];
    static sheets = [collapseSheet];
    static parts = ['trigger', 'title', 'icon', 'arrow', 'content'];
    static root = 'collapse';
    static variants = { variant: '', size: '' };

    private details!: HTMLDetailsElement;
    private summary!: HTMLElement;
    private labelText!: HTMLSpanElement;
    private iconEl!: HTMLSpanElement;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private wasOpen: boolean | null = null;
    private stamped = false;

    protected render() {
        const details = document.createElement('details');
        details.className = 'collapse';
        details.innerHTML = `
            <summary class="collapse-title" part="trigger">
                <span class="collapse-label" part="title"><slot name="trigger"><span></span></slot></span>
                <span class="collapse-arrow" part="icon arrow"></span>
            </summary>
            <div class="collapse-content" part="content"><slot></slot></div>`;
        this.shadowRoot!.append(details);
        this.details = details;
        this.summary = details.querySelector('summary')!;
        this.labelText = details.querySelector('slot[name="trigger"] > span')!;
        this.iconEl = details.querySelector('.collapse-arrow')!;

        // El clic y el teclado pasan por request(), que se puede cancelar
        this.summary.addEventListener('click', (event) => {
            event.preventDefault();
            if (!this.disabled) this.request(!this.open);
        });
        // Abierto por el navegador (p. ej. al buscar en la página)
        details.addEventListener('toggle', () => { if (details.open !== this.open) this.open = details.open; });
    }

    protected update() {
        applyScheme(this.details, schemeOf(this), null);
        const ms = this.durationMs();
        if (ms === DURATION) this.details.style.removeProperty('--fs-speed'); else this.details.style.setProperty('--fs-speed', `${ms}ms`);
        this.labelText.textContent = this.getAttribute('heading') ?? this.getAttribute('label') ?? '';
        this.summary.inert = this.disabled;

        const icon = this.getAttribute('icon');
        this.iconEl.hidden = this.hasAttribute('no-icon');
        if (!icon) this.iconEl.replaceChildren();
        else setIcon(this.iconEl, icon, 16);

        const open = this.open;
        if (open) this.stamp();
        this.details.open = open;
        if (this.wasOpen === null) {
            // La primera vez no se avisa
            this.wasOpen = open;
            this.details.classList.toggle('collapse-settled', open);
            if (open) this.closeGroup();
            return;
        }
        if (open === this.wasOpen) return;
        this.wasOpen = open;
        if (open) this.closeGroup();
        this.details.classList.remove('collapse-settled');
        clearTimeout(this.timer);
        this.timer = setTimeout(() => {
            this.details.classList.toggle('collapse-settled', open);
            this.emit(open ? 'open' : 'close');
        }, ms);
    }

    /** Duración efectiva (0 con movimiento reducido) */
    protected durationMs(): number {
        if (reducedMotion()) return 0;
        const ms = Number(this.getAttribute('duration'));
        return this.hasAttribute('duration') && ms >= 0 ? ms : DURATION;
    }

    /** Cierra los demás que tengan el mismo name */
    private closeGroup() {
        const name = this.getAttribute('name');
        if (!name) return;
        for (const other of (this.getRootNode() as Document | ShadowRoot).querySelectorAll(`${this.localName}[open]`)) {
            if (other !== this && other.getAttribute('name') === name) other.removeAttribute('open');
        }
    }

    /** lazy: el <template> hijo se convierte en contenido la primera vez que se abre */
    private stamp() {
        if (this.stamped || !this.hasAttribute('lazy')) return;
        this.stamped = true;
        for (const tpl of Array.from(this.children)) {
            if (tpl instanceof HTMLTemplateElement && !tpl.slot) tpl.replaceWith(tpl.content.cloneNode(true));
        }
    }

    /** Pide abrir o cerrar: lanza toggle (cancelable) y, si nadie lo impide, cambia */
    protected request(next: boolean): boolean {
        if (next === this.open) return false;
        if (!this.emit('toggle', { open: next })) return false;
        this.open = next;
        return true;
    }

    get open() { return this.flag('open'); }
    set open(v: boolean) { this.setFlag('open', v); }
    get disabled() { return this.flag('disabled'); }
    set disabled(v: boolean) { this.setFlag('disabled', v); }

    /** Abre (lanza toggle) */
    show() { this.request(true); }
    /** Cierra (lanza toggle) */
    hide() { this.request(false); }
    /** Abre o cierra (lanza toggle) */
    toggle() { this.request(!this.open); }
    isOpen() { return this.open; }

    disconnectedCallback() { clearTimeout(this.timer); }
}

define('fs-collapse', FsCollapse);

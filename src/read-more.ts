import { FastleElement, applyScheme, css, define, focusRing, tr, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg } from './utils/icons';
import { reducedMotion } from './utils/helpers';

const CHEVRON = () => iconSvg('chevron-down', 14, { weight: 2.4 });
/** "background" / "surface-50" / "primary.50" → var(--…); un color CSS se deja igual */
const themeColor = (v: string) => (/^[a-z]+([.-][a-z0-9]+)*$/i.test(v) && !/^(transparent|white|black|currentcolor)$/i.test(v)
    ? `var(--fs-${v.replace(/\./g, '-')})` : v);

const readMoreSheet = createComponentSheet(css`
:host{display:block;line-height:1.55;--fade:var(--fs-background)}
.read-more-wrap{position:relative}
.read-more-content{position:relative;overflow:hidden}
.read-more-content.read-more-clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:var(--lines)}
.read-more-content.read-more-clamp.read-more-faded{display:block;-webkit-line-clamp:unset;max-height:calc(var(--lines) * 1lh)}
.read-more-content.read-more-cut{max-height:var(--max)}
.read-more-fade{position:absolute;inset-inline-start:0;inset-inline-end:0;bottom:0;height:min(48px,60%);pointer-events:none;
  background:linear-gradient(to bottom,color-mix(in srgb,var(--fade) 0%,transparent),var(--fade))}
.read-more-trigger{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;margin-top:4px;cursor:pointer;
  font:inherit;font-weight:600;color:var(--c-100);border-radius:calc(var(--fs-radius) / 2);transition:box-shadow var(--fs-duration),opacity var(--fs-duration)}
.read-more-trigger:hover{opacity:.8}
.read-more-trigger:active{opacity:.6}
.read-more-trigger:focus-visible{${focusRing}}
.read-more-icon{display:inline-flex;transition:transform var(--fs-duration)}
.read-more-trigger[aria-expanded="true"] .read-more-icon{transform:rotate(180deg)}
.read-more-row{display:flex}
.read-more-row.read-more-center{justify-content:center}.read-more-row.read-more-right{justify-content:flex-end}
/* Flotante: píldora encima del final del contenido */
.read-more-row.read-more-overlay{position:absolute;inset-inline-start:0;inset-inline-end:0;bottom:6px;padding:0 4px;pointer-events:none}
.read-more-row.read-more-overlay .read-more-trigger{pointer-events:auto;margin:0;padding:6px 14px;font-size:13px;color:var(--fs-text);background:var(--fs-surface);
  border:1px solid var(--fs-border);border-radius:var(--fs-radius-full);box-shadow:var(--fs-shadow-2,0 2px 4px #00000029)}
/* Al final de la última línea: "… Leer más" tapando el final del texto */
.read-more-row.read-more-inline{position:absolute;inset-inline-end:0;bottom:0;padding-inline-start:2.5em;
  background:linear-gradient(var(--way,to right),color-mix(in srgb,var(--fade) 0%,transparent),var(--fade) 2em)}
.read-more-row.read-more-inline:dir(rtl){--way:to left}
.read-more-row.read-more-inline .read-more-trigger{margin:0}
.read-more-row.read-more-inline .read-more-trigger::before{content:"… ";color:var(--fs-text);font-weight:400;white-space:pre}
:where(:host) [hidden]{display:none!important}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <div class="read-more"><div class="read-more-text">…</div><label class="read-more-toggle"><input type="checkbox">…</label></div>
       El alto se anima con dos filas: la de lo que se ve y la del resto, que va de 0fr a 1fr */
    .read-more { --lines: 3; --cut: calc(var(--lines) * 1lh); --bg: var(--read-more-bg, var(--fs-background)); display: grid; grid-template-rows: var(--cut) 0fr auto; line-height: 1.55;
        transition: grid-template-rows var(--fs-speed) cubic-bezier(.33, 1, .68, 1); }
    .read-more:dir(rtl) { --way: -90deg; }
    .read-more-text { grid-row: 1 / 3; grid-column: 1; position: relative; min-width: 0; min-height: 0; overflow: hidden; }
    .read-more:has(> .read-more-toggle :checked) { grid-template-rows: var(--cut) 1fr auto; }
    /* Los «…» salen al terminar de recogerse: antes, el texto se cortaría de golpe */
    .read-more:not(.read-more-tall, .read-more-soft, .read-more-inline, .read-more-fits, :has(> .read-more-toggle :checked)) > .read-more-text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--lines); animation: fs-unclamp var(--fs-speed); }
    .read-more-toggle { grid-row: 3; grid-column: 1; justify-self: start; display: inline-flex; align-items: center; gap: 4px; margin-top: 4px; font-weight: 600; color: var(--fs-primary-100); cursor: pointer; border-radius: 4px; transition: opacity var(--fs-duration); }
    .read-more-toggle:hover { opacity: .8; }
    .read-more-toggle:active { opacity: .6; }
    .read-more-toggle input { position: absolute; opacity: 0; pointer-events: none; }
    .read-more-toggle:has(:focus-visible) { outline: 2px solid var(--fs-primary-100); outline-offset: 2px; }
    .read-more-toggle::after { content: attr(data-more); white-space: nowrap; }
    .read-more-toggle:has(:checked)::after { content: attr(data-less); }
    .read-more-toggle > .yi { order: 1; font-size: 14px; transition: rotate var(--fs-duration); }
    .read-more-toggle:has(:checked) > .yi { rotate: 180deg; }
    /* read-more-tall: recorta por alto (--height) en vez de por líneas */
    .read-more-tall { --cut: var(--height, 60px); }
    /* read-more-soft: se desvanece abajo */
    .read-more-soft > .read-more-text::after { content: ""; position: absolute; inset: auto 0 0; height: min(48px, 60%); pointer-events: none; background: linear-gradient(transparent, var(--bg)); transition: opacity var(--fs-speed); }
    .read-more-soft:has(> .read-more-toggle :checked) > .read-more-text::after { opacity: 0; }
    /* read-more-inline: el enlace al final de la última línea. read-more-float: un botón flotando encima */
    .read-more-inline:not(:has(> .read-more-toggle :checked)) > .read-more-toggle { grid-row: 1; place-self: end; z-index: 1; margin: 0; padding-inline-start: 2.5em; border-radius: 0; background: linear-gradient(var(--way, 90deg), transparent, var(--bg) 2em); }
    .read-more-inline:not(:has(> .read-more-toggle :checked)) > .read-more-toggle::before { content: "… "; white-space: pre; color: var(--fs-text); font-weight: 400; margin-inline-end: -4px; }
    .read-more-float > .read-more-toggle { justify-self: center; z-index: 1; padding: 6px 14px; border: 1px solid var(--fs-border); border-radius: var(--fs-radius-full); background: var(--fs-surface); color: var(--fs-text); font-size: 13px; box-shadow: var(--fs-shadow-2); }
    .read-more-float:not(:has(> .read-more-toggle :checked)) > .read-more-toggle { grid-row: 1; align-self: end; margin: 0 0 6px; }
    /* Cabe entero (lo pone fastle.js): sin enlace */
    .read-more-fits { display: block; }
    .read-more-fits > .read-more-toggle, .read-more-fits > .read-more-text::after { display: none; }
}
@keyframes fs-unclamp { from, to { -webkit-line-clamp: 999; } }
`);

/**
 * Contenido recortado con "Leer más" / "Leer menos". El enlace solo sale si el contenido no cabe.
 * Por líneas (number-of-lines) o por altura (max-height), con degradado y el enlace
 * debajo, al final de la última línea o flotando encima.
 * @attr number-of-lines - líneas visibles recortado (3 por defecto)
 * @attr max-height - altura recortada en px (en lugar de líneas; para cualquier contenido)
 * @attr fade - degradado al final en vez de los "…"
 * @attr fade-color - color del degradado: el del fondo donde está ("surface" dentro de una tarjeta). Por defecto background
 * @attr trigger-placement - below (por defecto), inline (al final de la última línea: "… Leer más") u overlay (botón flotante)
 * @attr trigger-align - left, center, right (por defecto left; center con overlay)
 * @attr show-icon - "false" quita el chevron del enlace
 * @attr read-more-text, read-less-text - textos del enlace ("Leer más" / "Leer menos" en el idioma de la página)
 * @attr show-less - "false": una vez desplegado no se puede recoger
 * @attr expanded - desplegado (empieza así si ya lo tiene)
 * @attr animated - "false" no anima la altura
 * @attr duration - duración de la animación en ms (250 por defecto)
 * @attr color-scheme - color del enlace (primary por defecto)
 * @slot - el contenido
 * @slot collapsed - lo que se ve recogido en lugar del contenido recortado (p. ej. un resumen)
 * @csspart content, trigger, fade
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires toggle - al desplegar o recoger. detail: { expanded }. preventDefault() lo impide
 * @example <fs-read-more number-of-lines="3">Un texto largo…</fs-read-more>
 */
export class FsReadMore extends FastleElement {
    static upgradeProps = ['expanded'];
    static observedAttributes = ['number-of-lines', 'max-height', 'fade', 'fade-color', 'trigger-placement', 'trigger-align', 'show-icon',
        'read-more-text', 'read-less-text', 'show-less', 'expanded', 'animated', 'duration', 'color-scheme'];
    static sheets = [readMoreSheet];
    static parts = ['content', 'fade', 'trigger', 'icon'];
    private content!: HTMLDivElement;
    private fadeEl!: HTMLDivElement;
    private row!: HTMLDivElement;
    private btn!: HTMLButtonElement;
    private mainSlot!: HTMLSlotElement;
    private collapsedSlot!: HTMLSlotElement;
    private overflows = false;
    private anim?: Animation;
    private ro?: ResizeObserver;
    private wasExpanded: boolean | null = null;

    protected render() {
        const wrap = document.createElement('div');
        wrap.className = 'read-more-wrap';
        wrap.innerHTML = '<div class="read-more-content" part="content"><slot></slot><div class="read-more-fade" part="fade" hidden></div></div>'
            + '<slot name="collapsed" hidden></slot>'
            + '<div class="read-more-row"><button type="button" class="read-more-trigger" part="trigger"><span class="t"></span><span class="read-more-icon"></span></button></div>';
        this.shadowRoot!.append(wrap);
        this.content = wrap.querySelector('.read-more-content')!;
        this.fadeEl = wrap.querySelector('.read-more-fade')!;
        this.row = wrap.querySelector('.read-more-row')!;
        this.btn = wrap.querySelector('.read-more-trigger')!;
        this.mainSlot = wrap.querySelector('slot:not([name])')!;
        this.collapsedSlot = wrap.querySelector('slot[name="collapsed"]')!;
        this.btn.addEventListener('click', () => this.toggle());
        this.mainSlot.addEventListener('slotchange', () => this.measure());
        this.collapsedSlot.addEventListener('slotchange', () => this.update());
    }

    connectedCallback() {
        super.connectedCallback();
        if (typeof ResizeObserver !== 'undefined' && !this.ro) {
            // Solo si cambia el ancho (medir cambia el alto: si no, se llamaría a sí mismo)
            let width = -1;
            this.ro = new ResizeObserver((entries) => {
                const w = Math.round(entries[0]?.contentRect.width ?? 0);
                if (w === width) return;
                width = w;
                this.measure();
            });
            this.ro.observe(this);
        }
    }
    disconnectedCallback() { this.ro?.disconnect(); this.ro = undefined; }

    private get lines() { const n = Number(this.getAttribute('number-of-lines') ?? 3); return n > 0 ? n : 3; }
    /** Alto del texto plegado, en px (atributo max-height); null si no hay */
    get maxHeight(): number | null { const v = this.getAttribute('max-height'); return v === null || isNaN(Number(v)) ? null : Number(v); }
    set maxHeight(v: number | string | null) { setAttr(this, 'max-height', v); }
    private get hasCollapsed() { return this.collapsedSlot.assignedNodes().length > 0; }
    private get placement() {
        const p = this.getAttribute('trigger-placement');
        return p === 'inline' || p === 'overlay' ? p : 'below';
    }

    /** Estilo del contenido desplegado (true) o recortado (false), sin animar */
    private applyClip(expanded: boolean) {
        const max = this.maxHeight;
        this.content.style.setProperty('--lines', String(this.lines));
        if (max !== null) this.content.style.setProperty('--max', `${max}px`);
        const clip = !expanded && !this.hasCollapsed;
        this.content.classList.toggle('read-more-cut', clip && max !== null);
        this.content.classList.toggle('read-more-clamp', clip && max === null);
        this.content.classList.toggle('read-more-faded', this.flag('fade'));
    }

    /** ¿No cabe? Se mira recortado: el contenido mide más que lo que se ve */
    private measure() {
        if (!this.content) return;
        if (this.anim) { this.paint(); return; }
        const expanded = this.expanded;
        this.applyClip(true);
        const full = this.content.scrollHeight;
        this.applyClip(false);
        const cut = this.content.clientHeight;
        this.applyClip(expanded);
        this.overflows = this.hasCollapsed || (full > 0 && full > cut + 1);
        this.paint();
    }

    protected update() {
        if (!this.content) return;
        applyScheme(this.btn, this.getAttribute('color-scheme'));
        const fade = this.getAttribute('fade-color');
        if (fade) this.style.setProperty('--fade', themeColor(fade)); else this.style.removeProperty('--fade');

        const expanded = this.expanded;
        const collapsedView = this.hasCollapsed && !expanded;
        this.collapsedSlot.hidden = !collapsedView;
        this.content.hidden = collapsedView;

        if (this.wasExpanded !== null && this.wasExpanded !== expanded && !this.hasCollapsed) this.animateTo(expanded);
        else if (!this.anim) this.applyClip(expanded);
        this.wasExpanded = expanded;
        this.measure();
    }

    /** Enlace, degradado y su sitio */
    private paint() {
        const expanded = this.expanded;
        const placement = this.placement;
        const floating = placement !== 'below' && !expanded && this.overflows;
        const showLess = this.getAttribute('show-less') !== 'false';
        this.row.hidden = !this.overflows || (expanded && !showLess);
        const align = this.getAttribute('trigger-align') ?? (placement === 'overlay' ? 'center' : '');
        this.row.className = ['read-more-row', floating && `read-more-${placement}`, align && `read-more-${align}`].filter(Boolean).join(' ');
        // Flotante: dentro del contenido (encima del final); debajo: después
        if (floating && this.row.parentElement !== this.content) this.content.append(this.row);
        if (!floating && this.row.parentElement === this.content) this.content.after(this.collapsedSlot, this.row);
        this.fadeEl.hidden = !(this.flag('fade') && this.overflows && !expanded && !this.hasCollapsed);

        this.btn.setAttribute('aria-expanded', String(expanded));
        this.btn.querySelector('.t')!.textContent = expanded
            ? (this.getAttribute('read-less-text') ?? tr('Leer menos', 'Read less'))
            : (this.getAttribute('read-more-text') ?? tr('Leer más', 'Read more'));
        const icon = this.btn.querySelector('.read-more-icon')!;
        const withIcon = this.getAttribute('show-icon') !== 'false' && !(floating && placement === 'inline');
        if (withIcon && !icon.firstChild) icon.innerHTML = CHEVRON();
        if (!withIcon) icon.replaceChildren();
    }

    /** Anima la altura entre recortado y entero */
    private animateTo(expanded: boolean) {
        const animated = this.getAttribute('animated') !== 'false' && !reducedMotion() && typeof this.content.animate === 'function';
        if (!animated) { this.applyClip(expanded); return; }
        const fromH = this.content.getBoundingClientRect().height;
        this.applyClip(false);
        const cutH = this.content.getBoundingClientRect().height;
        this.applyClip(true);
        const fullH = this.content.scrollHeight;
        const toH = expanded ? fullH : cutH;
        // Mientras se anima, sin recortar por líneas (el alto lo pone la animación)
        this.anim?.cancel();
        const ms = Number(this.getAttribute('duration') ?? 250);
        this.anim = this.content.animate([{ height: `${fromH}px` }, { height: `${toH}px` }], { duration: isNaN(ms) ? 250 : ms, easing: 'cubic-bezier(.33,1,.68,1)' });
        const anim = this.anim;
        this.fadeEl.hidden = true;
        anim.finished.then(() => {
            if (this.anim !== anim) return;
            this.anim = undefined;
            this.applyClip(this.expanded);
            this.measure();
        }, () => { /* interrumpida */ });
    }

    get expanded() { return this.flag('expanded'); }
    set expanded(v: boolean) { this.setFlag('expanded', v); }

    /** Despliega o recoge (lanza toggle, cancelable) */
    toggle() {
        const next = !this.expanded;
        if (!this.emit('toggle', { expanded: next })) return;
        this.expanded = next;
    }
}

define('fs-read-more', FsReadMore);

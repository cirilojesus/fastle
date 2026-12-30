import { FastleElement, css, define, uid, toBool, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { position, supportsPopover, type Placement } from './utils/floating';
import { reducedMotion } from './utils/helpers';


const tooltipSheet = createComponentSheet(css`
:host{display:inline-block;vertical-align:middle}
.tooltip{display:none;position:fixed;margin:0;padding:6px 10px;max-width:min(260px,calc(100vw - 16px));border:0;overflow:visible;
  border-radius:6px;background:var(--fs-tooltip-bg,var(--fs-text));color:var(--fs-tooltip-text,var(--fs-background));
  font-family:var(--fs-font);font-size:13px;line-height:1.4;font-weight:400;text-align:start;white-space:normal;overflow-wrap:break-word;
  box-shadow:var(--fs-shadow-2,0 2px 4px #00000029);z-index:1500;
  opacity:0;transform:translateY(4px);transition:opacity 100ms ease,transform 100ms ease}
.tooltip.tooltip-open{display:block}
/* Entra en 120 ms y sale en 100 ms */
.tooltip.tooltip-in{opacity:1;transform:none;transition-duration:120ms}
.tooltip[data-placement^="bottom"]{transform:translateY(-4px)}
.tooltip[data-placement^="left"]{transform:translateX(4px)}
.tooltip[data-placement^="right"]{transform:translateX(-4px)}
.tooltip.tooltip-in[data-placement]{transform:none}
@media (prefers-reduced-motion: reduce){.tooltip{transition:none}}
/* Flecha: un triángulo de 12 × 6 px fuera de la burbuja, del color del fondo */
.tooltip-arrow{position:absolute;width:12px;height:6px;background:inherit}
:host([has-arrow="false"]) .tooltip-arrow{display:none}
.tooltip[data-placement^="top"] .tooltip-arrow{bottom:-6px;clip-path:polygon(0 0,100% 0,50% 100%)}
.tooltip[data-placement^="bottom"] .tooltip-arrow{top:-6px;clip-path:polygon(50% 0,100% 100%,0 100%)}
.tooltip[data-placement^="left"] .tooltip-arrow{right:-6px;width:6px;height:12px;clip-path:polygon(0 0,100% 50%,0 100%)}
.tooltip[data-placement^="right"] .tooltip-arrow{left:-6px;width:6px;height:12px;clip-path:polygon(100% 0,100% 100%,0 50%)}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <span class="tip"><button>…</button><span class="tooltip" role="tooltip">Texto</span></span> */
    .tip { position: relative; display: inline-block; --away: 0 4px; }
    .tip > .tooltip { display: block; position: absolute; bottom: calc(100% + 8px); left: 50%; width: max-content; max-width: 240px; margin-left: var(--shift, 0px); transform: translate(-50%, 0); pointer-events: none;
        opacity: 1; transition: opacity 120ms ease, translate 120ms ease, display 120ms allow-discrete; }
    @starting-style { .tip > .tooltip { opacity: 0; translate: var(--away); } }
    /* Con el ratón espera un poco; con el teclado sale al momento */
    .tip:hover:not(:has(:focus-visible)) > .tooltip { transition-delay: var(--tip-delay, 300ms), var(--tip-delay, 300ms), 0s; }
    .tip:not(:hover, :has(:focus-visible)) > .tooltip { display: none; opacity: 0; translate: var(--away); transition-duration: 100ms; }
    .tip > .tooltip::after { content: ""; position: absolute; top: 100%; left: calc(50% - 6px - var(--shift, 0px)); width: 12px; height: 6px; background: inherit; clip-path: polygon(0 0, 100% 0, 50% 100%); }
    .tip-bottom { --away: 0 -4px; }
    .tip-bottom > .tooltip { bottom: auto; top: calc(100% + 8px); }
    .tip-bottom > .tooltip::after { top: -6px; transform: scaleY(-1); }
    .tip-right { --away: -4px 0; }
    .tip-right > .tooltip { bottom: auto; top: 50%; left: calc(100% + 8px); transform: translate(0, -50%); }
    .tip-right > .tooltip::after { top: calc(50% - 6px); left: -6px; width: 6px; height: 12px; clip-path: polygon(100% 0, 100% 100%, 0 50%); }
    .tip-left { --away: 4px 0; }
    .tip-left > .tooltip { bottom: auto; top: 50%; left: auto; right: calc(100% + 8px); transform: translate(0, -50%); }
    .tip-left > .tooltip::after { top: calc(50% - 6px); left: 100%; width: 6px; height: 12px; clip-path: polygon(0 0, 100% 50%, 0 100%); }
    .tip-start > .tooltip { left: auto; inset-inline-start: 0; transform: none; }
    .tip-start > .tooltip::after { left: auto; inset-inline-start: 16px; }
    .tip-end > .tooltip { left: auto; inset-inline-end: 0; transform: none; }
    .tip-end > .tooltip::after { left: auto; inset-inline-end: 16px; }
    /* tip-press: al pulsar, y se va solo (--tip-time) */
    .tip-press:not(:focus-within) > .tooltip { display: none; }
    .tip-press:focus-within > .tooltip { display: block; opacity: 1; translate: none; animation: fs-tip 120ms ease, fs-tip 100ms ease var(--tip-time, 3s) reverse forwards; }
    /* Cerrado con Esc (lo pone fastle.js) hasta que se sale */
    .tip.tip-off > .tooltip { display: none; }
}
@keyframes fs-tip { from { opacity: 0; translate: var(--away); } }
`);

/**
 * Burbuja con un texto corto junto a un elemento (un icono de información, un botón con solo icono…).
 * Envuelve a su trigger. Por defecto se abre al pasar el ratón o al llegar con el teclado (Tab) y se cierra
 * al salir, con Esc o al hacer clic fuera. También puede abrirse al tocar (open-on="press")
 * o al mantener pulsado (open-on="longPress"), y cerrarse solo tras `duration`.
 * @attr label - el texto (o usa el slot label para contenido con formato)
 * @attr placement - top (por defecto), bottom, left, right, y sus -start / -end (top-start…). Si no cabe, se da la vuelta
 * @attr open-on - hover (por defecto: ratón y foco), press (clic), longPress (mantener pulsado)
 * @attr delay - espera en ms antes de abrirse con el ratón (300 por defecto)
 * @attr duration - se cierra solo tras estos ms (0: no). Por defecto 0 con hover y 3000 con press / longPress
 * @attr has-arrow - "false" quita la flecha
 * @attr disabled - no se abre
 * @attr open - abierto (refleja el estado; ponerlo o quitarlo lo abre o lo cierra)
 * @slot - el trigger
 * @slot label - contenido de la burbuja (en lugar de label)
 * @csspart tooltip, arrow
 * @fires open-change - al abrirse o cerrarse; detail: { open }
 * @example <fs-tooltip label="Se guarda cada 5 minutos"><fs-button variant="ghost" icon="info"></fs-button></fs-tooltip>
 */
export class FsTooltip extends FastleElement {
    static observedAttributes = ['label', 'placement', 'has-arrow', 'disabled', 'open'];
    static sheets = [tooltipSheet];
    static parts = ['arrow', 'tooltip'];
    private tip!: HTMLDivElement;
    private arrow!: HTMLSpanElement;
    private labelSlot!: HTMLSlotElement;
    private defaultSlot!: HTMLSlotElement;
    private _open = false;
    private syncing = false;
    private showTimer = 0;
    private hideTimer = 0;
    private autoTimer = 0;
    private pressTimer = 0;
    private frame = 0;
    /** El último toque fue un clic largo (para no alternar al soltar) */
    private longPressed = false;

    protected render() {
        const root = this.shadowRoot!;
        const t = document.createElement('template');
        t.innerHTML = `<slot></slot><div class="tooltip" part="tooltip" role="tooltip" id="${uid('fs-tip')}" popover="manual">`
            + `<span class="tooltip-arrow" part="arrow"></span><slot name="label"></slot></div>`;
        root.append(t.content);
        this.tip = root.querySelector('.tooltip')!;
        this.arrow = root.querySelector('.tooltip-arrow')!;
        this.labelSlot = root.querySelector('slot[name="label"]')!;
        this.defaultSlot = root.querySelector('slot:not([name])')!;
        this.defaultSlot.addEventListener('slotchange', () => this.describe());

        // Ratón (solo hover): con espera al abrir y un margen al salir (se puede pasar a la burbuja)
        this.addEventListener('pointerenter', (e) => {
            if (this.mode !== 'hover' || (e as PointerEvent).pointerType === 'touch') return;
            clearTimeout(this.hideTimer);
            clearTimeout(this.showTimer);
            this.showTimer = window.setTimeout(() => this.show(), this.delay);
        });
        this.addEventListener('pointerleave', () => {
            if (this.mode !== 'hover') return;
            clearTimeout(this.showTimer);
            this.hideTimer = window.setTimeout(() => this.close(), 100);
        });
        // Teclado: al llegar con Tab (no con un clic de ratón)
        this.addEventListener('focusin', (e) => {
            if (this.mode !== 'hover') return;
            const target = e.composedPath()[0] as Element;
            let visible = true;
            try { visible = target.matches(':focus-visible'); } catch { /* sin soporte: siempre */ }
            if (visible) { clearTimeout(this.hideTimer); this.show(); }
        });
        this.addEventListener('focusout', () => { if (this.mode === 'hover') this.close(); });
        // Clic: press alterna; con hover, pulsar el trigger lo oculta (como los tooltips nativos)
        this.addEventListener('click', () => {
            if (this.mode === 'press') this.toggle();
            else if (this.mode === 'hover') { clearTimeout(this.showTimer); this.close(); }
        });
        // Mantener pulsado
        this.addEventListener('pointerdown', () => {
            if (this.mode !== 'longPress') return;
            this.longPressed = false;
            clearTimeout(this.pressTimer);
            this.pressTimer = window.setTimeout(() => { this.longPressed = true; this.show(); }, 500);
        });
        const cancelPress = () => clearTimeout(this.pressTimer);
        this.addEventListener('pointerup', cancelPress);
        this.addEventListener('pointercancel', cancelPress);
        this.addEventListener('contextmenu', (e) => { if (this.mode === 'longPress' && this.longPressed) e.preventDefault(); });
    }

    connectedCallback() {
        super.connectedCallback();
        this.describe();
    }

    disconnectedCallback() {
        if (this._open) this.close();
        clearTimeout(this.showTimer);
    }

    protected update() {
        // El texto de label va como contenido por defecto del slot label
        const label = this.getAttribute('label') ?? '';
        if (this.labelSlot.textContent !== label) this.labelSlot.textContent = label;
        this.describe();
        if (this.disabled && this._open) this.close();
        if (this.syncing || !this.isConnected) return;
        const want = this.hasAttribute('open');
        if (want && !this._open) this.show();
        else if (!want && this._open) this.close();
        else if (this._open) this.place();
    }

    private get mode(): 'hover' | 'press' | 'longPress' {
        const m = this.getAttribute('open-on');
        return m === 'press' || m === 'longPress' ? m : 'hover';
    }
    /** Espera antes de mostrarse al pasar el ratón, en ms (atributo delay, por defecto 300) */
    get delay(): number {
        const n = Number(this.getAttribute('delay') ?? 300);
        return Number.isFinite(n) && n >= 0 ? n : 300;
    }
    set delay(v: number | string | null) { setAttr(this, 'delay', v); }
    /** Cierre automático: el atributo duration o, si no hay, 0 con hover y 3000 con press / longPress */
    get duration(): number {
        const attr = this.getAttribute('duration');
        const n = attr === null ? (this.mode === 'hover' ? 0 : 3000) : Number(attr);
        return Number.isFinite(n) && n > 0 ? n : 0;
    }
    set duration(v: number | string | null) { setAttr(this, 'duration', v); }

    get disabled() { return this.flag('disabled'); }
    set disabled(v: boolean) { this.setFlag('disabled', v); }
    get label() { return this.getAttribute('label') ?? ''; }
    set label(v: string) { this.setAttribute('label', v); }

    /** El trigger lleva el texto como descripción accesible (no se puede enlazar con aria-describedby a través del shadow DOM) */
    private describe() {
        const t = this.defaultSlot?.assignedElements()[0];
        const text = this.getAttribute('label') || this.labelSlot?.assignedNodes().map((n) => n.textContent).join(' ').trim() || '';
        if (!t) return;
        if (text && !this.disabled) t.setAttribute('aria-description', text);
        else t.removeAttribute('aria-description');
    }

    /** ¿Se está mostrando? */
    isOpen() { return this._open; }
    /** Lo muestra si está oculto y al revés */
    toggle() { this._open ? this.close() : this.show(); }


    /** Abierto o cerrado, igual que el atributo open: `el.open = true` lo abre (y vale `open={true}` en React, `:open` en Vue…) */
    get open(): boolean { return this._open; }
    set open(v: boolean) { this.toggleAttribute('open', toBool(v)); }
    /** Muestra el tooltip */
    show(): void {
        this.ensureRendered();
        if (this._open || this.disabled || !this.isConnected) return;
        if (!this.label && this.labelSlot.assignedNodes().length === 0) return;
        this._open = true;
        this.reflect(true);
        this.tip.classList.add('tooltip-open');
        if (supportsPopover()) { try { this.tip.showPopover(); } catch { /* ya abierto */ } }
        this.place();
        requestAnimationFrame(() => { if (this._open) this.tip.classList.add('tooltip-in'); });
        window.addEventListener('scroll', this.onMove, true);
        window.addEventListener('resize', this.onMove);
        document.addEventListener('keydown', this.onKey, true);
        document.addEventListener('pointerdown', this.onOutside, true);
        clearTimeout(this.autoTimer);
        if (this.duration) this.autoTimer = window.setTimeout(() => this.close(), this.duration);
        this.emit('open-change', { open: true });
    }

    /** Oculta el tooltip */
    close(): void {
        clearTimeout(this.showTimer);
        clearTimeout(this.autoTimer);
        if (!this._open) return;
        this._open = false;
        this.reflect(false);
        window.removeEventListener('scroll', this.onMove, true);
        window.removeEventListener('resize', this.onMove);
        document.removeEventListener('keydown', this.onKey, true);
        document.removeEventListener('pointerdown', this.onOutside, true);
        cancelAnimationFrame(this.frame);
        this.tip.classList.remove('tooltip-in');
        const hide = () => {
            if (this._open) return;
            this.tip.classList.remove('tooltip-open');
            if (supportsPopover()) { try { this.tip.hidePopover(); } catch { /* ya cerrado */ } }
        };
        if (reducedMotion()) hide(); else window.setTimeout(hide, 100);
        this.emit('open-change', { open: false });
    }

    private reflect(on: boolean) {
        this.syncing = true;
        this.toggleAttribute('open', on);
        this.syncing = false;
    }

    /** Coloca la burbuja y su flecha apuntando al centro del trigger */
    private place() {
        const anchor = this.defaultSlot.assignedElements()[0] ?? this;
        const placement = (this.getAttribute('placement') ?? 'top') as Placement;
        // La punta de la flecha a 6 px del trigger (la burbuja a 12); sin flecha, la burbuja a 6
        const final = position(anchor, this.tip, { placement, offset: this.getAttribute('has-arrow') === 'false' ? 6 : 12 });
        const a = anchor.getBoundingClientRect();
        const f = this.tip.getBoundingClientRect();
        const side = final.split('-')[0];
        const clamp = (v: number, max: number) => Math.max(6, Math.min(v, max - 18));
        if (side === 'top' || side === 'bottom') {
            this.arrow.style.left = `${clamp(a.left + a.width / 2 - f.left - 6, f.width)}px`;
            this.arrow.style.top = '';
        } else {
            this.arrow.style.top = `${clamp(a.top + a.height / 2 - f.top - 6, f.height)}px`;
            this.arrow.style.left = '';
        }
    }

    private onMove = () => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this._open && this.place());
    };

    private onKey = (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        // Primero se cierra el tooltip; el siguiente Esc ya llega al modal (o al menú)
        e.preventDefault();
        e.stopPropagation();
        this.close();
    };

    private onOutside = (e: Event) => {
        if (!e.composedPath().includes(this)) this.close();
    };
}

define('fs-tooltip', FsTooltip);

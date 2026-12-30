import { FastleElement, css, define } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { StaggerController, type StaggerAnimValues } from './utils/stagger-engine';

export { STAGGER_PRESETS, type StaggerAnimatedStyles, type StaggerAnimValues, type StaggerOrder, type StaggerPreset } from './utils/stagger-engine';

const staggerSheet = createComponentSheet(css`
:host{display:block}
.stagger{display:contents}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <div class="stagger-in"> … </div>: los hijos entran uno detrás de otro. Con stagger-out en él, salen */
    .stagger-in { --step: 80ms; --time: 400ms; --move: translateY(20px) scale(.95); }
    .stagger-in > * { transition: opacity var(--time) cubic-bezier(.4, 0, .2, 1), transform var(--time) cubic-bezier(.4, 0, .2, 1), visibility var(--time); transition-delay: calc(max(var(--at), 0) * var(--step)); }
    @starting-style { .stagger-in > * { opacity: 0; transform: var(--move); } }
    .stagger-out > *, .stagger-toggle:has(:checked) + .stagger-in > *, .stagger-toggle:has(.stagger-replay:active) + .stagger-in > * { opacity: 0; transform: var(--move); visibility: hidden; }
    /* Repetir: al pulsar se esconden de golpe y al soltar vuelven a entrar */
    .stagger-toggle:has(.stagger-replay:active) + .stagger-in > * { transition: none; }
    /* El lugar de cada uno, contando desde el principio (--i) y desde el final (--j) */
    ${Array.from({ length: 24 }, (_, i) => `.stagger-in > :nth-child(${i + 1}) { --i: ${i}; }\n    .stagger-in > :nth-last-child(${i + 1}) { --j: ${i}; }`).join('\n    ')}
    .stagger-in > :nth-child(n + 25) { --i: 24; }
    .stagger-in > :nth-last-child(n + 25) { --j: 24; }
    /* El orden: stagger-reverse, del último al primero; stagger-center, desde el centro */
    .stagger-in > * { --at: var(--i); --far: max(var(--i) - var(--j), var(--j) - var(--i)); }
    :is(.stagger-reverse, .stagger-out) > *, .stagger-toggle:has(:checked) + .stagger-in > * { --at: var(--j); }
    .stagger-reverse.stagger-out > *, .stagger-toggle:has(:checked) + .stagger-reverse > * { --at: var(--i); }
    .stagger-center > * { --at: calc(var(--far) / 2); }
    .stagger-center.stagger-out > *, .stagger-toggle:has(:checked) + .stagger-center > * { --at: calc((var(--i) + var(--j) - var(--far)) / 2); }
    /* Cómo entran (sin nada, desde abajo) */
    .stagger-fade { --move: none; }
    .stagger-down { --move: translateY(-20px); }
    .stagger-left { --move: translateX(30px); }
    .stagger-right { --move: translateX(-30px); }
    .stagger-scale { --move: scale(.6); }
    .stagger-zoom { --move: scale(1.3); }
    .stagger-flip { --move: perspective(600px) rotateX(90deg); }
}
`);

/**
 * Anima la entrada (y la salida) de sus hijos uno detrás de otro. Con presets, from / to / exit
 * propios, orden y visible controlado. Usa Web Animations: no toca los estilos de los hijos.
 * Para que no se vean un instante antes de cargar Fastle: `fs-stagger:not(:defined) > * { opacity: 0 }` en tu CSS.
 * @attr preset - fadeUp (por defecto), fade, fadeDown, fadeLeft, fadeRight, scale, zoom, flip, none (también fade-up…)
 * @attr visible - "false" los oculta (con animación de salida); quitarlo o "true" los muestra
 * @attr animate-on-init - "false": aparecen ya visibles, sin animar
 * @attr in-view - espera a que el componente se vea en pantalla para animar la entrada
 * @attr stagger-delay - ms entre uno y el siguiente (80 por defecto)
 * @attr order - forward (por defecto), reverse, center (desde el centro hacia fuera). Al salir, el contrario
 * @attr delay, duration, easing - retraso inicial (0), duración (400 ms) y curva CSS
 * @slot - los elementos que se animan
 * @fires show-end - cuando el último termina de entrar
 * @fires hide-end - cuando el último termina de salir
 * @example <fs-stagger preset="fadeLeft" stagger-delay="60"><fs-card>…</fs-card><fs-card>…</fs-card></fs-stagger>
 */
export class FsStagger extends FastleElement {
    static upgradeProps = ['from', 'to', 'exit'];
    static observedAttributes = ['visible', 'preset'];
    static sheets = [staggerSheet];
    private _from: StaggerAnimValues = {};
    private _to: StaggerAnimValues = {};
    private _exit: StaggerAnimValues | undefined;
    private ctl = new StaggerController({
        el: this,
        attr: (n) => this.getAttribute(n),
        emit: (t) => this.emit(t),
        from: () => this._from,
        to: () => this._to,
        exit: () => this._exit,
    });

    protected render() {
        const s = document.createElement('div');
        s.className = 'stagger';
        s.innerHTML = '<slot></slot>';
        this.shadowRoot!.append(s);
    }

    connectedCallback() {
        super.connectedCallback();
        this.ctl.connect();
    }

    disconnectedCallback() { this.ctl.disconnect(); }

    protected update() { this.ctl.sync(); }

    /** Los hijos que se animan */
    get items(): HTMLElement[] { return this.ctl.items; }

    /** Cómo están ocultos (se aplica encima del preset) */
    get from() { return this._from; }
    set from(v: StaggerAnimValues) { this._from = v ?? {}; }
    /** Cómo están visibles */
    get to() { return this._to; }
    set to(v: StaggerAnimValues) { this._to = v ?? {}; }
    /** Adónde van al ocultarse (por defecto, a from) */
    get exit() { return this._exit; }
    set exit(v: StaggerAnimValues | undefined) { this._exit = v; }

    get visible() { return this.ctl.shown; }
    set visible(v: boolean) { if (v) this.show(); else this.hide(); }
    /** Entran todos (y el atributo visible pasa a "true") */
    show() { this.setAttribute('visible', 'true'); if (!this.ctl.shown) this.ctl.cascade(1); }
    /** Salen todos (visible="false") */
    hide() { this.setAttribute('visible', 'false'); if (this.ctl.shown) this.ctl.cascade(0); }
    toggle() { if (this.ctl.shown) this.hide(); else this.show(); }
    /** Vuelve a empezar la entrada desde el principio */
    replay() { this.setAttribute('visible', 'true'); this.ctl.replay(); }
    isVisible() { return this.ctl.shown; }
}

define('fs-stagger', FsStagger);

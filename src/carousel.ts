import { say, arrowKey } from './i18n';
import { schemeCss } from './utils/scheme';
import { FastleElement, applyScheme, css, define, focusRing, uid, toBool } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg } from './utils/icons';
import { reducedMotion } from './utils/helpers';

const LEFT = () => iconSvg('chevron-left', 24);
const RIGHT = () => iconSvg('chevron-right', 24);

const num = (v: string | null, fallback: number) => (v === null || v === '' || isNaN(Number(v)) ? fallback : Number(v));
/** Atributo que es true por defecto: solo "false" lo apaga */
const onByDefault = (v: string | null) => v !== 'false';

const carouselSheet = createComponentSheet(css`
:host{display:block;position:relative}
.carousel{display:flex;flex-direction:column}
.carousel-viewport{position:relative}
.carousel-track{display:flex;gap:var(--gap);overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scroll-behavior:auto;
  padding-inline:var(--inset);scroll-padding-inline:var(--inset);scrollbar-width:none;overscroll-behavior-x:contain;outline:none;border-radius:var(--fs-radius)}
.carousel-track::-webkit-scrollbar{display:none}
.carousel-track:focus-visible{${focusRing}}
:host([swipe-enabled="false"]) .carousel-track{overflow-x:hidden}
::slotted(*){flex:0 0 var(--w);width:var(--w);min-width:0;box-sizing:border-box;scroll-snap-align:start;scroll-snap-stop:always}
.carousel-track{--w:calc((100% - var(--gap) * (var(--per) - 1)) / var(--per))}
/* Flechas: botón redondo (40 px, fondo blanco translúcido, chevron de 24 px del color) */
.carousel-arrow{all:unset;box-sizing:border-box;position:absolute;top:50%;width:40px;height:40px;margin-top:-20px;display:flex;align-items:center;justify-content:center;
  border-radius:50%;cursor:pointer;color:var(--c-100);background:var(--fs-white-50);
  transition:opacity var(--fs-duration),background-color var(--fs-duration),box-shadow var(--fs-duration),transform 80ms}
.carousel-arrow:hover{background:var(--c-50)}
.carousel-arrow:focus-visible{${focusRing}}
.carousel-arrow:active{transform:scale(.95)}
.carousel-prev{inset-inline-start:16px}.carousel-next{inset-inline-end:16px}
.carousel-arrow[hidden]{display:none}
/* Puntos: 7 px, el activo de 18 px, separados 6 px */
.carousel-dots{display:flex;justify-content:center;align-items:center;padding:2px 0}
.carousel-dot{all:unset;box-sizing:border-box;padding:6px 3px;cursor:pointer;display:inline-flex;border-radius:var(--fs-radius-full)}
.carousel-dot span{display:block;width:7px;height:7px;border-radius:4px;background:var(--fs-muted-100);transition:width var(--fs-duration),background-color var(--fs-duration)}
.carousel-dot[aria-current="true"] span{width:18px;background:var(--c-100)}
.carousel-dot:focus-visible span{${focusRing}}
/* Pestañas: botones píldora; la activa solid y las demás outline con borde gris suave */
.carousel-tabs{display:flex;gap:4px;padding:8px;overflow-x:auto;scrollbar-width:none;justify-content:safe center}
.carousel-tabs::-webkit-scrollbar{display:none}
.carousel-tab{all:unset;box-sizing:border-box;flex:none;padding:6.5px 12px;border-radius:var(--fs-radius-full);font-size:14px;font-weight:600;line-height:1.25;cursor:pointer;
  border:1px solid var(--fs-light-100);color:var(--c-100);background:transparent;white-space:nowrap;
  transition:background-color var(--fs-duration),color var(--fs-duration),border-color var(--fs-duration),box-shadow var(--fs-duration)}
.carousel-tab:hover{background:var(--c-50)}
.carousel-tab[aria-selected="true"]{background:var(--c-100);border-color:transparent;color:var(--c-on)}
.carousel-tab[aria-selected="true"]:hover{background:var(--c-200)}
.carousel-tab:focus-visible{${focusRing}}
:where(:host) [hidden]{display:none!important}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <div class="carousel-track" style="--per: 2"> … </div>: se desliza con el dedo, la rueda o las flechas del teclado */
    .carousel-track { --gap: 12px; --per: 1; --inset: 0px; scrollbar-width: thin; scroll-behavior: smooth; }
    .carousel-track > * { flex: 0 0 var(--w); min-width: 0; box-sizing: border-box; scroll-snap-align: start; }
    .carousel-track::-webkit-scrollbar { display: block; height: 6px; }
    .carousel-track::-webkit-scrollbar-thumb { background: var(--fs-muted-100); border-radius: 3px; }
    /* Pestañas y puntos: enlaces al id de cada diapositiva */
    ${schemeCss('carousel').replace('.carousel{', ':where(:is(.carousel-track,.carousel-tabs,.carousel-dots):not(.carousel *)){').split('\n')[0]}
    a.carousel-tab { color: var(--c-100); }
    a.carousel-dot { width: 9px; height: 9px; margin: 6px 3px; padding: 0; background: var(--fs-muted-100); }
    a:is(.carousel-dot:hover, .carousel-dot:focus-visible) { background: var(--c-100); }
    /* Con flechas y puntos: <div class="carousel"><div class="carousel-viewport"><div class="carousel-track">…</div><button class="carousel-arrow carousel-next"></button></div></div> */
    ${schemeCss('carousel')}
    .carousel-viewport > .carousel-track { scrollbar-width: none; }
    .carousel-viewport > .carousel-track::-webkit-scrollbar { display: none; }
    .carousel-arrow > .yi { font-size: 24px; }
    .carousel-arrow > .yi:dir(rtl) { scale: -1 1; }
    /* Las flechas y los puntos los mueve fastle.js (carousel-on). Sin él no salen, y se desliza igual */
    .carousel:not(.carousel-on) :is(.carousel-arrow, .carousel-dots) { display: none; }
    /* carousel-scale: las que no están en el centro se ven más pequeñas (donde el navegador lo permite) */
    @supports (animation-timeline: view()) {
        @media (prefers-reduced-motion: no-preference) {
            .carousel-scale > * { animation: fs-carousel-scale linear both; animation-timeline: view(inline); }
            .carousel-fade > * { animation: fs-carousel-fade linear both; animation-timeline: view(inline); }
        }
    }
}
@keyframes fs-carousel-scale { entry 0% { transform: scale(.88); opacity: .7; } entry 100%, exit 0% { transform: none; opacity: 1; } exit 100% { transform: scale(.88); opacity: .7; } }
@keyframes fs-carousel-fade { entry 0% { opacity: .35; } entry 100%, exit 0% { opacity: 1; } exit 100% { opacity: .35; } }
`);

/**
 * Carrusel: los hijos son las diapositivas. Se desliza con el dedo o el trackpad (scroll-snap nativo), con flechas,
 * puntos, pestañas, autoplay, bucle y varias por vista.
 * Teclado: flechas izquierda / derecha, Inicio y Fin cuando el carrusel tiene el foco.
 * @attr index - diapositiva visible (desde 0). Se actualiza sola; cambiarla mueve el carrusel
 * @attr default-index - con la que empieza
 * @attr arrows - flechas a los lados (por defecto sí; arrows="false" las quita)
 * @attr dots - puntos abajo (por defecto, cuando no hay pestañas; "true" / "false")
 * @attr tabs - pestañas (por defecto, si alguna diapositiva tiene data-tab o tab="…"; "true" / "false")
 * @attr tabs-position - top (por defecto) o bottom
 * @attr autoplay - pasar solas cada X ms (sin valor: 4000). Se para con el ratón encima, con el foco dentro y al arrastrar
 * @attr loop - al llegar al final vuelve al principio (flechas, autoplay, next / prev)
 * @attr items-per-view - cuántas se ven a la vez (1.2 = una y un trozo de la siguiente). Por defecto 1
 * @attr gap - separación entre diapositivas en px (0 por defecto)
 * @attr inset - margen a los lados en px: deja ver un trozo de las de al lado
 * @attr effect - none (por defecto), scale (las de al lado más pequeñas) o fade (más transparentes)
 * @attr swipe-enabled - deslizar con el dedo / la rueda (por defecto sí; "false" lo apaga)
 * @attr color-scheme - color de los puntos y la pestaña activa (primary por defecto)
 * @attr label - nombre del carrusel para lectores de pantalla
 * @slot - las diapositivas (cualquier elemento; data-tab="…" da el texto de su pestaña)
 * @csspart base, viewport, track, arrow, prev, next, dots, dot, tabs, tab
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires index-change - al cambiar de diapositiva. detail: { index }
 * @example
 * <fs-carousel autoplay loop>
 *   <img src="1.jpg" alt="…"><img src="2.jpg" alt="…"><img src="3.jpg" alt="…">
 * </fs-carousel>
 */
export class FsCarousel extends FastleElement {
    static observedAttributes = ['index', 'arrows', 'dots', 'tabs', 'tabs-position', 'autoplay', 'loop', 'items-per-view', 'gap', 'inset',
        'effect', 'swipe-enabled', 'color-scheme', 'label'];
    static sheets = [carouselSheet];
    static parts = ['arrow', 'base', 'dot', 'dots', 'next', 'prev', 'tab', 'tabs', 'track', 'viewport', 'icon'];
    private root!: HTMLDivElement;
    private track!: HTMLDivElement;
    private prevBtn!: HTMLButtonElement;
    private nextBtn!: HTMLButtonElement;
    private dotsEl!: HTMLDivElement;
    private tabsTop!: HTMLDivElement;
    private tabsBottom!: HTMLDivElement;
    private slotEl!: HTMLSlotElement;
    private current = 0;
    /** Moviéndose hacia una diapositiva (flechas, puntos…): el scroll no cambia la actual hasta que se pare */
    private target: number | null = null;
    private settleTimer: ReturnType<typeof setTimeout> | undefined;
    private autoTimer: ReturnType<typeof setTimeout> | undefined;
    private paused = { hover: false, focus: false, drag: false };
    private ro?: ResizeObserver;
    private started = false;
    private frame = 0;

    protected render() {
        const id = uid('fs-carousel');
        const root = document.createElement('div');
        root.className = 'carousel';
        root.setAttribute('part', 'base');
        root.setAttribute('role', 'region');
        say(root, 'aria-roledescription', 'carrusel', 'carousel');
        root.innerHTML = `<div class="carousel-tabs top" part="tabs" role="tablist" hidden></div>`
            + `<div class="carousel-viewport" part="viewport"><div class="carousel-track" part="track" id="${id}" tabindex="0" aria-live="polite"><slot></slot></div>`
            + `<button type="button" class="carousel-arrow carousel-prev" part="arrow prev" aria-controls="${id}">${LEFT()}</button>`
            + `<button type="button" class="carousel-arrow carousel-next" part="arrow next" aria-controls="${id}">${RIGHT()}</button></div>`
            + `<div class="carousel-dots" part="dots" hidden></div>`
            + `<div class="carousel-tabs bottom" part="tabs" role="tablist" hidden></div>`;
        this.shadowRoot!.append(root);
        this.root = root;
        this.track = root.querySelector('.carousel-track')!;
        this.prevBtn = root.querySelector('.carousel-prev')!;
        this.nextBtn = root.querySelector('.carousel-next')!;
        this.dotsEl = root.querySelector('.carousel-dots')!;
        this.tabsTop = root.querySelector('.carousel-tabs.top')!;
        this.tabsBottom = root.querySelector('.carousel-tabs.bottom')!;
        this.slotEl = root.querySelector('slot')!;

        this.prevBtn.addEventListener('click', () => this.prev());
        this.nextBtn.addEventListener('click', () => this.next());
        this.slotEl.addEventListener('slotchange', () => { this.build(); this.update(); });
        this.track.addEventListener('scroll', () => this.onScroll(), { passive: true });
        this.track.addEventListener('keydown', (e) => {
            const map: Record<string, () => void> = {
                ArrowLeft: () => this.prev(), ArrowRight: () => this.next(),
                Home: () => this.goTo(0), End: () => this.goTo(this.maxIndex),
            };
            const key = arrowKey(e, this);
            if (map[key]) { e.preventDefault(); map[key](); }
        });
        // El autoplay se para con el ratón encima, el foco dentro y mientras se arrastra
        this.addEventListener('pointerenter', () => this.pause('hover', true));
        this.addEventListener('pointerleave', () => this.pause('hover', false));
        this.addEventListener('focusin', () => this.pause('focus', true));
        this.addEventListener('focusout', () => this.pause('focus', false));
        this.track.addEventListener('pointerdown', () => this.pause('drag', true));
        this.track.addEventListener('pointerup', () => this.pause('drag', false));
        this.track.addEventListener('pointercancel', () => this.pause('drag', false));
    }

    connectedCallback() {
        super.connectedCallback();
        if (typeof ResizeObserver !== 'undefined' && !this.ro) {
            // Al cambiar el ancho se queda en la misma diapositiva
            this.ro = new ResizeObserver(() => this.scrollToIndex(this.current, false));
            this.ro.observe(this.track);
        }
        if (!this.started) {
            this.started = true;
            this.current = this.clamp(num(this.getAttribute('index') ?? this.getAttribute('default-index'), 0));
            this.build();
            this.update();
            requestAnimationFrame(() => { this.scrollToIndex(this.current, false); this.applyEffect(); });
        }
        this.schedule();
    }

    disconnectedCallback() {
        this.ro?.disconnect();
        this.ro = undefined;
        clearTimeout(this.autoTimer);
        clearTimeout(this.settleTimer);
    }

    /** Las diapositivas (los elementos del slot) */
    get slides(): HTMLElement[] {
        return (this.slotEl?.assignedElements() ?? Array.from(this.children)) as HTMLElement[];
    }
    private get perView() { return Math.max(1, num(this.getAttribute('items-per-view'), 1)); }
    get maxIndex() { return Math.max(0, Math.ceil(this.slides.length - this.perView - 1e-6)); }
    /** Vuelve al principio después de la última diapositiva (atributo loop) */
    get loop(): boolean { return this.flag('loop'); }
    set loop(v: boolean | string) { this.toggleAttribute('loop', toBool(v)); }
    private clamp(i: number) { return Math.max(0, Math.min(this.maxIndex, Math.round(i))); }
    private tabLabel(s: HTMLElement) { return s.dataset.tab ?? s.getAttribute('tab'); }
    private get hasTabs() {
        const v = this.getAttribute('tabs');
        return v === null ? this.slides.some(s => this.tabLabel(s) != null) : v !== 'false';
    }

    /** Puntos, pestañas y etiquetas de las diapositivas */
    private build() {
        const slides = this.slides;
        const n = slides.length;
        slides.forEach((s, i) => {
            // Solo si no tienen ya los suyos
            if (!s.hasAttribute('role') || s.dataset.fsSlide !== undefined) {
                s.dataset.fsSlide = '';
                s.setAttribute('role', 'group');
                say(s, 'aria-roledescription', 'diapositiva', 'slide');
                if (!s.hasAttribute('aria-label') || s.dataset.fsSlideLabel !== undefined) {
                    s.dataset.fsSlideLabel = '';
                    say(s, 'aria-label', '{{i}} de {{n}}', '{{i}} of {{n}}', { i: i + 1, n });
                }
            }
        });
        const count = this.maxIndex + 1;
        this.dotsEl.replaceChildren(...Array.from({ length: count }, (_, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'carousel-dot';
            b.setAttribute('part', 'dot');
            say(b, 'aria-label', 'Ir a la diapositiva {{n}}', 'Go to slide {{n}}', { n: i + 1 });
            b.innerHTML = '<span></span>';
            b.addEventListener('click', () => this.goTo(i));
            return b;
        }));
        for (const bar of [this.tabsTop, this.tabsBottom]) {
            bar.replaceChildren(...slides.map((s, i) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'carousel-tab';
                b.setAttribute('part', 'tab');
                b.setAttribute('role', 'tab');
                b.textContent = this.tabLabel(s) ?? String(i + 1);
                b.addEventListener('click', () => this.goTo(i));
                b.addEventListener('keydown', (e) => {
                    const key = arrowKey(e, this);
                    if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
                    e.preventDefault();
                    const j = this.clamp(i + (key === 'ArrowRight' ? 1 : -1));
                    this.goTo(j);
                    (bar.children[j] as HTMLElement | undefined)?.focus();
                });
                return b;
            }));
        }
    }

    protected update() {
        if (!this.root) return;
        applyScheme(this.root, this.getAttribute('color-scheme'));
        const label = this.getAttribute('label');
        if (label) this.root.setAttribute('aria-label', label); else this.root.removeAttribute('aria-label');
        this.track.style.setProperty('--per', String(this.perView));
        this.track.style.setProperty('--gap', `${num(this.getAttribute('gap'), 0)}px`);
        this.track.style.setProperty('--inset', `${num(this.getAttribute('inset'), 0)}px`);

        // El atributo index manda: si alguien lo cambia, se mueve
        const attr = this.getAttribute('index');
        if (this.started && attr !== null && this.clamp(num(attr, 0)) !== this.current) this.goTo(num(attr, 0));
        if (this.current > this.maxIndex) this.goTo(this.maxIndex, false);

        const n = this.slides.length;
        const tabs = this.hasTabs && n > 0;
        const dotsAttr = this.getAttribute('dots');
        const dots = (dotsAttr === null ? !tabs : dotsAttr !== 'false') && this.maxIndex > 0;
        const bottom = this.getAttribute('tabs-position') === 'bottom';
        this.tabsTop.hidden = !tabs || bottom;
        this.tabsBottom.hidden = !tabs || !bottom;
        this.dotsEl.hidden = !dots;
        if (this.dotsEl.children.length !== this.maxIndex + 1 || this.tabsTop.children.length !== n) this.build();
        this.track.setAttribute('aria-live', this.getAttribute('autoplay') !== null ? 'off' : 'polite');
        this.sync();
        this.schedule();
    }

    /** Pinta el estado actual: flechas, punto y pestaña activos */
    private sync() {
        const i = this.current, n = this.slides.length, arrows = onByDefault(this.getAttribute('arrows'));
        say(this.prevBtn, 'aria-label', 'Anterior', 'Previous');
        say(this.nextBtn, 'aria-label', 'Siguiente', 'Next');
        this.prevBtn.hidden = !arrows || n < 2 || (!this.loop && i <= 0);
        this.nextBtn.hidden = !arrows || n < 2 || (!this.loop && i >= this.maxIndex);
        Array.from(this.dotsEl.children).forEach((d, j) => d.setAttribute('aria-current', String(j === i)));
        for (const bar of [this.tabsTop, this.tabsBottom]) {
            Array.from(bar.children).forEach((t, j) => {
                t.setAttribute('aria-selected', String(j === i));
                (t as HTMLElement).tabIndex = j === i ? 0 : -1;
            });
            // La pestaña activa, a la vista (sin mover la página)
            const active = bar.children[i] as HTMLElement | undefined;
            if (active && !bar.hidden && bar.scrollWidth > bar.clientWidth) {
                active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
            }
        }
    }

    /** La diapositiva i pasa a ser la actual (y lo avisa) */
    private select(i: number) {
        if (i === this.current) return;
        this.current = i;
        // Reflejar en el atributo (update ve que coincide y no vuelve a mover)
        this.setAttribute('index', String(i));
        this.emit('index-change', { index: i });
        this.sync();
        this.schedule();
    }

    private step(): number {
        const [a, b] = this.slides;
        if (!a) return 0;
        if (b) return b.getBoundingClientRect().left - a.getBoundingClientRect().left;
        return a.getBoundingClientRect().width + num(this.getAttribute('gap'), 0);
    }

    private scrollToIndex(i: number, animated: boolean) {
        const st = this.step();
        if (!st || !this.track.scrollTo) return;
        this.track.scrollTo({ left: i * st, behavior: animated && !reducedMotion() ? 'smooth' : 'auto' });
    }

    private onScroll() {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.applyEffect());
        const st = Math.abs(this.step());
        if (!st) return;
        const max = this.track.scrollWidth - this.track.clientWidth;
        const left = Math.abs(this.track.scrollLeft); // negativo de derecha a izquierda
        const at = left >= max - 2 ? this.maxIndex : this.clamp(left / st);
        // Arrastrando con el dedo: la actual cambia al momento; movida por código, al llegar
        if (this.target === null) this.select(at);
        clearTimeout(this.settleTimer);
        this.settleTimer = setTimeout(() => { this.target = null; this.select(at); }, 120);
    }

    /** effect="scale" | "fade": las de al lado, más pequeñas o más transparentes */
    private applyEffect() {
        const effect = this.getAttribute('effect');
        const slides = this.slides;
        if (effect !== 'scale' && effect !== 'fade') {
            for (const s of slides) if (s.dataset.fsFx !== undefined) { s.style.transform = ''; s.style.opacity = ''; delete s.dataset.fsFx; }
            return;
        }
        const st = Math.abs(this.step());
        if (!st) return;
        const pos = Math.abs(this.track.scrollLeft) / st, last = pos + Math.max(1, Math.floor(this.perView)) - 1;
        slides.forEach((s, i) => {
            const d = Math.min(1, i < pos ? pos - i : i > last ? i - last : 0);
            s.dataset.fsFx = '';
            s.style.transition = 'transform 80ms linear, opacity 80ms linear';
            if (effect === 'scale') { s.style.transform = `scale(${1 - 0.12 * d})`; s.style.opacity = String(1 - 0.25 * d); }
            else { s.style.transform = ''; s.style.opacity = String(1 - 0.65 * d); }
        });
    }

    private pause(key: 'hover' | 'focus' | 'drag', on: boolean) {
        this.paused[key] = on;
        this.schedule();
    }

    /** Autoplay: el siguiente paso, contando desde ahora */
    private schedule() {
        clearTimeout(this.autoTimer);
        const v = this.getAttribute('autoplay');
        if (v === null || v === 'false' || !this.isConnected) return;
        const ms = v === '' || v === 'true' ? 4000 : num(v, 4000);
        if (ms <= 0 || this.slides.length < 2 || this.paused.hover || this.paused.focus || this.paused.drag) return;
        this.autoTimer = setTimeout(() => {
            if (!this.loop && this.current >= this.maxIndex) this.goTo(0); else this.goTo(this.current + 1);
        }, ms);
    }

    /** Va a una diapositiva (desde 0). Con loop, pasarse da la vuelta */
    goTo(index: number, animated = true) {
        const max = this.maxIndex;
        const i = this.loop ? ((Math.round(index) % (max + 1)) + max + 1) % (max + 1) : this.clamp(index);
        this.target = i;
        this.scrollToIndex(i, animated);
        this.select(i);
        // Si no hay que moverse (o no hay layout), no se espera al scroll
        clearTimeout(this.settleTimer);
        this.settleTimer = setTimeout(() => { this.target = null; }, animated ? 600 : 50);
    }
    next() { this.goTo(this.current + 1); }
    prev() { this.goTo(this.current - 1); }
    /** La diapositiva actual */
    getIndex() { return this.current; }
    /** Índice de la diapositiva actual (desde 0) */
    get index() { return this.current; }
    set index(v: number) { this.goTo(v); }
}

define('fs-carousel', FsCarousel);

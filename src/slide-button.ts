import { isRtl, arrowKey } from './i18n';
import { schemeCss } from './utils/scheme';
import { FastleElement, applyScheme, css, define, focusRing, tr, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg, iconNode } from './utils/icons';
import type { CompleteDetail } from './hold-button';
import './spinner';

const ARROW = () => iconSvg('arrow-right', 22, { weight: 2.4 });
const CHECK = () => iconSvg('check', 22, { weight: 2.4 });
const PAD = 4;

/** El botón redondo con su flecha, para la versión solo con clases */
const SLIDE_THUMB = `background: var(--c-100) var(--arrow, url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12h14m-6-6 6 6-6 6'/%3E%3C/svg%3E")) center / 22px no-repeat; background-blend-mode: var(--blend, normal); box-shadow: var(--fs-shadow-1);`;

const slideButtonSheet = createComponentSheet(css`
:host{display:block;--h:56px}
:host([disabled]){opacity:.5}
.slide-track:dir(rtl){--way:-1px}
.slide-track{position:relative;height:var(--h);border-radius:var(--fs-radius-full);background:var(--fs-surface);border:1px solid var(--fs-border);
  overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:pan-y}
.slide-fill{position:absolute;inset-inline-start:0;top:0;bottom:0;width:calc(var(--x) * 1px + var(--h) - 2px);border-radius:var(--fs-radius-full);background:var(--c-50);
  pointer-events:none}
.slide-text{position:absolute;top:0;bottom:0;inset-inline-start:calc(var(--h) + ${PAD}px);inset-inline-end:${PAD * 2}px;display:flex;align-items:center;justify-content:center;
  font-weight:600;font-size:14px;color:var(--fs-dark-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;
  opacity:calc(1 - var(--x) / max(1, var(--max) * .6))}
.slide-knob{all:unset;box-sizing:border-box;position:absolute;top:${PAD - 1}px;inset-inline-start:${PAD - 1}px;width:calc(var(--h) - ${PAD * 2}px);height:calc(var(--h) - ${PAD * 2}px);
  border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--c-100);color:var(--c-on);box-shadow:var(--fs-shadow-1,0 1px 2px #0000001f);
  transform:translateX(calc(var(--x) * var(--way,1px)));cursor:grab;touch-action:none;transition:box-shadow var(--fs-duration)}
.slide-knob:focus-visible{${focusRing}}
.slide-knob:active{cursor:grabbing}
:host([disabled]) .slide-knob{cursor:not-allowed}
/* Volver al principio: con un pequeño rebote */
.slide-track.slide-back .slide-knob{transition:transform .45s cubic-bezier(.34,1.56,.64,1),box-shadow var(--fs-duration)}
.slide-track.slide-back .slide-fill{transition:width .45s cubic-bezier(.34,1.56,.64,1)}
.slide-track.slide-snap .slide-knob{transition:transform .12s ease-out}
.slide-track.slide-snap .slide-fill{transition:width .12s ease-out}
.slide-track.slide-done .slide-fill{background:var(--c-100);width:100%}
.slide-track.slide-done .slide-text{opacity:1;color:var(--c-on);inset-inline-start:var(--h)}
/* dark: botón y relleno del color del texto (cambian con el modo) */
:host([variant="dark"]) .slide-knob{background:var(--fs-text);color:var(--fs-background)}
:host([variant="dark"]) .slide-fill{background:var(--fs-light-100)}
:host([variant="dark"]) .slide-track.slide-done .slide-fill{background:var(--fs-text)}
:host([variant="dark"]) .slide-track.slide-done .slide-text{color:var(--fs-background)}
@media (prefers-reduced-motion: reduce){.slide-track.slide-back .slide-knob,.slide-track.slide-back .slide-fill{transition-duration:.1s;transition-timing-function:ease-out}}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <div class="slide"><span class="slide-label">Desliza</span><input type="range" value="0"></div> */
    .slide { position: relative; height: var(--h, 56px); border: 1px solid var(--fs-border); border-radius: 999px; background: var(--fs-surface); overflow: hidden; }
    .slide-label { position: absolute; inset-block: 0; inset-inline: var(--h, 56px) 16px; display: grid; place-items: center; font-size: 14px; font-weight: 600; pointer-events: none; }
    .slide input { -webkit-appearance: none; appearance: none; position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; background: none; cursor: grab; }
    .slide input:active { cursor: grabbing; }
    .slide input:focus-visible { outline: 3px solid color-mix(in srgb, var(--c-100) 40%, transparent); outline-offset: -4px; border-radius: 999px; }
    .slide input::-webkit-slider-thumb { -webkit-appearance: none; width: calc(var(--h, 56px) - 8px); height: calc(var(--h, 56px) - 8px); margin-inline: 3px; border: 0; border-radius: 50%; ${SLIDE_THUMB} }
    .slide input::-moz-range-thumb { width: calc(var(--h, 56px) - 8px); height: calc(var(--h, 56px) - 8px); border: 0; border-radius: 50%; ${SLIDE_THUMB} }
    ${schemeCss('slide')}
    /* --p es lo deslizado, de 0 a 1 (lo pone fastle.js) */
    .slide::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: 0; width: calc((100% - var(--h, 56px)) * var(--p, 0) + var(--h, 56px)); border-radius: inherit; background: var(--c-50); }
    .slide-label { color: var(--fs-dark-100); opacity: calc(1 - var(--p, 0) / .6); }
    .slide > .spinner { position: absolute; top: calc(50% - 8px); inset-inline-end: calc(var(--h, 56px) / 2 - 8px); --spinner-color: var(--c-on); --spinner-track: color-mix(in srgb, var(--c-on) 35%, transparent); }
    .slide:has(> .spinner) input { --arrow: none; pointer-events: none; }
    .slide:not(.slide-done, :has(> .spinner)):dir(rtl) input { --arrow: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath transform='matrix(-1 0 0 1 24 0)' d='M5 12h14m-6-6 6 6-6 6'/%3E%3C/svg%3E"); }
    .slide-done::before { background: var(--c-100); }
    .slide-done > .slide-label { opacity: 1; color: var(--c-on); }
    .slide-done > input { --arrow: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 12 5 5 9-10'/%3E%3C/svg%3E"); pointer-events: none; }
    /* slide-dark: del color del texto, como el componente */
    /* difference: la flecha blanca sale oscura cuando el botón es claro */
    .slide-dark { --blend: difference; --c-100: var(--fs-text); --c-50: var(--fs-light-100); --c-on: var(--fs-background); }
}
`);

/**
 * Deslizar para confirmar: se arrastra el botón redondo hasta el final del carril.
 * Teclado: flecha derecha avanza, Enter / Espacio / Fin lo completan, flecha izquierda / Inicio vuelven.
 * @attr text - texto del carril ("Desliza para confirmar" en el idioma de la página)
 * @attr completed-text - texto al terminar
 * @attr color-scheme - primary (por defecto), success, danger…
 * @attr variant - default o dark (botón y relleno del color del texto)
 * @attr height - alto en px (56 por defecto)
 * @attr threshold - qué parte hay que recorrer para que cuente, de 0 a 1 (0.85 por defecto)
 * @attr reset-after - vuelve solo al principio a los X ms de terminar (por defecto se queda hecho; reset() lo vuelve)
 * @attr icon, completed-icon - iconos de youricons del botón (por defecto una flecha y un check, sin youricons)
 * @attr disabled
 * @csspart track, fill, text, knob
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires complete - al llegar al final. detail.waitUntil(promesa): spinner hasta que termine; si falla, vuelve al principio
 * @example <fs-slide-button text="Desliza para pagar" completed-text="¡Pagado!" color-scheme="success"></fs-slide-button>
 */
export class FsSlideButton extends FastleElement {
    static delegatesFocus = true;
    static upgradeProps = ['disabled'];
    static observedAttributes = ['text', 'completed-text', 'color-scheme', 'variant', 'height', 'threshold', 'reset-after', 'icon', 'completed-icon', 'disabled'];
    static sheets = [slideButtonSheet];
    static parts = ['fill', 'knob', 'text', 'track', 'icon'];
    private track!: HTMLDivElement;
    private knob!: HTMLDivElement;
    private textEl!: HTMLSpanElement;
    private x = 0;
    private state: 'idle' | 'loading' | 'done' = 'idle';
    private drag: { id: number; startX: number; startPos: number } | null = null;
    private resetTimer: ReturnType<typeof setTimeout> | undefined;

    protected render() {
        const track = document.createElement('div');
        track.className = 'slide-track';
        track.setAttribute('part', 'track');
        track.innerHTML = '<div class="slide-fill" part="fill"></div><span class="slide-text" part="text" aria-hidden="true"></span>'
            + '<div class="slide-knob" part="knob" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100"></div>';
        this.shadowRoot!.append(track);
        this.track = track;
        this.knob = track.querySelector('.slide-knob')!;
        this.textEl = track.querySelector('.slide-text')!;

        this.knob.addEventListener('pointerdown', (e) => {
            if (this.state !== 'idle' || this.disabled || e.button !== 0) return;
            e.preventDefault();
            this.knob.setPointerCapture?.(e.pointerId);
            this.track.classList.remove('slide-back', 'slide-snap');
            this.drag = { id: e.pointerId, startX: e.clientX, startPos: this.x };
        });
        this.knob.addEventListener('pointermove', (e) => {
            if (!this.drag || e.pointerId !== this.drag.id) return;
            this.setX(this.drag.startPos + (e.clientX - this.drag.startX) * (isRtl(this) ? -1 : 1));
        });
        const release = (e: PointerEvent) => {
            if (!this.drag || e.pointerId !== this.drag.id) return;
            this.drag = null;
            const max = this.max;
            if (max && this.x >= max * this.threshold) this.finish(); else this.back();
        };
        this.knob.addEventListener('pointerup', release);
        this.knob.addEventListener('pointercancel', () => { if (this.drag) { this.drag = null; this.back(); } });
        this.knob.addEventListener('keydown', (e) => {
            if (this.state !== 'idle' || this.disabled) return;
            const max = this.max;
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'End') { e.preventDefault(); this.finish(); }
            else if (arrowKey(e, this) === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                this.track.classList.add('slide-snap');
                const next = this.x + Math.max(1, max) * 0.25;
                if (next >= max * this.threshold) this.finish(); else this.setX(next);
            } else if (arrowKey(e, this) === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'Home') { e.preventDefault(); this.back(); }
        });
    }

    private ro?: ResizeObserver;

    connectedCallback() {
        super.connectedCallback();
        // Al cambiar el ancho, terminado sigue al final
        if (typeof ResizeObserver !== 'undefined' && !this.ro) {
            this.ro = new ResizeObserver(() => this.setX(this.state === 'idle' ? this.x : this.max));
            this.ro.observe(this.track);
        }
    }

    protected update() {
        applyScheme(this.track, this.getAttribute('color-scheme'));
        const h = Number(this.getAttribute('height') ?? 56);
        this.style.setProperty('--h', `${h > 0 ? h : 56}px`);
        const done = this.state === 'done';
        const label = done && this.getAttribute('completed-text') ? this.getAttribute('completed-text')! : this.text;
        this.textEl.textContent = label;
        this.knob.setAttribute('aria-label', label);
        this.knob.setAttribute('aria-disabled', String(this.disabled));
        this.knob.setAttribute('aria-busy', String(this.state === 'loading'));
        this.knob.tabIndex = this.disabled ? -1 : 0;
        this.track.classList.toggle('slide-done', done);
        this.paintKnob();
        this.setX(this.x);
    }

    private paintKnob() {
        const name = this.state === 'done' ? this.getAttribute('completed-icon') : this.getAttribute('icon');
        const key = `${this.state}:${name ?? ''}`;
        if (this.knob.dataset.k === key) return;
        this.knob.dataset.k = key;
        if (this.state === 'loading') { this.knob.innerHTML = '<fs-spinner size="sm"></fs-spinner>'; return; }
        if (name) { this.knob.replaceChildren(iconNode(name, 22)); return; }
        this.knob.innerHTML = this.state === 'done' ? CHECK() : ARROW();
    }

    /** Texto del carril (atributo text, por defecto "Desliza para confirmar") */
    get text(): string { return this.getAttribute('text') ?? tr('Desliza para confirmar', 'Slide to confirm'); }
    set text(v: string | null) { setAttr(this, 'text', v); }
    /** Hasta dónde hay que deslizar para confirmar, de 0 a 1 (atributo threshold, por defecto 0.85) */
    get threshold(): number { const t = Number(this.getAttribute('threshold') ?? 0.85); return t > 0 && t <= 1 ? t : 0.85; }
    set threshold(v: number | string | null) { setAttr(this, 'threshold', v); }
    /** Recorrido máximo del botón en px */
    private get max() {
        const w = this.track?.clientWidth ?? 0;
        const h = this.knob?.offsetWidth ?? 0;
        return Math.max(0, w - h - (PAD - 1) * 2);
    }

    private setX(x: number) {
        const max = this.max;
        this.x = Math.max(0, Math.min(max, x));
        this.track.style.setProperty('--x', String(this.x));
        this.track.style.setProperty('--max', String(max));
        this.knob.setAttribute('aria-valuenow', String(max ? Math.round((this.x / max) * 100) : this.state === 'done' ? 100 : 0));
    }

    private back() {
        clearTimeout(this.resetTimer);
        this.state = 'idle';
        this.track.classList.remove('slide-snap');
        this.track.classList.add('slide-back');
        this.setX(0);
        this.update();
    }

    private finish() {
        this.track.classList.remove('slide-back');
        this.track.classList.add('slide-snap');
        this.setX(this.max);
        let promise: Promise<unknown> | null = null;
        this.emit('complete', { waitUntil: (p: Promise<unknown>) => { promise = p; } } satisfies CompleteDetail);
        const done = () => {
            this.state = 'done';
            this.update();
            const after = Number(this.getAttribute('reset-after'));
            if (after > 0) this.resetTimer = setTimeout(() => this.back(), after);
        };
        if (promise) {
            this.state = 'loading';
            this.update();
            (promise as Promise<unknown>).then(done, () => this.back());
        } else done();
    }

    /** Vuelve al principio */
    reset() { this.back(); }
    /** Lo completa como si se hubiera deslizado (lanza complete) */
    complete() { if (this.state === 'idle') this.finish(); }
    isCompleted() { return this.state === 'done'; }
    get completed() { return this.state === 'done'; }
    get disabled() { return this.flag('disabled'); }
    set disabled(v: boolean) { this.setFlag('disabled', v); }

    disconnectedCallback() { clearTimeout(this.resetTimer); this.ro?.disconnect(); this.ro = undefined; }
}

define('fs-slide-button', FsSlideButton);

import { FastleElement, applyScheme, css, define, focusRing, resetForm, submitForm } from './utils/base';
import { SCHEMES, schemeCss } from './utils/scheme';
import { createComponentSheet } from './utils/styles';
import './spinner';
import { setIcon } from './utils/icons';

/** ARIA que se pone en <fs-button> y tiene que llegar al <button> de dentro (menús, tooltips, botones solo con icono) */
const ARIA = ['aria-label', 'aria-expanded', 'aria-haspopup', 'aria-controls', 'aria-pressed', 'aria-description'];

const ICON_SIZES: Record<string, number> = { sm: 14, md: 16, lg: 18, xl: 20 };

const buttonSheet = createComponentSheet(css`
:host{display:inline-flex;vertical-align:middle}
:host([block]),:host([full]){display:flex;width:100%}
:host .btn{width:100%}
/* Fuera del componente: <button class="btn btn-danger btn-outline btn-sm"> */
:root .btn:disabled{opacity:.5;pointer-events:none}
${schemeCss('btn')}
/* El spinner toma el tamaño y el color del texto */
.btn fs-spinner,.btn .spinner{--spinner-size:1.15em;--spinner-width:2px;--spinner-color:currentColor;--spinner-track:color-mix(in srgb,currentColor 35%,transparent)}
:host([disabled]),:host(:disabled){opacity:.5;cursor:not-allowed}
:host([disabled]) .btn,:host(:disabled) .btn,:host([loading]) .btn{pointer-events:none}
.btn{all:unset;box-sizing:border-box;position:relative;display:inline-flex;align-items:center;justify-content:center;
  gap:var(--gap);padding:var(--py) var(--px);font:inherit;font-size:var(--fs);font-weight:600;line-height:1.25;
  white-space:nowrap;text-align:center;cursor:pointer;user-select:none;border-radius:var(--button-radius,var(--fs-radius));
  border:1px solid var(--bd);background:var(--bg);color:var(--fg);
  transition:background-color var(--fs-duration),border-color var(--fs-duration),color var(--fs-duration),box-shadow var(--fs-duration),transform 80ms}
/* foco: el mismo anillo que los campos de texto (link y unstyled no llevan: se subrayan / contorno del navegador) */
.btn:focus{${focusRing}}
.btn.btn-link:focus,.btn.btn-unstyled:focus{box-shadow:none}
.btn.btn-link:focus-visible{text-decoration:underline}
.btn.btn-unstyled:focus-visible{outline:2px solid var(--c-100);outline-offset:2px}
.btn:active{transform:scale(.98)}
/* tamaños (padding igual en los 4 lados 6/10/14/18 px, texto 12/14/16/18 px, separación 4/6/8/10 px) */
.btn{--fs:14px;--py:10px;--px:10px;--gap:6px}
.btn-sm{--fs:12px;--py:6px;--px:6px;--gap:4px}
.btn-lg{--fs:16px;--py:14px;--px:14px;--gap:8px}
.btn-xl{--fs:18px;--py:18px;--px:18px;--gap:10px}
/* variantes */
.btn{--bg:var(--c-100);--bd:var(--c-100);--fg:var(--c-on)}
.btn:hover{--bg:var(--c-200);--bd:var(--c-200)}
.btn.btn-subtle{--bg:color-mix(in srgb,var(--c-100) 12%,transparent);--bd:color-mix(in srgb,var(--c-100) 12%,transparent);--fg:var(--c-fg)}
.btn.btn-subtle:hover{--bg:color-mix(in srgb,var(--c-100) 22%,transparent)}
.btn.btn-outline{--bg:transparent;--bd:var(--c-100);--fg:var(--c-100)}
.btn.btn-outline:hover{--bg:var(--c-50);--bd:var(--c-100)}
.btn.btn-ghost{--bg:transparent;--bd:transparent;--fg:var(--c-100)}
.btn.btn-ghost:hover{--bg:var(--c-50);--bd:transparent}
.btn.btn-link{--bg:transparent;--bd:transparent;--fg:var(--c-100)}
.btn.btn-link:hover{--bg:transparent;--bd:transparent;--fg:var(--c-200);text-decoration:underline}
.btn.btn-unstyled{--bg:transparent;--bd:transparent;--fg:inherit;--py:0px;--px:0px;border-radius:0}
.btn.btn-unstyled:hover{--bg:transparent;--bd:transparent;opacity:.75}
.btn.btn-unstyled:active{opacity:.6;transform:none}
/* contenido que cambia (activo, feedback, carga): entra con una animación corta */
@keyframes fs-btn-zoom{from{opacity:0;transform:scale(.6)}}
@keyframes fs-btn-fade{from{opacity:0}}
@keyframes fs-btn-slide{from{opacity:0;transform:translateY(-6px)}}
.btn-content.btn-enter,.btn-lt-wrap.btn-enter{animation:var(--anim) 180ms ease-out}
.btn{--anim:fs-btn-zoom}
.btn.btn-anim-fade{--anim:fs-btn-fade}
.btn.btn-anim-slide{--anim:fs-btn-slide}
.btn.btn-anim-none{--anim:none}
@media (prefers-reduced-motion:reduce){.btn-content.btn-enter,.btn-lt-wrap.btn-enter{animation:none}}
.btn-fb{display:none}
.btn.btn-feedback .btn-content>:not(.btn-fb){display:none}
.btn.btn-feedback .btn-fb{display:inline-flex;align-items:center;gap:var(--gap)}
/* carga */
.btn-cover{position:absolute;inset:0;display:none;align-items:center;justify-content:center}
.btn.btn-busy .btn-content{visibility:hidden}
.btn.btn-busy .btn-cover{display:flex}
.btn-lt-wrap{display:none;align-items:center;gap:var(--gap)}
.btn.btn-busy-text .btn-content{display:none}
.btn.btn-busy-text .btn-lt-wrap{display:inline-flex}
.btn.btn-sp-end .btn-lt-wrap{flex-direction:row-reverse}
.btn-content{display:inline-flex;align-items:center;gap:var(--gap)}
.btn-icon:empty{display:none}
:where(:root) {
    .btn > .yi, .btn-done > .yi { font-size: 1.2em; }
    /* <label class="btn btn-toggle"><input type="checkbox">Me gusta</label>: se queda pulsado */
    .btn-toggle > input { position: absolute; opacity: 0; pointer-events: none; }
    .btn.btn-toggle:has(> :checked) { --bg: var(--c-100); --bd: var(--c-100); --fg: var(--c-on); }
    .btn.btn-toggle:has(> :focus-visible) { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c-100) 25%, transparent); }
    /* <button class="btn btn-flash">Copiar<span class="btn-done">¡Copiado!</span></button>: el mensaje sale al pulsar y se va solo */
    .btn-done { position: absolute; inset: -1px; display: flex; align-items: center; justify-content: center; gap: var(--gap); border-radius: inherit; background: var(--c-100); color: var(--c-on);
        opacity: 0; pointer-events: none; transition: opacity 180ms 1.5s, scale 0s 1.7s; scale: .6; }
    .btn-flash:active > .btn-done, .btn-flash.btn-did > .btn-done { opacity: 1; scale: 1; transition: opacity 0s, scale 180ms ease-out; }
    /* Cargando: <button class="btn btn-loading" disabled><span class="spinner"></span>Guardar</button> */
    .btn:has(> .spinner):disabled { opacity: 1; cursor: progress; }
    /* Sin poner el spinner también vale: lo dibuja btn-loading */
    .btn-loading { color: transparent !important; pointer-events: none; }
    .btn.btn-loading.btn-loading:disabled { opacity: 1; }
    .btn-loading:not(:has(> .spinner))::after { content: ""; position: absolute; inset: 0; margin: auto; width: 1.15em; height: 1.15em; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--fg) 35%, transparent); border-top-color: var(--fg); animation: fs-spin .8s linear infinite; }
    .btn-loading > .spinner { position: absolute; inset: 0; margin: auto; --spinner-color: var(--c-on); --spinner-track: color-mix(in srgb, var(--c-on) 35%, transparent); }
}
`);

/**
 * Botón.
 * @attr variant - solid (por defecto), subtle, outline, ghost, link, unstyled
 *   (también un color: variant="danger" es la forma corta de color-scheme="danger")
 * @attr color-scheme - primary (por defecto), secondary, success, danger, warning, info, dark… o uno tuyo
 * @attr size - sm, md (por defecto), lg, xl
 * @attr type - button (por defecto), submit, reset: dentro de un <form>, submit lo envía y reset lo limpia
 * @attr disabled, loading - desactivado / cargando (no se puede pulsar)
 * @attr loading-text - texto mientras carga; sin él, el spinner tapa el contenido y el botón no cambia de ancho
 * @attr spinner-placement - start (por defecto) o end: dónde va el spinner con loading-text
 * @attr toggle - interruptor: cada clic alterna `active` (y aria-pressed); lanza active-change
 * @attr active - activo (aria-pressed); con toggle lo alterna cada clic
 * @attr active-variant - la variante mientras está activo
 * @attr active-color-scheme - el color mientras está activo
 * @attr active-icon - el icono mientras está activo
 * @attr feedback - texto que muestra un momento tras pulsar (p. ej. "¡Copiado!")
 * @attr feedback-icon - icono del feedback
 * @attr feedback-duration - cuánto dura el feedback en ms (1500 por defecto)
 * @attr change-animation - zoom (por defecto), fade, slide o none: cómo entra el contenido al cambiar de estado
 * @attr icon, icon-right - nombre de un icono de youricons
 * @attr block, full - ocupa todo el ancho
 * @attr aria-label, aria-expanded, aria-haspopup, aria-controls, aria-pressed - pasan al <button> de dentro
 * @slot - el texto del botón
 * @slot start, end - iconos u otro contenido a los lados
 * @fires active-change - con toggle, al alternar: detail { active }
 * @csspart button, text, spinner
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @example <fs-button variant="outline" color-scheme="secondary" icon="plus">Nuevo</fs-button>
 */
export class FsButton extends FastleElement {
    static formAssociated = true;
    static delegatesFocus = true;
    static upgradeProps = ['disabled', 'loading', 'active'];
    static observedAttributes = ['variant', 'color-scheme', 'size', 'disabled', 'loading', 'loading-text', 'spinner-placement', 'icon', 'icon-right', 'block', 'type',
        'toggle', 'active', 'active-variant', 'active-color-scheme', 'active-icon', 'feedback', 'feedback-icon', 'feedback-duration', 'change-animation', ...ARIA];
    static sheets = [buttonSheet];
    static parts = ['button', 'text', 'spinner', 'icon'];
    static root = 'btn';
    static variants = { size: '' };
    private btn!: HTMLButtonElement;
    private iconStart!: HTMLSpanElement;
    private iconEnd!: HTMLSpanElement;
    private loadingTextEl!: HTMLSpanElement;
    private content!: HTMLSpanElement;
    private ltWrap!: HTMLSpanElement;
    private cover!: HTMLSpanElement;
    private spinner?: HTMLElement;
    private fbIcon!: HTMLSpanElement;
    private fbText!: HTMLSpanElement;
    private feedbackShown = false;
    private feedbackTimer?: ReturnType<typeof setTimeout>;
    private stateKey = '';

    constructor() {
        super();
        // Antes que cualquier otro listener: desactivado o cargando, el clic no existe
        this.addEventListener('click', (e) => {
            if (this.isDisabled || this.loading) { e.preventDefault(); e.stopImmediatePropagation(); return; }
            if (this.flag('toggle')) {
                this.active = !this.active;
                this.emit('active-change', { active: this.active });
            }
            if (this.hasAttribute('feedback')) queueMicrotask(() => this.showFeedback());
            const form = this.form;
            if (!form) return;
            const type = this.getAttribute('type');
            if (type === 'submit') submitForm(form);
            else if (type === 'reset') resetForm(form);
        }, { capture: true });
    }

    protected render() {
        const root = this.shadowRoot!;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.setAttribute('part', 'button');
        b.innerHTML = `<span class="btn-content" part="text"><slot name="start"></slot><span class="btn-icon s"></span><slot></slot><span class="btn-icon e"></span><slot name="end"></slot><span class="btn-fb"><span class="btn-icon f"></span><span class="fbt"></span></span></span>`
            + `<span class="btn-lt-wrap"><span class="lt"></span></span>`
            + `<span class="btn-cover"></span>`;
        root.append(b);
        this.btn = b;
        this.iconStart = b.querySelector('.btn-icon.s')!;
        this.iconEnd = b.querySelector('.btn-icon.e')!;
        this.loadingTextEl = b.querySelector('.lt')!;
        this.content = b.querySelector('.btn-content')!;
        this.ltWrap = b.querySelector('.btn-lt-wrap')!;
        this.cover = b.querySelector('.btn-cover')!;
        this.fbIcon = b.querySelector('.btn-icon.f')!;
        this.fbText = b.querySelector('.fbt')!;
    }

    protected update() {
        const active = this.active;
        const pick = (name: string) => (active && this.getAttribute(`active-${name}`)) || this.getAttribute(name);
        const variant = pick('variant') ?? 'solid';
        for (const v of ['subtle', 'outline', 'ghost', 'link', 'unstyled']) this.btn.classList.toggle(`btn-${v}`, variant === v);
        const anim = this.getAttribute('change-animation') ?? 'zoom';
        for (const a of ['fade', 'slide', 'none']) this.btn.classList.toggle(`btn-anim-${a}`, anim === a);
        this.btn.classList.toggle('btn-sp-end', this.getAttribute('spinner-placement') === 'end');
        // variant="danger" es la forma corta de color-scheme="danger"
        applyScheme(this.btn, pick('color-scheme') ?? (SCHEMES.includes(variant) ? variant : null), null);
        const size = ICON_SIZES[this.getAttribute('size') ?? 'md'] ?? 16;
        setIcon(this.iconStart, pick('icon'), size);
        setIcon(this.fbIcon, this.getAttribute('feedback-icon'), size);
        this.fbText.textContent = this.getAttribute('feedback') ?? '';
        this.btn.classList.toggle('btn-feedback', this.feedbackShown);
        setIcon(this.iconEnd, this.getAttribute('icon-right'), size);

        const loading = this.loading;
        const text = this.getAttribute('loading-text');
        this.btn.classList.toggle('btn-busy', loading && !text);
        this.btn.classList.toggle('btn-busy-text', loading && !!text);
        this.loadingTextEl.textContent = text ?? '';
        this.toggleSpinner(loading, text ? this.ltWrap : this.cover);
        this.btn.disabled = this.isDisabled;
        this.btn.setAttribute('aria-busy', String(loading));
        for (const name of ARIA) {
            const v = this.getAttribute(name);
            if (v === null) this.btn.removeAttribute(name); else this.btn.setAttribute(name, v);
        }
        if (this.flag('toggle') || this.hasAttribute('active')) this.btn.setAttribute('aria-pressed', String(active));
        if (this.isDisabled) this.btn.setAttribute('aria-disabled', 'true'); else this.btn.removeAttribute('aria-disabled');

        // Al cambiar de estado (activo, feedback, carga) el contenido entra animado; la primera vez no
        const key = `${active ? 'a' : 'n'}${this.feedbackShown ? 'f' : ''}${loading ? (text ? 'L' : 'l') : ''}`;
        if (this.stateKey && key !== this.stateKey) {
            for (const el of [this.content, this.ltWrap]) { el.classList.remove('btn-enter'); void el.offsetWidth; el.classList.add('btn-enter'); }
        }
        this.stateKey = key;
    }

    /** Muestra el feedback (el texto del atributo feedback, o el que pases) durante feedback-duration ms */
    showFeedback(text?: string, duration?: number) {
        if (text != null) this.setAttribute('feedback', text);
        if (!this.hasAttribute('feedback')) return;
        clearTimeout(this.feedbackTimer);
        this.feedbackShown = true;
        this.ensureRendered(); this.update();
        const ms = duration ?? (Number(this.getAttribute('feedback-duration')) || 1500);
        this.feedbackTimer = setTimeout(() => { this.feedbackShown = false; if (this.isConnected) this.update(); }, ms);
    }
    /** Empieza a cargar (spinner y no se puede pulsar) */
    startLoading() { this.loading = true; }
    /** Termina de cargar */
    stopLoading() { this.loading = false; }
    /** Cargando sí o no */
    setLoading(v: boolean) { this.loading = v; }
    /** ¿Está cargando? */
    isLoading() { return this.loading; }
    /** Ejecuta una promesa con el botón cargando; al terminar bien, muestra el feedback */
    async run<T>(task: Promise<T> | (() => Promise<T>)): Promise<T> {
        this.loading = true;
        try {
            const r = await (typeof task === 'function' ? task() : task);
            this.loading = false; this.showFeedback();
            return r;
        } catch (e) { this.loading = false; throw e; }
    }

    /** El spinner solo existe mientras carga */
    private toggleSpinner(loading: boolean, parent: HTMLElement) {
        if (!loading) { this.spinner?.remove(); this.spinner = undefined; return; }
        if (!this.spinner) {
            this.spinner = document.createElement('fs-spinner');
            this.spinner.setAttribute('part', 'spinner');
        }
        if (this.spinner.parentElement !== parent) parent.prepend(this.spinner);
    }

    get disabled() { return this.flag('disabled'); }
    set disabled(v: boolean) { this.setFlag('disabled', v); }
    get loading() { return this.flag('loading'); }
    set loading(v: boolean) { this.setFlag('loading', v); }
    get active() { return this.flag('active'); }
    set active(v: boolean) { this.setFlag('active', v); }
    /** Activa o desactiva (como el atributo active) */
    setActive(v: boolean) { this.active = v; }
    /** ¿Está activo? */
    isActive() { return this.active; }

    /** Desactivado por su atributo o por el formulario (un <fieldset disabled>) */
    get isDisabled() { return this.disabled || this.formDisabled; }
    private formDisabled = false;
    /** El formulario lo desactiva: sin tocar el atributo disabled, que es del usuario */
    formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; this.ensureRendered(); this.update(); }
}

define('fs-button', FsButton);

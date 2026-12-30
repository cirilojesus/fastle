import { FastleElement, applyScheme, css, define, tr, uid } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { FsButton } from './button';
import './spinner';
import { setIcon } from './utils/icons';

const ICON_SIZES: Record<string, number> = { sm: 14, md: 16, lg: 18, xl: 20 };

/** detail de los eventos complete: waitUntil(promesa) deja el botón cargando hasta que termine */
export type CompleteDetail = { waitUntil: (promise: Promise<unknown>) => void };

/**
 * Los mismos estilos que fs-button (variantes, colores, tamaños): se toman de FsButton, así no se separan nunca.
 * Encima, lo propio de un botón que se mantiene pulsado (recorta el relleno, sin menú del sistema al mantener).
 * Las variantes van como clases v-subtle, v-outline… en el .btn, igual que en fs-button.
 */
const holdLookSheet = createComponentSheet(css`
.btn{overflow:hidden;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
.btn-content{position:relative}
`);
const holdSheets = [...FsButton.sheets, holdLookSheet];

const holdButtonSheet = createComponentSheet(css`
.hold-fill{position:absolute;inset:0;transform-origin:left center;transform:scaleX(var(--p,0));background:var(--fill);pointer-events:none}

.hold-fill:dir(rtl){transform-origin:right center}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <button class="btn hold">Mantén<span class="hold-fill"></span></button>: se llena al mantenerlo pulsado */
    .hold { position: relative; overflow: hidden; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
    .hold .hold-fill { --fill: rgb(255 255 255 / .35); transform: scaleX(0); transition: transform 250ms linear; }
    .hold:is(.btn-subtle, .btn-outline, .btn-ghost, .btn-link) .hold-fill { --fill: var(--c-50); }
    .hold > .yi { position: relative; }
    .hold:active .hold-fill { transform: scaleX(1); transition: transform var(--hold, 1500ms) linear; }
    .hold.hold-done .hold-fill { transform: scaleX(1); transition: none; }
}
`);

/**
 * Botón que hay que mantener pulsado: se va llenando y, al completarse, lanza complete. Si se suelta antes, se vacía.
 * Se ve como un fs-button (mismas variantes, colores y tamaños).
 * Teclado: mantener Espacio o Enter. Lectores de pantalla: activarlo lo completa directamente.
 * @attr hold-duration - cuánto hay que mantenerlo, en ms (1500 por defecto)
 * @attr fill-color - color del relleno (por defecto blanco translúcido en solid y el tono suave del color en las demás)
 * @attr keep-filled - al completar, se queda lleno (hasta reset())
 * @attr variant - solid (por defecto), subtle, outline, ghost, link
 * @attr color-scheme, size (sm, md, lg, xl), disabled, loading, block
 * @attr icon, icon-right - iconos de youricons
 * @slot - el texto
 * @slot start, end - iconos u otro contenido a los lados
 * @csspart button, fill
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires hold-start - al empezar a mantener
 * @fires hold-cancel - se soltó antes de terminar
 * @fires complete - al llenarse. detail.waitUntil(promesa): cargando hasta que termine
 * @example <fs-hold-button color-scheme="danger" icon="trash">Mantén para borrar</fs-hold-button>
 */
export class FsHoldButton extends FastleElement {
    static delegatesFocus = true;
    static upgradeProps = ['disabled', 'loading'];
    static observedAttributes = ['variant', 'color-scheme', 'size', 'disabled', 'loading', 'icon', 'icon-right', 'block', 'fill-color', 'hold-duration'];
    static sheets = [...holdSheets, holdButtonSheet];
    static parts = ['button', 'fill', 'icon'];
    static root = 'btn';
    static variants = { size: '' };
    private btn!: HTMLButtonElement;
    private fill!: HTMLSpanElement;
    private iconStart!: HTMLSpanElement;
    private iconEnd!: HTMLSpanElement;
    private progress = 0;
    private holding = false;
    private done = false;
    private frame = 0;
    private keyHold = false;
    private resetTimer: ReturnType<typeof setTimeout> | undefined;

    protected render() {
        const id = uid('fs-hold');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.setAttribute('part', 'button');
        b.setAttribute('aria-describedby', `${id}-hint`);
        b.innerHTML = '<span class="hold-fill" part="fill"></span>'
            + '<span class="btn-content"><slot name="start"></slot><span class="btn-icon s"></span><slot></slot><span class="btn-icon e"></span><slot name="end"></slot></span>'
            + `<span class="btn-cover"><fs-spinner size="sm"></fs-spinner></span><span id="${id}-hint" hidden></span>`;
        this.shadowRoot!.append(b);
        this.btn = b;
        this.fill = b.querySelector('.hold-fill')!;
        this.iconStart = b.querySelector('.btn-icon.s')!;
        this.iconEnd = b.querySelector('.btn-icon.e')!;

        b.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            b.setPointerCapture?.(e.pointerId);
            this.start();
        });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => this.stop());
        // Mantener pulsado en el móvil no abre el menú del sistema
        b.addEventListener('contextmenu', (e) => e.preventDefault());
        b.addEventListener('keydown', (e) => {
            if (e.key !== ' ' && e.key !== 'Enter') return;
            e.preventDefault();
            if (e.repeat) return;
            this.keyHold = true;
            this.start();
        });
        b.addEventListener('keyup', (e) => {
            if (e.key !== ' ' && e.key !== 'Enter') return;
            e.preventDefault();
            this.keyHold = false;
            this.stop();
        });
        // Un clic sin puntero ni teclas (lector de pantalla, click()) lo completa directamente
        b.addEventListener('click', (e) => {
            if (e.detail === 0 && !this.keyHold && !this.holding && !this.done && !this.disabled && !this.loading) {
                this.setProgress(1);
                this.finish();
            }
        });
    }

    protected update() {
        applyScheme(this.btn, this.getAttribute('color-scheme'));
        const variant = this.getAttribute('variant') ?? 'solid';
        for (const v of ['subtle', 'outline', 'ghost', 'link', 'unstyled']) this.btn.classList.toggle(`btn-${v}`, variant === v);
        this.btn.style.setProperty('--fill', this.getAttribute('fill-color')
            ?? (variant === 'solid' ? 'rgba(255,255,255,.35)' : 'var(--c-50)'));
        const size = ICON_SIZES[this.getAttribute('size') ?? 'md'] ?? 16;
        setIcon(this.iconStart, this.getAttribute('icon'), size);
        setIcon(this.iconEnd, this.getAttribute('icon-right'), size);
        this.btn.disabled = this.disabled;
        this.btn.classList.toggle('btn-busy', this.loading);
        this.btn.setAttribute('aria-busy', String(this.loading));
        this.shadowRoot!.getElementById(this.btn.getAttribute('aria-describedby')!)!.textContent = tr('Mantén pulsado para confirmar', 'Press and hold to confirm');
    }

    private get holdMs() { const n = Number(this.getAttribute('hold-duration') ?? 1500); return n > 0 ? n : 1500; }
    private setProgress(p: number) { this.progress = p; this.fill.style.setProperty('--p', String(p)); }

    /** Anima el progreso hasta `to` en `ms`; al llegar llama a `end` */
    private run(to: number, ms: number, end?: () => void) {
        cancelAnimationFrame(this.frame);
        const from = this.progress;
        const t0 = performance.now();
        const tick = (now: number) => {
            const k = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms);
            this.setProgress(from + (to - from) * k);
            if (k < 1) this.frame = requestAnimationFrame(tick);
            else end?.();
        };
        this.frame = requestAnimationFrame(tick);
    }

    private start() {
        if (this.done || this.holding || this.disabled || this.loading) return;
        this.holding = true;
        this.emit('hold-start');
        // Lo que falta (si se volvió a pulsar a medias, sigue desde ahí)
        this.run(1, this.holdMs * (1 - this.progress), () => { this.holding = false; this.finish(); });
    }

    private stop() {
        if (this.done || !this.holding) return;
        this.holding = false;
        this.emit('hold-cancel');
        this.run(0, 250);
    }

    private finish() {
        this.done = true;
        let promise: Promise<unknown> | null = null;
        this.emit('complete', { waitUntil: (p: Promise<unknown>) => { promise = p; } } satisfies CompleteDetail);
        const after = () => { if (!this.flag('keep-filled')) this.reset(); };
        if (promise) {
            this.loading = true;
            (promise as Promise<unknown>).then(() => { this.loading = false; after(); }, () => { this.loading = false; this.reset(); });
        } else {
            clearTimeout(this.resetTimer);
            this.resetTimer = setTimeout(after, 350);
        }
    }

    /** Vacía la barra y se puede volver a usar */
    reset() {
        clearTimeout(this.resetTimer);
        this.done = false;
        this.holding = false;
        this.run(0, 200);
    }

    get disabled() { return this.flag('disabled'); }
    set disabled(v: boolean) { this.setFlag('disabled', v); }
    get loading() { return this.flag('loading'); }
    set loading(v: boolean) { this.setFlag('loading', v); }
    /** Si está completado (y aún no se ha vaciado) */
    get completed() { return this.done; }

    disconnectedCallback() { cancelAnimationFrame(this.frame); clearTimeout(this.resetTimer); }
}

define('fs-hold-button', FsHoldButton);

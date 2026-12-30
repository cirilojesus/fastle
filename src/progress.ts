import { FastleElement, applyScheme, css, define, commonText } from './utils/base';
import { schemeCss } from './utils/scheme';
import { createComponentSheet } from './utils/styles';

const progressSheet = createComponentSheet(css`
:host{display:block}
.progress{position:relative;overflow:hidden;width:100%;height:var(--h);border-radius:var(--fs-radius-full);
  background:transparent;border:1px solid var(--fs-track-bg,var(--fs-light-100))}
/* <div class="progress progress-success" style="--p:.4"><div class="progress-fill"></div></div> */
${schemeCss('progress')}
.progress{--h:8px}
.progress.progress-sm{--h:4px}
.progress.progress-lg{--h:14px}
.progress.progress-has-text{--h:18px}
.progress.progress-sm.progress-has-text{--h:16px}
.progress.progress-lg.progress-has-text{--h:24px}
.progress.progress-rounded,.progress.progress-rounded .progress-fill{border-radius:calc(var(--fs-radius) / 2)}
.progress.progress-square,.progress.progress-square .progress-fill{border-radius:0}
.progress-fill{position:absolute;inset-block:0;inset-inline-start:0;width:calc(var(--p) * 100%);max-width:100%;background:var(--c-100);border-radius:inherit;
  transition:width calc(var(--fs-duration) * 2) ease-out}
.progress.progress-indeterminate .progress-fill{width:40%;animation:fs-progress-slide 1.2s cubic-bezier(.65,.05,.35,1) infinite}
@keyframes fs-progress-slide{from{transform:translateX(calc(-100% * var(--way,1)))}to{transform:translateX(calc(250% * var(--way,1)))}}
.progress-fill:dir(rtl){--way:-1}
@media (prefers-reduced-motion: reduce){.progress.progress-indeterminate .progress-fill{width:100%;animation:fs-progress-pulse 1.6s ease-in-out infinite alternate}
  @keyframes fs-progress-pulse{from{opacity:.35}to{opacity:1}}}
/* El texto, dos veces: encima del fondo (color del texto) y encima del relleno (color sobre el color), recortado */
.progress-text{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:400;line-height:1;
  color:var(--fs-text);white-space:nowrap;pointer-events:none}
.progress.progress-lg .progress-text{font-size:13px}
.progress-text.progress-on{color:var(--c-on);clip-path:inset(0 calc(100% - var(--p) * 100%) 0 0)}
.progress-text.progress-on:dir(rtl){clip-path:inset(0 0 0 calc(100% - var(--p) * 100%))}
.progress-text:empty{display:none}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <div class="progress progress-percent" style="--p: .4"><div class="progress-fill"></div></div>: el número sale de --p.
       Con otro texto, data-text="3 de 10". Va dos veces: encima del fondo y encima de lo lleno */
    .progress:is(.progress-percent, [data-text]) { --h: 18px; }
    .progress-sm:is(.progress-percent, [data-text]) { --h: 16px; }
    .progress-lg:is(.progress-percent, [data-text]) { --h: 24px; --fs: 13px; }
    .progress:is(.progress-percent, [data-text])::before, .progress:is(.progress-percent, [data-text])::after { counter-reset: percent calc(var(--p) * 100); content: counter(percent) "%"; position: absolute; inset: 0; z-index: 1;
        display: flex; align-items: center; justify-content: center; font-size: var(--fs, 12px); line-height: 1; color: var(--fs-text); white-space: nowrap; pointer-events: none; }
    .progress[data-text]::before, .progress[data-text]::after { content: attr(data-text); }
    .progress:is(.progress-percent, [data-text])::after { color: var(--c-on); clip-path: inset(0 calc(100% - var(--p) * 100%) 0 0); transition: clip-path calc(var(--fs-duration) * 2) ease-out; }
    .progress:is(.progress-percent, [data-text]):dir(rtl)::after { clip-path: inset(0 0 0 calc(100% - var(--p) * 100%)); }
}
`);

/**
 * Barra de progreso.
 * max, indeterminada, tamaños y forma.
 * @attr value - el progreso (0 a max). También vale progress
 * @attr max - el máximo (100 por defecto)
 * @attr indeterminate - sin valor conocido: una franja que va y viene
 * @attr text - el texto de dentro: por defecto el porcentaje ("40%"); con valor, ese texto; "false" lo quita
 * @attr color-scheme - primary (por defecto), success, danger…
 * @attr size - sm, md (por defecto), lg (con text, la barra crece para que quepa)
 * @attr shape - pill (por defecto), rounded, square
 * @attr label - nombre para lectores de pantalla ("Cargando" si es indeterminada)
 * @csspart base, fill, text
 * @example <fs-progress value="40" text color-scheme="success"></fs-progress>
 */
export class FsProgress extends FastleElement {
    static observedAttributes = ['value', 'progress', 'max', 'indeterminate', 'text', 'color-scheme', 'size', 'shape', 'label'];
    static sheets = [progressSheet];
    static parts = ['base', 'fill', 'text'];
    static root = 'progress';
    static variants = { size: '', shape: '', indeterminate: true };
    private bar!: HTMLDivElement;
    private textEl!: HTMLSpanElement;
    private textOn!: HTMLSpanElement;

    protected render() {
        const bar = document.createElement('div');
        bar.className = 'progress';
        bar.setAttribute('part', 'base');
        bar.setAttribute('role', 'progressbar');
        bar.innerHTML = '<div class="progress-fill" part="fill"></div><span class="progress-text" part="text" aria-hidden="true"></span><span class="progress-text progress-on" aria-hidden="true"></span>';
        this.shadowRoot!.append(bar);
        this.bar = bar;
        this.textEl = bar.querySelector('.progress-text')!;
        this.textOn = bar.querySelector('.progress-text.progress-on')!;
    }

    protected update() {
        applyScheme(this.bar, this.getAttribute('color-scheme'), null);
        const max = this.max, value = this.value, indeterminate = this.indeterminate;
        const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
        this.bar.style.setProperty('--p', String(ratio));
        this.bar.setAttribute('aria-valuemin', '0');
        this.bar.setAttribute('aria-valuemax', String(max));
        if (indeterminate) { this.bar.removeAttribute('aria-valuenow'); this.bar.removeAttribute('aria-valuetext'); }
        else this.bar.setAttribute('aria-valuenow', String(value));

        // El porcentaje se ve por defecto (text="false" lo quita)
        const text = this.getAttribute('text');
        const pct = text === null || text === '' || text === 'true';
        const shown = text === 'false' || indeterminate ? '' : pct ? `${Math.round(ratio * 100)}%` : text;
        this.textEl.textContent = shown;
        this.textOn.textContent = shown;
        this.bar.classList.toggle('progress-has-text', !!shown);
        if (shown && !pct) this.bar.setAttribute('aria-valuetext', shown);
        else if (!indeterminate) this.bar.removeAttribute('aria-valuetext');
        const label = this.getAttribute('label') ?? (indeterminate ? commonText('loading') : null);
        if (label) this.bar.setAttribute('aria-label', label); else this.bar.removeAttribute('aria-label');
    }

    get value() { return Number(this.getAttribute('value') ?? this.getAttribute('progress') ?? 0) || 0; }
    set value(v: number) { this.setAttribute('value', String(v)); }
    get max() { const m = Number(this.getAttribute('max') ?? 100); return isNaN(m) ? 100 : m; }
    set max(v: number) { this.setAttribute('max', String(v)); }
    get indeterminate() { return this.flag('indeterminate'); }
    set indeterminate(v: boolean) { this.setFlag('indeterminate', v); }
}

define('fs-progress', FsProgress);

import { isRtl, arrowKey } from './i18n';
import { schemeCss } from './utils/scheme';
import { applyScheme, css, define, focusRing, tr, uid, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { setLabel } from './utils/form-field';
import { clamp } from './utils/helpers';
import { FormControl } from './utils/form-control';

export type SliderValue = number | [number, number];
export type SliderMark = number | { value: number; label?: string };

const num = (s: string | null, d: number) => { const n = s === null || s.trim() === '' ? NaN : Number(s); return Number.isFinite(n) ? n : d; };

/** El botón de <input class="slider">. La pista es su border-image: a la izquierda con color y a la derecha gris */
const NATIVE_THUMB = css`box-sizing: border-box; width: var(--size); height: var(--size); border-radius: 50%; background: var(--knob, var(--fs-white-100)); box-shadow: 0 1px 2px #0000001f, 0 2px 6px #00000024;
        border-image: linear-gradient(var(--way, 90deg), var(--c-100) 50%, var(--fs-track-bg,var(--fs-light-100)) 0) 0 1 / calc(50% - var(--rail) / 2) 100vw / 0 100vw;`;

const RANGE_THUMB = 'box-sizing: border-box; width: var(--size); height: var(--size); border-radius: 50%; background: var(--fs-white-100); box-shadow: 0 1px 2px #0000001f, 0 2px 6px #00000024;';

const sliderSheet = createComponentSheet(css`
:host{display:block}
:host([disabled]),:host(:disabled){opacity:.5}
.slider-wrap{--track:6px;--thumb:22px;display:flex;flex-direction:column}
:host([size="sm"]) .slider-wrap{--track:4px;--thumb:16px}
:host([size="lg"]) .slider-wrap{--track:8px;--thumb:28px}
.slider-head{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.slider-head.slider-empty{display:none}
.slider-label{flex:1;font-size:14px;font-weight:500;line-height:1.3;color:var(--fs-text)}
:host([size="sm"]) .slider-label{font-size:12px}
:host([size="lg"]) .slider-label{font-size:16px}
:where(:host) .field-req{color:var(--fs-danger-100);margin-inline-start:2px}
.slider-lv{font-size:13px;font-weight:600;color:var(--fs-text-muted);font-variant-numeric:tabular-nums}
.slider-lv:empty{display:none}
.slider-wrap.slider-tips .slider-rail{margin-top:26px}
.slider-rail{position:relative;height:max(var(--thumb),32px);cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}
:host([disabled]) .slider-rail,:host(:disabled) .slider-rail{cursor:not-allowed}
.slider-area{position:absolute;top:0;bottom:0;inset-inline-start:calc(var(--thumb) / 2);inset-inline-end:calc(var(--thumb) / 2)}
.slider-track,.slider-fill{position:absolute;top:50%;height:var(--track);transform:translateY(-50%);border-radius:var(--fs-radius-full)}
.slider-track{inset-inline-start:0;inset-inline-end:0;background:var(--fs-track-bg,var(--fs-light-100))}
.slider-fill{background:var(--c-100);inset-inline-start:calc(var(--a) * 1%);width:calc((var(--b) - var(--a)) * 1%)}
.slider-mark{position:absolute;top:50%;width:4px;height:4px;margin:-2px 0 0;margin-inline-start:-2px;border-radius:50%;background:var(--fs-silver-100);pointer-events:none}
.slider-mark.slider-in{background:color-mix(in srgb,var(--c-on) 70%,transparent)}
.slider-wrap:dir(rtl) .slider-thumb{--side:50%}
.slider-wrap:dir(rtl) .slider-scale .slider-ml{transform:translateX(50%)}
.slider-thumb{position:absolute;top:50%;inset-inline-start:calc(var(--p) * 1%);width:var(--thumb);height:var(--thumb);border-radius:50%;
  transform:translate(var(--side,-50%),-50%);background:var(--fs-white-100);box-shadow:0 1px 2px #0000001f,0 2px 6px #00000024;outline:none;
  cursor:grab;z-index:1;transition:transform var(--fs-duration),box-shadow var(--fs-duration)}
.slider-thumb.slider-drag{transform:translate(var(--side,-50%),-50%) scale(1.12);z-index:2;cursor:grabbing}
.slider-thumb:focus-visible{z-index:2;${focusRing}}
:host([variant="filled"]) .slider-thumb{background:var(--c-100)}
:host([variant="outline"]) .slider-thumb{background:var(--fs-surface);border:2px solid var(--c-100);box-shadow:none}
:host([disabled]) .slider-thumb,:host(:disabled) .slider-thumb{box-shadow:0 0 0 1px var(--fs-border);cursor:not-allowed}
.slider-thumb[hidden]{display:none}
.slider-tip{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);padding:4px 8px;border-radius:var(--fs-radius);
  background:var(--fs-text);color:var(--fs-background);font-size:12px;font-weight:600;line-height:1.4;white-space:nowrap;
  pointer-events:none;opacity:0;transition:opacity var(--fs-duration);font-variant-numeric:tabular-nums}
.slider-wrap.slider-tips .slider-tip,.slider-wrap.slider-tips-drag .slider-thumb.slider-drag .slider-tip,.slider-wrap.slider-tips-drag .slider-thumb:focus-visible .slider-tip{opacity:1}
.slider-thumb.slider-drag .slider-tip{transform:translateX(-50%) scale(.893)}
.slider-scale{position:relative;height:18px;margin:0 calc(var(--thumb) / 2);font-size:12px;color:var(--fs-text-muted)}
.slider-scale:empty{display:none}
.slider-scale span{position:absolute;top:0;white-space:nowrap}
.slider-scale .slider-min{inset-inline-start:0}
.slider-scale .slider-max{inset-inline-end:0}
.slider-scale .slider-ml{transform:translateX(-50%)}
@media (prefers-reduced-motion:reduce){.slider-thumb,.slider-tip{transition:none}}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <input type="range" class="slider slider-success"> */
    .slider { --size: 22px; --rail: 6px; -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 32px; margin: 0; overflow: hidden; background: none; cursor: pointer; }
    .slider-sm { --size: 16px; --rail: 4px; height: 24px; }
    .slider-lg { --size: 28px; --rail: 8px; height: 40px; }
    .slider::-webkit-slider-thumb { -webkit-appearance: none; ${NATIVE_THUMB} }
    .slider::-moz-range-thumb { border: 0; ${NATIVE_THUMB} }
    .slider:dir(rtl) { --way: -90deg; }
    .slider:disabled { opacity: .5; cursor: not-allowed; }
    .slider:focus-visible { outline: 2px solid var(--c-100); outline-offset: 2px; border-radius: 4px; }
    ${schemeCss('slider')}
    /* Los textos de encima y de debajo: <div class="slider-texts"><span>Bajo</span><span>Alto</span></div> */
    .slider-texts { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--fs-text-muted); }
    .slider-texts > .label { color: var(--fs-text); }
    .slider-filled { --knob: var(--c-100); }
    .slider-outline { --knob: radial-gradient(closest-side, var(--fs-surface) calc(100% - 2.5px), var(--c-100) calc(100% - 2px)); }
    .slider-texts > output { font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
    /* Marcas: <div class="slider-ticks" style="--steps: 10; --p: .7"><input class="slider"></div>  --p es el valor de 0 a 1 */
    .slider-ticks { position: relative; --size: 22px; }
    .slider-ticks:has(.slider-lg) { --size: 28px; }
    .slider-ticks::after { content: ""; position: absolute; top: calc(50% - 2px); height: 4px; inset-inline-start: calc(var(--size) / 2 - 2px); inset-inline-end: calc(var(--size) / 2 - 2px); pointer-events: none;
        background: radial-gradient(circle at 2px 2px, var(--fs-silver-100) 1.5px, transparent 2px) 0 0 / calc((100% - 4px) / var(--steps)) 4px;
        -webkit-mask-image: radial-gradient(circle calc(var(--size) / 2) at calc((100% - 4px) * var(--p) + 2px) 2px, transparent 98%, #000); mask-image: radial-gradient(circle calc(var(--size) / 2) at calc((100% - 4px) * var(--p) + 2px) 2px, transparent 98%, #000); }
    .slider-ticks:dir(rtl)::after { transform: scaleX(-1); }
    /* Rango: <div class="slider-range" style="--from: .2; --to: .7"><input type="range"><input type="range"></div> */
    .slider-range { --size: 22px; --at: var(--from); position: relative; height: 32px; }
    .slider-range::before, .slider-range::after { content: ""; position: absolute; top: calc(50% - 3px); height: 6px; border-radius: 3px; background: var(--fs-track-bg,var(--fs-light-100)); inset-inline: calc(var(--size) / 2); }
    .slider-range::after { background: var(--c-100); inset-inline-start: calc(var(--size) / 2 + (100% - var(--size)) * var(--from)); inset-inline-end: calc(var(--size) / 2 + (100% - var(--size)) * (1 - var(--to))); }
    .slider-range > input { -webkit-appearance: none; appearance: none; position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; margin: 0; background: none; pointer-events: none; }
    .slider-range > input::-webkit-slider-thumb { -webkit-appearance: none; pointer-events: auto; cursor: grab; ${RANGE_THUMB} }
    .slider-range > input::-moz-range-thumb { border: 0; pointer-events: auto; cursor: grab; ${RANGE_THUMB} }
    .slider-range > input:focus-visible { outline: 2px solid var(--c-100); outline-offset: 2px; border-radius: 4px; }
    ${schemeCss('slider-range')}
    /* Los valores encima de cada botón: <output class="slider-tip"> */
    .slider-range:has(> .slider-tip) { margin-top: 26px; }
    .slider-range > .slider-tip { bottom: calc(50% + 17px); left: auto; inset-inline-start: calc(var(--size) / 2 + (100% - var(--size)) * var(--at)); opacity: 1; }
    .slider-range:dir(rtl) > .slider-tip { transform: translateX(50%); }
    .slider-range > .slider-tip ~ .slider-tip { --at: var(--to); }
}
`);

/**
 * Barra deslizante: un valor, o un rango con dos tiradores (`range`).
 * Se arrastra con el ratón o el dedo y se mueve con el teclado (flechas, Re Pág / Av Pág, Inicio / Fin).
 * Dentro de un <form> envía su valor con el `name` (un rango, dos entradas: formData.getAll(name)).
 * @attr value - el valor: "40", o "20,80" para un rango (por defecto min, o min,max con range)
 * @attr range - dos tiradores aunque no haya value
 * @attr min, max, step - por defecto 0, 100 y 1 (step="0": continuo)
 * @attr min-distance - rango: distancia mínima entre los dos tiradores
 * @attr name, label, required, disabled
 * @attr show-value - burbuja con el valor encima del tirador: siempre, o show-value="drag" solo al arrastrar (o con foco)
 * @attr show-label-value - el valor a la derecha de la etiqueta
 * @attr show-min-max - el mínimo y el máximo debajo, a los lados
 * @attr marks - marcas: sin valor, una en cada step (si son 20 o menos); o una lista "0,50,100" (con texto: "0:Nada,100:Todo")
 * @attr variant - default (tirador blanco con sombra), filled (del color) u outline (con borde del color)
 * @attr color-scheme - color del relleno (primary por defecto)
 * @attr size - sm, md (por defecto), lg
 * @csspart label, label-value, rail, track, fill, thumb, tooltip, mark, scale
 * @fires input - mientras cambia (al arrastrar, en cada valor). detail: { value }
 * @fires change - al soltar (o con cada tecla). detail: { value }
 * @fires changestart - al empezar a arrastrar. detail: { value }
 * @example <fs-slider label="Precio" name="precio" value="20,80" show-value="drag" show-min-max></fs-slider>
 */
export class FsSlider extends FormControl {
    static upgradeProps = ['value', 'marks', 'formatValue', 'disabled'];
    static observedAttributes = ['value', 'range', 'min', 'max', 'step', 'min-distance', 'name', 'label', 'required', 'disabled',
        'show-value', 'show-label-value', 'show-min-max', 'marks', 'variant', 'color-scheme', 'size'];
    static sheets = [sliderSheet];
    static parts = ['fill', 'label', 'label-value', 'mark', 'rail', 'scale', 'thumb', 'tooltip', 'track'];
    private wrap!: HTMLDivElement;
    private head!: HTMLDivElement;
    private labelEl!: HTMLSpanElement;
    private labelValue!: HTMLSpanElement;
    private rail!: HTMLDivElement;
    private area!: HTMLDivElement;
    private fill!: HTMLDivElement;
    private marksEl!: HTMLDivElement;
    private thumbs!: [HTMLDivElement, HTMLDivElement];
    private tips!: [HTMLSpanElement, HTMLSpanElement];
    private scale!: HTMLDivElement;

    private vals: [number, number] = [0, 0];
    private dirty = false;
    /** El último valor puesto desde fuera o al mover, sin recortar: se ajusta a min / max al pintar (los frameworks pueden poner value antes que max) */
    private raw: unknown = null;
    private dragging: 0 | 1 | null = null;
    private _marks: SliderMark[] | boolean | null = null;
    private _format: ((v: number) => string) | null = null;

    protected render() {
        const id = uid('fs-slider');
        const wrap = document.createElement('div');
        wrap.className = 'slider-wrap';
        const thumb = (i: number) => `<div class="slider-thumb t${i}" part="thumb" role="slider" tabindex="0" aria-orientation="horizontal"><span class="slider-tip" part="tooltip"></span></div>`;
        wrap.innerHTML = `<div class="slider-head"><span class="slider-label" part="label" id="${id}-label"></span><span class="slider-lv" part="label-value"></span></div>`
            + `<div class="slider-rail" part="rail"><div class="slider-area"><div class="slider-track" part="track"></div><div class="slider-fill" part="fill"></div>`
            + `<div class="marks"></div>${thumb(0)}${thumb(1)}</div></div>`
            + `<div class="slider-scale" part="scale"></div>`;
        this.shadowRoot!.append(wrap);
        const q = <T extends Element>(s: string) => wrap.querySelector(s) as T;
        this.wrap = wrap;
        this.head = q('.slider-head');
        this.labelEl = q('.slider-label');
        this.labelValue = q('.slider-lv');
        this.rail = q('.slider-rail');
        this.area = q('.slider-area');
        this.fill = q('.slider-fill');
        this.marksEl = q('.marks');
        this.scale = q('.slider-scale');
        this.thumbs = [q('.t0'), q('.t1')];
        this.tips = [q('.t0 .slider-tip'), q('.t1 .slider-tip')];

        this.rail.addEventListener('pointerdown', (e) => this.onDown(e));
        this.rail.addEventListener('pointermove', (e) => { if (this.dragging !== null) this.moveTo(this.dragging, this.valueAt(e.clientX)); });
        const end = (e: PointerEvent) => {
            if (this.dragging === null) return;
            this.thumbs[this.dragging].classList.remove('slider-drag');
            this.dragging = null;
            try { this.rail.releasePointerCapture(e.pointerId); } catch { /* ya soltado */ }
            this.fire('change');
        };
        this.rail.addEventListener('pointerup', end);
        this.rail.addEventListener('pointercancel', end);
        this.thumbs.forEach((t, i) => t.addEventListener('keydown', (e) => this.onKey(e, i as 0 | 1)));
    }

    // --- Lectura de atributos ---
    /** Valor mínimo (atributo min, por defecto 0) */
    get min(): number { return num(this.getAttribute('min'), 0); }
    set min(v: number | string | null) { setAttr(this, 'min', v); }
    /** Valor máximo (atributo max, por defecto 100; nunca menor que min) */
    get max(): number { const m = num(this.getAttribute('max'), 100); return Math.max(m, this.min); }
    set max(v: number | string | null) { setAttr(this, 'max', v); }
    /** Paso entre valores (atributo step, por defecto 1; 0 = continuo) */
    get step(): number { return Math.max(0, num(this.getAttribute('step'), 1)); }
    set step(v: number | string | null) { setAttr(this, 'step', v); }
    /** Distancia mínima entre los dos extremos del rango (atributo min-distance) */
    get minDistance(): number { return Math.max(0, num(this.getAttribute('min-distance'), 0)); }
    set minDistance(v: number | string | null) { setAttr(this, 'min-distance', v); }
    /** Es un rango: con el atributo range, o si el valor tiene dos números */
    get range(): boolean { return this.flag('range') || (this.getAttribute('value') ?? '').includes(','); }
    set range(v: boolean) { this.setFlag('range', v); }

    /** En el step y dentro de [min, max] */
    private snap(v: number) {
        const { min, max, step } = this;
        const s = step > 0 ? Math.round((v - min) / step) * step + min : v;
        return clamp(Number(s.toFixed(10)), min, max);
    }

    /** Un valor de fuera (número, "20,80", [20, 80]) como [desde, hasta] */
    private toPair(v: unknown): [number, number] {
        const { min, max } = this;
        let arr: number[] | null = null;
        if (Array.isArray(v)) arr = v.map(Number);
        else if (typeof v === 'string' && v.includes(',')) arr = v.split(',').map(Number);
        if (arr && arr.length >= 2 && arr.every(Number.isFinite)) {
            const a = this.snap(Math.min(arr[0], arr[1])), b = this.snap(Math.max(arr[0], arr[1]));
            return this.range ? [a, b] : [b, b];
        }
        const n = v === null || v === undefined || v === '' ? NaN : Number(v);
        if (!Number.isFinite(n)) return this.range ? [min, max] : [min, min];
        const s = this.snap(n);
        return this.range ? [min, s] : [s, s];
    }

    protected update() {
        if (!this.dirty) this.vals = this.toPair(this.getAttribute('value'));
        else this.vals = this.toPair(this.raw);
        const label = this.getAttribute('label') ?? '';
        setLabel(this.labelEl, label, this.flag('required'));
        const sv = this.getAttribute('show-value');
        this.wrap.classList.toggle('slider-tips', sv !== null && sv !== 'drag' && sv !== 'false');
        this.wrap.classList.toggle('slider-tips-drag', sv === 'drag');
        this.head.classList.toggle('slider-empty', !label && !this.flag('show-label-value'));
        applyScheme(this.wrap, this.getAttribute('color-scheme'));
        const range = this.range;
        this.thumbs[0].hidden = !range;
        const disabled = this.isDisabled;
        for (const t of this.thumbs) {
            t.tabIndex = disabled ? -1 : 0;
            t.setAttribute('aria-disabled', String(disabled));
        }
        const name = label || tr('Valor', 'Value');
        if (range) {
            this.thumbs[0].setAttribute('aria-label', `${name} (${tr('mínimo', 'minimum')})`);
            this.thumbs[1].setAttribute('aria-label', `${name} (${tr('máximo', 'maximum')})`);
        } else this.thumbs[1].setAttribute('aria-label', name);
        this.renderMarks();
        this.paint();
        this.sync();
    }

    /** El texto de un valor */
    private fmt(v: number) { return this._format ? this._format(v) : String(v); }

    private markList(): { value: number; label?: string }[] {
        const { min, max, step } = this;
        let marks: SliderMark[] | boolean | null = this._marks;
        if (marks === null) {
            const attr = this.getAttribute('marks');
            if (attr === null || attr === 'false') marks = false;
            else if (attr === '' || attr === 'true') marks = true;
            else marks = attr.split(',').map((s) => {
                const [v, ...l] = s.split(':');
                return l.length ? { value: Number(v), label: l.join(':').trim() } : Number(v);
            });
        }
        if (!marks) return [];
        if (marks === true) {
            const n = step > 0 ? Math.floor((max - min) / step) : 0;
            return n > 0 && n <= 20 ? Array.from({ length: n + 1 }, (_, i) => ({ value: this.snap(min + i * step) })) : [];
        }
        return marks.map((m) => (typeof m === 'number' ? { value: m } : m)).filter((m) => Number.isFinite(m.value) && m.value >= min && m.value <= max);
    }

    private pct(v: number) { const { min, max } = this; return max === min ? 0 : ((v - min) / (max - min)) * 100; }

    private renderMarks() {
        const list = this.markList();
        this.marksEl.replaceChildren(...list.map((m) => {
            const d = document.createElement('span');
            d.className = 'slider-mark';
            d.setAttribute('part', 'mark');
            d.dataset.v = String(m.value);
            d.style.insetInlineStart = `${this.pct(m.value)}%`;
            return d;
        }));
        const parts: HTMLSpanElement[] = [];
        const span = (cls: string, text: string, left?: number) => {
            const s = document.createElement('span');
            s.className = cls;
            s.textContent = text;
            if (left !== undefined) s.style.insetInlineStart = `${left}%`;
            parts.push(s);
        };
        if (this.flag('show-min-max')) { span('slider-min', this.fmt(this.min)); span('slider-max', this.fmt(this.max)); }
        for (const m of list) if (m.label != null) span('slider-ml', m.label, this.pct(m.value));
        this.scale.replaceChildren(...parts);
    }

    /** Coloca tiradores, relleno, burbujas y textos según el valor */
    private paint() {
        const [a, b] = this.vals;
        const range = this.range;
        const pa = range ? this.pct(a) : 0, pb = this.pct(b);
        this.fill.style.setProperty('--a', String(pa));
        this.fill.style.setProperty('--b', String(pb));
        this.thumbs[0].style.setProperty('--p', String(pa));
        this.thumbs[1].style.setProperty('--p', String(pb));
        this.tips[0].textContent = this.fmt(a);
        this.tips[1].textContent = this.fmt(b);
        for (const m of Array.from(this.marksEl.children) as HTMLElement[]) {
            const v = Number(m.dataset.v);
            m.classList.toggle('slider-in', range ? v >= a && v <= b : v <= b);
        }
        this.labelValue.textContent = this.flag('show-label-value') ? (range ? `${this.fmt(a)} – ${this.fmt(b)}` : this.fmt(b)) : '';
        const { min, max } = this;
        const d = this.minDistance;
        const aria = (t: HTMLElement, now: number, lo: number, hi: number) => {
            t.setAttribute('aria-valuenow', String(now));
            t.setAttribute('aria-valuemin', String(lo));
            t.setAttribute('aria-valuemax', String(hi));
            t.setAttribute('aria-valuetext', this.fmt(now));
        };
        if (range) { aria(this.thumbs[0], a, min, Math.max(min, b - d)); aria(this.thumbs[1], b, Math.min(max, a + d), max); }
        else aria(this.thumbs[1], b, min, max);
    }

    /** Valor bajo una posición x de la pantalla */
    private valueAt(clientX: number) {
        const r = this.area.getBoundingClientRect();
        const ratio = r.width > 0 ? clamp((isRtl(this) ? r.right - clientX : clientX - r.left) / r.width, 0, 1) : 0;
        return this.snap(this.min + ratio * (this.max - this.min));
    }

    private onDown(e: PointerEvent) {
        if (this.isDisabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
        e.preventDefault();
        const v = this.valueAt(e.clientX);
        let thumb: 0 | 1 = 1;
        if (this.range) {
            // El tirador más cercano (si están juntos, el que puede ir hacia donde se pulsa)
            const [a, b] = this.vals;
            const d0 = Math.abs(a - v), d1 = Math.abs(b - v);
            thumb = d0 < d1 || (d0 === d1 && v < a) ? 0 : 1;
        }
        this.dragging = thumb;
        this.thumbs[thumb].classList.add('slider-drag');
        this.thumbs[thumb].focus({ preventScroll: true });
        try { this.rail.setPointerCapture(e.pointerId); } catch { /* sin captura: sigue funcionando dentro de la barra */ }
        this.fire('changestart');
        this.moveTo(thumb, v);
    }

    /** Mueve un tirador (respetando el otro y la distancia mínima). Devuelve si cambió */
    private moveTo(thumb: 0 | 1, v: number): boolean {
        const cur = this.vals;
        const { min, max } = this;
        const d = this.minDistance;
        let next: [number, number];
        if (!this.range) next = [v, v];
        else if (thumb === 0) next = [Math.max(min, Math.min(v, cur[1] - d)), cur[1]];
        else next = [cur[0], Math.min(max, Math.max(v, cur[0] + d))];
        if (next[0] === cur[0] && next[1] === cur[1]) return false;
        this.vals = next;
        this.raw = this.range ? [next[0], next[1]] : next[1];
        this.dirty = true;
        this.paint();
        this.sync();
        this.fire('input');
        return true;
    }

    private onKey(e: KeyboardEvent, thumb: 0 | 1) {
        if (this.isDisabled) return;
        const { min, max, step } = this;
        const inc = step > 0 ? step : (max - min) / 100;
        const big = Math.max(inc, step > 0 ? Math.ceil((max - min) / 10 / step) * step : (max - min) / 10);
        const cur = this.vals[thumb];
        let v: number;
        switch (arrowKey(e, this)) {
            case 'ArrowRight': case 'ArrowUp': v = cur + inc; break;
            case 'ArrowLeft': case 'ArrowDown': v = cur - inc; break;
            case 'PageUp': v = cur + big; break;
            case 'PageDown': v = cur - big; break;
            case 'Home': v = min; break;
            case 'End': v = max; break;
            default: return;
        }
        e.preventDefault();
        if (this.moveTo(thumb, this.snap(v))) this.fire('change');
    }

    private fire(type: string) {
        this.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { value: this.value } }));
    }

    /** Valor para el formulario (un rango: dos entradas con el mismo name) */
    private sync() {
        if (!this.internals) return;
        const name = this.getAttribute('name');
        if (this.range && name && typeof FormData !== 'undefined') {
            const fd = new FormData();
            fd.append(name, String(this.vals[0]));
            fd.append(name, String(this.vals[1]));
            this.internals.setFormValue(fd);
        } else this.internals.setFormValue(this.range ? this.vals.join(',') : String(this.vals[1]));
    }

    /** El valor: un número, o [desde, hasta] con range */
    get value(): SliderValue { return this.range ? [this.vals[0], this.vals[1]] : this.vals[1]; }
    set value(v: SliderValue | string) {
        this.ensureRendered();
        this.dirty = true;
        if ((Array.isArray(v) || (typeof v === 'string' && v.includes(','))) && !this.range) this.setFlag('range', true);
        this.raw = v;
        this.vals = this.toPair(v);
        if (this.isConnected) this.update();
    }

    /** Marcas: true (una en cada step) o una lista de valores / { value, label } */
    get marks() { return this._marks ?? false; }
    set marks(v: SliderMark[] | boolean | string | null) {
        if (typeof v === 'string') { this._marks = null; setAttr(this, 'marks', v); } else this._marks = v ?? null;
        if (this.isConnected) { this.ensureRendered(); this.update(); }
    }

    /** El texto del valor (burbuja, valor de la etiqueta, mínimo / máximo y marcas) */
    get formatValue() { return this._format; }
    set formatValue(fn: ((v: number) => string) | null) { this._format = fn; if (this.isConnected) { this.ensureRendered(); this.update(); } }


    formResetCallback() { this.dirty = false; this.update(); }
}

define('fs-slider', FsSlider);

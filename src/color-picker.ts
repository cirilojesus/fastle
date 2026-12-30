import { tr } from './i18n';
import { applyScheme, css, define, focusRing, parseJson, setAttr, uid } from './utils/base';
import { formatColor, hsvToRgb, parseColor, rgbToHsv, type ColorFormat, type Hsva } from './utils/color';
import { Dropdown, fieldSheet, setLabel } from './utils/form-field';
import { iconSvg } from './utils/icons';
import { createComponentSheet } from './utils/styles';
import { FormControl } from './utils/form-control';

const SQUARES = 'repeating-conic-gradient(#d4d4d8 0 25%,#fff 0 50%) 0 0/10px 10px';

const colorSheet = createComponentSheet(css`
.color-control{cursor:pointer}
:host([disabled]) .color-control{pointer-events:none}
.color-button{all:unset;flex:none;display:block;width:24px;height:24px;border-radius:6px;cursor:pointer;box-shadow:inset 0 0 0 1px #0003;background:linear-gradient(var(--color,transparent) 0 0),${SQUARES}}
.color-button:focus-visible{${focusRing}}
.color-text{all:unset;flex:1;min-width:0;align-self:stretch;font:inherit;font-size:var(--fs);color:inherit;direction:ltr;text-align:start;cursor:text}
.color-text::placeholder{color:var(--fs-placeholder,var(--fs-text-subtle))}
.color-panel{box-sizing:border-box;width:248px;margin:0;padding:12px;border:1px solid var(--fs-popup-border,var(--fs-border));border-radius:var(--fs-radius);background:var(--fs-popup-bg,var(--fs-surface));
  color:var(--fs-text);box-shadow:var(--fs-shadow);font-family:var(--fs-font)}
:host([inline]) .color-panel{position:static;display:block;box-shadow:none}
/* Los colores se eligen en un plano: no cambia de lado con el idioma */
.color-area,.color-bar{direction:ltr;position:relative;touch-action:none;cursor:crosshair;outline:none}
.color-area{height:140px;border-radius:calc(var(--fs-radius) - 2px);background:linear-gradient(transparent,#000),linear-gradient(90deg,#fff,transparent),hsl(var(--hue) 100% 50%)}
.color-bar{height:14px;margin-top:12px;border-radius:7px;cursor:pointer}
.color-hue{background:linear-gradient(90deg,red,#ff0,#0f0,#0ff,#00f,#f0f,red)}
.color-alpha{background:linear-gradient(90deg,transparent,var(--solid)),${SQUARES}}
.color-dot{position:absolute;width:16px;height:16px;margin:-8px 0 0 -8px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #0005,0 1px 4px #0006;pointer-events:none;background:var(--at)}
.color-bar .color-dot{top:50%}
:is(.color-area,.color-bar):focus-visible{${focusRing}}
.color-row{display:flex;align-items:center;gap:8px;margin-top:12px}
.color-pick{all:unset;box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:1px solid var(--fs-border);border-radius:calc(var(--fs-radius) - 2px);cursor:pointer;color:var(--fs-text-muted)}
.color-pick:hover{background:var(--fs-hover,var(--fs-surface-50))}
.color-pick:focus-visible{${focusRing}}
.color-value{flex:1;min-width:0;box-sizing:border-box;height:32px;padding:0 10px;border:1px solid var(--fs-border);border-radius:calc(var(--fs-radius) - 2px);background:none;color:inherit;font:13px var(--fs-font);outline:none;direction:ltr}
.color-value:focus{border-color:var(--c-100);${focusRing}}
.color-swatches{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.color-swatches:empty{display:none}
.color-swatch{all:unset;width:22px;height:22px;border-radius:6px;cursor:pointer;box-shadow:inset 0 0 0 1px #0002;background:linear-gradient(var(--color) 0 0),${SQUARES}}
.color-swatch[aria-pressed="true"]{outline:2px solid var(--c-100);outline-offset:2px}
.color-swatch:focus-visible{${focusRing}}
:where(:host) [hidden]{display:none!important}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <div class="field"><label class="field-label" for="c">Color</label><div class="field-control"><input type="color" id="c"></div></div>
       Sin JavaScript abre el selector del sistema; con fastle.js, el de Fastle */
    .field-control > input[type="color"] { -webkit-appearance: none; appearance: none; flex: 1; min-width: 0; height: 24px; padding: 0; border: 0; border-radius: 6px; background: none; cursor: pointer; }
    .field-control > input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
    .field-control > input[type="color"]::-webkit-color-swatch { border: 1px solid #0003; border-radius: 6px; }
    .field-control > input[type="color"]::-moz-color-swatch { border: 1px solid #0003; border-radius: 6px; }
}
`);

type EyeDropperWindow = { EyeDropper?: new () => { open(): Promise<{ sRGBHex: string }> } };
const clamp = (n: number, max = 1) => Math.min(max, Math.max(0, n));

/**
 * Selector de color: un plano, la barra del tono, el código escrito y tus colores a mano. Se envía con el formulario.
 * Teclado: las flechas mueven el color dentro del plano y de las barras (con Mayús, más rápido).
 * @attr value - el color: #4f46e5, rgb(…) o hsl(…)
 * @attr format - cómo se escribe value: hex (por defecto), rgb, hsl
 * @attr alpha - deja elegir la transparencia
 * @attr swatches - tus colores, separados por espacios o punto y coma: "#4f46e5 #ec4899"
 * @attr inline - el panel siempre a la vista, sin caja
 * @attr label, placeholder, helper, error, name, required, disabled
 * @attr variant - outline (por defecto), filled, underlined, rounded, unstyled (como fs-input)
 * @attr size - sm, md (por defecto), lg, xl
 * @attr color-scheme - color del borde con foco
 * @csspart label, control, button, input, message, panel, swatch
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires input - mientras se mueve. detail: { value }
 * @fires change - al terminar de elegir. detail: { value }
 * @fires open, close - al abrir y cerrar el panel
 * @example <fs-color-picker label="Color de marca" name="color" value="#4f46e5" swatches="#4f46e5 #ec4899 #16a34a"></fs-color-picker>
 */
export class FsColorPicker extends FormControl {
    static delegatesFocus = true;
    static upgradeProps = ['value', 'swatches', 'disabled'];
    static observedAttributes = ['value', 'format', 'alpha', 'swatches', 'inline', 'label', 'placeholder', 'helper', 'error', 'name', 'required', 'disabled',
        'variant', 'size', 'color-scheme'];
    static sheets = [fieldSheet, colorSheet];
    static parts = ['label', 'control', 'button', 'input', 'message', 'panel', 'swatch', 'icon'];
    static root = 'field';
    static variants = { variant: '', size: '', error: true };
    private field!: HTMLDivElement;
    private control!: HTMLDivElement;
    private button!: HTMLButtonElement;
    private text!: HTMLInputElement;
    private inner!: HTMLInputElement;
    private panel!: HTMLDivElement;
    private area!: HTMLDivElement;
    private hue!: HTMLDivElement;
    private alphaBar!: HTMLDivElement;
    private swatchBox!: HTMLDivElement;
    private eye!: HTMLButtonElement;
    private dropdown!: Dropdown;
    private hsv: Hsva = { h: 243, s: 0.69, v: 0.9, a: 1 };
    private empty = true;
    private dirty = false;
    private _swatches: string[] | null = null;
    private last = '';

    protected render() {
        const id = uid('fs-color'), bar = (name: string) => `<div class="color-bar color-${name}" role="slider" tabindex="0"><span class="color-dot"></span></div>`;
        const field = document.createElement('div');
        field.className = 'field';
        field.innerHTML = `<label class="field-label" part="label" for="${id}"></label>`
            + `<div class="field-control color-control" part="control"><button type="button" class="color-button" part="button" aria-haspopup="dialog"></button>`
            + `<input class="color-text" id="${id}" part="input" autocomplete="off" spellcheck="false" aria-describedby="${id}-msg"></div>`
            + `<div class="color-panel" part="panel" role="dialog"><div class="color-area" role="slider" tabindex="0"><span class="color-dot"></span></div>${bar('hue')}${bar('alpha')}`
            + `<div class="color-row"><button type="button" class="color-pick">${iconSvg('pipette', 16)}</button><input class="color-value" autocomplete="off" spellcheck="false"></div>`
            + `<div class="color-swatches"></div></div><div class="field-msg" part="message" id="${id}-msg"></div>`;
        this.shadowRoot!.append(field);
        const q = <T extends Element>(s: string) => field.querySelector(s) as T;
        this.field = field;
        this.control = q('.field-control');
        this.button = q('.color-button');
        this.text = q('.color-text');
        this.inner = q('.color-value');
        this.panel = q('.color-panel');
        this.area = q('.color-area');
        this.hue = q('.color-hue');
        this.alphaBar = q('.color-alpha');
        this.swatchBox = q('.color-swatches');
        this.eye = q('.color-pick');
        this.dropdown = new Dropdown(this, this.control, this.panel, () => this.close());

        this.control.addEventListener('click', (e) => { if (e.target !== this.text && !this.isDisabled) { if (this.dropdown.isOpen) this.close(); else this.show(); } });
        for (const input of [this.text, this.inner]) {
            input.addEventListener('change', (e) => { e.stopPropagation(); this.write(input.value); });
            input.addEventListener('input', (e) => e.stopPropagation());
            input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.write(input.value); } });
        }
        this.drag(this.area, (x, y) => { this.hsv.s = x; this.hsv.v = 1 - y; });
        this.drag(this.hue, (x) => { this.hsv.h = Math.min(359.9, x * 360); });
        this.drag(this.alphaBar, (x) => { this.hsv.a = x; });
        this.swatchBox.addEventListener('click', (e) => {
            const color = (e.target as Element).closest<HTMLElement>('.color-swatch')?.dataset.color;
            if (color) this.write(color);
        });
        this.eye.addEventListener('click', async () => {
            // Si se cancela con Esc, la promesa falla: no pasa nada
            const picked = await new (window as EyeDropperWindow).EyeDropper!().open().catch(() => null);
            if (picked) this.write(picked.sRGBHex);
        });
        field.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.dropdown.isOpen) { e.stopPropagation(); this.close(); this.button.focus(); } });
        this.shadowRoot!.addEventListener('focusout', (e) => {
            const to = (e as FocusEvent).relatedTarget as globalThis.Node | null;
            if (to && !this.shadowRoot!.contains(to) && this.dropdown.isOpen) this.close();
        });
        this.addEventListener('invalid', () => { this.field.classList.add('field-invalid'); this.update(); });
    }

    /** Arrastrar y flechas en el plano o en una barra: x e y van de 0 a 1 */
    private drag(el: HTMLElement, set: (x: number, y: number) => void) {
        const move = (e: PointerEvent) => {
            const r = el.getBoundingClientRect();
            set(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height));
            this.changed('input');
        };
        el.addEventListener('pointerdown', (e) => {
            if (this.isDisabled || e.button !== 0) return;
            e.preventDefault();
            el.focus({ preventScroll: true });
            el.setPointerCapture(e.pointerId);
            move(e);
        });
        el.addEventListener('pointermove', (e) => { if (el.hasPointerCapture(e.pointerId)) move(e); });
        el.addEventListener('lostpointercapture', () => this.changed('change'));
        el.addEventListener('keydown', (e) => {
            const by = e.shiftKey ? 0.1 : 0.01, { h, s, v, a } = this.hsv;
            const [dx, dy] = ({ ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] } as Record<string, number[]>)[e.key] ?? [];
            if (dx === undefined || this.isDisabled) return;
            e.preventDefault();
            if (el === this.area) set(clamp(s + dx), clamp(1 - v + dy)); else set(clamp((el === this.hue ? h / 360 : a) + dx - dy), 0);
            this.changed('input');
            this.changed('change');
        });
    }

    private changed(type: 'input' | 'change') {
        this.dirty = true;
        this.empty = false;
        this.paint();
        if (type === 'change') { if (this.value === this.last) return; this.last = this.value; }
        this.field.classList.remove('field-invalid');
        this.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { value: this.value } }));
    }

    /** Un color escrito o de la lista. Si no se entiende, se queda el que había */
    private write(text: string) {
        if (!text.trim()) { this.empty = true; this.dirty = true; this.paint(); if (this.last) { this.last = ''; this.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { value: '' } })); } return; }
        if (this.read(text)) this.changed('change'); else this.paint();
    }
    private read(text: string): boolean {
        const rgb = parseColor(text);
        if (!rgb) return false;
        const next = rgbToHsv(rgb);
        // Un gris no tiene tono: se conserva el que había
        if (next.s === 0 || next.v === 0) next.h = this.hsv.h;
        if (!this.flag('alpha')) next.a = 1;
        this.hsv = next;
        this.empty = false;
        return true;
    }

    /** El color elegido, escrito como diga format */
    get value(): string { this.ensureRendered(); return this.empty ? '' : formatColor(hsvToRgb(this.hsv), (this.getAttribute('format') ?? 'hex') as ColorFormat); }
    set value(v: string | null) { this.ensureRendered(); this.dirty = true; if (!v || !this.read(v)) this.empty = true; this.last = this.value; this.paint(); }
    /** Tus colores: ['#4f46e5', …] */
    get swatches(): string[] { return this._swatches ?? (this.getAttribute('swatches') ?? '').split(/;|\s+(?![^(]*\))/).map((x) => x.trim()).filter(Boolean); }
    set swatches(v: string[]) { this._swatches = v ? parseJson<string[]>(v, String(v).split(/;|\s+/)) : null; if (this.field) this.update(); }
    get open() { return this.dropdown?.isOpen ?? false; }

    /** Abre el panel */
    show() {
        this.ensureRendered();
        if (this.flag('inline') || this.dropdown.isOpen || this.isDisabled) return;
        this.dropdown.show();
        this.field.classList.add('field-open');
        this.button.setAttribute('aria-expanded', 'true');
        this.emit('open');
    }
    /** Cierra el panel */
    close() {
        if (!this.dropdown?.isOpen) return;
        this.dropdown.hide();
        this.field.classList.remove('field-open');
        this.button.setAttribute('aria-expanded', 'false');
        this.emit('close');
    }
    disconnectedCallback() { this.dropdown?.hide(); }

    protected update() {
        if (!this.dirty) { const value = this.getAttribute('value'); this.empty = !value || !this.read(value); this.last = this.value; }
        applyScheme(this.field, this.getAttribute('color-scheme'));
        setLabel(this.field.querySelector('label')!, this.getAttribute('label') ?? '', this.flag('required'));
        const inline = this.flag('inline');
        this.control.hidden = inline;
        if (inline) this.panel.removeAttribute('popover'); else if (!this.panel.hasAttribute('popover')) this.panel.setAttribute('popover', 'manual');
        this.alphaBar.hidden = !this.flag('alpha');
        this.text.placeholder = this.getAttribute('placeholder') ?? '';
        this.text.disabled = this.inner.disabled = this.button.disabled = this.isDisabled;
        this.eye.hidden = !('EyeDropper' in window);
        const names: [Element, string, string][] = [[this.button, 'Abrir el selector', 'Open picker'], [this.panel, 'Elegir color', 'Choose color'], [this.area, 'Saturación y brillo', 'Saturation and brightness'],
            [this.hue, 'Tono', 'Hue'], [this.alphaBar, 'Transparencia', 'Opacity'], [this.eye, 'Tomar un color de la pantalla', 'Pick a color from the screen'], [this.inner, 'Código del color', 'Color code']];
        for (const [el, es, en] of names) el.setAttribute('aria-label', tr(es, en));
        if (!this.getAttribute('label')) this.text.setAttribute('aria-label', this.getAttribute('aria-label') ?? 'Color'); else this.text.removeAttribute('aria-label');
        this.swatchBox.replaceChildren(...this.swatches.map((color) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'color-swatch';
            b.setAttribute('part', 'swatch');
            b.setAttribute('aria-label', color);
            b.dataset.color = color;
            b.style.setProperty('--color', color);
            b.disabled = this.isDisabled;
            return b;
        }));
        this.paint();
    }

    private paint() {
        const { h, s, v, a } = this.hsv, value = this.value, solid = formatColor(hsvToRgb({ h, s, v, a: 1 }));
        const vars: Record<string, string> = { '--hue': String(h), '--solid': solid };
        for (const [name, text] of Object.entries(vars)) this.panel.style.setProperty(name, text);
        this.button.style.setProperty('--color', this.empty ? 'transparent' : formatColor(hsvToRgb(this.hsv)));
        const dot = (el: Element, x: number, y: number | null, color: string) => {
            const d = el.querySelector<HTMLElement>('.color-dot')!;
            d.style.left = `${x * 100}%`;
            if (y !== null) d.style.top = `${y * 100}%`;
            d.style.setProperty('--at', color);
        };
        dot(this.area, s, 1 - v, solid);
        dot(this.hue, h / 360, null, `hsl(${h} 100% 50%)`);
        dot(this.alphaBar, a, null, solid);
        const now = (el: Element, n: number, max: number, text: string) => { setAttr(el, 'aria-valuemin', 0); setAttr(el, 'aria-valuemax', max); setAttr(el, 'aria-valuenow', Math.round(n)); setAttr(el, 'aria-valuetext', text); };
        now(this.area, s * 100, 100, `${Math.round(s * 100)}%, ${Math.round(v * 100)}%`);
        now(this.hue, h, 360, `${Math.round(h)}°`);
        now(this.alphaBar, a * 100, 100, `${Math.round(a * 100)}%`);
        this.text.value = this.inner.value = value;
        for (const b of this.swatchBox.children) {
            const rgb = parseColor((b as HTMLElement).dataset.color);
            b.setAttribute('aria-pressed', String(!this.empty && !!rgb && formatColor(rgb) === formatColor(hsvToRgb(this.hsv))));
        }
        const missing = this.flag('required') && this.empty, error = this.getAttribute('error');
        this.internals?.setFormValue(this.empty ? null : value);
        if (error !== null) this.internals?.setValidity({ customError: true }, error || ' ', this.text);
        else if (missing) this.internals?.setValidity({ valueMissing: true }, tr('Elige un color', 'Choose a color'), this.text);
        else this.internals?.setValidity({});
        const invalid = this.field.classList.contains('field-invalid') && missing;
        this.field.querySelector('.field-msg')!.textContent = error ?? (invalid ? this.internals?.validationMessage : null) ?? this.getAttribute('helper') ?? '';
    }

    formResetCallback() { this.dirty = false; this.field.classList.remove('field-invalid'); this.update(); }
}

define('fs-color-picker', FsColorPicker);

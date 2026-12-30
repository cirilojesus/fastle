import { arrowKey } from './i18n';
import { FastleElement, applyScheme, css, define, focusRing, commonText, uid } from './utils/base';
import { schemeCss } from './utils/scheme';
import { createComponentSheet } from './utils/styles';
import { setLabel } from './utils/form-field';
import { FormControl, showInvalid } from './utils/form-control';

const radioSheet = createComponentSheet(css`
:host{display:inline-flex;vertical-align:middle;outline:none;border-radius:var(--fs-radius)}
.radio{display:inline-flex;align-items:center;gap:8px;cursor:pointer;color:var(--fs-text);font-size:var(--fs);user-select:none}
:host([aria-disabled="true"]) .radio{opacity:.5;cursor:not-allowed}
.radio-control{--s:22px;width:var(--s);height:var(--s);flex:none;display:inline-flex;align-items:center;justify-content:center;
  border:1px solid var(--fs-field-border,var(--fs-muted-100));border-radius:50%;background:var(--fs-field-bg,var(--fs-surface));
  transition:border-color var(--fs-duration),background-color var(--fs-duration),box-shadow var(--fs-duration)}
.radio-dot{width:50%;height:50%;border-radius:50%;background:var(--c-100);transform:scale(0);transition:transform var(--fs-duration)}
.radio:hover .radio-control{border-color:var(--c-100)}
.radio:active .radio-control{background:var(--c-50)}
:host([aria-checked="true"]) .radio-control{border:2px solid var(--c-100)}
:host([aria-checked="true"]) .radio-dot{transform:none}
:host(:focus-visible) .radio-control{${focusRing}}
@media (prefers-reduced-motion:reduce){.radio-dot,.radio-control{transition:none}}
.radio-text:empty{display:none}
${schemeCss('radio')}
/* <label class="radio"><input type="radio" name="plan"><span class="radio-control"></span>Mensual</label> */
.radio > input{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
.radio > input + .radio-control::before{content:"";width:50%;height:50%;border-radius:50%;background:var(--c-100);transform:scale(0);transition:transform var(--fs-duration)}
.radio > input:checked + .radio-control{border:2px solid var(--c-100)}
.radio > input:checked + .radio-control::before{transform:none}
.radio > input:focus-visible + .radio-control{${focusRing}}
.radio:has(> input:disabled){opacity:.5;cursor:not-allowed}
/* tamaños (círculo de 18, 22, 26 y 30 px; texto de 12, 14, 16 y 18) */
.radio{--fs:14px}
.radio-sm{--fs:12px}
.radio-sm .radio-control{--s:18px}
.radio-lg{--fs:16px}
.radio-lg .radio-control{--s:26px}
.radio-xl{--fs:18px}
.radio-xl .radio-control{--s:30px}
`);

/**
 * Opción de un grupo de radios. Va dentro de un <fs-radio-group>, que lleva el valor,
 * el teclado y el formulario. Suelto también funciona: al pulsarlo se marca y lanza change.
 * @attr value - su valor
 * @attr label - el texto (o ponlo como contenido)
 * @attr checked - marcado al empezar (el estado actual está en la propiedad checked)
 * @attr disabled
 * @attr color-scheme - primary (por defecto) o cualquier color del tema (si no tiene, el del grupo)
 * @attr size - sm, md (por defecto), lg, xl (si no tiene, el del grupo)
 * @slot - el texto
 * @csspart base, control, label
 * @fires change - suelto, al marcarlo (dentro de un grupo, el change lo lanza el grupo)
 * @example <fs-radio value="mensual">Mensual</fs-radio>
 */
export class FsRadio extends FastleElement {
    static upgradeProps = ['checked', 'disabled', 'value'];
    static observedAttributes = ['value', 'label', 'checked', 'disabled', 'color-scheme', 'size'];
    static sheets = [radioSheet];
    static parts = ['base', 'control', 'group', 'label', 'message'];
    private base!: HTMLSpanElement;
    private text!: HTMLSpanElement;
    /** Marcado ahora. El atributo checked es el inicial (como en un <input type="radio">) */
    private _checked = false;
    private checkedDirty = false;

    constructor() {
        super();
        this.addEventListener('click', () => {
            if (this.isDisabled || this.group) return; // en un grupo, lo maneja el grupo
            if (!this.checked) { this.checked = true; this.dispatchEvent(new Event('change', { bubbles: true })); }
        });
        this.addEventListener('keydown', (e) => {
            if (e.key === ' ' && !this.group) { e.preventDefault(); this.click(); }
        });
    }

    protected render() {
        const base = document.createElement('span');
        base.className = 'radio';
        base.setAttribute('part', 'base');
        base.innerHTML = `<span class="radio-control" part="control"><span class="radio-dot"></span></span><span class="radio-text" part="label"></span><slot></slot>`;
        this.shadowRoot!.append(base);
        this.base = base;
        this.text = base.querySelector('.radio-text')!;
    }

    connectedCallback() {
        super.connectedCallback();
        this.setAttribute('role', 'radio');
        if (!this.group && !this.hasAttribute('tabindex')) this.tabIndex = this.isDisabled ? -1 : 0;
        const g = this.group;
        // El grupo puede no estar registrado todavía (se registra después)
        if (g && typeof g.refresh === 'function') g.refresh();
    }

    disconnectedCallback() {
        const g = this.lastGroup;
        this.lastGroup = null;
        if (g && typeof g.refresh === 'function') g.refresh();
    }
    private lastGroup: FsRadioGroup | null = null;

    protected update() {
        const g = this.group;
        const group = g && typeof g.refresh === 'function' ? g : null;
        this.lastGroup = group;
        if (!this.checkedDirty) this._checked = this.hasAttribute('checked');
        this.text.textContent = this.getAttribute('label') ?? '';
        this.setAttribute('aria-checked', String(this.checked));
        const disabled = this.isDisabled || !!group?.isDisabled;
        if (disabled) this.setAttribute('aria-disabled', 'true'); else this.removeAttribute('aria-disabled');
        // Color y tamaño: los suyos, o los del grupo
        applyScheme(this.base, this.getAttribute('color-scheme') ?? group?.getAttribute('color-scheme') ?? null, null);
        const size = this.getAttribute('size') ?? group?.getAttribute('size');
        for (const s of ['sm', 'lg', 'xl']) this.base.classList.toggle(`radio-${s}`, s === size);
    }

    /** El grupo al que pertenece */
    get group(): FsRadioGroup | null { return this.closest('fs-radio-group') as FsRadioGroup | null; }

    /** Marcado (el atributo checked es solo el estado inicial) */
    get checked() { return this.checkedDirty ? this._checked : this.hasAttribute('checked'); }
    set checked(v: boolean) {
        if (this.checkedDirty && this._checked === !!v) return;
        this._checked = !!v;
        this.checkedDirty = true;
        if (this.shadowRoot && this.isConnected) this.refresh();
    }
    get disabled() { return this.flag('disabled'); }
    set disabled(v: boolean) { this.setFlag('disabled', v); }
    get isDisabled() { return this.flag('disabled'); }
    get value() { return this.getAttribute('value') ?? 'on'; }
    set value(v: string) { this.setAttribute('value', v); }

    /** Repinta (lo llama el grupo cuando cambian su color, tamaño o disabled) */
    refresh() { this.ensureRendered(); this.update(); }
}

const radioGroupSheet = createComponentSheet(css`
:host{display:block}
.radio-field{display:flex;flex-direction:column;gap:8px;border:0;margin:0;padding:0;min-width:0}
.radio-label{font-size:14px;font-weight:500;line-height:1.3;color:var(--fs-text)}
.radio-label:empty{display:none}
:where(:host) .field-req{color:var(--fs-danger-100);margin-inline-start:2px}
.radio-items{display:flex;flex-direction:column;align-items:flex-start;gap:10px}
:host([orientation="horizontal"]) .radio-items{flex-direction:row;flex-wrap:wrap;align-items:center;gap:10px 20px}
:host([size="sm"]) .radio-label{font-size:12px}
:host([size="lg"]) .radio-label{font-size:16px}
:host([size="xl"]) .radio-label{font-size:18px}
.radio-msg{font-size:12px;color:var(--fs-text-muted)}
.radio-msg:empty{display:none}
:host([error]) .radio-msg,.radio-invalid .radio-msg{color:var(--fs-danger-100)}
:where(:root) {
    .radio-row { flex-flow: row wrap; gap: 10px 20px; align-items: center; }
    legend.radio-label { padding: 0; margin-bottom: 8px; }
    .radio-field.radio-invalid .radio-msg { color: var(--fs-danger-100); }
}
`);

/**
 * Grupo de radios: elige uno de varios <fs-radio>. Teclado como el nativo (flechas para moverse y elegir,
 * Tab entra y sale del grupo) y funciona dentro de un <form>: envía el valor elegido con su `name`,
 * valida `required` y se limpia con reset.
 * @attr name, value (el elegido), label, helper, error, required, disabled
 * @attr orientation - vertical (por defecto) u horizontal
 * @attr color-scheme, size - para todos los radios (cada uno puede tener el suyo)
 * @slot - los <fs-radio>
 * @csspart label, group, message
 * @fires change - al elegir otro (el valor en group.value)
 * @example
 * <fs-radio-group label="Plan" name="plan" value="mensual">
 *   <fs-radio value="mensual">Mensual</fs-radio>
 *   <fs-radio value="anual">Anual</fs-radio>
 * </fs-radio-group>
 */
export class FsRadioGroup extends FormControl {
    static upgradeProps = ['value', 'disabled'];
    static observedAttributes = ['name', 'value', 'label', 'helper', 'error', 'required', 'disabled', 'orientation', 'color-scheme', 'size'];
    static sheets = [radioGroupSheet];
    static parts = ['base', 'control', 'group', 'label', 'message'];
    private labelEl!: HTMLDivElement;
    private msg!: HTMLDivElement;
    private field!: HTMLDivElement;
    private dirty = false;
    private selected = '';

    constructor() {
        super();
        this.addEventListener('click', (e) => {
            const radio = (e.target as Element).closest?.('fs-radio') as FsRadio | null;
            if (!radio || radio.group !== this || this.isOff(radio)) return;
            radio.focus();
            this.choose(radio);
        });
        this.addEventListener('keydown', (e) => this.onKey(e));
        showInvalid(this, () => this.field, () => this.msg, 'radio-invalid');
    }

    protected render() {
        const id = uid('fs-radio-group');
        const field = document.createElement('div');
        field.className = 'radio-field';
        field.innerHTML = `<div class="radio-label" part="label" id="${id}-label"></div>`
            + `<div class="radio-items" part="group"><slot></slot></div>`
            + `<div class="radio-msg" part="message" id="${id}-msg"></div>`;
        this.shadowRoot!.append(field);
        this.field = field;
        this.labelEl = field.querySelector('.radio-label')!;
        this.msg = field.querySelector('.radio-msg')!;
        field.querySelector('slot')!.addEventListener('slotchange', () => this.refresh());
    }

    connectedCallback() {
        super.connectedCallback();
        this.setAttribute('role', 'radiogroup');
    }

    protected update() {
        if (!this.dirty) this.selected = this.defaultValue();
        const label = this.getAttribute('label') ?? '';
        setLabel(this.labelEl, label, this.flag('required'));
        if (label) this.setAttribute('aria-label', label); else this.removeAttribute('aria-label');
        const error = this.getAttribute('error');
        this.msg.textContent = error ?? this.getAttribute('helper') ?? '';
        if (error === null) this.field.classList.remove('radio-invalid');
        this.setAttribute('aria-invalid', String(error !== null));
        this.setAttribute('aria-required', String(this.flag('required')));
        if (this.getAttribute('orientation') === 'horizontal') this.setAttribute('aria-orientation', 'horizontal');
        else this.removeAttribute('aria-orientation');
        this.syncRadios();
        this.sync();
    }

    /** Los radios de este grupo (no los de un grupo de dentro) */
    get radios(): FsRadio[] {
        return Array.from(this.querySelectorAll('fs-radio')).filter((r) => (r as FsRadio).closest('fs-radio-group') === this) as FsRadio[];
    }

    /** El valor inicial: el atributo value, o el radio que venga con checked */
    private defaultValue() {
        const attr = this.getAttribute('value');
        if (attr !== null) return attr;
        return this.radios.find((r) => r.hasAttribute('checked'))?.value ?? '';
    }

    private isOff(r: FsRadio) { return this.isDisabled || r.disabled; }

    /** Marca el radio del valor, y deja con Tab solo uno (el elegido o el primero que se pueda usar) */
    private syncRadios() {
        const radios = this.radios;
        const on = radios.find((r) => r.value === this.selected && !!this.selected);
        const tabbable = on && !this.isOff(on) ? on : radios.find((r) => !this.isOff(r));
        for (const r of radios) {
            // Aún sin actualizar (p. ej. insertados con innerHTML): al actualizarse avisan al grupo y se sincronizan entonces
            if (typeof r.refresh !== 'function') continue;
            r.checked = r === on;
            r.tabIndex = r === tabbable ? 0 : -1;
            r.refresh();
        }
    }

    private choose(radio: FsRadio) {
        if (radio.value === this.selected) return;
        this.selected = radio.value;
        this.dirty = true;
        this.field.classList.remove('radio-invalid');
        if (!this.hasAttribute('error')) this.msg.textContent = this.getAttribute('helper') ?? '';
        this.syncRadios();
        this.sync();
        this.dispatchEvent(new Event('change', { bubbles: true }));
    }

    /** Flechas: al siguiente / anterior que se pueda usar (da la vuelta) y lo elige; espacio elige el que tiene el foco */
    private onKey(e: KeyboardEvent) {
        const current = (e.target as Element).closest?.('fs-radio') as FsRadio | null;
        if (!current || current.group !== this) return;
        const radios = this.radios.filter((r) => !this.isOff(r));
        if (!radios.length) return;
        let i = radios.indexOf(current);
        switch (arrowKey(e, this)) {
            case 'ArrowDown': case 'ArrowRight': i = (i + 1) % radios.length; break;
            case 'ArrowUp': case 'ArrowLeft': i = (i - 1 + radios.length) % radios.length; break;
            case 'Home': i = 0; break;
            case 'End': i = radios.length - 1; break;
            case ' ': e.preventDefault(); if (!this.isOff(current)) this.choose(current); return;
            default: return;
        }
        e.preventDefault();
        radios[i].focus();
        this.choose(radios[i]);
    }

    /** Valor y validez para el formulario */
    private sync() {
        if (!this.internals) return;
        this.internals.setFormValue(this.selected || null);
        const error = this.getAttribute('error');
        const anchor = this.radios[0];
        if (error !== null) this.internals.setValidity({ customError: true }, error || ' ', anchor);
        else if (this.flag('required') && !this.selected) this.internals.setValidity({ valueMissing: true }, commonText('required'), anchor);
        else this.internals.setValidity({});
    }

    /** Vuelve a leer los radios (al añadir o quitar alguno) */
    refresh() { if (this.isConnected) { this.ensureRendered(); this.update(); } }

    /** El valor del radio elegido ('' si ninguno) */
    get value() { return this.selected; }
    set value(v: string) { this.dirty = true; this.selected = v == null ? '' : String(v); this.refresh(); }


    /** Con Tab entra en el radio elegido */
    focus(options?: FocusOptions) { this.radios.find((r) => r.tabIndex === 0)?.focus(options); }

    formResetCallback() {
        this.dirty = false;
        this.field.classList.remove('radio-invalid');
        this.update();
    }
}

define('fs-radio-group', FsRadioGroup);
define('fs-radio', FsRadio);

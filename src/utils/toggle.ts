import { applyScheme, css, focusRing, commonText } from './base';
import { schemeCss, schemeOf } from './scheme';
import { FormControl } from './form-control';

/** Lo que comparten .switch y .checkbox: la etiqueta, el <input> invisible, los tamaños y los colores */
export const toggleCss = (name: string) => css`
:host{display:inline-flex;vertical-align:middle}
.${name}{position:relative;display:inline-flex;align-items:center;gap:8px;cursor:pointer;color:var(--fs-text);font-size:var(--fs);user-select:none;--fs:14px}
.${name}-sm{--fs:12px}
.${name}-lg{--fs:16px}
.${name}-xl{--fs:18px}
.${name}-start{flex-direction:row-reverse}
.${name}:has(input:disabled){opacity:.5;cursor:not-allowed}
/* Invisible, pero sigue recibiendo el foco y el teclado */
.${name} input{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
.${name} input:focus-visible + *{${focusRing}}
.${name}-text:empty{display:none}
${schemeCss(name)}
`;

/**
 * Base de fs-checkbox y fs-switch: un <input type="checkbox"> real dentro (teclado y accesibilidad nativos),
 * con su valor en el formulario y la validación de required.
 */
export abstract class ToggleElement extends FormControl {
    static delegatesFocus = true;
    static upgradeProps = ['checked', 'disabled'];
    static observedAttributes = ['checked', 'disabled', 'required', 'value', 'name', 'color-scheme', 'size', 'indeterminate', 'variant', 'label-position'];
    static parts = ['base', 'input', 'control', 'text', 'label'];
    static variants = { variant: '', size: '', 'label-position': '' };
    protected native!: HTMLInputElement;
    protected wrap!: HTMLLabelElement;
    /** El estado inicial, para volver a él con reset */
    private defaultChecked: boolean | null = null;

    /** El dibujo que va justo después del <input> (la caja o el riel) */
    protected abstract controlHtml(): string;

    protected render() {
        const wrap = document.createElement('label');
        const name = (this.constructor as typeof ToggleElement).root;
        wrap.className = name;
        wrap.setAttribute('part', 'base');
        wrap.innerHTML = `<input type="checkbox" part="input">${this.controlHtml()}`
            + `<span class="${name}-text" part="text label"><slot></slot></span>`;
        this.shadowRoot!.append(wrap);
        this.wrap = wrap;
        this.native = wrap.querySelector('input')!;
        this.native.addEventListener('change', () => {
            this.checked = this.native.checked;
            this.removeAttribute('indeterminate');
            this.dispatchEvent(new Event('change', { bubbles: true }));
        });
    }

    connectedCallback() {
        super.connectedCallback();
        if (this.defaultChecked === null) this.defaultChecked = this.checked;
    }

    protected update() {
        this.native.checked = this.checked;
        this.native.disabled = this.isDisabled;
        this.native.required = this.flag('required');
        this.native.indeterminate = this.flag('indeterminate');
        applyScheme(this.wrap, schemeOf(this), null);
        this.sync();
    }

    protected sync() {
        if (!this.internals) return;
        this.internals.setFormValue(this.checked ? (this.getAttribute('value') ?? 'on') : null);
        if (this.flag('required') && !this.checked) this.internals.setValidity({ valueMissing: true }, commonText('required'), this.native);
        else this.internals.setValidity({});
    }

    get checked() { return this.flag('checked'); }
    set checked(v: boolean) { this.setFlag('checked', v); }
    get value() { return this.getAttribute('value') ?? 'on'; }
    set value(v: string) { this.setAttribute('value', v); }

    /** Cambia de estado como si se hubiera pulsado (lanza change) */
    toggle() { this.ensureRendered(); this.native.click(); }

    formResetCallback() { this.checked = !!this.defaultChecked; }
}

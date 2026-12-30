import { FastleElement } from './base';

/** Lo que comparten todos los campos de un formulario: name, disabled, la validación y el <fieldset disabled> */
export abstract class FormControl extends FastleElement {
    static formAssociated = true;
    /** Desactivado por el formulario (un <fieldset disabled>) */
    protected formDisabled = false;

    get name() { return this.getAttribute('name') ?? ''; }
    set name(v: string) { this.setAttribute('name', v); }
    get disabled() { return this.flag('disabled'); }
    set disabled(v: boolean) { this.setFlag('disabled', v); }
    /** Desactivado por su atributo o por el formulario (un <fieldset disabled>) */
    get isDisabled() { return this.disabled || this.formDisabled; }

    get validity(): ValidityState | undefined { return this.internals?.validity; }
    get validationMessage(): string { return this.internals?.validationMessage ?? ''; }
    checkValidity(): boolean { return this.internals?.checkValidity() ?? true; }
    reportValidity(): boolean { return this.internals?.reportValidity() ?? true; }

    formDisabledCallback(disabled: boolean) {
        this.formDisabled = disabled;
        if (this.isConnected) { this.ensureRendered(); this.update(); }
    }
}

/** Si el formulario no se envía por este campo, muestra el mensaje del navegador (con el atributo error, manda el tuyo) */
export function showInvalid(control: FormControl, field: () => Element, message: () => Element, className = 'field-invalid') {
    control.addEventListener('invalid', () => {
        if (control.hasAttribute('error')) return;
        field().classList.add(className);
        message().textContent = control.validationMessage;
    });
}

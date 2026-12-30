import { applyScheme, css, define, submitForm, tr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { ICONS, fieldSheet, iconSize, setLabel } from './utils/form-field';
import { setIcon } from './utils/icons';
import { FormControl, showInvalid } from './utils/form-control';

/** Atributos que se pasan tal cual al <input> (o <textarea>) de dentro */
const FORWARD = ['type', 'placeholder', 'required', 'disabled', 'readonly', 'minlength', 'maxlength', 'min', 'max', 'step',
    'pattern', 'autocomplete', 'inputmode', 'autofocus', 'spellcheck', 'rows'];

let uid = 0;

const inputSheet = createComponentSheet(css`
.field-control > input,.field-control > textarea{all:unset;flex:1;min-width:0;align-self:stretch;font:inherit;font-size:var(--fs);color:inherit}
.field-control > input::placeholder,.field-control > textarea::placeholder{color:var(--fs-placeholder,var(--fs-text-subtle))}
.field-control > textarea{height:auto;padding:8px 0;line-height:1.4;white-space:pre-wrap;overflow-wrap:break-word;resize:vertical;align-self:stretch}
.field.input-multi .field-control{align-items:flex-start}
.field.input-multi .field-icon,.field.input-multi .field-clear{margin-top:calc((var(--h) - 22px) / 2 - 1px)}
.field.input-multi .field-icon{margin-top:calc((var(--h) - var(--is)) / 2 - 1px)}
.input-toggle{margin-inline-end:-4px}
:where(:root) {
    .field-icon > .yi { font-size: var(--is); }
    /* Etiqueta flotante: <div class="field field-float">… <input placeholder=" ">. Sube con el foco o si hay texto */
    .field.field-float:has(.field-icon):not(.field-has-end) { --so: calc(var(--is) + 8px); }
    .field.field-float:has(.field-control > :is(input, textarea):is(:focus, :not(:placeholder-shown))) .field-label,
    .field.field-float:has(.field-control > select):not(:has(option[value=""]:checked)) .field-label { top: calc(var(--label-size) * .65); inset-inline-start: calc(var(--pl) - 4px);
        font-size: calc(var(--label-size) * .86); color: var(--fs-text-muted); background: linear-gradient(var(--float-bg, var(--fs-background)) calc(50% + 1px), transparent calc(50% + 1px)); }
    .field.field-float:focus-within .field-label { color: var(--c-100); }
    button.field-clear > .yi, .field-eye > .yi { font-size: 14px; }
    /* Enseñar la contraseña: <button class="field-eye"> al final de field-control */
    .field-eye { all: unset; display: inline-flex; padding: 4px; margin-inline-end: -4px; border-radius: 4px; color: var(--fs-text-subtle); cursor: pointer; }
    .field-eye > .yi { font-size: 16px; }
    .field-eye:focus-visible { outline: 2px solid var(--c-100); }
    /* La equis solo sale si hay algo que borrar */
    .field-control:has(.field-ph) .field-clear, .field-control > :placeholder-shown ~ .field-clear { display: none; }
}
`);

/**
 * Campo de texto con etiqueta, mensaje de ayuda y de error. Funciona dentro de un <form> como un
 * <input> normal: envía su valor con el `name`, valida (required, pattern, minlength…) y se limpia con reset.
 * @attr label, placeholder, value, name, type (text, email, password, number…)
 * @attr helper - texto de ayuda debajo
 * @attr error - mensaje de error: lo muestra en rojo y marca el campo como no válido (el formulario no se envía)
 * @attr variant - outline (por defecto), filled, underlined, rounded, unstyled
 * @attr size - sm, md (por defecto), lg, xl
 * @attr float - etiqueta flotante: hace de placeholder y sube al borde con foco o con texto
 * @attr multiline - varias líneas (un <textarea>); rows: cuántas (3 por defecto)
 * @attr color-scheme - color del borde con foco (primary por defecto)
 * @attr icon, icon-right - iconos de youricons
 * @attr required, disabled, readonly, minlength, maxlength, min, max, step, pattern, autocomplete, inputmode
 * Con type="password" lleva un botón para ver / ocultar la contraseña.
 * @slot start, end - contenido dentro de la caja, a los lados (un botón, un prefijo "€"…)
 * @csspart label, control, input, message, toggle
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires input - con cada tecla
 * @fires change - al confirmar el valor (al salir del campo)
 * @example <fs-input label="Correo" name="email" type="email" required icon="mail"></fs-input>
 */
export class FsInput extends FormControl {
    static delegatesFocus = true;
    static upgradeProps = ['value', 'disabled'];
    static observedAttributes = [...FORWARD, 'label', 'value', 'helper', 'error', 'variant', 'size', 'color-scheme', 'icon', 'icon-right',
        'float', 'multiline'];
    static sheets = [fieldSheet, inputSheet];
    static parts = ['control', 'input', 'label', 'message', 'toggle', 'icon'];
    static root = 'field';
    static variants = { variant: '', size: '', error: true, float: true };
    private input!: HTMLInputElement | HTMLTextAreaElement;
    private labelEl!: HTMLLabelElement;
    private msg!: HTMLDivElement;
    private field!: HTMLDivElement;
    private iconStart!: HTMLSpanElement;
    private iconEnd!: HTMLSpanElement;
    private toggleBtn!: HTMLButtonElement;
    private startSlot!: HTMLSlotElement;
    /** Ya escribió algo: el atributo value deja de mandar (como en un <input> normal) */
    private dirty = false;
    /** Contraseña visible (botón del ojo) */
    private showPassword = false;

    protected render() {
        const id = `fs-input-${++uid}`;
        const root = this.shadowRoot!;
        const field = document.createElement('div');
        field.className = 'field';
        field.innerHTML = `<label class="field-label" part="label" for="${id}"></label>`
            + `<div class="field-control" part="control"><slot name="start"></slot><span class="field-icon s"></span>`
            + `<input id="${id}" part="input" aria-describedby="${id}-msg">`
            + `<button type="button" class="field-clear input-toggle" part="toggle" hidden aria-pressed="false"></button>`
            + `<span class="field-icon e"></span><slot name="end"></slot></div>`
            + `<div class="field-msg" part="message" id="${id}-msg"></div>`;
        root.append(field);
        this.field = field;
        this.input = field.querySelector('input')!;
        this.labelEl = field.querySelector('label')!;
        this.msg = field.querySelector('.field-msg')!;
        this.iconStart = field.querySelector('.field-icon.s')!;
        this.iconEnd = field.querySelector('.field-icon.e')!;
        this.toggleBtn = field.querySelector('.input-toggle')!;
        this.startSlot = field.querySelector('slot[name="start"]')!;
        this.startSlot.addEventListener('slotchange', () => this.syncStart());
        this.listen(this.input);

        this.toggleBtn.addEventListener('click', () => {
            this.showPassword = !this.showPassword;
            this.update();
            this.input.focus();
        });
        showInvalid(this, () => this.field, () => this.msg);
    }

    /** Escucha el <input> (o el <textarea>) de dentro */
    private listen(el: HTMLInputElement | HTMLTextAreaElement) {
        el.addEventListener('input', () => {
            this.dirty = true;
            this.sync();
            // Ya corregido: quita el aviso del navegador y vuelve el texto de ayuda
            if (this.field.classList.contains('field-invalid') && this.input.validity.valid) this.clearInvalid();
        });
        // change no sale del shadow DOM por sí solo: lo repetimos en el elemento
        el.addEventListener('change', () => this.dispatchEvent(new Event('change', { bubbles: true })));
        // Enter envía el formulario, como en un <input> normal (en varias líneas, es un salto de línea)
        el.addEventListener('keydown', (e) => {
            const k = e as KeyboardEvent;
            if (k.key === 'Enter' && !k.isComposing && el.localName === 'input' && this.form) submitForm(this.form);
        });
        el.addEventListener('focus', () => this.raise());
        el.addEventListener('blur', () => this.raise());
    }

    /** Cambia entre <input> y <textarea> (multiline) conservando el valor */
    private swapControl(multi: boolean) {
        if ((this.input.localName === 'textarea') === multi) return;
        const next = document.createElement(multi ? 'textarea' : 'input');
        next.id = this.input.id;
        next.setAttribute('part', 'input');
        next.setAttribute('aria-describedby', this.input.getAttribute('aria-describedby') ?? '');
        next.value = this.input.value;
        this.input.replaceWith(next);
        this.input = next;
        this.listen(next);
    }

    /** La etiqueta flotante sube con foco o con texto */
    private raise() {
        const focused = this.shadowRoot!.activeElement === this.input;
        this.field.classList.toggle('field-raised', focused || this.input.value !== '');
    }

    /** Hay algo a la izquierda (icono o slot start): la etiqueta flotante en reposo empieza después */
    private syncStart() {
        this.field.classList.toggle('field-has-start', !!this.getAttribute('icon') || this.startSlot.assignedNodes().length > 0);
    }

    protected update() {
        const multi = this.hasAttribute('multiline');
        this.swapControl(multi);
        this.field.classList.toggle('input-multi', multi);
        for (const name of FORWARD) {
            let v = this.getAttribute(name);
            if ((multi && name === 'type') || (!multi && name === 'rows')) continue;
            if (name === 'type' && v === 'password' && this.showPassword) v = 'text';
            if (name === 'rows' && multi && v === null) v = '3';
            if (v === null) this.input.removeAttribute(name); else this.input.setAttribute(name, v);
        }
        this.input.disabled = this.isDisabled;
        if (!this.dirty) this.input.value = this.getAttribute('value') ?? '';

        const label = this.getAttribute('label') ?? '';
        setLabel(this.labelEl, label, this.hasAttribute('required'));
        const error = this.getAttribute('error');
        if (error !== null || !this.field.classList.contains('field-invalid')) this.msg.textContent = error ?? this.getAttribute('helper') ?? '';
        this.input.setAttribute('aria-invalid', String(error !== null));

        // Contraseña: botón para verla
        const password = !multi && this.getAttribute('type') === 'password';
        this.toggleBtn.hidden = !password || this.isDisabled;
        if (!password) this.showPassword = false;
        this.toggleBtn.innerHTML = this.showPassword ? ICONS.eyeOff : ICONS.eye;
        this.toggleBtn.setAttribute('aria-pressed', String(this.showPassword));
        this.toggleBtn.setAttribute('aria-label', this.showPassword ? tr('Ocultar contraseña', 'Hide password') : tr('Mostrar contraseña', 'Show password'));

        applyScheme(this.field, this.getAttribute('color-scheme'));
        const size = iconSize(this.getAttribute('size'));
        setIcon(this.iconStart, this.getAttribute('icon'), size);
        setIcon(this.iconEnd, this.getAttribute('icon-right'), size);
        this.syncStart();
        this.raise();
        this.sync();
    }

    private clearInvalid() {
        this.field.classList.remove('field-invalid');
        if (!this.hasAttribute('error')) this.msg.textContent = this.getAttribute('helper') ?? '';
    }

    /** Valor y validez para el formulario */
    private sync() {
        if (!this.internals) return;
        this.internals.setFormValue(this.input.value);
        const error = this.getAttribute('error');
        if (error !== null) this.internals.setValidity({ customError: true }, error || ' ', this.input);
        else if (!this.input.validity.valid) this.internals.setValidity(this.input.validity, this.input.validationMessage, this.input);
        else this.internals.setValidity({});
    }

    get value() { this.ensureRendered(); return this.input.value; }
    set value(v: string) { this.ensureRendered(); this.dirty = true; this.input.value = v ?? ''; this.raise(); this.sync(); }

    select() { this.ensureRendered(); this.input.select(); }

    formResetCallback() {
        this.dirty = false;
        this.input.value = this.getAttribute('value') ?? '';
        this.clearInvalid();
        this.raise();
        this.sync();
    }
}

define('fs-input', FsInput);

import { FastleElement, css, define, resetForm, submitForm } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { RULE_NAMES, isEmptyValue, parseRules, validateValue } from './utils/form-rules';
import type { InputValidation, RuleName } from './utils/form-rules';

export * from './utils/form-rules';

/** Un campo del formulario: un <input>, <select>, <textarea> o un componente con name (fs-input, fs-checkbox, fs-date-picker…) */
type Field = HTMLElement & { name?: string; value?: any; checked?: boolean; disabled?: boolean; type?: string; files?: FileList | null };
type Values = Record<string, any>;
type Errors = Record<string, string>;

export interface FsSubmitDetail { values: Values; formData: FormData | null }
export interface FsInvalidDetail { errors: Errors }

const NATIVE = new Set(['input', 'select', 'textarea']);
const SKIP_TYPES = new Set(['submit', 'button', 'reset', 'image']);
const isCustom = (el: Element) => el.localName.includes('-');
const isNativeInput = (el: Element): el is HTMLInputElement => el.localName === 'input';
/** Casilla (fs-checkbox, fs-switch, <input type=checkbox>): su valor es true / false */
const isCheckLike = (el: Field) => (isNativeInput(el) ? el.type === 'checkbox'
    : isCustom(el) && typeof el.checked === 'boolean' && !/radio/.test(el.localName) && el.getAttribute('type') !== 'radio');
const isRadioLike = (el: Field) => (isNativeInput(el) ? el.type === 'radio' : isCustom(el) && /(^|-)radio$/.test(el.localName));
/** Los componentes de Fastle con atributo error (fs-input, fs-date-picker, fs-select…) pintan el mensaje ellos mismos */
const showsError = (el: Element) => isCustom(el) && ((customElements.get(el.localName) as any)?.observedAttributes ?? []).includes('error');

let uidCounter = 0;

const formSheet = createComponentSheet(css`:host{display:block}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <form class="form">: los avisos salen solos con la validación del navegador, después de tocar cada campo */
    .form { display: grid; gap: 16px; }
    .form-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr)); gap: 16px; }
    .form-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .form .field:has(:user-invalid) .field-control { border-color: var(--fs-danger-100); }
    .form .field:has(:user-invalid) .field-control:focus-within { box-shadow: 0 0 0 3px var(--fs-danger-50); }
    .form-error { display: none; font-size: 12px; color: var(--fs-danger-100); }
    .form .field:has(:user-invalid) .form-error { display: block; }
    .form .field:has(:user-invalid) .field-msg { display: none; }
}
`);

/**
 * Formulario con validación. Envuelve un <form> normal y valida
 * cualquier campo con `name` dentro: nativos (<input>, <select>, <textarea>) y de Fastle (fs-input, fs-checkbox, fs-switch,
 * fs-date-picker…).
 *
 * Reglas, de menos a más prioridad (se suman):
 * 1. Las de HTML del campo: required, type="email" / "url" / "number", minlength, maxlength, min / max (en números), pattern
 * 2. El atributo `rules` del campo: rules="required|email|maxLength:80", "sameAs:password", "fileTypes:png,jpg|maxFileSize:5MB",
 *    "pattern:^[A-Z]{3}$" (pattern al final). Mensajes propios: messages='{"required":"Pon tu nombre"}'
 * 3. La propiedad `rules` de fs-form, por nombre (como el esquema de FormGroupRef): { edad: { integer: true, min: 18, custom: v => … } }
 *
 * Valida al enviar; después, cada campo al cambiar (change) y, si ya tiene error, mientras se escribe. Con el formulario válido
 * lanza `fs-submit` con los valores; si no, `fs-invalid` con los errores y pone el foco en el primero.
 * El error se ve en el propio campo si es de Fastle (atributo error) o, en los nativos, en un mensaje debajo
 * (pon tú un elemento con data-error-for="nombre" para elegir dónde).
 *
 * Valores: texto en los campos de texto; true / false en una casilla suelta; lista de valores si varias casillas comparten name
 * o en <select multiple>; el valor del elegido en radios; File / File[] en archivos; en fs-date-picker su `value` ("AAAA-MM-DD"…).
 *
 * @attr validate-on - cuándo valida cada campo: change (por defecto), input (con cada tecla), blur, submit (solo al enviar)
 * @attr native-submit - con el formulario válido, deja que el navegador lo envíe (action / method); por defecto no se envía
 * @attr native-validation - deja la validación del navegador (por defecto fs-form pone novalidate en el <form>)
 * @slot - el <form> con los campos (o los campos sueltos: entonces los botones type="submit" y Enter también envían)
 * @fires fs-submit - formulario válido. detail: { values, formData }. preventDefault() evita el envío con native-submit
 * @fires fs-invalid - hay errores. detail: { errors: { campo: mensaje } }
 * @example
 * <fs-form id="alta">
 *   <form>
 *     <fs-input label="Correo" name="email" rules="required|email"></fs-input>
 *     <fs-input label="Contraseña" name="password" type="password" rules="required|minLength:8"></fs-input>
 *     <fs-input label="Repite la contraseña" name="password2" type="password" rules="required|sameAs:password"></fs-input>
 *     <fs-button type="submit">Crear cuenta</fs-button>
 *   </form>
 * </fs-form>
 * <script>alta.addEventListener('fs-submit', e => api.crear(e.detail.values))</script>
 */
export class FsForm extends FastleElement {
    static observedAttributes = ['validate-on', 'native-submit', 'native-validation'];
    static sheets = [formSheet];

    private _rules: Record<string, InputValidation | undefined> = {};
    private errorsMap: Errors = {};
    /** Campos a los que fs-form les puso el atributo error (para no quitar uno que pusiste tú) */
    private ownErrors = new WeakSet<Element>();
    private initValues: Values | null = null;
    private formEl: HTMLFormElement | null = null;
    private watchers = new Set<() => void>();

    constructor() {
        super();
        this.addEventListener('input', (e) => this.onInput(e));
        this.addEventListener('change', (e) => this.onChange(e));
        this.addEventListener('focusout', (e) => this.onBlur(e));
        this.addEventListener('click', (e) => this.onClick(e));
        this.addEventListener('keydown', (e) => this.onKeydown(e));
    }

    protected render() {
        const slot = document.createElement('slot');
        slot.addEventListener('slotchange', () => { this.attachForm(); this.snapshot(); });
        this.shadowRoot!.append(slot);
    }

    connectedCallback() {
        super.connectedCallback();
        this.attachForm();
        // Los valores iniciales: ya, y otra vez cuando terminen de llegar los campos (el parser los añade después)
        this.snapshot();
        queueMicrotask(() => this.snapshot());
    }

    /** Guarda el valor inicial de los campos que aún no lo tienen */
    private snapshot() {
        const init = (this.initValues ??= {});
        for (const [name, els] of this.groups()) if (!(name in init)) init[name] = this.readValue(els);
    }

    disconnectedCallback() {
        this.detachForm();
    }

    protected update() {
        if (this.formEl) this.formEl.noValidate = !this.hasAttribute('native-validation');
    }

    /* ================= El <form> ================= */

    private onSubmitEvent = (e: Event) => {
        if (e.defaultPrevented) return;
        const ok = this.runSubmit();
        if (!ok || !this.hasAttribute('native-submit') || this.lastSubmitPrevented) e.preventDefault();
    };
    private onResetEvent = () => {
        // Después de que los campos vuelvan a su valor
        setTimeout(() => this.clearErrors());
    };
    private lastSubmitPrevented = false;

    /** El <form> de dentro (o el que envuelve a fs-form) */
    private attachForm() {
        const form = this.querySelector('form') ?? this.closest('form');
        if (form === this.formEl) return;
        this.detachForm();
        this.formEl = form;
        if (!form) return;
        form.addEventListener('submit', this.onSubmitEvent);
        form.addEventListener('reset', this.onResetEvent);
        form.noValidate = !this.hasAttribute('native-validation');
    }
    private detachForm() {
        this.formEl?.removeEventListener('submit', this.onSubmitEvent);
        this.formEl?.removeEventListener('reset', this.onResetEvent);
        this.formEl = null;
    }

    /** El <form> con el que trabaja (null si los campos van sueltos) */
    get formElement(): HTMLFormElement | null { return this.formEl; }

    /* ================= Campos ================= */

    /** Los campos con name, agrupados por name (radios y casillas con el mismo name van juntos) */
    private groups(): Map<string, Field[]> {
        const map = new Map<string, Field[]>();
        const all = this.querySelectorAll<Field>('[name]');
        for (const el of all) {
            const tag = el.localName;
            if (!NATIVE.has(tag) && !isCustom(el)) continue;
            if (isCustom(el) && /button|form$/.test(tag)) continue;
            if (isNativeInput(el) && (SKIP_TYPES.has(el.type) || el.type === 'hidden')) continue;
            // Un campo dentro de otro con name (las opciones de un grupo): cuenta el grupo
            const parent = el.parentElement?.closest('[name]');
            if (parent && parent !== this && this.contains(parent) && isCustom(parent)) continue;
            const name = el.getAttribute('name')!;
            if (!name) continue;
            if (!map.has(name)) map.set(name, []);
            map.get(name)!.push(el);
        }
        return map;
    }
    private group(name: string): Field[] { return this.groups().get(name) ?? []; }

    /** Los campos de un nombre (o todos) */
    fields(name?: string): HTMLElement[] { return name ? this.group(name) : [...this.groups().values()].flat(); }

    private readValue(els: Field[]): any {
        const el = els[0];
        if (!el) return undefined;
        if (isRadioLike(el)) return els.find(r => r.checked || r.hasAttribute('checked') && r.checked === undefined)?.value ?? '';
        if (isCheckLike(el)) {
            if (els.length > 1) return els.filter(c => c.checked).map(c => c.value ?? c.getAttribute('value') ?? 'on');
            return !!el.checked;
        }
        if (el.localName === 'select' && (el as unknown as HTMLSelectElement).multiple) {
            return [...(el as unknown as HTMLSelectElement).selectedOptions].map(o => o.value);
        }
        if (isNativeInput(el) && el.type === 'file') {
            const files = [...(el.files ?? [])];
            return el.multiple ? files : (files[0] ?? null);
        }
        // Componente aún sin registrar: su atributo value
        return el.value !== undefined ? el.value : (el.getAttribute('value') ?? '');
    }

    private writeValue(els: Field[], v: any) {
        const el = els[0];
        if (!el) return;
        if (isRadioLike(el)) { for (const r of els) r.checked = String(r.value) === String(v ?? ''); return; }
        if (isCheckLike(el)) {
            if (els.length > 1) {
                const list = (Array.isArray(v) ? v : [v]).map(String);
                for (const c of els) c.checked = list.includes(String(c.value ?? c.getAttribute('value') ?? 'on'));
            } else el.checked = !!v;
            return;
        }
        if (el.localName === 'select' && (el as unknown as HTMLSelectElement).multiple) {
            const list = (Array.isArray(v) ? v : [v]).map(String);
            for (const o of (el as unknown as HTMLSelectElement).options) o.selected = list.includes(o.value);
            return;
        }
        if (isNativeInput(el) && el.type === 'file') { if (v == null || v === '') el.value = ''; return; }
        el.value = v ?? '';
    }

    private readValues(): Values {
        const out: Values = {};
        for (const [name, els] of this.groups()) out[name] = this.readValue(els);
        return out;
    }

    private isFieldDisabled(els: Field[]) {
        return els.every(el => el.disabled === true || el.hasAttribute('disabled') || !!el.closest('fieldset[disabled]'));
    }

    /** Las reglas de un campo: las de HTML, las del atributo rules y las de la propiedad rules */
    rulesFor(name: string): InputValidation | undefined {
        const els = this.group(name);
        const el = els[0];
        const r: InputValidation = {};
        if (el) {
            const attr = (a: string) => els.map(e => e.getAttribute(a)).find(v => v !== null) ?? null;
            if (els.some(e => e.hasAttribute('required'))) r.required = true;
            const type = (el.getAttribute('type') ?? '').toLowerCase();
            if (type === 'email') r.email = true;
            if (type === 'url') r.url = true;
            if (type === 'number' || type === 'range') {
                r.number = true;
                const min = attr('min'), max = attr('max');
                if (min !== null && min !== '' && !isNaN(+min)) r.min = +min;
                if (max !== null && max !== '' && !isNaN(+max)) r.max = +max;
            }
            const minL = attr('minlength'), maxL = attr('maxlength'), pattern = attr('pattern');
            if (minL !== null && !isNaN(+minL)) r.minLength = +minL;
            if (maxL !== null && !isNaN(+maxL)) r.maxLength = +maxL;
            if (pattern) { try { r.pattern = new RegExp(`^(?:${pattern})$`, 'v'); } catch { try { r.pattern = new RegExp(`^(?:${pattern})$`); } catch { /* inválido */ } } }
            Object.assign(r, parseRules(attr('rules')));
            const msgs = attr('messages');
            if (msgs) { try { r.messages = { ...r.messages, ...JSON.parse(msgs) }; } catch { /* JSON inválido */ } }
        }
        const js = this._rules[name];
        if (js) Object.assign(r, js, { messages: { ...r.messages, ...js.messages } });
        if (r.messages && !Object.keys(r.messages).length) delete r.messages;
        return Object.keys(r).length ? r : undefined;
    }

    /* ================= Reglas ================= */

    /** Reglas por nombre de campo: { email: { required: true, email: true } } */
    get rules(): Record<string, InputValidation | undefined> { return this._rules; }
    set rules(v: Record<string, InputValidation | undefined>) { this._rules = { ...(v ?? {}) }; }

    /** Cambia las reglas de un campo (las de la propiedad rules) y lo revalida si ya se había tocado */
    setValidation(name: string, rules?: InputValidation) {
        this._rules[name] = rules;
        if (this.touched(name)) this.validateField(name); else if (!rules) this.showError(name, '');
    }
    /** Añade reglas a las que ya tiene (hacerlo obligatorio según otro campo) */
    addValidation(name: string, rules: InputValidation) {
        this.setValidation(name, { ...this._rules[name], ...rules });
    }
    /** Quita reglas de la propiedad rules (['required', 'min']) o todas si no se indican */
    removeValidation(name: string, rules?: (RuleName | 'custom' | 'messages')[]) {
        if (!rules) return this.setValidation(name, undefined);
        const next = { ...this._rules[name] };
        rules.forEach(r => delete next[r]);
        this.setValidation(name, Object.keys(next).length ? next : undefined);
    }

    /* ================= Valores ================= */

    /** Todos los valores: { nombre: valor } */
    get values(): Values { return this.readValues(); }
    getValues(): Values { return this.readValues(); }
    getValue(name: string): any { return this.readValue(this.group(name)); }

    /** Cambia el valor de un campo y lo valida */
    setValue(name: string, value: any, validate = true) {
        const els = this.group(name);
        if (!els.length) return;
        this.snapshot();
        this.writeValue(els, value);
        if (validate) { this.validateField(name); this.revalidateDependents(name); }
        this.notify();
    }
    /** Varios valores a la vez (solo los campos que existen). Sin validar, salvo que se pida */
    setValues(values: Values, validate = false) {
        const groups = this.groups();
        this.snapshot();
        for (const [name, v] of Object.entries(values ?? {})) {
            const els = groups.get(name);
            if (!els) continue;
            this.writeValue(els, v);
            if (validate) this.validateField(name);
        }
        this.notify();
    }

    /** Los valores con los que empezó (o los de setInitValues) */
    get initialValues(): Values { this.snapshot(); return { ...this.initValues }; }
    /** Cambia los valores iniciales (los de reset e isDirty) y, si se pide, los pone en los campos */
    setInitValues(values: Values, setFields = true) {
        this.snapshot();
        Object.assign(this.initValues!, values);
        if (setFields) this.setValues(values);
    }
    /** ¿Ha cambiado respecto al valor inicial? Un campo, o cualquiera */
    isDirty(name?: string): boolean {
        const init = this.initialValues, now = this.readValues();
        const changed = (k: string) => JSON.stringify(now[k] ?? null) !== JSON.stringify(init[k] ?? null);
        return name != null ? changed(name) : Object.keys(now).some(changed);
    }
    /** Solo los campos que han cambiado (para un PATCH) */
    getDirtyValues(): Values {
        const now = this.readValues();
        return Object.fromEntries(Object.keys(now).filter(k => this.isDirty(k)).map(k => [k, now[k]]));
    }

    /* ================= Validación ================= */

    /** Mensaje de error de un campo según sus reglas (sin pintarlo). "" si es válido o está deshabilitado */
    errorFor(name: string, values: Values = this.readValues()): string {
        const els = this.group(name);
        if (!els.length || this.isFieldDisabled(els)) return '';
        const msg = validateValue(values[name], this.rulesFor(name), values);
        if (msg) return msg;
        // Lo que el propio campo sabe que está mal (límites de fs-date-picker, type="date" nativo…), sin contar nuestro error
        for (const el of els as any[]) {
            const v = el.validity as ValidityState | undefined;
            if (!v || v.valid || v.customError || v.valueMissing || v.patternMismatch || v.tooShort || v.tooLong || v.typeMismatch) continue;
            if (el.validationMessage) return el.validationMessage;
        }
        return '';
    }

    /** Valida un campo y muestra (o quita) su error. Devuelve el mensaje ("" si es válido) */
    validateField(name: string): string {
        // Quita antes nuestro error: si no, la validez del campo seguiría marcada por él
        this.showError(name, '', true);
        const msg = this.errorFor(name);
        this.showError(name, msg);
        return msg;
    }

    /** Valida todos los campos (salvo los deshabilitados) y muestra sus errores. true si todo es válido */
    validate(): boolean {
        let ok = true;
        for (const name of this.groups().keys()) if (this.validateField(name)) ok = false;
        return ok;
    }

    /** ¿Hay algún campo inválido? Sin mostrar errores (para desactivar el botón de enviar) */
    isInvalid(): boolean {
        const values = this.readValues();
        return [...this.groups().keys()].some(name => !!validateValue(values[name], this.isFieldDisabled(this.group(name)) ? undefined : this.rulesFor(name), values));
    }

    /**
     * Valida y envía: lanza fs-submit (válido) o fs-invalid. Con un <form>, lo envía como el botón submit.
     * Acepta también onValid (con los valores) y onInvalid (con los errores).
     * Devuelve si era válido.
     * @example form.submit(values => api.guardar(values), errors => console.log(errors))
     */
    submit(onValid?: (values: Values) => any, onInvalid?: (errors: Errors) => any): boolean {
        let ok: boolean;
        if (this.formEl) {
            submitForm(this.formEl);
            ok = !Object.keys(this.errorsMap).length;
        } else ok = this.runSubmit();
        if (ok) onValid?.(this.readValues()); else onInvalid?.(this.getErrors());
        return ok;
    }

    private runSubmit(): boolean {
        const ok = this.validate();
        this.lastSubmitPrevented = false;
        if (!ok) {
            this.emit('fs-invalid', { errors: this.getErrors() } satisfies FsInvalidDetail);
            this.focusFirstError();
            return false;
        }
        let formData: FormData | null = null;
        try { formData = this.formEl ? new FormData(this.formEl) : null; } catch { formData = null; }
        this.lastSubmitPrevented = !this.emit('fs-submit', { values: this.readValues(), formData } satisfies FsSubmitDetail);
        return true;
    }

    private focusFirstError() {
        for (const [name, els] of this.groups()) {
            if (!this.errorsMap[name]) continue;
            const el = els[0];
            try { el.focus(); } catch { /* sin foco */ }
            return;
        }
    }

    /* ================= Errores ================= */

    /** Errores visibles ahora: { campo: mensaje } */
    get errors(): Errors { return { ...this.errorsMap }; }
    getErrors(): Errors { return { ...this.errorsMap }; }
    /** Pone un error a mano (uno del servidor: "ese correo ya existe") */
    setError(name: string, message: string) { this.showError(name, message); }
    /** Varios errores a la vez: { email: 'Ya existe', usuario: 'No disponible' } */
    setErrors(errors: Errors) { for (const [k, m] of Object.entries(errors ?? {})) this.showError(k, m); }
    /** Quita los errores de unos campos, o de todos */
    clearErrors(names?: string[]) {
        for (const name of names ?? [...new Set([...Object.keys(this.errorsMap), ...this.groups().keys()])]) this.showError(name, '');
    }

    /** Pinta el error en el campo (atributo error) o en su mensaje debajo */
    private showError(name: string, message: string, silent = false) {
        const els = this.group(name);
        if (message) this.errorsMap[name] = message; else delete this.errorsMap[name];
        if (!els.length) return;
        const target = els.find(showsError);
        if (target) {
            if (message) { target.setAttribute('error', message); this.ownErrors.add(target); }
            else if (this.ownErrors.has(target)) { target.removeAttribute('error'); this.ownErrors.delete(target); }
            return;
        }
        if (silent) return;
        let box = this.querySelector<HTMLElement>(`[data-error-for="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(name) : name.replace(/"/g, '\\"')}"]`);
        if (!box && message) box = this.createMessage(els, name);
        if (box) {
            box.textContent = message;
            box.hidden = !message;
            if (!box.id) box.id = `fs-form-err-${++uidCounter}`;
        }
        for (const el of els) {
            if (message) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
            if (box && !isCustom(el)) {
                const ids = new Set((el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean));
                if (message) ids.add(box.id); else ids.delete(box.id);
                if (ids.size) el.setAttribute('aria-describedby', [...ids].join(' ')); else el.removeAttribute('aria-describedby');
            }
        }
    }

    /** Crea el mensaje debajo del campo (o de su <label>, o al final de su <fieldset> si es un grupo) */
    private createMessage(els: Field[], name: string): HTMLElement {
        const box = document.createElement('div');
        box.className = 'fs-form-error';
        box.dataset.errorFor = name;
        box.style.cssText = 'color:var(--fs-danger-100);font-size:12px;margin-top:4px;font-family:var(--fs-font)';
        const last = els[els.length - 1];
        const fieldset = els.length > 1 ? last.closest('fieldset') : null;
        if (fieldset && this.contains(fieldset) && els.every(e => fieldset.contains(e))) fieldset.append(box);
        else {
            const label = last.parentElement?.closest('label');
            const anchor = label && this.contains(label) ? label : last;
            anchor.after(box);
        }
        return box;
    }

    /* ================= Reiniciar ================= */

    /** Vuelve a los valores iniciales (o a estos) y quita los errores */
    reset(values?: Values) {
        if (this.formEl) resetForm(this.formEl);
        else this.setValues(this.initialValues);
        if (values) this.setValues(values);
        this.clearErrors();
        this.notify();
    }
    /** Vuelve un campo a su valor inicial y le quita el error */
    resetField(name: string) {
        this.setValue(name, this.initialValues[name], false);
        this.showError(name, '');
    }

    /* ================= Otros nombres ================= */

    /** = setValue(name, value): cambia el valor de un campo y lo valida */
    setControlValue(name: string, value: any, validate = true) { this.setValue(name, value, validate); }
    /** = validateField(name) */
    validateControl(name: string): string { return this.validateField(name); }
    /** = resetField(name) */
    resetControl(name: string) { this.resetField(name); }
    /** = setInitValues(values, setFields) */
    setInitValue(values: Values, setFields = true) { this.setInitValues(values, setFields); }
    /** ¿Hay algún campo con ese name? */
    hasControl(name: string): boolean { return this.group(name).length > 0; }

    /* ================= Habilitar / deshabilitar ================= */

    /** Deshabilita un campo: no se puede editar y validate() lo ignora (su valor se mantiene en values) */
    disable(name: string) { for (const el of this.group(name)) el.toggleAttribute('disabled', true); this.showError(name, ''); }
    enable(name: string) { for (const el of this.group(name)) el.toggleAttribute('disabled', false); }
    isDisabled(name: string) { const els = this.group(name); return !!els.length && this.isFieldDisabled(els); }

    /* ================= Escuchar cambios ================= */

    /**
     * Llama a `listener` con los valores cada vez que cambia un valor (o el de ese campo). Devuelve la función para dejar de escuchar
     * @example const stop = form.watch(v => guardarBorrador(v));
     */
    watch(listener: (values: Values) => void, name?: string): () => void {
        const read = () => JSON.stringify(name != null ? this.getValue(name) : this.readValues());
        let last = read();
        const fn = () => {
            const now = read();
            if (now === last) return;
            last = now;
            listener(this.readValues());
        };
        this.watchers.add(fn);
        return () => { this.watchers.delete(fn); };
    }
    private notify() { this.watchers.forEach(fn => fn()); }

    /* ================= Eventos de los campos ================= */

    private nameOf(e: Event): string | null {
        const t = e.target as HTMLElement | null;
        if (!t || t === this) return null;
        const el = t.hasAttribute?.('name') ? t : t.closest?.('[name]');
        return el && this.contains(el) ? el.getAttribute('name') : null;
    }
    private get mode() { return this.getAttribute('validate-on') ?? 'change'; }
    /** ¿Ya lo tocó? (tiene error o algún valor): para revalidar sin mostrar errores en campos vírgenes */
    private touched(name: string) { return !!this.errorsMap[name] || !isEmptyValue(this.getValue(name)) && this.getValue(name) !== false; }

    /** Los campos con sameAs de este (confirmar contraseña) se revalidan si ya se habían tocado */
    private revalidateDependents(name: string) {
        for (const other of this.groups().keys()) {
            if (other !== name && this.rulesFor(other)?.sameAs === name && this.touched(other)) this.validateField(other);
        }
    }

    private onInput(e: Event) {
        const name = this.nameOf(e);
        if (!name) return;
        const mode = this.mode;
        if (mode === 'input' || (mode !== 'submit' && this.errorsMap[name])) { this.validateField(name); this.revalidateDependents(name); }
        this.notify();
    }
    private onChange(e: Event) {
        const name = this.nameOf(e);
        if (!name) return;
        const mode = this.mode;
        if (mode === 'change' || mode === 'input' || (mode === 'blur' && this.errorsMap[name])) { this.validateField(name); this.revalidateDependents(name); }
        else if (mode === 'submit' && this.errorsMap[name]) this.validateField(name);
        this.notify();
    }
    private onBlur(e: Event) {
        if (this.mode !== 'blur') return;
        const name = this.nameOf(e);
        // Al salir del campo (no al moverse dentro de él, por ejemplo al calendario de fs-date-picker)
        const to = (e as FocusEvent).relatedTarget as Node | null;
        const els = name ? this.group(name) : [];
        if (!name || (to && els.some(el => el.contains(to)))) return;
        this.validateField(name);
        this.revalidateDependents(name);
    }

    /* ---- Sin <form>: los botones submit / reset y Enter ---- */

    private onClick(e: Event) {
        if (this.formEl) return;
        const b = (e.target as HTMLElement).closest?.('[type="submit"], [type="reset"]');
        if (!b || !this.contains(b) || b.hasAttribute('disabled')) return;
        if (b.getAttribute('type') === 'reset') this.reset(); else this.runSubmit();
    }
    private onKeydown(e: KeyboardEvent) {
        if (this.formEl || e.key !== 'Enter' || e.isComposing) return;
        const t = e.target as HTMLElement;
        const textual = (t.localName === 'input' && !['checkbox', 'radio', 'file', 'button', 'submit', 'reset'].includes((t as HTMLInputElement).type))
            || t.localName === 'fs-input';
        if (!textual) return;
        e.preventDefault();
        this.runSubmit();
    }
}

/** Los nombres de todas las reglas */
export const FORM_RULES = RULE_NAMES;

define('fs-form', FsForm);

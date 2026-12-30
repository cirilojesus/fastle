import { customText, tr } from '../i18n';
export { isSpanish, tr } from '../i18n';
import { schemeVars } from './scheme';
import { applyPartStyle, partAttributes } from './parts';
import { baseSheet } from './styles';
import { applyVariants, type Variants } from './variants';

/** Para leer el CSS como CSS en el editor; no transforma nada */
export const css = (s: TemplateStringsArray, ...v: unknown[]) => String.raw({ raw: s }, ...v);

/** El anillo de foco de la librería (el mismo en campos, botones, casillas…): usa el color --c-100 del componente */
export const focusRing = 'box-shadow:0 0 0 var(--fs-focus-width,3px) var(--fs-focus,color-mix(in srgb,var(--c-100) 25%,transparent))';

/** En un servidor (Next.js, Nuxt…) no hay HTMLElement: importar la librería allí no hace nada, pero no falla */
export const BaseElement = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

/**
 * Base de todos los componentes: shadow DOM, estilos compartidos, tema y ciclo de vida.
 * Cada componente define render() (crea su DOM una vez) y update() (lo sincroniza con los atributos).
 */
export abstract class FastleElement extends BaseElement {
    /** Las hojas del componente (createComponentSheet) */
    static sheets: CSSStyleSheet[] = [];
    /** Partes internas (part="…") que se pueden cambiar con _parte="color: red" */
    static parts: string[] = [];
    /** Clase del elemento principal y atributos que se convierten en clases suyas (ver variants.ts) */
    static root = '';
    static variants: Variants = {};
    static delegatesFocus = false;
    /** Propiedades que se pudieron asignar antes de que el elemento se registrara (se vuelven a aplicar) */
    static upgradeProps: string[] = [];

    protected internals?: ElementInternals;
    private rendered = false;
    /** Valores de upgradeProps puestos antes de registrar el elemento (los campos de la clase los pisarían al construirlo) */
    private preUpgrade = new Map<string, unknown>();

    constructor() {
        super();
        const ctor = this.constructor as typeof FastleElement;
        for (const prop of ctor.upgradeProps) {
            if (Object.prototype.hasOwnProperty.call(this, prop)) {
                this.preUpgrade.set(prop, (this as any)[prop]);
                delete (this as any)[prop];
            }
        }
        const root = this.attachShadow({ mode: 'open', delegatesFocus: ctor.delegatesFocus });
        root.adoptedStyleSheets = [baseSheet, ...ctor.sheets];
        if ((ctor as any).formAssociated && typeof (this as any).attachInternals === 'function') {
            try { this.internals = this.attachInternals(); } catch { /* sin soporte: el componente funciona, sin formulario */ }
        }
    }

    protected abstract render(): void;
    protected update(): void { }

    /** Crea el DOM interno la primera vez que hace falta */
    protected ensureRendered(): void {
        if (this.rendered) return;
        this.rendered = true;
        this.render();
    }

    connectedCallback(): void {
        this.ensureRendered();
        for (const [prop, value] of this.preUpgrade) (this as any)[prop] = value;
        this.preUpgrade.clear();
        for (const prop of (this.constructor as typeof FastleElement).upgradeProps) {
            if (Object.prototype.hasOwnProperty.call(this, prop) && Object.getOwnPropertyDescriptor(this, prop)?.get === undefined && this.hasAccessor(prop)) {
                const value = (this as any)[prop];
                delete (this as any)[prop];
                (this as any)[prop] = value;
            }
        }
        this.refreshAll();
    }

    /** ¿La clase define prop como getter/setter? (entonces una propiedad propia con ese nombre lo estaría tapando) */
    private hasAccessor(prop: string): boolean {
        for (let p = Object.getPrototypeOf(this); p && p !== HTMLElement.prototype; p = Object.getPrototypeOf(p)) {
            const d = Object.getOwnPropertyDescriptor(p, prop);
            if (d) return !!d.set;
        }
        return false;
    }

    attributeChangedCallback(name: string): void {
        this.ensureRendered();
        if (name.startsWith('_')) {
            applyPartStyle(this, name);
            this.watchParts();
            return;
        }
        this.refreshAll();
    }

    private refreshAll(): void {
        this.update();
        const { root, variants } = this.constructor as typeof FastleElement;
        const element = root && this.shadowRoot!.querySelector(`.${root}`);
        if (element) applyVariants(this, element, root, variants);
    }

    /** Ha cambiado el idioma o la dirección: vuelve a poner los textos */
    refreshTexts(): void { if (this.rendered && this.isConnected) this.refreshAll(); }

    private partsObserver?: MutationObserver;
    /** Con algún _parte puesto: si el componente crea elementos nuevos por dentro, también reciben su estilo */
    private watchParts(): void {
        if (this.partsObserver) return;
        this.partsObserver = new MutationObserver(() => {
            for (const name of this.getAttributeNames()) if (name.startsWith('_')) applyPartStyle(this, name);
        });
        this.partsObserver.observe(this.shadowRoot!, { childList: true, subtree: true });
    }

    /** Formulario al que pertenece (si el navegador soporta componentes de formulario) */
    get form(): HTMLFormElement | null { return this.internals?.form ?? null; }

    protected flag(name: string): boolean { return this.hasAttribute(name); }
    protected setFlag(name: string, on: boolean): void { this.toggleAttribute(name, !!on); }

    /** Lanza un evento que sale del shadow DOM y sube por la página */
    protected emit(type: string, detail?: unknown): boolean {
        return this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, cancelable: true, detail }));
    }
}

/**
 * Envía / limpia un formulario con los métodos originales: un control con id="reset" o name="submit"
 * dentro del form tapa form.reset y form.requestSubmit, y llamarlos fallaría.
 */
export const submitForm = (form: HTMLFormElement) => HTMLFormElement.prototype.requestSubmit.call(form);
export const resetForm = (form: HTMLFormElement) => HTMLFormElement.prototype.reset.call(form);

/**
 * Pone en `el` los colores de colorScheme (--c-50, --c-100, --c-200, --c-on y --c-fg).
 * Con fallback null y sin scheme no pone nada: valen los de la clase del componente (schemeCss)
 */
export function applyScheme(el: HTMLElement, scheme: string | null, fallback: string | null = 'primary'): void {
    const name = scheme || fallback;
    const vars = schemeVars(name || 'primary');
    for (const [key, value] of Object.entries(vars)) {
        if (name) el.style.setProperty(key, value); else el.style.removeProperty(key);
    }
}

/**
 * Valor de una propiedad booleana que puede llegar de un framework o de un atributo:
 * true, "" (atributo vacío), "true" o cualquier texto salvo "false" → true; false, null, undefined, 0, "false" → false.
 */
export const toBool = (v: unknown): boolean => v === '' || (!!v && v !== 'false');

/** Pon o quita un atributo desde un setter: null/undefined lo quita; el resto se guarda como texto */
export function setAttr(el: Element, name: string, v: unknown): void {
    if (v === null || v === undefined) el.removeAttribute(name);
    else el.setAttribute(name, typeof v === 'object' ? JSON.stringify(v) : String(v));
}

/** Texto JSON de un atributo o propiedad → valor (los frameworks pueden pasar texto a una propiedad que espera un array) */
export function parseJson<T>(v: unknown, fallback: T): T {
    if (typeof v !== 'string') return (v ?? fallback) as T;
    const t = v.trim();
    if (!t) return fallback;
    try { return JSON.parse(t) as T; } catch { return fallback; }
}

/** Registra el elemento si no está ya (importar dos veces no rompe) */
export function define(tag: string, ctor: CustomElementConstructor): void {
    if (typeof customElements === 'undefined' || customElements.get(tag)) return;
    const { observedAttributes = [], parts = [] } = ctor as unknown as { observedAttributes?: string[]; parts?: string[] };
    // _box es siempre el elemento principal
    const all = [...new Set([...observedAttributes, ...partAttributes('box', ...parts)])];
    Object.defineProperty(ctor, 'observedAttributes', { value: all, configurable: true });
    customElements.define(tag, ctor);
}

/** Textos comunes */
export function commonText(key: 'loading' | 'required'): string {
    return key === 'loading' ? tr('Cargando', 'Loading') : customText('required') ?? tr('Este campo es obligatorio', 'This field is required');
}

let uidCounter = 0;
/** Id único para enlazar etiquetas y aria-* dentro del shadow DOM */
export const uid = (prefix = 'fs') => `${prefix}-${++uidCounter}`;

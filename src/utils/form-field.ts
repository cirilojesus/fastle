import { FastleElement, applyScheme, commonText, css, define, focusRing, tr } from './base';
import { FormControl, showInvalid } from './form-control';
import { schemeCss } from './scheme';
import { createComponentSheet } from './styles';
import { iconSvg, setIcon } from './icons';
import { autoUpdate, position, supportsPopover, type Placement } from './floating';

/**
 * Piezas comunes de los campos de formulario con lista (fs-select, fs-search-input):
 * el mismo aspecto de caja que fs-input, el panel flotante, las opciones y los iconos esenciales.
 */

/**
 * Caja, etiqueta, ayuda y error: los de fs-input (y fs-select, fs-search-input):
 * - Tamaños sm, md (por defecto), lg, xl: texto y etiqueta de 12, 14, 16 y 18 px (el alto sigue al de fs-button)
 * - Variantes outline (por defecto), filled, underlined, rounded y unstyled
 * - Borde --fs-border (light.100); con foco, del color (--c-100); con error, danger
 * - `float`: la etiqueta hace de placeholder dentro de la caja y sube al borde con foco o con valor (isFloat)
 */
export const fieldSheet = createComponentSheet(css`
:host{display:block}
.field{display:flex;flex-direction:column;gap:4px;position:relative}
${schemeCss('field')}
/* <div class="field"><label class="field-label">Nombre</label><div class="field-control"><input></div><div class="field-msg">Ayuda</div></div> */
.field-label{font-size:var(--label-size);font-weight:500;line-height:1.3;color:var(--fs-text)}
.field-label:empty{display:none}
.field-req{color:var(--fs-danger-100);margin-inline-start:2px}
.field-control{display:flex;align-items:center;gap:8px;min-height:var(--h);padding:0 var(--pl);border-radius:var(--fs-radius);
  border:1px solid var(--fs-field-border,var(--fs-border));background:var(--fs-field-bg,var(--fs-surface));color:var(--fs-text);
  transition:border-color var(--fs-duration),box-shadow var(--fs-duration),background-color var(--fs-duration)}
.field-control:focus-within,.field.field-open .field-control{border-color:var(--c-100);${focusRing}}
.field-icon{display:inline-flex;color:var(--fs-text-muted)}
.field-icon:empty{display:none}
.field-msg{font-size:12px;color:var(--fs-text-muted)}
.field-msg:empty{display:none}
/* tamaños (12, 14, 16 y 18 px) */
.field{--h:40px;--fs:14px;--label-size:14px;--px:12px;--is:18px;--pl:var(--px)}
.field.field-sm{--h:32px;--fs:12px;--label-size:12px;--px:10px;--is:16px}
.field.field-lg{--h:48px;--fs:16px;--label-size:16px;--px:14px;--is:20px}
.field.field-xl{--h:56px;--fs:18px;--label-size:18px;--px:16px;--is:22px}
/* variantes */
.field.field-filled .field-control{background:var(--fs-light-50);border-color:transparent}
.field.field-filled .field-control:focus-within,.field.field-filled.field-open .field-control{border-color:var(--c-100)}
.field.field-underlined{--pl:2px}
.field.field-underlined .field-control{border-width:0 0 1px;border-radius:0;background:transparent}
.field.field-underlined .field-control:focus-within,.field.field-underlined.field-open .field-control{box-shadow:0 1px 0 0 var(--c-100)}
.field.field-rounded{--pl:calc(var(--px) + 6px)}
.field.field-rounded .field-control{border-radius:var(--fs-radius-full)}
.field.field-unstyled{--pl:0px}
.field.field-unstyled .field-control{border-color:transparent;background:transparent}
.field.field-unstyled .field-control:focus-within,.field.field-unstyled.field-open .field-control{border-color:transparent;box-shadow:none}
/* estados */
.field.field-error .field-control,:host([invalid]) .field-control,.field-invalid .field-control{border-color:var(--fs-danger-100)}
.field.field-error .field-control:focus-within,:host([invalid]) .field-control:focus-within{box-shadow:0 0 0 3px var(--fs-danger-50)}
.field.field-underlined.field-error .field-control:focus-within{box-shadow:0 1px 0 0 var(--fs-danger-100)}
.field.field-error .field-msg,.field-invalid .field-msg{color:var(--fs-danger-100)}
:host([disabled]) .field-control,:host(:disabled) .field-control{opacity:.55;cursor:not-allowed}
/* etiqueta flotante (float): en reposo, dentro de la caja como placeholder; con foco o valor, sobre el borde */
.field.field-float{padding-top:calc(var(--label-size) * .65)}
.field.field-float .field-label{position:absolute;z-index:1;inset-inline-start:calc(var(--pl) - 4px + var(--so, 0px));top:calc(var(--label-size) * .65 + var(--h) / 2);
  max-width:calc(100% - 2 * var(--pl) - var(--so, 0px));padding:0 4px;transform:translateY(-50%);pointer-events:none;white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis;font-weight:400;color:var(--fs-text-subtle);border-radius:4px;
  transition:top var(--fs-duration),inset-inline-start var(--fs-duration),color var(--fs-duration),font-size var(--fs-duration)}
.field.field-float.field-has-start{--so:calc(var(--is) + 8px)}
.field.field-float.field-has-start:has(.field-icon > fs-glyph:empty:only-child){--so:0px}
.field.field-float.field-raised .field-label{top:calc(var(--label-size) * .65);inset-inline-start:calc(var(--pl) - 4px);font-size:calc(var(--label-size) * .86);color:var(--fs-text-muted);
  background:linear-gradient(var(--float-bg,var(--fs-background)) calc(50% + 1px),transparent calc(50% + 1px))}
.field.field-float.field-underlined.field-raised .field-label,.field.field-float.field-unstyled.field-raised .field-label{background:none}
.field.field-float.field-raised:focus-within .field-label,.field.field-float.field-open .field-label{color:var(--c-100)}
.field.field-float.field-error.field-raised .field-label,.field.field-float.field-invalid.field-raised .field-label{color:var(--fs-danger-100)}
.field.field-float:not(.field-raised) ::placeholder,.field.field-float:not(.field-raised) .field-value.field-ph{color:transparent}
@media (prefers-reduced-motion:reduce){.field.field-float .field-label{transition:none}}
/* botón pequeño dentro de la caja (borrar, ver contraseña) */
.field-clear{all:unset;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;flex:none;border-radius:var(--fs-radius-full);
  color:var(--fs-text-subtle);cursor:pointer;transition:background-color var(--fs-duration),color var(--fs-duration)}
.field-clear:hover{background:var(--fs-light-50);color:var(--fs-text)}
.field-clear:focus-visible{${focusRing}}
.field-clear[hidden]{display:none}
.field-clear svg{width:14px;height:14px}
`);

/** El panel flotante y sus filas (opciones, títulos de grupo, vacío y cargando) */
export const optionsSheet = createComponentSheet(css`
.options-panel{box-sizing:border-box;margin:0;padding:0;border:1px solid var(--fs-popup-border,var(--fs-border));border-radius:var(--fs-radius);
  background:var(--fs-popup-bg,var(--fs-surface));color:var(--fs-text);box-shadow:var(--fs-shadow);font-family:var(--fs-font);
  max-width:calc(100vw - 16px);overflow:hidden;animation:fs-pop var(--fs-duration) ease-out}
.options-inner{display:flex;flex-direction:column;max-height:var(--max-h,300px)}
.options-list{overflow:auto;padding:4px;overscroll-behavior:contain;outline:none}
.options-list:empty{display:none}
@keyframes fs-pop{from{opacity:0;transform:translateY(-4px)}}
@media (prefers-reduced-motion:reduce){.options-panel{animation:none}}
.options-opt{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:calc(var(--fs-radius) - 2px);cursor:pointer;
  font-size:var(--fs);color:var(--fs-text);user-select:none;scroll-margin:4px}
.options-opt.options-active{background:var(--fs-hover,var(--fs-surface-50))}
.options-opt[aria-selected="true"].options-single{background:color-mix(in srgb,var(--c-100) 10%,transparent)}
.options-opt[aria-selected="true"].options-single.options-active{background:color-mix(in srgb,var(--c-100) 16%,transparent)}
.options-opt[aria-disabled="true"]{opacity:.45;cursor:not-allowed}
.options-opt .options-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.options-opt .options-lbl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.options-opt .options-desc{font-size:12px;color:var(--fs-text-muted)}
.options-opt .options-oi{display:inline-flex;color:var(--fs-text-muted)}
.options-opt .options-oi:empty{display:none}
.options-opt .options-tick{display:inline-flex;color:var(--c-100);flex:none}
.options-opt .options-tick svg{width:16px;height:16px}
.options-box{--s:18px;width:var(--s);height:var(--s);flex:none;display:inline-flex;align-items:center;justify-content:center;
  border:1px solid var(--fs-field-border,var(--fs-muted-100));border-radius:4px;color:var(--c-on);transition:background-color var(--fs-duration),border-color var(--fs-duration)}
.options-box svg{width:75%;height:75%;opacity:0}
.options-opt[aria-selected="true"] .options-box{background:var(--c-100);border-color:var(--c-100)}
.options-opt[aria-selected="true"] .options-box svg{opacity:1}
.options-group{padding:8px 10px 4px;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--fs-text-subtle)}
.options-empty{padding:12px 10px;font-size:var(--fs);color:var(--fs-text-subtle);text-align:center}
.options-loading{display:flex;justify-content:center;padding:12px}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    .options-panel { --fs: 14px; }
    .options-panel[popover] { inset: auto; margin: 6px 0; min-width: 200px; }
    @supports (position-area: bottom) { .options-panel[popover] { position-area: bottom span-right; position-try-fallbacks: flip-block; min-width: anchor-size(width); } .options-panel[popover]:dir(rtl) { position-area: bottom span-left; } }
    .options-opt { position: relative; box-sizing: border-box; width: 100%; border: 0; background: none; font-family: inherit; text-align: start; }
    .options-opt > input { position: absolute; opacity: 0; pointer-events: none; }
    .options-opt:hover, .options-opt:has(:focus-visible), .options-opt:focus-visible { background: var(--fs-hover,var(--fs-surface-50)); outline: none; }
    .options-opt:has(> [type="radio"]:checked) { background: color-mix(in srgb, var(--c-100, var(--fs-primary-100)) 10%, transparent); }
    .options-opt:has(> :checked) .options-tick { visibility: visible; }
    .options-opt > .options-tick { visibility: hidden; color: var(--c-100, var(--fs-primary-100)); }
    .options-opt:has(> :checked) .options-box { background: var(--c-100, var(--fs-primary-100)); border-color: var(--c-100, var(--fs-primary-100)); }
    .options-box > .yi { font-size: 13px; color: #fff; visibility: hidden; }
    .options-opt:has(> :checked) .options-box > .yi { visibility: visible; }
    .options-opt:has(> :disabled) { opacity: .45; cursor: not-allowed; }
    :is(.options-opt, .options-panel [role="group"])[hidden] { display: none; }
}
`);

/** Iconos de los campos (youricons). Getters: se dibujan al usarlos, con el estilo de setIconDefaults */
export const ICONS = {
    get chevron() { return iconSvg('chevron-down', 18); },
    get close() { return iconSvg('x', 18); },
    get eye() { return iconSvg('eye', 18); },
    get eyeOff() { return iconSvg('eye-off', 18); },
    get check() { return iconSvg('check', 18, { weight: 2.5 }); },
    get boxCheck() { return iconSvg('check', 18, { weight: 3.5 }); },
    get search() { return iconSvg('search', 18); },
};

/** Una opción (de fs-select o fs-search-input): con la propiedad `options` / `data` o con hijos <fs-option> / <option> */
export interface SelectOption {
    label: string | number;
    value: string | number;
    /** Texto pequeño debajo del label */
    description?: string;
    /** Nombre de un icono de youricons a la izquierda */
    icon?: string;
    disabled?: boolean;
    /** Las opciones con el mismo group se agrupan bajo ese título (en el orden en que aparecen) */
    group?: string;
    /** Elegida al empezar (solo con hijos: <fs-option selected>) */
    selected?: boolean;
}

/** Lee las opciones de los hijos: <fs-option>, <option> y <optgroup label="…"> con cualquiera de los dos dentro */
export function readChildOptions(host: Element): SelectOption[] {
    const out: SelectOption[] = [];
    const read = (el: Element, group?: string) => {
        const tag = el.localName;
        if (tag === 'optgroup') {
            const g = el.getAttribute('label') ?? undefined;
            for (const child of Array.from(el.children)) read(child, g);
            return;
        }
        if (tag !== 'fs-option' && tag !== 'option') return;
        const text = (el.textContent ?? '').trim();
        const label = el.getAttribute('label') ?? text;
        out.push({
            label,
            value: el.getAttribute('value') ?? label,
            description: el.getAttribute('description') ?? undefined,
            icon: el.getAttribute('icon') ?? undefined,
            disabled: el.hasAttribute('disabled'),
            group: el.getAttribute('group') ?? group,
            selected: el.hasAttribute('selected'),
        });
    };
    for (const child of Array.from(host.children)) read(child);
    return out;
}

/** Pone el texto de la etiqueta y el asterisco de obligatorio (como fs-input) */
export function setLabel(labelEl: HTMLElement, text: string, required: boolean) {
    labelEl.textContent = text;
    if (text && required) {
        const star = document.createElement('span');
        star.className = 'field-req';
        star.textContent = '*';
        star.setAttribute('aria-hidden', 'true');
        labelEl.append(star);
    }
}

/** Tamaño de los iconos de la caja, como en fs-input */
export const iconSize = (size: string | null) => (size === 'xl' ? 22 : size === 'lg' ? 20 : size === 'sm' ? 16 : 18);

/**
 * Un panel flotante (popover="manual") pegado a la caja: se coloca y sigue al ancla, y se cierra al pulsar fuera.
 * Esc y Tab los maneja cada componente (así controla el foco).
 */
export class Dropdown {
    private stop: (() => void) | null = null;
    private readonly outside = (e: Event) => { if (!e.composedPath().includes(this.host)) this.onDismiss(); };

    constructor(private host: HTMLElement, private anchor: HTMLElement, readonly panel: HTMLElement, private onDismiss: () => void) {
        panel.setAttribute('popover', 'manual');
        if (!this.native) { panel.style.display = 'none'; panel.style.zIndex = '1000'; }
    }

    /** Hay Popover API de verdad (algunos DOM simulados tienen el atributo pero no showPopover) */
    private get native() { return supportsPopover() && typeof this.panel.showPopover === 'function'; }

    get isOpen() { return this.stop !== null; }

    show(placement: Placement = 'bottom-start') {
        if (this.stop) return;
        if (this.native) { if (!this.panel.matches(':popover-open')) this.panel.showPopover(); }
        else this.panel.style.display = 'block';
        const opts = { placement, matchWidth: true, offset: 4 };
        try { this.stop = autoUpdate(this.anchor, this.panel, opts); } catch { this.stop = () => { }; }
        document.addEventListener('pointerdown', this.outside, true);
    }

    /** Vuelve a colocarlo (cuando cambia su contenido) */
    reposition(placement: Placement = 'bottom-start') {
        if (this.stop) try { position(this.anchor, this.panel, { placement, matchWidth: true, offset: 4 }); } catch { /* sin medidas */ }
    }

    hide() {
        if (!this.stop) return;
        try { this.stop(); } catch { /* sin requestAnimationFrame (DOM simulado) */ }
        this.stop = null;
        if (this.native) { if (this.panel.matches(':popover-open')) this.panel.hidePopover(); }
        else this.panel.style.display = 'none';
        document.removeEventListener('pointerdown', this.outside, true);
    }
}

/** Lo común de fs-select y fs-search-input: la caja, la lista de opciones, la marcada y las que se escriben como hijos */
export abstract class ListField extends FormControl {
    protected field!: HTMLDivElement;
    protected control!: HTMLDivElement;
    protected labelEl!: HTMLLabelElement;
    protected msg!: HTMLDivElement;
    protected clearBtn!: HTMLButtonElement;
    protected iconStart!: HTMLSpanElement;
    protected panel!: HTMLDivElement;
    protected list!: HTMLDivElement;
    protected dropdown!: Dropdown;
    /** La opción marcada con el teclado o el ratón */
    protected active = -1;
    private observer: MutationObserver | null = null;

    /** Donde está el foco mientras se mueve por la lista */
    protected abstract focusable(): HTMLElement;

    /** Crea la caja con su HTML y guarda sus partes */
    protected build(html: string, onDismiss: () => void) {
        const field = document.createElement('div');
        field.className = 'field';
        field.innerHTML = html;
        this.shadowRoot!.append(field);
        const q = <T extends Element>(s: string) => field.querySelector(s) as T;
        this.field = field;
        this.control = q('.field-control');
        this.labelEl = q('.field-label');
        this.msg = q('.field-msg');
        this.clearBtn = q('.field-clear');
        this.iconStart = q('.field-icon.s');
        this.panel = q('.options-panel');
        this.list = q('.options-list');
        this.dropdown = new Dropdown(this, this.control, this.panel, onDismiss);
        showInvalid(this, () => field, () => this.msg);
        this.list.addEventListener('pointermove', (e) => {
            const i = this.rowAt(e);
            if (i >= 0 && i !== this.active) this.setActive(i, false);
        });
        return q;
    }

    connectedCallback() {
        super.connectedCallback();
        // Las opciones escritas como hijos: si cambian, se vuelven a leer
        if (!this.observer && typeof MutationObserver !== 'undefined') {
            this.observer = new MutationObserver((records) => {
                // Los atributos propios ya los recoge attributeChangedCallback
                if (records.some((r) => r.target !== this || r.type !== 'attributes')) this.update();
            });
            this.observer.observe(this, { childList: true, subtree: true, attributes: true, characterData: true });
        }
        // Al leer el HTML, los hijos llegan justo después de conectarse: se vuelven a leer en cuanto estén
        queueMicrotask(() => { if (this.isConnected) this.update(); });
    }

    disconnectedCallback() {
        this.observer?.disconnect();
        this.observer = null;
        this.dropdown?.hide();
    }

    /** La etiqueta, el mensaje, el color y el icono de la caja. Devuelve la etiqueta */
    protected paintField(): string {
        const label = this.getAttribute('label') ?? '';
        setLabel(this.labelEl, label, this.flag('required'));
        const shown = this.field.classList.contains('field-invalid') ? this.validationMessage || null : null;
        this.msg.textContent = this.getAttribute('error') ?? shown ?? this.getAttribute('helper') ?? '';
        applyScheme(this.field, this.getAttribute('color-scheme'));
        setIcon(this.iconStart, this.getAttribute('icon'), iconSize(this.getAttribute('size')));
        return label;
    }

    /** La posición de la opción sobre la que ha pasado algo, o -1 */
    protected rowAt(e: Event): number { return Number((e.target as Element).closest<HTMLElement>('.options-opt')?.dataset.i ?? -1); }

    protected setActive(i: number, scroll: boolean) {
        this.active = i;
        let activeRow: HTMLElement | null = null;
        for (const row of Array.from(this.list.querySelectorAll<HTMLElement>('.options-opt'))) {
            const on = Number(row.dataset.i) === i;
            row.classList.toggle('options-active', on);
            if (on) activeRow = row;
        }
        if (activeRow && this.dropdown.isOpen) this.focusable().setAttribute('aria-activedescendant', activeRow.id);
        else this.focusable().removeAttribute('aria-activedescendant');
        if (scroll) activeRow?.scrollIntoView?.({ block: 'nearest' });
    }

    protected menuPlacement(): Placement { return this.getAttribute('placement') === 'top' ? 'top-start' : 'bottom-start'; }

    /** Valor y validez para el formulario. text: lo que se envía sin nada elegido */
    protected send(values: string[], text: string | null = null) {
        if (!this.internals) return;
        const name = this.name;
        if (this.multiple && name && values.length) {
            const data = new FormData();
            for (const v of values) data.append(name, v);
            this.internals.setFormValue(data);
        } else this.internals.setFormValue(values.length ? values.join(',') : text);
        const error = this.getAttribute('error');
        if (error !== null) this.internals.setValidity({ customError: true }, error || ' ', this.anchor());
        else if (this.flag('required') && !values.length && !text) this.internals.setValidity({ valueMissing: true }, commonText('required'), this.anchor());
        else this.internals.setValidity({});
        // Ya corregido: quita el aviso y vuelve el texto de ayuda
        if (this.field.classList.contains('field-invalid') && this.internals.validity.valid) {
            this.field.classList.remove('field-invalid');
            if (error === null) this.msg.textContent = this.getAttribute('helper') ?? '';
        }
    }
    /** Junto a qué sale el aviso del navegador */
    protected anchor(): HTMLElement { return this.focusable(); }

    get multiple() { return this.flag('multiple'); }
    set multiple(v: boolean) { this.setFlag('multiple', v); }
}

/** El final de una opción elegida: la marca */
export function optionTick(): HTMLElement {
    const tick = document.createElement('span');
    tick.className = 'options-tick';
    tick.innerHTML = ICONS.check;
    return tick;
}

/** El texto de una opción y, debajo, su descripción */
export function optionText(label: string, description?: unknown): HTMLElement {
    const text = document.createElement('span');
    text.className = 'options-txt';
    text.innerHTML = '<span class="options-lbl"></span>';
    text.firstElementChild!.textContent = label;
    if (description) {
        const small = document.createElement('span');
        small.className = 'options-desc';
        small.textContent = String(description);
        text.append(small);
    }
    return text;
}

/** La fila de "Sin resultados" */
export function emptyRow(host: Element): HTMLElement {
    const row = document.createElement('div');
    row.className = 'options-empty';
    row.setAttribute('role', 'presentation');
    row.textContent = host.getAttribute('empty-text') ?? tr('Sin resultados', 'No results');
    return row;
}

const optionSheet = createComponentSheet(css`:host{display:none!important}`);

/**
 * Una opción de fs-select o fs-search-input, escrita como hijo. No se ve por sí sola: la lee su padre.
 * @attr value - el valor (por defecto, el texto)
 * @attr label - el texto en la lista (por defecto, el contenido)
 * @attr description - texto pequeño debajo
 * @attr icon - icono de youricons a la izquierda
 * @attr group - título del grupo (o mete las opciones en un <optgroup label="…">)
 * @attr disabled, selected
 * @example <fs-option value="es" description="Europa">España</fs-option>
 */
export class FsOption extends FastleElement {
    static sheets = [optionSheet];
    protected render() { }
}

define('fs-option', FsOption);

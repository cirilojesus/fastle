import { FastleElement, css, define } from './utils/base';
import { createComponentSheet } from './utils/styles';

const labelSheet = createComponentSheet(css`
:host{display:block;margin-bottom:4px}
:where(:host) label{display:inline-flex;gap:2px;font-size:var(--fs);font-weight:500;color:var(--fs-text);cursor:default;line-height:1.3}
:where(:host) label{--fs:14px}
.label.label-sm label{--fs:12px}
.label.label-lg label{--fs:16px}
.label.label-xl label{--fs:18px}
:host([for]) label{cursor:pointer}
.label-req{color:var(--fs-danger-100)}
.label-req[hidden]{display:none}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    :is(label, span).label { display: inline-flex; gap: 2px; font-size: var(--fs, 14px); font-weight: 500; line-height: 1.3; color: var(--fs-text); cursor: pointer; }
    .label-sm { --fs: 12px; }
    .label-lg { --fs: 16px; }
    .label-xl { --fs: 18px; }
}
`);

/**
 * Etiqueta de un campo, con el asterisco de obligatorio.
 * Los campos de Fastle (fs-input…) ya traen la suya con label="…"; esta es para tus propios controles.
 * Al pulsarla, enfoca (y activa, si es una casilla) el elemento cuyo id está en `for`, como un <label> normal,
 * también si ese elemento es un componente de Fastle.
 * @attr for - id del campo
 * @attr required - añade el asterisco rojo
 * @attr size - sm, md (por defecto), lg, xl (12, 14, 16 y 18 px, como el texto de los campos)
 * @slot - el texto
 * @csspart label, required
 * @example <fs-label for="color" required>Color favorito</fs-label>
 */
export class FsLabel extends FastleElement {
    static observedAttributes = ['for', 'required', 'size'];
    static sheets = [labelSheet];
    static parts = ['label', 'required'];
    static root = 'label';
    static variants = { size: '' };
    private star!: HTMLSpanElement;

    protected render() {
        const label = document.createElement('label');
        label.setAttribute('part', 'label');
        label.innerHTML = '<span><slot></slot></span><span class="label-req" part="required" aria-hidden="true">*</span>';
        this.shadowRoot!.append(label);
        this.star = label.querySelector('.label-req')!;
        this.addEventListener('click', () => {
            const id = this.getAttribute('for');
            const root = this.getRootNode() as Document | ShadowRoot;
            const target = id ? (root.getElementById?.(id) ?? null) as HTMLElement | null : null;
            if (!target) return;
            const type = (target as HTMLInputElement).type;
            if (type === 'checkbox' || type === 'radio' || /^fs-(checkbox|switch|radio)$/.test(target.localName)) target.click();
            else target.focus();
        });
    }

    protected update() {
        this.star.hidden = !this.hasAttribute('required');
        // El campo puede ir después en el HTML: se enlaza cuando ya está
        queueMicrotask(() => this.link());
    }

    private link() {
        // Los lectores de pantalla leen el campo con el texto de esta etiqueta
        const id = this.getAttribute('for');
        const root = this.getRootNode() as Document | ShadowRoot;
        const target = id ? (root.getElementById?.(id) ?? null) : null;
        if (target && !target.hasAttribute('aria-labelledby')
            && (!target.hasAttribute('aria-label') || target.hasAttribute('data-fs-label'))) {
            target.setAttribute('aria-label', (this.textContent ?? '').trim());
            target.setAttribute('data-fs-label', '');
        }
    }
}

define('fs-label', FsLabel);

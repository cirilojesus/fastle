import { FastleElement, applyScheme, css, define } from './utils/base';
import { schemeCss, schemeOf } from './utils/scheme';
import { createComponentSheet } from './utils/styles';

const badgeSheet = createComponentSheet(css`
:host{display:inline-flex;vertical-align:middle}
.badge{display:inline-flex;align-items:center;gap:4px;border-radius:var(--fs-radius-full);font-weight:600;line-height:1;white-space:nowrap;
  padding:var(--py) var(--px);font-size:var(--fs);border:1px solid var(--bd);background:var(--bg);color:var(--fg)}
/* <span class="badge badge-success badge-dot">Activo</span> */
/* Los tamaños de las variantes badge_sm / badge / badge_lg */
.badge{--fs:12px;--py:4px;--px:8px}
.badge-sm{--fs:11px;--py:2px;--px:6px;gap:2px}
.badge-lg{--fs:14px;--py:6px;--px:12px;gap:6px}
.badge{--bg:color-mix(in srgb,var(--c-100) 14%,transparent);--bd:transparent;--fg:var(--c-fg)}
.badge-solid{--bg:var(--c-100);--bd:var(--c-100);--fg:var(--c-on)}
.badge-outline{--bg:transparent;--bd:var(--c-100);--fg:var(--c-100)}
.badge-dot::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
${schemeCss('badge')}
`);

/**
 * Etiqueta pequeña para estados, categorías o contadores. Con forma de píldora.
 * @attr variant - subtle (por defecto), solid, outline; también un color: variant="success"
 * @attr dot - un punto delante
 * @attr color-scheme - primary (por defecto), success, danger, warning…
 * @attr size - sm, md (por defecto), lg
 * @slot - el texto
 * @csspart base
 * @example <fs-badge color-scheme="success">Pagado</fs-badge>
 */
export class FsBadge extends FastleElement {
    static observedAttributes = ['variant', 'color-scheme', 'size', 'dot'];
    static sheets = [badgeSheet];
    static parts = ['base', 'text'];
    static root = 'badge';
    static variants = { variant: '', size: '', dot: '' };
    private el!: HTMLSpanElement;
    protected render() {
        this.el = document.createElement('span');
        this.el.className = 'badge';
        this.el.setAttribute('part', 'base');
        this.el.innerHTML = '<span part="text"><slot></slot></span>';
        this.shadowRoot!.append(this.el);
    }
    protected update() { applyScheme(this.el, schemeOf(this), null); }
}

define('fs-badge', FsBadge);

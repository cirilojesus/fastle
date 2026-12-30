import { FastleElement, css, define } from './utils/base';
import { createComponentSheet } from './utils/styles';

const cardSheet = createComponentSheet(css`
:host{display:block}
.card{display:flex;flex-direction:column;border-radius:16px;background:var(--fs-card-bg,var(--fs-surface));color:var(--fs-text);
  border:1px solid var(--fs-card-border,var(--fs-border));box-shadow:var(--fs-shadow-1,0 1px 2px #0000001f);overflow:hidden}
.card-flat{box-shadow:none}
.card-elevated{border-color:transparent;box-shadow:var(--fs-shadow-3,0 4px 6px #00000033)}
.card-outline{box-shadow:none;background:transparent;border-color:var(--fs-muted-100)}
.card-filled{box-shadow:none;border-color:transparent;background:var(--fs-surface-50)}
.card{--p:16px}
/* <div class="card card-accent"><div class="card-header card-title">Título</div><div class="card-body">Texto</div></div> */
.card:not(:has(> .card-header,> .card-body)){padding:var(--p)}
.card-accent{border-top:4px solid var(--fs-primary-100)}
.card-title{font-size:18px;font-weight:700}
.card{transition:transform var(--fs-speed),box-shadow var(--fs-speed)}
@media (hover:hover){.card:not(.card-static):hover{transform:translateY(-4px);box-shadow:var(--fs-shadow)}}
.card-sm{--p:12px;border-radius:8px}
.card-pad-none{--p:0px}
.card-pad-sm{--p:12px}
.card-pad-md{--p:16px}
.card-pad-lg{--p:24px}
.card-header,.card-body,.card-footer{padding:var(--p)}
.card-header{padding-bottom:0}
.card-footer{padding-top:0;display:flex;gap:8px;justify-content:flex-end}
:where(:host) [hidden]{display:none}
::slotted([slot="header"]){margin:0}
`);

/**
 * Tarjeta: un contenedor con cabecera y pie opcionales. Borde, 16 px de
 * relleno, 16 px de redondeo y una sombra ligera.
 * @attr variant - sin él, borde y sombra ligera (card) · flat (solo borde) · elevated (sin borde, más sombra) ·
 *   outline (borde más marcado, sin fondo) · filled (fondo gris suave, sin borde) · accent (borde de color arriba)
 * @attr size - sm: 12 px de relleno y 8 px de redondeo
 * @attr padding - espacio interior: none, sm (12), md (16, por defecto), lg (24)
 * @attr static - sin efecto al pasar el ratón
 * @slot - el contenido
 * @slot title - título en negrita
 * @slot header, footer - cabecera y pie (si no hay, no ocupan nada)
 * @csspart base, header, body, footer
 * @example <fs-card><h3 slot="header">Plan Pro</h3>…<fs-button slot="footer">Elegir</fs-button></fs-card>
 */
export class FsCard extends FastleElement {
    static observedAttributes = ['variant', 'padding', 'size', 'static'];
    static sheets = [cardSheet];
    static parts = ['base', 'body', 'content', 'footer', 'header', 'title'];
    static root = 'card';
    static variants = { variant: '', size: '', padding: 'pad-', static: '' };
    protected render() {
        const c = document.createElement('div');
        c.className = 'card';
        c.setAttribute('part', 'base');
        c.innerHTML = '<div class="card-header" part="header" hidden><slot name="header"></slot><div class="card-title" part="title"><slot name="title"></slot></div></div>'
            + '<div class="card-body" part="body content"><slot></slot></div>'
            + '<div class="card-footer" part="footer" hidden><slot name="footer"></slot></div>';
        this.shadowRoot!.append(c);
        // La cabecera y el pie solo se muestran si tienen algo
        for (const name of ['header', 'footer']) {
            const box = c.querySelector<HTMLElement>(`.card-${name}`)!;
            const slots = [...box.querySelectorAll('slot')];
            const show = () => { box.hidden = slots.every((slot) => slot.assignedNodes().length === 0); };
            for (const slot of slots) slot.addEventListener('slotchange', show);
        }
    }
}

define('fs-card', FsCard);

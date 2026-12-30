import { FastleElement, applyScheme, define } from './utils/base';
import { iconHtml, type YiRenderOptions } from './utils/icons';
import { createComponentSheet } from './utils/styles';

const iconSheet = createComponentSheet(`
    :host { display: inline-flex; vertical-align: -0.125em; }
    :host([color-scheme]) .icon { color: var(--c-100); }
    .icon { display: inline-flex; }
`);

/**
 * Un icono de youricons por su nombre. Hay más de 2.500 y no hace falta importarlos: cada uno se descarga al usarlo.
 * @attr name - el icono: heart, home, bell…
 * @attr size - tamaño en píxeles o con unidad (por defecto 1em, el del texto)
 * @attr variant - outline (por defecto), solid, duotone, sketch, pixel, neon…
 * @attr weight - grosor: thin, light, regular, bold, heavy o un número
 * @attr corners - esquinas: sharp, round, soft, rounder
 * @attr color-scheme - color del tema (por defecto, el del texto)
 * @attr label - lo que lee un lector de pantalla; sin él, el icono es decorativo
 * @csspart icon - el icono
 * @example <fs-icon name="heart" variant="duotone" size="32"></fs-icon>
 */
export class FsIcon extends FastleElement {
    static observedAttributes = ['name', 'size', 'variant', 'weight', 'corners', 'color-scheme', 'label'];
    static sheets = [iconSheet];
    static parts = ['icon'];

    protected render() {
        this.shadowRoot!.innerHTML = '<span class="icon"></span>';
    }

    protected update() {
        const box = this.shadowRoot!.querySelector<HTMLElement>('.icon')!;
        const name = this.getAttribute('name');
        const size = this.getAttribute('size') || '1em';
        const weight = this.getAttribute('weight');
        const options = {
            variant: this.getAttribute('variant') || undefined,
            weight: weight && !isNaN(+weight) ? +weight : weight || undefined,
            corners: this.getAttribute('corners') || undefined,
        };
        const given = Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) as YiRenderOptions;
        box.innerHTML = name ? iconHtml(name, isNaN(+size) ? size : +size, given) : '';
        applyScheme(box, this.getAttribute('color-scheme'), null);

        const label = this.getAttribute('label');
        if (label) { box.setAttribute('role', 'img'); box.setAttribute('aria-label', label); }
        else { box.removeAttribute('role'); box.removeAttribute('aria-label'); }
    }
}

define('fs-icon', FsIcon);

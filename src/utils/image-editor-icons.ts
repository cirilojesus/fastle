/**
 * Iconos del visor de imágenes, del visor de PDF, del editor de imágenes y del editor de texto.
 * Vienen dentro (icons-tools.ts). Cada nombre propio de estos componentes (bold, fit-width, pixelate…)
 * apunta a su icono de youricons; también vale cualquier nombre de youricons.
 */
import { addIcons, iconHtml, type YiRenderOptions } from './icons';
import { TOOL_ICONS } from './icons-tools';

/** Icono de youricons, opciones de dibujo y giro en grados */
type Entry = [string, YiRenderOptions?, number?];

/** Los que aquí se llaman de otra forma que en youricons */
const MAP: Record<string, string | Entry> = {
    // Generales
    'rotate-right': 'rotate-cw',
    reset: 'rotate-ccw',
    'file-alert': 'file-warning',
    'fit-page': 'maximize',
    'fit-width': 'move-horizontal',
    edit: 'square-pen',
    // Editor de imágenes
    pencil: 'pencil-line',
    // youricons no tiene una línea suelta en diagonal: el «minus» girado 45° y algo más largo (trazo compensado)
    line: ['minus', { weight: 1.45 }, -45],
    arrow: 'arrow-up-right',
    doubleArrow: 'arrows-left-right',
    square: ['square', { corners: 'sharp' }],
    rounded: 'square',
    bubble: 'message-square',
    text: 'type',
    sticker: 'smile',
    fill: 'paint-bucket',
    pixelate: 'grid-3x3',
    blur: 'circle-dashed',
    privacy: 'eye-off',
    adjust: 'sliders',
    picker: 'pipette',
    style: 'line-weight',
    // Editor de texto
    bold: 'text-bold',
    strike: 'strikethrough',
    fontSize: 'text-size',
    textColor: 'text-color',
    highlight: 'highlighter',
    bulletList: 'list',
    orderedList: 'list-ordered',
    checkList: 'list-checks',
    alignLeft: 'align-left',
    alignCenter: 'align-center',
    alignRight: 'align-right',
    alignJustify: 'align-justify',
    lineHeight: 'line-height',
    letterSpacing: 'letter-spacing',
    hr: 'minus',
    removeFormat: 'remove-formatting',
};

addIcons(TOOL_ICONS);

/**
 * El icono como HTML (un <fs-glyph> con su SVG dentro, para innerHTML). Vale un nombre propio de estos componentes
 * (bold, fit-width…) o cualquier nombre de youricons.
 * strokeWidth solo se aplica si se pasa (si no, manda setIconDefaults)
 */
export function svgIcon(name: string, size = 20, strokeWidth?: number): string {
    if (!name) return '';
    const entry = MAP[name] ?? name;
    const [icon, own, turn] = typeof entry === 'string' ? [entry] as Entry : entry;
    const opts: YiRenderOptions = { ...own };
    if (strokeWidth != null) opts.weight = strokeWidth;
    const html = iconHtml(icon, size, opts);
    return turn ? `<span style="display:inline-flex;transform:rotate(${turn}deg) scale(1.38)">${html}</span>` : html;
}

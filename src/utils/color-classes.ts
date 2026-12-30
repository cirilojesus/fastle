// Las clases de color: color-X, bg-X-50, text-bg-X, border-X-2. Aparte de utilities.ts porque setColors las crea para tus colores
import { createSheet } from './styles';

/** Pasos de redondeo, borde y sombra */
export const LEVELS = [0, 1, 2, 3, 4, 5, 6];
/** Los que son una sola variable: bg-surface, color-text-muted… */
export const SINGLE = ['surface', 'surface-50', 'background', 'text', 'text-muted', 'text-subtle', 'border', 'contrast'];

export function colorCss(names: readonly string[], single: readonly string[] = [], sides = '', styles = ''): string {
    const tones: [selector: (kind: string) => string, value: string][] = [
        ...names.flatMap((name) => ['50', '100', '200'].map((tone): [(kind: string) => string, string] =>
            [(kind) => (tone === '100' ? `.${kind}-${name},.${kind}-${name}-100` : `.${kind}-${name}-${tone}`), `var(--fs-${name}-${tone})`])),
        ...single.map((name): [(kind: string) => string, string] => [(kind) => `.${kind}-${name}`, `var(--fs-${name})`]),
    ];
    const kind = (name: string, property: string) => tones.map(([selector, value]) => `${selector(name)}{${property}:${value}}`);
    return [
        ...kind('color', 'color'),
        ...kind('bg', 'background-color'),
        // Fondo y, encima, un texto que se lee
        ...names.map((name) => `.text-bg-${name}{background-color:var(--fs-${name}-100);color:var(--fs-${name}-on,var(--fs-contrast))}`),
        // border-primary-2: grosor y color a la vez
        ...names.flatMap((name) => LEVELS.slice(1).map((n) => `.border-${name}-${n}{border:${n}px solid var(--fs-${name}-100)}`)),
        sides,
        ...kind('border', 'border-color'),
        styles,
    ].join('\n');
}


/** Las clases de un color tuyo: color-marca, bg-marca-50, border-marca-2… (las pide setColors) */
const ownColorCss = (names: string[]) => `@layer fs.utilities {\n${colorCss(names)}\n}`;

let ownColors: CSSStyleSheet | undefined;
/** Las clases de los colores que añade setColors: color-marca, bg-marca-50, border-marca-2… */
export function setOwnColors(names: string[]) {
    if (typeof document === 'undefined' || (!names.length && !ownColors)) return;
    if (!ownColors) {
        ownColors = createSheet('');
        document.adoptedStyleSheets.push(ownColors);
    }
    ownColors.replaceSync(ownColorCss(names));
}


/** Una hoja de estilos para compartir entre componentes */
export function createSheet(css: string) {
    if (typeof document === 'undefined') return {} as CSSStyleSheet; // en un servidor
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return sheet;
}

// Lo mínimo que necesitan la página y todos los componentes
export const baseSheet = createSheet(`
@layer fs.base, fs.components, fs.utilities;
@layer fs.base {
    :host { box-sizing: border-box; font-family: var(--fs-font); -webkit-tap-highlight-color: transparent; }
    :host([hidden]) { display: none !important; }

    /* Un icono que no existe no deja su hueco (mientras se descarga, sí) */
    fs-glyph:not([data-wait]):empty { display: none !important; }

    *, *::before, *::after {
        box-sizing: border-box;
    }
    .flip-rtl:dir(rtl) { scale: -1 1; }

    /* Respeta a quien pide menos movimiento en su sistema */
    @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after, *::backdrop {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
        }
    }
}
`);

// En fastle.js la página ya tiene fastle.css: no se le añade nada más (scripts/generate.mjs lo define)
declare global { var FASTLE_CSS: boolean | undefined }
const toPage = () => typeof document !== 'undefined' && !globalThis.FASTLE_CSS;

/** Añade una hoja a la página. Va en una capa: cualquier CSS tuyo sin capa le gana, sin !important ni trucos */
export function addToPage(sheet: CSSStyleSheet) {
    if (toPage()) document.adoptedStyleSheets.push(sheet);
}

/** Los estilos de un componente. Sus clases sirven también fuera: <div class="card">. Las reglas :host, solo dentro */
export function createComponentSheet(css: string) {
    const sheet = createSheet(`@layer fs.base, fs.components, fs.utilities;\n@layer fs.components {\n${css}\n${boxes(css)}}`);
    addToPage(sheet);
    return sheet;
}

/**
 * Fastle no cambia las etiquetas de tu página, así que cada clase con medidas o animación lleva lo suyo:
 * box-sizing y el aviso del sistema de "menos movimiento".
 */
export function boxes(css: string): string {
    const sized = new Set<string>(), moving = new Set<string>();
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        for (const part of selector.replace(/\/\*[^]*?\*\//g, '').split(',')) {
            const last = part.trim().split(/[\s>+~]+/).pop() ?? '';
            const name = /^(?:[a-z]+)?\.([a-z][\w-]*)/.exec(last)?.[1];
            if (!name) continue;
            if (/(?:^|[;\s{])(?:(?:min-|max-)?(?:width|height|inline-size|block-size)|padding|border|flex)[\w-]*:/.test(body)) sized.add(name);
            if (/(?:animation|transition)[\w-]*:/.test(body)) moving.add(name);
        }
    }
    const list = (names: Set<string>) => `:where(${[...names].map((name) => `.${name}`).join(',')})`;
    return (sized.size ? `${list(sized)}{box-sizing:border-box}\n` : '')
        + (moving.size ? `@media (prefers-reduced-motion:reduce){${list(moving)}{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important}}\n` : '');
}

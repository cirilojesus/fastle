// Colores de un componente: color-scheme="danger" o, en HTML normal, class="btn btn-danger"
export const SCHEMES = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'light', 'muted', 'silver', 'gray', 'dark', 'black', 'white',
    'blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'green', 'teal', 'cyan', 'brown'];

/** Colores de una zona de los componentes. Sin definir: cada uno usa el general que toca (ver la guía de variables) */
export const PIECES = ['focus', 'placeholder', 'field-bg', 'field-border', 'card-bg', 'card-border', 'modal-bg', 'overlay', 'popup-bg', 'popup-border',
    'hover', 'tooltip-bg', 'tooltip-text', 'table-bg', 'table-border', 'table-head', 'table-stripe', 'track-bg'];

/** Las variables que usa el CSS de los componentes para un color del tema (también uno tuyo: --fs-brand-100…) */
export function schemeVars(scheme: string): Record<string, string> {
    const s = scheme.replace(/\./g, '-');
    return {
        '--c-50': `var(--fs-${s}-50)`,
        '--c-100': `var(--fs-${s}-100)`,
        '--c-200': `var(--fs-${s}-200)`,
        // Texto encima del color relleno: --fs-primary-on, --fs-warning-on…
        '--c-on': `var(--fs-${s}-on, var(--fs-contrast))`,
        // Texto de las variantes suaves: mezclado con el del texto, se lee en los dos modos
        '--c-fg': `color-mix(in srgb, var(--fs-${s}-100) 72%, var(--fs-text))`,
    };
}

/** El CSS de los colores de una clase: .btn (primary), .btn-secondary, .btn-danger… */
export function schemeCss(base: string): string {
    const rule = (selector: string, scheme: string) =>
        `${selector}{${Object.entries(schemeVars(scheme)).map(([k, v]) => `${k}:${v}`).join(';')}}`;
    return [rule(`.${base}`, 'primary'), ...SCHEMES.map((s) => rule(`.${base}-${s}`, s))].join('\n');
}

/** El color de un componente: color-scheme o, más corto, variant="danger" */
export function schemeOf(host: Element): string | null {
    const variant = host.getAttribute('variant');
    return host.getAttribute('color-scheme') ?? (variant && SCHEMES.includes(variant) ? variant : null);
}

/**
 * Puntos de corte (media queries) de Fastle: xs, sm, md, lg, xl y xxl.
 *
 * - En CSS: `@media (min-width: 768px)` (md) o las clases md-* y lg-*; además <html data-fs-bp="md"> dice el actual
 * - En JS: getBreakpoint(), isBreakpoint('md'), onBreakpointChange(fn) y mediaQuery('md', 'down')
 * - Los componentes los usan: p. ej. en xs el modal centrado sale como hoja inferior
 */

export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';

/** Ancho mínimo (px) de cada punto de corte */
export const BREAKPOINTS: Readonly<Record<Breakpoint, number>> = Object.freeze({ xs: 0, sm: 576, md: 768, lg: 992, xl: 1200, xxl: 1400 });

const ORDER = Object.keys(BREAKPOINTS) as Breakpoint[];
const hasWindow = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

/**
 * La media query de un punto de corte:
 * - 'up' (por defecto): desde ese ancho en adelante · 'down': ese y menores · 'only': solo ese tramo
 * @example mediaQuery('md') → "(min-width: 768px)" · mediaQuery('md', 'down') → "(max-width: 991.98px)"
 */
export function mediaQuery(bp: Breakpoint, dir: 'up' | 'down' | 'only' = 'up'): string {
    const min = BREAKPOINTS[bp];
    const next = ORDER[ORDER.indexOf(bp) + 1];
    const max = next ? `(max-width: ${BREAKPOINTS[next] - 0.02}px)` : '';
    const minQ = `(min-width: ${min}px)`;
    if (dir === 'up') return minQ;
    if (dir === 'down') return max || '(min-width: 0px)';
    return max ? `${minQ} and ${max}` : minQ;
}

/** El punto de corte del ancho actual de la ventana ('xs' sin ventana, p. ej. en el servidor) */
export function getBreakpoint(): Breakpoint {
    if (!hasWindow()) return 'xs';
    let cur: Breakpoint = 'xs';
    for (const bp of ORDER) if (window.matchMedia(mediaQuery(bp)).matches) cur = bp;
    return cur;
}

/** ¿El ancho actual cumple el punto de corte? (por defecto 'up': ese o mayor) */
export function isBreakpoint(bp: Breakpoint, dir: 'up' | 'down' | 'only' = 'up'): boolean {
    return hasWindow() && window.matchMedia(mediaQuery(bp, dir)).matches;
}

const listeners = new Set<(bp: Breakpoint, prev: Breakpoint) => void>();
let current: Breakpoint | null = null;
let watching = false;

function sync() {
    const bp = getBreakpoint();
    if (typeof document !== 'undefined') document.documentElement.setAttribute('data-fs-bp', bp);
    if (current && bp !== current) { const prev = current; current = bp; listeners.forEach(fn => fn(bp, prev)); }
    current = bp;
}

/** Empieza a seguir el ancho: mantiene <html data-fs-bp="…"> al día. Los componentes lo llaman solos */
export function watchBreakpoints(): void {
    if (watching || !hasWindow()) return;
    watching = true;
    for (const bp of ORDER.slice(1)) window.matchMedia(mediaQuery(bp)).addEventListener?.('change', sync);
    sync();
}

/**
 * Avisa cuando cambia el punto de corte. Devuelve la función para dejar de escuchar
 * @example const off = onBreakpointChange((bp) => menu.placement = bp === 'xs' ? 'bottom' : 'right');
 */
export function onBreakpointChange(fn: (bp: Breakpoint, prev: Breakpoint) => void): () => void {
    watchBreakpoints();
    listeners.add(fn);
    return () => listeners.delete(fn);
}

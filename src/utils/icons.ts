/**
 * Iconos de Fastle: todos son de youricons y se piden por su nombre (icon="heart"), sin registrar nada.
 *
 * - Los que usan los componentes (flechas, ×, calendario, ojo…) vienen dentro: icons-own.ts e icons-tools.ts
 * - Los demás los dibuja <your-icon>, de youricons, que descarga cada uno al usarlo (medio KB)
 * - setIconDefaults({ variant, weight, corners }) cambia el estilo de todos (los 11 estilos de youricons)
 *
 * Cada icono es un <fs-glyph name="…"> con su SVG ya dentro.
 */
import type { DrawOptions } from 'youricons';
import { OWN_ICONS } from './icons-own';
import { esc } from './helpers';

/** Cómo se dibuja un icono */
export type YiRenderOptions = Pick<DrawOptions, 'variant' | 'weight' | 'corners' | 'color' | 'secondaryColor'>;

/** Los que vienen dentro. Cada uno es un texto: por cada trazo, una letra, su grosor si no es el normal y su path */
const icons: Record<string, string> = { ...OWN_ICONS };
const known = (name: string) => Object.hasOwn(icons, name);

/** Añade los iconos de los editores y visores */
export function addIcons(more: Record<string, string>): void { Object.assign(icons, more); }

type Renderer = (icon: string, options: YiRenderOptions & { size?: number | string }, id: string) => string;
let engine: Renderer | undefined;
let styles: Promise<void> | undefined;
/** Descarga el motor de estilos de youricons y, al llegar, repasa los iconos que lo esperaban */
function loadEngine(): void {
    styles ??= import('./icons-render').then((module) => { engine = module.createSvg; refreshIcons(); }, () => { styles = undefined; });
}

let web: Promise<unknown> | undefined;
/** Descarga un icono de youricons, si aún no está. Devuelve si existe */
export async function loadIcon(name: string): Promise<boolean> {
    if (known(name)) return true;
    try { await (web ??= import('youricons/web')); } catch { web = undefined; return false; }
    if (!customElements.get('your-icon')) return false;
    // Se dibuja uno escondido: si al llegar sigue vacío, no existe
    const icon = document.createElement('your-icon');
    icon.setAttribute('name', name);
    icon.hidden = true;
    icon.style.display = 'none';
    const drawn = () => !!icon.querySelector('svg')?.childElementCount;
    document.body.append(icon);
    if (!drawn()) await new Promise<void>((done) => {
        new MutationObserver(() => done()).observe(icon, { childList: true });
        setTimeout(done, 10_000);
    });
    icon.remove();
    return drawn();
}

/** Los que ya se han pedido: así cada nombre se busca y se avisa una sola vez */
const asked = new Map<string, Promise<void>>();
function fillLater(name: string): void {
    if (!name || asked.has(name) || typeof document === 'undefined') return;
    asked.set(name, loadIcon(name).then((found) => {
        // Sin conexión se vuelve a intentar al pedirlo otra vez
        if (!found && !navigator.onLine) { asked.delete(name); return; }
        if (!found) console.warn(`fastle: no hay ningún icono "${name}"`);
        for (const el of deep(document)) {
            if (el.localName !== 'fs-glyph' || el.getAttribute('name') !== name) continue;
            el.removeAttribute('data-wait');
            (el as HTMLElement).style.minWidth = (el as HTMLElement).style.minHeight = '';
            if (!found) el.replaceChildren();
        }
    }));
}

let defaults: YiRenderOptions = {};
/**
 * Estilo de todos los iconos de Fastle (los que se dibujen a partir de ahora): variant (outline, solid, duotone…),
 * weight ('thin' … 'heavy' o un número) y corners ('sharp', 'round', 'soft', 'rounder')
 * @example setIconDefaults({ variant: 'duotone', weight: 'light' })
 */
export function setIconDefaults(opts: YiRenderOptions): void { defaults = { ...opts }; refreshIcons(); }
/** El estilo actual de los iconos (lo último que se pasó a setIconDefaults) */
export const getIconDefaults = (): YiRenderOptions => ({ ...defaults });

/** Solo el <svg> de un icono. Si no es de los que vienen dentro, el mismo HTML que iconHtml */
export function iconSvg(name: string, size: number | string = 16, opts: YiRenderOptions = {}): string {
    if (!known(name)) return name ? iconHtml(name, size, opts) : '';
    const side = /^(chevron-(left|right|first|last)|chevrons-(left|right)|arrow-(left|right))$/.test(name);
    return draw(name, size, opts, side).replace('<svg', '<svg part="icon"');
}

function draw(name: string, size: number | string, opts: YiRenderOptions, turning = false): string {
    const all = { ...defaults, ...opts };
    if (!known(name)) {
        return `<your-icon name="${esc(name)}" size="${esc(String(size))}"${Object.entries({ ...all, 'secondary-color': all.secondaryColor, secondaryColor: undefined })
            .map(([key, value]) => (value == null || String(value) === '' ? '' : ` ${key}="${esc(String(value))}"`)).join('')}></your-icon>`;
    }
    // data-yi*: para poder redibujarlo con otro estilo (refreshIcons) sin perder su tamaño ni sus opciones propias
    const own = Object.keys(opts).length ? ` data-yi-o="${esc(JSON.stringify(opts))}"` : '';
    // Los que apuntan a un lado se dan la vuelta si se escribe de derecha a izquierda (.flip-rtl)
    const flip = turning ? ' class="flip-rtl"' : '';
    return paint(name, size, all)
        .replace('<svg', `<svg aria-hidden="true" focusable="false" data-yi="${esc(name)}" data-yi-size="${esc(String(size))}"${own}${flip}`);
}

const WEIGHTS: Record<string, number> = { thin: 1, light: 1.5, regular: 2, bold: 2.5, heavy: 3 };

/** Las líneas se dibujan aquí mismo. Los demás estilos los hace el motor de youricons: hasta que llega, salen con el normal */
function paint(name: string, size: number | string, opts: YiRenderOptions): string {
    const icon = icons[name];
    const { variant = 'outline', weight = 'regular', corners = 'round', color = 'currentColor' } = opts;
    // Las letras o y n son partes rellenas
    if (variant !== 'outline' || !/^(round|sharp)$/.test(corners) || /[on]/.test(icon)) {
        if (engine) return engine(icon, { size, ...opts }, name);
        loadEngine();
    }
    const width = WEIGHTS[weight] ?? (+weight > 0 ? +weight : 2);
    const lines: Record<string, string> = {};
    for (const [, role, scale, path] of icon.matchAll(/([bfgiknorw])([\d.]*)(M[-\s\d.,aAcCehHlLmMqQsStTvVzZ]+)/g)) {
        if (/[fik]/.test(role) && scale !== '0') lines[scale] = (lines[scale] ?? '') + path;
    }
    const ends = corners === 'sharp' ? 'stroke-linecap="square"' : 'stroke-linecap="round" stroke-linejoin="round"';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${esc(color)}" ${ends}>${
        Object.entries(lines).map(([scale, path]) => `<path stroke-width="${width * (+scale || 2) / 2}" d="${path}"/>`).join('')}</svg>`;
}

/** Todos los elementos de la página, también dentro de los shadow roots de los componentes */
function* deep(root: Document | ShadowRoot | Element): Generator<Element> {
    for (const el of Array.from(root.querySelectorAll('*'))) {
        yield el;
        if (el.shadowRoot) yield* deep(el.shadowRoot);
    }
}

/**
 * Redibuja con el estilo actual los iconos que ya están en la página (setIconDefaults lo llama solo)
 */
export function refreshIcons(root: Document | ShadowRoot | Element | null = typeof document !== 'undefined' ? document : null): void {
    if (!root) return;
    for (const el of deep(root)) {
        if (el.localName === 'svg' && el.hasAttribute('data-yi')) {
            let own: YiRenderOptions = {};
            try { own = JSON.parse(el.getAttribute('data-yi-o') || '{}'); } catch { /* sin opciones propias */ }
            // El <svg> de dentro de un <fs-glyph> se dibuja con él
            if (el.parentElement?.localName !== 'fs-glyph') redraw(el, el.getAttribute('data-yi-size') || 16, own);
        } else if (el.localName === 'fs-glyph') {
            const name = el.getAttribute('name') || '';
            if (!el.childElementCount) continue; // no existe
            const size = el.getAttribute('size') || 16;
            for (const k of ['variant', 'weight', 'corners'] as const) {
                const v = defaults[k];
                if (v == null || String(v) === '') el.removeAttribute(k); else el.setAttribute(k, String(v));
            }
            el.innerHTML = draw(name, size, ownOptions(el));
            resize(el);
        }
    }
}

function attrs(name: string, size: number | string, opts: YiRenderOptions): string {
    const o = { ...defaults, ...opts };
    let a = ` name="${esc(name)}" size="${esc(String(size))}" aria-hidden="true"`;
    if (o.variant) a += ` variant="${esc(o.variant)}"`;
    if (o.weight != null) a += ` weight="${esc(String(o.weight))}"`;
    if (o.corners) a += ` corners="${esc(o.corners)}"`;
    return a;
}

/** El icono como HTML: <fs-glyph name="…"> con el SVG dentro (para plantillas con innerHTML) */
export function iconHtml(name: string, size: number | string = 16, opts: YiRenderOptions = {}): string {
    let wait = '';
    if (!known(name)) {
        // Guarda su sitio mientras se descarga, para que nada se mueva al llegar
        if (Object.keys(opts).length) wait = ` data-yi-o="${esc(JSON.stringify(opts))}"`;
        wait += ' data-wait';
        fillLater(name);
    }
    const box = typeof size === 'number' ? `${size}px` : size;
    return `<fs-glyph part="icon"${attrs(name, size, opts)}${wait} style="display:inline-flex;vertical-align:-.125em${wait ? `;min-width:${box};min-height:${box}` : ''}">${draw(name, size, opts)}</fs-glyph>`;
}

/** El icono como elemento (<fs-glyph name="…"> con el SVG dentro) */
export function iconNode(name: string, size: number | string = 16, opts: YiRenderOptions = {}): HTMLElement {
    const t = document.createElement('template');
    t.innerHTML = iconHtml(name, size, opts);
    return t.content.firstElementChild as HTMLElement;
}

/** Icono de youricons en un hueco (lo quita si no hay nombre) */
export function setIcon(slot: HTMLElement, name: string | null | undefined, size: number) {
    if (!name) { slot.replaceChildren(); return; }
    const cur = slot.firstElementChild;
    if (cur?.getAttribute('name') === name && cur.getAttribute('size') === String(size)) return;
    slot.replaceChildren(iconNode(name, size));
}

/* ---------- _icon="color: red, size: 24, weight: bold" ---------- */
/** Lo que se puede cambiar de un icono además de sus estilos */
export type IconStyle = YiRenderOptions & { size?: number | string };
export const ICON_OPTIONS = ['size', 'variant', 'weight', 'corners'];

type Styled = { size: string; own: YiRenderOptions; byPart: Record<string, IconStyle>; drawn: string };
const styled = new WeakMap<Element, Styled>();

function ownOptions(el: Element): YiRenderOptions {
    const from = el.matches('[data-yi-o]') ? el : el.querySelector('svg[data-yi-o]');
    try { return JSON.parse(from?.getAttribute('data-yi-o') || '{}'); } catch { return {}; }
}

/** Dibuja otra vez un <svg> en el mismo elemento, así quien lo tenga guardado no lo pierde */
function redraw(svg: Element, size: number | string, opts: YiRenderOptions) {
    const t = document.createElement('template');
    t.innerHTML = draw(svg.getAttribute('data-yi')!, size, opts);
    const next = t.content.firstElementChild;
    if (!next) return;
    svg.removeAttribute('data-yi-o');
    for (const { name, value } of Array.from(next.attributes)) if (!['class', 'style', 'part'].includes(name)) svg.setAttribute(name, value);
    svg.replaceChildren(...Array.from(next.childNodes));
    resize(svg);
}

/** El tamaño de _icon va también como estilo: gana al que ponga el CSS del componente */
function resize(el: Element) {
    const state = styled.get(el);
    const svg = el.localName === 'svg' ? el as SVGElement : el.querySelector('svg');
    if (!state || !svg) return;
    const size = Object.values(state.byPart).reduce<number | string | undefined>((last, { size }) => size ?? last, undefined);
    svg.style.width = svg.style.height = size === undefined ? '' : isNaN(+size) ? String(size) : `${size}px`;
}

/** Cambia el dibujo de los iconos que hay en un elemento (o del propio icono). Con {} vuelve al suyo */
export function styleIcons(root: Element, part: string, options: IconStyle): void {
    const icons = 'fs-glyph, svg[data-yi]:not(fs-glyph svg)';
    for (const el of root.matches(icons) ? [root] : Array.from(root.querySelectorAll(icons))) {
        const isSvg = el.localName === 'svg';
        let state = styled.get(el);
        if (!state) {
            if (!Object.keys(options).length) continue;
            state = { size: el.getAttribute(isSvg ? 'data-yi-size' : 'size') || '16', own: ownOptions(el), byPart: {}, drawn: '' };
            styled.set(el, state);
        }
        state.byPart[part] = options;
        const { size = state.size, ...opts }: IconStyle = Object.assign({}, state.own, ...Object.values(state.byPart));
        const drawn = JSON.stringify([size, opts]);
        // Sin cambios no se toca: el componente vigila su contenido y volvería a llamar aquí
        if (drawn === state.drawn) continue;
        state.drawn = drawn;
        if (isSvg) { redraw(el, size, opts); continue; }
        el.setAttribute('size', String(size));
        for (const key of ['variant', 'weight', 'corners'] as const) {
            const value = opts[key] ?? defaults[key];
            if (value === undefined) el.removeAttribute(key); else el.setAttribute(key, String(value));
        }
        if (el.childElementCount) el.innerHTML = draw(el.getAttribute('name') || '', size, opts);
        resize(el);
    }
}

import { FastleElement, css, define, commonText } from './utils/base';
import { createComponentSheet } from './utils/styles';

/** Un bloque del esqueleto */
export type SkeletonItem = {
    /** Ancho: número (px) o texto CSS ("50%"). Por defecto 100% */
    w?: number | string;
    /** Alto: número (px) o texto CSS. Por defecto 10 */
    h?: number | string;
    /** Redondeo: número (px), texto CSS o "full". Por defecto 10 */
    rounded?: number | string;
    /** Color del tema ("light.200", "primary.50") o un color CSS */
    bg?: string;
};

const size = (v: number | string | null | undefined, fallback: string) =>
    v == null || v === '' ? fallback : typeof v === 'number' || /^\d+(\.\d+)?$/.test(v) ? `${v}px` : v;
const radius = (v: number | string | null | undefined, fallback: string) =>
    v === 'full' ? 'var(--fs-radius-full)' : size(v, fallback);
/** "light.200" → var(--fs-light-200); cualquier otro color se deja igual */
const color = (v: string) => (/^[a-z]+([.-]\d+)?$/i.test(v) && !/^(red|blue|green|black|white|gray|grey|transparent)$/i.test(v)
    ? `var(--fs-${v.replace('.', '-')})` : v);

const skeletonSheet = createComponentSheet(css`
:host{display:block}
.skeleton{display:flex;flex-wrap:wrap;margin:calc(var(--gap) * -1)}
.skeleton-cell{padding:var(--gap);box-sizing:border-box}
.skeleton-block{position:relative;overflow:hidden;background:var(--fs-light-200);animation:fs-skeleton-pulse .8s cubic-bezier(.455,.03,.515,.955) infinite alternate}
/* Late entre 0.1 y 1 cada 800 ms, ida y vuelta */
@keyframes fs-skeleton-pulse{from{opacity:.1}to{opacity:1}}
.skeleton.skeleton-shimmer .skeleton-block{animation:none}
.skeleton.skeleton-shimmer .skeleton-block::after{content:"";position:absolute;inset:0;transform:translateX(-100%);
  background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--fs-surface) 60%,transparent),transparent);animation:fs-skeleton-shimmer 1.4s ease-in-out infinite}
@keyframes fs-skeleton-shimmer{to{transform:translateX(100%)}}
.skeleton.skeleton-none .skeleton-block{animation:none}
@media (prefers-reduced-motion: reduce){.skeleton-block,.skeleton-block::after{animation:none!important}.skeleton-block{opacity:.6}}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    .skeleton-block { min-height: 14px; border-radius: 6px; }
    .skeleton-text { min-height: 10px; border-radius: 5px; }
    .skeleton-circle { width: 48px; height: 48px; flex: none; border-radius: 50%; }
    .skeleton-wave { animation: none; }
    .skeleton-wave::after { content: ""; position: absolute; inset: 0; transform: translateX(-100%); background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--fs-surface) 60%, transparent), transparent);
        animation: fs-skeleton-shimmer 1.4s ease-in-out infinite; }
    .skeleton-round { border-radius: var(--fs-radius); }
}
`);

/**
 * Esqueleto de carga: bloques que laten (o brillan) mientras llega el contenido.
 * Sin nada, es un bloque (width / height / rounded); con lines, unas líneas de texto; con la propiedad structure,
 * los bloques que quieras.
 * @attr width, height - medidas (número = px, o CSS: "50%", "2rem"). Por defecto 100% y 10 px
 * @attr rounded - redondeo (número = px, CSS o "full")
 * @attr circle - círculo (alto = ancho; usa width)
 * @attr lines - número de líneas de texto (la última más corta)
 * @attr gap - espacio alrededor de cada bloque en px (4 por defecto: 8 px entre bloques)
 * @attr animation - pulse (por defecto), shimmer (brillo que pasa) o none
 * @csspart base, block
 * @example <fs-skeleton lines="3"></fs-skeleton>
 * @example skeleton.structure = [{ w: 48, h: 48, rounded: 'full' }, { w: '70%', h: 14 }, { h: 80 }];
 */
export class FsSkeleton extends FastleElement {
    static upgradeProps = ['structure'];
    static observedAttributes = ['width', 'height', 'rounded', 'circle', 'lines', 'gap', 'animation'];
    static sheets = [skeletonSheet];
    static parts = ['base', 'block'];
    static root = 'skeleton';
    static variants = { animation: '' };
    private base!: HTMLDivElement;
    private _structure: SkeletonItem[] | null = null;

    protected render() {
        this.base = document.createElement('div');
        this.base.className = 'skeleton';
        this.base.setAttribute('part', 'base');
        this.base.setAttribute('role', 'status');
        this.base.setAttribute('aria-busy', 'true');
        this.shadowRoot!.append(this.base);
    }

    /** Los bloques que se pintan ahora */
    private blocks(): SkeletonItem[] {
        if (this._structure?.length) return this._structure;
        const lines = Number(this.getAttribute('lines'));
        if (lines > 0) {
            const h = this.getAttribute('height') ?? 10;
            return Array.from({ length: Math.floor(lines) }, (_, i) => ({ w: i === lines - 1 && lines > 1 ? '60%' : '100%', h, rounded: this.getAttribute('rounded') ?? 10 }));
        }
        if (this.hasAttribute('circle')) {
            const w = this.getAttribute('width') ?? 48;
            return [{ w, h: w, rounded: 'full' }];
        }
        return [{ w: this.getAttribute('width') ?? '100%', h: this.getAttribute('height') ?? 10, rounded: this.getAttribute('rounded') ?? 10 }];
    }

    protected update() {
        const gap = Number(this.getAttribute('gap') ?? 4);
        this.base.style.setProperty('--gap', `${isNaN(gap) ? 4 : gap}px`);
        this.base.setAttribute('aria-label', commonText('loading'));
        this.base.replaceChildren(...this.blocks().map((b) => {
            const cell = document.createElement('div');
            cell.className = 'skeleton-cell';
            // Un círculo mide lo que dice (el hueco va por fuera): si no, el padding lo deja ovalado
            const round = b.rounded === 'full' && b.w === b.h;
            cell.style.width = round ? `calc(${size(b.w, '100%')} + var(--gap) * 2)` : size(b.w, '100%');
            const block = document.createElement('div');
            block.className = 'skeleton-block';
            block.setAttribute('part', 'block');
            block.style.height = size(b.h, '10px');
            block.style.borderRadius = radius(b.rounded, '10px');
            if (b.bg) block.style.background = color(b.bg);
            cell.append(block);
            return cell;
        }));
    }

    /** Bloques a medida: [{ w, h, rounded, bg }] */
    get structure() { return this._structure; }
    set structure(v: SkeletonItem[] | null) { this._structure = v; if (this.shadowRoot && this.base) this.update(); }
}

define('fs-skeleton', FsSkeleton);

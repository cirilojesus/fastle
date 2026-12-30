/**
 * Coloca un elemento flotante (menú, desplegable, tooltip, calendario) junto a otro, con position: fixed.
 * Si no cabe en el lado pedido, se da la vuelta; y nunca se sale de la pantalla.
 * Pensado para usarse con el Popover API (popover="auto" | "manual"): así el flotante va en la capa superior
 * y no lo corta ningún overflow ni z-index.
 */

import { isRtl } from '../i18n';

export type Side = 'top' | 'bottom' | 'left' | 'right';
export type Placement = Side | `${Side}-start` | `${Side}-end`;

export interface PositionOptions {
    placement?: Placement;
    /** Separación con el ancla, en px */
    offset?: number;
    /** Mismo ancho que el ancla (desplegables de un select) */
    matchWidth?: boolean;
    /** Margen mínimo con el borde de la pantalla */
    padding?: number;
}

const opposite: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

/** Calcula y aplica la posición. Devuelve el lado en el que quedó (útil para animar o poner una flecha) */
export function position(anchor: Element, floating: HTMLElement, opts: PositionOptions = {}): Placement {
    const { placement = 'bottom-start', offset = 6, matchWidth = false, padding = 8 } = opts;
    const vw = window.innerWidth, vh = window.innerHeight;
    const a = anchor.getBoundingClientRect();
    floating.style.position = 'fixed';
    floating.style.margin = '0';
    floating.style.inset = 'auto';
    if (matchWidth) floating.style.minWidth = `${a.width}px`;
    const f = floating.getBoundingClientRect();

    let [side, align] = placement.split('-') as [Side, 'start' | 'end' | undefined];
    // start y end son el principio y el final del texto: se cambian de derecha a izquierda
    if (align && (side === 'top' || side === 'bottom') && isRtl(anchor)) align = align === 'start' ? 'end' : 'start';
    const space = { top: a.top, bottom: vh - a.bottom, left: a.left, right: vw - a.right };
    const need = side === 'top' || side === 'bottom' ? f.height + offset : f.width + offset;
    if (space[side] < need && space[opposite[side]] > space[side]) side = opposite[side];

    let x: number, y: number;
    if (side === 'top' || side === 'bottom') {
        y = side === 'bottom' ? a.bottom + offset : a.top - offset - f.height;
        x = align === 'start' ? a.left : align === 'end' ? a.right - f.width : a.left + (a.width - f.width) / 2;
    } else {
        x = side === 'right' ? a.right + offset : a.left - offset - f.width;
        y = align === 'start' ? a.top : align === 'end' ? a.bottom - f.height : a.top + (a.height - f.height) / 2;
    }
    x = Math.max(padding, Math.min(x, vw - f.width - padding));
    y = Math.max(padding, Math.min(y, vh - f.height - padding));
    floating.style.left = `${Math.round(x)}px`;
    floating.style.top = `${Math.round(y)}px`;
    const final = (align ? `${side}-${align}` : side) as Placement;
    floating.dataset.placement = final;
    return final;
}

/** Vuelve a colocar al hacer scroll o cambiar el tamaño de la ventana. Devuelve la función para dejar de hacerlo */
export function autoUpdate(anchor: Element, floating: HTMLElement, opts: PositionOptions = {}): () => void {
    let frame = 0;
    const update = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => position(anchor, floating, opts));
    };
    position(anchor, floating, opts);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(floating);
    ro?.observe(anchor);
    return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', update, true);
        window.removeEventListener('resize', update);
        ro?.disconnect();
    };
}

/** El navegador soporta popover (Chrome 114+, Safari 17+, Firefox 125+) */
export const supportsPopover = () => typeof HTMLElement !== 'undefined' && typeof (HTMLElement.prototype as any).showPopover === 'function';

/** Muestra / oculta un elemento con popover, y si no hay soporte, con display */
export function showPopover(el: HTMLElement) {
    if (supportsPopover() && el.hasAttribute('popover') && typeof el.showPopover === 'function') { if (!el.matches(':popover-open')) el.showPopover(); }
    else el.style.display = 'block';
}
export function hidePopover(el: HTMLElement) {
    if (supportsPopover() && el.hasAttribute('popover') && typeof el.hidePopover === 'function') { if (el.matches(':popover-open')) el.hidePopover(); }
    else el.style.display = 'none';
}
/** Lo sube a la capa superior o lo baja, si se puede; que se vea o no lo lleva su clase */
export function setPopover(el: HTMLElement, on: boolean) {
    if (!supportsPopover() || !el.hasAttribute('popover')) return;
    try { if (on) el.showPopover(); else el.hidePopover(); } catch { /* ya estaba así */ }
}

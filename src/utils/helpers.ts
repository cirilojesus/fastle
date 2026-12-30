// Funciones pequeñas que usan varios componentes

/** La persona ha pedido menos movimiento en su sistema */
export const reducedMotion = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
/** Con dos decimales como mucho */
export const r2 = (n: number): number => Math.round(n * 100) / 100;
/** 7 -> "07" */
export const pad = (n: number, length = 2): string => String(n).padStart(length, '0');

/** Un texto para ponerlo dentro de HTML o de un atributo */
export const esc = (text: unknown): string => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Sin acentos ni mayúsculas: "malaga" encuentra "Málaga" */
export const normalize = (text: unknown): string => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Para ordenar: números, fechas y textos (con números dentro, "a2" < "a10"); vacíos al final */
export const compareValues = (a: unknown, b: unknown) => {
    const empty = (v: unknown) => v === null || v === undefined || v === '';
    if (empty(a) || empty(b)) return empty(a) === empty(b) ? 0 : empty(a) ? 1 : -1;
    const n = (v: unknown) => (v instanceof Date ? v.getTime() : typeof v === 'number' ? v : NaN);
    if (!Number.isNaN(n(a)) && !Number.isNaN(n(b))) return n(a) - n(b);
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
};

import { r2 } from './helpers';
/**
 * Cálculos de <fs-chart> sin DOM: escalas, marcas, paths SVG, apilado, ángulos de tarta y formato de números.
 * Se exportan para poder probarlos.
 */

/* ---------------- Tipos públicos ---------------- */

/** Clave del tema ("primary.100", "primary-100" o solo "primary") o cualquier color CSS */
export type ChartColor = string;

/** Un punto de una serie simple: número o { label, value, color } */
export type ChartDatum = number | null | { label?: string; value: number | null; color?: ChartColor };

export type ChartSeries = {
    name?: string;
    data: (number | null)[];
    color?: ChartColor;
};

/** linear, monotone (suave) o step (escalones) */
export type ChartCurve = 'linear' | 'monotone' | 'step';

export const TAU = Math.PI * 2;

/* ---------------- Colores ---------------- */

/** Paleta por defecto: los colores de marca del tema y después unos fijos que se ven en los dos modos */
export const DEFAULT_PALETTE: ChartColor[] = [
    'primary.100', 'secondary.100', 'success.100', 'warning.100', 'info.100', 'danger.100',
    '#8B5CF6', '#14B8A6', '#F97316', '#64748B',
];

const THEME_KEYS = new Set(['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'white', 'light', 'muted', 'silver',
    'gray', 'dark', 'black', 'background', 'surface', 'border', 'text', 'contrast']);

/**
 * Clave del tema → variable CSS (así cambia con el modo oscuro y con setColors); cualquier otro color se deja igual.
 * "primary.100" / "primary-100" / "primary" → "var(--fs-primary-100)"; "#f00" → "#f00"
 */
export function resolveColor(color: ChartColor | undefined | null, fallback = 'currentColor'): string {
    if (!color) return fallback;
    const m = /^([a-z]+)(?:[.-](50|100|200|muted|subtle))?$/.exec(color);
    if (m && THEME_KEYS.has(m[1])) {
        const plain = ['background', 'surface', 'border', 'text', 'contrast'].includes(m[1]);
        return `var(--fs-${m[1]}${m[2] ? `-${m[2]}` : plain ? '' : '-100'})`;
    }
    return color;
}

/* ---------------- Números ---------------- */

const numberFormatters = new Map<string, Intl.NumberFormat>();

/** El idioma de la página (o el del navegador) para Intl */
export function pageLocale(): string | undefined {
    return (typeof document !== 'undefined' && document.documentElement.lang)
        || (typeof navigator !== 'undefined' && navigator.language) || undefined;
}

function formatWithDecimals(value: number, decimals: number): string {
    const locale = pageLocale();
    const key = `${locale}|${decimals}`;
    let f = numberFormatters.get(key);
    if (!f) {
        try { f = new Intl.NumberFormat(locale, { maximumFractionDigits: decimals }); }
        catch { f = new Intl.NumberFormat(undefined, { maximumFractionDigits: decimals }); }
        numberFormatters.set(key, f);
    }
    return f.format(value);
}

/** 1234.5 → "1.234,5" (según el idioma de la página, hasta 2 decimales) */
export const defaultFormatValue = (value: number) => formatWithDecimals(value, 2);

/** Para los ejes: 1500 → "1,5k", 2300000 → "2,3M" */
export function compactNumber(value: number): string {
    const abs = Math.abs(value);
    for (const [n, suffix] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'k']] as const)
        if (abs >= n) return formatWithDecimals(value / n, 1) + suffix;
    return formatWithDecimals(value, abs < 10 ? 2 : 1);
}

/** 45.3 → "45%", 4.56 → "4,6%" */
export const formatPercentDefault = (p: number) =>
    `${formatWithDecimals(p >= 10 || p === 0 ? Math.round(p) : Math.round(p * 10) / 10, 1)}%`;

export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function niceNumber(range: number, round: boolean): number {
    const exp = Math.floor(Math.log10(range));
    const f = range / Math.pow(10, exp);
    const nice = round
        ? (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10)
        : (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10);
    return nice * Math.pow(10, exp);
}

/** Escala "bonita" para un eje: límites y marcas en números redondos (0, 25, 50...) */
export function niceScale(min: number, max: number, count = 5): { min: number; max: number; ticks: number[] } {
    if (!Number.isFinite(min) || !Number.isFinite(max)) { min = 0; max = 1; }
    if (min === max) {
        const pad = Math.abs(min) * 0.1 || 1;
        min -= min === 0 ? 0 : pad;
        max += pad;
    }
    const step = niceNumber(niceNumber(max - min, false) / Math.max(1, count - 1), true);
    const niceMin = Math.floor(min / step) * step;
    const niceMax = Math.ceil(max / step) * step;
    const decimals = Math.max(0, -Math.floor(Math.log10(step)));
    const ticks: number[] = [];
    for (let v = niceMin; v <= niceMax + step / 2; v += step) ticks.push(Number(v.toFixed(decimals)));
    return { min: niceMin, max: niceMax, ticks };
}

/**
 * Escala del eje de valores con lo visible (y las líneas de referencia, para que se vean).
 * yMin / yMax fijan los límites; includeZero (áreas y barras) obliga a que se vea el 0
 */
export function valueScale(values: number[], opts: { yMin?: number; yMax?: number; refs?: number[]; includeZero?: boolean; count?: number }) {
    const all = values.concat((opts.refs ?? []).filter(isNum));
    let lo = all.length ? Math.min(...all) : 0, hi = all.length ? Math.max(...all) : 1;
    if (opts.includeZero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
    const scale = niceScale(opts.yMin ?? lo, opts.yMax ?? hi, opts.count ?? 5);
    const min = opts.yMin ?? scale.min, max = opts.yMax ?? scale.max;
    return { min, max, ticks: scale.ticks.filter(t => t >= min - 1e-9 && t <= max + 1e-9) };
}

/* ---------------- Datos ---------------- */

export type NormalizedSeries = {
    series: ChartSeries[];
    labels: string[];
    length: number;
    /** Color por punto (solo con una serie de objetos { value, color }) */
    pointColors?: (ChartColor | undefined)[];
};

/** data simple (números u objetos) o series → series normalizadas + etiquetas + colores por punto */
export function normalizeSeries(data: ChartDatum[] | undefined | null, series: ChartSeries[] | undefined | null, labels?: string[] | null): NormalizedSeries {
    if (series?.length) {
        const clean = series.map(s => ({ ...s, data: (s.data ?? []).map(v => (isNum(v) ? v : null)) }));
        const length = Math.max(0, ...clean.map(s => s.data.length));
        return { series: clean, labels: labels ?? [], length };
    }
    const items = data ?? [];
    const values = items.map(d => (d == null ? null : typeof d === 'number' ? (isNum(d) ? d : null) : isNum(d.value) ? d.value : null));
    const pointColors = items.map(d => (d && typeof d === 'object' ? d.color : undefined));
    const itemLabels = items.map((d, i) => (d && typeof d === 'object' && d.label != null ? d.label : labels?.[i] ?? ''));
    return { series: [{ data: values }], labels: itemLabels, length: values.length, pointColors: pointColors.some(Boolean) ? pointColors : undefined };
}

/** Totales por categoría para barras apiladas (positivos y negativos por separado) */
export function stackSums(series: ChartSeries[], length: number): { pos: number; neg: number }[] {
    return Array.from({ length }, (_, i) => series.reduce((acc, s) => {
        const v = s.data[i];
        if (isNum(v)) { if (v >= 0) acc.pos += v; else acc.neg += v; }
        return acc;
    }, { pos: 0, neg: 0 }));
}

/**
 * Tramos de cada barra apilada: [desde, hasta] en valores. Los positivos se apilan hacia arriba y los negativos
 * hacia abajo, cada uno por su lado. null donde no hay valor
 */
export function stackSegments(series: ChartSeries[], length: number): ([number, number] | null)[][] {
    const pos = new Array<number>(length).fill(0), neg = new Array<number>(length).fill(0);
    return series.map(s => Array.from({ length }, (_, i) => {
        const v = s.data[i];
        if (!isNum(v)) return null;
        if (v >= 0) { const a = pos[i]; pos[i] += v; return [a, pos[i]] as [number, number]; }
        const a = neg[i]; neg[i] += v; return [a, neg[i]] as [number, number];
    }));
}

/* ---------------- Paths ---------------- */


function segmentPath(xs: number[], ys: number[], a: number, b: number, curve: ChartCurve, base?: number): string {
    let d = `M${r2(xs[a])},${r2(ys[a])}`;
    if (curve === 'step') {
        for (let i = a + 1; i <= b; i++) d += `H${r2(xs[i])}V${r2(ys[i])}`;
    } else if (curve === 'monotone' && b - a >= 2) {
        // Cúbica monótona (Fritsch-Carlson): suave, sin pasarse por encima o por debajo de los valores
        const n = b - a + 1;
        const m: number[] = [];
        const t: number[] = [];
        for (let i = 0; i < n - 1; i++) {
            const dx = xs[a + i + 1] - xs[a + i];
            m.push(dx === 0 ? 0 : (ys[a + i + 1] - ys[a + i]) / dx);
        }
        t.push(m[0]);
        for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
        t.push(m[n - 2]);
        for (let i = 0; i < n - 1; i++) {
            if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
            const p = t[i] / m[i];
            const q = t[i + 1] / m[i];
            const s = p * p + q * q;
            if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * p * m[i]; t[i + 1] = k * q * m[i]; }
        }
        for (let i = 0; i < n - 1; i++) {
            const x0 = xs[a + i], x1 = xs[a + i + 1], y0 = ys[a + i], y1 = ys[a + i + 1];
            const dx = (x1 - x0) / 3;
            d += `C${r2(x0 + dx)},${r2(y0 + t[i] * dx)},${r2(x1 - dx)},${r2(y1 - t[i + 1] * dx)},${r2(x1)},${r2(y1)}`;
        }
    } else {
        for (let i = a + 1; i <= b; i++) d += `L${r2(xs[i])},${r2(ys[i])}`;
    }
    if (base != null) d += `L${r2(xs[b])},${r2(base)}L${r2(xs[a])},${r2(base)}Z`;
    return d;
}

/**
 * Path de una línea por los puntos (xs[i], ys[i]); un y null corta la línea (hueco).
 * Con `base`, cada tramo se cierra hasta esa altura (área).
 */
export function linePath(xs: number[], ys: (number | null)[], curve: ChartCurve = 'linear', base?: number): string {
    let d = '';
    let start = -1;
    for (let i = 0; i <= ys.length; i++) {
        const y = i < ys.length ? ys[i] : null;
        if (y != null && start < 0) start = i;
        if ((y == null || i === ys.length) && start >= 0) {
            d += segmentPath(xs, ys as number[], start, i - 1, curve, base);
            start = -1;
        }
    }
    return d;
}

/** Porción de tarta o de donut entre dos ángulos (radianes, 0 = arriba, sentido horario) */
export function arcPath(cx: number, cy: number, r: number, inner: number, a0: number, a1: number): string {
    const sweep = a1 - a0;
    if (sweep <= 0.0001) return '';
    const pt = (radius: number, a: number) => `${r2(cx + radius * Math.sin(a))},${r2(cy - radius * Math.cos(a))}`;
    if (sweep >= TAU - 0.0001) {
        // Círculo completo: dos medias vueltas (un arco SVG no puede empezar y acabar en el mismo punto)
        const ring = `M${pt(r, 0)}A${r2(r)},${r2(r)} 0 1 1 ${pt(r, Math.PI)}A${r2(r)},${r2(r)} 0 1 1 ${pt(r, 0)}Z`;
        return inner > 0 ? ring + `M${pt(inner, 0)}A${r2(inner)},${r2(inner)} 0 1 0 ${pt(inner, Math.PI)}A${r2(inner)},${r2(inner)} 0 1 0 ${pt(inner, 0)}Z` : ring;
    }
    const large = sweep > Math.PI ? 1 : 0;
    if (inner <= 0) return `M${r2(cx)},${r2(cy)}L${pt(r, a0)}A${r2(r)},${r2(r)} 0 ${large} 1 ${pt(r, a1)}Z`;
    return `M${pt(r, a0)}A${r2(r)},${r2(r)} 0 ${large} 1 ${pt(r, a1)}L${pt(inner, a1)}A${r2(inner)},${r2(inner)} 0 ${large} 0 ${pt(inner, a0)}Z`;
}

/* ---------------- Tarta ---------------- */

export type PieDatum = number | { label?: string; value: number; color?: ChartColor };
export type PieItem = { label: string; value: number; color: ChartColor; index: number; others?: boolean };

/**
 * Porciones de la tarta: los valores 0, negativos o vacíos valen 0 (no se dibujan). Con groupSmall, las que no
 * llegan a ese porcentaje se juntan al final en una porción "Otros" (si hay al menos dos que juntar)
 */
export function pieItems(data: PieDatum[], opts: { labels?: string[]; palette?: ChartColor[]; groupSmall?: number; othersLabel?: string; hidden?: Set<number> } = {}): { items: PieItem[]; total: number } {
    const palette = opts.palette?.length ? opts.palette : DEFAULT_PALETTE;
    let items: PieItem[] = data.map((d, i) => {
        const o = typeof d === 'number' ? { value: d } as { label?: string; value: number; color?: ChartColor } : (d ?? { value: 0 });
        const value = isNum(o.value) && o.value > 0 && !opts.hidden?.has(i) ? o.value : 0;
        return { label: o.label ?? opts.labels?.[i] ?? '', value, color: o.color ?? palette[i % palette.length], index: i };
    });
    let total = items.reduce((a, b) => a + b.value, 0);
    if (opts.groupSmall && total) {
        const small = items.filter(it => it.value > 0 && (it.value / total) * 100 < opts.groupSmall!);
        if (small.length > 1) {
            items = items.filter(it => !small.includes(it));
            items.push({ label: opts.othersLabel ?? 'Otros', value: small.reduce((a, b) => a + b.value, 0), color: 'silver.100', index: -1, others: true });
        }
    }
    total = items.reduce((a, b) => a + b.value, 0);
    return { items, total };
}

/** Ángulos [inicio, fin] de cada porción, en radianes desde startAngle (grados, 0 = arriba, sentido horario) */
export function pieAngles(values: number[], startAngle = 0): [number, number][] {
    const total = values.reduce((a, b) => a + (b > 0 ? b : 0), 0);
    let acc = (startAngle * Math.PI) / 180;
    return values.map(v => {
        const a = total && v > 0 ? (v / total) * TAU : 0;
        const out: [number, number] = [acc, acc + a];
        acc += a;
        return out;
    });
}

/** La porción bajo el punto (x, y), o -1. dx/dy relativos al centro */
export function pieHit(angles: [number, number][], dx: number, dy: number): number {
    const a = Math.atan2(dx, -dy);
    return angles.findIndex(([a0, a1]) => a1 - a0 > 0 && ((((a - a0) % TAU) + TAU) % TAU) < a1 - a0);
}

/* ---------------- Texto ---------------- */

/** Ancho aproximado de un texto (sin medir): suficiente para reservar el hueco de los ejes */
export const textWidth = (text: string, fontSize: number) => text.length * fontSize * 0.58;

/** Cada cuántas etiquetas se dibuja una para que no se pisen */
export function labelEvery(labels: string[], fontSize: number, step: number): number {
    const maxW = Math.max(0, ...labels.map(l => textWidth(l, fontSize)));
    return Math.max(1, Math.ceil((maxW + 8) / Math.max(1, step)));
}

/** Etiqueta del eje X centrada en x, pero sin salirse del gráfico por los lados */
export function xLabelAnchor(x: number, text: string, fs: number, width: number): 'start' | 'middle' | 'end' {
    const w = textWidth(text, fs);
    return x - w / 2 < 0 ? 'start' : x + w / 2 > width ? 'end' : 'middle';
}

/* ---------------- Zoom ---------------- */

/** Ventana visible en el eje de categorías, en índices (en líneas el ancho completo es n - 1; en barras, n) */
export type Viewport = { start: number; span: number };

export function clampViewport(v: Viewport, full: number, maxZoom = 10): Viewport {
    const minSpan = Math.min(full, Math.max(2, full / Math.max(1, maxZoom)));
    const span = Math.min(full, Math.max(minSpan, v.span));
    return { span, start: Math.min(full - span, Math.max(0, v.start)) };
}

/** Rango de índices visibles (lo que se emite en fs-zoom-change) */
export function viewportRange(v: Viewport, slots: boolean): { start: number; end: number } {
    return slots
        ? { start: Math.floor(v.start + 1e-6), end: Math.ceil(v.start + v.span - 1e-6) - 1 }
        : { start: Math.ceil(v.start - 1e-6), end: Math.floor(v.start + v.span + 1e-6) };
}

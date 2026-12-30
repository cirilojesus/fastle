import { FastleElement, applyScheme, css, define, focusRing, tr, uid, setAttr, toBool } from './utils/base';
import { createComponentSheet } from './utils/styles';
import './spinner';
import {
    DEFAULT_PALETTE, TAU, arcPath, clampViewport, compactNumber, defaultFormatValue, formatPercentDefault, isNum, labelEvery,
    linePath, normalizeSeries, pieAngles, pieHit, pieItems, resolveColor, stackSegments, stackSums, textWidth, valueScale,
    viewportRange, xLabelAnchor,
} from './utils/chart-math';
import type { ChartColor, ChartCurve, ChartDatum, ChartSeries, PieDatum, PieItem, Viewport } from './utils/chart-math';
import { reducedMotion, r2 } from './utils/helpers';

export {
    DEFAULT_PALETTE, arcPath, compactNumber, linePath, niceScale, normalizeSeries, pieAngles, pieItems, resolveColor,
    stackSegments, stackSums, valueScale,
} from './utils/chart-math';
export type { ChartColor, ChartCurve, ChartDatum, ChartSeries, PieDatum } from './utils/chart-math';

/* ---------------- Tipos públicos ---------------- */

export type ChartType = 'line' | 'area' | 'sparkline' | 'bar' | 'column' | 'horizontalBar' | 'pie' | 'donut' | 'progress';

/** Lo que se selecciona en un gráfico de ejes (líneas, áreas y barras): detail del evento select */
export type ChartSelection = {
    index: number;
    label?: string;
    values: { name?: string; value: number | null; color: string }[];
};

/** Lo que se selecciona en una tarta o donut: detail del evento select */
export type PieSelection = { index: number; label?: string; value: number; percent: number; color: string };

/** Línea de referencia (objetivo, media, límite...) en un valor del eje de valores */
export type ChartReferenceLine = { value: number; label?: string; color?: ChartColor; dashed?: boolean; strokeWidth?: number };

/** Índices visibles con zoom: detail del evento zoom-change (null = todo) */
export type ChartZoomRange = { start: number; end: number };

/** Lo que puede devolver un formateador de contenido: texto (se escapa) o un nodo */
export type ChartContent = string | Node;

/* ---------------- Opciones ---------------- */

type Opts = {
    type: ChartType;
    width?: number; height?: number; aspectRatio?: number;
    animate: boolean; duration: number;
    legend?: boolean; legendPosition: 'top' | 'bottom'; legendToggle: boolean;
    loading: boolean; emptyText?: string;
    // ejes
    yMin?: number; yMax?: number; yTicks: number;
    showGrid: boolean; showXAxis: boolean; showYAxis: boolean;
    showValues?: boolean | 'percent' | 'value';
    tooltip?: boolean; zoomable: boolean; maxZoom: number; visiblePoints?: number;
    // líneas
    curve: ChartCurve; strokeWidth: number; dots?: boolean; dotSize: number; area: boolean; gradient: boolean; fillOpacity: number;
    // barras
    horizontal: boolean; stacked: boolean; barRadius?: number; barGap: number;
    // tarta
    size?: number; innerRadius: number; padAngle: number; startAngle: number; legendValue: 'percent' | 'value' | 'none';
    selectedOffset: number; groupSmall?: number; othersLabel?: string;
    // progreso
    value: number; max: number; thickness: number; color: string; trackColor: string; half: boolean; showValue: boolean; label?: string;
};

// Lo que cambia cada tipo (los atributos van por encima)
const TYPE_DEFAULTS: Record<ChartType, Partial<Opts>> = {
    line: {},
    area: { area: true, curve: 'monotone' },
    sparkline: { height: 40, showGrid: false, showXAxis: false, showYAxis: false, tooltip: false, dots: false, curve: 'monotone', strokeWidth: 1.5 },
    bar: {},
    column: { horizontal: false },
    horizontalBar: { horizontal: true },
    pie: { showValues: 'percent' },
    donut: { innerRadius: 0.62, padAngle: 1.5 },
    progress: {},
};

const TYPES: Record<string, ChartType> = {
    line: 'line', area: 'area', sparkline: 'sparkline', bar: 'bar', column: 'column', horizontalbar: 'horizontalBar',
    'horizontal-bar': 'horizontalBar', pie: 'pie', donut: 'donut', progress: 'progress',
};

/** Ancho cuando no hay `width` y el contenedor no mide nada (sin layout, en SSR o en tests) */
const DEFAULT_WIDTH = 600;
const FS = 11;
const SVG_NS = 'http://www.w3.org/2000/svg';

type Anim = { key: string; to: number[]; base: number[]; apply: (v: number[]) => void };
type LegendItem = { label: string; color: string; value?: string; index: number; hidden: boolean; toggle: boolean };
type DrawResult = {
    empty: boolean;
    height: number;
    dataKey: string;
    geomKey: string;
    legend?: LegendItem[] | null;
    summary: string;
    table?: { head: string[]; rows: string[][] };
    tip?: { x: number; y: number; content: ChartContent } | null;
};
type Resolved = {
    series: ChartSeries[]; labels: string[]; length: number; pointColors?: (ChartColor | undefined)[];
    names: string[]; colors: string[]; visible: number[];
};
type Geo = {
    kind: 'cartesian' | 'pie';
    plotL: number; plotW: number; full: number; slots: boolean; zoomable: boolean; pannable: boolean; view: Viewport;
    count: number;
    pick: (x: number, y: number) => number | null;
};

/* ---------------- Utilidades de DOM ---------------- */

function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number | undefined> = {}, cls?: string): SVGElementTagNameMap[K] {
    const el = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
    for (const k in attrs) if (attrs[k] !== undefined) el.setAttribute(k, String(attrs[k]));
    if (cls) el.setAttribute('class', cls);
    return el;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
}

const svgText = (x: number, y: number, text: string, cls: string, anchor: 'start' | 'middle' | 'end' = 'middle') => {
    const t = s('text', { x: r2(x), y: r2(y), 'text-anchor': anchor }, cls);
    t.textContent = text;
    return t;
};


/** Atributo con JSON (data='[1,2,3]') o lista separada por comas (labels="Ene, Feb, Mar") */
function parseList(v: string | null, numbers = false): any[] | undefined {
    if (v == null || !v.trim()) return undefined;
    try {
        const j = JSON.parse(v);
        if (Array.isArray(j)) return j;
    } catch { /* no es JSON: lista con comas */ }
    const parts = v.split(',').map(p => p.trim());
    return numbers ? parts.map(p => (p === '' || !Number.isFinite(Number(p)) ? null : Number(p))) : parts;
}

const chartSheet = createComponentSheet(css`
:host{display:block;contain:inline-size;color:var(--fs-text);font-size:12px;line-height:1.4}
:host([type="progress"]){display:inline-block;contain:none}
.chart{display:flex;flex-direction:column;gap:8px}
/* Los ejes y las series van siempre de izquierda a derecha */
.chart-plot{direction:ltr;position:relative;border-radius:var(--fs-radius);outline:none;touch-action:pan-y;user-select:none;-webkit-user-select:none}
.chart-plot:focus-visible{${focusRing}}
:where(:host) svg{display:block;overflow:visible}
:where(:host) text{font-family:var(--fs-font);font-size:${FS}px}
.chart-grid{stroke:var(--fs-border);stroke-width:1;stroke-dasharray:4 4;fill:none}
.chart-axis{fill:var(--fs-silver-100)}
.chart-zero{stroke:var(--fs-silver-100);stroke-width:1}
.chart-cross{stroke:var(--fs-silver-100);stroke-width:1;stroke-dasharray:3 3}
/* halo del color de la superficie: el texto se lee aunque pise una barra o una línea */
.chart-val,.chart-ref{font-weight:600;paint-order:stroke;stroke:var(--fs-surface);stroke-width:3px;stroke-linejoin:round}
.chart-val{fill:var(--fs-text-muted)}
.chart-dot{stroke:var(--fs-surface);stroke-width:1.5}
.chart-hl{stroke:var(--fs-surface);stroke-width:2}
.chart-line{fill:none;stroke-linejoin:round;stroke-linecap:round}
.chart-bar,.chart-slice{transition:opacity var(--fs-duration)}
.chart-pv{fill:var(--fs-contrast);font-weight:700;pointer-events:none}
.chart-track{fill:none;stroke:var(--fs-light-100)}
.chart-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 8px}
.chart-legend[hidden]{display:none}
.chart-legend.chart-top{order:-1}
.chart-li{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;padding:2px 4px;border-radius:var(--fs-radius);
  font-size:12px;color:var(--fs-text-muted);transition:opacity var(--fs-duration),box-shadow var(--fs-duration)}
button.chart-li{cursor:pointer}
button.chart-li:hover{color:var(--fs-text)}
button.chart-li:focus-visible{${focusRing}}
.chart-li[aria-pressed="false"]{opacity:.45}
.chart-li[aria-pressed="false"] .chart-ll{text-decoration:line-through}
.chart-sw{width:10px;height:10px;border-radius:50%;flex:none}
.chart-li b{color:var(--fs-text);font-weight:700}
.chart-tip{position:absolute;left:0;top:0;z-index:2;pointer-events:none;padding:6px 10px;border-radius:var(--fs-radius);
  background:var(--fs-dark-100);color:var(--fs-background);font-size:12px;white-space:nowrap;
  opacity:0;visibility:hidden;transition:opacity 120ms}
.chart-tip.chart-on{opacity:1;visibility:visible}
.chart-tt{font-size:11px;opacity:.72;margin-bottom:2px}
.chart-tr{display:flex;align-items:center;gap:6px}
.chart-tr i{width:8px;height:8px;border-radius:50%;flex:none}
.chart-tr b{font-weight:700}
.chart-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center}
.chart-center:empty{display:none}
.chart-cv{font-weight:700;color:var(--fs-text);line-height:1.15;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chart-cl{font-size:11px;color:var(--fs-text-muted);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chart-state{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 12px;text-align:center;color:var(--fs-silver-100);font-size:14px}
.chart-state[hidden]{display:none}
/* Solo para lectores de pantalla. A la izquierda: en móvil no ensancha la página */
.chart-sr{position:absolute!important;left:0;top:0;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:normal;border:0}
@media (prefers-reduced-motion: reduce){.chart-bar,.chart-slice,.chart-tip,.chart-li{transition:none}}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <ul class="chart-columns"><li style="--v: .8">Ene <b>80</b></li> … </ul>   --v va de 0 a 1 */
    .chart-columns, .chart-rows { margin: 0; padding: 0; list-style: none; font-size: 12px; color: var(--fs-text-muted); }
    .chart-columns { display: flex; gap: 10px; height: var(--height, 200px); }
    .chart-columns > li { flex: 1; min-width: 0; display: grid; grid-template-rows: auto 1fr auto; text-align: center; }
    .chart-columns > li::before { content: ""; order: 1; align-self: end; height: calc(var(--v) * 100%); min-height: 2px; border-radius: 6px 6px 0 0; background: var(--c, var(--fs-primary-100)); }
    .chart-columns > li > b { order: 0; color: var(--fs-text); }
    .chart-columns > li > span { order: 2; padding-top: 6px; }
    .chart-rows { display: grid; gap: 10px; }
    .chart-rows > li { display: grid; grid-template-columns: 90px 1fr auto; align-items: center; gap: 10px; }
    .chart-rows > li::before { content: ""; order: 1; height: 14px; width: calc(var(--v) * 100%); min-width: 2px; border-radius: 4px; background: var(--c, var(--fs-primary-100)); }
    .chart-rows > li > b { order: 2; color: var(--fs-text); }
    /* <div class="chart-donut" style="--v: .72"><b>72 %</b></div> */
    .chart-donut { width: var(--size, 120px); aspect-ratio: 1; display: grid; place-items: center; border-radius: 50%; color: var(--fs-text); font-size: 20px;
        background: radial-gradient(var(--fs-surface) 0 58%, transparent 59%), conic-gradient(var(--c, var(--fs-primary-100)) calc(var(--v) * 360deg), var(--fs-light-100) 0); }
    /* chart-donut con varios trozos: --slices es la lista de colores de conic-gradient */
    .chart-donut { background: radial-gradient(var(--fs-surface) 0 58%, transparent 59%), conic-gradient(var(--slices, var(--c, var(--fs-primary-100)) calc(var(--v) * 360deg), var(--fs-light-100) 0)); text-align: center; }
    .chart-donut small { display: block; font-size: 11px; font-weight: 400; color: var(--fs-text-muted); }
    /* chart-half: medio anillo */
    .chart-half { width: var(--size, 180px); aspect-ratio: 2; display: grid; place-items: end center; border-radius: 999px 999px 0 0; color: var(--fs-text); font-size: 20px; text-align: center; line-height: 1.2;
        background: radial-gradient(circle at 50% 100%, var(--fs-surface) 0 58%, transparent 59%), conic-gradient(from -90deg at 50% 100%, var(--c, var(--fs-primary-100)) calc(var(--v) * 180deg), var(--fs-light-100) 0 180deg, transparent 0); }
    .chart-half small { display: block; font-size: 11px; color: var(--fs-text-muted); }
    /* chart-stacked: cada <i style="--v:.4"> de la columna es un trozo */
    .chart-stacked > li::before { content: none; }
    .chart-stacked > li > div { order: 1; display: flex; flex-direction: column-reverse; min-height: 0; }
    .chart-stacked i { height: calc(var(--v) * 100%); background: var(--c, var(--fs-primary-100)); }
    .chart-stacked i:last-child { border-radius: 6px 6px 0 0; }
    /* <svg class="chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="…">: líneas y áreas */
    .chart-svg { display: block; width: 100%; height: var(--height, 200px); background: linear-gradient(var(--fs-border) 1px, transparent 1px) 0 0 / 100% 25%; border-bottom: 1px solid var(--fs-border); overflow: visible; }
    .chart-svg :is(polyline, line) { fill: none; stroke: var(--c, var(--fs-primary-100)); stroke-width: 2.5px; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
    .chart-svg line { stroke-width: 1.5px; stroke-dasharray: 5 5; }
    .chart-svg polygon { fill: var(--c, var(--fs-primary-100)); opacity: .15; }
    .chart-spark { background: none; border: 0; }
    .chart-names { display: flex; justify-content: space-between; margin: 6px 0 0; padding: 0; list-style: none; font-size: 12px; color: var(--fs-text-muted); }
    .chart-keys { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 16px; margin: 10px 0 0; padding: 0; list-style: none; font-size: 13px; color: var(--fs-text-muted); }
    .chart-keys > li::before { content: ""; display: inline-block; width: 10px; height: 10px; margin-inline-end: 6px; border-radius: 3px; background: var(--c, var(--fs-primary-100)); }
    /* Con ejes: <figure class="chart-box"><ul class="chart-scale">…</ul><svg class="chart-svg">…</svg><ul class="chart-names">…</ul><ul class="chart-keys">…</ul></figure> */
    .chart-box { direction: ltr; --height: 200px; display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 8px; margin: 0; padding-top: 10px; }
    .chart-box > :is(.chart-names, .chart-svg, .chart-columns) { grid-column: 2; }
    .chart-box > .chart-keys { grid-column: 1 / -1; }
    .chart-scale { grid-row: 1; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; height: calc(var(--height) + 1.4em); margin: -.7em 0; padding: 0; list-style: none; font-size: 11px; line-height: 1.4; text-align: right; color: var(--fs-text-subtle); }
    .chart-box > .chart-svg { grid-row: 1; background: repeating-linear-gradient(90deg, var(--fs-surface) 0 4px, transparent 4px 8px), linear-gradient(var(--fs-border) 1px, transparent 1px) 0 0 / 100% calc(100% / var(--lines, 4)); border-bottom: 1px dashed var(--fs-border); }
    .chart-svg path { fill: none; stroke: var(--c, var(--fs-primary-100)); stroke-width: 2px; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
    .chart-svg .chart-dots { stroke-width: 7px; }
    .chart-svg .chart-area { stroke: none; opacity: .8; }
    .chart-box > .chart-names { font-size: 11px; color: var(--fs-text-subtle); }
    .chart-box > .chart-names > li { position: relative; display: flex; justify-content: center; width: 0; white-space: nowrap; }
    /* El valor al pasar el ratón: data-tip en cada nombre del eje */
    .chart-names > li[data-tip]::before { content: ""; position: absolute; bottom: 100%; left: calc(var(--hit, 40px) / -2); width: var(--hit, 40px); height: calc(var(--height) + 6px); background: linear-gradient(var(--fs-silver-100) 0 0) center / 1px 100% no-repeat; opacity: 0; }
    .chart-names > li[data-tip]::after { position: absolute; z-index: 2; bottom: calc(100% + var(--height) * .55); left: 0; padding: 6px 10px; transform: translateX(-50%); border-radius: var(--fs-radius); background: var(--fs-text); color: var(--fs-background); font-size: 12px; white-space: pre; opacity: 0; pointer-events: none; }
    .chart-names > li:last-child[data-tip]::after { transform: translateX(-100%); }
    .chart-names > li:first-child[data-tip]::after { transform: none; }
    .chart-names > li[data-tip]:hover::before, .chart-names > li[data-tip]:hover::after { opacity: 1; }
    .chart-names > li[data-tip]:hover::after { content: attr(data-tip); }
    .chart-names > li:nth-last-child(2)[data-tip]::after { transform: translateX(-85%); }
    .chart-box > .chart-names > li:last-child { justify-content: flex-end; }
    .chart-names > li:last-child[data-tip]::before { left: calc(var(--hit, 40px) * -1); background-position: right; }
    /* Ocultar una serie desde la leyenda: <label><input type="checkbox" checked>Ventas</label> y data-serie="1" en su línea */
    .chart-keys label { cursor: pointer; }
    .chart-keys input { position: absolute; opacity: 0; pointer-events: none; }
    .chart-keys > li:has(input:not(:checked)) { opacity: .45; text-decoration: line-through; }
    .chart-keys > li:has(:focus-visible) { outline: 2px solid var(--fs-primary-100); border-radius: 4px; }
    ${[1, 2, 3, 4].map((n) => `.chart-box:has(.chart-keys > li:nth-child(${n}) input:not(:checked)) [data-serie="${n}"]`).join(', ')} { display: none; }
    .chart-keys > li::before { border-radius: 50%; }
    .chart-keys > li { display: inline-flex; align-items: center; }
    .chart-keys b { margin-inline-start: 6px; color: var(--fs-text); }
    /* chart-donut: --hole es el hueco. chart-round: puntas redondas */
    .chart-donut, .chart-half { position: relative; --hole: 80%; }
    .chart-donut { background: radial-gradient(closest-side, var(--fs-surface) calc(var(--hole) - .5px), transparent var(--hole)), conic-gradient(var(--slices, var(--c, var(--fs-primary-100)) calc(var(--v) * 360deg), var(--fs-light-100) 0)); }
    .chart-half { --hole: 87%; }
    .chart-round { --cap: calc((100% - var(--hole)) / 4); }
    .chart-half { background: radial-gradient(50% 100% at 50% 100%, var(--fs-surface) calc(var(--hole) - .5px), transparent var(--hole)), conic-gradient(from -90deg at 50% 100%, var(--c, var(--fs-primary-100)) calc(var(--v) * 180deg), var(--fs-light-100) 0 180deg, transparent 0); }
    .chart-donut > b, .chart-half > b { position: relative; z-index: 1; line-height: 1.25; }
    .chart-round::before, .chart-round::after { content: ""; position: absolute; inset: 0; background: radial-gradient(circle closest-side at 50% var(--cap), var(--c, var(--fs-primary-100)) 96%, transparent); }
    .chart-round::after { transform: rotate(calc(var(--v) * 360deg)); }
    .chart-half.chart-round::before, .chart-half.chart-round::after { bottom: -100%; background: radial-gradient(circle closest-side at var(--cap) 50%, var(--c, var(--fs-primary-100)) 96%, transparent); }
    .chart-half.chart-round::before { background: radial-gradient(circle closest-side at var(--cap) 50%, var(--c, var(--fs-primary-100)) 96%, transparent), radial-gradient(circle closest-side at calc(100% - var(--cap)) 50%, var(--fs-light-100) 96%, transparent); }
    .chart-half.chart-round::after { transform: rotate(calc(var(--v) * 180deg)); }
    /* chart-stacked: el total va justo encima de cada columna */
    .chart-stacked { --plot: calc(var(--height, 200px) - 24px); background: repeating-linear-gradient(90deg, var(--fs-surface) 0 4px, transparent 4px 8px) 0 0 / 100% var(--plot) no-repeat, linear-gradient(var(--fs-border) 1px, transparent 1px) 0 0 / 100% calc(var(--plot) / var(--lines, 4)); }
    .chart-stacked { gap: 7%; padding-inline: 3%; }
    .chart-stacked > li { display: flex; flex-direction: column; justify-content: flex-end; }
    .chart-stacked > li > b { font-size: 11px; color: var(--fs-text-muted); }
    .chart-stacked > li > span { flex: none; height: 24px; box-sizing: border-box; font-size: 11px; color: var(--fs-text-subtle); }
    .chart-stacked i { height: calc(var(--v) * var(--plot)); }
    .chart-stacked i:last-child { border-radius: 2px 2px 0 0; }
    .chart-box:has(> .chart-stacked) > .chart-scale { height: calc(var(--height) - 24px + 1.4em); }
    /* chart-rows: el valor va al final de su barra */
    .chart-rows { gap: 12px; }
    .chart-rows > li { display: flex; gap: 6px; }
    .chart-rows > li > span { order: 0; flex: none; width: 64px; text-align: right; }
    .chart-rows > li::before { flex: none; width: calc(var(--v) * (100% - 120px)); height: 26px; border-radius: 4px; }
    .chart-rows > li > b { color: var(--fs-text-muted); }
    /* El texto de una línea de referencia: <span class="chart-ref" style="--y: .5">Objetivo</span>. --y va de 0 (arriba) a 1 */
    .chart-box > .chart-ref { grid-area: 1 / 2; place-self: start end; margin: calc(var(--y) * var(--height) - 17px) 2px 0 0; font-size: 11px; color: var(--c, var(--fs-text-muted)); }
}
`);

/**
 * Gráficos: líneas, áreas, sparkline, barras (verticales, horizontales, agrupadas o apiladas), tarta, donut y
 * progreso circular. SVG, responsive, con tooltip, leyenda,
 * animación de entrada, zoom y modo oscuro automático.
 *
 * Los datos van por propiedad (o por atributo en JSON); las opciones simples, por atributo.
 * @attr type - line (por defecto), area, sparkline, bar, column, horizontalBar, pie, donut, progress
 * @attr width, height, aspect-ratio - tamaño (por defecto, el ancho del contenedor y 220 px de alto)
 * @attr colors - paleta (JSON o con comas): claves del tema ("primary", "success.100") o colores CSS
 * @attr animated - "false" quita la animación (también se quita con prefers-reduced-motion).
 * @attr duration - duración de la animación en ms (600; 700 en tarta y progreso)
 * @attr legend, legend-position, legend-toggle - leyenda (por defecto con varias series y en tarta), top/bottom, y "false" para que no oculte series al pulsar
 * @attr loading, empty-text - indicador de carga / texto sin datos
 * @attr y-min, y-max, y-ticks, show-grid, show-x-axis, show-y-axis, show-values, tooltip - ejes y valores
 * @attr zoomable, max-zoom, visible-points - zoom (Ctrl/⌘ + rueda o pellizco), arrastrar para desplazar, doble clic lo quita
 * @attr curve, stroke-width, dots, dot-size, area, gradient, fill-opacity - líneas y áreas
 * @attr horizontal, stacked, bar-radius, bar-gap - barras
 * @attr size, inner-radius, pad-angle, start-angle, legend-value, center-label, selected-offset, group-small, others-label - tarta y donut
 * @attr value, max, thickness, color, track-color, half, show-value, label - progreso
 * @fires select - al seleccionar un punto, barra o porción (detail: ChartSelection | PieSelection | null)
 * @fires zoom-change - al cambiar el zoom (detail: { start, end } | null)
 * @csspart base, plot, legend, tooltip, center
 * @example <fs-chart type="line" labels="Ene, Feb, Mar" data="[10, 40, 25]"></fs-chart>
 * @example chart.series = [{ name: 'Online', data: [4, 6] }, { name: 'Tienda', data: [7, 5] }]
 * @example <fs-chart type="progress" value="65" label="Completado"></fs-chart>
 */
export class FsChart extends FastleElement {
    static upgradeProps = ['data', 'series', 'labels', 'colors', 'referenceLines', 'formatValue', 'formatYLabel', 'formatLabel',
        'formatPercent', 'renderTooltip', 'centerLabel'];
    static observedAttributes = ['type', 'data', 'series', 'labels', 'colors', 'reference-lines', 'width', 'height', 'aspect-ratio',
        'animated', 'animate', 'duration', 'legend', 'legend-position', 'legend-toggle', 'loading', 'empty-text', 'y-min', 'y-max', 'y-ticks',
        'show-grid', 'show-x-axis', 'show-y-axis', 'show-values', 'tooltip', 'zoomable', 'max-zoom', 'visible-points', 'curve',
        'stroke-width', 'dots', 'dot-size', 'area', 'gradient', 'fill-opacity', 'horizontal', 'stacked', 'bar-radius', 'bar-gap',
        'size', 'inner-radius', 'pad-angle', 'start-angle', 'legend-value', 'center-label', 'selected-offset', 'group-small',
        'others-label', 'value', 'max', 'thickness', 'color', 'track-color', 'half', 'show-value', 'label', 'aria-label'];
    static sheets = [chartSheet];
    static parts = ['base', 'center', 'legend', 'plot', 'tooltip'];

    private plot!: HTMLDivElement;
    private svg!: SVGSVGElement;
    private tip!: HTMLDivElement;
    private center!: HTMLDivElement;
    private state!: HTMLDivElement;
    private legendEl!: HTMLDivElement;
    private table!: HTMLTableElement;
    private live!: HTMLDivElement;
    private gid = uid('fsc');

    // Datos y funciones (propiedades)
    private _data?: ChartDatum[] | PieDatum[];
    private _series?: ChartSeries[];
    private _labels?: string[];
    private _colors?: ChartColor[];
    private _refs?: ChartReferenceLine[];
    private fns: {
        formatValue?: (value: number) => string;
        formatYLabel?: (value: number) => string;
        formatLabel?: (label: string, index: number) => string;
        formatPercent?: (percent: number) => string;
        renderTooltip?: (selection: ChartSelection & PieSelection) => ChartContent;
        centerLabel?: ChartContent | false | ((info: { total: number; selected: PieSelection | null }) => ChartContent);
    } = {};

    // Estado
    private selected: number | null = null;
    private off = new Set<number>();
    private hiddenKey = '';
    private view: Viewport | null = null;
    private viewKey = '';
    private geo: Geo | null = null;
    private lastOpts: Opts | null = null;
    private resolved: Resolved | null = null;
    private pie: { items: PieItem[]; total: number } | null = null;
    private ro?: ResizeObserver;
    private lastWidth = -1;
    private resizeFrame = 0;
    private viewFrame = 0;
    // Animación
    private anims: Anim[] = [];
    private from = new Map<string, number[]>();
    private targets = new Map<string, number[]>();
    private dataKey = '';
    private geomKey = '';
    private k = 1;
    private animFrame = 0;
    private animating = false;
    // Gestos
    private pointers = new Map<number, { x: number; y: number }>();
    private gesture = { mode: 'none' as 'none' | 'tap' | 'scrub' | 'pan' | 'pinch', x: 0, y: 0, before: null as number | null, start: { start: 0, span: 1 } as Viewport, d0: 1, cx0: 0, lastTap: 0, touch: false };

    /* ---------- Propiedades de datos ---------- */

    /** Con animación al dibujar (por defecto true). Es la propiedad del atributo animated */
    get animated(): boolean { return this.bool('animated') ?? this.bool('animate') ?? true; }
    set animated(v: boolean | string) { this.setAttribute('animated', String(toBool(v))); }
    /** Una serie: números o { label, value, color }. En tarta / donut, las porciones */
    get data(): ChartDatum[] | PieDatum[] | undefined { return this._data ?? parseList(this.getAttribute('data'), true); }
    set data(v: ChartDatum[] | PieDatum[] | string | undefined) {
        // Texto (JSON o lista "3,5,8"): como el atributo, para los frameworks que pasan texto a la propiedad
        if (typeof v === 'string') { this._data = undefined; setAttr(this, 'data', v); } else this._data = v ?? undefined;
        this.draw();
    }
    /** Varias series: [{ name, data, color }] (con labels para el eje X) */
    get series(): ChartSeries[] | undefined { return this._series ?? parseList(this.getAttribute('series')); }
    set series(v: ChartSeries[] | string | undefined) {
        if (typeof v === 'string') { this._series = undefined; setAttr(this, 'series', v); } else this._series = v ?? undefined;
        this.draw();
    }
    /** Etiquetas del eje de categorías (o de las porciones) */
    get labels(): string[] | undefined { return this._labels ?? parseList(this.getAttribute('labels'))?.map(String); }
    set labels(v: string[] | string | undefined) {
        if (typeof v === 'string') { this._labels = undefined; setAttr(this, 'labels', v); } else this._labels = v ?? undefined;
        this.draw();
    }
    /** Paleta para las series o porciones sin color propio (claves del tema o colores) */
    get colors(): ChartColor[] | undefined { return this._colors ?? parseList(this.getAttribute('colors'))?.map(String); }
    set colors(v: ChartColor[] | undefined) { this._colors = v ?? undefined; this.draw(); }
    /** Líneas de referencia: objetivo, media, límite... */
    get referenceLines(): ChartReferenceLine[] | undefined { return this._refs ?? parseList(this.getAttribute('reference-lines')); }
    set referenceLines(v: ChartReferenceLine[] | undefined) { this._refs = v ?? undefined; this.draw(); }

    /** Formato de los valores (tooltip, etiquetas, leyenda). En progreso recibe (valor, porcentaje) */
    get formatValue() { return this.fns.formatValue; }
    set formatValue(v) { this.fns.formatValue = v; this.draw(); }
    /** Formato de las marcas del eje de valores. Por defecto compacto (1,5k) o formatValue si se pasa */
    get formatYLabel() { return this.fns.formatYLabel; }
    set formatYLabel(v) { this.fns.formatYLabel = v; this.draw(); }
    /** Formato de las etiquetas del eje de categorías */
    get formatLabel() { return this.fns.formatLabel; }
    set formatLabel(v) { this.fns.formatLabel = v; this.draw(); }
    /** Formato de los porcentajes en tarta y donut ("45%") */
    get formatPercent() { return this.fns.formatPercent; }
    set formatPercent(v) { this.fns.formatPercent = v; this.draw(); }
    /** Contenido propio del tooltip: texto (se escapa) o un nodo */
    get renderTooltip() { return this.fns.renderTooltip; }
    set renderTooltip(v) { this.fns.renderTooltip = v; this.draw(); }
    /** Centro del donut: por defecto el total (o lo seleccionado); texto, nodo o función. false lo oculta */
    get centerLabel() { return this.fns.centerLabel; }
    set centerLabel(v) { this.fns.centerLabel = v; this.draw(); }

    /** Vuelve a dibujar (por ejemplo, después de cambiar un formateador) */
    redraw(): void { this.draw(); }

    /** Selecciona un punto, barra o porción por su índice (null la quita), como al tocarlo */
    select(index: number | null): void { this.setSelected(index); }

    /** Quita el zoom */
    resetZoom(): void { this.setView(null); }

    /* ---------- Ciclo de vida ---------- */

    protected render() {
        const root = h('div', 'chart');
        root.setAttribute('part', 'base');
        this.plot = h('div', 'chart-plot');
        this.plot.setAttribute('part', 'plot');
        applyScheme(this.plot, 'primary');
        this.svg = s('svg', { 'aria-hidden': 'true', focusable: 'false' });
        this.center = h('div', 'chart-center');
        this.center.setAttribute('part', 'center');
        this.center.setAttribute('aria-hidden', 'true');
        this.tip = h('div', 'chart-tip');
        this.tip.setAttribute('part', 'tooltip');
        this.tip.setAttribute('aria-hidden', 'true');
        this.state = h('div', 'chart-state');
        this.state.hidden = true;
        this.plot.append(this.svg, this.center, this.state, this.tip);
        this.legendEl = h('div', 'chart-legend');
        this.legendEl.setAttribute('part', 'legend');
        this.legendEl.hidden = true;
        this.table = h('table', 'chart-sr');
        this.live = h('div', 'chart-sr');
        this.live.setAttribute('aria-live', 'polite');
        root.append(this.plot, this.legendEl, this.table, this.live);
        this.shadowRoot!.append(root);

        const p = this.plot;
        p.addEventListener('pointerdown', e => this.onPointerDown(e));
        p.addEventListener('pointermove', e => this.onPointerMove(e));
        p.addEventListener('pointerup', e => this.onPointerUp(e));
        p.addEventListener('pointercancel', e => this.onPointerEnd(e));
        p.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.pointers.size) this.setSelected(null); });
        p.addEventListener('wheel', e => this.onWheel(e), { passive: false });
        p.addEventListener('dblclick', () => { if (this.view) this.setView(null); });
        p.addEventListener('keydown', e => this.onKey(e));
        p.addEventListener('blur', () => { if (!this.pointers.size) this.setSelected(null); });
        this.legendEl.addEventListener('click', e => {
            const b = (e.target as Element).closest?.('button.chart-li') as HTMLButtonElement | null;
            if (b) this.toggle(Number(b.dataset.index));
        });
    }

    connectedCallback(): void {
        super.connectedCallback();
        if (!this.ro && typeof ResizeObserver !== 'undefined') {
            this.ro = new ResizeObserver(() => {
                cancelAnimationFrame(this.resizeFrame);
                this.resizeFrame = requestAnimationFrame(() => { if (this.measure() !== this.lastWidth) this.draw(); });
            });
        }
        this.ro?.observe(this);
    }

    disconnectedCallback(): void {
        this.ro?.disconnect();
        this.stopAnim();
        cancelAnimationFrame(this.resizeFrame);
        cancelAnimationFrame(this.viewFrame);
    }

    protected update() { this.draw(); }

    /* ---------- Opciones ---------- */

    private num(name: string): number | undefined {
        const v = this.getAttribute(name);
        if (v == null || v.trim() === '') return undefined;
        const n = Number(v);
        return Number.isFinite(n) ? n : undefined;
    }

    /** Booleano: sin atributo, undefined (vale el por defecto); "false", false; cualquier otro valor, true */
    private bool(name: string): boolean | undefined {
        const v = this.getAttribute(name);
        return v == null ? undefined : v !== 'false';
    }

    private str(name: string): string | undefined { return this.getAttribute(name) ?? undefined; }

    private opts(): Opts {
        const type = TYPES[(this.getAttribute('type') ?? 'line').toLowerCase()] ?? 'line';
        const d = TYPE_DEFAULTS[type];
        const sv = this.getAttribute('show-values');
        const showValues = sv == null ? d.showValues : sv === 'percent' || sv === 'value' ? sv : sv !== 'false';
        const stacked = this.bool('stacked') ?? false;
        const pieLike = type === 'pie' || type === 'donut' || type === 'progress';
        return {
            type,
            width: this.num('width'),
            height: this.num('height') ?? d.height,
            aspectRatio: this.num('aspect-ratio'),
            animate: this.bool('animated') ?? this.bool('animate') ?? true,
            duration: this.num('duration') ?? (pieLike ? 700 : 600),
            legend: this.bool('legend') ?? d.legend,
            legendPosition: this.getAttribute('legend-position') === 'top' ? 'top' : 'bottom',
            legendToggle: this.bool('legend-toggle') ?? true,
            loading: this.bool('loading') ?? false,
            emptyText: this.str('empty-text'),
            yMin: this.num('y-min'),
            yMax: this.num('y-max'),
            yTicks: this.num('y-ticks') ?? 5,
            showGrid: this.bool('show-grid') ?? d.showGrid ?? true,
            showXAxis: this.bool('show-x-axis') ?? d.showXAxis ?? true,
            showYAxis: this.bool('show-y-axis') ?? d.showYAxis ?? true,
            showValues,
            tooltip: this.bool('tooltip') ?? d.tooltip,
            zoomable: this.bool('zoomable') ?? false,
            maxZoom: this.num('max-zoom') ?? 10,
            visiblePoints: this.num('visible-points'),
            curve: (['linear', 'monotone', 'step'].includes(this.getAttribute('curve') ?? '') ? this.getAttribute('curve') : d.curve ?? 'linear') as ChartCurve,
            strokeWidth: this.num('stroke-width') ?? d.strokeWidth ?? 2,
            dots: this.bool('dots') ?? d.dots,
            dotSize: this.num('dot-size') ?? 3.5,
            area: this.bool('area') ?? d.area ?? false,
            gradient: this.bool('gradient') ?? true,
            fillOpacity: this.num('fill-opacity') ?? 0.25,
            horizontal: d.horizontal ?? this.bool('horizontal') ?? false,
            stacked,
            barRadius: this.num('bar-radius'),
            barGap: this.num('bar-gap') ?? 0.3,
            size: this.num('size'),
            innerRadius: this.num('inner-radius') ?? d.innerRadius ?? 0,
            padAngle: this.num('pad-angle') ?? d.padAngle ?? 0,
            startAngle: this.num('start-angle') ?? 0,
            legendValue: (['value', 'none'].includes(this.getAttribute('legend-value') ?? '') ? this.getAttribute('legend-value') : 'percent') as Opts['legendValue'],
            selectedOffset: this.num('selected-offset') ?? 6,
            groupSmall: this.num('group-small'),
            othersLabel: this.str('others-label'),
            value: this.num('value') ?? 0,
            max: this.num('max') ?? 100,
            thickness: this.num('thickness') ?? 12,
            color: this.getAttribute('color') ?? 'primary.100',
            trackColor: this.getAttribute('track-color') ?? '',
            half: this.bool('half') ?? false,
            showValue: this.bool('show-value') ?? true,
            label: this.str('label'),
        };
    }

    private fmtValue = (v: number) => (this.formatValue ?? defaultFormatValue)(v);
    private fmtY = (v: number) => (this.formatYLabel ?? this.formatValue ?? compactNumber)(v);
    private fmtLabel = (l: string, i: number) => (this.formatLabel ? this.formatLabel(l, i) : l);
    private fmtPercent = (p: number) => (this.formatPercent ?? formatPercentDefault)(p);

    /** Ancho del contenedor (0 si no hay layout) */
    private measure(): number { return Math.round(this.clientWidth || this.getBoundingClientRect?.().width || 0); }

    /* ---------- Dibujo ---------- */

    private draw(): void {
        if (!this.isConnected || !this.plot) return;
        const o = this.opts();
        const measured = this.measure();
        this.lastWidth = measured;
        const width = Math.max(40, o.width ?? (measured || DEFAULT_WIDTH));

        this.lastOpts = o;
        this.svg.replaceChildren();
        this.center.replaceChildren();
        this.center.removeAttribute('style');
        this.plot.style.width = '';
        this.plot.removeAttribute('aria-busy');
        this.legendEl.classList.toggle('chart-top', o.legendPosition === 'top');
        this.plot.removeAttribute('role');
        for (const a of ['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext']) this.plot.removeAttribute(a);

        if (o.loading) {
            this.showState(o, width, true);
            return;
        }

        const anims: Anim[] = [];
        let res: DrawResult;
        if (o.type === 'progress') res = this.drawProgress(o, anims);
        else if (o.type === 'pie' || o.type === 'donut') res = this.drawPie(o, width, anims);
        else res = this.drawCartesian(o, width, anims);

        if (res.empty) {
            this.showState(o, width, false, res.height);
            return;
        }
        this.state.hidden = true;
        this.svg.style.display = '';
        this.plot.style.height = '';
        this.runAnims(anims, res.dataKey, res.geomKey, o);
        this.renderLegend(res.legend);
        this.renderTable(res);
        if (o.type !== 'progress') {
            this.plot.setAttribute('role', 'img');
            this.plot.setAttribute('aria-label', res.summary);
            const interactive = o.tooltip !== false || o.zoomable;
            if (interactive) this.plot.tabIndex = 0; else this.plot.removeAttribute('tabindex');
        } else {
            this.plot.removeAttribute('tabindex');
            this.plot.setAttribute('aria-label', res.summary);
        }
        this.renderTip(res.tip, width);
    }

    /** Cargando o sin datos: el hueco del gráfico con un spinner o un texto */
    private showState(o: Opts, width: number, loading: boolean, height?: number) {
        this.stopAnim();
        this.dataKey = '';
        this.geo = null;
        this.svg.style.display = 'none';
        this.tip.classList.remove('chart-on');
        this.legendEl.hidden = true;
        this.table.replaceChildren();
        const hgt = height ?? (o.type === 'progress' ? (o.size ?? 120) : o.type === 'pie' || o.type === 'donut'
            ? Math.max(40, Math.min(o.size ?? 200, width)) : this.cartesianHeight(o, width, 0, 1));
        this.plot.style.height = `${hgt}px`;
        this.state.hidden = false;
        if (loading) {
            const sp = document.createElement('fs-spinner');
            this.state.replaceChildren(sp);
            this.plot.setAttribute('aria-busy', 'true');
        } else {
            this.state.textContent = o.emptyText ?? tr('Sin datos', 'No data');
            this.plot.removeAttribute('aria-busy');
        }
        this.plot.setAttribute('role', 'img');
        this.plot.setAttribute('aria-label', loading ? tr('Cargando gráfico', 'Loading chart') : this.state.textContent ?? '');
        this.plot.removeAttribute('tabindex');
    }

    private cartesianHeight(o: Opts, width: number, n: number, k: number): number {
        if (o.horizontal && o.type !== 'line' && o.type !== 'area' && o.type !== 'sparkline' && o.height == null && !o.aspectRatio)
            return Math.max(120, n * (k > 1 && !o.stacked ? 18 * k + 14 : 34) + 30);
        return o.height ?? (o.aspectRatio && width ? width / o.aspectRatio : 220);
    }

    /* ---------- Animación ---------- */

    /**
     * Solo se anima con datos nuevos: de lo que se veía (o desde la base, al aparecer) a lo nuevo.
     * Con solo el ancho o el zoom distintos va directo
     */
    private runAnims(anims: Anim[], dataKey: string, geomKey: string, o: Opts) {
        const canAnimate = o.animate && o.duration > 0 && !reducedMotion();
        if (dataKey !== this.dataKey) {
            const hadPrev = this.dataKey !== '';
            this.from = new Map(anims.map(a => {
                const prev = hadPrev ? this.targets.get(a.key) : undefined;
                return [a.key, prev && prev.length === a.to.length ? prev : a.base];
            }));
            this.dataKey = dataKey;
            this.geomKey = geomKey;
            this.stopAnim();
            if (canAnimate) {
                this.k = 0;
                this.animating = true;
                const t0 = performance.now();
                const tick = (t: number) => {
                    const p = Math.min(1, Math.max(0, (t - t0) / o.duration));
                    this.k = 1 - Math.pow(1 - p, 3);
                    for (const a of this.anims) this.applyAnim(a);
                    if (p < 1) this.animFrame = requestAnimationFrame(tick);
                    else {
                        this.animating = false;
                        // Los textos sobre las porciones aparecen al terminar
                        if (o.type === 'pie' || o.type === 'donut') this.draw();
                    }
                };
                this.animFrame = requestAnimationFrame(tick);
            }
        } else if (geomKey !== this.geomKey) {
            this.geomKey = geomKey;
            this.stopAnim();
        }
        this.anims = anims;
        this.targets = new Map(anims.map(a => [a.key, a.to]));
        for (const a of anims) this.applyAnim(a);
    }

    private applyAnim(a: Anim) {
        const from = this.k >= 1 ? a.to : this.from.get(a.key) ?? a.to;
        a.apply(this.k >= 1 ? a.to : a.to.map((t, i) => (from[i] ?? t) + (t - (from[i] ?? t)) * this.k));
    }

    private stopAnim() {
        cancelAnimationFrame(this.animFrame);
        this.animating = false;
        this.k = 1;
    }

    /* ---------- Gráficos de ejes ---------- */

    private resolve(): Resolved {
        const norm = normalizeSeries(this.data as ChartDatum[] | undefined, this.series, this.labels);
        const palette = this.colors?.length ? this.colors : DEFAULT_PALETTE;
        const many = norm.series.length > 1;
        // Al cambiar las series, se vuelven a ver todas
        const hk = norm.series.map(x => x.name ?? '').join('\u0000') + '|' + norm.series.length;
        if (hk !== this.hiddenKey) { this.hiddenKey = hk; this.off.clear(); }
        return {
            ...norm,
            names: norm.series.map((x, i) => x.name ?? (many ? `${i + 1}` : '')),
            colors: norm.series.map((x, i) => resolveColor(x.color ?? palette[i % palette.length])),
            visible: norm.series.map((_, i) => i).filter(i => !this.off.has(i)),
        };
    }

    private viewport(n: number, slots: boolean, o: Opts): Viewport {
        const full = Math.max(1, slots ? n : n - 1);
        const key = `${n}|${slots}|${o.visiblePoints ?? ''}`;
        if (key !== this.viewKey) {
            this.viewKey = key;
            this.view = o.visiblePoints && o.visiblePoints < n
                ? clampViewport({ span: slots ? o.visiblePoints : o.visiblePoints - 1, start: Infinity }, full, o.maxZoom) : null;
        }
        return this.view ? clampViewport(this.view, full, o.maxZoom) : { start: 0, span: full };
    }

    private drawCartesian(o: Opts, width: number, anims: Anim[]): DrawResult {
        const r = this.resolve();
        this.resolved = r;
        this.pie = null;
        const isBar = o.type === 'bar' || o.type === 'column' || o.type === 'horizontalBar';
        const height = this.cartesianHeight(isBar ? o : { ...o, horizontal: false }, width, r.length, r.visible.length);
        const allValues = r.visible.flatMap(i => r.series[i].data.filter(isNum));
        const legend = (o.legend ?? r.series.length > 1)
            ? r.series.map((_, i) => ({ label: r.names[i] || `${i + 1}`, color: r.colors[i], index: i, hidden: this.off.has(i), toggle: o.legendToggle && r.series.length > 1 }))
            : null;
        if (!r.series.some(x => x.data.some(isNum))) return { empty: true, height, dataKey: '', geomKey: '', summary: '' };
        if (this.selected != null && this.selected >= r.length) this.selected = null;
        const res = isBar ? this.drawBars(o, r, width, height, anims) : this.drawLine(o, r, width, height, anims);
        res.legend = legend;
        res.summary = this.cartesianSummary(o, r, allValues);
        res.table = {
            head: [tr('Etiqueta', 'Label'), ...r.series.map((_, i) => r.names[i] || tr('Valor', 'Value'))],
            rows: Array.from({ length: r.length }, (_, i) => [
                r.labels[i] ? this.fmtLabel(r.labels[i], i) : String(i + 1),
                ...r.series.map(x => (isNum(x.data[i]) ? this.fmtValue(x.data[i] as number) : '—')),
            ]),
        };
        return res;
    }

    private grid(g: SVGGElement, x1: number, x2: number, y1: number, y2: number) {
        g.append(s('line', { x1: r2(x1), x2: r2(x2), y1: r2(y1), y2: r2(y2) }, 'chart-grid'));
    }

    private drawRefs(at: (v: number) => number, horizontal: boolean, from: number, to: number) {
        for (const l of this.referenceLines ?? []) {
            if (!l || !isNum(l.value)) continue;
            const color = resolveColor(l.color ?? 'danger.100');
            const p = at(l.value);
            const line = horizontal
                ? s('line', { x1: r2(p), x2: r2(p), y1: r2(from), y2: r2(to) })
                : s('line', { x1: r2(from), x2: r2(to), y1: r2(p), y2: r2(p) });
            line.style.stroke = color;
            line.style.strokeWidth = String(l.strokeWidth ?? 1.5);
            if (l.dashed !== false) line.style.strokeDasharray = '6 4';
            this.svg.append(line);
            if (l.label) {
                // Encima de la línea; si no cabe (línea pegada arriba), debajo
                const t = horizontal
                    ? svgText(p + 4, from + FS, l.label, 'chart-ref', 'start')
                    : svgText(to - 2, p - 4 - FS < 0 ? p + FS + 2 : p - 4, l.label, 'chart-ref', 'end');
                t.style.fill = color;
                this.svg.append(t);
            }
        }
    }

    private drawLine(o: Opts, r: Resolved, width: number, height: number, anims: Anim[]): DrawResult {
        const n = r.length;
        const vis = r.visible;
        const view = this.viewport(n, false, o);
        const { start, span } = view;
        const lo = Math.max(0, Math.floor(start + 1e-6));
        const hi = Math.min(n - 1, Math.ceil(start + span - 1e-6));
        const visibleValues = vis.flatMap(i => r.series[i].data.slice(lo, hi + 1).filter(isNum));
        const allValues = vis.flatMap(i => r.series[i].data.filter(isNum));
        // El área siempre incluye el 0 (se rellena hasta él); la línea se ajusta a los valores
        const { min: sMin, max: sMax, ticks } = valueScale(visibleValues.length ? visibleValues : allValues, {
            yMin: o.yMin, yMax: o.yMax, refs: (this.referenceLines ?? []).map(l => l?.value), includeZero: o.area, count: o.yTicks,
        });

        const dots = o.dots ?? hi - lo + 1 <= 20;
        const edge = Math.max(dots ? o.dotSize + 1.5 : 0, o.strokeWidth) + 1;
        const yLabelW = o.showYAxis ? Math.max(...ticks.map(t => textWidth(this.fmtY(t), FS))) + 8 : 0;
        const padTop = o.showValues ? FS + 8 : edge + 2;
        const padBottom = o.showXAxis ? FS + 10 : edge;
        const plotL = o.showYAxis ? yLabelW : edge;
        const plotW = Math.max(1, width - plotL - edge);
        const plotH = Math.max(1, height - padTop - padBottom);
        const step = n > 1 ? plotW / span : 0;
        const xAt = (i: number) => (n > 1 ? plotL + (i - start) * step : plotL + plotW / 2);
        const yPx = (v: number) => padTop + (1 - (v - sMin) / (sMax - sMin || 1)) * plotH;
        const base = yPx(Math.min(Math.max(0, sMin), sMax));
        const inView = (i: number) => i >= start - 1e-6 && i <= start + span + 1e-6;
        const sel = this.selected;

        this.svg.setAttribute('width', String(width));
        this.svg.setAttribute('height', String(height));
        this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        const defs = s('defs');
        const clipId = `${this.gid}-clip`;
        const clip = s('clipPath', { id: clipId });
        clip.append(s('rect', { x: r2(plotL - edge), y: 0, width: r2(plotW + edge * 2), height }));
        defs.append(clip);
        this.svg.append(defs);

        const g = s('g');
        if (o.showGrid) for (const t of ticks) this.grid(g, plotL, plotL + plotW, yPx(t), yPx(t));
        if (o.showYAxis) for (const t of ticks) g.append(svgText(yLabelW - 6, yPx(t) + FS / 3, this.fmtY(t), 'chart-axis', 'end'));
        if (o.showXAxis) {
            const texts = r.labels.slice(lo, hi + 1).map((l, i) => this.fmtLabel(l, lo + i));
            const every = labelEvery(texts, FS, step || plotW);
            r.labels.forEach((l, i) => {
                if (!l || !inView(i) || i % every) return;
                const text = this.fmtLabel(l, i);
                g.append(svgText(xAt(i), height - 4, text, 'chart-axis', xLabelAnchor(xAt(i), text, FS, width)));
            });
        }
        if (sel != null) g.append(s('line', { x1: r2(xAt(sel)), x2: r2(xAt(sel)), y1: r2(padTop), y2: r2(padTop + plotH) }, 'chart-cross'));
        this.svg.append(g);

        const clipped = s('g', { 'clip-path': `url(#${clipId})` });
        const xs = Array.from({ length: hi - lo + 1 }, (_, i) => xAt(lo + i));
        const target = r.series.map(x => Array.from({ length: n }, (_, i) => (isNum(x.data[i]) ? yPx(x.data[i] as number) : null)));
        for (const si of vis) {
            const color = r.colors[si];
            const to = target[si];
            let areaEl: SVGPathElement | null = null;
            if (o.area) {
                areaEl = s('path', {}, 'area');
                if (o.gradient) {
                    const gid = `${this.gid}-g${si}`;
                    const lg = s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
                    const s0 = s('stop', { offset: 0 }), s1 = s('stop', { offset: 1 });
                    s0.style.stopColor = color; s0.style.stopOpacity = String(Math.min(1, o.fillOpacity * 1.6));
                    s1.style.stopColor = color; s1.style.stopOpacity = '0';
                    lg.append(s0, s1);
                    defs.append(lg);
                    areaEl.style.fill = `url(#${gid})`;
                } else {
                    areaEl.style.fill = color;
                    areaEl.style.fillOpacity = String(o.fillOpacity);
                }
                clipped.append(areaEl);
            }
            const lineEl = s('path', {}, 'chart-line');
            lineEl.style.stroke = color;
            lineEl.style.strokeWidth = String(o.strokeWidth);
            clipped.append(lineEl);
            anims.push({
                key: `l${si}`, to: to.map(y => y ?? base), base: to.map(() => base),
                apply: v => {
                    const ys = to.slice(lo, hi + 1).map((y, i) => (y == null ? null : v[lo + i]));
                    lineEl.setAttribute('d', linePath(xs, ys, o.curve));
                    areaEl?.setAttribute('d', linePath(xs, ys, o.curve, base));
                },
            });
        }
        if (dots) {
            for (const si of vis) target[si].forEach((y, i) => {
                if (y == null || !inView(i)) return;
                const c = s('circle', { cx: r2(xAt(i)), cy: r2(y), r: o.dotSize }, 'chart-dot');
                c.style.fill = r.colors[si];
                clipped.append(c);
                anims.push({ key: `d${si}.${i}`, to: [y], base: [base], apply: v => c.setAttribute('cy', String(r2(v[0]))) });
            });
        }
        this.svg.append(clipped);
        this.drawRefs(yPx, false, plotL, plotL + plotW);
        if (sel != null) for (const si of vis) {
            const y = target[si][sel];
            if (y == null) continue;
            const c = s('circle', { cx: r2(xAt(sel)), cy: r2(y), r: o.dotSize + 2 }, 'chart-hl');
            c.style.fill = r.colors[si];
            this.svg.append(c);
        }
        if (o.showValues) for (const si of vis) r.series[si].data.forEach((v, i) => {
            if (!isNum(v) || !inView(i)) return;
            // En los bordes, alineada hacia dentro (si no, pisa las etiquetas del eje Y)
            const text = this.fmtValue(v), x = xAt(i), w = textWidth(text, FS);
            const anchor = x - w / 2 < plotL ? 'start' : x + w / 2 > width ? 'end' : 'middle';
            this.svg.append(svgText(anchor === 'start' ? x - 2 : x, target[si][i]! - o.dotSize - 4, text, 'chart-val', anchor));
        });

        const pannable = o.zoomable || !!this.view;
        this.geo = {
            kind: 'cartesian', plotL, plotW, full: Math.max(1, n - 1), slots: false, zoomable: o.zoomable && n > 2, pannable, view, count: n,
            pick: x => (n ? Math.min(Math.min(n - 1, Math.floor(start + span + 1e-6)), Math.max(Math.ceil(start - 1e-6), Math.round(step ? start + (x - plotL) / step : 0))) : null),
        };
        const tip = sel != null && o.tooltip !== false
            ? { x: xAt(sel), y: Math.min(...vis.map(si => target[si][sel] ?? Infinity), padTop + plotH), content: this.tipContent(sel) } : null;
        return {
            empty: false, height, tip, summary: '',
            dataKey: JSON.stringify([r.series.map(x => x.data), [...this.off]]),
            geomKey: JSON.stringify([width, height, start, span, sMin, sMax]),
        };
    }

    private drawBars(o: Opts, r: Resolved, width: number, height: number, anims: Anim[]): DrawResult {
        const n = r.length;
        const vis = r.visible;
        const k = vis.length;
        const horizontal = o.horizontal;
        const stacked = o.stacked;
        const barRadius = o.barRadius ?? (stacked ? 2 : 4);
        const visSeries = vis.map(i => r.series[i]);
        const view = horizontal ? { start: 0, span: Math.max(1, n) } : this.viewport(n, true, o);
        const { start, span } = view;
        const lo = Math.max(0, Math.floor(start + 1e-6));
        const hi = Math.min(n - 1, Math.ceil(start + span - 1e-6) - 1);

        const sums = stackSums(visSeries, n);
        const allValues = visSeries.flatMap(x => x.data.filter(isNum));
        const visible = stacked
            ? sums.slice(lo, hi + 1).flatMap(x => [x.pos, x.neg])
            : visSeries.flatMap(x => x.data.slice(lo, hi + 1).filter(isNum));
        const { min: sMin, max: sMax, ticks } = valueScale(visible.length ? visible : allValues, {
            yMin: o.yMin, yMax: o.yMax, refs: (this.referenceLines ?? []).map(l => l?.value), includeZero: true, count: o.yTicks,
        });

        // Geometría: un eje de categorías (X en vertical, Y en horizontal) y uno de valores
        const labelTexts = r.labels.map((l, i) => this.fmtLabel(l, i));
        const showValues = !!o.showValues;
        const valueLabelW = showValues ? Math.max(0, ...(stacked ? sums.map(x => x.pos) : allValues).map(v => textWidth(this.fmtValue(v), FS))) + 6 : 0;
        let plotL: number, plotR: number, padTop: number, padBottom: number, catLabelW = 0;
        if (horizontal) {
            catLabelW = o.showYAxis ? Math.min(Math.max(0, ...labelTexts.map(l => textWidth(l, FS))), width * 0.35) + 8 : 0;
            plotL = catLabelW;
            plotR = width - Math.max(valueLabelW, o.showXAxis ? textWidth(this.fmtY(ticks[ticks.length - 1] ?? 0), FS) / 2 + 2 : 2);
            padTop = 4;
            padBottom = o.showXAxis ? FS + 10 : 2;
        } else {
            plotL = o.showYAxis ? Math.max(...ticks.map(t => textWidth(this.fmtY(t), FS))) + 8 : 2;
            plotR = width - 2;
            padTop = showValues ? FS + 8 : 6;
            padBottom = o.showXAxis ? FS + 10 : 2;
        }
        const plotW = Math.max(1, plotR - plotL);
        const plotH = Math.max(1, height - padTop - padBottom);
        const vPx = (v: number) => (horizontal
            ? plotL + ((v - sMin) / (sMax - sMin || 1)) * plotW
            : padTop + (1 - (v - sMin) / (sMax - sMin || 1)) * plotH);
        const zero = vPx(Math.min(Math.max(0, sMin), sMax));
        const slot = (horizontal ? plotH : plotW) / span;
        const catStart = horizontal ? padTop : plotL;
        const catAt = (i: number) => catStart + (i - start) * slot;
        const groupW = slot * (1 - Math.min(0.9, Math.max(0, o.barGap)));
        const barW = stacked || k === 1 ? groupW : Math.max(1, (groupW - (k - 1) * 2) / k);
        const sel = this.selected;

        this.svg.setAttribute('width', String(width));
        this.svg.setAttribute('height', String(height));
        this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        const clipId = `${this.gid}-clip`;
        const defs = s('defs');
        const clip = s('clipPath', { id: clipId });
        clip.append(s('rect', { x: r2(plotL), y: 0, width: r2(plotW), height }));
        defs.append(clip);
        this.svg.append(defs);

        const g = s('g');
        if (o.showGrid) for (const t of ticks) horizontal ? this.grid(g, vPx(t), vPx(t), padTop, padTop + plotH) : this.grid(g, plotL, plotR, vPx(t), vPx(t));
        // Eje de valores
        if (horizontal ? o.showXAxis : o.showYAxis) for (const t of ticks) g.append(horizontal
            ? svgText(vPx(t), height - 4, this.fmtY(t), 'chart-axis', 'middle')
            : svgText(plotL - 6, vPx(t) + FS / 3, this.fmtY(t), 'chart-axis', 'end'));
        // Eje de categorías
        const every = horizontal ? 1 : labelEvery(labelTexts.slice(lo, hi + 1), FS, slot);
        const truncate = (l: string) => {
            const max = Math.floor((catLabelW - 8) / (FS * 0.58) + 1e-6);
            return l.length > max && max > 1 ? l.slice(0, max - 1) + '…' : l;
        };
        if (horizontal ? o.showYAxis : o.showXAxis) labelTexts.forEach((l, i) => {
            if (!l || i < lo || i > hi || i % every) return;
            const c = catAt(i) + slot / 2;
            // Con zoom, una barra a medio ver en el borde no lleva etiqueta (se cortaría)
            if (!horizontal && (c < plotL || c > plotR)) return;
            if (horizontal) {
                const t = svgText(catLabelW - 6, c + FS / 3, truncate(l), 'chart-axis', 'end');
                if (truncate(l) !== l) t.append(Object.assign(s('title'), { textContent: l }));
                g.append(t);
            } else g.append(svgText(c, height - 4, l, 'chart-axis', xLabelAnchor(c, l, FS, width)));
        });
        this.svg.append(g);

        const bars = s('g', horizontal ? {} : { 'clip-path': `url(#${clipId})` });
        const segments = stackSegments(visSeries, n);
        const placed: { index: number; pos: number; len: number; cross: number; value: number }[] = [];
        for (let i = lo; i <= hi; i++) {
            vis.forEach((si, vi) => {
                const v = r.series[si].data[i];
                if (!isNum(v)) return;
                const [a, b] = stacked ? segments[vi][i]! : [0, v];
                const pa = vPx(a), pb = vPx(b);
                const cross = catAt(i) + (slot - groupW) / 2 + (stacked || k === 1 ? 0 : vi * (barW + 2));
                const color = r.series.length === 1 && r.pointColors?.[i] ? resolveColor(r.pointColors[i]) : r.colors[si];
                const pos = Math.min(pa, pb), len = Math.abs(pb - pa);
                placed.push({ index: i, pos, len, cross, value: v });
                const rect = s('rect', horizontal ? { y: r2(cross), height: r2(barW) } : { x: r2(cross), width: r2(barW) }, 'chart-bar');
                rect.style.fill = color;
                if (sel != null && sel !== i) rect.style.opacity = '0.45';
                bars.append(rect);
                anims.push({
                    key: `b${si}.${i}`, to: [pos, len], base: [zero, 0],
                    apply: ([p, l]) => {
                        l = Math.max(0, l);
                        const rx = r2(Math.min(barRadius, l / 2, barW / 2));
                        if (horizontal) { rect.setAttribute('x', String(r2(p))); rect.setAttribute('width', String(r2(l))); }
                        else { rect.setAttribute('y', String(r2(p))); rect.setAttribute('height', String(r2(l))); }
                        rect.setAttribute('rx', String(rx));
                        rect.setAttribute('ry', String(rx));
                    },
                });
            });
        }
        this.svg.append(bars);
        // Línea del 0 si hay negativos
        if (sMin < 0) this.svg.append(horizontal
            ? s('line', { x1: r2(zero), x2: r2(zero), y1: r2(padTop), y2: r2(padTop + plotH) }, 'chart-zero')
            : s('line', { x1: r2(plotL), x2: r2(plotR), y1: r2(zero), y2: r2(zero) }, 'chart-zero'));
        this.drawRefs(vPx, horizontal, horizontal ? padTop : plotL, horizontal ? padTop + plotH : plotR);
        if (showValues) {
            if (stacked) sums.forEach((x, i) => {
                if (i < lo || i > hi || !placed.some(b => b.index === i)) return;
                const c = catAt(i) + slot / 2;
                const end = vPx(x.pos > 0 ? x.pos : x.neg);
                const total = this.fmtValue(x.pos + x.neg);
                this.svg.append(horizontal ? svgText(end + 4, c + FS / 3, total, 'chart-val', 'start') : svgText(c, end - 4, total, 'chart-val'));
            });
            else for (const b of placed) {
                const neg = b.value < 0;
                const text = this.fmtValue(b.value);
                this.svg.append(horizontal
                    ? svgText(neg ? b.pos - 4 : b.pos + b.len + 4, b.cross + barW / 2 + FS / 3, text, 'chart-val', neg ? 'end' : 'start')
                    : svgText(b.cross + barW / 2, neg ? b.pos + b.len + FS + 2 : b.pos - 4, text, 'chart-val'));
            }
        }

        this.geo = {
            kind: 'cartesian', plotL, plotW, full: Math.max(1, n), slots: true, zoomable: o.zoomable && !horizontal && n > 2,
            pannable: !horizontal && (o.zoomable || !!this.view), view, count: n,
            pick: (x, y) => (n ? Math.min(hi, Math.max(lo, Math.floor(start + ((horizontal ? y : x) - catStart) / slot))) : null),
        };
        let tip: DrawResult['tip'] = null;
        if (sel != null && o.tooltip !== false) {
            const group = placed.filter(b => b.index === sel);
            if (group.length) {
                const c = catAt(sel) + slot / 2;
                tip = horizontal
                    ? { x: Math.max(...group.map(b => b.pos + b.len), zero), y: c - slot / 2 + 4, content: this.tipContent(sel) }
                    : { x: c, y: Math.min(...group.map(b => b.pos), zero), content: this.tipContent(sel) };
            }
        }
        return {
            empty: false, height, tip, summary: '',
            dataKey: JSON.stringify([r.series.map(x => x.data), [...this.off], stacked, horizontal]),
            geomKey: JSON.stringify([width, height, start, span, sMin, sMax]),
        };
    }

    private selectionOf(index: number): ChartSelection {
        const r = this.resolved!;
        return {
            index,
            label: r.labels[index] || undefined,
            values: r.visible.map(i => ({
                name: r.names[i] || undefined,
                value: isNum(r.series[i].data[index]) ? r.series[i].data[index] as number : null,
                color: r.pointColors?.[index] && r.series.length === 1 ? resolveColor(r.pointColors[index]) : r.colors[i],
            })),
        };
    }

    private tipContent(index: number): ChartContent {
        const sel = this.selectionOf(index);
        if (this.renderTooltip) return this.renderTooltip(sel as ChartSelection & PieSelection);
        const box = document.createDocumentFragment();
        if (sel.label) box.append(h('div', 'chart-tt', this.fmtLabel(sel.label, index)));
        for (const v of sel.values) box.append(this.tipRow(sel.values.length > 1 ? v.color : undefined, v.name, v.value == null ? '—' : this.fmtValue(v.value)));
        return box;
    }

    private tipRow(color: string | undefined, label: string | undefined, value: string): HTMLElement {
        const row = h('div', 'chart-tr');
        if (color) { const i = h('i'); i.style.background = color; row.append(i); }
        row.append(h('span', '', label ? `${label}: ` : ''), h('b', '', value));
        return row;
    }

    private typeName(type: ChartType): string {
        switch (type) {
            case 'area': return tr('Gráfico de área', 'Area chart');
            case 'sparkline': return tr('Minigráfico', 'Sparkline');
            case 'bar': case 'column': return tr('Gráfico de barras', 'Bar chart');
            case 'horizontalBar': return tr('Gráfico de barras horizontales', 'Horizontal bar chart');
            case 'pie': return tr('Gráfico circular', 'Pie chart');
            case 'donut': return tr('Gráfico de anillo', 'Donut chart');
            case 'progress': return tr('Progreso', 'Progress');
            default: return tr('Gráfico de líneas', 'Line chart');
        }
    }

    /** Resumen para lectores de pantalla: tipo, series, rango de etiquetas y mínimo / máximo de cada serie */
    private cartesianSummary(o: Opts, r: Resolved, allValues: number[]): string {
        const title = this.getAttribute('aria-label');
        const type = o.type === 'line' && o.area ? 'area' : o.type === 'bar' && o.horizontal ? 'horizontalBar' : o.type;
        const parts = [`${title ? `${title}. ` : ''}${this.typeName(type)}`];
        const first = r.labels.find(Boolean), last = [...r.labels].reverse().find(Boolean);
        parts.push(`${r.length} ${tr('valores', 'values')}${first && last && first !== last ? ` (${tr('de', 'from')} ${first} ${tr('a', 'to')} ${last})` : ''}`);
        if (!allValues.length) return parts.join('. ');
        for (const i of r.visible) {
            const vals = r.series[i].data.filter(isNum);
            if (!vals.length) continue;
            parts.push(`${r.names[i] ? `${r.names[i]}: ` : ''}${tr('mínimo', 'minimum')} ${this.fmtValue(Math.min(...vals))}, ${tr('máximo', 'maximum')} ${this.fmtValue(Math.max(...vals))}`);
        }
        return parts.join('. ');
    }

    /* ---------- Tarta y donut ---------- */

    private drawPie(o: Opts, width: number, anims: Anim[]): DrawResult {
        const palette = this.colors?.length ? this.colors : DEFAULT_PALETTE;
        const raw = (this.data ?? []) as PieDatum[];
        const hk = `pie|${raw.length}`;
        if (hk !== this.hiddenKey) { this.hiddenKey = hk; this.off.clear(); }
        const all = pieItems(raw, { labels: this.labels, palette, othersLabel: o.othersLabel ?? tr('Otros', 'Others') });
        const { items, total } = pieItems(raw, { labels: this.labels, palette, groupSmall: o.groupSmall, othersLabel: o.othersLabel ?? tr('Otros', 'Others'), hidden: this.off });
        this.pie = { items, total };
        this.resolved = null;
        const size = Math.max(40, Math.min(o.size ?? 200, width));
        const legendItems: LegendItem[] = [];
        const allTotal = all.total;
        // La leyenda incluye las porciones ocultas (para volver a mostrarlas)
        if (o.legend !== false && allTotal > 0) for (const it of items) {
            if (!it.label) continue;
            const hidden = this.off.has(it.index);
            const shown = items.find(x => x.index === it.index);
            const v = shown?.value ?? 0;
            legendItems.push({
                label: it.label, color: resolveColor(it.color), index: it.index, hidden,
                toggle: o.legendToggle && it.index >= 0,
                value: hidden || o.legendValue === 'none' ? undefined : o.legendValue === 'value' ? this.fmtValue(v) : this.fmtPercent(total ? (v / total) * 100 : 0),
            });
        }
        if (!allTotal) return { empty: true, height: size, dataKey: '', geomKey: '', summary: '' };
        if (this.selected != null && (this.selected >= items.length || !items[this.selected].value)) this.selected = null;

        const cx = width / 2, cy = size / 2;
        const r = size / 2 - o.selectedOffset;
        const inner = Math.min(0.95, Math.max(0, o.innerRadius)) * r;
        const start = (o.startAngle * Math.PI) / 180;
        const angles = pieAngles(items.map(it => it.value), o.startAngle);
        const end = start + (total ? TAU : 0);
        const pad = (o.padAngle * Math.PI) / 360;
        const sel = this.selected;

        this.svg.setAttribute('width', String(width));
        this.svg.setAttribute('height', String(size));
        this.svg.setAttribute('viewBox', `0 0 ${width} ${size}`);
        items.forEach((it, i) => {
            const path = s('path', {}, 'chart-slice');
            path.style.fill = resolveColor(it.color);
            if (sel != null && sel !== i) path.style.opacity = '0.55';
            const off = sel === i ? o.selectedOffset : 0;
            this.svg.append(path);
            anims.push({
                key: `p${it.index}`, to: angles[i], base: this.dataKey ? [end, end] : [start, start],
                apply: ([a0, a1]) => {
                    const mid = (a0 + a1) / 2;
                    const half = a1 - a0 > pad * 2 && a1 - a0 < TAU - 0.0001 ? pad : 0;
                    path.setAttribute('d', arcPath(cx + Math.sin(mid) * off, cy - Math.cos(mid) * off, r, inner, a0 + half, a1 - half));
                },
            });
        });
        // Los textos sobre las porciones, al terminar la animación (si no, flotarían sobre porciones a medio dibujar)
        const ready = !this.animating;
        if (ready && o.showValues) items.forEach((it, i) => {
            const [a0, a1] = angles[i];
            if (a1 - a0 < 0.35) return; // no cabe
            const mid = (a0 + a1) / 2;
            const rr = inner ? (r + inner) / 2 : r * 0.62;
            const text = o.showValues === 'value' ? this.fmtValue(it.value) : this.fmtPercent((it.value / total) * 100);
            this.svg.append(svgText(cx + Math.sin(mid) * rr, cy - Math.cos(mid) * rr + FS / 3, text, 'chart-pv'));
        });

        // Centro del donut: el total o lo seleccionado
        const selection = sel != null ? this.pieSelectionOf(sel) : null;
        if (this.centerLabel !== false && this.getAttribute('center-label') !== 'false' && inner >= 24) {
            const box = h('div');
            box.style.maxWidth = `${inner * 1.6}px`;
            box.style.display = 'flex';
            box.style.flexDirection = 'column';
            box.style.alignItems = 'center';
            const cl = this.centerLabel;
            const attr = this.getAttribute('center-label');
            if (typeof cl === 'function') this.putContent(box, cl({ total, selected: selection }));
            else if (cl != null) this.putContent(box, cl);
            else if (attr != null) box.append(h('div', 'chart-cv', attr));
            else {
                const v = h('div', 'chart-cv', this.fmtValue(selection ? selection.value : total));
                v.style.fontSize = `${Math.max(12, Math.min(22, inner / 3))}px`;
                box.append(v, h('div', 'chart-cl', selection ? `${selection.label ?? ''} · ${this.fmtPercent(selection.percent)}` : tr('Total', 'Total')));
            }
            this.center.style.height = `${size}px`;
            this.center.append(box);
        }

        this.geo = {
            kind: 'pie', plotL: 0, plotW: width, full: 1, slots: true, zoomable: false, pannable: false, view: { start: 0, span: 1 }, count: items.length,
            pick: (x, y) => {
                const dx = x - cx, dy = y - cy;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist > r + o.selectedOffset || dist < inner - 2) return null;
                const i = pieHit(angles, dx, dy);
                return i < 0 ? null : i;
            },
        };
        const showTip = o.tooltip ?? inner === 0;
        let tip: DrawResult['tip'] = null;
        if (selection && showTip) {
            const [a0, a1] = angles[selection.index];
            const mid = (a0 + a1) / 2;
            const rr = inner ? (r + inner) / 2 : r * 0.6;
            const content = this.renderTooltip
                ? this.renderTooltip(selection as ChartSelection & PieSelection)
                : this.tipRow(undefined, selection.label, `${this.fmtValue(selection.value)} (${this.fmtPercent(selection.percent)})`);
            tip = { x: cx + Math.sin(mid) * rr, y: cy - Math.cos(mid) * rr, content };
        }
        const title = this.getAttribute('aria-label');
        const summary = `${title ? `${title}. ` : ''}${this.typeName(o.type)}. ${tr('Total', 'Total')} ${this.fmtValue(total)}. `
            + items.filter(it => it.value > 0).map(it => `${it.label || '—'}: ${this.fmtValue(it.value)} (${this.fmtPercent((it.value / total) * 100)})`).join(', ');
        return {
            empty: false, height: size, tip, legend: legendItems.length ? legendItems : null, summary,
            table: {
                head: [tr('Etiqueta', 'Label'), tr('Valor', 'Value'), tr('Porcentaje', 'Percent')],
                rows: items.filter(it => it.value > 0).map(it => [it.label || '—', this.fmtValue(it.value), this.fmtPercent((it.value / total) * 100)]),
            },
            dataKey: JSON.stringify(angles),
            geomKey: JSON.stringify([width, size, inner, o.padAngle]),
        };
    }

    private pieSelectionOf(i: number): PieSelection {
        const { items, total } = this.pie!;
        const it = items[i];
        return { index: i, label: it.label || undefined, value: it.value, percent: total ? (it.value / total) * 100 : 0, color: resolveColor(it.color) };
    }

    private putContent(el: HTMLElement, c: ChartContent) {
        if (typeof c === 'string') el.append(h('div', 'chart-cv', c));
        else if (c) el.append(c);
    }

    /* ---------- Progreso ---------- */

    private drawProgress(o: Opts, anims: Anim[]): DrawResult {
        this.resolved = null;
        this.pie = null;
        this.geo = null;
        const { max, thickness, half } = o;
        const size = o.size ?? 120;
        const value = o.value;
        const pct = Math.min(1, Math.max(0, max ? value / max : 0));
        const r = (size - thickness) / 2;
        const cx = size / 2, cy = size / 2;
        const length = half ? Math.PI * r : TAU * r;
        const d = half
            ? `M${cx - r},${cy}A${r},${r} 0 0 1 ${cx + r},${cy}`
            : `M${cx},${cy - r}A${r},${r} 0 1 1 ${cx},${cy + r}A${r},${r} 0 1 1 ${cx},${cy - r}`;
        const height = half ? size / 2 + thickness / 2 : size;
        this.plot.style.width = `${size}px`;
        this.svg.setAttribute('width', String(size));
        this.svg.setAttribute('height', String(height));
        this.svg.setAttribute('viewBox', `0 0 ${size} ${height}`);
        const track = s('path', { d, 'stroke-width': thickness, 'stroke-linecap': 'round' }, 'chart-track');
        if (o.trackColor) track.style.stroke = resolveColor(o.trackColor);
        const bar = s('path', { d, 'stroke-width': thickness, 'stroke-linecap': 'round', fill: 'none', 'stroke-dasharray': `${r2(length)} ${r2(length)}` }, 'value');
        bar.style.stroke = resolveColor(o.color);
        this.svg.append(track, bar);
        anims.push({
            key: 'ring', to: [pct], base: [0],
            apply: ([p]) => {
                bar.setAttribute('stroke-dashoffset', String(r2(length * (1 - p))));
                // Con extremo redondeado, 0 se vería como un punto
                bar.style.strokeOpacity = p > 0.001 ? '1' : '0';
            },
        });
        const text = this.formatValue ? (this.formatValue as unknown as (v: number, p: number) => string)(value, pct * 100) : `${Math.round(pct * 100)}%`;
        if (o.showValue || o.label) {
            const c = this.center;
            c.style.height = `${height}px`;
            c.style.justifyContent = half ? 'flex-end' : 'center';
            c.style.padding = `0 ${thickness + 4}px`;
            if (o.showValue) {
                const v = h('div', 'chart-cv', text);
                v.style.fontSize = `${Math.max(12, half ? size / 8 : size / 5.5)}px`;
                c.append(v);
            }
            if (o.label) c.append(h('div', 'chart-cl', o.label));
        } else this.center.style.height = '';
        this.plot.setAttribute('role', 'progressbar');
        this.plot.setAttribute('aria-valuemin', '0');
        this.plot.setAttribute('aria-valuemax', String(max));
        this.plot.setAttribute('aria-valuenow', String(value));
        this.plot.setAttribute('aria-valuetext', text);
        const title = this.getAttribute('aria-label') ?? o.label;
        return {
            empty: false, height, tip: null, legend: null,
            summary: `${title ? `${title}: ` : ''}${text}`,
            dataKey: String(pct), geomKey: JSON.stringify([size, thickness, half]),
        };
    }

    /* ---------- Leyenda, tabla y tooltip ---------- */

    private renderLegend(items?: LegendItem[] | null) {
        const el = this.legendEl;
        if (!items?.length) { el.hidden = true; el.replaceChildren(); return; }
        el.hidden = false;
        const visibleCount = items.filter(i => !i.hidden).length;
        el.replaceChildren(...items.map(it => {
            const b: HTMLElement = it.toggle ? h('button', 'chart-li') : h('span', 'chart-li');
            if (it.toggle) {
                (b as HTMLButtonElement).type = 'button';
                b.dataset.index = String(it.index);
                b.setAttribute('aria-pressed', String(!it.hidden));
                // No se puede ocultar la última que queda
                if (!it.hidden && visibleCount <= 1) (b as HTMLButtonElement).disabled = true;
            }
            const sw = h('span', 'chart-sw');
            sw.style.background = it.color;
            b.append(sw, h('span', 'chart-ll', it.label));
            if (it.value != null) b.append(h('b', '', it.value));
            return b;
        }));
    }

    private renderTable(res: DrawResult) {
        this.table.replaceChildren();
        if (!res.table) return;
        const cap = h('caption', '', res.summary);
        const thead = h('thead');
        const hr = h('tr');
        for (const c of res.table.head) { const th = h('th', '', c); th.scope = 'col'; hr.append(th); }
        thead.append(hr);
        const tbody = h('tbody');
        for (const row of res.table.rows) {
            const tr_ = h('tr');
            row.forEach((c, i) => { const cell = i === 0 ? h('th', '', c) : h('td', '', c); if (i === 0) (cell as HTMLTableCellElement).scope = 'row'; tr_.append(cell); });
            tbody.append(tr_);
        }
        this.table.append(cap, thead, tbody);
    }

    /** Recuadro flotante sobre (x, y) sin salirse del gráfico: encima del punto y, si no cabe, debajo */
    private renderTip(tip: DrawResult['tip'], width: number) {
        const el = this.tip;
        if (!tip) { el.classList.remove('chart-on'); return; }
        el.replaceChildren();
        if (typeof tip.content === 'string') el.textContent = tip.content; else el.append(tip.content);
        el.classList.add('chart-on');
        const w = el.offsetWidth || 0, hgt = el.offsetHeight || 0;
        const left = Math.min(Math.max(0, tip.x - w / 2), Math.max(0, width - w));
        const top = tip.y - hgt - 10 >= 0 ? tip.y - hgt - 10 : tip.y + 12;
        el.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
    }

    /* ---------- Selección, leyenda y zoom ---------- */

    private setSelected(i: number | null, announce = false) {
        if (i === this.selected) return;
        this.selected = i;
        this.draw();
        const detail = i == null ? null : this.pie ? this.pieSelectionOf(i) : this.resolved ? this.selectionOf(i) : null;
        if (announce) this.live.textContent = detail ? this.describe(detail) : '';
        this.emit('select', detail);
    }

    private describe(d: ChartSelection | PieSelection): string {
        if ('values' in d) return `${d.label ? `${d.label}: ` : ''}${d.values.map(v => `${v.name ? `${v.name} ` : ''}${v.value == null ? '—' : this.fmtValue(v.value)}`).join(', ')}`;
        return `${d.label ?? ''}: ${this.fmtValue(d.value)} (${this.fmtPercent(d.percent)})`;
    }

    /** Oculta o muestra una serie (o una porción) desde la leyenda */
    toggle(index: number): void {
        if (!Number.isInteger(index) || index < 0) return;
        if (this.off.has(index)) this.off.delete(index);
        else {
            const total = this.pie ? ((this.data ?? []) as PieDatum[]).length : this.resolved?.series.length ?? 0;
            if (total - this.off.size <= 1) return;
            this.off.add(index);
        }
        this.selected = null;
        this.draw();
        // El foco se queda en el botón de la leyenda (se vuelve a crear al dibujar)
        (this.legendEl.querySelector(`button[data-index="${index}"]`) as HTMLButtonElement | null)?.focus();
        this.emit('legend-toggle', { index, hidden: this.off.has(index) });
    }

    /** Las series (o porciones) ocultas desde la leyenda */
    get hiddenSeries(): number[] { return [...this.off]; }

    private setView(v: Viewport | null) {
        const geo = this.geo;
        if (!geo || geo.kind !== 'cartesian') { this.view = null; return; }
        const o = this.opts();
        const next = v && clampViewport(v, geo.full, o.maxZoom);
        const final = !next || next.span >= geo.full - 1e-6 ? null : next;
        const prev = this.view;
        if ((!prev && !final) || (prev && final && Math.abs(prev.start - final.start) < 1e-3 && Math.abs(prev.span - final.span) < 1e-3)) return;
        this.view = final;
        // Durante el gesto llegan más movimientos que fotogramas: se dibuja una vez por fotograma
        cancelAnimationFrame(this.viewFrame);
        this.viewFrame = requestAnimationFrame(() => this.draw());
        this.emit('zoom-change', final ? viewportRange(final, geo.slots) : null);
    }

    private local(e: { clientX: number; clientY: number }) {
        const rect = this.plot.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    private canSelect() {
        const t = this.lastOpts ?? this.opts();
        return t.type !== 'progress' && (t.tooltip !== false || t.type === 'pie' || t.type === 'donut');
    }

    private onPointerDown(e: PointerEvent) {
        if (!this.geo) return;
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const g = this.gesture;
        g.touch = e.pointerType !== 'mouse';
        if (this.pointers.size === 2 && this.geo.zoomable) {
            const [a, b] = [...this.pointers.values()];
            Object.assign(g, { mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx0: this.local({ clientX: (a.x + b.x) / 2, clientY: 0 }).x, start: this.geo.view });
            this.setSelected(null);
            return;
        }
        Object.assign(g, { mode: 'tap', x: e.clientX, y: e.clientY, before: this.selected, start: this.geo.view });
        try { this.plot.setPointerCapture?.(e.pointerId); } catch { /* sin soporte */ }
    }

    private onPointerMove(e: PointerEvent) {
        const geo = this.geo;
        if (!geo) return;
        const g = this.gesture;
        if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (g.mode === 'pinch') {
            if (this.pointers.size < 2) return; // se levantó un dedo: hasta soltar
            const [a, b] = [...this.pointers.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
            const cx = this.local({ clientX: (a.x + b.x) / 2, clientY: 0 }).x;
            // El índice bajo el centro de los dedos se queda bajo el centro (zoom + desplazamiento a la vez)
            const v0 = g.start;
            const span = clampViewport({ span: v0.span * (g.d0 / d), start: 0 }, geo.full, this.opts().maxZoom).span;
            const anchor = v0.start + ((g.cx0 - geo.plotL) / geo.plotW) * v0.span;
            this.setView({ span, start: anchor - ((cx - geo.plotL) / geo.plotW) * span });
            return;
        }
        const { x, y } = this.local(e);
        if (this.pointers.has(e.pointerId) && g.mode !== 'none') {
            const dx = e.clientX - g.x, dy = e.clientY - g.y;
            if (g.mode === 'tap' && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
                const zoomed = geo.view.span < geo.full - 1e-6;
                g.mode = geo.pannable && zoomed ? 'pan' : 'scrub';
                g.start = geo.view;
            }
            if (g.mode === 'pan') { this.setView({ span: g.start.span, start: g.start.start - (dx / geo.plotW) * g.start.span }); return; }
            if (g.mode === 'scrub' && this.canSelect()) { const i = geo.pick(x, y); if (i != null) this.setSelected(i); }
            if (e.pointerType !== 'mouse') return;
        }
        // Ratón sin pulsar: se selecciona al pasar por encima
        if (e.pointerType === 'mouse' && this.canSelect() && g.mode !== 'pan') this.setSelected(geo.pick(x, y));
    }

    private onPointerUp(e: PointerEvent) {
        const g = this.gesture;
        const mode = g.mode;
        this.onPointerEnd(e);
        if (mode !== 'tap' || !this.geo) return;
        const t = performance.now();
        const zoomed = this.geo.view.span < this.geo.full - 1e-6;
        if (e.pointerType !== 'mouse' && this.geo.pannable && zoomed && t - g.lastTap < 300) {
            g.lastTap = 0;
            this.setView(null);
            this.setSelected(null);
            return;
        }
        g.lastTap = t;
        if (!this.canSelect()) return;
        const { x, y } = this.local(e);
        const i = this.geo.pick(x, y);
        // Al tocar: selecciona o, si es lo mismo, quita (con ratón, la selección sigue al cursor)
        if (e.pointerType === 'mouse') this.setSelected(i);
        else this.setSelected(i != null && i === g.before ? null : i);
    }

    private onPointerEnd(e: PointerEvent) {
        this.pointers.delete(e.pointerId);
        if (!this.pointers.size) this.gesture.mode = 'none';
    }

    private onWheel(e: WheelEvent) {
        const geo = this.geo;
        if (!geo || geo.kind !== 'cartesian' || !(geo.zoomable || geo.pannable)) return;
        const v = geo.view;
        const zoomed = v.span < geo.full - 1e-6;
        // Ctrl/⌘ + rueda (y el pellizco del trackpad, que llega así): zoom donde está el cursor
        if ((e.ctrlKey || e.metaKey) && geo.zoomable) {
            e.preventDefault();
            const { x } = this.local(e);
            const span = clampViewport({ span: v.span * Math.exp(e.deltaY * 0.01), start: 0 }, geo.full, this.opts().maxZoom).span;
            const anchor = v.start + ((x - geo.plotL) / geo.plotW) * v.span;
            this.setView({ span, start: anchor - ((x - geo.plotL) / geo.plotW) * span });
            return;
        }
        // Rueda horizontal (o Mayús + rueda) con zoom: desplaza
        const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
        if (zoomed && dx) {
            e.preventDefault();
            this.setView({ span: v.span, start: v.start + (dx / geo.plotW) * v.span });
        }
    }

    /** Teclado: flechas recorren los puntos (o porciones), Inicio / Fin, Escape quita; + y - hacen zoom */
    private onKey(e: KeyboardEvent) {
        const geo = this.geo;
        if (!geo || !this.canSelect()) return;
        const n = geo.count;
        if (!n) return;
        const cur = this.selected;
        let next: number | null | undefined;
        const lo = geo.kind === 'cartesian' ? Math.max(0, Math.ceil(geo.view.start - 1e-6)) : 0;
        const hi = geo.kind === 'cartesian' ? Math.min(n - 1, Math.floor(geo.view.start + geo.view.span - (geo.slots ? 1 : 0) + 1e-6)) : n - 1;
        switch (e.key) {
            case 'ArrowRight': case 'ArrowDown': next = cur == null ? lo : Math.min(n - 1, cur + 1); break;
            case 'ArrowLeft': case 'ArrowUp': next = cur == null ? hi : Math.max(0, cur - 1); break;
            case 'Home': next = 0; break;
            case 'End': next = n - 1; break;
            case 'Escape': next = null; break;
            case '+': case '=': if (geo.zoomable) { this.setView({ span: geo.view.span / 1.5, start: geo.view.start + geo.view.span / 6 }); e.preventDefault(); } return;
            case '-': if (geo.zoomable) { this.setView({ span: geo.view.span * 1.5, start: geo.view.start - geo.view.span / 4 }); e.preventDefault(); } return;
            default: return;
        }
        e.preventDefault();
        // En tarta, las porciones vacías se saltan
        if (this.pie && next != null) {
            const dir = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
            let guard = n;
            while (guard-- > 0 && !this.pie.items[next]?.value) next = ((next + dir) % n + n) % n;
        }
        // Con zoom o visible-points, la ventana sigue a la selección
        if (geo.kind === 'cartesian' && next != null && geo.pannable && (next < lo || next > hi)) {
            const v = geo.view;
            this.setView({ span: v.span, start: next < lo ? next : next - v.span + (geo.slots ? 1 : 0) });
        }
        this.setSelected(next, true);
    }
}

define('fs-chart', FsChart);

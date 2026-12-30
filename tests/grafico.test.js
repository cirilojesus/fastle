import { mount, $ } from './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const chart = await import('../dist/core/chart.js');
const math = await import('../dist/core/utils/chart-math.js');

const $$ = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)];
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'];

/** Monta un <fs-chart> sin animación (y con ancho fijo: happy-dom no tiene layout) */
function make(attrs, props = {}) {
  const el = mount(`<fs-chart width="600" animate="false" ${attrs}></fs-chart>`);
  Object.assign(el, props);
  return el;
}

/* ---------------- Cálculos ---------------- */

test('niceScale: límites y marcas redondos', () => {
  assert.deepEqual(math.niceScale(0, 97, 5), { min: 0, max: 100, ticks: [0, 20, 40, 60, 80, 100] });
  assert.deepEqual(math.niceScale(-12, 38, 5).ticks, [-20, -10, 0, 10, 20, 30, 40]);
  // Un solo valor: se abre un poco para que se vea
  const one = math.niceScale(50, 50);
  assert.ok(one.min < 50 && one.max > 50);
  assert.deepEqual(math.niceScale(0, 0.9, 4).ticks, [0, 0.5, 1]);
});

test('valueScale: incluye el 0, las líneas de referencia y respeta yMin / yMax', () => {
  assert.equal(math.valueScale([40, 60], { includeZero: true }).min, 0);
  assert.ok(math.valueScale([40, 60], {}).min > 0);
  assert.equal(math.valueScale([40, 60], { refs: [150] }).max >= 150, true);
  const fixed = math.valueScale([40, 60], { yMin: 30, yMax: 70 });
  assert.equal(fixed.min, 30);
  assert.equal(fixed.max, 70);
  assert.ok(fixed.ticks.every(t => t >= 30 && t <= 70));
});

test('compactNumber y formatos según el idioma de la página', () => {
  assert.equal(math.compactNumber(1500), '1,5k');
  assert.equal(math.compactNumber(2300000), '2,3M');
  assert.equal(math.compactNumber(12.345), '12,3');
  assert.equal(math.defaultFormatValue(12345.678), '12.345,68');
  assert.equal(math.formatPercentDefault(45.3), '45%');
  assert.equal(math.formatPercentDefault(4.56), '4,6%');
});

test('resolveColor: claves del tema → variables CSS', () => {
  assert.equal(math.resolveColor('primary.100'), 'var(--fs-primary-100)');
  assert.equal(math.resolveColor('success'), 'var(--fs-success-100)');
  assert.equal(math.resolveColor('danger-200'), 'var(--fs-danger-200)');
  assert.equal(math.resolveColor('surface'), 'var(--fs-surface)');
  assert.equal(math.resolveColor('#ff0000'), '#ff0000');
  assert.equal(math.resolveColor('rebeccapurple'), 'rebeccapurple');
});

test('linePath: lineal, hueco con null, área, escalones y monótona', () => {
  assert.equal(math.linePath([0, 10, 20], [5, 6, 7]), 'M0,5L10,6L20,7');
  // null corta la línea: dos tramos
  assert.equal(math.linePath([0, 10, 20, 30], [5, null, 7, 8]), 'M0,5M20,7L30,8');
  assert.equal(math.linePath([0, 10], [5, 6], 'linear', 50), 'M0,5L10,6L10,50L0,50Z');
  assert.equal(math.linePath([0, 10], [5, 6], 'step'), 'M0,5H10V6');
  const mono = math.linePath([0, 10, 20, 30], [5, 9, 2, 4], 'monotone');
  assert.equal((mono.match(/C/g) ?? []).length, 3);
});

test('arcPath: porción, donut y círculo completo', () => {
  assert.match(math.arcPath(100, 100, 50, 0, 0, Math.PI / 2), /^M100,100L100,50A50,50 0 0 1 150,100Z$/);
  assert.match(math.arcPath(100, 100, 50, 30, 0, Math.PI), /A30,30 0 0 0/);
  const full = math.arcPath(100, 100, 50, 0, 0, Math.PI * 2);
  assert.equal((full.match(/A/g) ?? []).length, 2);
  assert.equal(math.arcPath(0, 0, 10, 0, 1, 1), '');
});

test('normalizeSeries: datos simples con objetos o varias series', () => {
  const n = math.normalizeSeries([1, { label: 'B', value: 2, color: 'danger' }, null], null, ['A', 'x', 'C']);
  assert.deepEqual(n.series[0].data, [1, 2, null]);
  assert.deepEqual(n.labels, ['A', 'B', 'C']);
  assert.deepEqual(n.pointColors, [undefined, 'danger', undefined]);
  const m = math.normalizeSeries(null, [{ name: 'a', data: [1, 2] }, { name: 'b', data: [3, 4, 5] }], ['x', 'y', 'z']);
  assert.equal(m.length, 3);
});

test('apilado: positivos hacia arriba y negativos hacia abajo, por separado', () => {
  const series = [{ data: [4, -2, 3] }, { data: [6, -1, null] }];
  assert.deepEqual(math.stackSums(series, 3), [{ pos: 10, neg: 0 }, { pos: 0, neg: -3 }, { pos: 3, neg: 0 }]);
  assert.deepEqual(math.stackSegments(series, 3), [[[0, 4], [0, -2], [0, 3]], [[4, 10], [-2, -3], null]]);
});

test('tarta: ángulos, porción bajo el cursor y "Otros"', () => {
  const a = math.pieAngles([1, 1, 2]);
  assert.equal(a.length, 3);
  assert.ok(Math.abs(a[2][1] - Math.PI * 2) < 1e-9);
  assert.ok(Math.abs(a[1][0] - Math.PI / 2) < 1e-9);
  // Empieza arriba y va en sentido horario: a la derecha está la primera, abajo a la izquierda la tercera
  assert.equal(math.pieHit(a, 10, -1), 0);
  assert.equal(math.pieHit(a, 1, 10), 1);
  assert.equal(math.pieHit(a, -10, 0), 2);
  // Con startAngle, todo gira
  assert.ok(Math.abs(math.pieAngles([1, 1], 90)[0][0] - Math.PI / 2) < 1e-9);
  const { items, total } = math.pieItems([50, 40, 2, 3, -5], { labels: ['A', 'B', 'C', 'D', 'E'], groupSmall: 5, othersLabel: 'Otros' });
  assert.equal(total, 95);
  assert.deepEqual(items.map(i => i.label), ['A', 'B', 'E', 'Otros']);
  assert.equal(items.at(-1).value, 5);
});

test('zoom: la ventana no se sale y respeta el zoom máximo', () => {
  assert.deepEqual(math.clampViewport({ start: -3, span: 4 }, 10), { start: 0, span: 4 });
  assert.deepEqual(math.clampViewport({ start: 9, span: 4 }, 10), { start: 6, span: 4 });
  assert.equal(math.clampViewport({ start: 0, span: 0.1 }, 100, 10).span, 10);
  assert.deepEqual(math.viewportRange({ start: 2, span: 4 }, true), { start: 2, end: 5 });
  assert.deepEqual(math.viewportRange({ start: 2, span: 4 }, false), { start: 2, end: 6 });
});

/* ---------------- Componente ---------------- */

test('registra fs-chart y exporta la clase y los helpers', () => {
  assert.ok(customElements.get('fs-chart'));
  assert.equal(customElements.get('fs-chart'), chart.FsChart);
  assert.equal(typeof chart.linePath, 'function');
});

test('línea: path, puntos, etiquetas del eje, colores del tema y resumen accesible', () => {
  const el = make('type="line"', { data: [120, 340, 280, 510, 460, 620], labels: MESES });
  const line = $(el, 'path.chart-line');
  assert.ok(line.getAttribute('d').startsWith('M'));
  assert.equal(line.style.stroke, 'var(--fs-primary-100)');
  assert.equal($$(el, 'circle.chart-dot').length, 6);
  const axis = $$(el, 'text.chart-axis').map(t => t.textContent);
  assert.ok(axis.includes('Ene') && axis.includes('Jun'));
  const plot = $(el, '.chart-plot');
  assert.equal(plot.getAttribute('role'), 'img');
  const label = plot.getAttribute('aria-label');
  assert.match(label, /Gráfico de líneas/);
  assert.match(label, /de Ene a Jun/);
  assert.match(label, /mínimo 120, máximo 620/);
  // Tabla oculta con los datos
  assert.equal($$(el, 'table.chart-sr tbody tr').length, 6);
  assert.equal($(el, 'table.chart-sr tbody tr th').textContent, 'Ene');
  // Una sola serie: sin leyenda
  assert.equal($(el, '.chart-legend').hidden, true);
});

test('datos por atributo: JSON y listas con comas', () => {
  const el = make('type="column" data="[3, 5, 2]" labels="Uno, Dos, Tres" colors="success"');
  const bars = $$(el, 'rect.chart-bar');
  assert.equal(bars.length, 3);
  assert.equal(bars[0].style.fill, 'var(--fs-success-100)');
  assert.ok($$(el, 'text.chart-axis').some(t => t.textContent === 'Dos'));
});

test('area: rellena hasta el 0 con degradado', () => {
  const el = make('type="area"', { data: [10, 20, 15], labels: ['a', 'b', 'c'] });
  assert.ok($(el, 'path.area').getAttribute('d').endsWith('Z'));
  assert.match($(el, 'path.area').style.fill, /^url\(#/);
  assert.ok($(el, 'linearGradient'));
  assert.match($(el, 'path.chart-line').getAttribute('d'), /C/); // monotone por defecto
});

test('sparkline: sin ejes, sin rejilla y 40 px de alto', () => {
  const el = make('type="sparkline"', { data: [3, 5, 4, 8, 6] });
  assert.equal($(el, 'svg').getAttribute('height'), '40');
  assert.equal($$(el, 'text.chart-axis').length, 0);
  assert.equal($$(el, 'line.chart-grid').length, 0);
  assert.equal($$(el, 'circle.chart-dot').length, 0);
});

test('barras agrupadas y apiladas: alturas proporcionales y apilado correcto', () => {
  const series = [{ name: 'Online', data: [40, 60] }, { name: 'Tienda', data: [60, 20] }];
  const grouped = make('type="bar" y-min="0" y-max="100"', { series, labels: ['2024', '2025'] });
  const g = $$(grouped, 'rect.chart-bar').map(r => Number(r.getAttribute('height')));
  assert.equal(g.length, 4);
  assert.ok(Math.abs(g[0] / g[1] - 40 / 60) < 0.01);

  const stacked = make('type="bar" stacked y-min="0" y-max="100"', { series, labels: ['2024', '2025'] });
  const rects = $$(stacked, 'rect.chart-bar');
  const [a, b] = rects; // categoría 0: Online (0→40) y Tienda (40→100)
  const ha = Number(a.getAttribute('height')), hb = Number(b.getAttribute('height'));
  assert.ok(Math.abs(ha / hb - 40 / 60) < 0.01);
  // La de arriba empieza donde acaba la de abajo
  assert.ok(Math.abs(Number(b.getAttribute('y')) + hb - Number(a.getAttribute('y'))) < 0.02);
  // Las barras apiladas comparten x y ancho
  assert.equal(a.getAttribute('x'), b.getAttribute('x'));
});

test('barras con negativos: línea del 0 y barras hacia abajo', () => {
  const el = make('type="column"', { data: [5, -3, 2], labels: ['a', 'b', 'c'] });
  assert.ok($(el, 'line.chart-zero'));
  const zeroY = Number($(el, 'line.chart-zero').getAttribute('y1'));
  const neg = $$(el, 'rect.chart-bar')[1];
  assert.ok(Math.abs(Number(neg.getAttribute('y')) - zeroY) < 0.02);
});

test('barras horizontales: el alto depende de las categorías y las etiquetas van a la izquierda', () => {
  const el = make('type="horizontalBar" show-values', { data: [12, 30, 18, 7], labels: ['Madrid', 'Barcelona', 'Sevilla', 'Bilbao'] });
  assert.equal($(el, 'svg').getAttribute('height'), String(4 * 34 + 30));
  const bars = $$(el, 'rect.chart-bar');
  assert.ok(Number(bars[1].getAttribute('width')) > Number(bars[0].getAttribute('width')));
  assert.ok($$(el, 'text.chart-axis').some(t => t.textContent === 'Barcelona' && t.getAttribute('text-anchor') === 'end'));
  assert.ok($$(el, 'text.chart-val').some(t => t.textContent === '30'));
});

test('leyenda: varias series, ocultar y volver a mostrar (no deja ocultar la última)', () => {
  const series = [{ name: 'Ingresos', data: [5, 6, 7] }, { name: 'Gastos', data: [3, 4, 2] }];
  const el = make('type="line"', { series, labels: ['a', 'b', 'c'] });
  const events = [];
  el.addEventListener('legend-toggle', e => events.push(e.detail));
  const buttons = () => $$(el, '.chart-legend button.chart-li');
  assert.equal($(el, '.chart-legend').hidden, false);
  assert.deepEqual(buttons().map(b => b.textContent), ['Ingresos', 'Gastos']);
  assert.equal($$(el, 'path.chart-line').length, 2);

  buttons()[1].click();
  assert.equal($$(el, 'path.chart-line').length, 1);
  assert.equal(buttons()[1].getAttribute('aria-pressed'), 'false');
  assert.deepEqual(el.hiddenSeries, [1]);
  assert.deepEqual(events, [{ index: 1, hidden: true }]);
  // La última visible no se puede ocultar
  assert.equal(buttons()[0].disabled, true);
  el.toggle(0);
  assert.equal($$(el, 'path.chart-line').length, 1);
  // Vuelve
  buttons()[1].click();
  assert.equal($$(el, 'path.chart-line').length, 2);
  // legend-position="top"
  el.setAttribute('legend-position', 'top');
  assert.ok($(el, '.chart-legend').classList.contains('chart-top'));
});

test('selección: evento select, tooltip, línea vertical y teclado', () => {
  const el = make('type="line"', { series: [{ name: 'Ventas', data: [10, 20, 30] }, { name: 'Coste', data: [5, null, 9] }], labels: ['Ene', 'Feb', 'Mar'] });
  const got = [];
  el.addEventListener('select', e => got.push(e.detail));
  el.select(1);
  assert.deepEqual(got[0], {
    index: 1, label: 'Feb',
    values: [{ name: 'Ventas', value: 20, color: 'var(--fs-primary-100)' }, { name: 'Coste', value: null, color: 'var(--fs-secondary-100)' }],
  });
  assert.ok($(el, '.chart-tip').classList.contains('chart-on'));
  assert.match($(el, '.chart-tip').textContent, /Feb.*Ventas: 20.*Coste: —/);
  assert.ok($(el, 'line.chart-cross'));

  const plot = $(el, '.chart-plot');
  assert.equal(plot.tabIndex, 0);
  plot.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(got.at(-1).index, 2);
  assert.match($(el, '.chart-sr[aria-live]').textContent, /Mar: Ventas 30, Coste 9/);
  plot.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(got.at(-1), null);
  assert.equal($(el, '.chart-tip').classList.contains('chart-on'), false);
});

test('tooltip="false" y formatValue / renderTooltip', () => {
  const el = make('type="column" tooltip="false"', { data: [1, 2], labels: ['a', 'b'] });
  el.select(0);
  assert.equal($(el, '.chart-tip').classList.contains('chart-on'), false);

  const el2 = make('type="column" show-values', { data: [1500, 2500], labels: ['a', 'b'] });
  el2.formatValue = v => `${v} €`;
  assert.ok($$(el2, 'text.chart-val').some(t => t.textContent === '1500 €'));
  el2.renderTooltip = sel => `<b>${sel.label}</b>`;
  el2.select(1);
  // Texto: se escapa, no se interpreta como HTML
  assert.equal($(el2, '.chart-tip').textContent, '<b>b</b>');
  assert.equal($(el2, '.chart-tip b'), null);
});

test('líneas de referencia con etiqueta', () => {
  const el = make('type="line"', { data: [10, 20, 30], labels: ['a', 'b', 'c'], referenceLines: [{ value: 25, label: 'Objetivo' }] });
  const ref = $$(el, 'text.chart-ref');
  assert.equal(ref.length, 1);
  assert.equal(ref[0].textContent, 'Objetivo');
  assert.equal(ref[0].style.fill, 'var(--fs-danger-100)');
});

test('visible-points y zoom: muestra los últimos N y emite zoom-change', () => {
  const data = Array.from({ length: 12 }, (_, i) => (i + 1) * 10);
  const labels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const el = make('type="line" visible-points="4" zoomable', { data, labels });
  // Solo se ven los 4 últimos puntos
  assert.equal($$(el, 'circle.chart-dot').length, 4);
  const axis = $$(el, 'text.chart-axis').map(t => t.textContent);
  assert.ok(axis.includes('Dic') && !axis.includes('Ene'));
  const zooms = [];
  el.addEventListener('zoom-change', e => zooms.push(e.detail));
  el.resetZoom();
  assert.deepEqual(zooms, [null]);
});

test('vacío y cargando', () => {
  const empty = make('type="line" empty-text="Todavía no hay ventas"', { data: [] });
  assert.equal($(empty, '.chart-state').hidden, false);
  assert.equal($(empty, '.chart-state').textContent, 'Todavía no hay ventas');
  assert.equal($(empty, '.chart-plot').getAttribute('aria-label'), 'Todavía no hay ventas');

  const loading = make('type="bar" loading', { data: [1, 2] });
  assert.ok($(loading, '.chart-state fs-spinner'));
  assert.equal($(loading, '.chart-plot').getAttribute('aria-busy'), 'true');
  loading.removeAttribute('loading');
  assert.equal($(loading, '.chart-state').hidden, true);
  assert.equal($$(loading, 'rect.chart-bar').length, 2);
});

test('tarta: porciones, porcentajes en la leyenda y en las porciones, selección', () => {
  const el = make('type="pie"', { data: [{ label: 'Casa', value: 900 }, { label: 'Comida', value: 450 }, { label: 'Ocio', value: 150 }] });
  assert.equal($$(el, 'path.chart-slice').length, 3);
  assert.deepEqual($$(el, '.chart-legend .chart-li').map(li => li.textContent), ['Casa60%', 'Comida30%', 'Ocio10%']);
  assert.deepEqual($$(el, 'text.chart-pv').map(t => t.textContent), ['60%', '30%', '10%']);
  assert.match($(el, '.chart-plot').getAttribute('aria-label'), /Gráfico circular\. Total 1500\. Casa: 900 \(60%\)/);
  const got = [];
  el.addEventListener('select', e => got.push(e.detail));
  el.select(1);
  assert.deepEqual(got[0], { index: 1, label: 'Comida', value: 450, percent: 30, color: 'var(--fs-secondary-100)' });
  // En pie hay tooltip; las demás porciones se atenúan
  assert.match($(el, '.chart-tip').textContent, /Comida: 450 \(30%\)/);
  assert.equal($$(el, 'path.chart-slice')[0].style.opacity, '0.55');
});

test('donut: hueco, total en el centro (o lo seleccionado) y legend-value', () => {
  const el = make('type="donut" legend-value="value"', { data: [300, 100], labels: ['Pagado', 'Pendiente'] });
  assert.match($$(el, 'path.chart-slice')[0].getAttribute('d'), /L[\d.,]+A[\d.,]+ 0 [01] 0 /); // con radio interior
  assert.equal($(el, '.chart-center .chart-cv').textContent, '400');
  assert.equal($(el, '.chart-center .chart-cl').textContent, 'Total');
  assert.deepEqual($$(el, '.chart-legend .chart-li b').map(b => b.textContent), ['300', '100']);
  el.select(0);
  assert.equal($(el, '.chart-center .chart-cv').textContent, '300');
  assert.equal($(el, '.chart-center .chart-cl').textContent, 'Pagado · 75%');
  // En donut el tooltip no sale por defecto (lo dice el centro)
  assert.equal($(el, '.chart-tip').classList.contains('chart-on'), false);
  el.setAttribute('center-label', 'false');
  assert.equal($(el, '.chart-center').children.length, 0);
});

test('tarta: ocultar una porción desde la leyenda recalcula los porcentajes', () => {
  const el = make('type="pie"', { data: [50, 30, 20], labels: ['A', 'B', 'C'] });
  $$(el, '.chart-legend button.chart-li')[0].click();
  assert.deepEqual($$(el, '.chart-legend .chart-li').map(li => li.textContent), ['A', 'B60%', 'C40%']);
  assert.equal($$(el, 'path.chart-slice')[0].getAttribute('d'), '');
});

test('tarta: group-small junta las pequeñas en "Otros"', () => {
  const el = make('type="pie" group-small="5"', { data: [60, 30, 2, 3, 5], labels: ['A', 'B', 'C', 'D', 'E'] });
  assert.deepEqual($$(el, '.chart-legend .chart-ll').map(l => l.textContent), ['A', 'B', 'E', 'Otros']);
});

test('progreso: aro, porcentaje en el centro y role="progressbar"', () => {
  const el = make('type="progress" value="65" label="Completado"');
  const plot = $(el, '.chart-plot');
  assert.equal(plot.getAttribute('role'), 'progressbar');
  assert.equal(plot.getAttribute('aria-valuenow'), '65');
  assert.equal(plot.getAttribute('aria-valuemax'), '100');
  assert.equal($(el, '.chart-center .chart-cv').textContent, '65%');
  assert.equal($(el, '.chart-center .chart-cl').textContent, 'Completado');
  const bar = $(el, 'path.value');
  const len = Number(bar.getAttribute('stroke-dasharray').split(' ')[0]);
  assert.ok(Math.abs(Number(bar.getAttribute('stroke-dashoffset')) - len * 0.35) < 0.05);
  el.setAttribute('half', '');
  assert.equal($(el, 'svg').getAttribute('height'), String(60 + 6));
});

test('animación de entrada: empieza en la base y termina en los valores', async () => {
  const el = mount('<fs-chart type="column" width="400" duration="40"></fs-chart>');
  el.data = [10, 20];
  const first = $$(el, 'rect.chart-bar').map(r => Number(r.getAttribute('height')));
  assert.deepEqual(first, [0, 0]);
  await new Promise(r => setTimeout(r, 200));
  const end = $$(el, 'rect.chart-bar').map(r => Number(r.getAttribute('height')));
  assert.ok(end[0] > 0 && Math.abs(end[1] / end[0] - 2) < 0.01);
  // animate="false": directo
  const still = make('type="column"', { data: [10, 20] });
  assert.ok(Number($$(still, 'rect.chart-bar')[0].getAttribute('height')) > 0);
});

test('sin layout usa un ancho por defecto; con width, ese ancho', () => {
  const el = mount('<fs-chart animate="false"></fs-chart>');
  el.data = [1, 2, 3];
  assert.equal($(el, 'svg').getAttribute('width'), '600');
  el.setAttribute('width', '320');
  assert.equal($(el, 'svg').getAttribute('width'), '320');
});

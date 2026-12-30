import { mount, $ } from './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { ListStore } = await import('../dist/core/async-list.js');
await import('../dist/core/table.js');
const { filterData, cleanFilters, filterCount } = await import('../dist/core/filter.js');

const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
const $$ = (el, sel) => Array.from(el.shadowRoot.querySelectorAll(sel));
const texts = (el, sel) => $$(el, sel).map(n => n.textContent.trim());

const PEDIDOS = [
  { id: 1, cliente: 'Lucía', total: 120, fecha: '2025-03-02' },
  { id: 2, cliente: 'Álvaro', total: 45.5, fecha: '2025-01-15' },
  { id: 3, cliente: 'Marta', total: 300, fecha: '2025-02-20' },
  { id: 4, cliente: 'Bruno', total: null, fecha: '2025-04-01' },
];
const COLS = [
  { key: 'cliente', title: 'Cliente', sortable: true },
  { key: 'total', title: 'Total', align: 'right', sortable: true, footer: rows => rows.reduce((a, r) => a + (r.total ?? 0), 0) },
];

function table(attrs = '') {
  const t = mount(`<fs-table ${attrs}></fs-table>`);
  t.columns = COLS;
  t.data = PEDIDOS;
  return t;
}
const clienteCol = (t) => $$(t, 'tbody tr.table-data').map(tr => tr.querySelector('td').textContent);

/* ---------------- fs-table ---------------- */

test('fs-table: tabla real con cabecera, filas y celdas', () => {
  const t = table();
  assert.equal(texts(t, 'thead th').length, 2);
  assert.deepEqual(clienteCol(t), ['Lucía', 'Álvaro', 'Marta', 'Bruno']);
  assert.equal($(t, 'td[data-align="right"]').textContent, '120');
  // null se ve vacío
  assert.equal($$(t, 'tbody tr.table-data')[3].querySelectorAll('td')[1].textContent, '');
});

test('fs-table: ordenar asc → desc → sin orden, con aria-sort y evento', () => {
  const t = table();
  const events = [];
  t.addEventListener('sort-change', e => events.push(e.detail.sort));
  const btn = () => $(t, 'th button.table-sort');
  btn().click();
  assert.deepEqual(clienteCol(t), ['Álvaro', 'Bruno', 'Lucía', 'Marta']);
  assert.equal($(t, 'th').getAttribute('aria-sort'), 'ascending');
  btn().click();
  assert.deepEqual(clienteCol(t), ['Marta', 'Lucía', 'Bruno', 'Álvaro']);
  assert.equal($(t, 'th').getAttribute('aria-sort'), 'descending');
  btn().click();
  assert.deepEqual(clienteCol(t), ['Lucía', 'Álvaro', 'Marta', 'Bruno']);
  assert.equal($(t, 'th').getAttribute('aria-sort'), 'none');
  assert.deepEqual(events, [{ key: 'cliente', direction: 'asc' }, { key: 'cliente', direction: 'desc' }, null]);
});

test('fs-table: números se ordenan como números y los vacíos al final', () => {
  const t = table();
  t.sort = { key: 'total', direction: 'asc' };
  assert.deepEqual(clienteCol(t), ['Álvaro', 'Lucía', 'Marta', 'Bruno']);
});

test('fs-table: sort-change cancelado no reordena; manual-sort solo avisa', () => {
  const t = table();
  t.addEventListener('sort-change', e => e.preventDefault());
  $(t, 'th button.table-sort').click();
  assert.equal(t.sort, null);
  const m = table('manual-sort');
  let got = null;
  m.addEventListener('sort-change', e => (got = e.detail.sort));
  $(m, 'th button.table-sort').click();
  assert.deepEqual(got, { key: 'cliente', direction: 'asc' });
  assert.deepEqual(clienteCol(m), ['Lucía', 'Álvaro', 'Marta', 'Bruno']);
});

test('fs-table: colspan por fila tapa las columnas siguientes', () => {
  const t = mount('<fs-table></fs-table>');
  t.columns = [
    { key: 'a', title: 'A', colSpan: row => (row.resumen ? 3 : 1) },
    { key: 'b', title: 'B' },
    { key: 'c', title: 'C' },
  ];
  t.data = [{ id: 1, a: 'x', b: 'y', c: 'z' }, { id: 2, a: 'Resumen', resumen: true }];
  const rows = $$(t, 'tbody tr.table-data');
  assert.equal(rows[0].querySelectorAll('td').length, 3);
  assert.equal(rows[1].querySelectorAll('td').length, 1);
  assert.equal(rows[1].querySelector('td').colSpan, 3);
});

test('fs-table: fila de totales con footerColSpan y suma de todas las filas', () => {
  const t = mount('<fs-table page-size="2"></fs-table>');
  t.columns = [
    { key: 'cliente', title: 'Cliente', footer: 'Total', footerColSpan: 2 },
    { key: 'fecha', title: 'Fecha' },
    { key: 'total', title: 'Total', footer: rows => rows.reduce((a, r) => a + (r.total ?? 0), 0) },
  ];
  t.data = PEDIDOS;
  const cells = $$(t, 'tfoot td');
  assert.equal(cells.length, 2);
  assert.equal(cells[0].colSpan, 2);
  assert.equal(cells[0].textContent, 'Total');
  // Con paginación, los totales son de todas las filas (no solo de la página)
  assert.equal(cells[1].textContent, '465.5');
});

test('fs-table: grupos de columnas en dos filas de cabecera', () => {
  const t = mount('<fs-table></fs-table>');
  t.columns = [
    { key: 'cliente', title: 'Cliente' },
    { title: 'Precio', children: [{ key: 'base', title: 'Base' }, { key: 'iva', title: 'IVA' }] },
  ];
  t.data = [{ id: 1, cliente: 'A', base: 10, iva: 2.1 }];
  const rows = $$(t, 'thead tr');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].querySelector('th').rowSpan, 2);
  assert.equal(rows[0].querySelectorAll('th')[1].colSpan, 2);
  assert.deepEqual(texts(t, 'thead tr:nth-child(2) th'), ['Base', 'IVA']);
  assert.equal($$(t, 'tbody td').length, 3);
});

test('fs-table: filas desplegables con aria-expanded y contenido escapado', () => {
  const t = table();
  t.renderExpanded = row => `<b>${row.cliente}</b>`;
  const keys = [];
  t.addEventListener('expanded-change', e => keys.push(e.detail.keys));
  const btn = () => $(t, 'button[data-action="expand"]');
  assert.equal(btn().getAttribute('aria-expanded'), 'false');
  btn().click();
  assert.equal(btn().getAttribute('aria-expanded'), 'true');
  const exp = $(t, 'tr.table-exp td');
  assert.equal(exp.textContent, '<b>Lucía</b>');
  assert.equal(exp.querySelector('b'), null);
  assert.equal(exp.colSpan, 3);
  // Pulsar la fila también la pliega
  $(t, 'tr.table-data td:nth-child(2)').click();
  assert.equal($(t, 'tr.table-exp'), null);
  assert.deepEqual(keys, [['1'], []]);
});

test('fs-table: render puede devolver un nodo', () => {
  const t = mount('<fs-table></fs-table>');
  t.columns = [{ key: 'estado', render: row => { const b = document.createElement('fs-badge'); b.textContent = row.estado; return b; } }];
  t.data = [{ id: 1, estado: 'Pagado' }];
  // El nodo va a la página (light DOM) y la celda lo muestra con un slot: le llegan los estilos de la página
  const badge = t.querySelector('fs-badge');
  assert.equal(badge.textContent, 'Pagado');
  assert.equal($(t, 'td slot').name, badge.slot);
  // Al volver a pintar no se acumulan
  t.data = [{ id: 1, estado: 'Pagado' }, { id: 2, estado: 'Pendiente' }];
  assert.equal(t.querySelectorAll('fs-badge').length, 2);
});

test('fs-table: selección múltiple y "todas"', () => {
  const t = table('selectable');
  let last;
  t.addEventListener('selection-change', e => (last = e.detail));
  const rowBox = $$(t, 'tbody fs-checkbox')[1];
  rowBox.checked = true;
  rowBox.dispatchEvent(new Event('change', { bubbles: true }));
  assert.deepEqual(last.keys, ['2']);
  assert.equal(last.rows[0].cliente, 'Álvaro');
  assert.ok($$(t, 'tbody tr.table-data')[1].classList.contains('table-selected'));
  assert.ok($(t, 'thead fs-checkbox').hasAttribute('indeterminate'));
  const all = $(t, 'thead fs-checkbox');
  all.dispatchEvent(new Event('change', { bubbles: true }));
  assert.deepEqual(t.selectedKeys, ['1', '2', '3', '4']);
  $(t, 'thead fs-checkbox').dispatchEvent(new Event('change', { bubbles: true }));
  assert.deepEqual(t.selectedKeys, []);
});

test('fs-table: selectable="single" deja solo una', () => {
  const t = table('selectable="single"');
  assert.equal($(t, 'thead fs-checkbox'), null);
  t.toggleRow('1');
  t.toggleRow('3');
  assert.deepEqual(t.selectedKeys, ['3']);
});

test('fs-table: paginación con rango y botones', () => {
  const t = table('page-size="3"');
  assert.equal($$(t, 'tbody tr.table-data').length, 3);
  assert.match($(t, '.table-pager .table-range').textContent, /1–3 de 4/);
  assert.ok($(t, '[data-page="prev"]').disabled);
  $(t, '[data-page="next"]').click();
  assert.equal(t.page, 1);
  assert.deepEqual(clienteCol(t), ['Bruno']);
  assert.match($(t, '.table-pager .table-range').textContent, /4–4 de 4/);
  assert.ok($(t, '[data-page="last"]').disabled);
});

test('fs-table: vacío, carga y key-field', () => {
  const t = mount('<fs-table empty-text="Nada por aquí"></fs-table>');
  t.columns = COLS;
  t.data = [];
  assert.equal($(t, 'td.table-empty').textContent, 'Nada por aquí');
  assert.equal($(t, 'td.table-empty').colSpan, 2);
  t.setAttribute('loading', '');
  assert.ok($$(t, 'tbody tr.skel').length > 0);
  assert.equal($(t, 'table').getAttribute('aria-busy'), 'true');
  const k = mount('<fs-table key-field="cliente"></fs-table>');
  k.columns = COLS;
  k.data = PEDIDOS;
  assert.equal($(k, 'tr.table-data').dataset.key, 'Lucía');
});

test('fs-table: row-click con la fila y su índice', () => {
  const t = table('clickable-rows');
  let got;
  t.addEventListener('row-click', e => (got = e.detail));
  $$(t, 'tr.table-data')[2].querySelector('td').click();
  assert.equal(got.row.cliente, 'Marta');
  assert.equal(got.index, 2);
  assert.equal($$(t, 'tr.table-data')[0].tabIndex, 0);
});

test('fs-table: con store carga, "Cargar más" y error con reintentar', async () => {
  let fail = false;
  const store = new ListStore({
    pageSize: 2,
    fetch: async ({ page }) => {
      if (fail) throw new Error('x');
      return { data: PEDIDOS.slice((page - 1) * 2, page * 2), total: 4 };
    },
  });
  const t = mount('<fs-table></fs-table>');
  t.columns = COLS;
  t.store = store;
  assert.ok($$(t, 'tr.skel').length > 0);
  await tick();
  assert.equal($$(t, 'tr.table-data').length, 2);
  const more = $(t, '.table-more button[data-fid="more"]');
  assert.ok(more);
  fail = true;
  more.click();
  await tick();
  assert.match($(t, '.table-more').textContent, /No se pudo cargar/);
  fail = false;
  $(t, '.table-more button[data-fid="retry"]').click();
  await tick();
  assert.equal($$(t, 'tr.table-data').length, 4);
  assert.equal($(t, '.table-more button'), null);
});

/* ---------------- ListStore ---------------- */

function fakeApi(total = 45, opts = {}) {
  const calls = [];
  const fetch = async ({ page, pageSize, params, signal, reason }) => {
    calls.push({ page, params, reason });
    if (opts.delay) await tick(opts.delay);
    if (signal?.aborted) throw new Error('aborted');
    if (opts.fail?.(page)) throw new Error('fallo');
    const all = Array.from({ length: total }, (_, i) => ({ id: i + 1, nombre: `Item ${i + 1}`, tipo: i % 2 ? 'b' : 'a' }))
      .filter(x => !params.tipo || x.tipo === params.tipo);
    return all.slice((page - 1) * pageSize, page * pageSize);
  };
  return { fetch, calls };
}

test('ListStore: páginas, hasMore por tamaño y estados', async () => {
  const api = fakeApi(45);
  const s = new ListStore({ fetch: api.fetch, pageSize: 20 });
  const statuses = [];
  s.subscribe(() => statuses.push(s.status));
  await s.load();
  assert.equal(s.data.length, 20);
  assert.equal(s.getState().hasMore, true);
  await s.loadMore();
  await s.loadMore();
  assert.equal(s.data.length, 45);
  assert.equal(s.getState().hasMore, false);
  await s.loadMore(); // ya no hay más: no pide
  assert.equal(api.calls.length, 3);
  assert.deepEqual(api.calls.map(c => c.page), [1, 2, 3]);
  assert.deepEqual(statuses, ['loading', 'success', 'loadingMore', 'success', 'loadingMore', 'success']);
});

test('ListStore: setParams recarga desde la primera página y quita los vacíos', async () => {
  const api = fakeApi(10);
  const s = new ListStore({ fetch: api.fetch, pageSize: 20 });
  await s.load();
  await s.setParams({ tipo: 'a', q: '' });
  assert.deepEqual(s.params, { tipo: 'a' });
  assert.equal(s.data.length, 5);
  assert.equal(api.calls.at(-1).page, 1);
  await s.setParams({ tipo: 'a' }); // igual: no pide
  assert.equal(api.calls.length, 2);
});

test('ListStore: la respuesta tardía de otros params se ignora', async () => {
  const api = fakeApi(10, { delay: 5 });
  const s = new ListStore({ fetch: api.fetch });
  const first = s.load();
  const second = s.setParams({ tipo: 'b' });
  await Promise.all([first, second]);
  assert.ok(s.data.every(x => x.tipo === 'b'));
});

test('ListStore: caché en memoria de la primera página', async () => {
  const api = fakeApi(30);
  const a = new ListStore({ fetch: api.fetch, pageSize: 10, cacheKey: 'test-cache' });
  await a.load();
  const b = new ListStore({ fetch: api.fetch, pageSize: 10, cacheKey: 'test-cache' });
  // Al crearla ya tiene los datos de la caché, marcados como fromCache
  assert.equal(b.data.length, 10);
  assert.equal(b.getState().fromCache, true);
  await b.load();
  assert.equal(b.getState().fromCache, false);
  b.clearCache();
  const c = new ListStore({ fetch: api.fetch, pageSize: 10, cacheKey: 'test-cache' });
  assert.equal(c.data.length, 0);
});

test('ListStore: updateItem, removeItem, addItems y dedupe', async () => {
  let n = 0;
  const s = new ListStore({ pageSize: 2, fetch: async () => (n++ === 0 ? [{ id: 1 }, { id: 2 }] : [{ id: 2 }, { id: 3 }]) });
  await s.load();
  await s.loadMore();
  assert.deepEqual(s.data.map(x => x.id), [1, 2, 3]);
  s.updateItem('2', { nombre: 'dos' });
  assert.equal(s.data[1].nombre, 'dos');
  s.removeItem('1');
  s.addItems({ id: 9 });
  assert.deepEqual(s.data.map(x => x.id), [9, 2, 3]);
});

/* ---------------- fs-async-list ---------------- */

test('fs-async-list: carga, pinta con renderItem (escapado) y vacío', async () => {
  const l = mount('<fs-async-list page-size="5"></fs-async-list>');
  l.renderItem = item => `<i>${item.nombre}</i>`;
  l.fetch = fakeApi(3).fetch;
  assert.match($(l, '.status').textContent, /Cargando/);
  await tick();
  const items = $$(l, 'li.async-list-item');
  assert.equal(items.length, 3);
  assert.equal(items[0].textContent, '<i>Item 1</i>');
  assert.equal(items[0].querySelector('i'), null);
  assert.equal($(l, '.async-list-list').getAttribute('role'), 'list');

  const e = mount('<fs-async-list empty-text="Sin pedidos"></fs-async-list>');
  e.fetch = async () => [];
  await tick();
  assert.match($(e, '.status').textContent, /Sin pedidos/);
});

test('fs-async-list: scroll infinito con IntersectionObserver', async () => {
  const observers = [];
  globalThis.IntersectionObserver = class {
    constructor(cb, opts) { this.cb = cb; this.opts = opts; observers.push(this); }
    observe(el) { this.el = el; }
    disconnect() { this.off = true; }
  };
  try {
    const api = fakeApi(25);
    const l = mount('<fs-async-list page-size="10"></fs-async-list>');
    l.renderItem = item => item.nombre;
    l.fetch = api.fetch;
    await tick();
    const first = $$(l, 'li')[0];
    const io = observers.filter(o => !o.off).at(-1);
    assert.ok(io.el.classList.contains('async-list-sentinel'));
    io.cb([{ isIntersecting: true }]); io.cb([{ isIntersecting: false }]);
    assert.ok($(l, '.footer fs-spinner'), 'spinner al cargar más');
    await tick();
    assert.equal($$(l, 'li').length, 20);
    // Los elementos de antes no se vuelven a pintar
    assert.equal($$(l, 'li')[0], first);
    io.cb([{ isIntersecting: true }]); io.cb([{ isIntersecting: false }]);
    await tick();
    assert.equal($$(l, 'li').length, 25);
    io.cb([{ isIntersecting: true }]); io.cb([{ isIntersecting: false }]);
    await tick();
    assert.equal(api.calls.length, 3);
    // Si el final sigue a la vista tras llegar una página, pide la siguiente sola
    const api2 = fakeApi(30);
    const l2 = mount('<fs-async-list page-size="10"></fs-async-list>');
    l2.renderItem = item => { const d = document.createElement('div'); d.className = 'card'; d.textContent = item.nombre; return d; };
    l2.fetch = api2.fetch;
    observers.filter(o => !o.off).at(-1).cb([{ isIntersecting: true }]);
    for (let i = 0; i < 6; i++) await tick();
    assert.equal(api2.calls.length, 4); // la 4.ª llega vacía: sin total, así sabe que no hay más
    // Los nodos van a la página (light DOM): les llegan sus estilos
    assert.equal(l2.querySelectorAll('.card').length, 30);
    assert.equal($(l2, 'li slot').name, l2.querySelector('.card').slot);
  } finally {
    delete globalThis.IntersectionObserver;
  }
});

test('fs-async-list: sin IntersectionObserver, botón "Cargar más"; error con reintentar; refresh()', async () => {
  let failNext = false;
  const api = fakeApi(15, { fail: () => failNext });
  const l = mount('<fs-async-list page-size="10" end-text="No hay más"></fs-async-list>');
  l.fetch = api.fetch;
  l.renderItem = item => item.nombre;
  await tick();
  failNext = true;
  $(l, '.footer button').click();
  await tick();
  assert.match($(l, '.footer').textContent, /No se pudo cargar/);
  failNext = false;
  $(l, '.footer button[data-fid="retry"]').click();
  await tick();
  assert.equal($$(l, 'li').length, 15);
  assert.match($(l, '.footer').textContent, /No hay más/);
  await l.refresh();
  assert.equal(api.calls.at(-1).reason, 'refresh');
  assert.equal($$(l, 'li').length, 10);
});

test('fs-async-list: error en la primera carga y store compartido con filterItems', async () => {
  const l = mount('<fs-async-list></fs-async-list>');
  l.fetch = async () => { throw new Error('x'); };
  await tick();
  assert.equal($(l, '.status [role="alert"]') !== null, true);

  const store = new ListStore({ fetch: fakeApi(6).fetch });
  const s = mount('<fs-async-list item-min-width="200"></fs-async-list>');
  s.filterItems = x => x.tipo === 'a';
  s.renderItem = x => x.nombre;
  s.store = store;
  await tick();
  assert.equal($$(s, 'li').length, 3);
  assert.ok($(s, '.async-list-list').classList.contains('async-list-grid'));
});

/* ---------------- fs-filter ---------------- */

const CAMPOS = [
  { name: 'q', placeholder: 'Buscar…', searchIn: ['cliente', 'ciudad'] },
  { name: 'estado', type: 'select', label: 'Estado', options: [{ label: 'Pagado', value: 'pagado' }, { label: 'Pendiente', value: 'pendiente' }] },
  { name: 'urgente', type: 'switch', label: 'Solo urgentes' },
  { name: 'desde', type: 'date', label: 'Desde', searchIn: ['fecha'] },
  { name: 'periodo', type: 'dateRange', label: 'Periodo', searchIn: ['fecha'] },
  { name: 'canal', type: 'radio', label: 'Canal', options: [{ label: 'Web', value: 'web' }, { label: 'Tienda', value: 'tienda' }] },
  { name: 'tags', type: 'autocomplete', label: 'Etiquetas', options: [{ label: 'Rojo', value: 1 }, { label: 'Azul', value: 2 }], props: { multiple: true } },
];
const FILAS = [
  { id: 1, cliente: 'José Pérez', ciudad: 'Málaga', estado: 'pagado', urgente: true, fecha: '2025-03-10', canal: 'web', tags: 1 },
  { id: 2, cliente: 'Ana', ciudad: 'Sevilla', estado: 'pendiente', urgente: false, fecha: '2025-01-05', canal: 'tienda', tags: 2 },
  { id: 3, cliente: 'Pepe', ciudad: 'Cádiz', estado: 'pagado', urgente: false, fecha: '2025-02-01', canal: 'web', tags: 2 },
];

test('cleanFilters, filterCount y filterData', () => {
  const values = { q: '', estado: 'pagado', urgente: false, tags: [], periodo: { start: null, end: null } };
  assert.deepEqual(cleanFilters(CAMPOS, values), { estado: 'pagado' });
  assert.equal(filterCount(CAMPOS, values), 1);
  // Texto: sin acentos ni mayúsculas y en varios campos
  assert.deepEqual(filterData(FILAS, { q: 'jose' }, CAMPOS).map(r => r.id), [1]);
  assert.deepEqual(filterData(FILAS, { q: 'MALAGA' }, CAMPOS).map(r => r.id), [1]);
  assert.deepEqual(filterData(FILAS, { estado: 'pagado', urgente: true }, CAMPOS).map(r => r.id), [1]);
  assert.deepEqual(filterData(FILAS, { desde: '2025-02-01' }, CAMPOS).map(r => r.id), [1, 3]);
  assert.deepEqual(filterData(FILAS, { periodo: { start: '2025-01-01', end: '2025-02-15' } }, CAMPOS).map(r => r.id), [2, 3]);
  assert.deepEqual(filterData(FILAS, { tags: [2] }, CAMPOS).map(r => r.id), [2, 3]);
  assert.deepEqual(filterData(FILAS, { canal: 'tienda' }, CAMPOS).map(r => r.id), [2]);
});

/** Cambia el valor de un control de Fastle y lanza su change (como al elegir con el ratón) */
const pick = (el, value) => { el.value = value; el.dispatchEvent(new CustomEvent('change', { bubbles: true })); };

test('fs-filter: un control de Fastle por tipo (como el Control de easynat) y valor limpio al cambiar', () => {
  const f = mount('<fs-filter debounce="0" size="sm"></fs-filter>');
  f.fields = CAMPOS;
  assert.ok($(f, 'fs-input'));
  assert.ok($(f, 'fs-select'));
  assert.ok($(f, 'fs-switch'));
  assert.equal($$(f, 'fs-date-picker').length, 2);
  assert.equal($(f, 'fs-date-picker[type="date-range"]').getAttribute('label'), 'Periodo');
  assert.equal($$(f, 'fs-radio-group fs-radio').length, 2);
  assert.ok($(f, 'fs-search-input[multiple]'));
  assert.equal($(f, 'fs-select').getAttribute('placeholder'), 'Selecciona');
  assert.equal($(f, 'fs-select').getAttribute('size'), 'sm');
  assert.equal($$(f, '.filter-actions fs-button').length, 1); // limpiar (más de un campo)

  let last, outer = 0;
  f.addEventListener('change', e => { last = e.detail; outer++; });
  const sel = $(f, 'fs-select');
  pick(sel, '1');
  assert.deepEqual(last.values, { estado: 'pendiente' });
  assert.equal(outer, 1); // el change del fs-select no sale: solo el del fs-filter
  pick($(f, 'fs-radio-group'), '0');
  assert.deepEqual(last.values, { estado: 'pendiente', canal: 'web' });
  pick($(f, 'fs-date-picker[type="date-range"]'), '2025-01-01/');
  assert.deepEqual(last.values.periodo, { start: '2025-01-01', end: null });
  pick($(f, 'fs-date-picker:not([type])'), '2025-02-03');
  assert.equal(last.values.desde, '2025-02-03');
  assert.equal(last.all.urgente, false);
  assert.deepEqual(f.getValues(), last.values);
  f.clear();
  assert.deepEqual(last.values, {});
  assert.equal(sel.value, '');
  assert.equal($(f, 'fs-radio-group').value, '');
});

test('fs-filter: debounce en el texto', async () => {
  const f = mount('<fs-filter debounce="20"></fs-filter>');
  f.fields = [{ name: 'q', placeholder: 'Buscar…' }];
  const changes = [];
  f.addEventListener('change', e => changes.push(e.detail.values));
  const input = $(f, 'fs-input');
  for (const v of ['p', 'pe', 'pep']) { input.value = v; input.dispatchEvent(new Event('input', { bubbles: true })); }
  assert.equal(changes.length, 0);
  await tick(40);
  assert.deepEqual(changes, [{ q: 'pep' }]);
  assert.equal($$(f, '.filter-actions fs-button').length, 0); // un solo campo: sin "Limpiar"
});

test('fs-filter: mode="apply" avisa al aplicar', () => {
  const f = mount('<fs-filter mode="apply"></fs-filter>');
  f.fields = CAMPOS.slice(1, 3);
  let changes = 0, applied;
  f.addEventListener('change', () => changes++);
  f.addEventListener('apply', e => (applied = e.detail.values));
  const sw = $(f, 'fs-switch');
  sw.checked = true;
  sw.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(changes, 0);
  const buttons = $$(f, '.filter-actions fs-button');
  assert.equal(buttons.length, 2);
  buttons[1].click();
  assert.deepEqual(applied, { urgente: true });
});

test('fs-filter: chips de filtros activos (quitar uno vacía el campo)', () => {
  const f = mount('<fs-filter show-chips></fs-filter>');
  f.fields = CAMPOS.slice(0, 3);
  f.value = { estado: 'pagado', urgente: true };
  const chips = () => texts(f, '.filter-chips .filter-chip');
  assert.deepEqual(chips(), ['Estado: Pagado', 'Solo urgentes']);
  let last;
  f.addEventListener('change', e => (last = e.detail.values));
  $(f, '.filter-chips .filter-chip button').click();
  assert.deepEqual(last, { urgente: true });
  assert.deepEqual(chips(), ['Solo urgentes']);
  assert.equal($(f, 'fs-select').value, '');
});

test('fs-filter: con store escribe solo sus campos en params', async () => {
  const api = fakeApi(10);
  const store = new ListStore({ fetch: api.fetch, params: { orden: 'fecha' } });
  await store.load();
  const f = mount('<fs-filter></fs-filter>');
  f.fields = [{ name: 'tipo', type: 'select', options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] }];
  f.store = store;
  const sel = $(f, 'fs-select');
  pick(sel, '1');
  await tick();
  assert.deepEqual(store.params, { orden: 'fecha', tipo: 'b' });
  assert.ok(store.data.every(x => x.tipo === 'b'));
  // Cambiar el store desde fuera actualiza el control
  await store.setParams({ tipo: 'a' });
  assert.equal(sel.value, '0');
});

test('fs-filter: autocomplete múltiple con fs-search-input (conserva el tipo del value)', () => {
  const f = mount('<fs-filter></fs-filter>');
  f.fields = [CAMPOS[6]];
  let last;
  f.addEventListener('change', e => (last = e.detail.values));
  const el = $(f, 'fs-search-input');
  el.items = [{ label: 'Azul', value: 2 }, { label: 'Rojo', value: 1 }];
  el.dispatchEvent(new CustomEvent('change', { bubbles: true }));
  assert.deepEqual(last, { tags: [2, 1] });
  // Desde fuera: el valor de la API vuelve a ser su opción
  f.value = { tags: [1] };
  assert.deepEqual(el.items.map(o => o.label), ['Rojo']);
});

test('fs-async-list: reset-on-unmount (el resetOnUnmount de easynat) vuelve el store al principio', async () => {
  const api = fakeApi(30);
  const store = new ListStore({ fetch: api.fetch, params: { q: '' } });
  const list = mount('<fs-async-list reset-on-unmount></fs-async-list>');
  list.store = store;
  await tick();
  await store.setParams({ q: 'x' });
  list.remove();
  assert.deepEqual(store.params, { q: '' });
  assert.equal(store.data.length, 0);
});

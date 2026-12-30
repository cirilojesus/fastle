import type { ComponentDoc } from './types';

// Datos de ejemplo compartidos por los ejemplos de tabla y filtros (se repiten en cada código para que se pueda copiar entero)
const PEDIDOS = `const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const NOMBRES = ['Lucía Fernández', 'Álvaro Gómez', 'Marta Ruiz', 'Javier Morales', 'Carmen López', 'Diego Navarro', 'Sofía Herrera'];
const CIUDADES = ['Madrid', 'Sevilla', 'Valencia', 'Bilbao', 'Málaga'];
const ESTADOS = [['Pagado', 'success'], ['Pendiente', 'warning'], ['Vencido', 'danger']];
const pedidos = Array.from({ length: 24 }, (_, i) => {
  const base = Math.round(((i * 37) % 90 + 12) * 10 * (1 + (i % 3) / 4)) / 10;
  const [estado, color] = ESTADOS[(i * 5) % 3];
  return {
    id: 1040 + i, cliente: NOMBRES[i % NOMBRES.length], ciudad: CIUDADES[(i * 3) % CIUDADES.length],
    fecha: '2025-0' + (1 + (i % 6)) + '-' + String(3 + ((i * 7) % 25)).padStart(2, '0'),
    estado, color, base, iva: Math.round(base * 21) / 100,
  };
});`;
// Una celda con un componente: render devuelve un nodo
const BADGE = `render: (r) => {
    const b = document.createElement('fs-badge');
    b.setAttribute('color-scheme', r.color);
    b.textContent = r.estado;
    return b;
  }`;

export const DATA: ComponentDoc[] = [
    {
        slug: 'table',
        name: 'Table',
        category: 'Datos',
        tags: ['fs-table'],
        summary: 'Tabla con orden, selección, totales y páginas.',
        description: 'Una tabla para tus datos. Las columnas van en la propiedad `columns` y las filas, en `data`.',
        examples: [
            {
                title: 'Pedidos',
                description: 'Ordena pulsando las cabeceras, elige filas y despliega una con la flecha.',
                layout: 'stack',
                html: `<fs-table id="pedidos" striped selectable page-size="6"></fs-table>
<pre id="sel">Selecciona filas…</pre>`,
                js: `${PEDIDOS}

const tabla = document.getElementById('pedidos');
tabla.columns = [
  { key: 'id', title: 'Nº', width: 70, sortable: true, format: (v) => '#' + v },
  { key: 'cliente', title: 'Cliente', sortable: true, flex: 2, minWidth: 160 },
  { key: 'fecha', title: 'Fecha', sortable: true },
  { key: 'estado', title: 'Estado', footer: 'Total', ${BADGE} },
  { title: 'Importe', children: [
    { key: 'base', title: 'Base', align: 'right', sortable: true, format: (v) => eur.format(v), footer: (rows) => eur.format(rows.reduce((a, r) => a + r.base, 0)) },
    { key: 'iva', title: 'IVA', align: 'right', format: (v) => eur.format(v), footer: (rows) => eur.format(rows.reduce((a, r) => a + r.iva, 0)) },
  ] },
];
tabla.data = pedidos;
tabla.sort = { key: 'fecha', direction: 'desc' };
tabla.renderExpanded = (r) => 'Ciudad: ' + r.ciudad + ' · Total con IVA: ' + eur.format(r.base + r.iva);
tabla.addEventListener('selection-change', (e) => {
  document.getElementById('sel').textContent = e.detail.keys.length
    ? 'Elegidos: ' + e.detail.keys.join(', ')
    : 'Selecciona filas…';
});`,
            },
            {
                title: 'Datos de una API, colspan y cabecera fija',
                description: 'Con un `ListStore` y `height`: carga más filas al llegar al final. Las filas de resumen ocupan tres columnas (`colSpan`).',
                layout: 'stack',
                html: `<fs-table id="api" height="260" size="sm"></fs-table>`,
                js: `import { ListStore } from 'fastle-ui';

const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const movimientos = Array.from({ length: 60 }, (_, i) => i % 10 === 9
  ? { id: 'r' + i, resumen: true, concepto: 'Subtotal semana ' + (i + 1) / 10, importe: 1000 + i * 13 }
  : { id: i, fecha: '2025-05-' + String(1 + (i % 28)).padStart(2, '0'), concepto: ['Venta', 'Devolución', 'Comisión', 'Envío'][i % 4],
      cuenta: ['Caja', 'Banco', 'Tarjeta'][i % 3], importe: (i % 4 === 1 ? -1 : 1) * (20 + (i * 17) % 180) });

// Tu API: aquí, una espera y un trozo del array
const store = new ListStore({
  pageSize: 15,
  fetch: async ({ page, pageSize }) => {
    await new Promise((ok) => setTimeout(ok, 500));
    return { data: movimientos.slice((page - 1) * pageSize, page * pageSize), total: movimientos.length };
  },
});

const tabla = document.getElementById('api');
tabla.columns = [
  { key: 'fecha', title: 'Fecha', width: 120, format: (v, r) => (r.resumen ? r.concepto : v),
    colSpan: (r) => (r.resumen ? 3 : 1), cellStyle: (r) => (r.resumen ? { fontWeight: '700' } : undefined) },
  { key: 'concepto', title: 'Concepto' },
  { key: 'cuenta', title: 'Cuenta' },
  { key: 'importe', title: 'Importe', align: 'right', format: (v) => eur.format(v),
    cellStyle: (r) => (r.importe < 0 ? { color: 'var(--fs-danger-100)' } : undefined) },
];
tabla.rowStyle = (r) => (r.resumen ? { background: 'color-mix(in srgb, var(--fs-primary-100) 8%, transparent)' } : undefined);
tabla.store = store;`,
            },
            {
                title: '10.000 filas',
                description: 'Con `height`, una tabla larga va igual de rápida que una corta. `scrollToRow` lleva a una fila.',
                layout: 'stack',
                html: `<fs-table id="larga" height="320" striped selectable></fs-table>
<fs-button id="ir" size="sm">Ir a la fila 7.500</fs-button>`,
                js: `const larga = document.getElementById('larga');
larga.columns = [
  { key: 'id', title: 'Nº', width: 100, sortable: true },
  { key: 'cliente', title: 'Cliente', sortable: true },
  { key: 'total', title: 'Total', align: 'right', sortable: true, format: (v) => v + ' €' },
];
larga.data = Array.from({ length: 10000 }, (_, i) => ({ id: i + 1, cliente: 'Cliente ' + (i + 1), total: (i * 37) % 900 }));
document.getElementById('ir').addEventListener('click', () => larga.scrollToRow('7500'));`,
            },
            {
                title: 'Cargando y vacía',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">
  <fs-table id="cargando" loading size="sm"></fs-table>
  <fs-table id="vacia" size="sm" empty-text="Todavía no hay pedidos"></fs-table>
</div>`,
                js: `const columnas = [{ key: 'cliente', title: 'Cliente' }, { key: 'total', title: 'Total', align: 'right' }];
document.getElementById('cargando').columns = columnas;
const vacia = document.getElementById('vacia');
vacia.columns = columnas;
vacia.data = [];`,
            },
        ],
        functions: ['compareValues', 'ListStore'],
        types: ['TableColumn', 'TableColumnGroup', 'TableSort', 'TableAlign', 'TableStyle'],
    },
    {
        slug: 'filter',
        name: 'Filter',
        category: 'Datos',
        tags: ['fs-filter', 'fs-filter-chips'],
        summary: 'Panel de filtros para una tabla, una lista o tu API.',
        description: 'Un panel de filtros hecho a partir de una lista de campos. El evento `change` trae los valores, y `filterData()` filtra tus datos con ellos.',
        examples: [
            {
                title: 'Filtrar una tabla',
                layout: 'stack',
                html: `<fs-filter id="filtro" show-chips size="sm"></fs-filter>
<fs-table id="filtrada" size="sm" bordered height="300" empty-text="Ningún pedido con esos filtros"></fs-table>`,
                js: `import { filterData } from 'fastle-ui';

${PEDIDOS}

const CAMPOS = [
  { name: 'q', placeholder: 'Buscar cliente o ciudad…', searchIn: ['cliente', 'ciudad'] },
  { name: 'estado', type: 'select', label: 'Estado', options: ESTADOS.map(([label]) => ({ label, value: label })) },
  { name: 'periodo', type: 'dateRange', label: 'Periodo', searchIn: ['fecha'] },
  { name: 'ciudad', type: 'autocomplete', label: 'Ciudades', props: { multiple: true }, options: CIUDADES.map((c) => ({ label: c, value: c })) },
];
const filtro = document.getElementById('filtro');
const tabla = document.getElementById('filtrada');
filtro.fields = CAMPOS;
filtro.value = { estado: 'Pagado' };
tabla.columns = [
  { key: 'cliente', title: 'Cliente', sortable: true, minWidth: 150 },
  { key: 'ciudad', title: 'Ciudad', sortable: true },
  { key: 'fecha', title: 'Fecha', sortable: true },
  { key: 'estado', title: 'Estado', ${BADGE} },
  { key: 'total', title: 'Total', align: 'right', value: (r) => r.base + r.iva, format: (v) => eur.format(v) },
];
tabla.data = filterData(pedidos, filtro.value, CAMPOS);
filtro.addEventListener('change', (e) => (tabla.data = filterData(pedidos, e.detail.values, CAMPOS)));`,
            },
        ],
        functions: ['filterData', 'cleanFilters', 'filterCount'],
        types: ['FilterField', 'FilterFieldType', 'FilterOption', 'FilterValues'],
    },
    {
        slug: 'async-list',
        name: 'AsyncList',
        category: 'Datos',
        tags: ['fs-async-list'],
        summary: 'Lista que pide más datos al llegar al final.',
        description: 'Una lista que carga los datos por páginas. Le das una función en `fetch` y ella enseña la carga, el error, el vacío y pide la página siguiente.',
        examples: [
            {
                title: 'Clientes con buscador',
                layout: 'stack',
                html: `<div style="display:flex;gap:12px;align-items:center">
  <fs-filter id="buscar" style="flex:1"></fs-filter>
  <fs-button id="recargar" variant="outline" size="sm" icon="refresh">Recargar</fs-button>
</div>
<fs-async-list id="clientes" page-size="8" height="320" item-min-width="240" skeleton="4" end-text="No hay más clientes"></fs-async-list>`,
                js: `const NOMBRES = ['Lucía Fernández', 'Álvaro Gómez', 'Marta Ruiz', 'Javier Morales', 'Carmen López', 'Diego Navarro', 'Sofía Herrera'];
const CIUDADES = ['Madrid', 'Sevilla', 'Valencia', 'Bilbao', 'Málaga'];
const clientes = Array.from({ length: 50 }, (_, i) => ({
  id: i + 1, nombre: NOMBRES[i % NOMBRES.length], ciudad: CIUDADES[(i * 5) % CIUDADES.length], pedidos: 1 + (i * 7) % 23,
}));

const lista = document.getElementById('clientes');
// Tu API: aquí, una espera y un filtro sobre el array
lista.fetch = async ({ page, pageSize, params }) => {
  await new Promise((ok) => setTimeout(ok, 600));
  const q = (params.q ?? '').toLowerCase();
  const res = clientes.filter((c) => !q || c.nombre.toLowerCase().includes(q) || c.ciudad.toLowerCase().includes(q));
  return { data: res.slice((page - 1) * pageSize, page * pageSize), total: res.length };
};
lista.renderItem = (c) => {
  const card = document.createElement('fs-card');
  card.setAttribute('size', 'sm');
  const nombre = document.createElement('b');
  nombre.textContent = c.nombre;
  const datos = document.createElement('div');
  datos.style.cssText = 'color:var(--fs-text-muted);font-size:13px';
  datos.textContent = c.ciudad + ' · ' + c.pedidos + ' pedidos';
  card.append(nombre, datos);
  return card;
};

const buscar = document.getElementById('buscar');
buscar.fields = [{ name: 'q', placeholder: 'Buscar clientes…' }];
buscar.store = lista.store;
document.getElementById('recargar').onclick = () => lista.refresh();`,
            },
            {
                title: 'Error y vacío',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px">
  <fs-async-list id="error"></fs-async-list>
  <fs-async-list id="sin" empty-text="Todavía no hay clientes"></fs-async-list>
</div>`,
                js: `document.getElementById('error').fetch = async () => {
  await new Promise((ok) => setTimeout(ok, 300));
  throw new Error('Sin conexión');
};
document.getElementById('sin').fetch = async () => [];`,
            },
        ],
        functions: ['ListStore'],
        types: ['ListStoreOptions', 'ListFetchArgs', 'ListFetchResult', 'ListState', 'ListStatus', 'Renderable'],
    },
    {
        slug: 'chart',
        name: 'Chart',
        category: 'Datos',
        tags: ['fs-chart'],
        summary: 'Gráficos de líneas, áreas, barras, tarta y progreso.',
        description: 'Todos los gráficos en un componente: el tipo se elige con `type`. Los datos van en `labels` y en `data` o `series`.',
        examples: [
            {
                title: 'Líneas',
                description: 'Pasa el ratón para ver cada valor y pulsa la leyenda para ocultar una serie.',
                layout: 'stack',
                html: `<fs-chart id="ventas" type="line" curve="monotone" height="260" aria-label="Ventas por mes"></fs-chart>`,
                js: `const euros = new Intl.NumberFormat('es', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const ventas = document.getElementById('ventas');
ventas.labels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
ventas.series = [
  { name: 'Ventas', data: [18200, 21400, 19800, 24600, 27100, 25900, 31200, 29800, 28400, 33500, 36900, 41200] },
  { name: 'Gastos', data: [14100, 15300, 15100, 16800, 17900, 18200, 19400, 19100, 18800, 20500, 21800, 24300] },
];
ventas.referenceLines = [{ value: 30000, label: 'Objetivo', color: 'success' }];
ventas.formatValue = (v) => euros.format(v);`,
            },
            {
                title: 'Datos en atributos',
                description: 'Para lo sencillo no hace falta JavaScript: `labels` separadas por comas y `data` en JSON.',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">
  <fs-chart type="area" labels="Lun, Mar, Mié, Jue, Vie, Sáb, Dom" data="[1200, 1850, 1640, 2100, 2480, 3200, 2900]"></fs-chart>
  <fs-chart type="donut" legend-value="value"
    data='[{"label":"Pagadas","value":48,"color":"success"},{"label":"Pendientes","value":12,"color":"warning"},{"label":"Vencidas","value":5,"color":"danger"}]'></fs-chart>
</div>`,
            },
            {
                title: 'Barras',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">
  <fs-chart id="trimestres" type="column" stacked show-values></fs-chart>
  <fs-chart id="ciudades" type="horizontalBar" show-values></fs-chart>
</div>`,
                js: `Object.assign(document.getElementById('trimestres'), {
  labels: ['T1', 'T2', 'T3', 'T4'],
  series: [
    { name: 'España', data: [120, 140, 160, 190] },
    { name: 'Portugal', data: [40, 45, 52, 61] },
    { name: 'Francia', data: [30, 38, 41, 55] },
  ],
});
Object.assign(document.getElementById('ciudades'), {
  labels: ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Bilbao'],
  data: [1240, 1080, 620, 540, 390],
});`,
            },
            {
                title: 'Progreso y sparkline',
                html: `<fs-chart type="progress" value="65" label="Completado"></fs-chart>
<fs-chart type="progress" value="82" color="success" label="Ventas"></fs-chart>
<fs-chart type="progress" value="1450" max="2000" half size="180" color="secondary" label="Visitas de hoy"></fs-chart>
<fs-chart type="sparkline" colors="success" data="[8, 9, 7, 11, 12, 10, 14, 13, 16, 15, 18]" style="width:160px"></fs-chart>`,
            },
        ],
        types: ['ChartType', 'ChartSeries', 'ChartDatum', 'PieDatum', 'ChartReferenceLine', 'ChartSelection', 'PieSelection', 'ChartZoomRange', 'ChartColor', 'ChartCurve', 'ChartContent'],
    },
    {
        slug: 'tree',
        name: 'Tree',
        category: 'Datos',
        tags: ['fs-tree', 'fs-tree-item'],
        summary: 'Árbol de carpetas, categorías o permisos.',
        description: 'Un árbol que se abre y se cierra. Se escribe con etiquetas o con la propiedad `items`.',
        examples: [
            {
                title: 'Carpetas',
                layout: 'stack',
                html: `<fs-tree label="Archivos" value="index.ts" lines>
  <fs-tree-item label="src" icon="folder" open>
    <fs-tree-item label="utils" icon="folder">
      <fs-tree-item label="base.ts" icon="file"></fs-tree-item>
      <fs-tree-item label="styles.ts" icon="file"></fs-tree-item>
    </fs-tree-item>
    <fs-tree-item label="index.ts" icon="file"></fs-tree-item>
  </fs-tree-item>
  <fs-tree-item label="package.json" icon="file"></fs-tree-item>
</fs-tree>`,
            },
            {
                title: 'Permisos con casillas',
                layout: 'stack',
                html: `<fs-tree id="permisos" selectable="multiple" label="Permisos"></fs-tree>
<p id="marcados"></p>`,
                js: `const permisos = document.getElementById('permisos');
const marcados = document.getElementById('marcados');
permisos.items = [
  { label: 'Pedidos', open: true, children: [
    { label: 'Ver', value: 'pedidos.ver' },
    { label: 'Crear', value: 'pedidos.crear' },
    { label: 'Borrar', value: 'pedidos.borrar', disabled: true },
  ] },
  { label: 'Clientes', children: [
    { label: 'Ver', value: 'clientes.ver' },
    { label: 'Editar', value: 'clientes.editar' },
  ] },
];
permisos.value = ['pedidos.ver'];
const pinta = () => (marcados.textContent = 'Marcados: ' + permisos.value);
permisos.addEventListener('change', pinta);
pinta();`,
            },
            {
                title: 'Cargar al abrir',
                description: 'Los que llevan `lazy` piden sus hijos la primera vez que se abren.',
                layout: 'stack',
                html: `<fs-tree id="paises" label="Países"></fs-tree>`,
                js: `const paises = document.getElementById('paises');
const ciudades = [
  { pais: 'España', label: 'Madrid' }, { pais: 'España', label: 'Sevilla' },
  { pais: 'Francia', label: 'París' }, { pais: 'Francia', label: 'Lyon' },
];
paises.items = [{ label: 'España', lazy: true }, { label: 'Francia', lazy: true }];
paises.loadChildren = async (pais) => {
  await new Promise((ok) => setTimeout(ok, 700)); // aquí, tu API
  return ciudades.filter((c) => c.pais === pais.label);
};`,
            },
        ],
        types: ['TreeItem'],
    },
];

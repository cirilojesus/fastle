import type { Example } from './types';

/** Lo mismo escrito de dos formas, para la portada */
export const TWO_WAYS = {
    tag: `<fs-button variant="danger">Borrar</fs-button>
<fs-badge variant="success" dot>Activo</fs-badge>
<fs-switch checked>Avisos</fs-switch>`,
    class: `<button class="btn btn-danger">Borrar</button>
<span class="badge badge-success badge-dot">Activo</span>
<label class="switch">
  <input type="checkbox" role="switch" checked>
  <span class="switch-track">
    <span class="switch-thumb"></span>
  </span>
  Avisos
</label>`,
};

export const HOME_EXAMPLES = {
    'home-ventas': {
        title: 'Ventas',
        layout: 'stack',
        html: `<fs-chart id="ventas" type="area" curve="monotone" height="190" legend="false"></fs-chart>
<fs-date-picker type="date-range" label="Periodo" value="2026-12-01/2026-12-22"></fs-date-picker>`,
        js: `Object.assign(document.getElementById('ventas'), {
  labels: ['1', '4', '8', '11', '15', '18', '22'],
  series: [{ name: 'Ventas', data: [1200, 1850, 1640, 2300, 2480, 3200, 3650] }],
});`,
    },
    'home-pedidos': {
        title: 'Pedidos',
        layout: 'stack',
        html: `<fs-table id="pedidos" selectable page-size="4"></fs-table>`,
        js: `const tabla = document.getElementById('pedidos');
tabla.columns = [
  { key: 'cliente', title: 'Cliente', sortable: true },
  { key: 'fecha', title: 'Fecha', sortable: true },
  { key: 'total', title: 'Total', align: 'right', sortable: true, format: (v) => v + ' €' },
];
tabla.data = [
  { id: 1, cliente: 'Lucía', fecha: '2 dic', total: 120 }, { id: 2, cliente: 'Álvaro', fecha: '5 dic', total: 45 },
  { id: 3, cliente: 'Marta', fecha: '9 dic', total: 230 }, { id: 4, cliente: 'Bruno', fecha: '14 dic', total: 80 },
  { id: 5, cliente: 'Inés', fecha: '18 dic', total: 310 }, { id: 6, cliente: 'Hugo', fecha: '21 dic', total: 64 },
];`,
    },
    'home-alta': {
        title: 'Alta',
        layout: 'stack',
        html: `<fs-form id="alta">
  <form>
    <fs-input label="Correo" name="email" rules="required|email" icon="mail"></fs-input>
    <fs-select label="Plan" name="plan" value="pro">
      <fs-option value="gratis">Gratis</fs-option>
      <fs-option value="pro">Pro</fs-option>
    </fs-select>
    <fs-button type="submit">Crear cuenta</fs-button>
  </form>
</fs-form>`,
        js: `import { showAlert } from 'fastle-ui';

document.getElementById('alta').addEventListener('fs-submit', (e) => {
  showAlert('Cuenta creada para ' + e.detail.values.email, 'success');
});`,
    },
    'home-pago': {
        title: 'Pago',
        layout: 'stack',
        html: `<fs-slide-button color-scheme="success" text="Desliza para pagar" completed-text="¡Pagado!" reset-after="2500"></fs-slide-button>
<fs-hold-button color-scheme="danger" icon="trash" block>Mantén para borrar</fs-hold-button>`,
    },
    'home-colores': {
        title: 'Colores',
        html: ['#4F46E5', '#0F766E', '#EA580C', '#BE123C', '#0369A1'].map((color) =>
            `<button class="home-color" data-color="${color}" style="background:${color}" aria-label="Usar ${color}"></button>`).join('\n'),
        js: `import { setColors } from 'fastle-ui';

for (const boton of document.querySelectorAll('[data-color]')) {
  boton.addEventListener('click', () => setColors({ primary: boton.dataset.color }));
}`,
    },
} satisfies Record<string, Example>;

import type { Example } from './types';


/** Los ejemplos de las guías, por id */
export const GUIDE_EXAMPLES = {
'guia-inicio': {
    title: 'Un vistazo',
    layout: 'stack',
    html: `<fs-card style="max-width:420px">
  <div slot="header" style="display:flex;justify-content:space-between;align-items:center">
    <b>Pedido #1024</b>
    <fs-badge color-scheme="success">Pagado</fs-badge>
  </div>
  <fs-input label="Correo para la factura" type="email" icon="mail" value="ana@correo.com"></fs-input>
  <fs-button slot="footer" id="enviar" icon-right="send" feedback="¡Enviada!" feedback-icon="check">Enviar factura</fs-button>
</fs-card>`,
    js: `import { showAlert } from 'fastle-ui';

const enviar = document.getElementById('enviar');
enviar.addEventListener('click', async () => {
  await enviar.run(new Promise((ok) => setTimeout(ok, 1200)));   // cargando y luego el feedback
  showAlert('Factura enviada', 'success', { icon: 'check' });
});`,
},
'guia-idiomas': {
    title: 'Cambiar el idioma',
    layout: 'stack',
    description: 'Cambia toda esta página. Vuelve a Español al terminar.',
    html: `<div style="display:flex;gap:8px">
  <fs-button id="es" size="sm" variant="outline">Español</fs-button>
  <fs-button id="en" size="sm" variant="outline">English</fs-button>
</div>
<fs-file-upload small multiple></fs-file-upload>
<fs-search-input></fs-search-input>`,
    js: `import { setLang } from 'fastle-ui';

document.getElementById('es').addEventListener('click', () => setLang('es'));
document.getElementById('en').addEventListener('click', () => setLang('en'));`,
},
'guia-frameworks': {
    title: 'Ciudades',
    layout: 'stack',
    description: 'Una lista como propiedad, un evento propio y un texto que cambia.',
    html: `<fs-table id="tabla" selectable></fs-table>
<p id="elegidas">Elige alguna fila</p>`,
    js: `const tabla = document.getElementById('tabla');
const elegidas = document.getElementById('elegidas');

tabla.columns = [
  { key: 'ciudad', title: 'Ciudad', sortable: true },
  { key: 'pedidos', title: 'Pedidos', align: 'right', sortable: true },
];
tabla.data = [
  { id: 1, ciudad: 'Madrid', pedidos: 128 },
  { id: 2, ciudad: 'Bilbao', pedidos: 54 },
];
tabla.addEventListener('selection-change', (e) => {
  elegidas.textContent = 'Elegidas: ' + e.detail.keys.length;
});`,
},
'guia-tema-modo': {
    title: 'Modo',
    html: `<fs-button variant="outline" id="claro" icon="sun">Claro</fs-button>
<fs-button variant="outline" id="oscuro" icon="moon">Oscuro</fs-button>
<fs-button variant="outline" id="sistema" icon="monitor">Sistema</fs-button>
<span id="modo" style="color:var(--fs-text-muted)"></span>`,
    js: `import { setTheme, getTheme } from 'fastle-ui';

const modo = document.getElementById('modo');
const mostrar = () => (modo.textContent = 'getTheme(): ' + getTheme());
document.getElementById('claro').onclick = () => { setTheme('light'); mostrar(); };
document.getElementById('oscuro').onclick = () => { setTheme('dark'); mostrar(); };
document.getElementById('sistema').onclick = () => { setTheme('system'); mostrar(); };
mostrar();`,
},
'guia-tema-colores': {
    title: 'setColors',
    html: `<fs-button id="cielo">Primary azul cielo</fs-button>
<fs-button id="volver" variant="outline">Volver al original</fs-button>
<fs-switch checked>Un interruptor</fs-switch>
<fs-badge>Una etiqueta</fs-badge>`,
    js: `import { setColors } from 'fastle-ui';

document.getElementById('cielo').onclick = () => setColors({ primary: '#0EA5E9' });
document.getElementById('volver').onclick = () => setColors({});`,
},
'guia-variables': {
    title: 'Otro aspecto en una sola tarjeta',
    html: `<fs-card style="width:240px">
  <p>Como siempre</p>
  <fs-button>Aceptar</fs-button> <fs-badge>Nuevo</fs-badge>
</fs-card>
<fs-card style="width:240px; --fs-primary-100:#F97316; --fs-primary-50:#F9731640; --fs-primary-200:#C2570C; --fs-radius:20px; --fs-surface:light-dark(#FFF7ED, #2A1C12)">
  <p>Con cinco variables</p>
  <fs-button>Aceptar</fs-button> <fs-badge>Nuevo</fs-badge>
</fs-card>`,
},
'guia-utilidades': {
    title: 'Utilidades',
    layout: 'stack',
    html: `<div class="grid cols-1 md-cols-3 gap-3">
  <div class="card animate-up"><b>1 columna en móvil</b></div>
  <div class="card animate-up"><b>3 desde 768 px</b></div>
  <div class="text-bg-primary rounded p-4 flex items-center justify-center">text-bg-primary rounded p-4</div>
</div>
<div class="grid cols-2 md-cols-4 gap-3 text-center fs-13 fw-500">
  <div class="p-4 rounded-4 border-primary-2 color-primary">border-primary-2</div>
  <div class="p-4 rounded-4 bg-teal-50 color-teal-200">bg-teal-50</div>
  <div class="p-4 rounded-4 bg-surface shadow-4">shadow-4</div>
  <div class="p-4 rounded-top-6 bg-dark color-background">rounded-top-6</div>
</div>`,
},
'guia-formulario': {
    title: 'Formulario nativo',
    layout: 'stack',
    html: `<form id="form" style="max-width:440px">
  <fs-input label="Correo" name="email" type="email" required icon="mail"></fs-input>
  <fs-select label="Departamento" name="dpto" required placeholder="Elige uno">
    <option value="ventas">Ventas</option><option value="soporte">Soporte</option><option value="dev">Desarrollo</option>
  </fs-select>
  <fs-radio-group label="Turno" name="turno" required orientation="horizontal">
    <fs-radio value="m">Mañana</fs-radio><fs-radio value="t">Tarde</fs-radio>
  </fs-radio-group>
  <fs-slider label="Presupuesto" name="presupuesto" range value="100,400" max="1000" step="10" show-label-value></fs-slider>
  <fs-date-picker label="Inicio" name="inicio" min="today"></fs-date-picker>
  <fs-switch name="avisos" checked>Recibir avisos</fs-switch>
  <fs-checkbox name="terminos" required>Acepto los términos</fs-checkbox>
  <div style="display:flex;gap:12px">
    <fs-button type="submit" icon-right="send">Enviar</fs-button>
    <fs-button type="reset" variant="ghost">Limpiar</fs-button>
  </div>
</form>
<pre id="out">—</pre>`,
    js: `const form = document.getElementById('form');
const out = document.getElementById('out');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  // Los campos con varios valores (un rango, multiple) mandan varias entradas con el mismo name
  const datos = [...new FormData(form)].map(([k, v]) => k + ': ' + v);
  out.textContent = datos.join('\\n');
});
form.addEventListener('reset', () => (out.textContent = '—'));`,
},
} satisfies Record<string, Example>;

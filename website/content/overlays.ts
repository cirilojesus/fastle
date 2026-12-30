import type { ComponentDoc } from './types';

export const FEEDBACK: ComponentDoc[] = [
    {
        slug: 'alert',
        name: 'Alert',
        category: 'Avisos y carga',
        tags: ['fs-alert'],
        summary: 'Avisos en la página o flotantes.',
        description: 'Un mensaje de color. Ponlo en la página o lánzalo desde tu código con `showAlert()`: sale arriba y se cierra solo.',
        examples: [
            {
                title: 'Desde código: showAlert',
                description: '`showAlert(mensaje, colorScheme, opciones, duración)`. Si ya hay uno, lo sustituye.',
                html: `<fs-button color-scheme="success" id="ok">Guardado</fs-button>
<fs-button color-scheme="danger" id="err">Error</fs-button>
<fs-button color-scheme="warning" id="warn">Aviso con título</fs-button>
<fs-button color-scheme="info" variant="subtle" id="sub">Subtle abajo</fs-button>`,
                js: `import { showAlert } from 'fastle-ui';

document.getElementById('ok').onclick = () => showAlert('Cambios guardados', 'success', { icon: 'check' });
document.getElementById('err').onclick = () => showAlert('Sin conexión con el servidor', 'danger', { closable: true }, 5000);
document.getElementById('warn').onclick = () =>
  showAlert('Tu plan caduca mañana. Renuévalo para no perder tus datos.', 'warning', { title: 'Atención', icon: 'alert-triangle' });
document.getElementById('sub').onclick = () => showAlert('Aviso suave, abajo', 'info', { variant: 'subtle', position: 'bottom' });`,
            },
            {
                title: 'En la página',
                layout: 'stack',
                html: `<fs-alert color-scheme="info" icon="info" heading="Novedad">Ya puedes exportar a PDF.</fs-alert>
<fs-alert color-scheme="success" variant="subtle" icon="check" closable>Pago recibido. Gracias.</fs-alert>
<fs-alert color-scheme="danger" variant="subtle" heading="Error" closable>No se pudo conectar.</fs-alert>`,
            },
        ],
        functions: ['showAlert', 'hideAlert'],
        types: ['AlertOptions'],
    },
    {
        slug: 'toast',
        name: 'Toast',
        category: 'Avisos y carga',
        tags: ['fs-toast'],
        summary: 'Avisos breves en una esquina.',
        description: 'Un mensaje corto que sale en una esquina y se va. Se lanza con `showToast()`, sin poner nada en el HTML.',
        examples: [
            {
                title: 'showToast',
                html: `<fs-button id="guardar">Guardar</fs-button>
<fs-button id="borrar" color-scheme="danger" variant="outline">Borrar</fs-button>`,
                js: `import { showToast } from 'fastle-ui';

document.getElementById('guardar').onclick = () => showToast('Guardado', { variant: 'success' });
document.getElementById('borrar').onclick = () => showToast('Pedido borrado', { variant: 'danger', duration: 5000 });`,
            },
            {
                title: 'Otra esquina',
                description: 'Pon tú el elemento para elegir dónde sale y cuánto dura.',
                html: `<fs-toast id="arriba" position="top-right" duration="2000"></fs-toast>
<fs-button id="avisar" variant="outline">Avisar arriba</fs-button>`,
                js: `document.getElementById('avisar').onclick = () => document.getElementById('arriba').show('Aquí arriba');`,
            },
        ],
        functions: ['showToast'],
        types: ['ToastOptions'],
    },
    {
        slug: 'spinner',
        name: 'Spinner',
        category: 'Avisos y carga',
        tags: ['fs-spinner'],
        summary: 'Indicador de carga, suelto o a pantalla completa.',
        description: 'Un indicador de carga. Con `showSpinner()` o `withSpinner()` tapa toda la página mientras esperas.',
        examples: [
            {
                title: 'Tamaños y colores',
                html: `<fs-spinner size="sm"></fs-spinner>
<fs-spinner color-scheme="primary"></fs-spinner>
<fs-spinner size="lg" color-scheme="secondary"></fs-spinner>
<fs-spinner size="xl" color-scheme="success"></fs-spinner>`,
            },
            {
                title: 'A pantalla completa',
                description: '`showSpinner` lo enseña hasta que llamas a `hide()`. `withSpinner` lo quita solo al terminar la promesa.',
                html: `<fs-button id="uno">showSpinner (2 s)</fs-button>
<fs-button id="dos" variant="outline">withSpinner</fs-button>`,
                js: `import { showSpinner, withSpinner } from 'fastle-ui';

document.getElementById('uno').onclick = () => showSpinner({ message: 'Conectando…', duration: 2000 });
document.getElementById('dos').onclick = () =>
  withSpinner(new Promise((ok) => setTimeout(ok, 1500)), 'Guardando…');`,
            },
        ],
        functions: ['showSpinner', 'hideSpinner', 'withSpinner', 'isSpinnerVisible'],
        types: ['SpinnerOverlayOptions', 'SpinnerHandle'],
    },
    {
        slug: 'progress',
        name: 'Progress',
        category: 'Avisos y carga',
        tags: ['fs-progress'],
        summary: 'Barra de progreso.',
        description: 'Una barra que se llena según `value`. Si no sabes cuánto falta, usa `indeterminate`.',
        examples: [
            {
                title: 'Barras',
                layout: 'stack',
                html: `<fs-progress value="40"></fs-progress>
<fs-progress value="65" text color-scheme="success" size="lg"></fs-progress>
<fs-progress value="30" text="3 de 10 archivos" color-scheme="secondary"></fs-progress>
<fs-progress indeterminate color-scheme="info"></fs-progress>
<fs-progress value="80" size="sm" shape="square" color-scheme="danger"></fs-progress>`,
            },
            {
                title: 'Cambiando el valor',
                layout: 'stack',
                html: `<fs-progress id="subida" value="0" text size="lg"></fs-progress>
<div><fs-button id="subir" size="sm" variant="outline">Subir archivo</fs-button></div>`,
                js: `const barra = document.getElementById('subida');
document.getElementById('subir').onclick = () => {
  barra.value = 0;
  const t = setInterval(() => {
    barra.value = Math.min(100, barra.value + 10);
    if (barra.value >= 100) clearInterval(t);
  }, 200);
};`,
            },
        ],
    },
    {
        slug: 'skeleton',
        name: 'Skeleton',
        category: 'Avisos y carga',
        tags: ['fs-skeleton'],
        summary: 'Huecos grises mientras llega el contenido.',
        description: 'Ocupa el sitio del contenido mientras carga: un bloque, un círculo, unas líneas o la forma que tú le des.',
        examples: [
            {
                title: 'Formas',
                layout: 'stack',
                html: `<div style="display:flex;gap:12px;align-items:center">
  <fs-skeleton circle width="48" style="flex:none;width:56px"></fs-skeleton>
  <fs-skeleton lines="2" style="flex:1"></fs-skeleton>
</div>
<fs-skeleton height="90" animation="shimmer"></fs-skeleton>
<fs-skeleton id="estructura"></fs-skeleton>`,
                js: `document.getElementById('estructura').structure = [{ w: '30%', h: 14 }, { w: '70%', h: 14 }, { h: 40, rounded: 6 }];`,
            },
        ],
        types: ['SkeletonItem'],
    },
    {
        slug: 'badge',
        name: 'Badge',
        category: 'Avisos y carga',
        tags: ['fs-badge'],
        summary: 'Etiqueta pequeña para estados y contadores.',
        description: 'Una etiqueta pequeña para un estado, una categoría o un número.',
        examples: [
            {
                title: 'Variantes y colores',
                html: `<fs-badge>Nuevo</fs-badge>
<fs-badge color-scheme="success">Pagado</fs-badge>
<fs-badge color-scheme="warning">Pendiente</fs-badge>
<fs-badge color-scheme="danger" variant="solid">Vencido</fs-badge>
<fs-badge color-scheme="secondary" variant="outline">Beta</fs-badge>
<fs-badge size="lg" color-scheme="info">Grande</fs-badge>`,
            },
        ],
    },
];

export const OVERLAYS: ComponentDoc[] = [
    {
        slug: 'modal',
        name: 'Modal',
        category: 'Capas',
        tags: ['fs-modal'],
        summary: 'Ventana centrada, desde abajo o desde un lado.',
        description: 'Una ventana encima de la página. Se abre con `open` o con `show()`, o se crea desde tu código con `openModal()`.',
        examples: [
            {
                title: 'Modal centrado',
                description: '`close(valor)` lo cierra. Ese valor llega al evento `close`, en `detail.result`.',
                layout: 'stack',
                html: `<div><fs-button id="abrir" color-scheme="danger" variant="outline" icon="trash">Borrar proyecto</fs-button></div>
<pre id="out">—</pre>

<fs-modal id="borrar" label="¿Borrar el proyecto?" animation-type="scale">
  <p style="margin-top:0">Se borrarán sus 12 archivos. Esta acción no se puede deshacer.</p>
  <fs-input label="Escribe BORRAR para confirmar" placeholder="BORRAR"></fs-input>
  <fs-button id="cancelar" slot="footer" variant="ghost">Cancelar</fs-button>
  <fs-button id="confirmar" slot="footer" color-scheme="danger" icon="trash">Borrar</fs-button>
</fs-modal>`,
                js: `const modal = document.getElementById('borrar');
document.getElementById('abrir').onclick = () => modal.show();
document.getElementById('cancelar').onclick = () => modal.close('cancelar');
document.getElementById('confirmar').onclick = () => modal.close('borrar');
modal.addEventListener('close', (e) => {
  document.getElementById('out').textContent = 'close → ' + JSON.stringify(e.detail.result);
});`,
            },
            {
                title: 'Hoja inferior y panel lateral',
                html: `<fs-button variant="outline" id="b-sheet">Hoja inferior</fs-button>
<fs-button variant="outline" id="b-drawer">Panel lateral</fs-button>
<fs-button variant="outline" id="b-static">Pequeño estático</fs-button>

<fs-modal id="sheet" placement="bottom" label="Hoja inferior">
  Sube desde abajo, como en las apps del móvil.
</fs-modal>

<fs-modal id="drawer" placement="right" label="Filtros">
  <div style="display:grid;gap:12px">
    <fs-checkbox checked>Solo activos</fs-checkbox>
    <fs-checkbox>Con archivos</fs-checkbox>
    <fs-switch>Notificar cambios</fs-switch>
  </div>
  <fs-button id="aplicar" slot="footer" block>Aplicar</fs-button>
</fs-modal>

<fs-modal id="small" size="sm" static no-esc button-close="false" label="Estático">
  Ni el clic fuera ni Esc lo cierran: solo el botón.
  <fs-button id="entendido" slot="footer">Entendido</fs-button>
</fs-modal>`,
                js: `const sheet = document.getElementById('sheet');
const drawer = document.getElementById('drawer');
const small = document.getElementById('small');
document.getElementById('b-sheet').onclick = () => sheet.show();
document.getElementById('b-drawer').onclick = () => drawer.show();
document.getElementById('b-static').onclick = () => small.show();
document.getElementById('aplicar').onclick = () => drawer.close('aplicar');
document.getElementById('entendido').onclick = () => small.close();`,
            },
            {
                title: 'Desde código: openModal',
                description: 'Crea el modal y lo quita al cerrarse. `children` y `footer` son texto, un elemento o una función.',
                layout: 'stack',
                html: `<div><fs-button variant="subtle" id="dinamico">openModal({…})</fs-button></div>
<pre id="res">—</pre>`,
                js: `import { openModal } from 'fastle-ui';

document.getElementById('dinamico').onclick = async () => {
  const modal = openModal({
    label: 'Creado con openModal',
    size: 'sm',
    data: { nombre: 'Ana' },
    children: ({ data }) => 'Hola, ' + data.nombre + '. Este modal no estaba en el HTML.',
    footer: ({ close }) => Object.assign(document.createElement('fs-button'), { textContent: 'Devolver 42', onclick: () => close(42) }),
  });
  document.getElementById('res').textContent = 'result → ' + (await modal.result);
};`,
            },
        ],
        functions: ['openModal', 'closeModal', 'isModalOpen', 'closeAllModals'],
        types: ['ModalOptions', 'ModalHandle', 'ModalContext', 'ModalContent', 'ModalAnimation'],
    },
    {
        slug: 'menu',
        name: 'Menu',
        category: 'Capas',
        tags: ['fs-menu', 'fs-menu-item', 'fs-menu-group', 'fs-menu-divider'],
        summary: 'Menú desplegable con iconos, grupos y submenús.',
        description: 'Un menú que sale de un botón, el que lleva `slot="trigger"`. Al elegir una opción lanza `select` con su `value`.',
        examples: [
            {
                title: 'Con items, grupos y submenú',
                layout: 'stack',
                html: `<div>
  <fs-menu id="acciones" label="Acciones del archivo">
    <fs-button slot="trigger" variant="outline" icon-right="chevron-down">Opciones</fs-button>
    <fs-menu-group label="Archivo">
      <fs-menu-item icon="edit" value="editar">Editar <kbd slot="end">⌘E</kbd></fs-menu-item>
      <fs-menu-item icon="copy" value="duplicar">Duplicar <kbd slot="end">⌘D</kbd></fs-menu-item>
    </fs-menu-group>
    <fs-menu-item icon="share" value="compartir">Compartir
      <fs-menu-item slot="submenu" icon="mail" value="correo">Por correo</fs-menu-item>
      <fs-menu-item slot="submenu" icon="link" value="enlace">Copiar enlace</fs-menu-item>
    </fs-menu-item>
    <fs-menu-item icon="archive" value="archivar" disabled>Archivar</fs-menu-item>
    <fs-menu-divider></fs-menu-divider>
    <fs-menu-item icon="trash" value="borrar" color-scheme="danger">Borrar</fs-menu-item>
  </fs-menu>
</div>
<pre id="out">Elige algo…</pre>`,
                js: `document.getElementById('acciones').addEventListener('select', (e) => {
  document.getElementById('out').textContent = 'select → ' + JSON.stringify({ value: e.detail.value, label: e.detail.label });
});`,
            },
            {
                title: 'Desde datos',
                description: 'La propiedad `data`: items, grupos ({ group, items }), separadores ({ divider: true }) y submenús (children).',
                html: `<fs-menu id="cuenta" menu-dir="right" use-trigger-width>
  <fs-button slot="trigger" color-scheme="secondary" icon="user">Mi cuenta</fs-button>
</fs-menu>
<fs-menu placement="top">
  <fs-button slot="trigger" variant="ghost">Hacia arriba</fs-button>
  <fs-menu-item value="a">Primero</fs-menu-item>
  <fs-menu-item value="b">Segundo</fs-menu-item>
</fs-menu>`,
                js: `document.getElementById('cuenta').data = [
  { group: 'Ana García', items: [
    { label: 'Perfil', icon: 'user', value: 'perfil' },
    { label: 'Ajustes', icon: 'settings', value: 'ajustes', shortcut: '⌘,' },
  ] },
  { label: 'Tema', icon: 'sun', children: [
    { label: 'Claro', value: 'light' }, { label: 'Oscuro', value: 'dark' },
  ] },
  { divider: true },
  { label: 'Cerrar sesión', icon: 'log-out', value: 'salir', colorScheme: 'danger' },
];`,
            },
        ],
        types: ['MenuItemData', 'MenuEntry', 'MenuRenderItemInfo', 'MenuPlacement', 'MenuDir'],
    },
    {
        slug: 'tooltip',
        name: 'Tooltip',
        category: 'Capas',
        tags: ['fs-tooltip'],
        summary: 'Texto corto que sale al pasar el ratón.',
        description: 'Envuelve un elemento y enseña un texto corto al pasar el ratón o al llegar con el teclado. En móvil, usa `open-on="press"`.',
        examples: [
            {
                title: 'Posiciones',
                html: `<fs-tooltip label="Arriba (por defecto)"><fs-button variant="outline">Top</fs-button></fs-tooltip>
<fs-tooltip label="Debajo" placement="bottom"><fs-button variant="outline">Bottom</fs-button></fs-tooltip>
<fs-tooltip label="A la derecha" placement="right"><fs-button variant="outline">Right</fs-button></fs-tooltip>
<fs-tooltip label="Se guarda solo cada 5 minutos; no hace falta pulsar Guardar." placement="top-start">
  <fs-button variant="ghost" icon="info">Info</fs-button>
</fs-tooltip>
<fs-tooltip label="¡Copiado!" open-on="press" duration="1500"><fs-button icon="copy">Copiar (al pulsar)</fs-button></fs-tooltip>`,
            },
        ],
    },
];

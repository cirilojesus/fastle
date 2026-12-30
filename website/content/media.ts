import type { ComponentDoc } from './types';

export const MEDIA: ComponentDoc[] = [
    {
        slug: 'icon',
        name: 'Icon',
        category: 'Contenido y multimedia',
        tags: ['fs-icon'],
        summary: 'Más de 2.500 iconos por su nombre.',
        description: 'Escribe el nombre de un icono de youricons y ya está, sin importarlo. Los mismos nombres valen en el atributo `icon` de los demás componentes.',
        examples: [
            {
                title: 'Estilos',
                html: `<fs-icon name="heart" size="32" color-scheme="secondary"></fs-icon>
<fs-icon name="heart" size="32" variant="solid" color-scheme="secondary"></fs-icon>
<fs-icon name="star" size="32" variant="duotone" color-scheme="warning"></fs-icon>
<fs-icon name="bell" size="32" variant="pixel" color-scheme="primary"></fs-icon>
<fs-icon name="calendar" size="32" weight="bold" corners="sharp"></fs-icon>`,
            },
            {
                title: 'En otros componentes',
                html: `<fs-button icon="rocket">Publicar</fs-button>
<fs-button variant="outline" icon-right="arrow-right">Siguiente</fs-button>
<fs-button variant="subtle" color-scheme="danger" icon="trash" aria-label="Borrar"></fs-button>
<fs-input label="Correo" icon="mail" placeholder="tu@correo.com"></fs-input>`,
            },
            {
                title: 'Cambiar el icono de un componente',
                description: 'Con `_icon`, en cualquier componente que tenga iconos: `color`, `size`, `weight`, `variant`, `corners` y cualquier estilo CSS. Para uno solo, usa su parte: `_close`, `_arrow`, `_toggle`…',
                html: `<fs-button variant="outline" icon="heart" _icon="color: #EC4899, variant: solid, size: 20">Me gusta</fs-button>
<fs-input label="Contraseña" type="password" icon="lock" value="1234" _icon="color: var(--fs-primary-100), weight: bold"></fs-input>
<fs-alert color-scheme="info" variant="subtle" icon="info" closable _icon="size: 24" _close="color: var(--fs-danger-100)">Un aviso con el icono grande</fs-alert>`,
            },
            {
                title: 'El estilo de todos',
                description: '`setIconDefaults` cambia los que ya están en la página y los que vengan.',
                html: `<fs-select id="estilo" label="Estilo" value="outline" style="width:180px">
  <fs-option value="outline">outline</fs-option>
  <fs-option value="solid">solid</fs-option>
  <fs-option value="duotone">duotone</fs-option>
  <fs-option value="sketch">sketch</fs-option>
</fs-select>
<fs-button icon="heart">Me gusta</fs-button>
<fs-button variant="outline" icon="bell">Avisos</fs-button>`,
                js: `import { setIconDefaults } from 'fastle-ui';

document.getElementById('estilo').addEventListener('change', (e) => setIconDefaults({ variant: e.detail.value }));`,
            },
        ],
        functions: ['setIconDefaults', 'getIconDefaults'],
    },
    {
        slug: 'rich-text-editor',
        name: 'RichTextEditor',
        category: 'Contenido y multimedia',
        tags: ['fs-rich-text-editor'],
        summary: 'Editor de texto con formato, tablas y menciones.',
        description: 'Un editor de texto con su barra de botones. El valor es HTML limpio, sin scripts, y se envía con el formulario.',
        examples: [
            {
                title: 'Con menciones',
                description: 'Escribe @ y unas letras (ana, andrés…). El HTML de abajo se actualiza con cada cambio.',
                layout: 'stack',
                html: `<fs-rich-text-editor id="rte" name="descripcion" label="Descripción" placeholder="Escribe algo… (prueba @ana)"
  value="<h2>Hola 👋</h2><p>Esto es <b>negrita</b>, <i>cursiva</i> y un <a href='https://www.npmjs.com/package/fastle'>enlace</a>.</p><ul class='checklist'><li data-checked='true'>Portar el editor</li><li data-checked='false'>Probarlo</li></ul><p onclick='alert(1)'>El onclick de este párrafo ya no está.</p>"></fs-rich-text-editor>
<pre id="html">—</pre>`,
                js: `const rte = document.getElementById('rte');
rte.mentions = { data: ['ana', 'andrés', 'beatriz', { id: 'u4', label: 'carlos' }] };
document.getElementById('html').textContent = rte.value;
rte.addEventListener('input', (e) => (document.getElementById('html').textContent = e.detail.html));`,
            },
            {
                title: 'Barra corta, abajo',
                layout: 'stack',
                html: `<fs-rich-text-editor label="Nota" float toolbar="bold,italic,underline,|,bulletList,checkList,|,link" toolbar-position="bottom"
  color-scheme="secondary" min-height="80" helper="Solo algunos botones"></fs-rich-text-editor>`,
            },
        ],
        functions: ['sanitizeHtml', 'DEFAULT_TOOLBAR'],
        types: ['RichEditorState', 'RichToolbarAction', 'RichToolbarCustom', 'RichMention', 'RichMentions', 'RichCommandApi', 'RichCustomCommand'],
    },
    {
        slug: 'image-viewer',
        name: 'ImageViewer',
        category: 'Contenido y multimedia',
        tags: ['fs-image-viewer'],
        summary: 'Ver fotos con zoom, en la página o a pantalla completa.',
        description: 'Una galería de fotos con zoom. Va en la página o a pantalla completa con `openImageViewer()`.',
        examples: [
            {
                title: 'En la página y a pantalla completa',
                layout: 'stack',
                html: `<fs-image-viewer id="visor" style="height:340px;border-radius:var(--fs-radius);overflow:hidden" indicator="thumbnails">
  <img src="/demo/paisaje.png" alt="Atardecer">
  <img src="/brand/png/og.png" alt="Fastle">
  <img src="/brand/png/icon-512.png" alt="El icono">
</fs-image-viewer>
<div style="display:flex;gap:12px;align-items:center">
  <fs-button id="completa" icon="expand">Pantalla completa</fs-button>
  <span id="indice" style="color:var(--fs-text-muted)">Imagen 1</span>
</div>`,
                js: `import { openImageViewer } from 'fastle-ui';

const visor = document.getElementById('visor');
visor.addEventListener('index-change', (e) => (document.getElementById('indice').textContent = 'Imagen ' + (e.detail.index + 1)));
document.getElementById('completa').onclick = () => openImageViewer([
  { uri: '/demo/paisaje.png', title: 'Atardecer' },
  { uri: '/brand/png/og.png', title: 'Fastle' },
  { uri: '/brand/png/icon-512.png', title: 'El icono' },
], { index: visor.index });`,
            },
        ],
        functions: ['openImageViewer'],
        types: ['ImageViewerItem', 'ImageViewerIndicator', 'ImageViewerOptions'],
    },
    {
        slug: 'image-editor',
        name: 'ImageEditor',
        category: 'Contenido y multimedia',
        tags: ['fs-image-editor'],
        summary: 'Recortar, dibujar, escribir y poner filtros en una foto.',
        description: 'Un editor de fotos completo. La imagen sale con su resolución original. También se abre a pantalla completa con `openImageEditor()`.',
        examples: [
            {
                title: 'Editar una foto',
                description: 'Pulsa ✓ para exportar: el resultado sale debajo.',
                layout: 'stack',
                html: `<fs-image-editor id="editor" src="/demo/paisaje.png" format="png" style="height:520px;border-radius:var(--fs-radius);overflow:hidden"></fs-image-editor>
<span id="info" style="color:var(--fs-text-muted)">Pulsa ✓ para exportar</span>
<img id="resultado" alt="" hidden style="max-width:240px;border-radius:var(--fs-radius)">`,
                js: `const editor = document.getElementById('editor');
editor.stickers = ['/brand/png/icon-192.png', '/brand/favicon.svg'];
editor.addEventListener('save', (e) => {
  const r = e.detail;
  const img = document.getElementById('resultado');
  img.src = URL.createObjectURL(r.blob);
  img.hidden = false;
  document.getElementById('info').textContent = 'Exportada: ' + r.width + ' × ' + r.height + ' (' + Math.round(r.blob.size / 1024) + ' KB)';
});`,
            },
            {
                title: 'A pantalla completa',
                html: `<fs-button id="abrir" variant="outline" icon="edit">Abrir el editor</fs-button>
<span id="res" style="color:var(--fs-text-muted)"></span>`,
                js: `import { openImageEditor } from 'fastle-ui';

document.getElementById('abrir').onclick = async () => {
  const r = await openImageEditor('/demo/paisaje.png', { format: 'png' });
  document.getElementById('res').textContent = r ? 'Guardada: ' + r.width + ' × ' + r.height : 'Cancelado';
};`,
            },
        ],
        functions: ['openImageEditor', 'IMAGE_EDITOR_TOOLS', 'IMAGE_EDITOR_FILTERS', 'IMAGE_EDITOR_ADJUSTMENTS', 'IMAGE_EDITOR_FONTS'],
        types: ['ImageEditorResult', 'ImageEditorOptions', 'ImageEditorTool', 'ImageEditorFilter', 'ImageEditorAdjust'],
        gallery: 1,
        notes: ['Si la foto está en otro dominio, ese dominio tiene que permitirlo con CORS. Si no, el navegador no deja guardarla.'],
    },
    {
        slug: 'pdf-viewer',
        name: 'PDFViewer',
        category: 'Contenido y multimedia',
        tags: ['fs-pdf-viewer'],
        summary: 'Ver un PDF con zoom y búsqueda.',
        description: 'Enseña un PDF en la página o a pantalla completa con `openPDFViewer()`.',
        requires: {
            text: 'Para tener zoom y búsqueda, instala pdf.js con `npm i pdfjs-dist` y regístralo una vez. Sin él, sale el visor del navegador.',
            code: "import * as pdfjs from 'pdfjs-dist';\nimport worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'; // con Vite\nimport { registerPdfJs } from 'fastle-ui/pdf-viewer';\n\nregisterPdfJs(pdfjs, worker);",
        },
        examples: [
            {
                title: 'Un PDF',
                description: 'Con zoom, búsqueda y texto que se puede seleccionar.',
                layout: 'stack',
                html: `<fs-pdf-viewer id="pdf" src="/demo/ejemplo.pdf" style="height:520px;border-radius:var(--fs-radius);overflow:hidden"></fs-pdf-viewer>
<div style="display:flex;gap:12px;align-items:center">
  <fs-button id="completa" variant="subtle">Pantalla completa</fs-button>
  <span id="info" style="color:var(--fs-text-muted)">—</span>
</div>`,
                js: `import { openPDFViewer } from 'fastle-ui';

const pdf = document.getElementById('pdf');
const info = document.getElementById('info');
pdf.addEventListener('load', (e) => (info.textContent = e.detail.numPages ? e.detail.numPages + ' páginas' : 'Visor del navegador (sin pdf.js)'));
pdf.addEventListener('page-change', (e) => (info.textContent = 'Página ' + e.detail.page + ' de ' + e.detail.numPages));
document.getElementById('completa').onclick = () => openPDFViewer('/demo/ejemplo.pdf', { initialPage: 2 });`,
            },
        ],
        functions: ['openPDFViewer', 'registerPdfJs'],
        types: ['PDFSource', 'PDFViewerError', 'PDFViewerOptions'],
    },
    {
        slug: 'avatar',
        name: 'Avatar',
        category: 'Contenido y multimedia',
        tags: ['fs-avatar', 'fs-avatar-group'],
        summary: 'La foto de una persona o sus iniciales.',
        description: 'Enseña la foto. Si no hay, o no carga, salen las iniciales con un color propio de cada persona.',
        examples: [
            {
                title: 'Foto, iniciales y estado',
                html: `<fs-avatar name="Ana López" src="/demo/paisaje.png" status="online"></fs-avatar>
<fs-avatar name="Luis Gil" status="busy"></fs-avatar>
<fs-avatar name="Marta Ruiz" shape="square"></fs-avatar>
<fs-avatar name="No carga" src="/no-existe.jpg"></fs-avatar>
<fs-avatar></fs-avatar>`,
            },
            {
                title: 'Tamaños',
                html: `<fs-avatar name="Ana López" size="xs"></fs-avatar>
<fs-avatar name="Ana López" size="sm"></fs-avatar>
<fs-avatar name="Ana López"></fs-avatar>
<fs-avatar name="Ana López" size="lg"></fs-avatar>
<fs-avatar name="Ana López" size="xl"></fs-avatar>`,
            },
            {
                title: 'Grupo',
                html: `<fs-avatar-group max="3">
  <fs-avatar name="Ana López"></fs-avatar>
  <fs-avatar name="Luis Gil"></fs-avatar>
  <fs-avatar name="Marta Ruiz"></fs-avatar>
  <fs-avatar name="Pedro Sanz"></fs-avatar>
  <fs-avatar name="Eva Mora"></fs-avatar>
</fs-avatar-group>`,
            },
        ],
        functions: ['initials'],
    },
];

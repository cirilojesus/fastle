import { mount, $ } from './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { sanitizeHtml, safeUrl } = await import('../dist/core/utils/rich-text-editor-sanitize.js');
const { FsRichTextEditor, DEFAULT_TOOLBAR } = await import('../dist/core/rich-text-editor.js');
const { openImageViewer } = await import('../dist/core/image-viewer.js');
const { ImageEditorEngine, flood, grow, adjustPixels } = await import('../dist/core/utils/image-editor-engine.js');
const { FsImageEditor, IMAGE_EDITOR_TOOLS } = await import('../dist/core/image-editor.js');
const { registerPdfJs } = await import('../dist/core/pdf-viewer.js');

const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));

/* ---------------- Limpieza de HTML ---------------- */

test('sanitizeHtml: quita scripts, estilos, iframes y atributos on*', () => {
  const out = sanitizeHtml('<p onclick="x()" onmouseover="y()">Hola<script>alert(1)</script><style>p{}</style><iframe src="x"></iframe></p><img src="x.png" onerror="alert(1)">');
  assert.equal(out, '<p>Hola</p><img src="x.png">');
});

test('sanitizeHtml: enlaces e imágenes con url segura', () => {
  assert.equal(sanitizeHtml('<a href="javascript:alert(1)">a</a>'), '<a>a</a>');
  assert.equal(sanitizeHtml('<a href=" java\tscript:alert(1)">a</a>'), '<a>a</a>');
  assert.equal(sanitizeHtml('<a href="data:text/html,x">a</a>'), '<a>a</a>');
  assert.match(sanitizeHtml('<a href="https://easynat.web.app">a</a>'), /href="https:\/\/easynat.web.app" rel="noopener noreferrer nofollow"/);
  assert.equal(sanitizeHtml('<img src="data:image/svg+xml,<svg onload=1>">'), '');
  assert.equal(sanitizeHtml('<img src="data:image/png;base64,AAAA">'), '<img src="data:image/png;base64,AAAA">');
  assert.equal(safeUrl('mailto:a@b.c'), 'mailto:a@b.c');
  assert.equal(safeUrl('vbscript:x'), null);
  assert.equal(safeUrl('/ruta/relativa'), '/ruta/relativa');
});

test('sanitizeHtml: svg y formularios fuera; etiquetas desconocidas se desenvuelven', () => {
  assert.equal(sanitizeHtml('<svg onload="x()"><circle r="1"></circle></svg>ok'), 'ok');
  assert.equal(sanitizeHtml('<form action="/x"><input name="a"><button>b</button></form>ok'), 'ok');
  assert.equal(sanitizeHtml('<article><section><b>hola</b></section></article>'), '<b>hola</b>');
  assert.equal(sanitizeHtml('<!-- comentario --><p>x</p>'), '<p>x</p>');
});

test('sanitizeHtml: estilos y clases de la lista de permitidos', () => {
  assert.equal(sanitizeHtml('<p style="color: red; background-image: url(x); position: fixed; text-align: center">a</p>'), '<p style="color: red; text-align: center">a</p>');
  assert.equal(sanitizeHtml('<p style="color: expression(alert(1))">a</p>'), '<p>a</p>');
  const out = sanitizeHtml('<ul class="checklist evil"><li data-checked="yes" onclick="x">a</li></ul><span class="mention" data-id="7">@ana</span>');
  assert.equal(out, '<ul class="checklist"><li data-checked="false">a</li></ul><span class="mention" data-id="7" contenteditable="false">@ana</span>');
});

/* ---------------- Editor de texto ---------------- */

test('fs-rich-text-editor: value limpio, barra por defecto y aria', () => {
  const ed = mount('<fs-rich-text-editor label="Notas" value="<p onclick=\'x\'>Hola <b>mundo</b></p><script>1</script>"></fs-rich-text-editor>');
  assert.ok(ed instanceof FsRichTextEditor);
  assert.equal(ed.value, '<p>Hola <b>mundo</b></p>');
  const buttons = ed.shadowRoot.querySelectorAll('.rich-text-toolbar .rich-text-tb');
  assert.equal(buttons.length, DEFAULT_TOOLBAR.filter(a => a !== '|').length);
  assert.equal($(ed, '.rich-text-toolbar').getAttribute('role'), 'toolbar');
  assert.equal($(ed, '[data-action="bold"]').getAttribute('aria-pressed'), 'false');
  assert.equal($(ed, '[data-action="heading"]').getAttribute('aria-haspopup'), 'menu');
  // Tabindex itinerante: solo el primero entra con Tab
  assert.equal([...buttons].filter(b => b.tabIndex === 0).length, 1);
  assert.equal($(ed, '.rich-text-content').getAttribute('role'), 'textbox');
});

test('fs-rich-text-editor: etiqueta flotante (float, el isFloat de easynat)', () => {
  const ed = mount('<fs-rich-text-editor label="Notas" float placeholder="Escribe…"></fs-rich-text-editor>');
  const field = $(ed, '.rich-text-field');
  assert.equal(field.classList.contains('rich-text-raised'), false); // vacío y sin foco: en la primera línea
  ed.value = '<p>Hola</p>';
  assert.equal(field.classList.contains('rich-text-raised'), true); // con texto: sobre el borde
  ed.value = '';
  assert.equal(field.classList.contains('rich-text-raised'), false);
  ed.removeAttribute('float');
  ed.value = '<p>x</p>';
  assert.equal(field.classList.contains('rich-text-raised'), false);
});

test('fs-rich-text-editor: toolbar por atributo y "false"', () => {
  const ed = mount('<fs-rich-text-editor toolbar="bold,italic,|,link"></fs-rich-text-editor>');
  assert.equal(ed.shadowRoot.querySelectorAll('.rich-text-toolbar .rich-text-tb').length, 3);
  assert.equal(ed.shadowRoot.querySelectorAll('.rich-text-toolbar .rich-text-sep').length, 1);
  ed.setAttribute('toolbar', 'false');
  assert.equal(ed.shadowRoot.querySelectorAll('.rich-text-toolbar .rich-text-tb').length, 0);
});

test('fs-rich-text-editor: setHTML limpia, vacío es "" y lanza input', () => {
  const ed = mount('<fs-rich-text-editor></fs-rich-text-editor>');
  assert.equal(ed.value, '');
  ed.setHTML('<p>   </p>');
  assert.equal(ed.value, '');
  ed.setHTML('<p>Hola</p><img src="javascript:alert(1)">');
  assert.equal(ed.value, '<p>Hola</p>');
  let detail = null;
  ed.addEventListener('input', e => (detail = e.detail));
  ed.clear();
  assert.deepEqual(detail, { html: '', text: '' });
});

test('fs-rich-text-editor: formulario (name, required, reset)', () => {
  const form = mount('<form><fs-rich-text-editor name="desc" required value="<p>a</p>"></fs-rich-text-editor></form>');
  const ed = form.querySelector('fs-rich-text-editor');
  assert.equal(ed.checkValidity(), true);
  ed.value = '';
  assert.equal(ed.checkValidity(), false);
  assert.equal(ed.validity.valueMissing, true);
  ed.value = '<p>b</p>';
  assert.equal(ed.checkValidity(), true);
  ed.formResetCallback();
  assert.equal(ed.value, '<p>a</p>');
  ed.setAttribute('error', 'Mal');
  assert.equal(ed.checkValidity(), false);
  assert.equal($(ed, '.rich-text-msg').textContent, 'Mal');
});

/** Pone el cursor (o la selección) dentro del editor */
function caret(ed, node, offset = 0, endOffset = offset) {
  const r = document.createRange();
  r.setStart(node, offset);
  r.setEnd(node, endOffset);
  const sel = document.getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
  document.dispatchEvent(new Event('selectionchange'));
}

test('fs-rich-text-editor: el estado marca los botones activos (aria-pressed)', () => {
  const ed = mount('<fs-rich-text-editor value="<p>a <b>negrita</b></p><ol><li>uno</li></ol><blockquote>cita</blockquote>"></fs-rich-text-editor>');
  const c = $(ed, '.rich-text-content');
  let state = null;
  ed.addEventListener('state-change', e => (state = e.detail));
  caret(ed, c.querySelector('b').firstChild, 2);
  assert.equal(state.bold, true);
  assert.equal($(ed, '[data-action="bold"]').getAttribute('aria-pressed'), 'true');
  caret(ed, c.querySelector('li').firstChild, 1);
  assert.equal(state.bold, false);
  assert.equal(state.insertOrderedList, true);
  assert.equal($(ed, '[data-action="orderedList"]').getAttribute('aria-pressed'), 'true');
  caret(ed, c.querySelector('blockquote').firstChild, 1);
  assert.equal(state.quote, true);
  assert.equal(state.block, 'blockquote');
});

test('fs-rich-text-editor: tablas (añadir y borrar filas y columnas)', () => {
  const ed = mount('<fs-rich-text-editor value="<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>"></fs-rich-text-editor>');
  const c = $(ed, '.rich-text-content');
  caret(ed, c.querySelector('td').firstChild, 0);
  assert.equal(ed.state.table, true);
  ed.command('tableAction', 'addRow');
  assert.equal(c.querySelectorAll('tr').length, 3);
  ed.command('tableAction', 'addColumn');
  assert.equal(c.querySelector('tr').children.length, 3);
  ed.command('tableAction', 'deleteColumn');
  assert.equal(c.querySelector('tr').children.length, 2);
  ed.command('tableAction', 'deleteRow');
  assert.equal(c.querySelectorAll('tr').length, 2);
  ed.command('tableAction', 'deleteTable');
  assert.equal(c.querySelector('table'), null);
});

test('fs-rich-text-editor: lista de tareas, interlineado y enlaces seguros', () => {
  const ed = mount('<fs-rich-text-editor value="<ul class=\'checklist\'><li>uno</li></ul><p>texto</p>"></fs-rich-text-editor>');
  const c = $(ed, '.rich-text-content');
  assert.equal(c.querySelector('li').getAttribute('data-checked'), 'false');
  caret(ed, c.querySelector('p').firstChild, 1);
  ed.command('lineHeight', 2);
  assert.equal(c.querySelector('p').style.lineHeight, '2');
  ed.command('lineHeight', null);
  assert.equal(c.querySelector('p').getAttribute('style'), null);
  caret(ed, c.querySelector('p').firstChild, 0, 5);
  ed.command('link', { url: 'javascript:alert(1)' });
  assert.equal(c.querySelector('a'), null);
  ed.command('link', { url: 'easynat.web.app', text: 'easynat' });
  assert.equal(c.querySelector('a')?.getAttribute('href'), 'https://easynat.web.app');
});

test('fs-rich-text-editor: comandos propios y custom-event', () => {
  const ed = mount('<fs-rich-text-editor value="<p>hola</p>"></fs-rich-text-editor>');
  let got = null;
  ed.addEventListener('custom-event', e => (got = e.detail));
  ed.commands = { avisa: (v, api) => api.emit('dicho', { v, text: api.root.textContent }) };
  ed.command('avisa', 42);
  assert.deepEqual(got, { event: 'dicho', data: { v: 42, text: 'hola' } });
});

test('fs-rich-text-editor: menciones (lista y búsqueda)', () => {
  const ed = mount('<fs-rich-text-editor value="<p>hola @an</p>"></fs-rich-text-editor>');
  ed.mentions = { data: ['ana', 'andrés', 'beatriz'] };
  let query;
  ed.addEventListener('mention-search', e => (query = e.detail.query));
  const text = $(ed, '.rich-text-content p').firstChild;
  caret(ed, text, text.length);
  $(ed, '.rich-text-content').dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(query, 'an');
  const items = ed.shadowRoot.querySelectorAll('.rich-text-mention-item');
  assert.deepEqual([...items].map(i => i.textContent), ['@ana', '@andrés']);
  assert.equal($(ed, '.rich-text-mentions').hidden, false);
});

/* ---------------- Visor de imágenes ---------------- */

test('fs-image-viewer: imágenes por propiedad, índice, eventos e indicador', () => {
  const v = mount('<fs-image-viewer initial-index="1"></fs-image-viewer>');
  v.images = ['a.png', { uri: 'b.png', title: 'Bé' }, 'c.png'];
  assert.equal(v.index, 1);
  assert.equal($(v, '.image-viewer-caption').textContent, 'Bé');
  const seen = [];
  v.addEventListener('index-change', e => seen.push(e.detail.index));
  v.next(); v.next(); v.next();
  assert.equal(v.index, 2);
  assert.deepEqual(seen, [2]);
  v.goTo(-5);
  assert.equal(v.index, 0);
  assert.equal($(v, '.image-viewer-prev').hidden, true);
  assert.equal($(v, '.image-viewer-next').hidden, false);
  // Carga perezosa: la visible y sus vecinas
  const imgs = v.shadowRoot.querySelectorAll('.image-viewer-slide img');
  assert.equal(imgs[0].getAttribute('src'), 'a.png');
  assert.equal(imgs[1].getAttribute('src'), 'b.png');
  // Más de 10: contador
  v.images = Array.from({ length: 12 }, (_, i) => `${i}.png`);
  assert.equal($(v, '.image-viewer-counter').hidden, false);
  assert.equal($(v, '.image-viewer-counter').textContent, '1 / 12');
  assert.equal($(v, '.image-viewer-dots').hidden, true);
});

test('fs-image-viewer: <img> de dentro, teclado y zoom con tope', async () => {
  const v = mount('<fs-image-viewer max-zoom="3"><img src="1.png" alt="Uno"><img src="2.png" alt="Dos"></fs-image-viewer>');
  await tick();
  assert.equal(v.images.length, 2);
  assert.equal($(v, '.image-viewer-caption').textContent, 'Uno');
  v.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  assert.equal(v.index, 1);
  v.setZoom(10, undefined, false);
  assert.equal(v.zoom, 3);
  // Con zoom no hay flechas y la flecha mueve la imagen, no cambia de imagen
  assert.equal($(v, '.image-viewer-prev').hidden, true);
  v.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
  assert.equal(v.index, 1);
  v.dispatchEvent(new KeyboardEvent('keydown', { key: '0' }));
  assert.equal(v.zoom, 1);
  v.setZoom(0.2);
  assert.equal(v.zoom, 1);
});

test('openImageViewer: abre a pantalla completa y se cierra', async () => {
  document.body.innerHTML = '';
  const h = openImageViewer(['a.png', 'b.png'], { index: 1 });
  const dlg = document.querySelector('dialog.fs-overlay');
  assert.ok(dlg);
  assert.equal(h.element.index, 1);
  assert.ok(h.element.hasAttribute('closable'));
  $(h.element, '.image-viewer-close').click();
  assert.equal(await h.result, null);
  assert.equal(document.querySelector('dialog.fs-overlay'), null);
});

/* ---------------- Editor de imágenes ---------------- */

test('motor: flood, grow y ajustes (funciones puras)', () => {
  // 5x5 con una pared vertical en x = 2
  const w = 5, h = 5, wall = new Uint8Array(25);
  for (let y = 0; y < h; y++) wall[y * w + 2] = 1;
  const out = flood(wall, w, h, 0, 0);
  assert.equal(out.reduce((a, b) => a + b, 0), 10);
  assert.equal(flood(wall, w, h, 2, 2), null);
  const grown = grow(out, w, h, 1);
  assert.equal(grown.reduce((a, b) => a + b, 0), 15);
  const px = [100, 150, 200, 255];
  adjustPixels(px, { mono: 100 });
  assert.equal(px[0], px[1]);
  assert.equal(px[1], px[2]);
  const bright = [100, 100, 100, 255];
  adjustPixels(bright, { brightness: 50 });
  assert.ok(bright[0] > 100);
  const same = [10, 20, 30, 255];
  adjustPixels(same, {});
  assert.deepEqual(same, [10, 20, 30, 255]);
});

function engine() {
  const box = document.createElement('div');
  const e = new ImageEditorEngine(box, document.createElement('canvas'), document.createElement('canvas'), document.createElement('div'));
  return e;
}

test('motor: elementos, deshacer, rehacer y borrar', async () => {
  const e = engine();
  const states = [];
  e.cb.state = s => states.push(s);
  await e.load({ naturalWidth: 400, naturalHeight: 200 });
  assert.equal(e.state().canUndo, false);
  e.addOp({ type: 'line', color: '#f00', width: 0.01, dash: 'solid', a: { x: 0.1, y: 0.1 }, b: { x: 0.5, y: 0.5 } });
  e.addOp({ type: 'square', color: '#0f0', width: 0.01, dash: 'solid', fill: 'none', a: { x: 0.2, y: 0.2 }, b: { x: 0.4, y: 0.4 } });
  assert.equal(e.st.ops.length, 2);
  assert.equal(states.at(-1).canUndo, true);
  e.undo();
  assert.equal(e.st.ops.length, 1);
  assert.equal(e.state().canRedo, true);
  e.redo();
  assert.equal(e.st.ops.length, 2);
  e.clear();
  assert.equal(e.st.ops.length, 0);
  e.undo();
  assert.equal(e.st.ops.length, 2);
  e.select(1);
  assert.equal(e.state().selected.type, 'square');
  assert.equal(e.state().selected.closed, true);
  e.duplicate();
  assert.equal(e.st.ops.length, 3);
  assert.equal(e.st.ops[2].dx, 0.04);
  e.deleteSelected();
  assert.equal(e.st.ops.length, 2);
});

test('motor: girar y recortar mueven lo dibujado con la foto', async () => {
  const e = engine();
  await e.load({ naturalWidth: 400, naturalHeight: 200 });
  e.addOp({ type: 'line', color: '#f00', width: 0.01, dash: 'solid', a: { x: 0.25, y: 0.5 }, b: { x: 0.75, y: 0.5 } });
  e.rotate(1);
  assert.equal(e.st.rot, 1);
  assert.deepEqual(e.st.ops[0].a, { x: 0.5, y: 0.25 });
  e.rotate(-1);
  assert.equal(e.st.rot, 0);
  assert.deepEqual(e.st.ops[0].a, { x: 0.25, y: 0.5 });
  // Recortar la mitad izquierda: la línea pasa a empezar en x = 0.5
  e.setCropRect({ x: 0, y: 0, w: 0.5, h: 1 });
  assert.equal(e.state().hasSelection, true);
  e.applyCrop();
  assert.deepEqual(e.st.crop, { x: 0, y: 0, w: 0.5, h: 1 });
  assert.equal(e.st.ops[0].a.x, 0.5);
  e.undo();
  assert.deepEqual(e.st.crop, { x: 0, y: 0, w: 1, h: 1 });
});

test('motor: un arrastre de ajustes es un solo paso de deshacer', async () => {
  const e = engine();
  await e.load({ naturalWidth: 100, naturalHeight: 100 });
  e.adjustBegin();
  e.setAdjust({ brightness: 10 });
  e.setAdjust({ brightness: 20 });
  e.setAdjust({ brightness: 30 });
  e.adjustEnd();
  assert.equal(e.undoStack.length, 1);
  assert.deepEqual(e.st.adjust, { brightness: 30 });
  e.undo();
  assert.deepEqual(e.st.adjust, {});
});

test('fs-image-editor: barra, herramientas y textos', async () => {
  const ed = mount('<fs-image-editor tools="move,pencil,arrow,circle,text,pixelate"></fs-image-editor>');
  assert.ok(ed instanceof FsImageEditor);
  assert.equal(IMAGE_EDITOR_TOOLS.length, 18);
  // Las formas y la privacidad van agrupadas en un botón con menú
  assert.ok($(ed, '[data-act="shapes"]'));
  assert.ok($(ed, '[data-act="privacy"]'));
  assert.equal($(ed, '[data-act="tool:pencil"]').getAttribute('aria-pressed'), 'true');
  // Sin stickers no hay botón de stickers
  assert.equal($(ed, '[data-act="stickers"]'), null);
  ed.setTool('arrow');
  assert.equal(ed.editorState.tool, 'arrow');
  ed.setTool('adjust');
  assert.ok($(ed, '[data-act="filter:mono"]'));
  assert.ok($(ed, 'input[type="range"]'));
});

/* ---------------- Visor de PDF ---------------- */

/** Un pdf.js de mentira: páginas con texto, sin dibujar nada */
function fakePdfJs(texts) {
  const page = (i) => ({
    getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale, scale, transform: [scale, 0, 0, -scale, 0, 800 * scale], convertToViewportRectangle: r => r }),
    render: () => ({ promise: Promise.resolve(), cancel() { } }),
    getAnnotations: () => Promise.resolve([]),
    getTextContent: () => Promise.resolve({ items: [{ str: texts[i], transform: [12, 0, 0, 12, 50, 700], width: 200, fontName: 'f', hasEOL: true }], styles: {} }),
  });
  return {
    GlobalWorkerOptions: { workerSrc: 'x' },
    Util: { transform: (a, b) => [a[0] * b[0], 0, 0, a[3] * b[3], a[0] * b[4] + a[4], a[3] * b[5] + a[5]] },
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: texts.length, getPage: n => Promise.resolve(page(n - 1)), getMetadata: () => Promise.resolve({ info: { Title: 'Prueba' } }), destroy() { },
      }),
    }),
  };
}

test('fs-pdf-viewer: carga, páginas, zoom y búsqueda (con pdf.js registrado)', async () => {
  registerPdfJs(fakePdfJs(['Hola Fastle', 'Nada aquí', 'Fastle y FASTLE']));
  const v = mount('<fs-pdf-viewer src="x.pdf" max-zoom="3"></fs-pdf-viewer>');
  const loaded = await new Promise(r => v.addEventListener('load', e => r(e.detail)));
  assert.deepEqual(loaded, { numPages: 3, title: 'Prueba' });
  assert.equal(v.numPages, 3);
  assert.equal(v.shadowRoot.querySelectorAll('.pdf-page').length, 3);
  const pages = [];
  v.addEventListener('page-change', e => pages.push(e.detail.page));
  v.goToPage(3);
  assert.equal(v.page, 3);
  v.goToPage(99);
  assert.equal(v.page, 3);
  v.goToPage(1);
  assert.deepEqual(pages.slice(-1), [1]);
  v.setZoom(10);
  assert.equal(v.zoom, 3);
  assert.equal($(v, '.pdf-zoom-label').textContent, '300%');
  v.setZoom(0.1);
  assert.equal(v.zoom, 1);
  assert.equal(await v.search('fastle'), 3);
  assert.equal(v.shadowRoot.querySelectorAll('.pdf-hl').length, 3);
  assert.equal($(v, '.pdf-found').textContent, '1/3');
  v.searchNext();
  assert.equal($(v, '.pdf-found').textContent, '2/3');
  v.clearSearch();
  assert.equal(v.shadowRoot.querySelectorAll('.pdf-hl').length, 0);
  assert.equal(await v.search('no está'), 0);
});

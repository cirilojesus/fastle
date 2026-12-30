// Pestañas, árbol, subir archivos, selector de color, avatar, avisos e iconos
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mount, $ } from './setup.js';

const fastle = await import('../dist/core/index.js');
const wait = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
const key = (name) => new KeyboardEvent('keydown', { key: name, bubbles: true, composed: true, cancelable: true });
const listen = (element, type) => { const seen = []; element.addEventListener(type, (e) => seen.push(e.detail)); return seen; };
const file = (name, type, bytes = 10) => new File(['x'.repeat(bytes)], name, { type });

/* ---------- fs-tabs ---------- */
const TABS = '<fs-tabs><fs-tab label="Uno">1</fs-tab><fs-tab label="Dos" value="dos">2</fs-tab><fs-tab label="Tres" disabled>3</fs-tab></fs-tabs>';

test('tabs: elige con clic, salta las desactivadas y avisa', async () => {
  const tabs = mount(TABS); await wait();
  const buttons = [...tabs.shadowRoot.querySelectorAll('[role=tab]')], seen = listen(tabs, 'tab-change');
  assert.equal(buttons.length, 3);
  assert.equal(tabs.value, '0');
  buttons[1].click();
  buttons[2].click();
  assert.equal(tabs.value, 'dos');
  assert.deepEqual(seen, [{ value: 'dos', index: 1 }]);
  assert.equal(buttons[1].getAttribute('aria-selected'), 'true');
});

test('tabs: flechas, y tab-change se puede cancelar', async () => {
  const tabs = mount(TABS); await wait();
  const buttons = [...tabs.shadowRoot.querySelectorAll('[role=tab]')];
  buttons[0].dispatchEvent(key('ArrowRight'));
  assert.equal(tabs.index, 1);
  buttons[1].dispatchEvent(key('ArrowRight'));
  assert.equal(tabs.index, 0, 'la desactivada no cuenta: da la vuelta');
  tabs.addEventListener('tab-change', (e) => e.preventDefault());
  buttons[1].click();
  assert.equal(tabs.index, 0);
});

/* ---------- fs-tree ---------- */
const TREE = `<fs-tree><fs-tree-item label="Fotos" value="fotos"><fs-tree-item label="Playa" value="playa"></fs-tree-item><fs-tree-item label="Monte" value="monte"></fs-tree-item></fs-tree-item><fs-tree-item label="Notas" value="notas"></fs-tree-item></fs-tree>`;
const rows = (tree) => [...tree.shadowRoot.querySelectorAll('.tree-row')];

test('tree: abre, elige y se mueve con el teclado', async () => {
  const tree = mount(TREE); await wait();
  const changes = listen(tree, 'change');
  assert.equal(rows(tree).length, 2);
  rows(tree)[0].dispatchEvent(key('ArrowRight'));
  assert.equal(rows(tree).length, 4);
  assert.equal(rows(tree)[0].getAttribute('aria-expanded'), 'true');
  rows(tree)[1].click();
  assert.equal(tree.value, 'playa');
  assert.equal(changes[0].value, 'playa');
});

test('tree multiple: marcar la carpeta marca lo de dentro, y a medias queda mixed', async () => {
  const tree = mount(TREE.replace('<fs-tree>', '<fs-tree selectable="multiple" value="fotos">')); await wait();
  assert.deepEqual(tree.value, ['playa', 'monte']);
  tree.value = ['playa'];
  assert.equal(rows(tree)[0].getAttribute('aria-checked'), 'mixed');
  rows(tree)[0].click();
  assert.deepEqual([...tree.value].sort(), ['monte', 'playa']);
});

test('tree lazy: pide los hijos al abrir', async () => {
  const tree = mount('<fs-tree></fs-tree>');
  tree.items = [{ label: 'Nube', value: 'nube', lazy: true }];
  tree.loadChildren = async (item) => [{ label: `Dentro de ${item.label}` }];
  await wait();
  rows(tree)[0].dispatchEvent(key('ArrowRight'));
  await wait();
  assert.deepEqual(rows(tree).map((row) => row.textContent.trim()), ['Nube', 'Dentro de Nube']);
});

/* ---------- fs-file-upload ---------- */
test('file-upload: rechaza por tipo, tamaño y cantidad', async () => {
  const upload = mount('<fs-file-upload multiple accept="image/*,.pdf" max-size="1KB" max-files="2"></fs-file-upload>'); await wait();
  const rejected = listen(upload, 'reject');
  upload.add([file('a.png', 'image/png'), file('b.txt', 'text/plain'), file('c.pdf', 'application/pdf', 5000), file('d.pdf', 'application/pdf'), file('e.png', 'image/png')]);
  assert.deepEqual(upload.files.map((f) => f.name), ['a.png', 'd.pdf']);
  assert.deepEqual(rejected[0].files.map((f) => [f.file.name, f.reason]), [['b.txt', 'type'], ['c.pdf', 'size'], ['e.png', 'count']]);
  upload.removeFile(upload.files[0]);
  assert.deepEqual(upload.files.map((f) => f.name), ['d.pdf']);
});

test('file-upload: sube, avisa del resultado y del fallo', async () => {
  const upload = mount('<fs-file-upload multiple></fs-file-upload>'); await wait();
  upload.upload = async (f, { progress }) => { progress(0.5); if (f.name === 'mal.txt') throw new Error('Sin espacio'); return `/${f.name}`; };
  const done = listen(upload, 'uploaded'), failed = listen(upload, 'upload-error');
  upload.add([file('bien.txt', 'text/plain'), file('mal.txt', 'text/plain')]);
  assert.equal(upload.uploading, true);
  await wait(5);
  assert.equal(upload.uploading, false);
  assert.equal(done[0].result, '/bien.txt');
  assert.equal(failed[0].error.message, 'Sin espacio');
});

/* ---------- fs-color-picker ---------- */
test('color-picker: formatos, colores que no se entienden y muestras', async () => {
  const picker = mount('<fs-color-picker value="#ff0000" swatches="#00ff00 rgb(0, 0, 255)"></fs-color-picker>'); await wait();
  const changes = listen(picker, 'change');
  assert.equal(picker.value.toLowerCase(), '#ff0000');
  picker.setAttribute('format', 'rgb');
  assert.match(picker.value, /^rgb\(255[, ]+0[, ]+0\)$/);
  picker.setAttribute('format', 'hex');
  assert.equal(picker.swatches.length, 2);
  $(picker, '.color-swatch').click();
  assert.equal(picker.value.toLowerCase(), '#00ff00');
  assert.equal(changes.length, 1);
  picker.value = 'esto no es un color';
  assert.equal(picker.value, '');
});

test('colores: leer, escribir, transparencia y contraste', () => {
  assert.deepEqual(fastle.parseColor('#4f46e5'), { r: 79, g: 70, b: 229, a: 1 });
  assert.equal(fastle.parseColor('nada'), null);
  assert.equal(fastle.formatColor({ r: 79, g: 70, b: 229, a: 1 }).toLowerCase(), '#4f46e5');
  assert.equal(fastle.readableColor('#ffffff'), '#111111');
  assert.equal(fastle.readableColor('#000000'), '#ffffff');
});

/* ---------- fs-avatar ---------- */
test('avatar: iniciales, nombre para lectores y foto que no carga', async () => {
  assert.equal(fastle.initials('Ana María López'), 'AL');
  assert.equal(fastle.initials(''), '');
  const avatar = mount('<fs-avatar name="Ana López" status="online" src="/no.jpg"></fs-avatar>'); await wait();
  assert.equal($(avatar, '.avatar').getAttribute('aria-label'), 'Ana López, online');
  assert.ok($(avatar, 'img'));
  $(avatar, 'img').dispatchEvent(new Event('error'));
  assert.equal($(avatar, 'img'), null);
  assert.equal($(avatar, '.avatar').textContent, 'AL');
});

test('avatar-group: cuenta los que sobran', async () => {
  const group = mount('<fs-avatar-group max="2"><fs-avatar name="A"></fs-avatar><fs-avatar name="B"></fs-avatar><fs-avatar name="C"></fs-avatar><fs-avatar name="D"></fs-avatar></fs-avatar-group>'); await wait();
  assert.equal($(group, '.avatar-more').textContent, '+2');
  assert.deepEqual([...group.children].map((el) => el.hidden), [false, false, true, true]);
});

/* ---------- fs-toast ---------- */
test('toast: crea uno solo, escribe texto y no HTML, y se va', async () => {
  document.body.innerHTML = '';
  fastle.showToast('<b>Hola</b>', { variant: 'success', duration: 5 });
  fastle.showToast('Otro');
  assert.equal(document.querySelectorAll('fs-toast').length, 1);
  const first = $(document.querySelector('fs-toast'), '.toast');
  assert.equal(first.textContent, '<b>Hola</b>');
  assert.ok(first.classList.contains('toast-success'));
  await wait(20);
  first.dispatchEvent(new Event('animationend'));
  assert.equal(first.isConnected, false);
});

/* ---------- fs-icon ---------- */
test('icon: decorativo sin label, con nombre si lo lleva', async () => {
  const icon = mount('<fs-icon name="check" size="32"></fs-icon>'); await wait();
  const box = $(icon, '.icon');
  assert.ok(box.querySelector('[name="check"]'));
  assert.equal(box.getAttribute('role'), null);
  icon.setAttribute('label', 'Hecho'); await wait();
  assert.equal(box.getAttribute('role'), 'img');
  assert.equal(box.getAttribute('aria-label'), 'Hecho');
  icon.removeAttribute('name'); await wait();
  assert.equal(box.innerHTML, '');
});

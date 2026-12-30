import { mount, $ } from './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// setup.js no expone estas globales del DOM simulado: las usan los componentes flotantes
for (const key of ['requestAnimationFrame', 'cancelAnimationFrame', 'HTMLDialogElement', 'ResizeObserver', 'PointerEvent', 'MouseEvent', 'FocusEvent']) {
  if (!(key in globalThis) && window[key]) {
    const v = window[key];
    globalThis[key] = typeof v === 'function' && /AnimationFrame/.test(key) ? v.bind(window) : v;
  }
}

const { openModal, closeModal, isModalOpen, closeAllModals } = await import('../dist/core/modal.js');
const { showAlert, hideAlert } = await import('../dist/core/alert.js');
await import('../dist/core/menu.js');
await import('../dist/core/tooltip.js');

const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, cancelable: true, ...opts }));

test('registra los componentes de capas', () => {
  for (const tag of ['fs-modal', 'fs-alert', 'fs-menu', 'fs-menu-item', 'fs-menu-divider', 'fs-menu-group', 'fs-tooltip']) {
    assert.ok(customElements.get(tag), tag);
  }
});

/* ---------------- fs-modal ---------------- */

test('fs-modal: open / close con eventos y atributo reflejado', async () => {
  const m = mount('<fs-modal label="Hola" animation-type="none">Cuerpo</fs-modal>');
  const events = [];
  m.addEventListener('open', (e) => events.push(['open', e.detail.data]));
  m.addEventListener('close', (e) => events.push(['close', e.detail.result]));
  assert.equal($(m, 'dialog').open, false);
  m.show({ id: 7 });
  assert.equal($(m, 'dialog').open, true);
  assert.ok(m.hasAttribute('open'));
  assert.equal(m.isOpen(), true);
  assert.deepEqual(m.data, { id: 7 });
  m.close('ok');
  assert.equal($(m, 'dialog').open, false);
  assert.equal(m.hasAttribute('open'), false);
  assert.deepEqual(events, [['open', { id: 7 }], ['close', 'ok']]);
});

test('fs-modal: el atributo open lo abre y lo cierra; label y botón ×', () => {
  const m = mount('<fs-modal animation-type="none" label="Título"></fs-modal>');
  m.setAttribute('open', '');
  assert.equal($(m, 'dialog').open, true);
  assert.equal($(m, 'slot[name="header"]').textContent, 'Título');
  assert.equal($(m, '.modal-close').getAttribute('aria-label'), 'Cerrar');
  assert.equal($(m, 'dialog').getAttribute('aria-labelledby'), $(m, '.modal-title').id);
  m.removeAttribute('open');
  assert.equal($(m, 'dialog').open, false);
  m.setAttribute('button-close', 'false');
  assert.equal($(m, '.modal-close').hidden, true);
});

test('fs-modal: × y fondo piden cerrar (close-request cancelable); static no cierra con el fondo', () => {
  const m = mount('<fs-modal animation-type="none" label="x"></fs-modal>');
  let requests = 0;
  m.addEventListener('close-request', () => requests++);
  m.show();
  $(m, '.modal-close').click();
  assert.equal(requests, 1);
  assert.equal(m.isOpen(), false);

  m.show();
  const d = $(m, 'dialog');
  d.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  d.click();
  assert.equal(m.isOpen(), false, 'clic en el fondo cierra');

  m.setAttribute('static', '');
  m.show();
  d.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  d.click();
  assert.equal(m.isOpen(), true, 'static: el fondo no cierra');

  m.addEventListener('close-request', (e) => e.preventDefault(), { once: true });
  $(m, '.modal-close').click();
  assert.equal(m.isOpen(), true, 'preventDefault lo deja abierto');
  m.close();
});

test('fs-modal: Esc (cancel) cierra salvo con no-esc', () => {
  const m = mount('<fs-modal animation-type="none" label="x"></fs-modal>');
  m.show();
  $(m, 'dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
  assert.equal(m.isOpen(), false);
  m.setAttribute('no-esc', '');
  m.show();
  $(m, 'dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
  assert.equal(m.isOpen(), true);
  m.close();
});

test('fs-modal: el pie solo se muestra si tiene algo; renderer recibe data y close', async () => {
  const m = mount('<fs-modal animation-type="none"><button slot="footer">OK</button></fs-modal>');
  await wait();
  assert.equal($(m, '.modal-footer').hidden, false);
  let got;
  m.renderer = ({ data, close }) => { got = close; const p = document.createElement('p'); p.textContent = `Hola ${data}`; return p; };
  m.show('Ana');
  assert.equal(m.querySelector('[data-fs-rendered] p').textContent, 'Hola Ana');
  let result;
  m.addEventListener('close', (e) => (result = e.detail.result));
  got(42);
  assert.equal(result, 42);
});

test('fs-modal: duración con animación (cierra al terminar)', async () => {
  const m = mount('<fs-modal duration="20" label="x"></fs-modal>');
  m.show();
  let closed = false;
  m.addEventListener('close', () => (closed = true));
  m.close();
  assert.equal(m.isOpen(), false);
  assert.equal(closed, false, 'aún animando');
  await wait(40);
  assert.equal(closed, true);
  assert.equal($(m, 'dialog').open, false);
});

test('openModal(id) / closeModal / isModalOpen / closeAllModals', () => {
  mount('<div><fs-modal id="uno" animation-type="none"></fs-modal><fs-modal id="dos" animation-type="none"></fs-modal></div>');
  assert.equal(openModal('nadie'), false);
  assert.equal(openModal('uno', { a: 1 }), true);
  assert.equal(isModalOpen('uno'), true);
  assert.deepEqual(document.getElementById('uno').data, { a: 1 });
  assert.equal(closeModal('uno'), true);
  assert.equal(isModalOpen('uno'), false);
  openModal('uno'); openModal('dos');
  closeAllModals();
  assert.equal(isModalOpen('uno') || isModalOpen('dos'), false);
});

test('openModal({...}) crea un modal, update() lo cambia y result se resuelve al cerrar', async () => {
  document.body.innerHTML = '';
  const calls = [];
  const h = openModal({
    label: 'Dinámico', animationType: 'none', data: 1,
    children: ({ data }) => `Valor ${data}`,
    footer: 'Pie',
    onOpen: (d) => calls.push(['open', d]),
    afterClose: (r) => calls.push(['after', r]),
  });
  const el = document.querySelector('fs-modal');
  assert.ok(el);
  assert.equal(h.element, el);
  assert.equal(h.isOpen(), true);
  assert.equal(el.getAttribute('label'), 'Dinámico');
  assert.equal(el.querySelector('[data-fs-rendered]').textContent, 'Valor 1');
  assert.equal(el.querySelector('[slot="footer"]').textContent, 'Pie');
  h.update({ data: 2, label: 'Otro' });
  assert.equal(el.querySelector('[data-fs-rendered]').textContent, 'Valor 2');
  assert.equal(el.getAttribute('label'), 'Otro');
  const p = h.result;
  h.close('hecho');
  assert.equal(await p, 'hecho');
  assert.equal(document.querySelector('fs-modal'), null, 'se quita al cerrarse');
  assert.deepEqual(calls, [['open', 1], ['after', 'hecho']]);
});

/* ---------------- showAlert ---------------- */

test('showAlert crea un aviso flotante que se cierra solo y lo sustituye el siguiente', async () => {
  document.body.innerHTML = '';
  const a = showAlert('Guardado', 'success', { title: 'Listo', closable: true }, 30);
  assert.equal(a.tagName, 'FS-ALERT');
  assert.ok(a.hasAttribute('toast'));
  assert.equal(a.getAttribute('color-scheme'), 'success');
  assert.equal(a.getAttribute('heading'), 'Listo');
  assert.equal(a.textContent, 'Guardado');
  assert.equal($(a, '.alert').getAttribute('role'), 'status');
  assert.equal($(a, '.alert-close').hidden, false);
  const b = showAlert('Error', 'danger');
  assert.equal(a.isConnected, false, 'el anterior se quita');
  assert.equal($(b, '.alert').getAttribute('role'), 'alert');
  hideAlert();
  await wait(250);
  assert.equal(b.isConnected, false);
  const c = showAlert('Corto', 'info', {}, 20);
  await wait(260);
  assert.equal(c.isConnected, false, 'se cierra solo');
});

test('fs-alert en la página: × lo quita', () => {
  const a = mount('<fs-alert color-scheme="warning" heading="Ojo" closable>Texto</fs-alert>');
  assert.equal($(a, '.alert-title').textContent, 'Ojo');
  $(a, '.alert-close').click();
  assert.equal(a.isConnected, false);
});

/* ---------------- fs-menu ---------------- */

const MENU = `<fs-menu>
  <button slot="trigger">Opciones</button>
  <fs-menu-group label="Archivo">
    <fs-menu-item value="edit" icon="edit">Editar</fs-menu-item>
    <fs-menu-item value="copy">Copiar</fs-menu-item>
  </fs-menu-group>
  <fs-menu-divider></fs-menu-divider>
  <fs-menu-item disabled value="off">Desactivado</fs-menu-item>
  <fs-menu-item value="share">Compartir
    <fs-menu-item slot="submenu" value="mail">Correo</fs-menu-item>
    <fs-menu-item slot="submenu" value="link">Enlace</fs-menu-item>
  </fs-menu-item>
  <fs-menu-item value="del" color-scheme="danger">Borrar</fs-menu-item>
</fs-menu>`;

test('fs-menu: el trigger abre y cierra; aria en el trigger', () => {
  const m = mount(MENU);
  const t = m.querySelector('[slot="trigger"]');
  assert.equal(t.getAttribute('aria-haspopup'), 'menu');
  assert.equal(t.getAttribute('aria-expanded'), 'false');
  t.click();
  assert.equal(m.isOpen(), true);
  assert.ok(m.hasAttribute('open'));
  assert.equal(t.getAttribute('aria-expanded'), 'true');
  assert.ok($(m, '.menu-panel').classList.contains('menu-open'));
  t.click();
  assert.equal(m.isOpen(), false);
});

test('fs-menu: elegir un item lanza select y cierra; desactivado no hace nada', () => {
  const m = mount(MENU);
  const got = [];
  m.addEventListener('select', (e) => got.push(e.detail.value));
  m.show();
  m.querySelector('[value="off"]').click();
  assert.deepEqual(got, []);
  assert.equal(m.isOpen(), true);
  m.querySelector('[value="copy"]').click();
  assert.deepEqual(got, ['copy']);
  assert.equal(m.isOpen(), false);
});

test('fs-menu: close-on-select="false" y preventDefault lo dejan abierto', () => {
  const m = mount(MENU);
  m.setAttribute('close-on-select', 'false');
  m.show();
  m.querySelector('[value="edit"]').click();
  assert.equal(m.isOpen(), true);
  m.removeAttribute('close-on-select');
  m.addEventListener('select', (e) => e.preventDefault(), { once: true });
  m.querySelector('[value="edit"]').click();
  assert.equal(m.isOpen(), true);
});

test('fs-menu: teclado (flechas saltan desactivados, Home/End, letra, Esc)', () => {
  const m = mount(MENU);
  const t = m.querySelector('[slot="trigger"]');
  key(t, 'ArrowDown');
  assert.equal(m.isOpen(), true);
  const active = () => document.activeElement;
  assert.equal(active().getAttribute('value'), 'edit');
  key(active(), 'ArrowDown');
  assert.equal(active().getAttribute('value'), 'copy');
  key(active(), 'ArrowDown');
  assert.equal(active().getAttribute('value'), 'share', 'salta el desactivado');
  key(active(), 'End');
  assert.equal(active().getAttribute('value'), 'del');
  key(active(), 'ArrowDown');
  assert.equal(active().getAttribute('value'), 'edit', 'vuelve al principio');
  key(active(), 'ArrowUp');
  assert.equal(active().getAttribute('value'), 'del');
  key(active(), 'c');
  assert.equal(active().getAttribute('value'), 'copy');
  key(active(), 'Escape');
  assert.equal(m.isOpen(), false);
  assert.equal(active(), t, 'el foco vuelve al trigger');
});

test('fs-menu: submenú con → / ← y select desde el submenú cierra todo', () => {
  const m = mount(MENU);
  const got = [];
  m.addEventListener('select', (e) => got.push(e.detail.value));
  m.show();
  const share = m.querySelector('[value="share"]');
  assert.equal(share.hasSubmenu, true);
  assert.equal(share.getAttribute('aria-haspopup'), 'menu');
  share.focus();
  key(share, 'ArrowRight');
  assert.equal(share.getAttribute('aria-expanded'), 'true');
  assert.equal(document.activeElement.getAttribute('value'), 'mail');
  key(document.activeElement, 'ArrowDown');
  assert.equal(document.activeElement.getAttribute('value'), 'link');
  key(document.activeElement, 'ArrowLeft');
  assert.equal(share.getAttribute('aria-expanded'), 'false');
  assert.equal(document.activeElement, share);
  assert.equal(m.isOpen(), true);
  share.click();
  assert.equal(share.getAttribute('aria-expanded'), 'true', 'clic en un item con submenú lo abre');
  m.querySelector('[value="link"]').click();
  assert.deepEqual(got, ['link']);
  assert.equal(m.isOpen(), false);
  assert.equal(share.getAttribute('aria-expanded'), 'false');
});

test('fs-menu: clic fuera cierra; backdrop="static" no', () => {
  const m = mount(`<div>${MENU}<p id="fuera">x</p></div>`).querySelector('fs-menu');
  const outside = document.getElementById('fuera');
  m.show();
  outside.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
  assert.equal(m.isOpen(), false);
  m.setAttribute('backdrop', 'static');
  m.show();
  outside.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
  assert.equal(m.isOpen(), true);
  m.close();
});

test('fs-menu: data crea items, separadores, grupos y submenús; sin items no se abre', () => {
  const m = mount('<fs-menu><button slot="trigger">x</button></fs-menu>');
  m.show();
  assert.equal(m.isOpen(), false, 'vacío y sin slot empty no se abre');
  let pressed = 0;
  m.data = [
    { label: 'Uno', value: 1, icon: 'star', onPress: () => pressed++ },
    { divider: true },
    { group: 'Más', items: [{ label: 'Dos', disabled: true }] },
    { label: 'Tres', shortcut: '⌘3', children: [{ label: 'Tres A', value: '3a' }] },
  ];
  assert.equal(m.querySelectorAll(':scope > fs-menu-item').length, 2);
  assert.ok(m.querySelector(':scope > fs-menu-divider'));
  assert.equal(m.querySelector('fs-menu-group').getAttribute('label'), 'Más');
  assert.ok(m.querySelector('fs-menu-item[disabled]'));
  assert.equal(m.querySelector('kbd[slot="end"]').textContent, '⌘3');
  assert.equal(m.querySelector('[value="3a"]').slot, 'submenu');
  m.show();
  assert.equal(m.isOpen(), true);
  m.querySelector('[value="1"]').click();
  assert.equal(pressed, 1);
  m.data = [{ label: 'Solo' }];
  assert.equal(m.querySelectorAll('fs-menu-item').length, 1, 'cambiar data reemplaza los generados');
});

test('fs-menu-item y fs-menu-group: roles', () => {
  const m = mount(MENU);
  const item = m.querySelector('[value="edit"]');
  assert.equal(item.getAttribute('role'), 'none');
  assert.equal($(item, '.menu-row').getAttribute('role'), 'menuitem');
  assert.equal($(item, 'fs-glyph').getAttribute('name'), 'edit');
  assert.equal(m.querySelector('fs-menu-group').getAttribute('role'), 'group');
  assert.equal(m.querySelector('fs-menu-group').getAttribute('aria-label'), 'Archivo');
  assert.equal(m.querySelector('fs-menu-divider').getAttribute('role'), 'separator');
  assert.equal($(m.querySelector('[value="off"]'), '.menu-row').getAttribute('aria-disabled'), 'true');
  assert.equal($(m, '.menu-panel').getAttribute('role'), 'menu');
});

/* ---------------- fs-tooltip ---------------- */

test('fs-tooltip: open / close, label, aria-description y open-change', () => {
  const t = mount('<fs-tooltip label="Ayuda"><button>?</button></fs-tooltip>');
  const btn = t.querySelector('button');
  assert.equal(btn.getAttribute('aria-description'), 'Ayuda');
  assert.equal($(t, '.tooltip').getAttribute('role'), 'tooltip');
  const changes = [];
  t.addEventListener('open-change', (e) => changes.push(e.detail.open));
  t.show();
  assert.equal(t.isOpen(), true);
  assert.ok(t.hasAttribute('open'));
  assert.ok($(t, '.tooltip').classList.contains('tooltip-open'));
  assert.equal($(t, 'slot[name="label"]').textContent, 'Ayuda');
  t.close();
  assert.equal(t.isOpen(), false);
  assert.deepEqual(changes, [true, false]);
});

test('fs-tooltip: hover con delay, Esc cierra, disabled no abre', async () => {
  const t = mount('<fs-tooltip label="Hola" delay="10"><button>x</button></fs-tooltip>');
  t.dispatchEvent(new Event('pointerenter'));
  assert.equal(t.isOpen(), false, 'espera el delay');
  await wait(30);
  assert.equal(t.isOpen(), true);
  key(document, 'Escape');
  assert.equal(t.isOpen(), false);
  t.setAttribute('disabled', '');
  t.show();
  assert.equal(t.isOpen(), false);
});

test('fs-tooltip: open-on="press" alterna con el clic y se cierra solo con duration', async () => {
  const t = mount('<fs-tooltip label="Copiado" open-on="press" duration="20"><button>Copiar</button></fs-tooltip>');
  t.querySelector('button').click();
  assert.equal(t.isOpen(), true);
  t.querySelector('button').click();
  assert.equal(t.isOpen(), false);
  t.querySelector('button').click();
  await wait(40);
  assert.equal(t.isOpen(), false, 'se cierra solo');
});

test('fs-tooltip: el atributo open lo abre; sin texto no se abre', () => {
  const t = mount('<fs-tooltip><button>x</button></fs-tooltip>');
  t.show();
  assert.equal(t.isOpen(), false);
  t.setAttribute('label', 'Ya');
  t.setAttribute('open', '');
  assert.equal(t.isOpen(), true);
  t.removeAttribute('open');
  assert.equal(t.isOpen(), false);
});

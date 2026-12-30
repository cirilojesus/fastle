import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './setup.js';

const { getLang, initTranslate, onLangChange, setLang, setLanguages, t } = await import('../dist/core/index.js');
initTranslate({
  es: { hola: 'Hola, {{nombre}}', solo: 'Solo en español', mensajes: 'Tienes {{n}} mensajes | uno: Tienes un mensaje', menu: { salir: 'Salir' } },
  en: { hola: 'Hello, {{nombre}}', mensajes: '{{n}} messages | uno: One message', menu: { salir: 'Log out' } },
  ar: { menu: { salir: 'خروج' } },
});
afterEach(() => setLang('es'));

test('t: parámetros, claves dentro de otras y variantes', () => {
  assert.equal(t('hola', { nombre: 'Ana' }), 'Hola, Ana');
  assert.equal(t('menu.salir'), 'Salir');
  assert.equal(t('mensajes', { n: 3 }), 'Tienes 3 mensajes');
  assert.equal(t('mensajes', { n: 1 }, { uno: true }), 'Tienes un mensaje');
});

test('setLang: cambia, recuerda, avisa y pone la dirección', () => {
  let calls = 0;
  const stop = onLangChange(() => calls++);
  setLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(t('menu.salir'), 'Log out');
  assert.equal(localStorage.getItem(localStorage.key(0)), 'en');
  setLang('ar');
  assert.equal(document.documentElement.dir, 'rtl');
  setLang('en');
  assert.equal(document.documentElement.dir, 'ltr');
  assert.equal(calls, 3);
  stop();
  setLang('es');
  assert.equal(calls, 3);
});

test('lo que falta sale en el primer idioma, y si no está, la clave', () => {
  setLang('en');
  assert.equal(t('solo'), 'Solo en español');
  assert.equal(t('no.existe'), 'no.existe');
  setLang('xx');
  assert.equal(getLang(), 'en', 'un idioma que no está cargado no se pone');
});

test('setLanguages mezcla sin borrar', () => {
  setLanguages({ es: { menu: { abrir: 'Abrir' } } });
  assert.equal(t('menu.abrir'), 'Abrir');
  assert.equal(t('menu.salir'), 'Salir');
});

test('data-t: texto y atributos, también al cambiar', () => {
  const box = mount('<p><b data-t="menu.salir"></b><input data-t-placeholder="menu.salir"></p>');
  setLang('en');
  assert.equal(box.querySelector('b').textContent, 'Log out');
  assert.equal(box.querySelector('input').getAttribute('placeholder'), 'Log out');
});

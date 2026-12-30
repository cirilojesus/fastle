// Fastle solo con clases: fastle.css, fastle.js y lo que lleva el paquete
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('dist/fastle.css');
const pkg = JSON.parse(read('package.json'));

test('fastle.css: tema, piezas y utilidades, con las llaves equilibradas', () => {
  for (const cls of ['.btn', '.field', '.modal', '.menu-panel', '.tabs', '.table', '.card', '.alert', '.badge', '.spinner', '.skeleton', '.progress', '.tooltip',
    '.accordion', '.breadcrumbs', '.carousel', '.avatar', '.chart', '.container', '.cols-3', '.flex', '.items-center', '.justify-between', '.gap-4', '.mt-3', '.ml-2', '.w-full', '.bg-primary', '.md-flex']) {
    assert.ok(new RegExp(`\\${cls}[\\s,:>{.\\[]`).test(css), cls);
  }
  assert.match(css, /--fs-primary-100:/);
  let depth = 0;
  for (const char of css.replace(/"(?:\\.|[^"\\])*"|\/\*[^]*?\*\//g, '')) { if (char === '{') depth++; if (char === '}') depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0);
});

test('fastle.css: cada color del tema tiene su clase en las piezas y respeta quien pide menos movimiento', () => {
  for (const color of ['primary', 'secondary', 'success', 'danger', 'warning', 'info']) {
    for (const piece of ['btn', 'badge', 'alert', 'bg']) assert.ok(css.includes(`.${piece}-${color}`), `${piece}-${color}`);
  }
  assert.ok(css.includes('prefers-reduced-motion'));
});

test('fastle.js es un script normal y sus partes van al lado', () => {
  assert.doesNotMatch(read('dist/fastle.js'), /^\s*(import|export)\s/m);
  for (const part of ['chart', 'color', 'date', 'editor', 'icons', 'text', 'viewer']) assert.ok(existsSync(new URL(`../dist/fastle/${part}.js`, import.meta.url)), part);
});

test('package.json: todo lo que se exporta existe y va en el paquete', () => {
  assert.ok(!pkg.private && pkg.version && pkg.license && pkg.files.includes('dist'));
  const paths = Object.entries(pkg.exports).filter(([name]) => !name.includes('*')).flatMap(([, to]) => (typeof to === 'string' ? [to] : Object.values(to)));
  for (const path of [...paths, pkg.main, pkg.types]) {
    assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
    assert.ok(path === './package.json' || path.startsWith('./dist/'), path);
  }
});

test('nada de lo publicado importa archivos internos de youricons', () => {
  for (const file of ['icons', 'icons-render', 'image-editor-icons']) assert.doesNotMatch(read(`dist/core/utils/${file}.js`), /youricons\/dist/);
});

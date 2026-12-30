// Cómo los usan React, Vue, Angular y Svelte: propiedades en cualquier orden, valores antes que las opciones, setters
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './setup.js';

await import('../dist/core/index.js');
const tick = () => new Promise((r) => setTimeout(r, 0));

test('slider: value antes que max (React y Svelte ponen las props en orden)', () => {
  const s = mount('<fs-slider></fs-slider>');
  s.value = [200, 700];
  s.max = 1000;
  assert.deepEqual(s.value, [200, 700]);
  const t = mount('<fs-slider></fs-slider>');
  t.max = 1000;
  t.value = [200, 700];
  assert.deepEqual(t.value, [200, 700]);
  const u = mount('<fs-slider></fs-slider>');
  u.value = 500; u.max = 800;
  assert.equal(u.value, 500);
});

test('slider: value="200,700" sin range, en cualquier orden', () => {
  const a = mount('<fs-slider></fs-slider>');
  a.value = '200,700'; a.max = '1000';
  assert.deepEqual(a.value, [200, 700]);
  const b = mount('<fs-slider></fs-slider>');
  b.setAttribute('value', '200,700'); b.setAttribute('max', '1000');
  assert.deepEqual(b.value, [200, 700]);
  const c = mount('<fs-slider></fs-slider>');
  c.setAttribute('max', '1000'); c.setAttribute('value', '200,700');
  assert.deepEqual(c.value, [200, 700]);
  const d = mount('<fs-slider value="200,700" max="1000"></fs-slider>');
  assert.deepEqual(d.value, [200, 700]);
});

test('select: value puesto antes de que existan las opciones (Angular [value] + @for)', async () => {
  const s = mount('<fs-select label="Ciudad"></fs-select>');
  s.value = 'b';
  assert.equal(s.value, '', 'aún no hay opción b');
  for (const v of ['a', 'b', 'c']) {
    const o = document.createElement('fs-option');
    o.setAttribute('value', v); o.textContent = v.toUpperCase();
    s.append(o);
  }
  await tick();
  assert.equal(s.value, 'b');
  assert.equal(s.selectedOptions[0]?.value, 'b');
  // Y una vez aplicado, quitar la opción la deja sin elegir como antes
  const m = mount('<fs-select multiple></fs-select>');
  m.value = ['x', 'y'];
  m.options = [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }, { value: 'z', label: 'Z' }];
  assert.deepEqual(m.value, ['x', 'y']);
});

test('campos de función y listas son propiedades con setter (Svelte solo asigna si hay setter)', () => {
  const has = (tag, prop) => {
    const C = customElements.get(tag);
    for (let p = C.prototype; p && p !== HTMLElement.prototype; p = Object.getPrototypeOf(p)) {
      const d = Object.getOwnPropertyDescriptor(p, prop);
      if (d) return !!d.set;
    }
    return false;
  };
  const list = {
    'fs-table': ['keyExtractor', 'rowStyle'],
    'fs-async-list': ['renderItem', 'renderSkeleton', 'renderError', 'filterItems', 'keyExtractor', 'params'],
    'fs-image-editor': ['filters', 'colors', 'lineWidths', 'fonts'],
    'fs-rich-text-editor': ['textColors', 'highlightColors', 'imagePick'],
    'fs-menu-item': ['onPress'],
  };
  for (const [tag, props] of Object.entries(list)) for (const p of props) assert.ok(has(tag, p), `${tag}.${p}`);
  const e = mount('<fs-image-editor></fs-image-editor>');
  assert.ok(Array.isArray(e.colors) && e.colors.length > 0, 'mantiene su valor por defecto');
  e.colors = ['#000'];
  assert.deepEqual(e.colors, ['#000']);
  const t = mount('<fs-table></fs-table>');
  assert.equal(t.keyExtractor, null);
  const fn = (r) => r.id; t.keyExtractor = fn; assert.equal(t.keyExtractor, fn);
});

test('Angular va compilado: ng serve no compila los .ts de node_modules', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const folder = new URL('../dist/frameworks/angular/', import.meta.url), files = readdirSync(folder);
  assert.deepEqual(files.filter((name) => name.endsWith('.ts') && !name.endsWith('.d.ts')), []);
  assert.match(readFileSync(new URL('button.js', folder), 'utf8'), /ɵɵngDeclareComponent\(/);
  assert.match(readFileSync(new URL('button.d.ts', folder), 'utf8'), /ɵɵComponentDeclaration<Button, "fs-button"/);
  const { exports } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  for (const path of Object.values(exports['./angular'])) assert.ok(readFileSync(new URL(`../${path}`, import.meta.url)));
});

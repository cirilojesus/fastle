import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { mount, $ } from './setup.js';

const fastle = await import('../dist/core/index.js');

test('registra todos los componentes', () => {
  const tags = ['fs-button', 'fs-input', 'fs-checkbox', 'fs-switch', 'fs-spinner', 'fs-badge', 'fs-card', 'fs-label',
    'fs-select', 'fs-option', 'fs-radio', 'fs-radio-group', 'fs-slider', 'fs-search-input', 'fs-date-picker', 'fs-form',
    'fs-hold-button', 'fs-slide-button', 'fs-modal', 'fs-alert', 'fs-menu', 'fs-menu-item', 'fs-menu-divider', 'fs-menu-group',
    'fs-tooltip', 'fs-collapse', 'fs-accordion', 'fs-accordion-item', 'fs-carousel', 'fs-stagger', 'fs-skeleton', 'fs-progress',
    'fs-breadcrumbs', 'fs-breadcrumb-item', 'fs-read-more', 'fs-table', 'fs-filter', 'fs-filter-chips', 'fs-async-list', 'fs-chart',
    'fs-image-viewer', 'fs-image-editor', 'fs-pdf-viewer', 'fs-rich-text-editor'];
  for (const tag of tags) {
    assert.ok(customElements.get(tag), tag);
  }
});

test('el tema: los colores están en fastle-ui/variables.css', () => {
  const css = readFileSync(new URL('../dist/variables.css', import.meta.url), 'utf8').toLowerCase();
  assert.match(css, /--fs-primary-100:\s*#4f46e5/);
  assert.match(css, /--fs-secondary-100:\s*#ec4899/);
  assert.match(css, /--fs-shadow-3:/);
});

test('setTheme y getTheme', () => {
  fastle.setTheme('dark');
  assert.equal(document.documentElement.dataset.theme, 'dark');
  assert.equal(fastle.getTheme(), 'dark');
  assert.equal(fastle.isDark(), true);
  fastle.toggleTheme();
  assert.equal(fastle.getTheme(), 'light');
});

test('setColors calcula los tonos y {} vuelve a los originales', () => {
  const style = document.documentElement.style;
  fastle.setColors({ primary: '#0EA5E9', background: '#fafafa', 'success.100': '#00aa00' });
  assert.equal(style.getPropertyValue('--fs-primary-100'), '#0EA5E9');
  assert.match(style.getPropertyValue('--fs-primary-50'), /#0EA5E9/);
  assert.match(style.getPropertyValue('--fs-primary-200'), /#0EA5E9/);
  assert.equal(style.getPropertyValue('--fs-background'), '#fafafa');
  assert.equal(style.getPropertyValue('--fs-success-100'), '#00aa00');
  fastle.setColors({});
  assert.equal(style.getPropertyValue('--fs-primary-100'), '');
  assert.equal(style.getPropertyValue('--fs-background'), '');
});

test('fs-button: variante, colorScheme e icono', () => {
  const b = mount('<fs-button color-scheme="danger" icon="trash">Borrar</fs-button>');
  const inner = $(b, 'button');
  assert.equal(inner.style.getPropertyValue('--c-100'), 'var(--fs-danger-100)');
  const icon = $(b, 'fs-glyph');
  assert.equal(icon.getAttribute('name'), 'trash');
  assert.equal(icon.getAttribute('size'), '16');
  b.setAttribute('size', 'xl');
  assert.equal($(b, 'fs-glyph').getAttribute('size'), '20');
  b.removeAttribute('icon');
  assert.equal($(b, 'fs-glyph'), null);
});

test('fs-button desactivado o cargando no lanza click', () => {
  const b = mount('<fs-button disabled>x</fs-button>');
  let clicks = 0;
  b.addEventListener('click', () => clicks++);
  b.click();
  assert.equal(clicks, 0);
  b.disabled = false;
  b.click();
  assert.equal(clicks, 1);
  b.loading = true;
  assert.ok(b.hasAttribute('loading'));
  b.click();
  assert.equal(clicks, 1);
  assert.equal($(b, 'button').getAttribute('aria-busy'), 'true');
});

test('fs-button pasa el ARIA al <button> de dentro', () => {
  const b = mount('<fs-button aria-label="Cerrar" aria-expanded="false" icon="x"></fs-button>');
  assert.equal($(b, 'button').getAttribute('aria-label'), 'Cerrar');
  b.setAttribute('aria-expanded', 'true');
  assert.equal($(b, 'button').getAttribute('aria-expanded'), 'true');
  b.removeAttribute('aria-label');
  assert.equal($(b, 'button').hasAttribute('aria-label'), false);
});

test('fs-button loading-text cambia el contenido', () => {
  const b = mount('<fs-button loading loading-text="Guardando…">Guardar</fs-button>');
  assert.ok($(b, 'button').classList.contains('btn-busy-text'));
  assert.equal($(b, '.lt').textContent, 'Guardando…');
});

test('fs-input: atributos, etiqueta, ayuda y error', () => {
  const i = mount('<fs-input label="Correo" type="email" placeholder="tu@correo" required helper="Ayuda"></fs-input>');
  const input = $(i, 'input');
  assert.equal(input.type, 'email');
  assert.equal(input.placeholder, 'tu@correo');
  assert.ok(input.required);
  assert.match($(i, 'label').textContent, /Correo\*/);
  assert.equal($(i, '.field-msg').textContent, 'Ayuda');
  i.setAttribute('error', 'Correo no válido');
  assert.equal($(i, '.field-msg').textContent, 'Correo no válido');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
});

test('fs-input: value por atributo y por propiedad', () => {
  const i = mount('<fs-input value="hola"></fs-input>');
  assert.equal(i.value, 'hola');
  i.value = 'adiós';
  assert.equal($(i, 'input').value, 'adiós');
  // Una vez escrito, el atributo ya no lo pisa (como un <input>)
  i.setAttribute('value', 'otro');
  assert.equal(i.value, 'adiós');
});

test('fs-input: change sale del shadow DOM', () => {
  const i = mount('<fs-input></fs-input>');
  let changes = 0;
  document.body.addEventListener('change', () => changes++);
  $(i, 'input').dispatchEvent(new Event('change'));
  assert.equal(changes, 1);
});

test('fs-checkbox y fs-switch: checked, change y accesibilidad', () => {
  const c = mount('<fs-checkbox>Acepto</fs-checkbox>');
  let changes = 0;
  c.addEventListener('change', () => changes++);
  c.toggle();
  assert.equal(c.checked, true);
  assert.ok(c.hasAttribute('checked'));
  assert.equal(changes, 1);
  c.checked = false;
  assert.equal($(c, 'input').checked, false);

  const s = mount('<fs-switch checked>Avisos</fs-switch>');
  assert.equal($(s, 'input').getAttribute('role'), 'switch');
  assert.equal($(s, 'input').getAttribute('aria-checked'), 'true');
  s.toggle();
  assert.equal(s.checked, false);
  assert.equal($(s, 'input').getAttribute('aria-checked'), 'false');
});

test('fs-spinner: tamaño y texto accesible en el idioma de la página', () => {
  const sp = mount('<fs-spinner size="lg"></fs-spinner>');
  const el = $(sp, '[role="status"]');
  assert.ok(el.classList.contains('spinner-lg'));
  assert.equal(el.getAttribute('aria-label'), 'Cargando');
  sp.setAttribute('size', '50');
  assert.equal(el.style.getPropertyValue('--spinner-size'), '50px');
  sp.setAttribute('size', 'small');
  assert.equal(el.style.getPropertyValue('--spinner-size'), '20px');
});

test('showSpinner: pantalla completa, varias cargas a la vez, progreso y tiempo mínimo', async () => {
  const { showSpinner, hideSpinner, isSpinnerVisible, withSpinner } = await import('../dist/core/spinner.js');
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const a = showSpinner('Guardando…');
  const b = showSpinner({ message: 'Subiendo', progress: 0.42, minDuration: 0 });
  const d = document.querySelector('dialog.spinner-overlay');
  assert.ok(d && d.open, 'en un <dialog> modal (capa superior)');
  assert.equal(isSpinnerVisible(), true);
  assert.equal(d.querySelector('.spinner-overlay-text').textContent, 'Subiendo', 'muestra la última');
  assert.equal(d.querySelector('.spinner-overlay-percent').textContent, '42 %');
  b.hide();
  assert.equal(d.querySelector('.spinner-overlay-text').textContent, 'Guardando…', 'la otra sigue');
  a.update({ message: 'Casi…' });
  assert.equal(d.querySelector('.spinner-overlay-text').textContent, 'Casi…');
  a.hide();
  assert.equal(isSpinnerVisible(), true, 'se queda el tiempo mínimo');
  await wait(350);
  assert.equal(isSpinnerVisible(), false);
  const r = await withSpinner(Promise.resolve(7), { variant: 'plain', minDuration: 0 });
  assert.equal(r, 7);
  assert.ok(d.classList.contains('spinner-overlay-plain'));
  hideSpinner();
});

test('fs-badge y fs-card se pintan', () => {
  const b = mount('<fs-badge color-scheme="success">Pagado</fs-badge>');
  assert.equal($(b, '.badge').style.getPropertyValue('--c-100'), 'var(--fs-success-100)');
  const card = mount('<fs-card><span slot="header">Título</span>Cuerpo</fs-card>');
  assert.ok($(card, '.card-body'));
});

test('propiedades asignadas antes de registrar el elemento no se pierden', async () => {
  const el = document.createElement('fs-later');
  el.disabled = true;
  const { FsButton } = fastle;
  customElements.define('fs-later', class extends FsButton {});
  customElements.upgrade(el);
  document.body.append(el);
  assert.equal(el.hasAttribute('disabled'), true);
});

test('fs-button: toggle alterna active, aria-pressed y lanza active-change; active-variant cambia el aspecto', () => {
  const b = mount('<fs-button toggle variant="outline" active-variant="solid">Me gusta</fs-button>');
  const inner = b.shadowRoot.querySelector('button');
  const seen = [];
  b.addEventListener('active-change', (e) => seen.push(e.detail.active));
  assert.ok(inner.classList.contains('btn-outline'));
  b.click();
  assert.equal(b.active, true);
  assert.equal(inner.getAttribute('aria-pressed'), 'true');
  assert.ok(!inner.classList.contains('btn-outline'), 'activo usa active-variant (solid)');
  b.click();
  assert.deepEqual(seen, [true, false]);
  assert.equal(inner.getAttribute('aria-pressed'), 'false');
});

test('fs-button: feedback se muestra tras el clic y se quita solo; run() carga y muestra feedback', async () => {
  const b = mount('<fs-button feedback="¡Copiado!" feedback-duration="20">Copiar</fs-button>');
  const inner = b.shadowRoot.querySelector('button');
  b.click();
  await Promise.resolve();
  assert.ok(inner.classList.contains('btn-feedback'));
  assert.equal(b.shadowRoot.querySelector('.fbt').textContent, '¡Copiado!');
  await new Promise((r) => setTimeout(r, 40));
  assert.ok(!inner.classList.contains('btn-feedback'));
  let resolve; const p = new Promise((r) => (resolve = r));
  const done = b.run(p);
  assert.equal(b.isLoading(), true);
  resolve(7);
  assert.equal(await done, 7);
  assert.equal(b.loading, false);
  assert.ok(inner.classList.contains('btn-feedback'));
});

test('fs-button: variant link y unstyled no llevan anillo de foco', () => {
  const b = mount('<fs-button variant="link">Ver más</fs-button>');
  const css = readFileSync(new URL('../dist/fastle.css', import.meta.url), 'utf8');
  assert.match(css, /\.btn\.btn-link:focus,\s*\.btn\.btn-unstyled:focus\{box-shadow:none\}/);
  assert.ok($(b, 'button').classList.contains('btn-link'));
});

test('fs-input: contraseña con botón para verla (isPassword de easynat)', () => {
  const i = mount('<fs-input type="password" value="secreto"></fs-input>');
  const btn = $(i, '.input-toggle');
  assert.equal(btn.hidden, false);
  assert.equal($(i, 'input').type, 'password');
  assert.equal(btn.getAttribute('aria-pressed'), 'false');
  btn.click();
  assert.equal($(i, 'input').type, 'text');
  assert.equal(btn.getAttribute('aria-pressed'), 'true');
  assert.equal(i.value, 'secreto');
  i.setAttribute('type', 'email');
  assert.equal($(i, '.input-toggle').hidden, true);
  assert.equal($(i, 'input').type, 'email');
});

test('fs-input: multiline usa un <textarea> y conserva el valor', () => {
  const i = mount('<fs-input value="hola" label="Notas"></fs-input>');
  i.value = 'línea 1';
  i.setAttribute('multiline', '');
  const ta = $(i, 'textarea');
  assert.ok(ta);
  assert.equal($(i, 'input'), null);
  assert.equal(ta.value, 'línea 1');
  assert.equal(ta.getAttribute('rows'), '3');
  assert.equal($(i, 'label').getAttribute('for'), ta.id);
  ta.value = 'a\nb';
  ta.dispatchEvent(new Event('input'));
  assert.equal(i.value, 'a\nb');
  i.removeAttribute('multiline');
  assert.equal($(i, 'input').value, 'a\nb'.replace('\n', ''), 'un <input> no admite saltos de línea');
});

test('fs-input: etiqueta flotante sube con valor', () => {
  const i = mount('<fs-input label="Nombre" float icon="user"></fs-input>');
  const field = $(i, '.field');
  assert.equal(field.classList.contains('field-raised'), false);
  assert.equal(field.classList.contains('field-has-start'), true);
  i.value = 'Ana';
  assert.equal(field.classList.contains('field-raised'), true);
  i.value = '';
  assert.equal(field.classList.contains('field-raised'), false);
});

test('breakpoints: valores, media queries, el actual en <html data-fs-bp>', async () => {
  const f = await import('../dist/core/index.js');
  assert.deepEqual(Object.keys(f.BREAKPOINTS), ['xs', 'sm', 'md', 'lg', 'xl', 'xxl']);
  assert.equal(f.mediaQuery('md'), '(min-width: 768px)');
  assert.equal(f.mediaQuery('md', 'down'), '(max-width: 991.98px)');
  assert.equal(f.mediaQuery('sm', 'only'), '(min-width: 576px) and (max-width: 767.98px)');
  assert.equal(f.mediaQuery('xxl', 'down'), '(min-width: 0px)');
  f.watchBreakpoints();
  const bp = f.getBreakpoint();
  assert.ok(bp in f.BREAKPOINTS);
  assert.equal(document.documentElement.getAttribute('data-fs-bp'), bp);
  assert.equal(f.isBreakpoint('xs'), true);
  const off = f.onBreakpointChange(() => {});
  assert.equal(typeof off, 'function');
  off();
});

/** Espera a que se cumpla (los iconos y sus estilos se descargan) */
async function until(done) {
  for (let i = 0; i < 100 && !done(); i++) await new Promise((r) => setTimeout(r, 20));
  assert.ok(done(), String(done));
}

test('iconos: los de los componentes vienen dentro y los demás se descargan por su nombre', async () => {
  const sel = mount('<fs-select label="x"><fs-option value="a">A</fs-option></fs-select>');
  assert.match($(sel, 'svg[data-yi="chevron-down"]').innerHTML, /<path/);
  assert.match(fastle.iconHtml('calendar', 16), /^<fs-glyph[^>]*><svg/);
  const b = mount('<fs-button icon="heart">Me gusta</fs-button>');
  await until(() => $(b, 'fs-glyph[name="heart"] svg')?.childElementCount);
  assert.equal(await fastle.loadIcon('anchor'), true);
  assert.equal(await fastle.loadIcon('x'), true);
});

test('iconos: setIconDefaults redibuja los que ya están y {} vuelve al normal', async () => {
  const sel = mount('<fs-select label="x"><fs-option value="a">A</fs-option></fs-select>');
  const now = () => $(sel, 'svg[data-yi="chevron-down"]').outerHTML;
  const before = now();
  fastle.setIconDefaults({ variant: 'pixel' });
  await until(() => now() !== before);
  fastle.setIconDefaults({});
  assert.equal(now(), before);
  const b = mount('<fs-button icon="heart">Me gusta</fs-button>');
  fastle.setIconDefaults({ variant: 'duotone' });
  assert.equal($(b, 'fs-glyph your-icon').getAttribute('variant'), 'duotone');
  fastle.setIconDefaults({});
  assert.equal($(b, 'fs-glyph your-icon').hasAttribute('variant'), false);
});

test('frameworks: ninguna propiedad choca con un atributo (open, min, max, step, duration…)', async () => {
  // open es propiedad booleana, como en <dialog>; para abrir con método, show()
  const m = mount('<fs-modal label="Hola"><p>x</p></fs-modal>');
  assert.equal(m.open, false);
  m.open = true;
  assert.equal(m.hasAttribute('open'), true);
  assert.equal(m.open, true);
  m.open = 'false';
  assert.equal(m.hasAttribute('open'), false, '"false" en texto cierra');
  m.show(); assert.equal(m.open, true); m.close();
  assert.equal(typeof m.show, 'function');
  for (const tag of ['fs-menu', 'fs-tooltip']) {
    const el = mount(`<${tag} label="x"><fs-button slot="trigger">t</fs-button></${tag}>`);
    el.open = true; assert.equal(el.hasAttribute('open'), true, tag);
    el.open = false; assert.equal(el.hasAttribute('open'), false, tag);
  }
  // Lo que antes era solo getter: React y Vue asignan la propiedad y no debe lanzar
  const s = mount('<fs-slider></fs-slider>');
  s.min = 10; s.max = '50'; s.step = 5;
  assert.equal(s.getAttribute('min'), '10'); assert.equal(s.max, 50); assert.equal(s.step, 5);
  s.min = null; assert.equal(s.hasAttribute('min'), false);
  const c = mount('<fs-carousel></fs-carousel>');
  c.loop = true; assert.equal(c.loop, true); c.loop = false; assert.equal(c.hasAttribute('loop'), false);
  const md = mount('<fs-modal></fs-modal>'); md.duration = 400; assert.equal(md.getAttribute('duration'), '400');
  // Propiedades complejas con texto: se guardan como el atributo
  const ch = mount('<fs-chart></fs-chart>');
  ch.data = '[3,5,8]'; assert.deepEqual(ch.data, [3, 5, 8]);
  ch.data = [1, 2]; assert.deepEqual(ch.data, [1, 2]);
  ch.animated = false; assert.equal(ch.getAttribute('animated'), 'false'); assert.equal(ch.animated, false);
  assert.equal(typeof ch.animate, 'function', 'el animate nativo sigue intacto');
  const sl = mount('<fs-slider></fs-slider>'); sl.marks = 'true'; assert.equal(sl.getAttribute('marks'), 'true');
  // Los métodos internos ya no se llaman como atributos
  const sel = mount('<fs-select></fs-select>'); assert.equal(sel.placement, undefined);
  const bc = mount('<fs-breadcrumbs></fs-breadcrumbs>'); assert.equal(bc.separator, undefined);
});

test('frameworks: lo asignado antes de registrar el elemento no se pierde (campos como renderItem)', async () => {
  const Base = customElements.get('fs-async-list');
  const el = document.createElement('fs-async-list-x');
  const render = (x) => `#${x}`;
  el.renderItem = render;
  el.keyExtractor = (x) => String(x);
  document.body.append(el);
  customElements.define('fs-async-list-x', class extends Base {});
  assert.equal(el.renderItem, render, 'renderItem sigue siendo el tuyo');
  assert.equal(typeof el.keyExtractor, 'function');
  const TBase = customElements.get('fs-rich-text-editor');
  const r = document.createElement('fs-rte-x');
  r.textColors = ['#000'];
  document.body.append(r);
  customElements.define('fs-rte-x', class extends TBase {});
  assert.deepEqual(r.textColors, ['#000']);
  el.remove(); r.remove();
});

test('iconos: todos los que usa Fastle por dentro vienen dentro', async () => {
  const { OWN_ICONS } = await import('../dist/core/utils/icons-own.js');
  const names = new Set();
  const dir = new URL('../src/', import.meta.url);
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.ts')) continue;
    const src = readFileSync(new URL(file, dir), 'utf8');
    for (const m of src.matchAll(/\b(?:iconSvg|iconHtml|iconNode)\('([a-z0-9-]+)'/g)) names.add(m[1]);
    if (file === 'date-picker.ts') for (const m of src.matchAll(/^const [A-Z_]+ = '([a-z][a-z0-9-]+)';$/gm)) names.add(m[1]);
  }
  assert.ok(names.size > 15, `encontrados ${names.size}`);
  assert.deepEqual([...names].filter((name) => !(name in OWN_ICONS)), []);
});

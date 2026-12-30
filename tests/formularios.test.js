import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mount, $ } from './setup.js';

// happy-dom no tiene ElementInternals: uno mínimo para probar el valor y la validez que cada control da al formulario
// (el envío real con FormData se prueba en Chrome)
if (typeof HTMLElement.prototype.attachInternals !== 'function') {
  HTMLElement.prototype.attachInternals = function () {
    const host = this;
    return {
      value: null, validity: { valid: true }, validationMessage: '',
      setFormValue(v) { this.value = v; },
      setValidity(flags = {}, msg = '') {
        const bad = Object.values(flags).some(Boolean);
        this.validity = { ...flags, valid: !bad };
        this.validationMessage = bad ? msg : '';
      },
      checkValidity() { return this.validity.valid; },
      reportValidity() { return this.validity.valid; },
      get form() { return host.closest('form'); },
    };
  };
}
/** Lo que el control manda al formulario: un texto, null, o las entradas de un FormData */
const formValue = (el) => {
  const v = el.internals.value;
  return v && typeof v === 'object' && typeof v.getAll === 'function' ? v.getAll(el.getAttribute('name')) : v;
};

await import('../dist/core/select.js');
await import('../dist/core/radio.js');
await import('../dist/core/slider.js');
await import('../dist/core/search-input.js');

const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, cancelable: true, ...opts }));
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const settle = () => tick(0);
const opts = (el) => [...el.shadowRoot.querySelectorAll('.options-opt')];

test('registra los componentes de formularios', async () => {
  for (const tag of ['fs-select', 'fs-option', 'fs-radio', 'fs-radio-group', 'fs-slider', 'fs-search-input']) {
    assert.ok(customElements.get(tag), tag);
  }
});

// ---------- fs-select ----------

test('fs-select: opciones de hijos y de la propiedad, valor inicial y placeholder', async () => {
  const s = mount(`<fs-select label="País" placeholder="Elige">
    <fs-option value="es">España</fs-option>
    <option value="mx" selected>México</option>
  </fs-select>`);
  await settle();
  assert.equal(s.value, 'mx');
  assert.equal($(s, '.field-value').textContent, 'México');
  s.options = [{ label: 'Chile', value: 'cl' }];
  assert.equal(s.selectedOptions[0].label, 'México');
  s.value = '';
  assert.equal($(s, '.field-value').textContent, 'Elige');
  assert.ok($(s, '.field-value').classList.contains('field-ph'));
  assert.equal($(s, '.field-label').textContent, 'País');
});

test('fs-select: teclado (abrir, moverse, elegir, Esc) y change', async () => {
  const s = mount(`<fs-select><fs-option value="a">Alfa</fs-option><fs-option value="b" disabled>Beta</fs-option><fs-option value="c">Gamma</fs-option></fs-select>`);
  await settle();
  const trigger = $(s, '.select-trigger');
  let detail = null;
  s.addEventListener('change', (e) => (detail = e.detail));
  key(trigger, 'ArrowDown');
  assert.equal(s.open, true);
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(opts(s).length, 3);
  key(trigger, 'ArrowDown'); // salta Beta (desactivada)
  assert.equal(trigger.getAttribute('aria-activedescendant'), opts(s)[2].id);
  key(trigger, 'Enter');
  assert.equal(s.value, 'c');
  assert.equal(s.open, false);
  assert.deepEqual(detail.value, 'c');
  assert.equal(detail.option.label, 'Gamma');
  key(trigger, 'Enter');
  assert.equal(s.open, true);
  key(trigger, 'Escape');
  assert.equal(s.open, false);
  // Letras: salta a la que empieza así
  key(trigger, 'a');
  assert.equal(s.value, 'a');
});

test('fs-select: búsqueda sin acentos y "Sin resultados"', async () => {
  const s = mount(`<fs-select searchable><fs-option value="mlg" description="Andalucía">Málaga</fs-option><fs-option value="mad">Madrid</fs-option></fs-select>`);
  await settle();
  s.show();
  const search = $(s, '.select-search input');
  search.value = 'mala';
  search.dispatchEvent(new Event('input'));
  assert.equal(opts(s).length, 1);
  search.value = 'andalu';
  search.dispatchEvent(new Event('input'));
  assert.equal(opts(s).length, 1);
  search.value = 'zzz';
  search.dispatchEvent(new Event('input'));
  assert.equal(opts(s).length, 0);
  assert.equal($(s, '.options-empty').textContent, 'Sin resultados');
  search.value = 'mad';
  search.dispatchEvent(new Event('input'));
  key(search, 'Enter');
  assert.equal(s.value, 'mad');
});

test('fs-select: grupos con <optgroup> y group', async () => {
  const s = mount(`<fs-select>
    <optgroup label="Europa"><option value="es">España</option></optgroup>
    <fs-option value="mx" group="América">México</fs-option>
    <fs-option value="fr" group="Europa">Francia</fs-option>
  </fs-select>`);
  await settle();
  s.show();
  const groups = [...s.shadowRoot.querySelectorAll('.options-group')].map((g) => g.textContent);
  assert.deepEqual(groups, ['Europa', 'América']);
  // Europa junta (España y Francia) antes que América
  assert.deepEqual(opts(s).map((o) => o.textContent), ['España', 'Francia', 'México']);
});

test('fs-select multiple: varias entradas en FormData, max-selected y limpiar', async () => {
  document.body.innerHTML = `<form><fs-select name="tags" multiple max-selected="2" clearable value="a">
    <fs-option value="a">A</fs-option><fs-option value="b">B</fs-option><fs-option value="c">C</fs-option></fs-select></form>`;
  await settle();
  const form = document.querySelector('form');
  const s = form.firstElementChild;
  assert.deepEqual(s.value, ['a']);
  s.show();
  opts(s)[1].click();
  assert.equal(s.open, true, 'con multiple no se cierra');
  assert.deepEqual(s.value, ['a', 'b']);
  assert.equal(opts(s)[2].getAttribute('aria-disabled'), 'true', 'max-selected');
  assert.deepEqual(formValue(s), ['a', 'b']);
  assert.match($(s, '.select-done').textContent, /\(2\)/);
  assert.equal($(s, '.field-value').textContent, 'A, B');
  s.clear();
  assert.deepEqual(s.value, []);
  assert.equal(formValue(s), null);
});

test('fs-select: required, reset y disabled', async () => {
  document.body.innerHTML = `<form><fs-select name="p" required><fs-option value="x" selected>X</fs-option><fs-option value="y">Y</fs-option></fs-select></form>`;
  await settle();
  const form = document.querySelector('form');
  const s = form.firstElementChild;
  assert.equal(s.checkValidity(), true);
  assert.equal(formValue(s), 'x');
  s.value = '';
  assert.equal(s.checkValidity(), false);
  assert.equal(s.validity.valueMissing, true);
  s.value = 'y';
  s.formResetCallback();
  assert.equal(s.value, 'x');
  s.disabled = true;
  assert.equal($(s, '.select-trigger').tabIndex, -1);
  s.show();
  assert.equal(s.open, false);
});

test('fs-select: los hijos que cambian se vuelven a leer', async () => {
  const s = mount(`<fs-select><fs-option value="a">A</fs-option></fs-select>`);
  await settle();
  const o = document.createElement('fs-option');
  o.setAttribute('value', 'b');
  o.textContent = 'B';
  s.append(o);
  await tick();
  s.value = 'b';
  assert.equal($(s, '.field-value').textContent, 'B');
});

// ---------- fs-radio-group ----------

test('fs-radio-group: valor, roving tabindex y flechas', async () => {
  const g = mount(`<fs-radio-group label="Plan" value="b">
    <fs-radio value="a">A</fs-radio><fs-radio value="b">B</fs-radio><fs-radio value="c" disabled>C</fs-radio><fs-radio value="d">D</fs-radio>
  </fs-radio-group>`);
  await settle();
  const [a, b, c, d] = g.querySelectorAll('fs-radio');
  assert.equal(g.getAttribute('role'), 'radiogroup');
  assert.equal(b.getAttribute('aria-checked'), 'true');
  assert.deepEqual([a.tabIndex, b.tabIndex, c.tabIndex, d.tabIndex], [-1, 0, -1, -1]);
  let changes = 0;
  g.addEventListener('change', () => changes++);
  key(b, 'ArrowDown'); // salta C (desactivado)
  assert.equal(g.value, 'd');
  assert.equal(d.checked, true);
  assert.equal(b.checked, false);
  assert.equal(d.tabIndex, 0);
  key(d, 'ArrowRight'); // da la vuelta
  assert.equal(g.value, 'a');
  key(a, 'ArrowUp');
  assert.equal(g.value, 'd');
  c.click();
  assert.equal(g.value, 'd', 'el desactivado no se elige');
  a.click();
  assert.equal(g.value, 'a');
  assert.equal(changes, 4);
});

test('fs-radio-group: formulario, required y reset', async () => {
  document.body.innerHTML = `<form><fs-radio-group name="envio" required>
    <fs-radio value="normal">Normal</fs-radio><fs-radio value="urgente">Urgente</fs-radio></fs-radio-group></form>`;
  await settle();
  const form = document.querySelector('form');
  const g = form.firstElementChild;
  assert.equal(g.checkValidity(), false);
  g.querySelectorAll('fs-radio')[1].click();
  assert.equal(g.checkValidity(), true);
  assert.equal(formValue(g), 'urgente');
  g.formResetCallback();
  assert.equal(g.value, '');
  assert.equal(g.querySelectorAll('fs-radio')[1].checked, false);
});

test('fs-radio-group: color y tamaño del grupo, y disabled', async () => {
  const g = mount(`<fs-radio-group color-scheme="success" size="lg"><fs-radio value="a">A</fs-radio><fs-radio value="b" size="sm">B</fs-radio></fs-radio-group>`);
  await settle();
  const [a, b] = g.querySelectorAll('fs-radio');
  assert.equal($(a, '.radio').style.getPropertyValue('--c-100'), 'var(--fs-success-100)');
  assert.ok($(a, '.radio').classList.contains('radio-lg'));
  assert.ok($(b, '.radio').classList.contains('radio-sm'));
  g.disabled = true;
  assert.equal(a.getAttribute('aria-disabled'), 'true');
  a.click();
  assert.equal(g.value, '');
});

test('fs-radio suelto se marca al pulsarlo', async () => {
  const r = mount('<fs-radio value="x" label="Equis"></fs-radio>');
  await settle();
  assert.equal($(r, '.radio-text').textContent, 'Equis');
  let changed = false;
  r.addEventListener('change', () => (changed = true));
  r.click();
  assert.equal(r.checked, true);
  assert.equal(changed, true);
});

// ---------- fs-slider ----------

test('fs-slider: valor, step y teclado', async () => {
  const s = mount('<fs-slider min="0" max="10" step="2" value="3" label="Volumen"></fs-slider>');
  await settle();
  assert.equal(s.value, 4, 'redondea al step');
  const thumb = $(s, '.t1');
  assert.equal(thumb.getAttribute('role'), 'slider');
  assert.equal(thumb.getAttribute('aria-valuenow'), '4');
  assert.equal(thumb.getAttribute('aria-label'), 'Volumen');
  const events = [];
  s.addEventListener('input', (e) => events.push(['input', e.detail.value]));
  s.addEventListener('change', (e) => events.push(['change', e.detail.value]));
  key(thumb, 'ArrowRight');
  assert.equal(s.value, 6);
  key(thumb, 'End');
  assert.equal(s.value, 10);
  key(thumb, 'ArrowRight'); // ya en el máximo: nada
  key(thumb, 'Home');
  assert.equal(s.value, 0);
  assert.deepEqual(events, [['input', 6], ['change', 6], ['input', 10], ['change', 10], ['input', 0], ['change', 0]]);
  assert.equal($(s, '.slider-fill').style.getPropertyValue('--b'), '0');
});

test('fs-slider: rango, distancia mínima y FormData con dos entradas', async () => {
  document.body.innerHTML = '<form><fs-slider name="precio" value="20,80" min-distance="10" show-label-value></fs-slider></form>';
  await settle();
  const form = document.querySelector('form');
  const s = form.firstElementChild;
  assert.deepEqual(s.value, [20, 80]);
  assert.equal($(s, '.t0').hidden, false);
  assert.deepEqual(formValue(s), ['20', '80']);
  const t0 = $(s, '.t0');
  key(t0, 'End'); // no pasa del otro menos la distancia
  assert.deepEqual(s.value, [70, 80]);
  assert.equal($(s, '.slider-lv').textContent, '70 – 80');
  s.value = [10, 30];
  assert.deepEqual(s.value, [10, 30]);
  s.formResetCallback();
  assert.deepEqual(s.value, [20, 80]);
});

test('fs-slider: marcas, min/max y formatValue', async () => {
  const s = mount('<fs-slider max="4" marks show-min-max value="2"></fs-slider>');
  await settle();
  assert.equal(s.shadowRoot.querySelectorAll('.slider-mark').length, 5);
  assert.equal(s.shadowRoot.querySelectorAll('.slider-mark.slider-in').length, 3);
  s.formatValue = (v) => `${v} €`;
  assert.equal($(s, '.slider-scale .slider-max').textContent, '4 €');
  assert.equal($(s, '.t1').getAttribute('aria-valuetext'), '2 €');
  s.setAttribute('marks', '0:Nada,4:Todo');
  assert.deepEqual([...s.shadowRoot.querySelectorAll('.slider-scale .slider-ml')].map((m) => m.textContent), ['Nada', 'Todo']);
});

test('fs-slider disabled no se mueve con el teclado', async () => {
  const s = mount('<fs-slider value="5" disabled></fs-slider>');
  await settle();
  key($(s, '.t1'), 'ArrowRight');
  assert.equal(s.value, 5);
  assert.equal($(s, '.t1').tabIndex, -1);
});

// ---------- fs-search-input ----------

const type = (el, text) => {
  const input = $(el, 'input');
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
};

test('fs-search-input: filtra sin acentos, elige con teclado y change', async () => {
  const s = mount('<fs-search-input label="Ciudad" clearable></fs-search-input>');
  await settle();
  s.data = [{ label: 'Málaga', value: 'mlg' }, { label: 'Madrid', value: 'mad' }, { label: 'Sevilla', value: 'sev' }];
  let detail = null;
  s.addEventListener('change', (e) => (detail = e.detail));
  $(s, 'input').dispatchEvent(new Event('focus'));
  type(s, 'mal');
  assert.equal(opts(s).length, 1);
  key($(s, 'input'), 'ArrowDown');
  key($(s, 'input'), 'Enter');
  assert.equal(s.value, 'mlg');
  assert.equal(detail.item.label, 'Málaga');
  assert.equal($(s, 'input').value, 'Málaga');
  assert.equal($(s, '.field-clear').hidden, false);
  // Escribir deja sin elegido
  type(s, 'Málag');
  assert.equal(s.value, '');
  type(s, 'zzz');
  assert.equal($(s, '.options-empty').textContent, 'Sin resultados');
  $(s, '.field-clear').click();
  assert.equal($(s, 'input').value, '');
});

test('fs-search-input: evento search con debounce', async () => {
  const s = mount('<fs-search-input debounce="20" remote></fs-search-input>');
  await settle();
  const texts = [];
  s.addEventListener('search', (e) => texts.push(e.detail.text));
  type(s, 'a');
  type(s, 'ab');
  type(s, 'abc');
  await tick(5);
  assert.deepEqual(texts, []);
  await tick(40);
  assert.deepEqual(texts, ['abc']);
  // remote: no filtra lo que llega del servidor
  s.data = ['uno', 'dos'];
  assert.equal(opts(s).length, 2);
});

test('fs-search-input multiple: etiquetas, Backspace, max-selected y FormData', async () => {
  document.body.innerHTML = `<form><fs-search-input name="t" multiple max-selected="2">
    <fs-option value="1">Uno</fs-option><fs-option value="2">Dos</fs-option><fs-option value="3">Tres</fs-option></fs-search-input></form>`;
  await settle();
  const form = document.querySelector('form');
  const s = form.firstElementChild;
  $(s, 'input').dispatchEvent(new Event('focus'));
  assert.equal(opts(s).length, 3);
  opts(s)[0].click();
  assert.deepEqual(s.value, ['1']);
  assert.equal(opts(s).length, 2, 'el elegido no se repite');
  opts(s)[0].click();
  assert.deepEqual(s.value, ['1', '2']);
  assert.equal(opts(s).length, 0, 'max-selected: sin lista');
  assert.deepEqual([...s.shadowRoot.querySelectorAll('.search-tag span')].map((t) => t.textContent), ['Uno', 'Dos']);
  assert.deepEqual(formValue(s), ['1', '2']);
  key($(s, 'input'), 'Backspace');
  assert.deepEqual(s.value, ['1']);
  s.shadowRoot.querySelector('.search-tag button').click();
  assert.deepEqual(s.value, []);
});

test('fs-search-input: label-key / value-key, value inicial, free-text, required y reset', async () => {
  document.body.innerHTML = '<form><fs-search-input name="u" label-key="nombre" value-key="id" required></fs-search-input></form>';
  await settle();
  const form = document.querySelector('form');
  const s = form.firstElementChild;
  s.data = [{ id: 7, nombre: 'Ana' }, { id: 9, nombre: 'Luis' }];
  assert.equal(s.checkValidity(), false);
  s.value = '9';
  assert.equal($(s, 'input').value, 'Luis');
  assert.equal(formValue(s), '9');
  assert.equal(s.checkValidity(), true);
  s.formResetCallback();
  assert.equal(s.value, '');
  assert.equal($(s, 'input').value, '');
  s.setAttribute('free-text', '');
  type(s, 'texto libre');
  assert.equal(formValue(s), 'texto libre');
});

test('fs-select y fs-search-input muestran el aviso del formulario y lo quitan al corregir', async () => {
  const s = mount('<fs-select required helper="Ayuda"><option value="a">A</option></fs-select>');
  await settle();
  s.dispatchEvent(new Event('invalid'));
  assert.equal($(s, '.field-msg').textContent, 'Este campo es obligatorio');
  assert.ok($(s, '.field').classList.contains('field-invalid'));
  s.show();
  opts(s)[0].click();
  assert.equal($(s, '.field-msg').textContent, 'Ayuda');
  assert.ok(!$(s, '.field').classList.contains('field-invalid'));

  const si = mount('<fs-search-input required><fs-option value="x">Equis</fs-option></fs-search-input>');
  await settle();
  si.dispatchEvent(new Event('invalid'));
  assert.equal($(si, '.field-msg').textContent, 'Este campo es obligatorio');
  si.value = 'x';
  assert.equal($(si, '.field-msg').textContent, '');
});

test('fs-select y fs-search-input: etiqueta flotante (float) sube al abrir, con valor o con texto', async () => {
  const s = mount(`<fs-select label="País" float><fs-option value="es">España</fs-option></fs-select>`);
  await settle();
  const field = $(s, '.field');
  assert.equal(field.classList.contains('field-raised'), false);
  s.show();
  assert.equal(field.classList.contains('field-raised'), true);
  s.close();
  assert.equal(field.classList.contains('field-raised'), false);
  s.value = 'es';
  assert.equal(field.classList.contains('field-raised'), true);

  const q = mount(`<fs-search-input label="Ciudad" float><fs-option value="mad">Madrid</fs-option></fs-search-input>`);
  await settle();
  const qf = $(q, '.field');
  assert.equal(qf.classList.contains('field-has-start'), true, 'la lupa');
  assert.equal(qf.classList.contains('field-raised'), false);
  const input = $(q, 'input');
  input.value = 'ma';
  input.dispatchEvent(new Event('input'));
  assert.equal(qf.classList.contains('field-raised'), true);
});

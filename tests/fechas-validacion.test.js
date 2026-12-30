import { mount, $ } from './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// happy-dom no trae ElementInternals: uno mínimo para probar el valor y la validez de los componentes de formulario
class FakeInternals {
  constructor(el) { this.el = el; this.value = null; this.validity = { valid: true }; this.validationMessage = ''; }
  setFormValue(v) { this.value = v; }
  setValidity(flags = {}, msg = '') {
    const bad = Object.values(flags).some(Boolean);
    this.validity = { valid: !bad, ...flags };
    this.validationMessage = bad ? msg : '';
  }
  checkValidity() { if (!this.validity.valid) { this.el.dispatchEvent(new Event('invalid')); return false; } return true; }
  reportValidity() { return this.checkValidity(); }
  get form() { return this.el.closest('form'); }
}
HTMLElement.prototype.attachInternals = function () { return new FakeInternals(this); };

const du = await import('../dist/core/utils/date-utils.js');
const { FsDatePicker } = await import('../dist/core/date-picker.js');
const forms = await import('../dist/core/form.js');
const { validateValue, parseRules, ruleMessage, setValidationMessages, formatBytes, FsForm, MESSAGES } = forms;
await import('../dist/core/input.js');
await import('../dist/core/checkbox.js');

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const key = (k, opts = {}) => new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, ...opts });

/* ================= date-utils ================= */

test('date-utils: lee los formatos de cada tipo (fecha local, no UTC)', () => {
  const d = du.parseDateValue('2026-03-15');
  assert.equal(d.getFullYear(), 2026); assert.equal(d.getMonth(), 2); assert.equal(d.getDate(), 15); assert.equal(d.getHours(), 0);
  const dt = du.parseDateValue('2026-03-15T09:30');
  assert.equal(dt.getHours(), 9); assert.equal(dt.getMinutes(), 30);
  assert.equal(du.parseDateValue('14:05', 'time').getHours(), 14);
  assert.equal(du.parseDateValue('2026-11', 'month-year').getMonth(), 10);
  assert.equal(du.parseDateValue('03', 'month').getMonth(), 2);
  assert.equal(du.parseDateValue('0', 'weekday').getDay(), 0);
  assert.equal(du.parseDateValue('2030', 'year').getFullYear(), 2030);
  assert.equal(du.parseDateValue({ year: 2026, month: 0, day: 2 }).getDate(), 2);
  assert.equal(du.parseDateValue('2026-02-30'), null, 'día imposible');
  assert.equal(du.parseDateValue('hola'), null);
  assert.equal(du.parseDateValue(''), null);
});

test('date-utils: el valor de cada tipo en el formato de los inputs nativos', () => {
  const d = new Date(2026, 2, 5, 8, 7);
  assert.equal(du.toValueString('calendar', d), '2026-03-05');
  assert.equal(du.toValueString('datetime', d), '2026-03-05T08:07');
  assert.equal(du.toValueString('time', d), '08:07');
  assert.equal(du.toValueString('month-year', d), '2026-03');
  assert.equal(du.toValueString('month', d), '03');
  assert.equal(du.toValueString('year', d), '2026');
  assert.equal(du.toValueString('weekday', d), String(d.getDay()));
  assert.equal(du.rangeToString({ start: new Date(2026, 0, 1), end: new Date(2026, 0, 9) }), '2026-01-01/2026-01-09');
});

test('date-utils: rangos (ordena, y elegir días como easynat)', () => {
  const r = du.parseRangeValue('2026-05-10/2026-05-01');
  assert.equal(iso(r.start), '2026-05-01'); assert.equal(iso(r.end), '2026-05-10');
  let s = du.pickRange({ start: null, end: null }, new Date(2026, 0, 10));
  s = du.pickRange(s, new Date(2026, 0, 5));
  assert.deepEqual([iso(s.start), iso(s.end)], ['2026-01-05', '2026-01-10']);
  s = du.pickRange(s, new Date(2026, 0, 9)); // más cerca del fin
  assert.deepEqual([iso(s.start), iso(s.end)], ['2026-01-05', '2026-01-09']);
  s = du.pickRange(s, new Date(2026, 0, 1)); // por fuera
  assert.equal(iso(s.start), '2026-01-01');
});

test('date-utils: matriz del mes, semana en lunes para español, sumar meses', () => {
  assert.equal(du.firstDayOf('es'), 1);
  assert.equal(du.firstDayOf('es-MX'), 1);
  assert.equal(du.firstDayOf('en-US'), 0);
  // marzo 2026 empieza en domingo: con lunes primero, 6 huecos delante
  const rows = du.monthMatrix(2026, 2, 1);
  assert.deepEqual(rows[0].slice(0, 7), [null, null, null, null, null, null, 1]);
  assert.equal(rows.flat().filter(Boolean).length, 31);
  assert.equal(du.monthMatrix(2026, 2, 0)[0][0], 1);
  assert.equal(iso(du.addMonths(new Date(2026, 0, 31), 1)), '2026-02-28');
});

test('date-utils: fechas deshabilitadas (lista, patrones y función)', () => {
  const b = du.blocker(['2026-12-25', { weekday: 0 }, { hour: 13 }]);
  assert.equal(b(du.dayFields(2026, 11, 25), 'day'), true);
  assert.equal(b(du.dayFields(2026, 11, 27), 'day'), true, 'domingo');
  assert.equal(b(du.dayFields(2026, 11, 28), 'day'), false);
  assert.equal(b({ hour: 13 }, 'hour'), true);
  assert.equal(b(du.dayFields(2026, 11, 28), 'day'), false, '{hour} no bloquea días enteros');
  const fn = du.blocker((d, unit) => unit === 'day' && d.getDate() === 1);
  assert.equal(fn(du.dayFields(2026, 3, 1), 'day'), true);
});

test('date-utils: formato y placeholder según el idioma', () => {
  assert.equal(du.formatDate(new Date(2026, 2, 15), { locale: 'es' }), '15/03/2026');
  assert.equal(du.formatDate(new Date(2026, 2, 15), { locale: 'es', separate: '-' }), '15-03-2026');
  assert.equal(du.formatDate(new Date(2026, 2, 15, 9, 5), { locale: 'es', config: du.typeFormat('time') }), '09:05');
  assert.equal(du.datePlaceholder('calendar', 'es'), 'dd/mm/aaaa');
  assert.equal(du.datePlaceholder('calendar', 'en-US'), 'mm/dd/yyyy');
});

/* ================= fs-date-picker ================= */

test('fs-date-picker: registra, valor inicial, texto y valor de formulario', () => {
  const dp = mount('<fs-date-picker label="Fecha" name="f" value="2026-03-15"></fs-date-picker>');
  assert.ok(dp instanceof FsDatePicker);
  assert.equal(dp.value, '2026-03-15');
  assert.equal(dp.valueAsDate.getDate(), 15);
  assert.equal($(dp, '.date-text').textContent, '15/03/2026');
  assert.equal($(dp, 'label').textContent, 'Fecha');
  assert.equal(dp.details.month, 2);
  assert.equal(dp.details.format, '15/03/2026');
});

test('fs-date-picker: placeholder y icono según el tipo', () => {
  const dp = mount('<fs-date-picker></fs-date-picker>');
  assert.equal($(dp, '.date-text').textContent, 'dd/mm/aaaa');
  assert.ok($(dp, '.field').classList.contains('date-empty'));
  dp.type = 'time';
  assert.equal($(dp, '.date-text').textContent, 'hh:mm');
  dp.setAttribute('icon', 'none');
  assert.equal($(dp, '.field-icon').childElementCount, 0);
});

test('fs-date-picker: valor de formulario ISO y reset (formResetCallback)', () => {
  const form = mount('<form><fs-date-picker name="entrega" value="2026-01-02"></fs-date-picker></form>');
  const dp = form.firstElementChild;
  assert.equal(dp.internals.value, '2026-01-02');
  dp.value = '2026-04-20';
  assert.equal(dp.internals.value, '2026-04-20');
  assert.equal(dp.form, form);
  dp.formResetCallback();
  assert.equal(dp.value, '2026-01-02');
  dp.value = '';
  assert.equal(dp.internals.value, null, 'vacío: no envía nada');
});

test('fs-date-picker: abrir, elegir un día con el teclado y aceptar', () => {
  const dp = mount('<fs-date-picker name="f" value="2026-03-15"></fs-date-picker>');
  let detail;
  dp.addEventListener('change', (e) => { detail = e.detail; });
  dp.show();
  assert.equal($(dp, '.date-trigger').getAttribute('aria-expanded'), 'true');
  const grid = $(dp, '[role="grid"]');
  assert.ok(grid);
  // Semana en lunes (página en español)
  assert.equal(grid.querySelector('th').getAttribute('abbr'), 'Lunes');
  let focused = $(dp, '[data-day="2026-03-15"]');
  assert.equal(focused.tabIndex, 0);
  assert.ok($(dp, '[data-day="2026-03-15"]').classList.contains('date-sel'));
  // Flecha derecha → 16, abajo → 23, PageDown → 23 de abril
  focused.dispatchEvent(key('ArrowRight'));
  $(dp, '[data-day="2026-03-16"]').dispatchEvent(key('ArrowDown'));
  $(dp, '[data-day="2026-03-23"]').dispatchEvent(key('PageDown'));
  const apr = $(dp, '[data-day="2026-04-23"]');
  assert.ok(apr, 'cambió de mes');
  assert.equal(apr.tabIndex, 0);
  assert.equal(dp.value, '2026-03-15', 'aún no confirma');
  apr.dispatchEvent(key('Enter'));
  assert.equal(dp.value, '2026-04-23');
  assert.equal(detail.day, 23);
  assert.equal(detail.month, 3);
  assert.equal($(dp, '.date-trigger').getAttribute('aria-expanded'), 'false');
});

test('fs-date-picker: Cancelar descarta, Escape cierra', () => {
  const dp = mount('<fs-date-picker value="2026-03-15"></fs-date-picker>');
  dp.show();
  $(dp, '[data-day="2026-03-20"]').click();
  assert.ok($(dp, '[data-day="2026-03-20"]').classList.contains('date-sel'));
  $(dp, '.cancel').click();
  assert.equal(dp.value, '2026-03-15');
  dp.show();
  $(dp, '[data-day="2026-03-15"]').dispatchEvent(key('Escape'));
  assert.equal(dp.expanded, false);
});

test('fs-date-picker: min / max deshabilitan días y no se navega fuera', () => {
  const dp = mount('<fs-date-picker value="2026-03-15" min="2026-03-10" max="2026-04-05"></fs-date-picker>');
  dp.show();
  assert.equal($(dp, '[data-day="2026-03-09"]').getAttribute('aria-disabled'), 'true');
  assert.equal($(dp, '[data-day="2026-03-10"]').getAttribute('aria-disabled'), null);
  $(dp, '[data-day="2026-03-09"]').click();
  assert.ok(!$(dp, '[data-day="2026-03-09"]').classList.contains('date-sel'));
  assert.equal($(dp, '[data-key="act:prev"]').getAttribute('aria-disabled'), 'true');
  $(dp, '[data-key="act:next"]').click();
  assert.equal($(dp, '[data-key="act:next"]').getAttribute('aria-disabled'), 'true');
  assert.equal($(dp, '[data-day="2026-04-06"]').getAttribute('aria-disabled'), 'true');
});

test('fs-date-picker: validación (required, fuera de límites, fecha bloqueada, error)', () => {
  const dp = mount('<fs-date-picker required min="2026-03-10"></fs-date-picker>');
  assert.equal(dp.checkValidity(), false);
  assert.equal(dp.validity.valueMissing, true);
  dp.value = '2026-03-01';
  assert.equal(dp.validity.rangeUnderflow, true);
  assert.match(dp.validationMessage, /10\/03\/2026 o posterior/);
  dp.value = '2026-03-12';
  assert.equal(dp.checkValidity(), true);
  dp.disabledDates = ['2026-03-12'];
  assert.equal(dp.validity.badInput, true);
  dp.disabledDates = null;
  dp.setAttribute('error', 'Del servidor');
  assert.equal(dp.validity.customError, true);
  assert.equal($(dp, '.field-msg').textContent, 'Del servidor');
});

test('fs-date-picker: disabled-dates (JSON) con patrón de domingos', () => {
  const dp = mount(`<fs-date-picker value="2026-03-15" disabled-dates='[{"weekday":0},"2026-03-18"]'></fs-date-picker>`);
  dp.show();
  assert.equal($(dp, '[data-day="2026-03-22"]').getAttribute('aria-disabled'), 'true', 'domingo');
  assert.equal($(dp, '[data-day="2026-03-18"]').getAttribute('aria-disabled'), 'true');
  assert.equal($(dp, '[data-day="2026-03-19"]').getAttribute('aria-disabled'), null);
});

test('fs-date-picker: date-range elige inicio y fin; Aceptar desactivado a medias', () => {
  const form = mount('<form><fs-date-picker type="date-range" name="viaje" value="2026-06-01"></fs-date-picker></form>');
  const dp = form.firstElementChild;
  dp.show();
  $(dp, '[data-day="2026-06-10"]').click();
  $(dp, '[data-day="2026-06-04"]').click();
  // Los dos elegidos: rango 01? No: con inicio 01 y sin fin, el 10 es el fin; el 04 mueve el extremo más cercano (inicio)
  assert.equal($(dp, '.done').hasAttribute('disabled'), false);
  $(dp, '.done').click();
  assert.equal(dp.value, '2026-06-04/2026-06-10');
  assert.equal(dp.internals.value, '2026-06-04/2026-06-10');
  assert.equal(iso(dp.start), '2026-06-04');
  assert.equal(dp.details.end.day, 10);
  assert.equal($(dp, '.date-text').textContent, '04/06/2026 - 10/06/2026');
  dp.value = '';
  dp.show();
  $(dp, '[data-day]').click(); // sin valor abre en el mes de hoy
  assert.equal($(dp, '.done').hasAttribute('disabled'), true, 'falta el fin');
  const cells = dp.shadowRoot.querySelectorAll('td.date-rng');
  assert.equal(cells.length, 0);
});

test('fs-date-picker: datetime ajusta la hora al mínimo; time con listas', () => {
  const dp = mount('<fs-date-picker type="datetime" min="2026-03-15T10:30" value="2026-03-16T08:00"></fs-date-picker>');
  dp.show();
  $(dp, '[data-day="2026-03-15"]').click();
  $(dp, '.done').click();
  assert.equal(dp.value, '2026-03-15T10:30');
  const t = mount('<fs-date-picker type="time" min="09:00" max="18:00"></fs-date-picker>');
  t.show();
  assert.equal($(t, '[data-h="8"]').getAttribute('aria-disabled'), 'true');
  $(t, '[data-h="14"]').click();
  $(t, '[data-m="45"]').click();
  $(t, '.done').click();
  assert.equal(t.value, '14:45');
  assert.equal($(t, '.date-text').textContent, '14:45');
});

test('fs-date-picker: month-year, year, month, weekday', () => {
  const my = mount('<fs-date-picker type="month-year" value="2026-03"></fs-date-picker>');
  my.show();
  $(my, '[data-month="10"]').click();
  $(my, '.done').click();
  assert.equal(my.value, '2026-11');
  const y = mount('<fs-date-picker type="year" value="2026"></fs-date-picker>');
  y.show();
  $(y, '[data-key="act:next-years"]').click();
  $(y, '[data-year="2030"]').click();
  $(y, '.done').click();
  assert.equal(y.value, '2030');
  const m = mount('<fs-date-picker type="month"></fs-date-picker>');
  m.show();
  $(m, '[data-month="0"]').click();
  $(m, '.done').click();
  assert.equal(m.value, '01');
  assert.equal($(m, '.date-text').textContent, 'enero');
  const w = mount('<fs-date-picker type="weekday"></fs-date-picker>');
  w.show();
  assert.equal($(w, '[data-w]').dataset.w, '1', 'empieza en lunes');
  $(w, '[data-w="5"]').click();
  $(w, '.done').click();
  assert.equal(w.value, '5');
  assert.equal($(w, '.date-text').textContent, 'viernes');
});

test('fs-date-picker: navegación por meses y años desde la cabecera', () => {
  const dp = mount('<fs-date-picker value="2026-03-15"></fs-date-picker>');
  dp.show();
  $(dp, '[data-key="act:years"]').click();
  $(dp, '[data-year="2027"]').click();
  $(dp, '[data-month="6"]').click();
  assert.ok($(dp, '[data-day="2027-07-15"]'), 'julio de 2027');
  assert.equal($(dp, '[data-day="2027-07-15"]').tabIndex, 0);
});

test('fs-date-picker: clearable limpia y lanza change con null', () => {
  const dp = mount('<fs-date-picker clearable value="2026-03-15"></fs-date-picker>');
  let got = 'x';
  dp.addEventListener('change', (e) => { got = e.detail; });
  dp.show();
  assert.equal($(dp, '.date-clear-all').hidden, false);
  $(dp, '.date-clear-all').click();
  assert.equal(dp.value, '');
  assert.equal(got, null);
});

/* ================= Reglas ================= */

test('reglas: los mensajes de easynat en español', () => {
  assert.equal(validateValue('', { required: true }), 'Campo requerido');
  assert.equal(validateValue(false, { required: true }), 'Campo requerido');
  assert.equal(validateValue('a@b', { email: true }), 'Correo inválido');
  assert.equal(validateValue('a@b.co', { email: true }), '');
  assert.equal(validateValue('1,5', { number: true }), '');
  assert.equal(validateValue('1.5', { integer: true }), 'Debe ser un número entero');
  assert.equal(validateValue('0', { positive: true }), 'Debe ser mayor que 0');
  assert.equal(validateValue('17', { min: 18 }), 'El valor mínimo es 18');
  assert.equal(validateValue('101', { max: 100 }), 'El valor máximo es 100');
  assert.equal(validateValue('ab', { minLength: 3 }), 'El mínimo es de 3 valores');
  assert.equal(validateValue('abcd', { maxLength: 3 }), 'El máximo es de 3 caracteres');
  assert.equal(validateValue('12-34', { phone: true }), 'Teléfono no válido');
  assert.equal(validateValue('+34 600 123 456', { phone: true }), '');
  assert.equal(validateValue('no url', { url: true }), 'URL no válida');
  assert.equal(validateValue('fastle.dev/docs', { url: true }), '');
  assert.equal(validateValue('José Ñu', { alpha: true }), '');
  assert.equal(validateValue('José1', { alpha: true }), 'Solo se permiten letras');
  assert.equal(validateValue('José 1', { alphanumeric: true }), '');
  assert.equal(validateValue('b', { sameAs: 'p' }, { p: 'a' }), 'Los valores no coinciden');
  assert.equal(validateValue(['a'], { minItems: 2 }), 'Elige al menos 2');
  assert.equal(validateValue(['a', 'b', 'c'], { maxItems: 2 }), 'Elige como máximo 2');
  assert.equal(validateValue({ name: 'a.exe', type: 'application/x-msdownload' }, { fileTypes: ['png', 'image/*'] }), 'Tipo de archivo no permitido (png, image/*)');
  assert.equal(validateValue({ name: 'a.jpg', type: 'image/jpeg', size: 10 }, { fileTypes: ['image/*'] }), '');
  assert.equal(validateValue({ name: 'a.png', size: 6 * 1048576 }, { maxFileSize: 5 * 1048576 }), 'El archivo es demasiado grande (máx. 5 MB)');
  assert.equal(validateValue('abc', { pattern: /^\d+$/ }), 'El valor no coincide con el formato esperado.');
  assert.equal(validateValue('', { email: true }), '', 'vacío y no obligatorio: válido');
  assert.equal(validateValue('x', { custom: (v) => v.otro === 1 && 'Mal' }, { otro: 1 }), 'Mal');
  assert.equal(validateValue('', { required: true, messages: { required: 'Pon tu nombre' } }), 'Pon tu nombre');
  assert.equal(validateValue('5', { min: 18, messages: { min: 'Mínimo {{min}} años' } }), 'Mínimo 18 años');
  assert.equal(formatBytes(1536), '2 KB');
});

test('reglas: en inglés con la página en inglés, y mensajes propios globales', () => {
  document.documentElement.lang = 'en';
  try {
    assert.equal(validateValue('', { required: true }), 'Required field');
    assert.equal(ruleMessage('minLength', { min: 4 }), 'Minimum length is 4');
  } finally { document.documentElement.lang = 'es'; }
  const before = MESSAGES.es.required;
  setValidationMessages({ required: 'Obligatorio' }, 'es');
  assert.equal(validateValue('', { required: true }), 'Obligatorio');
  setValidationMessages({ required: before }, 'es');
});

test('reglas: parseRules lee el atributo rules', () => {
  assert.deepEqual(parseRules('required|email|maxLength:80'), { required: true, email: true, maxLength: 80 });
  assert.deepEqual(parseRules('min-length:3|same-as:password'), { minLength: 3, sameAs: 'password' });
  const f = parseRules('fileTypes:png, jpg,image/*|maxFileSize:5MB');
  assert.deepEqual(f.fileTypes, ['png', 'jpg', 'image/*']);
  assert.equal(f.maxFileSize, 5 * 1048576);
  const p = parseRules('required|pattern:[A-Z]{3}|\\d{3}');
  assert.equal(p.required, true);
  assert.ok(p.pattern.test('ABC') && p.pattern.test('123') && !p.pattern.test('ABC1'));
});

/* ================= fs-form ================= */

const signup = () => mount(`
  <fs-form>
    <form>
      <fs-input name="email" label="Correo" rules="required|email"></fs-input>
      <fs-input name="password" type="password" rules="required|minLength:8"></fs-input>
      <fs-input name="password2" type="password" rules="required|sameAs:password"></fs-input>
      <input name="edad" type="number" min="18">
      <label><input type="checkbox" name="terminos" required> Acepto</label>
      <fs-checkbox name="avisos"></fs-checkbox>
      <input type="checkbox" name="temas" value="a"><input type="checkbox" name="temas" value="b">
      <fs-date-picker name="nacimiento" max="2026-01-01"></fs-date-picker>
      <button type="submit">Enviar</button>
    </form>
  </fs-form>`);

test('fs-form: valores de campos nativos y de Fastle', () => {
  const f = signup();
  assert.ok(f instanceof FsForm);
  assert.equal(f.formElement.noValidate, true);
  f.setValues({ email: 'a@b.co', edad: '20', terminos: true, avisos: true, temas: ['b'], nacimiento: '2000-05-04' });
  assert.deepEqual(f.values, {
    email: 'a@b.co', password: '', password2: '', edad: '20', terminos: true, avisos: true, temas: ['b'], nacimiento: '2000-05-04',
  });
  assert.equal(f.getValue('temas')[0], 'b');
  assert.equal(f.isDirty('email'), true);
  assert.equal(f.isDirty('password'), false);
  assert.deepEqual(Object.keys(f.getDirtyValues()).sort(), ['avisos', 'edad', 'email', 'nacimiento', 'temas', 'terminos']);
});

test('fs-form: enviar vacío muestra errores y lanza fs-invalid, no fs-submit', () => {
  const f = signup();
  let invalid, submitted = false;
  f.addEventListener('fs-invalid', (e) => { invalid = e.detail.errors; });
  f.addEventListener('fs-submit', () => { submitted = true; });
  f.querySelector('button').click();
  assert.equal(submitted, false);
  assert.equal(invalid.email, 'Campo requerido');
  assert.equal(invalid.terminos, 'Campo requerido');
  assert.equal(invalid.edad, undefined, 'vacío y no obligatorio');
  // Fastle: en el atributo error; nativos: mensaje debajo (tras su <label>)
  assert.equal(f.querySelector('[name="email"]').getAttribute('error'), 'Campo requerido');
  const msg = f.querySelector('[data-error-for="terminos"]');
  assert.equal(msg.textContent, 'Campo requerido');
  assert.equal(msg.previousElementSibling.localName, 'label');
  assert.equal(f.querySelector('[name="terminos"]').getAttribute('aria-invalid'), 'true');
  assert.ok(f.querySelector('[name="terminos"]').getAttribute('aria-describedby').includes(msg.id));
});

test('fs-form: reglas de HTML, sameAs, límites de fs-date-picker y envío válido', () => {
  const f = signup();
  let detail;
  f.addEventListener('fs-submit', (e) => { detail = e.detail; });
  f.setValues({ email: 'mal', password: '12345678', password2: '1234', edad: '16', terminos: true, nacimiento: '2026-06-01' });
  assert.equal(f.validate(), false);
  const e = f.errors;
  assert.equal(e.email, 'Correo inválido');
  assert.equal(e.password2, 'Los valores no coinciden');
  assert.equal(e.edad, 'El valor mínimo es 18', 'min de <input type=number>');
  assert.match(e.nacimiento, /01\/01\/2026 o anterior/, 'el límite lo sabe el propio fs-date-picker');
  f.setValues({ email: 'yo@fastle.dev', password2: '12345678', edad: '30', nacimiento: '1990-01-01' });
  f.querySelector('button').click();
  assert.deepEqual(f.errors, {});
  assert.equal(detail.values.email, 'yo@fastle.dev');
  assert.ok(detail.formData instanceof FormData);
  assert.equal(f.querySelector('[name="email"]').hasAttribute('error'), false);
});

test('fs-form: revalida al cambiar y quita el error mientras se escribe', () => {
  const f = signup();
  f.validate();
  const email = f.querySelector('[name="email"]');
  email.value = 'yo@fastle.dev';
  email.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  assert.equal(email.hasAttribute('error'), false, 'tenía error: se revalida con cada tecla');
  const pass2 = f.querySelector('[name="password2"]');
  f.setValue('password', 'abcdefgh');
  f.setValue('password2', 'abcdefgh');
  assert.equal(pass2.hasAttribute('error'), false);
  // Cambiar la contraseña revalida la confirmación (ya tocada)
  f.setValue('password', 'otraclave1');
  assert.equal(pass2.getAttribute('error'), 'Los valores no coinciden');
});

test('fs-form: propiedad rules, setErrors, clearErrors, disable, reset y watch', () => {
  const f = signup();
  f.rules = { edad: { required: true, integer: true, messages: { required: 'Pon tu edad' } } };
  assert.equal(f.validateField('edad'), 'Pon tu edad');
  f.addValidation('avisos', { required: true });
  assert.equal(f.validateField('avisos'), 'Campo requerido');
  f.removeValidation('avisos', ['required']);
  assert.equal(f.validateField('avisos'), '');
  f.setErrors({ email: 'Ese correo ya existe' });
  assert.equal(f.querySelector('[name="email"]').getAttribute('error'), 'Ese correo ya existe');
  f.clearErrors(['email']);
  assert.equal(f.querySelector('[name="email"]').hasAttribute('error'), false);
  f.disable('email');
  assert.equal(f.isDisabled('email'), true);
  assert.equal(f.validateField('email'), '', 'deshabilitado: no se valida');
  f.enable('email');
  const seen = [];
  const stop = f.watch((v) => seen.push(v.email), 'email');
  f.setValue('email', 'x@y.z', false);
  f.setValue('password', 'p', false);
  stop();
  f.setValue('email', 'otro@y.z', false);
  assert.deepEqual(seen, ['x@y.z']);
  assert.equal(f.isInvalid(), true);
});

test('fs-form: sin <form>, los botones submit envían; un error propio se respeta', () => {
  const f = mount(`<fs-form>
    <fs-input name="nombre" rules="required|alpha"></fs-input>
    <input name="codigo" rules="pattern:[A-Z]{3}\\d{3}" messages='{"pattern":"Formato AAA000"}'>
    <span data-error-for="codigo" id="aqui"></span>
    <fs-input name="fijo" error="Mío"></fs-input>
    <button type="submit">Enviar</button>
  </fs-form>`);
  assert.equal(f.formElement, null);
  let values;
  f.addEventListener('fs-submit', (e) => { values = e.detail.values; });
  f.setValues({ nombre: 'Ana', codigo: 'abc' });
  f.querySelector('button').click();
  assert.equal(values, undefined);
  assert.equal(f.querySelector('#aqui').textContent, 'Formato AAA000', 'en el elemento data-error-for');
  f.setValue('codigo', 'ABC123');
  f.clearErrors();
  assert.equal(f.querySelector('[name="fijo"]').getAttribute('error'), 'Mío', 'no quita un error que no puso fs-form');
  f.querySelector('[name="fijo"]').removeAttribute('error');
  f.querySelector('button').click();
  assert.deepEqual(values, { nombre: 'Ana', codigo: 'ABC123', fijo: '' });
});

test('fs-form: reset vuelve a los valores iniciales y quita errores', async () => {
  const f = mount('<fs-form><fs-input name="a" value="hola" rules="minLength:10"></fs-input></fs-form>');
  f.setValue('a', 'adios');
  assert.ok(f.errors.a);
  f.reset();
  assert.equal(f.getValue('a'), 'hola');
  assert.deepEqual(f.errors, {});
  f.reset({ a: 'nuevo' });
  assert.equal(f.getValue('a'), 'nuevo');
});

test('fs-form: nombres de FormGroupRef (setControlValue, validateControl, resetControl, hasControl) y submit con callbacks', () => {
  const f = signup();
  assert.equal(f.hasControl('email'), true);
  assert.equal(f.hasControl('nada'), false);
  f.setControlValue('email', 'mal');
  assert.equal(f.getErrors().email, 'Correo inválido');
  assert.equal(f.validateControl('email'), 'Correo inválido');
  f.resetControl('email');
  assert.equal(f.getValue('email'), '');
  assert.equal(f.getErrors().email, undefined);
  f.setInitValue({ email: 'a@b.co' });
  assert.equal(f.getValue('email'), 'a@b.co');
  assert.equal(f.isDirty('email'), false);

  let errors, values;
  assert.equal(f.submit((v) => { values = v; }, (e) => { errors = e; }), false);
  assert.equal(values, undefined);
  assert.equal(errors.password, 'Campo requerido');
  f.setValues({ password: '12345678', password2: '12345678', terminos: true });
  assert.equal(f.submit((v) => { values = v; }, (e) => { errors = e; }), true);
  assert.equal(values.email, 'a@b.co');
});

test('fs-date-picker datetime: − / + cambian la hora y el número abre la lista', () => {
  const dp = mount('<fs-date-picker type="datetime" value="2026-03-16T10:30"></fs-date-picker>');
  dp.show();
  $(dp, '[data-key="t:h+"]').click();
  assert.equal($(dp, '[data-key="t:h"]').textContent, '11');
  $(dp, '[data-key="t:m-"]').click();
  assert.equal($(dp, '[data-key="t:m"]').textContent, '29');
  $(dp, '[data-key="t:m"]').click();
  assert.ok($(dp, '.date-menu [data-m="45"]'), 'la lista de minutos está abierta');
  $(dp, '.date-menu [data-m="45"]').click();
  assert.equal($(dp, '.date-menu'), null, 'se cierra al elegir');
  $(dp, '.done').click();
  assert.equal(dp.value, '2026-03-16T11:45');
});

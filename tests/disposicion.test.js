import { mount, $ } from './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Lo que setup.js no pasa al entorno global y estos componentes usan (animaciones y medidas)
for (const key of ['requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'MouseEvent', 'PointerEvent']) {
  if (!(key in globalThis)) Object.defineProperty(globalThis, key, { value: window[key].bind ? window[key].bind(window) : window[key], configurable: true, writable: true });
}

await import('../dist/core/collapse.js');
await import('../dist/core/accordion.js');
await import('../dist/core/carousel.js');
await import('../dist/core/stagger.js');
await import('../dist/core/skeleton.js');
await import('../dist/core/progress.js');
await import('../dist/core/breadcrumbs.js');
await import('../dist/core/read-more.js');
await import('../dist/core/label.js');
await import('../dist/core/hold-button.js');
await import('../dist/core/slide-button.js');

const wait = (ms = 0) => new Promise(r => setTimeout(r, ms));

test('registra los componentes de disposición y movimiento', () => {
  for (const tag of ['fs-collapse', 'fs-accordion', 'fs-accordion-item', 'fs-carousel', 'fs-stagger', 'fs-skeleton', 'fs-progress',
    'fs-breadcrumbs', 'fs-breadcrumb-item', 'fs-read-more', 'fs-label', 'fs-hold-button', 'fs-slide-button']) {
    assert.ok(customElements.get(tag), tag);
  }
});

test('fs-collapse: abre con el botón y lanza sus eventos', async () => {
  const c = mount('<fs-collapse label="Detalles" duration="10">Contenido</fs-collapse>');
  const details = $(c, 'details');
  assert.equal(details.open, false);
  assert.equal($(c, '.collapse-label').textContent, 'Detalles');
  const events = [];
  for (const t of ['toggle', 'open', 'close']) c.addEventListener(t, (e) => events.push(`${t}:${e.detail?.open ?? ''}`));
  $(c, 'summary').click();
  assert.equal(c.open, true);
  assert.equal(details.open, true);
  await wait(30);
  c.hide();
  await wait(30);
  assert.deepEqual(events, ['toggle:true', 'open:', 'toggle:false', 'close:']);
});

test('fs-collapse: toggle cancelable, disabled y lazy', () => {
  const c = mount('<fs-collapse label="x" lazy><template><p id="lazy">hola</p></template></fs-collapse>');
  c.addEventListener('toggle', (e) => e.preventDefault(), { once: true });
  c.toggle();
  assert.equal(c.open, false);
  assert.equal(c.querySelector('#lazy'), null);
  c.toggle();
  assert.equal(c.open, true);
  assert.ok(c.querySelector('#lazy'), 'el template se crea al abrir');
  c.open = false;
  c.disabled = true;
  $(c, 'summary').click();
  assert.equal(c.open, false);
});

test('fs-accordion: uno abierto a la vez, default-index y fs-change', () => {
  const a = mount(`<fs-accordion default-index="1" variant="filled">
    <fs-accordion-item label="A">a</fs-accordion-item>
    <fs-accordion-item label="B">b</fs-accordion-item>
    <fs-accordion-item label="C" variant="ghost">c</fs-accordion-item></fs-accordion>`);
  const items = a.items;
  assert.equal(a.index, 1);
  assert.equal(items[1].open, true);
  assert.equal(items[0].getAttribute('variant'), 'filled', 'hereda variant');
  assert.equal(items[2].getAttribute('variant'), 'ghost', 'respeta el suyo');
  const changes = [];
  a.addEventListener('fs-change', (e) => changes.push(e.detail.index));
  // El change nativo de un campo de dentro no se confunde con el del acordeón
  items[0].append(Object.assign(document.createElement('input'), { value: 'x' }));
  items[0].querySelector('input').dispatchEvent(new Event('change', { bubbles: true }));
  $(items[0], 'summary').click();
  assert.deepEqual(items.map(i => i.open), [true, false, false]);
  $(items[0], 'summary').click();
  assert.deepEqual(items.map(i => i.open), [false, false, false]);
  assert.deepEqual(changes, [0, -1]);
});

test('fs-accordion: allow-multiple, index y fs-change cancelado', () => {
  const a = mount(`<fs-accordion allow-multiple>
    <fs-accordion-item label="A">a</fs-accordion-item><fs-accordion-item label="B">b</fs-accordion-item></fs-accordion>`);
  const [x, y] = a.items;
  $(x, 'summary').click();
  $(y, 'summary').click();
  assert.deepEqual(a.index, [0, 1]);
  a.addEventListener('fs-change', (e) => e.preventDefault(), { once: true });
  $(x, 'summary').click();
  assert.equal(x.open, true, 'cancelado: no cambia');
  a.index = [1];
  assert.deepEqual(a.index, [1]);
});

test('fs-carousel: puntos, flechas, goTo, loop e index-change', () => {
  const c = mount('<fs-carousel><div>1</div><div>2</div><div>3</div></fs-carousel>');
  const root = $(c, '.carousel');
  assert.equal(root.getAttribute('aria-roledescription'), 'carrusel');
  assert.equal(c.children[0].getAttribute('aria-roledescription'), 'diapositiva');
  assert.equal(c.children[1].getAttribute('aria-label'), '2 de 3');
  const dots = c.shadowRoot.querySelectorAll('.carousel-dot');
  assert.equal(dots.length, 3);
  assert.equal($(c, '.carousel-dots').hidden, false);
  assert.equal($(c, '.carousel-prev').hidden, true, 'en la primera no hay flecha atrás');
  const seen = [];
  c.addEventListener('index-change', (e) => seen.push(e.detail.index));
  $(c, '.carousel-next').click();
  assert.equal(c.index, 1);
  assert.equal(c.getAttribute('index'), '1');
  assert.equal(dots[1].getAttribute('aria-current'), 'true');
  c.goTo(10);
  assert.equal(c.index, 2, 'sin loop se queda en la última');
  assert.equal($(c, '.carousel-next').hidden, true);
  c.setAttribute('loop', '');
  c.next();
  assert.equal(c.index, 0, 'con loop vuelve al principio');
  c.setAttribute('index', '2');
  assert.equal(c.index, 2, 'el atributo index mueve el carrusel');
  assert.deepEqual(seen, [1, 2, 0, 2]);
});

test('fs-carousel: pestañas con data-tab, items-per-view y teclado', () => {
  const c = mount('<fs-carousel items-per-view="2"><div data-tab="Uno">1</div><div data-tab="Dos">2</div><div data-tab="Tres">3</div></fs-carousel>');
  const tabs = $(c, '.carousel-tabs.top');
  assert.equal(tabs.hidden, false);
  assert.equal($(c, '.carousel-dots').hidden, true, 'con pestañas, sin puntos');
  assert.deepEqual([...tabs.children].map(t => t.textContent), ['Uno', 'Dos', 'Tres']);
  assert.equal(c.maxIndex, 1, 'con 2 por vista, hay 2 posiciones');
  $(c, '.carousel-track').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
  assert.equal(c.index, 1);
  assert.equal(tabs.children[1].getAttribute('aria-selected'), 'true');
  c.setAttribute('arrows', 'false');
  assert.equal($(c, '.carousel-prev').hidden, true);
  assert.equal($(c, '.carousel-next').hidden, true);
});

test('fs-stagger: presets, show-end / hide-end y visible', async () => {
  const s = mount('<fs-stagger preset="fade-left" duration="1" stagger-delay="1"><p>a</p><p>b</p></fs-stagger>');
  const ends = [];
  s.addEventListener('show-end', () => ends.push('show'));
  s.addEventListener('hide-end', () => ends.push('hide'));
  await wait(40);
  assert.equal(s.isVisible(), true);
  s.setAttribute('visible', 'false');
  assert.equal(s.visible, false);
  assert.ok(s.children[0].hasAttribute('inert'), 'oculto: sin foco ni clics');
  await wait(40);
  s.show();
  assert.equal(s.children[0].hasAttribute('inert'), false);
  await wait(40);
  assert.deepEqual(ends, ['show', 'hide', 'show']);
  const { STAGGER_PRESETS } = await import('../dist/core/stagger.js');
  assert.deepEqual(STAGGER_PRESETS.fadeLeft.from, { opacity: 0, translateX: 30 });
});

test('fs-skeleton: bloque, líneas, círculo y structure', () => {
  const s = mount('<fs-skeleton lines="3"></fs-skeleton>');
  const blocks = s.shadowRoot.querySelectorAll('.skeleton-block');
  assert.equal(blocks.length, 3);
  assert.equal(blocks[2].parentElement.style.width, '60%');
  assert.equal($(s, '.skeleton').getAttribute('aria-busy'), 'true');
  s.removeAttribute('lines');
  s.setAttribute('circle', '');
  s.setAttribute('width', '40');
  const c = $(s, '.skeleton-block');
  assert.equal(c.style.height, '40px');
  assert.equal(c.style.borderRadius, 'var(--fs-radius-full)');
  s.structure = [{ w: '50%', h: 20, bg: 'primary.50' }, { h: 8, rounded: 2 }];
  const st = s.shadowRoot.querySelectorAll('.skeleton-block');
  assert.equal(st.length, 2);
  assert.equal(st[0].style.background, 'var(--fs-primary-50)');
  assert.equal(st[1].style.borderRadius, '2px');
});

test('fs-progress: valor, max, texto e indeterminada', () => {
  const p = mount('<fs-progress value="30" max="60" text color-scheme="success"></fs-progress>');
  const bar = $(p, '.progress');
  assert.equal(bar.getAttribute('role'), 'progressbar');
  assert.equal(bar.getAttribute('aria-valuenow'), '30');
  assert.equal(bar.getAttribute('aria-valuemax'), '60');
  assert.equal(bar.style.getPropertyValue('--p'), '0.5');
  assert.equal($(p, '.progress-text').textContent, '50%');
  assert.equal(bar.style.getPropertyValue('--c-100'), 'var(--fs-success-100)');
  p.setAttribute('text', 'Subiendo…');
  assert.equal(bar.getAttribute('aria-valuetext'), 'Subiendo…');
  p.value = 200;
  assert.equal(bar.style.getPropertyValue('--p'), '1', 'no se pasa del máximo');
  p.indeterminate = true;
  assert.equal(bar.hasAttribute('aria-valuenow'), false);
  assert.equal(bar.getAttribute('aria-label'), 'Cargando');
  const q = mount('<fs-progress progress="25"></fs-progress>');
  assert.equal(q.value, 25, 'progress, como en easynat');
  assert.equal($(q, '.progress-text').textContent, '25%', 'el porcentaje se ve por defecto, como en easynat');
  q.setAttribute('text', 'false');
  assert.equal($(q, '.progress-text').textContent, '', 'text="false" lo quita');
  assert.equal($(q, '.progress').classList.contains('progress-has-text'), false);
});

test('fs-breadcrumbs: hijos, actual, separador y variantes', async () => {
  const b = mount(`<fs-breadcrumbs separator="slash">
    <fs-breadcrumb-item href="/" icon="home">Inicio</fs-breadcrumb-item>
    <fs-breadcrumb-item href="/p">Productos</fs-breadcrumb-item>
    <fs-breadcrumb-item>Zapatillas</fs-breadcrumb-item></fs-breadcrumbs>`);
  await wait();
  assert.equal($(b, 'nav').getAttribute('aria-label'), 'Ruta de navegación');
  const lis = b.shadowRoot.querySelectorAll('li');
  assert.equal(lis.length, 3);
  assert.equal(lis[0].querySelector('a').getAttribute('href'), '/');
  assert.equal(lis[0].querySelector('fs-glyph').getAttribute('name'), 'home');
  const cur = lis[2].querySelector('[aria-current="page"]');
  assert.equal(cur.textContent, 'Zapatillas');
  assert.equal(lis[1].querySelector('.breadcrumb-sep').textContent, '/');
  assert.equal(lis[0].querySelector('.breadcrumb-sep'), null);
  let sel = null;
  b.addEventListener('select', (e) => { sel = e.detail.index; e.preventDefault(); });
  const ev = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  lis[1].querySelector('a').dispatchEvent(ev);
  assert.equal(sel, 1);
  assert.equal(ev.defaultPrevented, true, 'cancelar select evita navegar');
});

test('fs-breadcrumbs: items, max-items con "…" y options', () => {
  const b = mount('<fs-breadcrumbs max-items="3"></fs-breadcrumbs>');
  let pressed = '';
  b.items = [
    { label: 'Inicio', onPress: () => { pressed = 'inicio'; } },
    { label: 'A', href: '/a' }, { label: 'B', href: '/b' },
    { label: 'C', options: [{ label: 'C1', onPress: () => { pressed = 'c1'; } }, { label: 'C2', selected: true }] },
    { label: 'D' },
  ];
  const lis = b.shadowRoot.querySelectorAll('li');
  assert.equal(lis.length, 4, 'Inicio, …, C, D');
  const more = lis[1].querySelector('button');
  assert.equal(more.getAttribute('aria-haspopup'), 'menu');
  more.click();
  const opts = b.shadowRoot.querySelectorAll('.breadcrumb-menu .breadcrumb-option');
  assert.deepEqual([...opts].map(o => o.textContent), ['A', 'B']);
  assert.equal(more.getAttribute('aria-expanded'), 'true');
  lis[0].querySelector('button').click();
  assert.equal(pressed, 'inicio');
  lis[2].querySelector('button').click();
  const copts = b.shadowRoot.querySelectorAll('.breadcrumb-menu .breadcrumb-option');
  assert.equal(copts[1].getAttribute('aria-checked'), 'true');
  copts[0].click();
  assert.equal(pressed, 'c1');
});

test('fs-read-more: textos, toggle cancelable y expanded', () => {
  const r = mount('<fs-read-more number-of-lines="2">Texto largo</fs-read-more>');
  const btn = $(r, '.read-more-trigger');
  assert.equal(btn.textContent, 'Leer más');
  assert.equal($(r, '.read-more-content').classList.contains('read-more-clamp'), true);
  assert.equal($(r, '.read-more-content').style.getPropertyValue('--lines'), '2');
  r.addEventListener('toggle', (e) => e.preventDefault(), { once: true });
  btn.click();
  assert.equal(r.expanded, false);
  btn.click();
  assert.equal(r.expanded, true);
  assert.equal(btn.getAttribute('aria-expanded'), 'true');
  assert.equal(btn.textContent, 'Leer menos');
  r.setAttribute('read-less-text', 'Menos');
  assert.equal(btn.textContent, 'Menos');
  r.setAttribute('max-height', '80');
  r.setAttribute('animated', 'false');
  r.expanded = false;
  assert.equal($(r, '.read-more-content').classList.contains('read-more-cut'), true);
});

test('fs-label: asterisco y enfoca su campo', async () => {
  document.body.innerHTML = '<fs-label for="campo" required>Nombre</fs-label><input id="campo">';
  await wait();
  const l = document.querySelector('fs-label');
  assert.equal($(l, '.label-req').hidden, false);
  assert.equal(document.getElementById('campo').getAttribute('aria-label'), 'Nombre');
  l.click();
  assert.equal(document.activeElement, document.getElementById('campo'));
  l.removeAttribute('required');
  assert.equal($(l, '.label-req').hidden, true);
});

test('fs-hold-button: mismo aspecto que fs-button y complete con waitUntil', async () => {
  const b = mount('<fs-hold-button color-scheme="danger" variant="outline" icon="trash" hold-duration="30">Borrar</fs-hold-button>');
  const btn = $(b, '.btn');
  assert.equal(btn.style.getPropertyValue('--c-100'), 'var(--fs-danger-100)');
  assert.equal(btn.style.getPropertyValue('--fill'), 'var(--c-50)');
  assert.equal($(b, 'fs-glyph').getAttribute('name'), 'trash');
  assert.ok(b.shadowRoot.getElementById(btn.getAttribute('aria-describedby')).textContent.includes('Mantén'));
  let resolve;
  const events = [];
  b.addEventListener('complete', (e) => { events.push('complete'); e.detail.waitUntil(new Promise(r => { resolve = r; })); });
  // Un clic sin puntero (lector de pantalla) lo completa directamente
  btn.click();
  assert.deepEqual(events, ['complete']);
  assert.equal(b.loading, true);
  assert.equal(btn.classList.contains('btn-busy'), true);
  resolve();
  await wait(5);
  assert.equal(b.loading, false);
});

test('fs-hold-button: mantener con el teclado lo completa; soltar antes lo cancela', async () => {
  const b = mount('<fs-hold-button hold-duration="40">Mantén</fs-hold-button>');
  const btn = $(b, '.btn');
  const events = [];
  for (const t of ['hold-start', 'hold-cancel', 'complete']) b.addEventListener(t, () => events.push(t));
  btn.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  btn.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }));
  btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await wait(120);
  assert.deepEqual(events, ['hold-start', 'hold-cancel', 'hold-start', 'complete']);
  assert.equal(b.completed, true);
});

test('fs-slide-button: texto, teclado y complete', async () => {
  const s = mount('<fs-slide-button completed-text="¡Hecho!" color-scheme="success"></fs-slide-button>');
  const knob = $(s, '.slide-knob');
  assert.equal(knob.getAttribute('role'), 'slider');
  assert.equal($(s, '.slide-text').textContent, 'Desliza para confirmar');
  let n = 0;
  s.addEventListener('complete', () => n++);
  knob.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.equal(n, 1);
  assert.equal(s.isCompleted(), true);
  assert.equal($(s, '.slide-text').textContent, '¡Hecho!');
  assert.ok($(s, '.slide-track').classList.contains('slide-done'));
  s.complete();
  assert.equal(n, 1, 'ya terminado: no se repite');
  s.reset();
  assert.equal(s.completed, false);
  // Si la promesa falla, vuelve al principio
  s.addEventListener('complete', (e) => e.detail.waitUntil(Promise.reject(new Error('x'))), { once: true });
  s.complete();
  assert.equal(knob.getAttribute('aria-busy'), 'true');
  await wait(5);
  assert.equal(s.completed, false);
  assert.equal(knob.getAttribute('aria-busy'), 'false');
});

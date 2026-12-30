// Los ejemplos de cada componente escritos solo con clases: la pestaña CSS. Van en el mismo orden que sus examples.
// Usan fastle.css. script es lo que añade fastle.js (src/classes), que es opcional, y js, lo propio de cada ejemplo.
import type { ClassVersion } from './types';

const icon = (name: string, more = '') => `<i class="yi yi-${name}${more ? ` ${more}` : ''}" aria-hidden="true"></i>`;
const grid = (min: number, content: string, style = 'gap:16px') => `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${min}px,1fr));${style}">\n${content}\n</div>`;
const indent = (text: string, by = '  ') => text.replace(/^(?=.)/gm, by);

type Field = { label: string; id: string; classes?: string; icon?: string; input?: string; control?: string; end?: string; msg?: string; error?: string; req?: boolean };
/** Un campo: etiqueta, caja y ayuda */
const field = ({ label, id, classes = '', icon: name, input = '', control, end = '', msg, error, req }: Field) => `<div class="field${classes ? ` ${classes}` : ''}">
  <label class="field-label" for="${id}">${label}${req ? '<span class="field-req">*</span>' : ''}</label>
  <div class="field-control">${name ? `
    <span class="field-icon">${icon(name)}</span>` : ''}
    ${control ? indent(control, '    ').trimStart() : `<input id="${id}"${input ? ` ${input}` : ''}>`}${end ? `\n    ${end}` : ''}
  </div>${msg ? `\n  <div class="field-msg">${msg}</div>` : ''}${error ? `\n  <div class="form-error">${error}</div>` : ''}
</div>`;
const check = (text: string, input = '', classes = '') => `<label class="checkbox${classes ? ` ${classes}` : ''}">
  <input type="checkbox"${input ? ` ${input}` : ''}><span class="checkbox-box"></span> ${text}
</label>`;
const toggle = (text: string, input = '', classes = '') => `<label class="switch${classes ? ` ${classes}` : ''}">
  <input type="checkbox" role="switch"${input ? ` ${input}` : ''}><span class="switch-track"><span class="switch-thumb"></span></span> ${text}
</label>`;
const radio = (text: string, name: string, input = '', classes = '') => `<label class="radio${classes ? ` ${classes}` : ''}"><input type="radio" name="${name}"${input ? ` ${input}` : ''}><span class="radio-control"></span> ${text}</label>`;
const upload = (label: string, id: string, input: string, data = '', hint = '', classes = '', msg = '') => `<div class="upload${classes ? ` ${classes}` : ''}"${data}>
  <label class="upload-label" for="${id}">${label}</label>
  <div class="upload-box">
    ${icon('upload')} <b>Arrastra tus archivos o elígelos</b>${hint ? `\n    <span>${hint}</span>` : ''}
    <input type="file" id="${id}"${input ? ` ${input}` : ''}>
  </div>${msg ? `\n  <div class="upload-msg">${msg}</div>` : ''}
</div>`;
const tabs = (name: string, list: [icon: string, label: string, text: string, input?: string][], classes = '', chosen = 0) => `<div class="tabs${classes ? ` ${classes}` : ''}">
  <div class="tabs-list">
${list.map(([i, label, , input], n) => `    <label class="tabs-tab"><input type="radio" name="${name}"${n === chosen ? ' checked' : ''}${input ? ` ${input}` : ''}>${i ? `${icon(i)} ` : ''}${label}</label>`).join('\n')}
  </div>
${list.map(([, , text]) => `  <div class="tabs-panel">${text}</div>`).join('\n')}
</div>`;
const slideBox = (text: string, color: string, id = '') => `<div${id ? ` id="${id}"` : ''} style="height:160px;border-radius:var(--fs-radius);display:grid;place-items:center;font-size:28px;font-weight:700;color:#fff;background:var(--fs-${color}-100)">${text}</div>`;
const submit = (text: string) => `<div class="form-actions">
  <button class="btn" type="submit">${text} ${icon('send')}</button>
  <button class="btn btn-ghost" type="reset">Limpiar</button>
</div>`;
const bar = (value: number, classes = '', more = '') => `<div class="progress${classes ? ` ${classes}` : ''}" role="progressbar" aria-valuenow="${Math.round(value * 100)}"${more} style="--p:${value}"><div class="progress-fill"></div></div>`;
const badge = (text: string, color: string) => `<span class="badge badge-${color}">${text}</span>`;

/* ---------- Piezas de los ejemplos con más partes ---------- */
const EYE = `<button class="field-eye" type="button" aria-label="Ver la contraseña">${icon('eye')}</button>`;
/** Una lista de opciones con casillas o con radios, por grupos: [grupo, [texto, detalle, atributos][]][] */
const choices = (type: 'checkbox' | 'radio', name: string, groups: [string, string[][]][]) => groups.map(([group, list]) => `<div role="group" aria-label="${group}">
  <div class="options-group">${group}</div>
${list.map(([label, more, value = label, input = '']) => {
    const text = `<span class="options-txt"><span class="options-lbl">${label}</span>${more ? `<span class="options-desc">${more}</span>` : ''}</span>`;
    const box = `<input type="${type}" name="${name}" value="${value}"${input ? ` ${input}` : ''}>`;
    return `  <label class="options-opt">${type === 'radio' ? `${box}${text}<span class="options-tick">${icon('check')}</span>` : `${box}<span class="options-box">${icon('check')}</span>${text}`}</label>`;
}).join('\n')}
</div>`).join('\n');
/** Un panel de sugerencias */
const suggestions = (list: string[]) => `<div class="options-list">
${list.map((c) => `  <button class="options-opt" type="button">${c}</button>`).join('\n')}
  <div class="options-empty" hidden>Sin resultados</div>
</div>`;

/** Recoge los datos de un formulario al enviarlo. Usa la variable form del ejemplo */
const FORM_JS = (out: string) => `const datos = document.getElementById('${out}');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  datos.textContent = [...new FormData(form)].map(([campo, valor]) => campo + ': ' + valor).join('\\n');
});
form.addEventListener('reset', () => (datos.textContent = '—'));`;

const carousel = (id: string, label: string, scheme: string, slides: string, { tabs = [] as string[], track = '', style = '', loop = false } = {}) => `<div class="carousel${scheme ? ` ${scheme}` : ''}" id="${id}"${loop ? ' data-loop' : ''}>
${tabs.length ? `  <div class="carousel-tabs" role="tablist" aria-label="${label}">
${tabs.map((t, i) => `    <button class="carousel-tab" role="tab" aria-selected="${!i}">${t}</button>`).join('\n')}
  </div>
` : ''}  <div class="carousel-viewport">
    <div class="carousel-track${track}"${style ? ` style="${style}"` : ''} tabindex="0" role="region" aria-label="${label}">
${indent(slides, '      ')}
    </div>
  </div>
${tabs.length ? '' : '  <div class="carousel-dots"></div>\n'}</div>`;

/* Pedidos: los mismos datos que la tabla y el filtro del componente */
const PEOPLE = ['Lucía Fernández', 'Álvaro Gómez', 'Marta Ruiz', 'Javier Morales', 'Carmen López', 'Diego Navarro', 'Sofía Herrera'];
const CITIES = ['Madrid', 'Sevilla', 'Valencia', 'Bilbao', 'Málaga'];
const STATES = [['Pagado', 'success'], ['Pendiente', 'warning'], ['Vencido', 'danger']];
const eur = (n: number) => `${n.toFixed(2).replace('.', ',')} €`;
const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const ALL_ORDERS = Array.from({ length: 24 }, (_, i) => {
    const base = Math.round(((i * 37) % 90 + 12) * 10 * (1 + (i % 3) / 4)) / 10;
    const [estado, color] = STATES[(i * 5) % 3];
    return { id: 1040 + i, cliente: PEOPLE[i % 7], ciudad: CITIES[(i * 3) % 5], fecha: `2025-0${1 + (i % 6)}-${String(3 + ((i * 7) % 25)).padStart(2, '0')}`, estado, color, base, iva: Math.round(base * 21) / 100 };
});
const ORDERS = [...ALL_ORDERS].sort((a, b) => b.fecha.localeCompare(a.fecha));
const MOVES = [['01', 'Venta', 'Caja', '20,00 €'], ['02', 'Devolución', 'Banco', '-37,00 €'], ['03', 'Comisión', 'Tarjeta', '54,00 €'], ['04', 'Envío', 'Caja', '71,00 €'], ['05', 'Venta', 'Banco', '88,00 €'], ['06', 'Devolución', 'Tarjeta', '-105,00 €'], ['07', 'Comisión', 'Caja', '122,00 €'], ['08', 'Envío', 'Banco', '139,00 €'], ['09', 'Venta', 'Tarjeta', '156,00 €'], ['', '', 'Subtotal semana 1', '508,00 €']];
const sortable = (text: string, key: string, more = '', sort = 'none') => `<th${more} aria-sort="${sort}" data-sort="${key}"><button class="table-sort">${text} <i class="yi yi-${sort === 'none' ? 'chevrons-up-down' : 'arrow-down'}" aria-hidden="true"></i></button></th>`;
/* Gráficos: los puntos de 0 a 100 */
const SALES = [18200, 21400, 19800, 24600, 27100, 25900, 31200, 29800, 28400, 33500, 36900, 41200];
const COSTS = [14100, 15300, 15100, 16800, 17900, 18200, 19400, 19100, 18800, 20500, 21800, 24300];
const DAYS = [1200, 1850, 1640, 2100, 2480, 3200, 2900];
const plot = (values: number[], min: number, max: number) => values.map((v, i) => [i * 100 / (values.length - 1), 100 - (v - min) * 100 / (max - min)]);
const n1 = (n: number) => +n.toFixed(1);
/** Una curva que pasa por todos los puntos sin pasarse de ninguno (monótona) */
const curve = (values: number[], min: number, max: number) => {
    const pts = plot(values, min, max);
    const slope = pts.slice(1).map(([x, y], i) => (y - pts[i][1]) / (x - pts[i][0]));
    const tangent = pts.map((_, i) => {
        const a = slope[i - 1], b = slope[i];
        if (a === undefined || b === undefined) return a ?? b;
        return a * b <= 0 ? 0 : 2 * a * b / (a + b);
    });
    return `M${n1(pts[0][0])} ${n1(pts[0][1])}` + pts.slice(1).map(([x, y], i) => {
        const [px, py] = pts[i], d = (x - px) / 3;
        return `C${n1(px + d)} ${n1(py + tangent[i] * d)} ${n1(x - d)} ${n1(y - tangent[i + 1] * d)} ${n1(x)} ${n1(y)}`;
    }).join('');
};
const line = (values: number[], min: number, max: number, serie: number, color = '') => `<g data-serie="${serie}"${color ? ` style="--c:var(--fs-${color}-100)"` : ''}>
      <path d="${curve(values, min, max)}" />
      <path class="chart-dots" d="${plot(values, min, max).map(([x, y]) => `M${n1(x)} ${n1(y)}h0`).join('')}" />
    </g>`;
const scale = (values: string[]) => `<ul class="chart-scale" aria-hidden="true">${values.map((v) => `<li>${v}</li>`).join('')}</ul>`;

const PHOTOS = [['/demo/paisaje.png', 'Atardecer'], ['/brand/png/og.png', 'Fastle'], ['/brand/png/icon-512.png', 'El icono']];

export const CLASSES: Record<string, ClassVersion[]> = {
    button: [
        `<button class="btn">Solid</button>
<button class="btn btn-subtle">Subtle</button>
<button class="btn btn-outline">Outline</button>
<button class="btn btn-ghost">Ghost</button>
<button class="btn btn-link">Link</button>`,
        `<button class="btn btn-secondary">Secondary</button>
<button class="btn btn-success">${icon('check')} Success</button>
<button class="btn btn-danger btn-subtle">${icon('trash')} Borrar</button>
<button class="btn btn-warning">Warning</button>
<button class="btn btn-dark">Dark</button>`,
        `<button class="btn btn-sm">Pequeño</button>
<button class="btn">Mediano</button>
<button class="btn btn-lg">Grande ${icon('arrow-right')}</button>
<button class="btn btn-xl">${icon('plus')} Enorme</button>`,
        {
            note: 'Con `btn-loading` sale el spinner encima del texto. Si quieres ponerlo al lado, usa un `spinner`.',
            script: '`fastle.loading(boton, promesa)` lo deja cargando hasta que termina la promesa. Después enseña un momento su `btn-done`.',
            html: `<button class="btn btn-loading" aria-busy="true" disabled>Guardar</button>
<button class="btn btn-outline" disabled><span class="spinner"></span> Guardando…</button>
<button class="btn" disabled>Desactivado</button>
<button class="btn" id="bo-guardar">${icon('download')} Pulsa (2 s) <span class="btn-done">${icon('check')} ¡Guardado!</span></button>`,
            js: `const boton = document.getElementById('bo-guardar');
boton.onclick = () => fastle.loading(boton, new Promise((ok) => setTimeout(ok, 2000)));`,
        },
        {
            note: 'El interruptor es una casilla. El mensaje al pulsar es solo CSS.',
            html: `<label class="btn btn-outline btn-toggle"><input type="checkbox" onchange="this.parentNode.parentNode.querySelector('output').value = 'active: ' + this.checked">${icon('heart')} Me gusta</label>
<button class="btn btn-subtle btn-flash">${icon('copy')} Copiar enlace <span class="btn-done">${icon('check')} ¡Copiado!</span></button>
<output class="color-muted">active: false</output>`,
        },
        {
            note: 'Los campos los comprueba el navegador.',
            html: `<form id="bo-form" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
  <div class="field"><div class="field-control"><input name="nombre" placeholder="Tu nombre" aria-label="Tu nombre" required></div></div>
  <button class="btn" type="submit">Enviar ${icon('send')}</button>
  <button class="btn btn-ghost" type="reset">Limpiar</button>
</form>
<pre id="bo-datos">—</pre>`,
            js: `const form = document.getElementById('bo-form');\n${FORM_JS('bo-datos')}`,
        },
    ],
    'hold-button': [{
        note: 'Se llena mientras lo mantienes pulsado y se vacía al soltar. `--hold` es el tiempo.',
        script: 'Lanza `complete` al llenarse, y `hold-start` y `hold-cancel`. Con `hold-keep` se queda lleno.',
        html: `<button class="btn btn-danger hold" id="ho-borrar">${icon('trash')} Mantén para borrar <span class="hold-fill"></span></button>
<button class="btn btn-outline hold hold-keep">Outline (se queda lleno) <span class="hold-fill"></span></button>
<span class="color-muted" id="ho-aviso" role="status"></span>`,
        js: `const aviso = document.getElementById('ho-aviso');
const borrar = document.getElementById('ho-borrar');
borrar.addEventListener('hold-cancel', () => (aviso.textContent = 'Cancelado: suelta antes de tiempo'));
borrar.addEventListener('complete', (e) => {
  aviso.textContent = 'Borrando…';
  // Cargando hasta que termine la promesa
  e.detail.waitUntil(new Promise((ok) => setTimeout(ok, 1200)).then(() => (aviso.textContent = 'Borrado')));
});`,
    }],
    'slide-button': [{
        note: 'Es un `<input type="range">` que vale 100 al llegar al final.',
        script: 'Pinta el recorrido, vuelve al principio si se suelta antes y lanza `complete`. `data-done` es el texto al terminar y `data-reset`, los ms que tarda en volver.',
        html: `<div class="slide" id="sd-pedido" data-done="¡Pedido confirmado!" data-reset="2500">
  <span class="slide-label">Desliza para confirmar</span>
  <input type="range" value="0" aria-label="Desliza para confirmar">
</div>
<div class="slide slide-success">
  <span class="slide-label">Desliza para pagar</span>
  <input type="range" value="0" aria-label="Desliza para pagar">
</div>
<div class="slide slide-dark" style="--h:48px">
  <span class="slide-label">Variante dark</span>
  <input type="range" value="0" aria-label="Variante dark">
</div>`,
        js: `document.getElementById('sd-pedido').addEventListener('complete', (e) => {
  e.detail.waitUntil(new Promise((ok) => setTimeout(ok, 900)));
});`,
    }],
    input: [
        {
            script: 'El ojo enseña la contraseña.',
            html: grid(240, indent([
            field({ label: 'Nombre', id: 'in-nombre', icon: 'user', input: 'placeholder="Tu nombre"', msg: 'Como quieres que te llamemos' }),
            field({ label: 'Correo', id: 'in-correo', classes: 'field-filled', icon: 'mail', input: 'type="email" placeholder="tu@correo.com"' }),
            field({ label: 'Buscar', id: 'in-buscar', classes: 'field-underlined', icon: 'search', input: 'type="search" placeholder="Buscar…"' }),
            field({ label: 'Redondeado', id: 'in-redondo', classes: 'field-rounded', input: 'placeholder="field-rounded"' }),
            field({ label: 'Contraseña', id: 'in-clave', classes: 'field-error', icon: 'lock', input: 'type="password" value="123"', end: EYE, msg: 'Mínimo 8 caracteres' }),
            field({ label: 'Sin estilo', id: 'in-sin', classes: 'field-unstyled', input: 'placeholder="field-unstyled"' }),
        ].join('\n'))),
        },
        {
            note: 'La etiqueta flotante necesita `placeholder=" "`: así el CSS sabe si el campo está vacío.',
            html: grid(240, indent([
                field({ label: 'Etiqueta flotante', id: 'fl-uno', classes: 'field-float', input: 'placeholder=" "' }),
                field({ label: 'Flotante con valor', id: 'fl-dos', classes: 'field-float field-secondary', icon: 'user', input: 'placeholder=" " value="Ana"' }),
                field({ label: 'Pequeño', id: 'fl-sm', classes: 'field-sm', input: 'placeholder="field-sm"' }),
                field({ label: 'Grande', id: 'fl-lg', classes: 'field-lg', input: 'placeholder="field-lg"' }),
            ].join('\n'))),
        },
        [
            field({ label: 'Comentario', id: 'in-comentario', control: '<textarea id="in-comentario" rows="3" placeholder="Varias líneas"></textarea>' }),
            field({ label: 'Precio', id: 'in-precio', input: 'type="number" placeholder="0,00"', end: '<span class="color-muted">€</span>' }),
        ].join('\n'),
        {
            note: 'Valida el navegador. El borde rojo y `form-error` salen solos después de tocar el campo.',
            html: `<form class="form" id="fo-form" style="max-width:420px">
${indent([
    field({ label: 'Correo', id: 'fo-correo', icon: 'mail', req: true, input: 'name="email" type="email" required placeholder="tu@correo.com"', error: 'Escribe un correo válido' }),
    field({ label: 'Mensaje', id: 'fo-mensaje', input: 'name="mensaje" minlength="5" placeholder="Al menos 5 letras"', error: 'Al menos 5 letras' }),
    submit('Enviar'),
].join('\n'))}
</form>
<pre id="fo-datos">—</pre>`,
            js: `const form = document.getElementById('fo-form');\n${FORM_JS('fo-datos')}`,
        },
        {
            note: 'Son un `<input>` y un `<select>` normales: enlázalos como siempre en tu framework, con `v-model`, `bind:value` o `onChange`.',
            html: `<div style="display:grid;gap:12px;max-width:420px">
${indent([
    field({ label: 'Nombre', id: 'en-nombre', input: 'value="Ana"' }),
    field({ label: 'Departamento', id: 'en-dpto', control: '<select id="en-dpto">\n  <option>Ventas</option>\n  <option selected>Soporte</option>\n</select>' }),
].join('\n'))}
</div>
<pre id="en-valor">Ana · Soporte</pre>`,
            js: `const nombre = document.getElementById('en-nombre');
const dpto = document.getElementById('en-dpto');
const enseñar = () => (document.getElementById('en-valor').textContent = nombre.value + ' · ' + dpto.value);
nombre.addEventListener('input', enseñar);
dpto.addEventListener('change', enseñar);`,
        },
    ],
    checkbox: [
        {
            note: '`checkbox-mixed` enseña la raya hasta que se marca.',
            script: 'La pone en el estado `indeterminate` de verdad, el que leen los lectores de pantalla.',
            html: [check('Marcada', 'checked'), check('Sin marcar'), check('Indeterminada', '', 'checkbox-mixed'), check('Secondary', 'checked', 'checkbox-secondary'), check('Desactivada', 'disabled')].join('\n'),
        },
        [check('sm', 'checked', 'checkbox-sm'), check('md', 'checked'), check('lg', 'checked', 'checkbox-lg'), check('xl', 'checked', 'checkbox-xl')].join('\n'),
        { note: 'Es un `<input type="checkbox">` normal: escucha su `change` como siempre.', html: `${check('Acepto los términos', 'name="terminos" required onchange="this.closest(\'label\').nextElementSibling.value = \'checked: \' + this.checked"')}
<output class="color-muted">checked: false</output>` },
    ],
    switch: [
        [toggle('Pequeño', 'checked', 'switch-sm'), toggle('Mediano', 'checked'), toggle('Grande', 'checked', 'switch-lg switch-success'), toggle('Enorme', 'checked', 'switch-xl switch-secondary'), toggle('Desactivado', 'disabled')].join('\n'),
        {
            note: 'Sin JavaScript basta esta regla: `:root:has(#modo:checked) { color-scheme: dark; }`. No recuerda el modo al recargar.',
            script: '`data-theme-switch` cambia el modo de toda la página, lo recuerda y sigue al sistema.',
            html: toggle('Modo oscuro', 'data-theme-switch'),
        },
    ],
    'radio-group': [grid(240, indent([
        `<fieldset class="radio-field">
  <legend class="radio-label">Plan</legend>
  <div class="radio-items">
    ${radio('Mensual', 'css-plan')}
    ${radio('Anual (2 meses gratis)', 'css-plan', 'checked')}
    ${radio('De por vida', 'css-plan', 'disabled')}
  </div>
  <div class="radio-msg">Puedes cambiarlo cuando quieras</div>
</fieldset>`,
        `<fieldset class="radio-field">
  <legend class="radio-label">Tamaño</legend>
  <div class="radio-items radio-row">
    ${radio('sm', 'css-tamano', '', 'radio-secondary radio-sm')}
    ${radio('md', 'css-tamano', 'checked', 'radio-secondary')}
    ${radio('lg', 'css-tamano', '', 'radio-secondary radio-lg')}
    ${radio('xl', 'css-tamano', '', 'radio-secondary radio-xl')}
  </div>
</fieldset>`,
        `<fieldset class="radio-field radio-invalid">
  <legend class="radio-label">Envío<span class="field-req">*</span></legend>
  <div class="radio-items">
    ${radio('Normal', 'css-envio', 'required', 'radio-success')}
    ${radio('Urgente', 'css-envio', '', 'radio-success')}
  </div>
  <div class="radio-msg">Elige un tipo de envío</div>
</fieldset>`,
    ].join('\n')), 'gap:20px')],
    select: [
        {
            note: 'La lista es un `popover` con botones de radio: se abre, se elige y se envía sin JavaScript.',
            script: 'Escribe lo elegido, busca sin acentos, borra con la × y se mueve con las flechas.',
            html: `<div class="field" style="max-width:360px">
  <span class="field-label" id="se-pais-l">País</span>
  <div class="field-control" style="anchor-name:--pais">
    <button class="select-trigger" type="button" popovertarget="se-paises" aria-labelledby="se-pais-l se-pais-v">
      <span class="field-value" id="se-pais-v" data-placeholder="Elige un país">México</span>
    </button>
    <button class="field-clear" type="button" aria-label="Limpiar">${icon('x')}</button>
    <span class="select-chev">${icon('chevron-down')}</span>
  </div>
  <div class="field-msg">Escribe para buscar</div>
  <div class="options-panel" popover id="se-paises" style="position-anchor:--pais">
    <div class="options-inner">
      <div class="select-search">${icon('search')}<input type="text" placeholder="Buscar" aria-label="Buscar"></div>
      <div class="options-list">
${indent(choices('radio', 'pais', [['Europa', [['España', 'Madrid', 'es'], ['Francia', 'París', 'fr'], ['Portugal', 'Lisboa', 'pt', 'disabled']]], ['América', [['México', 'Ciudad de México', 'mx', 'checked'], ['Argentina', 'Buenos Aires', 'ar'], ['Colombia', 'Bogotá', 'co']]]]), '        ')}
        <div class="options-empty" hidden>Sin resultados</div>
      </div>
    </div>
  </div>
</div>`,
        },
        {
            note: 'Lo mismo con casillas.',
            script: '`data-max` es cuántas se pueden elegir: al llegar, las demás se desactivan.',
            html: `<div class="field field-filled" id="se-tags" data-max="3" style="max-width:360px">
  <span class="field-label" id="se-tags-l">Etiquetas</span>
  <div class="field-control" style="anchor-name:--tags">
    <button class="select-trigger" type="button" popovertarget="se-lista-tags" aria-labelledby="se-tags-l se-tags-v">
      <span class="field-value" id="se-tags-v" data-placeholder="Hasta 3">Web, Móvil</span>
    </button>
    <button class="field-clear" type="button" aria-label="Limpiar">${icon('x')}</button>
    <span class="select-chev">${icon('chevron-down')}</span>
  </div>
  <div class="options-panel" popover id="se-lista-tags" style="position-anchor:--tags">
    <div class="options-list">
${indent(choices('checkbox', 'tags', [['Plataforma', [['Web', '', 'web', 'checked'], ['Móvil', '', 'movil', 'checked'], ['Escritorio', '', 'desktop']]], ['Área', [['Diseño', 'UI, marca', 'diseno'], ['Backend', 'APIs y datos', 'backend']]]]), '      ')}
    </div>
  </div>
</div>
<pre id="se-valor">value: web,movil</pre>`,
            js: `const tags = document.getElementById('se-tags');
tags.addEventListener('change', () => {
  document.getElementById('se-valor').textContent = 'value: ' + [...tags.querySelectorAll(':checked')].map((o) => o.value).join(',');
});`,
        },
        {
            note: 'Aquí son `<select>` normales, que en el móvil abren la lista del sistema. La primera opción vacía hace de texto de ejemplo.',
            html: grid(220, indent([
                field({ label: 'Prioridad', id: 'se-prioridad', classes: 'field-underlined field-secondary', control: '<select id="se-prioridad">\n  <option value="">Sin prioridad</option>\n  <option>Baja</option>\n  <option>Media</option>\n  <option>Alta</option>\n</select>' }),
                field({ label: 'Pequeño', id: 'se-sm', classes: 'field-sm', control: '<select id="se-sm">\n  <option>Opción A</option>\n  <option selected>Opción B</option>\n</select>' }),
                field({ label: 'Con error', id: 'se-error', classes: 'field-error', control: '<select id="se-error" required>\n  <option value="">Nada elegido</option>\n  <option>Uno</option>\n</select>', msg: 'Elige una opción' }),
                field({ label: 'Etiqueta flotante', id: 'se-float', classes: 'field-float', control: '<select id="se-float">\n  <option value="" hidden></option>\n  <option>Opción A</option>\n  <option>Opción B</option>\n</select>' }),
            ].join('\n'))),
        },
    ],
    'search-input': [
        {
            note: 'El campo y la lista son CSS.',
            script: '`data-search` busca sin acentos mientras escribes, se mueve con las flechas y, al elegir, lanza `choose`.',
            html: `<div class="field" data-search style="max-width:360px">
  <label class="field-label" for="bu-ciudad">Ciudad</label>
  <div class="field-control" style="anchor-name:--ciudad">
    <span class="field-icon">${icon('search')}</span>
    <input id="bu-ciudad" name="ciudad" autocomplete="off" placeholder="Busca una ciudad">
    <button class="field-clear" type="button" aria-label="Limpiar">${icon('x')}</button>
  </div>
  <div class="field-msg">Prueba con «malaga»</div>
  <div class="options-panel" popover="manual" style="position-anchor:--ciudad">
${indent(suggestions(['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Málaga', 'Bilbao', 'Zaragoza', 'Córdoba', 'Ávila', 'León']), '    ')}
  </div>
</div>`,
        },
        {
            note: 'Cada elegido es un `search-tag` dentro de `search-tags`.',
            script: 'Pone y quita las etiquetas, hasta `data-max`. Con `data-name` se envían en el formulario.',
            html: `<div class="field field-filled field-secondary" id="bu-equipo" data-search data-max="4" data-name="equipo" style="max-width:420px">
  <label class="field-label" for="bu-equipo-i">Equipo</label>
  <div class="field-control" style="anchor-name:--equipo">
    <span class="field-icon">${icon('search')}</span>
    <input id="bu-equipo-i" autocomplete="off" placeholder="Añade personas">
  </div>
  <div class="search-tags">
${['Ana García', 'Marta Ruiz'].map((c) => `    <span class="search-tag">${c} <button type="button" aria-label="Quitar a ${c}">${icon('x')}</button><input type="hidden" name="equipo" value="${c}"></span>`).join('\n')}
  </div>
  <div class="options-panel" popover="manual" style="position-anchor:--equipo">
${indent(suggestions(['Ana García', 'Luis Pérez', 'Marta Ruiz', 'Jesús Gómez', 'Lucía Martín', 'Pablo Sánchez']), '    ')}
  </div>
</div>`,
        },
        {
            script: 'Con `data-search="remote"` lanza `search` cuando dejas de escribir. Dale tu petición a `waitUntil`: pone el spinner y después la lista.',
            html: `<div class="field field-underlined" id="bu-remoto" data-search="remote" style="max-width:360px">
  <label class="field-label" for="bu-remoto-i">Remoto (servidor simulado)</label>
  <div class="field-control" style="anchor-name:--remoto">
    <span class="field-icon">${icon('search')}</span>
    <input id="bu-remoto-i" autocomplete="off" placeholder="Escribe algo">
    <button class="field-clear" type="button" aria-label="Limpiar">${icon('x')}</button>
  </div>
  <div class="options-panel" popover="manual" style="position-anchor:--remoto"><div class="options-list"></div></div>
</div>`,
            js: `// Tu API: aquí, una espera y cuatro resultados
const pedir = async (texto) => {
  await new Promise((ok) => setTimeout(ok, 600));
  return [1, 2, 3, 4].map((n) => ({ label: texto + ' · resultado ' + n, value: texto + '-' + n }));
};
document.getElementById('bu-remoto').addEventListener('search', (e) => e.detail.waitUntil(pedir(e.detail.text)));`,
        },
    ],
    slider: [{
        note: 'Es el control del navegador. El rango son dos, uno encima de otro.',
        script: 'Escribe el valor en su `<output for="id">`, mueve el color del rango y no deja que se crucen (`data-gap`). `data-unit` va detrás del número.',
        html: grid(260, indent([
            `<div>
  <div class="slider-texts"><label class="label" for="sl-volumen">Volumen</label><output for="sl-volumen">40</output></div>
  <input type="range" class="slider" id="sl-volumen" value="40">
</div>`,
            `<div>
  <span class="label">Precio</span>
  <div class="slider-range slider-range-secondary" style="--from:.2;--to:.7" data-unit=" €" data-gap="100">
    <input type="range" max="1000" step="50" value="200" aria-label="Precio mínimo">
    <input type="range" max="1000" step="50" value="700" aria-label="Precio máximo">
    <output class="slider-tip">200 €</output>
    <output class="slider-tip">700 €</output>
  </div>
  <div class="slider-texts"><span>0 €</span><span>1000 €</span></div>
</div>`,
            `<div>
  <label class="label" for="sl-nivel">Nivel</label>
  <input type="range" class="slider slider-filled slider-success" id="sl-nivel" max="4" value="2">
  <div class="slider-texts"><span>Bajo</span><span>Medio</span><span>Alto</span></div>
</div>`,
            `<div>
  <label class="label label-lg" for="sl-pasos">Pasos</label>
  <div class="slider-ticks" style="--steps:10;--p:.7"><input type="range" class="slider slider-outline slider-lg" id="sl-pasos" max="10" value="7"></div>
</div>`,
            `<div>
  <label class="label label-sm" for="sl-pequeno">Pequeño</label>
  <input type="range" class="slider slider-warning slider-sm" id="sl-pequeno" value="60">
</div>`,
            `<div>
  <label class="label" style="opacity:.5" for="sl-no">Desactivado</label>
  <input type="range" class="slider" id="sl-no" value="30" disabled>
</div>`,
        ].join('\n')), 'gap:28px 24px;padding-top:8px'),
    }],
    'date-picker': [
        {
            note: 'Solo con CSS es el campo de fecha del navegador.',
            script: 'Le pone el calendario del componente, y el valor se queda en el mismo `<input>`. Los atributos del componente van con `data-`. Con `data-native` no lo cambia.',
            html: `${field({ label: 'Fecha de entrega', id: 'fe-entrega', input: `type="date" name="entrega" value="2026-12-18" min="2026-12-03" data-clearable data-disabled-dates='[{"weekday":0},"2026-12-25"]'`, msg: 'Desde el 3 de diciembre' }).replace('<div class="field">', '<div class="field" style="max-width:320px">')}
<pre id="fe-elegido">Elige un día…</pre>`,
            js: `document.getElementById('fe-entrega').addEventListener('change', (e) => {
  document.getElementById('fe-elegido').textContent = 'change → ' + (e.target.value || 'null');
});`,
        },
        {
            note: 'Un rango son dos fechas dentro de `date-range`. Sin el script, Firefox y Safari enseñan `type="month"` como un campo de texto.',
            script: '`data-date="year"`, `"month"` y `"weekday"` abren su lista del componente.',
            html: grid(230, indent([
                `<div class="field field-secondary" role="group" aria-label="Vacaciones">
  <span class="field-label">Vacaciones</span>
  <div class="field-control date-range">
    <input type="date" value="2026-12-21" aria-label="Desde">
    <span class="color-muted">-</span>
    <input type="date" value="2026-12-29" aria-label="Hasta">
  </div>
</div>`,
                field({ label: 'Cita', id: 'fe-cita', classes: 'field-filled', input: 'type="datetime-local" value="2026-12-22T10:30"' }),
                field({ label: 'Hora de aviso', id: 'fe-hora', classes: 'field-underlined', input: 'type="time" value="08:15" min="07:00" max="22:00"' }),
                field({ label: 'Caduca', id: 'fe-caduca', input: 'type="month" value="2027-04"' }),
                field({ label: 'Año', id: 'fe-ano', classes: 'field-sm', input: 'type="number" value="2026" data-date="year"' }),
                field({ label: 'Mes', id: 'fe-mes', classes: 'field-sm', control: `<select id="fe-mes" data-date="month">\n  <option value="">- SELECCIONE -</option>\n${['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'].map((m, i) => `  <option value="${String(i + 1).padStart(2, '0')}">${m}</option>`).join('\n')}\n</select>` }),
                field({ label: 'Día de reparto', id: 'fe-dia', classes: 'field-lg', control: `<select id="fe-dia" data-date="weekday">\n  <option value="">- SELECCIONE -</option>\n${['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((m, i) => `  <option value="${(i + 1) % 7}">${m}</option>`).join('\n')}\n</select>` }),
                field({ label: 'Con error', id: 'fe-error', classes: 'field-error', req: true, input: 'type="date" required', msg: 'Elige una fecha válida' }),
            ].join('\n'))),
        },
    ],
    label: [`<div style="display:grid;gap:8px;max-width:320px">
  <label class="label" for="la-color">Color favorito <span class="label-req">*</span></label>
  <div class="field"><div class="field-control"><input id="la-color" placeholder="Azul"></div></div>
</div>`],
    form: [
        {
            note: 'Valida el navegador, y los errores salen debajo de cada campo.',
            script: '`data-match="password"` comprueba que las dos son iguales. También pone el ojo y el calendario.',
            html: `<form class="form" id="al-form" style="max-width:420px">
${indent([
    field({ label: 'Correo', id: 'al-correo', icon: 'mail', input: 'name="email" type="email" required placeholder="tu@correo.com"', error: 'Escribe un correo válido' }),
    field({ label: 'Contraseña', id: 'al-clave', input: 'name="password" type="password" minlength="8" required', end: EYE, error: 'Mínimo 8 caracteres' }),
    field({ label: 'Repite la contraseña', id: 'al-clave2', input: 'name="password2" type="password" data-match="password" required', end: EYE, error: 'No es igual que la contraseña' }),
    field({ label: 'Fecha de nacimiento', id: 'al-fecha', req: true, input: 'name="nacimiento" type="date" required', error: 'Elige una fecha' }),
    check('Acepto los términos', 'name="terminos" required'),
    submit('Crear cuenta'),
].join('\n'))}
</form>
<pre id="al-datos">—</pre>`,
            js: `const form = document.getElementById('al-form');
${FORM_JS('al-datos')}`,
        },
        {
            note: 'Un error es la clase `field-error` y su texto en `field-msg`.',
            script: '`fastle.setErrors(form, { campo: texto })` los pone, y se quitan al corregir el campo.',
            html: `<form class="form" id="pe-form" style="max-width:420px">
${indent([
    field({ label: 'Usuario', id: 'pe-usuario', input: 'name="usuario" value="ana" minlength="3" required', error: 'Mínimo 3 letras' }),
    field({ label: 'Edad', id: 'pe-edad', input: 'name="edad" type="number" min="18" value="16"', error: 'Mínimo 18 años' }),
].join('\n'))}
  <button class="btn" type="submit">Guardar</button>
</form>`,
            js: `const form = document.getElementById('pe-form');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  // Lo que respondería tu API
  await new Promise((ok) => setTimeout(ok, 300));
  fastle.setErrors(form, { usuario: 'Ese usuario ya existe' });
});`,
        },
    ],
    alert: [
        {
            note: 'Se abren con `popovertarget` y se van solos. `--alert-time` es lo que duran.',
            script: 'Se cierran al pulsarlos y se pueden volver a abrir al momento. Desde código: `fastle.showAlert(\'Guardado\', \'success\')`.',
            html: `<button class="btn btn-success" popovertarget="av-ok">Guardado</button>
<button class="btn btn-danger" popovertarget="av-error">Error</button>
<button class="btn btn-warning" popovertarget="av-titulo">Aviso con título</button>
<button class="btn btn-info btn-subtle" popovertarget="av-abajo">Subtle abajo</button>

<div class="alert alert-success" popover id="av-ok" role="status">
  <span class="alert-icon">${icon('check')}</span>
  <div class="alert-text">Cambios guardados</div>
</div>
<div class="alert alert-danger" popover id="av-error" role="alert" style="--alert-time:5s">
  <div class="alert-text">Sin conexión con el servidor</div>
</div>
<div class="alert alert-warning" popover id="av-titulo" role="alert">
  <span class="alert-icon">${icon('alert-triangle')}</span>
  <div class="alert-text"><div class="alert-title">Atención</div>Tu plan caduca mañana. Renuévalo para no perder tus datos.</div>
</div>
<div class="alert alert-info alert-subtle alert-bottom" popover id="av-abajo" role="status">
  <div class="alert-text">Aviso suave, abajo</div>
</div>`,
        },
        `<div class="alert alert-info" role="status">
  <span class="alert-icon">${icon('info')}</span>
  <div class="alert-text"><div class="alert-title">Novedad</div>Ya puedes exportar a PDF.</div>
</div>
<div class="alert alert-success alert-subtle" role="status">
  <span class="alert-icon">${icon('check')}</span>
  <div class="alert-text">Pago recibido. Gracias.</div>
  <label class="alert-close"><input type="checkbox" aria-label="Cerrar aviso">${icon('x')}</label>
</div>
<div class="alert alert-danger alert-subtle" role="alert">
  <div class="alert-text"><div class="alert-title">Error</div>No se pudo conectar.</div>
  <label class="alert-close"><input type="checkbox" aria-label="Cerrar aviso">${icon('x')}</label>
</div>`,
    ],
    toast: [
        {
            note: 'Sale, espera y se va. `--toast-time` es lo que dura.',
            script: 'Se puede volver a abrir al momento. Desde código, y varios a la vez: `fastle.showToast(\'Guardado\')`.',
            html: `<button class="btn" popovertarget="to-guardado">Guardar</button>
<button class="btn btn-danger btn-outline" popovertarget="to-borrado">Borrar</button>

<div class="toast toast-success toast-auto" popover id="to-guardado" role="status">Guardado</div>
<div class="toast toast-danger toast-auto" popover id="to-borrado" role="status">Borrado</div>`,
        },
        `<button class="btn btn-outline" popovertarget="to-arriba">Avisar arriba</button>

<div class="toast toast-top toast-auto" popover id="to-arriba" role="status" style="--toast-time:2s">Aquí arriba</div>`,
    ],
    spinner: [
        `<span class="spinner spinner-sm" role="status" aria-label="Cargando"></span>
<span class="spinner" role="status" aria-label="Cargando"></span>
<span class="spinner spinner-lg spinner-secondary" role="status" aria-label="Cargando"></span>
<span class="spinner spinner-xl spinner-success" role="status" aria-label="Cargando"></span>`,
        {
            note: 'Con `--time` se va solo.',
            script: '`fastle.withSpinner(promesa, texto)` lo enseña hasta que termina la promesa. También están `showSpinner` y `hideSpinner`.',
            html: `<button class="btn" popovertarget="sp-cargando">Pantalla completa (2 s)</button>
<button class="btn btn-outline" id="sp-tarea">Hasta que termine</button>

<div class="spinner-cover" popover="manual" id="sp-cargando" role="status" style="--time:2s">
  <div class="spinner-cover-box"><span class="spinner spinner-lg"></span> Conectando…</div>
</div>`,
            js: `document.getElementById('sp-tarea').onclick = () =>
  fastle.withSpinner(new Promise((ok) => setTimeout(ok, 1500)), 'Guardando…');`,
        },
    ],
    progress: [
        {
            note: 'El valor va de 0 a 1 en `--p`. Con `progress-percent` el número sale de ahí, y `data-text` pone otro texto.',
            html: [
                bar(.4, 'progress-percent'), bar(.65, 'progress-success progress-lg progress-percent'), bar(.3, 'progress-secondary', ' data-text="3 de 10 archivos"'),
                '<div class="progress progress-info progress-indeterminate" role="progressbar" aria-label="Cargando"><div class="progress-fill"></div></div>',
                bar(.8, 'progress-danger progress-sm progress-square progress-percent'),
            ].join('\n'),
        },
        {
            note: 'Cambia `--p` y se mueven la barra y el número.',
            html: `${bar(0, 'progress-lg progress-percent', ' id="pr-barra"')}
<div><button class="btn btn-outline btn-sm" id="pr-subir">Subir archivo</button></div>`,
            js: `const barra = document.getElementById('pr-barra');
document.getElementById('pr-subir').onclick = () => {
  let valor = 0;
  barra.style.setProperty('--p', 0);
  const t = setInterval(() => {
    valor += 10;
    barra.style.setProperty('--p', valor / 100);
    barra.ariaValueNow = valor;
    if (valor >= 100) clearInterval(t);
  }, 200);
};`,
        },
    ],
    skeleton: [`<div style="display:flex;gap:22px;align-items:center">
  <div class="skeleton-block skeleton-circle"></div>
  <div style="flex:1;display:grid;gap:8px">
    <div class="skeleton-block skeleton-text"></div>
    <div class="skeleton-block skeleton-text" style="width:60%"></div>
  </div>
</div>
<div class="skeleton-block skeleton-wave skeleton-round" style="height:90px"></div>
<div style="display:grid;grid-template-columns:30% 1fr;gap:8px">
  <div class="skeleton-block"></div>
  <div class="skeleton-block"></div>
  <div class="skeleton-block" style="grid-column:1/-1;height:40px"></div>
</div>`],
    badge: [`<span class="badge">Nuevo</span>
<span class="badge badge-success">Pagado</span>
<span class="badge badge-warning">Pendiente</span>
<span class="badge badge-danger badge-solid">Vencido</span>
<span class="badge badge-secondary badge-outline">Beta</span>
<span class="badge badge-info badge-lg">Grande</span>`],
    modal: [
        {
            note: 'Se abre con `popovertarget` y se cierra al pulsar fuera, con Esc o con otro botón.',
            script: 'Lleva el foco dentro y no lo deja salir. Lanza `close` con el `value` del botón que lo cierra. También se abre con `fastle.showModal(\'mo-borrar\')`.',
            html: `<div><button class="btn btn-danger btn-outline" popovertarget="mo-borrar">${icon('trash')} Borrar proyecto</button></div>
<pre id="mo-resultado">—</pre>

<div class="modal modal-anim-scale" popover id="mo-borrar" role="dialog" aria-label="¿Borrar el proyecto?">
  <div class="modal-panel">
    <div class="modal-header">
      <span class="modal-title">¿Borrar el proyecto?</span>
      <button class="modal-close" popovertarget="mo-borrar" aria-label="Cerrar">${icon('x')}</button>
    </div>
    <div class="modal-body">
      <p style="margin:0 0 16px">Se borrarán sus 12 archivos. Esta acción no se puede deshacer.</p>
${indent(field({ label: 'Escribe BORRAR para confirmar', id: 'mo-confirmar', input: 'placeholder="BORRAR"' }), '      ')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" popovertarget="mo-borrar" value="cancelar">Cancelar</button>
      <button class="btn btn-danger" popovertarget="mo-borrar" value="borrar">${icon('trash')} Borrar</button>
    </div>
  </div>
</div>`,
            js: `document.getElementById('mo-borrar').addEventListener('close', (e) => {
  document.getElementById('mo-resultado').textContent = 'close → ' + e.detail.result;
});`,
        },
        {
            note: 'Con `popover="manual"` no se cierra al pulsar fuera ni con Esc.',
            html: `<button class="btn btn-outline" popovertarget="mo-hoja">Hoja inferior</button>
<button class="btn btn-outline" popovertarget="mo-panel">Panel lateral</button>
<button class="btn btn-outline" popovertarget="mo-fijo">Pequeño estático</button>

<div class="modal modal-bottom" popover id="mo-hoja" role="dialog" aria-label="Hoja inferior">
  <div class="modal-panel">
    <div class="modal-header"><span class="modal-title">Hoja inferior</span></div>
    <div class="modal-body">Sube desde abajo, como en las apps del móvil.</div>
  </div>
</div>

<div class="modal modal-right modal-anim-slideLeft" popover id="mo-panel" role="dialog" aria-label="Filtros">
  <div class="modal-panel">
    <div class="modal-header"><span class="modal-title">Filtros</span></div>
    <div class="modal-body" style="display:grid;gap:12px;align-content:start">
${indent([check('Solo activos', 'checked'), check('Con archivos'), toggle('Notificar cambios')].join('\n'), '      ')}
    </div>
    <div class="modal-footer"><button class="btn w-full" popovertarget="mo-panel">Aplicar</button></div>
  </div>
</div>

<div class="modal modal-sm" popover="manual" id="mo-fijo" role="dialog" aria-label="Estático">
  <div class="modal-panel">
    <div class="modal-header"><span class="modal-title">Estático</span></div>
    <div class="modal-body">Ni el clic fuera ni Esc lo cierran: solo el botón.</div>
    <div class="modal-footer"><button class="btn" popovertarget="mo-fijo">Entendido</button></div>
  </div>
</div>`,
        },
        {
            script: '`fastle.openModal` crea el modal y devuelve una promesa con el resultado.',
            html: `<div><button class="btn btn-subtle" id="mo-crear">openModal({…})</button></div>
<pre id="mo-valor">—</pre>`,
            js: `document.getElementById('mo-crear').onclick = async () => {
  const modal = fastle.openModal({
    label: 'Creado con openModal',
    size: 'sm',
    children: 'Hola, Ana. Este modal no estaba en el HTML.',
    footer: ({ close }) => Object.assign(document.createElement('button'), { className: 'btn', textContent: 'Devolver 42', onclick: () => close(42) }),
  });
  document.getElementById('mo-valor').textContent = 'result → ' + (await modal.result);
};`,
        },
    ],
    menu: [
        {
            note: 'El menú y su submenú son dos `popover`, uno dentro del otro.',
            script: 'Se mueve con las flechas o con una letra, abre el submenú al pasar el ratón, se cierra al elegir y lanza `select`.',
            html: `<div><button class="btn btn-outline" popovertarget="me-acciones" style="anchor-name:--acciones">Opciones ${icon('chevron-down')}</button></div>
<pre id="me-elegido">Elige algo…</pre>

<div class="menu-panel" popover id="me-acciones" aria-label="Acciones del archivo" style="position-anchor:--acciones">
  <div class="menu-label">Archivo</div>
  <button class="menu-row" value="editar">${icon('edit')} Editar <kbd>⌘E</kbd></button>
  <button class="menu-row" value="duplicar">${icon('copy')} Duplicar <kbd>⌘D</kbd></button>
  <button class="menu-row menu-more" popovertarget="me-compartir" popovertargetaction="show" style="anchor-name:--compartir">${icon('share')} Compartir</button>
  <div class="menu-panel menu-side" popover id="me-compartir" aria-label="Compartir" style="position-anchor:--compartir">
    <button class="menu-row" value="correo">${icon('mail')} Por correo</button>
    <button class="menu-row" value="enlace">${icon('link')} Copiar enlace</button>
  </div>
  <button class="menu-row" disabled>${icon('archive')} Archivar</button>
  <hr class="menu-divider">
  <button class="menu-row menu-danger" value="borrar">${icon('trash')} Borrar</button>
</div>`,
            js: `document.getElementById('me-acciones').addEventListener('select', (e) => {
  document.getElementById('me-elegido').textContent = 'select → ' + e.detail.value;
});`,
        },
        `<button class="btn btn-secondary" popovertarget="me-cuenta" style="anchor-name:--cuenta">${icon('user')} Mi cuenta</button>
<button class="btn btn-ghost" popovertarget="me-arriba" style="anchor-name:--arriba">Hacia arriba</button>

<div class="menu-panel" popover id="me-cuenta" style="position-anchor:--cuenta">
  <div class="menu-label">Ana García</div>
  <a class="menu-row" href="#menu-1">${icon('user')} Perfil</a>
  <a class="menu-row" href="#menu-1">${icon('settings')} Ajustes <kbd>⌘,</kbd></a>
  <button class="menu-row menu-more" popovertarget="me-tema" style="anchor-name:--tema">${icon('sun')} Tema</button>
  <div class="menu-panel menu-side" popover id="me-tema" style="position-anchor:--tema">
    <button class="menu-row" popovertarget="me-cuenta">Claro</button>
    <button class="menu-row" popovertarget="me-cuenta">Oscuro</button>
  </div>
  <hr class="menu-divider">
  <button class="menu-row menu-danger" popovertarget="me-cuenta">${icon('log-out')} Cerrar sesión</button>
</div>
<div class="menu-panel menu-up" popover id="me-arriba" style="position-anchor:--arriba">
  <button class="menu-row" popovertarget="me-arriba">Primero</button>
  <button class="menu-row" popovertarget="me-arriba">Segundo</button>
</div>`,
    ],
    tooltip: [{
        note: 'Sale al pasar el ratón, tras `--tip-delay`, o con el foco. Con `tip-press`, al pulsar, y dura `--tip-time`.',
        script: 'Si no cabe, sale por el otro lado. Esc lo cierra.',
        html: ([['', 'btn-outline', 'Top', 'Arriba (por defecto)'], ['tip-bottom', 'btn-outline', 'Bottom', 'Debajo'], ['tip-right', 'btn-outline', 'Right', 'A la derecha'],
            ['tip-start', 'btn-ghost', `${icon('info')} Info`, 'Se guarda solo cada 5 minutos; no hace falta pulsar Guardar.'], ['tip-press', '', `${icon('copy')} Copiar (al pulsar)`, '¡Copiado!']] as const)
            .map(([side, look, text, label], i) => `<span class="tip${side ? ` ${side}` : ''}">
  <button class="btn${look ? ` ${look}` : ''}" aria-describedby="ti-${i}">${text}</button>
  <span class="tooltip" role="tooltip" id="ti-${i}">${label}</span>
</span>`).join('\n'),
    }],
    card: [`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:20px;align-items:start">
  <div class="card">
    <div class="card-header"><span class="badge">Popular</span></div>
    <div class="card-body">
      <p class="color-muted">Plan Pro</p>
      <div style="font-size:32px;font-weight:700;margin:4px 0 8px">9 €<small class="color-muted" style="font-size:14px"> /mes</small></div>
      <p class="color-muted">Todo lo del plan gratis, sin límites.</p>
    </div>
    <div class="card-footer"><button class="btn w-full">Elegir ${icon('arrow-right')}</button></div>
  </div>
  <div class="card card-outline">Tarjeta outline, sin cabecera ni pie.</div>
  <div class="card card-filled">
    <div class="card-body">Tarjeta filled.</div>
    <div class="card-footer">
      <button class="btn btn-ghost">Cancelar</button>
      <button class="btn">Aceptar</button>
    </div>
  </div>
  <div class="card card-elevated card-sm">Elevated y pequeña (card-sm).</div>
</div>`],
    collapse: [`<details class="collapse" open>
  <summary class="collapse-title">Detalles del envío</summary>
  <div class="collapse-content">Llega en 24-48 h laborables. Envío gratis desde 50 €.</div>
</details>
<details class="collapse collapse-filled">
  <summary class="collapse-title">Variante filled</summary>
  <div class="collapse-content">Contenido de la variante filled.</div>
</details>
<details class="collapse" inert>
  <summary class="collapse-title">Desactivado</summary>
  <div class="collapse-content">No se abre.</div>
</details>`],
    accordion: [{
        note: 'Con el mismo `name` solo hay uno abierto. Sin `name`, pueden estar varios.',
        script: 'Las flechas van de un título a otro. Lanza `fs-change` con el que está abierto.',
        html: `<div class="accordion">
  <details class="collapse" name="css-faq" open>
    <summary class="collapse-title">¿Hacéis envíos internacionales?</summary>
    <div class="collapse-content">Sí, a toda Europa y América.</div>
  </details>
  <details class="collapse" name="css-faq">
    <summary class="collapse-title">¿Puedo devolver un pedido?</summary>
    <div class="collapse-content">Tienes 30 días para devolverlo sin coste.</div>
  </details>
  <details class="collapse" name="css-faq">
    <summary class="collapse-title">¿Cómo pago?</summary>
    <div class="collapse-content">Tarjeta, transferencia o Bizum.</div>
  </details>
</div>
<pre id="ac-indice">index: 0</pre>`,
        js: `document.querySelector('.accordion').addEventListener('fs-change', (e) => {
  document.getElementById('ac-indice').textContent = 'index: ' + e.detail.index;
});`,
    }],
    carousel: [
        {
            note: 'Se desliza con el dedo, el ratón o el teclado.',
            script: 'Pone las flechas y los puntos, y lanza `index-change`. `data-loop` vuelve al principio y `data-autoplay="4000"` pasa solo.',
            html: carousel('ca-destacados', 'Destacados', '', `${slideBox('1', 'primary')}\n${slideBox('2', 'secondary')}\n${slideBox('3', 'success')}`, { loop: true }) + '\n<pre id="ca-cual">Diapositiva 1 de 3</pre>',
            js: `document.getElementById('ca-destacados').addEventListener('index-change', (e) => {
  document.getElementById('ca-cual').textContent = 'Diapositiva ' + (e.detail.index + 1) + ' de 3';
});`,
        },
        {
            script: 'Las pestañas van a su diapositiva y se marcan al deslizar.',
            html: carousel('ca-pestanas', 'Productos', 'carousel-secondary', `${slideBox('Novedades', 'info')}\n${slideBox('Ofertas', 'secondary')}\n${slideBox('Top', 'success')}`, { tabs: ['Novedades', 'Ofertas', 'Más vendidos'] }),
        },
        {
            note: '`--per` son las que se ven a la vez y `--gap`, la separación. `carousel-scale` encoge las de los lados.',
            script: 'Hace ese efecto también en Firefox, donde el CSS todavía no puede.',
            html: carousel('ca-varias', 'Letras', '', [['A', 'primary'], ['B', 'secondary'], ['C', 'success'], ['D', 'info'], ['E', 'warning']].map(([t, c]) => slideBox(t, c)).join('\n'), { track: ' carousel-scale', style: '--per:2.3;--gap:12px' }),
        },
    ],
    breadcrumbs: [
        `<nav class="breadcrumbs" aria-label="Ruta">
  <a href="#breadcrumbs-0">${icon('home')}&nbsp;Inicio</a>
  <a href="#breadcrumbs-0">Productos</a>
  <span aria-current="page">Zapatillas</span>
</nav>
<nav class="breadcrumbs breadcrumbs-arrows breadcrumbs-secondary" aria-label="Pasos">
  <a href="#breadcrumbs-0">Carrito</a>
  <a href="#breadcrumbs-0">Envío</a>
  <a href="#breadcrumbs-0">Pago</a>
  <span aria-current="step">Confirmar</span>
</nav>`,
        `<nav class="breadcrumbs breadcrumbs-slash breadcrumbs-underline" aria-label="Ruta">
  <a href="#breadcrumbs-1">Proyectos</a>
  <button popovertarget="mi-proyectos" style="anchor-name:--proyectos">Fastle ${icon('chevron-down')}</button>
  <span aria-current="page">Componentes</span>
</nav>
<div class="menu-panel" popover id="mi-proyectos" style="position-anchor:--proyectos">
  <a class="menu-row" href="#breadcrumbs-1">Tienda</a>
  <a class="menu-row" href="#breadcrumbs-1"><b>Fastle</b></a>
  <a class="menu-row" href="#breadcrumbs-1">youricons</a>
</div>

<nav class="breadcrumbs breadcrumbs-chips" aria-label="Ruta larga">
  <a href="#breadcrumbs-1">Inicio</a>
  <button popovertarget="mi-largo" style="anchor-name:--largo" aria-label="Más">${icon('more-horizontal')}</button>
  <a href="#breadcrumbs-1">Running</a>
  <span class="breadcrumbs-current" aria-current="page">Pegasus 41</span>
</nav>
<div class="menu-panel" popover id="mi-largo" style="position-anchor:--largo">
  <a class="menu-row" href="#breadcrumbs-1">Tienda</a>
  <a class="menu-row" href="#breadcrumbs-1">Hombre</a>
  <a class="menu-row" href="#breadcrumbs-1">Calzado</a>
</div>`,
    ],
    'read-more': [{
        note: 'Se abre y se recoge con CSS. `--lines` son las líneas que se ven o, con `read-more-tall`, `--height` es el alto.',
        script: 'Quita el enlace si el texto cabe entero.',
        html: `<div class="read-more" style="--lines:2">
  <div class="read-more-text">Unas zapatillas ligeras para correr todos los días, en asfalto o en caminos de tierra. La suela agarra bien con lluvia y la malla deja pasar el aire, así que el pie no se calienta en los trayectos largos. Vienen con dos plantillas, una blanda y otra más firme, y se pueden lavar a máquina en un programa corto con agua fría.</div>
  <label class="read-more-toggle" data-more="Leer más" data-less="Leer menos"><input type="checkbox" aria-label="Leer más">${icon('chevron-down')}</label>
</div>
<div class="read-more read-more-inline" style="--lines:2">
  <div class="read-more-text">Llegó en dos días y la talla es la de siempre. Las uso para ir a trabajar y para correr los fines de semana, y después de tres meses la suela sigue como nueva. Lo único que cambiaría son los cordones, que se sueltan si no haces doble nudo. Por lo demás, muy contenta: ya he pedido otro par en azul para mi hermano.</div>
  <label class="read-more-toggle" data-more="Leer más" data-less="Leer menos"><input type="checkbox" aria-label="Leer más"></label>
</div>
<div class="read-more read-more-tall read-more-soft read-more-float" style="--height:60px">
  <div class="read-more-text">
    <p style="margin:0 0 8px">Se envía en 24 horas desde nuestro almacén, con seguimiento.</p>
    <p style="margin:0 0 8px">Si no te quedan bien, tienes 30 días para devolverlas gratis.</p>
    <p style="margin:0">Tercer párrafo, que solo se ve al desplegar.</p>
  </div>
  <label class="read-more-toggle" data-more="Leer más" data-less="Leer menos"><input type="checkbox" aria-label="Leer más">${icon('chevron-down')}</label>
</div>`,
    }],
    stagger: [
        {
            note: 'Ocultar es una casilla y Repetir, un botón con `stagger-replay`: todo es CSS. El orden se cambia con `stagger-center` o `stagger-reverse`.',
            script: 'Con `data-in-view` espera a que se vea en la pantalla.',
            html: `<div style="display:grid;gap:16px">
  <div class="stagger-toggle flex gap-2">
    <label class="btn btn-outline btn-sm"><input type="checkbox" style="position:absolute;opacity:0">Mostrar / ocultar</label>
    <button class="btn btn-ghost btn-sm stagger-replay">Repetir</button>
  </div>
  <div class="stagger-in stagger-center" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
    <div class="card card-sm">Uno</div>
    <div class="card card-sm">Dos</div>
    <div class="card card-sm">Tres</div>
    <div class="card card-sm">Cuatro</div>
  </div>
</div>`,
        },
        {
            note: '`stagger-left` es otra entrada. También hay `down`, `right`, `fade`, `scale`, `zoom` y `flip`. `--step` es lo que espera cada uno.',
            html: `<div class="stagger-in stagger-left" style="--step:60ms;display:grid;gap:8px">
  <div class="alert alert-info alert-subtle">Primero</div>
  <div class="alert alert-success alert-subtle">Segundo</div>
  <div class="alert alert-warning alert-subtle">Tercero</div>
</div>`,
        },
    ],
    table: [
        {
            note: 'Desplegar y resaltar filas es solo CSS.',
            script: 'Ordena con `data-sort`, elige todas con la casilla de arriba y pone las páginas con `data-page-size`. Lanza `selection-change`.',
            html: `<div class="table-wrap table-scroll">
  <table class="table table-striped" id="ta-pedidos" data-page-size="6">
    <thead>
      <tr>
        <th rowspan="2" aria-label="Desplegar"></th>
        <th rowspan="2"><input type="checkbox" aria-label="Elegir todas"></th>
        ${sortable('Nº', 'id', ' rowspan="2"')}
        ${sortable('Cliente', 'cliente', ' rowspan="2"')}
        ${sortable('Fecha', 'fecha', ' rowspan="2"', 'descending')}
        <th rowspan="2">Estado</th>
        <th colspan="2" class="table-group">Importe</th>
      </tr>
      <tr>${sortable('Base', 'base', ' class="table-num"')}<th class="table-num">IVA</th></tr>
    </thead>
${ORDERS.map((o) => `    <tbody data-id="${o.id}" data-cliente="${o.cliente}" data-fecha="${o.fecha}" data-base="${o.base}">
      <tr><td><input type="checkbox" class="table-open" aria-label="Ver más de #${o.id}"></td><td><input type="checkbox" aria-label="Elegir #${o.id}"></td><td>#${o.id}</td><td>${o.cliente}</td><td>${o.fecha}</td><td>${badge(o.estado, o.color)}</td><td class="table-num">${eur(o.base)}</td><td class="table-num">${eur(o.iva)}</td></tr>
      <tr class="table-detail"><td colspan="8">Ciudad: ${o.ciudad} · Total con IVA: ${eur(o.base + o.iva)}</td></tr>
    </tbody>`).join('\n')}
    <tfoot><tr><td colspan="5"></td><td>Total</td><td class="table-num">${eur(ORDERS.reduce((a, o) => a + o.base, 0))}</td><td class="table-num">${eur(ORDERS.reduce((a, o) => a + o.iva, 0))}</td></tr></tfoot>
  </table>
</div>
<pre id="ta-elegidas">Selecciona filas…</pre>`,
            js: `document.getElementById('ta-pedidos').addEventListener('selection-change', (e) => {
  const { keys } = e.detail;
  document.getElementById('ta-elegidas').textContent = keys.length ? 'Elegidos: ' + keys.join(', ') : 'Selecciona filas…';
});`,
        },
        {
            note: '`table-fixed` deja la cabecera quieta.',
            script: '`fastle.load` pide más filas al llegar al final. Si la tabla ya trae algunas, sigue desde ahí.',
            html: `<div class="table-wrap table-scroll" id="ta-api" style="max-height:260px" tabindex="0" role="region" aria-label="Movimientos">
  <table class="table table-sm table-fixed">
    <thead><tr><th>Fecha</th><th>Concepto</th><th>Cuenta</th><th class="table-num">Importe</th></tr></thead>
    <tbody>
${MOVES.map(([d, a, b, c]) => a ? `      <tr><td>2025-05-${d}</td><td>${a}</td><td>${b}</td><td class="table-num${c.startsWith('-') ? ' table-minus' : ''}">${c}</td></tr>` : `      <tr class="table-sum"><td colspan="3">${b}</td><td class="table-num">${c}</td></tr>`).join('\n')}
    </tbody>
  </table>
</div>`,
            js: `fastle.load('ta-api', {
  pageSize: 10,
  // Tu API: aquí, una espera y unas filas
  async fetch({ offset, pageSize }) {
    await new Promise((ok) => setTimeout(ok, 500));
    const data = Array.from({ length: pageSize }, (_, i) => ({
      fecha: '2025-06-' + String(1 + ((offset + i) % 28)).padStart(2, '0'),
      concepto: ['Venta', 'Devolución', 'Comisión', 'Envío'][i % 4],
      cuenta: ['Caja', 'Banco', 'Tarjeta'][i % 3],
      importe: 20 + (i * 17) % 180,
    }));
    return { data, total: 60 };
  },
  render: (m) => '<tr><td>' + m.fecha + '</td><td>' + m.concepto + '</td><td>' + m.cuenta + '</td><td class="table-num">' + m.importe + ',00 €</td></tr>',
});`,
        },
        {
            note: 'Con `table-scroll` la cabecera se queda fija. Todas las filas están en la página: para miles, usa el componente, que solo pinta las que se ven.',
            html: `<div class="table-wrap table-scroll" style="max-height:320px">
  <table class="table table-striped">
    <thead><tr><th>Nº</th><th>Cliente</th><th class="text-right">Total</th></tr></thead>
    <tbody>
${Array.from({ length: 30 }, (_, i) => `      <tr><td>${i + 1}</td><td>Cliente ${i + 1}</td><td class="text-right">${(i * 37) % 900} €</td></tr>`).join('\n')}
    </tbody>
  </table>
</div>`,
        },
        `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;align-items:start">
  <div class="table-wrap">
    <table class="table table-sm" aria-busy="true">
      <thead><tr><th>Cliente</th><th class="table-num">Total</th></tr></thead>
      <tbody>
${Array(5).fill('        <tr><td colspan="2"><div class="skeleton-block"></div></td></tr>').join('\n')}
      </tbody>
    </table>
  </div>
  <div class="table-wrap">
    <table class="table table-sm">
      <thead><tr><th>Cliente</th><th class="table-num">Total</th></tr></thead>
      <tbody><tr><td colspan="2" class="table-none">Todavía no hay pedidos</td></tr></tbody>
    </table>
  </div>
</div>`,
    ],
    filter: [{
        note: 'Los filtros son campos normales en un `<form>`, y las filas llevan sus datos en `data-`.',
        script: '`data-filter` es el `id` de la tabla o la lista. Cada campo busca en el `data-` que se llama como su `name`; `data-in`, `data-from` y `data-to` eligen otro. Las etiquetas salen en `data-chips`.',
        html: `<form class="form" id="fi-form" data-filter="fi-tabla" style="gap:8px">
  <div class="field field-sm"><div class="field-control"><span class="field-icon">${icon('search')}</span><input type="search" name="q" data-in="cliente,ciudad" data-label="Buscar" placeholder="Buscar cliente o ciudad…" aria-label="Buscar cliente o ciudad"></div></div>
${indent([
    field({ label: 'Estado', id: 'fi-estado', classes: 'field-sm', control: '<select id="fi-estado" name="estado">\n  <option value="">Selecciona</option>\n  <option selected>Pagado</option>\n  <option>Pendiente</option>\n  <option>Vencido</option>\n</select>' }),
    `<div class="field field-sm" role="group" aria-label="Periodo">
  <span class="field-label">Periodo</span>
  <div class="field-control date-range">
    <input type="date" name="desde" data-placeholder="Selecciona" data-from="fecha" data-label="Desde" aria-label="Desde">
    <span class="color-muted">-</span>
    <input type="date" name="hasta" data-to="fecha" data-label="Hasta" aria-label="Hasta">
  </div>
</div>`,
].join('\n'))}
  <div class="field field-sm">
    <span class="field-label" id="fi-ciudades-l">Ciudades</span>
    <div class="field-control" style="anchor-name:--ciudades">
      <span class="field-icon">${icon('search')}</span>
      <button class="select-trigger" type="button" popovertarget="fi-ciudades" aria-labelledby="fi-ciudades-l fi-ciudades-v"><span class="field-value field-ph" id="fi-ciudades-v" data-placeholder="Selecciona">Selecciona</span></button>
    </div>
    <div class="options-panel" popover id="fi-ciudades" style="position-anchor:--ciudades">
${CITIES.map((c) => `      <label class="options-opt"><input type="checkbox" name="ciudad" value="${c}"><span class="options-box">${icon('check')}</span><span class="options-lbl">${c}</span></label>`).join('\n')}
    </div>
  </div>
  <button class="btn btn-outline btn-sm" type="reset">Limpiar filtros</button>
</form>
<div class="filter-chips" data-chips="fi-form"></div>
<div class="table-wrap table-scroll" style="max-height:300px">
  <table class="table table-sm table-bordered table-fixed" id="fi-tabla">
    <thead><tr>${sortable('Cliente', 'cliente')}${sortable('Ciudad', 'ciudad')}${sortable('Fecha', 'fecha')}<th>Estado</th><th class="table-num">Total</th></tr></thead>
    <tbody>
${ALL_ORDERS.map((o) => `      <tr data-cliente="${o.cliente}" data-ciudad="${o.ciudad}" data-fecha="${o.fecha}" data-estado="${o.estado}"><td>${o.cliente}</td><td>${o.ciudad}</td><td>${o.fecha}</td><td>${badge(o.estado, o.color)}</td><td class="table-num">${eur(o.base + o.iva)}</td></tr>`).join('\n')}
    </tbody>
    <tfoot data-empty hidden><tr><td colspan="5" class="table-none">Ningún pedido con esos filtros</td></tr></tfoot>
  </table>
</div>`,
    }],
    'async-list': [
        {
            note: 'La rejilla y los estados son CSS.',
            script: '`fastle.load` pide cada página al llegar al final y pone los esqueletos, el spinner y el botón de reintentar.',
            html: `<div style="display:flex;gap:12px;align-items:center">
  <div class="field" style="flex:1"><div class="field-control"><span class="field-icon">${icon('search')}</span><input type="search" id="li-buscar" placeholder="Buscar clientes…" aria-label="Buscar clientes"></div></div>
  <button class="btn btn-outline btn-sm" id="li-recargar">${icon('refresh')} Recargar</button>
</div>
<div class="list-scroll" id="li-caja" style="--height:320px" tabindex="0" role="region" aria-label="Clientes">
  <ul class="list list-grid" style="--min:240px"></ul>
  <div class="list-status list-empty">Sin resultados</div>
  <div class="list-status" role="status"></div>
</div>`,
            js: `const NOMBRES = ['Lucía Fernández', 'Álvaro Gómez', 'Marta Ruiz', 'Javier Morales', 'Carmen López', 'Diego Navarro', 'Sofía Herrera'];
const CIUDADES = ['Madrid', 'Sevilla', 'Valencia', 'Bilbao', 'Málaga'];
const clientes = Array.from({ length: 50 }, (_, i) => ({ nombre: NOMBRES[i % 7], ciudad: CIUDADES[(i * 5) % 5], pedidos: 1 + (i * 7) % 23 }));

const lista = fastle.load('li-caja', {
  pageSize: 12,
  endText: 'No hay más clientes',
  // Tu API: aquí, una espera y un filtro sobre el array
  async fetch({ offset, pageSize, params }) {
    await new Promise((ok) => setTimeout(ok, 600));
    const q = (params.q ?? '').toLowerCase();
    const todos = clientes.filter((c) => (c.nombre + ' ' + c.ciudad).toLowerCase().includes(q));
    return { data: todos.slice(offset, offset + pageSize), total: todos.length };
  },
  render: (c) => '<li class="list-item"><b>' + fastle.escape(c.nombre) + '</b><small>' + fastle.escape(c.ciudad) + ' · ' + c.pedidos + ' pedidos</small></li>',
});
document.getElementById('li-buscar').addEventListener('input', (e) => lista.refresh({ q: e.target.value }));
document.getElementById('li-recargar').onclick = () => lista.refresh();`,
        },
        {
            note: '`list-empty` solo se ve cuando la lista no tiene ningún `list-item`.',
            html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px">
  <div class="list-status list-status-col" role="alert">${icon('wifi-off')} No se pudo cargar <button class="btn btn-ghost btn-sm">${icon('refresh')} Reintentar</button></div>
  <div>
    <ul class="list"></ul>
    <div class="list-status list-status-col list-empty">${icon('inbox')} Todavía no hay clientes</div>
  </div>
</div>`,
        },
    ],
    chart: [
        {
            note: 'Las líneas son un `<svg>` con los puntos de 0 a 100 (0 es arriba). Pasar el ratón por un mes y ocultar una serie desde la leyenda es solo CSS.',
            script: 'No hay que calcular los puntos: `<div data-chart=\'{"type":"line","labels":[…],"data":[…]}\'></div>` dibuja el gráfico del componente, con su zoom y sus flechas.',
            html: `<figure class="chart-box" style="--height:230px" aria-label="Ventas y gastos por mes">
  ${scale(['50.000 €', '40.000 €', '30.000 €', '20.000 €', '10.000 €'])}
  <svg class="chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <line x1="0" x2="100" y1="50" y2="50" style="--c:var(--fs-success-100)" />
    ${line(SALES, 10000, 50000, 1)}
    ${line(COSTS, 10000, 50000, 2, 'secondary')}
  </svg>
  <span class="chart-ref" style="--y:.5;--c:var(--fs-success-100)">Objetivo</span>
  <ul class="chart-names" style="--hit:46px">
${['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'].map((m, i) => `    <li data-tip="${m}&#10;Ventas: ${miles(SALES[i])} €&#10;Gastos: ${miles(COSTS[i])} €">${m}</li>`).join('\n')}
  </ul>
  <ul class="chart-keys">
    <li><label><input type="checkbox" checked>Ventas</label></li>
    <li style="--c:var(--fs-secondary-100)"><label><input type="checkbox" checked>Gastos</label></li>
  </ul>
</figure>`,
        },
        {
            note: 'En el anillo, `--slices` son los colores con el punto donde empieza y acaba cada uno, y `--hole`, el hueco.',
            html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">
  <figure class="chart-box" aria-label="Pedidos por día">
    ${scale(['4k', '3k', '2k', '1k', '0'])}
    <svg class="chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="ch-area" x2="0" y2="1"><stop stop-color="var(--fs-primary-100)" stop-opacity=".5" /><stop offset="1" stop-color="var(--fs-primary-100)" stop-opacity="0" /></linearGradient></defs>
      <path class="chart-area" style="fill:url(#ch-area)" d="${curve(DAYS, 0, 4000)}V100H0Z" />
      ${line(DAYS, 0, 4000, 1)}
    </svg>
    <ul class="chart-names">
${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d, i) => `      <li data-tip="${d}: ${miles(DAYS[i])}">${d}</li>`).join('\n')}
    </ul>
  </figure>
  <figure style="margin:0;display:grid;justify-items:center" role="img" aria-label="Facturas: 48 pagadas, 12 pendientes y 5 vencidas">
    <div class="chart-donut" style="--size:188px;--hole:62%;--slices:var(--fs-success-100) 0 73.6%,var(--fs-surface) 0 74.1%,var(--fs-warning-100) 0 92.1%,var(--fs-surface) 0 92.6%,var(--fs-danger-100) 0 99.5%,var(--fs-surface) 0"><b>65<small>Total</small></b></div>
    <ul class="chart-keys">
      <li style="--c:var(--fs-success-100)">Pagadas <b>48</b></li>
      <li style="--c:var(--fs-warning-100)">Pendientes <b>12</b></li>
      <li style="--c:var(--fs-danger-100)">Vencidas <b>5</b></li>
    </ul>
  </figure>
</div>`,
        },
        {
            note: '`--v` va de 0 a 1 y `--c` es el color.',
            html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;align-items:start">
  <figure class="chart-box" style="--height:220px" aria-label="Por trimestre">
    ${scale(['400', '300', '200', '100', '0'])}
    <ul class="chart-columns chart-stacked">
${([['T1', 120, 40, 30], ['T2', 140, 45, 38], ['T3', 160, 52, 41], ['T4', 190, 61, 55]] as const).map(([t, a, b, c]) => `      <li title="España ${a}, Portugal ${b}, Francia ${c}"><b>${a + b + c}</b><div><i data-serie="1" style="--v:${a / 400}"></i><i data-serie="2" style="--v:${b / 400};--c:var(--fs-secondary-100)"></i><i data-serie="3" style="--v:${c / 400};--c:var(--fs-success-100)"></i></div><span>${t}</span></li>`).join('\n')}
    </ul>
    <ul class="chart-keys">
      <li><label><input type="checkbox" checked>España</label></li>
      <li style="--c:var(--fs-secondary-100)"><label><input type="checkbox" checked>Portugal</label></li>
      <li style="--c:var(--fs-success-100)"><label><input type="checkbox" checked>Francia</label></li>
    </ul>
  </figure>
  <ul class="chart-rows" style="padding-top:10px" aria-label="Por ciudad">
${([['Madrid', 1240], ['Barcelona', 1080], ['Valencia', 620], ['Sevilla', 540], ['Bilbao', 390]] as const).map(([t, v]) => `    <li style="--v:${(v / 1240).toFixed(2)}"><span>${t}</span><b>${v}</b></li>`).join('\n')}
  </ul>
</div>`,
        },
        `<div class="chart-donut chart-round" style="--v:.65"><b>65%<small>Completado</small></b></div>
<div class="chart-donut chart-round" style="--v:.82;--c:var(--fs-success-100)"><b>82%<small>Ventas</small></b></div>
<div class="chart-half chart-round" style="--v:.73;--c:var(--fs-secondary-100)"><b>73%<small>Visitas de hoy</small></b></div>
<svg class="chart-svg chart-spark" style="--height:32px;--c:var(--fs-success-100);width:160px" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Va subiendo">
  <path d="${curve([8, 9, 7, 11, 12, 10, 14, 13, 16, 15, 18], 6, 19)}" />
</svg>`,
    ],
    icon: [
        {
            note: 'Con la fuente de iconos: instala `youricons-css`, importa `fastle-ui/icons.css` y pon `yi yi-nombre`.',
            html: `<i class="yi yi-heart" style="font-size:32px;color:var(--fs-secondary-100)" aria-hidden="true"></i>
<i class="yi yi-heart yi-solid" style="font-size:32px;color:var(--fs-secondary-100)" aria-hidden="true"></i>
<i class="yi yi-star yi-duotone" style="font-size:32px;color:var(--fs-warning-100)" aria-hidden="true"></i>
<i class="yi yi-bell yi-pixel" style="font-size:32px;color:var(--fs-primary-100)" aria-hidden="true"></i>
<i class="yi yi-calendar yi-bold" style="font-size:32px" aria-hidden="true"></i>`,
        },
        `<button class="btn">${icon('rocket')} Publicar</button>
<button class="btn btn-outline">Siguiente ${icon('arrow-right')}</button>
<button class="btn btn-danger btn-subtle" aria-label="Borrar">${icon('trash')}</button>
${field({ label: 'Correo', id: 'ic-correo', icon: 'mail', input: 'type="email" placeholder="tu@correo.com"' })}`,
        {
            note: 'Cada icono es una etiqueta: cámbialo con las clases de color y tamaño, y con las de youricons (`yi-solid`, `yi-bold`).',
            html: `<button class="btn btn-outline"><i class="yi yi-heart yi-solid color-pink fs-20" aria-hidden="true"></i> Me gusta</button>
${field({ label: 'Contraseña', id: 'ic-clave', icon: 'lock', input: 'type="password" value="1234"' }).replace('yi yi-lock', 'yi yi-lock yi-bold color-primary')}
<div class="alert alert-info alert-subtle"><span class="alert-icon"><i class="yi yi-info fs-24" aria-hidden="true"></i></span><div class="alert-text">Un aviso con el icono grande</div><button class="alert-close" type="button" aria-label="Cerrar"><i class="yi yi-x color-danger" aria-hidden="true"></i></button></div>`,
        },
        {
            note: 'El estilo es una clase de cada icono.',
            html: `${field({ label: 'Estilo', id: 'ic-estilo', control: '<select id="ic-estilo">\n  <option value="yi">outline</option>\n  <option value="yi-solid">solid</option>\n  <option value="yi-duotone">duotone</option>\n  <option value="yi-sketch">sketch</option>\n</select>' }).replace('<div class="field">', '<div class="field" style="width:180px">')}
<button class="btn">${icon('heart')} Me gusta</button>
<button class="btn btn-outline">${icon('bell')} Avisos</button>`,
            js: `document.getElementById('ic-estilo').addEventListener('change', (e) => {
  for (const icono of document.querySelectorAll('.btn .yi')) {
    icono.classList.remove('yi-solid', 'yi-duotone', 'yi-sketch');
    icono.classList.add(e.target.value);
  }
});`,
        },
    ],
    'rich-text-editor': [
        {
            note: 'Un editor no se puede hacer solo con CSS: sin el script es un `<textarea>` con el HTML. Para enseñar el texto ya escrito, pon `rich-text` en un `<div>`.',
            script: 'Lo cambia por el editor del componente, con menciones y el HTML limpio al pegar. El valor sigue en el `<textarea>`, así que se envía en el formulario.',
            html: `${field({ label: 'Descripción', id: 'ed-descripcion', control: `<textarea class="rich-text-source" id="ed-descripcion" name="descripcion" placeholder="Escribe algo… (prueba @ana)" data-mentions='["ana", "andrés", "beatriz", "carlos"]'><h2>Hola 👋</h2><p>Esto es <b>negrita</b>, <i>cursiva</i> y un <a href="https://www.npmjs.com/package/fastle">enlace</a>.</p><ul class="checklist"><li data-checked="true">Portar el editor</li><li data-checked="false">Probarlo</li></ul></textarea>` })}
<pre id="ed-html">—</pre>`,
            js: `const texto = document.getElementById('ed-descripcion');
const enseñar = () => (document.getElementById('ed-html').textContent = texto.value);
texto.addEventListener('input', enseñar);
enseñar();`,
        },
        {
            script: '`data-toolbar` son los botones y `data-toolbar-position`, dónde va la barra: los mismos atributos del componente.',
            html: field({ label: 'Nota', id: 'ed-nota', classes: 'field-float field-secondary', control: '<textarea class="rich-text-source" id="ed-nota" placeholder=" " data-toolbar="bold,italic,underline,|,bulletList,checkList,|,link" data-toolbar-position="bottom" data-min-height="80"></textarea>', msg: 'Solo algunos botones' }),
        },
    ],
    'image-viewer': [{
        note: 'Sin el script las fotos se deslizan, una a una y con su título.',
        script: 'Es el visor del componente: flechas, miniaturas, zoom con la rueda, doble clic o pellizco, y arrastrar. `data-viewer` abre sus fotos a pantalla completa.',
        html: `<div class="image-viewer" id="vi-fotos" data-indicator="thumbnails">
${PHOTOS.map(([src, alt]) => `  <figure><img src="${src}" alt="${alt}"><figcaption>${alt}</figcaption></figure>`).join('\n')}
</div>
<div style="display:flex;gap:12px;align-items:center">
  <button class="btn" data-viewer="vi-fotos">${icon('expand')} Pantalla completa</button>
  <span class="color-muted" id="vi-indice">Imagen 1</span>
</div>`,
        js: `document.getElementById('vi-fotos').addEventListener('index-change', (e) => {
  document.getElementById('vi-indice').textContent = 'Imagen ' + (e.detail.index + 1);
});`,
    }],
    'image-editor': [
        {
            note: 'Editar una foto no se puede hacer con CSS: sin el script se ve la foto. Para retoques fijos están `photo`, `photo-bw`, `photo-sepia`…',
            script: 'Es el editor del componente, con todas sus herramientas. Lanza `save` con la foto editada.',
            html: `<div class="image-editor" id="ie-editor" data-src="/demo/paisaje.png" data-format="png" data-stickers="/brand/png/icon-192.png,/brand/favicon.svg">
  <img src="/demo/paisaje.png" alt="Atardecer">
</div>
<span class="color-muted" id="ie-info" role="status">Pulsa ✓ para exportar</span>
<img id="ie-resultado" alt="La foto editada" hidden style="max-width:240px;border-radius:var(--fs-radius)">`,
            js: `document.getElementById('ie-editor').addEventListener('save', (e) => {
  const r = e.detail;
  const img = document.getElementById('ie-resultado');
  img.src = URL.createObjectURL(r.blob);
  img.hidden = false;
  document.getElementById('ie-info').textContent = 'Exportada: ' + r.width + ' × ' + r.height + ' (' + Math.round(r.blob.size / 1024) + ' KB)';
});`,
        },
        {
            script: '`fastle.openImageEditor(foto)` lo abre y devuelve la foto editada, o `null` si se cancela.',
            html: `<button class="btn btn-outline" id="ie-abrir">${icon('edit')} Abrir el editor</button>
<span class="color-muted" id="ie-res" role="status"></span>`,
            js: `document.getElementById('ie-abrir').onclick = async () => {
  const r = await fastle.openImageEditor('/demo/paisaje.png', { format: 'png' });
  document.getElementById('ie-res').textContent = r ? 'Guardada: ' + r.width + ' × ' + r.height : 'Cancelado';
};`,
        },
    ],
    'pdf-viewer': [{
        note: 'Con el visor del navegador, que ya trae zoom y búsqueda. `#navpanes=0` esconde las miniaturas.',
        html: `<iframe class="pdf-frame" src="/demo/ejemplo.pdf#navpanes=0&view=FitH" title="PDF de ejemplo" loading="lazy"></iframe>
<div style="display:flex;gap:12px;align-items:center">
  <a class="btn btn-subtle" href="/demo/ejemplo.pdf" target="_blank" rel="noopener">Pantalla completa</a>
  <span class="color-muted">3 páginas</span>
</div>`,
    }],
    'file-upload': [
        {
            note: 'El <input type="file"> cubre toda la caja: soltar archivos encima ya funciona sin JavaScript.',
            script: 'Hace la lista con miniaturas, deja añadir y quitar, y mira el tipo (`accept`), `data-max-files` y `data-max-size`. Lanza `reject` con los que no valen.',
            html: upload('Fotos', 'up-fotos', 'name="fotos" accept="image/*" multiple', ' data-max-files="5" data-max-size="5MB"', 'Imágenes · máx. 5 MB · hasta 5'),
        },
        {
            note: 'El archivo se envía con el <form>. La barra de progreso de cada subida solo la tiene el componente.',
            html: upload('Documentos', 'up-docs', 'name="docs" multiple', '', ''),
        },
        `<div style="display:grid;gap:16px">
${indent([upload('Currículum', 'up-cv', 'name="cv" accept=".pdf" required', '', '', 'upload-small', 'Solo PDF'), upload('Contrato', 'up-contrato', '', '', '', 'upload-small upload-error', 'Falta el contrato firmado'), upload('Desactivado', 'up-no', 'disabled', '', '', 'upload-small')].join('\n'))}
</div>`,
    ],
    'color-picker': [
        {
            note: 'Un <input type="color"> normal: abre el selector del sistema.',
            script: 'Pone el selector del componente, con los colores de `data-swatches`. Con `data-native` se queda el del sistema.',
            html: `<div style="width:260px">
${indent(field({ label: 'Color de marca', id: 'cp-marca', control: '<input type="color" id="cp-marca" name="marca" value="#4f46e5" data-swatches="#4F46E5 #EC4899 #16A34A #F59E0B #111827">' }))}
</div>`,
        },
        {
            note: 'Los navegadores no dejan el selector abierto ni con transparencia: para eso está el componente.',
            html: `<div style="display:grid;gap:16px">
${indent(field({ label: 'Fondo', id: 'cp-fondo', control: '<input type="color" id="cp-fondo" value="#0ea5e9">' }))}
  <div id="cp-muestra" class="p-4 rounded" style="background:#0ea5e9;color:#111111">Así queda</div>
</div>`,
            js: `const muestra = document.getElementById('cp-muestra');
document.getElementById('cp-fondo').addEventListener('input', (e) => (muestra.style.background = e.target.value));`,
        },
    ],
    tabs: [
        {
            note: 'Son radios: la elegida enseña su panel solo con CSS, hasta diez pestañas, y las flechas del teclado ya funcionan. Los paneles van en el mismo orden.',
            html: tabs('tb-cuenta', [['user', 'Perfil', 'Tu nombre, tu foto y tu correo.'], ['lock', 'Seguridad', 'Contraseña y verificación en dos pasos.'], ['file', 'Facturas', 'Tus últimas doce facturas.'], ['', 'Equipo', 'Solo en el plan Pro.', 'disabled']]),
        },
        `<div style="display:grid;gap:24px">
${indent([tabs('tb-ventas', [['', 'Día', 'Ventas de hoy.'], ['', 'Semana', 'Ventas de la semana.'], ['', 'Mes', 'Ventas del mes.']], 'tabs-pill'),
        tabs('tb-plan', [['', 'Mensual', '9 € al mes.'], ['', 'Anual', '90 € al año.']], 'tabs-box tabs-full', 1),
        tabs('tb-ajustes', [['', 'General', 'Idioma y zona horaria.'], ['', 'Avisos', 'Qué te mandamos por correo.']], 'tabs-side tabs-success')].join('\n'))}
</div>`,
        {
            html: `${tabs('tb-pasos', [['', 'Datos', 'Escribe tus datos.'], ['', 'Pago', 'Elige cómo pagar.']])}
<button class="btn btn-sm w-fit" id="tb-siguiente">Ir al pago</button>`,
            js: `const [, pago] = document.querySelectorAll('input[name="tb-pasos"]');
document.getElementById('tb-siguiente').addEventListener('click', () => pago.click());
pago.addEventListener('change', () => console.log('pago'));`,
        },
    ],
    tree: [
        {
            note: 'Cada carpeta es un <details>. `aria-current` marca el elegido.',
            script: 'Añade las flechas del teclado y buscar escribiendo.',
            html: `<ul class="tree tree-lines">
  <li><details open><summary>${icon('folder')} src</summary>
    <ul>
      <li><details><summary>${icon('folder')} utils</summary>
        <ul>
          <li><a href="#base">${icon('file')} base.ts</a></li>
          <li><a href="#styles">${icon('file')} styles.ts</a></li>
        </ul>
      </details></li>
      <li><a href="#index" aria-current="true">${icon('file')} index.ts</a></li>
    </ul>
  </details></li>
  <li><a href="#package">${icon('file')} package.json</a></li>
</ul>`,
        },
        {
            note: 'Casillas normales: se envían con el <form>.',
            script: 'Marcar una carpeta marca lo que tiene dentro, y la carpeta se marca sola cuando está todo.',
            html: `<ul class="tree">
  <li><details open><summary><input type="checkbox" aria-label="Pedidos"> Pedidos</summary>
    <ul>
      <li><label><input type="checkbox" name="permiso" value="pedidos.ver" checked> Ver</label></li>
      <li><label><input type="checkbox" name="permiso" value="pedidos.crear"> Crear</label></li>
      <li><label><input type="checkbox" name="permiso" value="pedidos.borrar" disabled> Borrar</label></li>
    </ul>
  </details></li>
  <li><details><summary><input type="checkbox" aria-label="Clientes"> Clientes</summary>
    <ul>
      <li><label><input type="checkbox" name="permiso" value="clientes.ver"> Ver</label></li>
      <li><label><input type="checkbox" name="permiso" value="clientes.editar"> Editar</label></li>
    </ul>
  </details></li>
</ul>`,
        },
        {
            note: 'El evento `toggle` de <details> avisa al abrir: ahí se piden los hijos.',
            html: `<ul class="tree" id="tr-paises">
  <li><details><summary>España</summary><ul></ul></details></li>
  <li><details><summary>Francia</summary><ul></ul></details></li>
</ul>`,
            js: `const ciudades = { España: ['Madrid', 'Sevilla'], Francia: ['París', 'Lyon'] };
document.querySelectorAll('#tr-paises details').forEach((pais) => pais.addEventListener('toggle', async () => {
  const lista = pais.querySelector('ul');
  if (!pais.open || lista.children.length) return;
  await new Promise((ok) => setTimeout(ok, 700)); // aquí, tu API
  lista.innerHTML = ciudades[pais.querySelector('summary').textContent.trim()].map((c) => '<li><a href="#">' + c + '</a></li>').join('');
}, { once: true }));`,
        },
    ],
    avatar: [
        {
            note: 'Escribe las iniciales y pon la foto encima. Con `alt=""`, si no carga se ven las iniciales.',
            html: `<div class="flex flex-wrap gap-3">
  <span class="avatar avatar-pink avatar-online" role="img" aria-label="Ana López">AL<img src="/demo/paisaje.png" alt=""></span>
  <span class="avatar avatar-teal avatar-busy" role="img" aria-label="Luis Gil">LG</span>
  <span class="avatar avatar-orange avatar-square" role="img" aria-label="Marta Ruiz">MR</span>
  <span class="avatar avatar-gray" role="img" aria-label="Avatar">${icon('user')}</span>
</div>`,
        },
        `<div class="flex flex-wrap items-center gap-3">
${['avatar-xs', 'avatar-sm', '', 'avatar-lg', 'avatar-xl'].map((size) => `  <span class="avatar${size && ` ${size}`}" role="img" aria-label="Ana López">AL</span>`).join('\n')}
</div>`,
        `<div class="avatar-group" role="group" aria-label="Equipo">
  <span class="avatar avatar-pink" role="img" aria-label="Ana López">AL</span>
  <span class="avatar avatar-teal" role="img" aria-label="Luis Gil">LG</span>
  <span class="avatar avatar-orange" role="img" aria-label="Marta Ruiz">MR</span>
  <span class="avatar avatar-more">+2</span>
</div>`,
    ],
};

/** Los ejemplos de las guías y de la portada, por id */
export const GUIDE_CLASSES: Record<string, ClassVersion> = {
    'guia-idiomas': {
        note: 'Los textos los escribes tú. Con `data-t` se traducen solos.',
        script: 'Trae las mismas funciones en `fastle`: `initTranslate`, `setLang` y `t`.',
        html: `<div class="flex gap-2">
  <button class="btn btn-sm btn-outline" id="gi-es">Español</button>
  <button class="btn btn-sm btn-outline" id="gi-en">English</button>
</div>
<h3 class="h4" data-t="perfil">Tu perfil</h3>`,
        js: `fastle.setLanguages({ es: { perfil: 'Tu perfil' }, en: { perfil: 'Your profile' } });
document.getElementById('gi-es').addEventListener('click', () => fastle.setLang('es'));
document.getElementById('gi-en').addEventListener('click', () => fastle.setLang('en'));`,
    },
    'guia-inicio': `<div class="card" style="max-width:420px">
  <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
    <b>Pedido #1024</b>
    <span class="badge badge-success">Pagado</span>
  </div>
  <div class="card-body">
${indent(field({ label: 'Correo para la factura', id: 'gi-correo', icon: 'mail', input: 'type="email" value="ana@correo.com"' }), '    ')}
  </div>
  <div class="card-footer">
    <button class="btn btn-flash">Enviar factura ${icon('send')} <span class="btn-done">${icon('check')} ¡Enviada!</span></button>
  </div>
</div>`,
    'guia-frameworks': {
        note: 'Las filas marcadas se resaltan solas.',
        script: 'Ordena y elige todas.',
        html: `<div class="table-wrap table-scroll">
  <table class="table" id="gu-tabla">
    <thead><tr><th><input type="checkbox" aria-label="Elegir todas"></th>${sortable('Ciudad', 'ciudad')}${sortable('Pedidos', 'pedidos', ' class="table-num"')}</tr></thead>
    <tbody>
      <tr data-ciudad="Madrid" data-pedidos="128"><td><input type="checkbox" aria-label="Elegir Madrid"></td><td>Madrid</td><td class="table-num">128</td></tr>
      <tr data-ciudad="Bilbao" data-pedidos="54"><td><input type="checkbox" aria-label="Elegir Bilbao"></td><td>Bilbao</td><td class="table-num">54</td></tr>
    </tbody>
  </table>
</div>
<p id="gu-elegidas">Elige alguna fila</p>`,
        js: `document.getElementById('gu-tabla').addEventListener('selection-change', (e) => {
  document.getElementById('gu-elegidas').textContent = 'Elegidas: ' + e.detail.keys.length;
});`,
    },
    'guia-variables': `<div class="card" style="width:240px">
  <p>Como siempre</p>
  <button class="btn">Aceptar</button> <span class="badge">Nuevo</span>
</div>
<div class="card" style="width:240px; --fs-primary-100:#F97316; --fs-primary-50:#F9731640; --fs-primary-200:#C2570C; --fs-radius:20px; --fs-surface:light-dark(#FFF7ED, #2A1C12)">
  <p>Con cinco variables</p>
  <button class="btn">Aceptar</button> <span class="badge">Nuevo</span>
</div>`,
    'guia-tema-modo': {
        note: 'El modo es el atributo `data-theme` de `<html>`: `light`, `dark` o `system`.',
        script: '`fastle.setTheme` lo cambia y lo recuerda. Una casilla con `data-theme-switch` hace lo mismo.',
        html: `<button class="btn btn-outline" onclick="fastle.setTheme('light')">${icon('sun')} Claro</button>
<button class="btn btn-outline" onclick="fastle.setTheme('dark')">${icon('moon')} Oscuro</button>
<button class="btn btn-outline" onclick="fastle.setTheme('system')">${icon('monitor')} Sistema</button>`,
    },
    'guia-tema-colores': {
        note: 'Cambia la variable y cambia todo lo que la usa.',
        script: '`fastle.setColors` calcula también sus tonos. Sin nada, vuelve a los originales.',
        html: `<button class="btn" onclick="fastle.setColors({ primary: '#0EA5E9' })">Primary azul cielo</button>
<button class="btn btn-outline" onclick="fastle.setColors({})">Volver al original</button>
${toggle('Un interruptor', 'checked')}
<span class="badge">Una etiqueta</span>`,
    },
    'guia-formulario': {
        note: 'Son los campos del navegador, con su validación.',
        script: 'Mueve el rango y pone el calendario.',
        html: `<form class="form" id="gf-form" style="max-width:440px">
${indent([
    field({ label: 'Correo', id: 'gf-correo', req: true, icon: 'mail', input: 'name="email" type="email" required', error: 'Escribe un correo válido' }),
    field({ label: 'Departamento', id: 'gf-dpto', req: true, control: '<select id="gf-dpto" name="dpto" required>\n  <option value="">Elige uno</option>\n  <option>Ventas</option>\n  <option>Soporte</option>\n  <option>Desarrollo</option>\n</select>', error: 'Elige un departamento' }),
    `<fieldset class="radio-field">
  <legend class="radio-label">Turno<span class="field-req">*</span></legend>
  <div class="radio-items radio-row">
    ${radio('Mañana', 'turno', 'value="m" required')}
    ${radio('Tarde', 'turno', 'value="t"')}
  </div>
</fieldset>`,
    `<div>
  <div class="slider-texts"><span class="label">Presupuesto</span><output for="gf-rango">100 – 400</output></div>
  <div class="slider-range" id="gf-rango" style="--from:.1;--to:.4">
    <input type="range" name="presupuesto" max="1000" step="10" value="100" aria-label="Presupuesto mínimo">
    <input type="range" name="presupuesto" max="1000" step="10" value="400" aria-label="Presupuesto máximo">
  </div>
</div>`,
    field({ label: 'Inicio', id: 'gf-inicio', input: 'name="inicio" type="date"' }),
    toggle('Recibir avisos', 'name="avisos" checked'),
    check('Acepto los términos', 'name="terminos" required'),
    submit('Enviar'),
].join('\n'))}
</form>
<pre id="gf-datos">—</pre>`,
        js: `const form = document.getElementById('gf-form');
${FORM_JS('gf-datos')}`,
    },
};

import type { ComponentDoc } from './types';

export const BUTTONS: ComponentDoc[] = [
    {
        slug: 'button',
        name: 'Button',
        category: 'Botones',
        tags: ['fs-button'],
        summary: 'Botón con variantes, colores, iconos y estado de carga.',
        description: 'Un botón para cualquier acción. Dentro de un <form> funciona como uno normal: `type="submit"` lo envía y `type="reset"` lo limpia.',
        examples: [
            {
                title: 'Variantes',
                description: 'Con `variant`. Sin él, solid.',
                html: `<fs-button>Solid</fs-button>
<fs-button variant="subtle">Subtle</fs-button>
<fs-button variant="outline">Outline</fs-button>
<fs-button variant="ghost">Ghost</fs-button>
<fs-button variant="link">Link</fs-button>`,
            },
            {
                title: 'Colores',
                description: 'Cualquier color del tema con `color-scheme`: primary, secondary, success, danger, warning, info, dark… o uno tuyo.',
                html: `<fs-button color-scheme="secondary">Secondary</fs-button>
<fs-button color-scheme="success" icon="check">Success</fs-button>
<fs-button color-scheme="danger" variant="subtle" icon="trash">Borrar</fs-button>
<fs-button color-scheme="warning">Warning</fs-button>
<fs-button color-scheme="dark">Dark</fs-button>`,
            },
            {
                title: 'Tamaños e iconos',
                html: `<fs-button size="sm">Pequeño</fs-button>
<fs-button size="md">Mediano</fs-button>
<fs-button size="lg" icon-right="arrow-right">Grande</fs-button>
<fs-button size="xl" icon="plus">Enorme</fs-button>`,
            },
            {
                title: 'Cargando',
                description: 'Con `loading`. Si pones `loading-text`, se ve ese texto. `run()` lo deja cargando mientras dura una promesa.',
                html: `<fs-button loading>Guardar</fs-button>
<fs-button loading loading-text="Guardando…" variant="outline">Guardar</fs-button>
<fs-button disabled>Desactivado</fs-button>
<fs-button id="guardar" icon="download" feedback="¡Guardado!" feedback-icon="check">Pulsa (2 s)</fs-button>`,
                js: `const boton = document.getElementById('guardar');
boton.addEventListener('click', () => {
  boton.run(new Promise((ok) => setTimeout(ok, 2000)));
});`,
            },
            {
                title: 'Interruptor y feedback',
                description: 'Con `toggle` se queda encendido o apagado. `feedback` enseña un texto un momento después de pulsar.',
                html: `<fs-button toggle variant="outline" active-variant="solid" icon="heart" id="like">Me gusta</fs-button>
<fs-button feedback="¡Copiado!" feedback-icon="check" variant="subtle" icon="copy">Copiar enlace</fs-button>
<span id="estado" style="color:var(--fs-text-muted)">active: false</span>`,
                js: `const like = document.getElementById('like');
like.addEventListener('active-change', (e) => {
  document.getElementById('estado').textContent = 'active: ' + e.detail.active;
});`,
            },
            {
                title: 'En un formulario',
                description: '`type="submit"` lo envía y `type="reset"` lo limpia.',
                html: `<form id="f" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
  <fs-input name="nombre" placeholder="Tu nombre" required></fs-input>
  <fs-button type="submit" icon-right="send">Enviar</fs-button>
  <fs-button type="reset" variant="ghost">Limpiar</fs-button>
</form>
<pre id="out">—</pre>`,
                layout: 'stack',
                js: `const form = document.getElementById('f');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  document.getElementById('out').textContent = JSON.stringify(Object.fromEntries(new FormData(form)));
});`,
            },
        ],
    },
    {
        slug: 'hold-button',
        name: 'HoldButton',
        category: 'Botones',
        tags: ['fs-hold-button'],
        summary: 'Se mantiene pulsado para confirmar.',
        description: 'Para acciones que no se pueden deshacer: hay que mantenerlo pulsado hasta que se llena. Si se suelta antes, no pasa nada.',
        examples: [
            {
                title: 'Mantener para borrar',
                html: `<fs-hold-button color-scheme="danger" icon="trash" id="hold">Mantén para borrar</fs-hold-button>
<fs-hold-button variant="outline" keep-filled>Outline (se queda lleno)</fs-hold-button>
<span id="log" style="color:var(--fs-text-muted)"></span>`,
                js: `const log = document.getElementById('log');
const hold = document.getElementById('hold');
hold.addEventListener('hold-cancel', () => (log.textContent = 'Cancelado: suelta antes de tiempo'));
hold.addEventListener('complete', (e) => {
  log.textContent = 'Borrando…';
  // Cargando hasta que termine la promesa
  e.detail.waitUntil(new Promise((ok) => setTimeout(ok, 1200)).then(() => (log.textContent = 'Borrado')));
});`,
            },
        ],
    },
    {
        slug: 'slide-button',
        name: 'SlideButton',
        category: 'Botones',
        tags: ['fs-slide-button'],
        summary: 'Se desliza hasta el final para confirmar.',
        description: 'Para confirmar un pago o un pedido: hay que arrastrar el botón hasta el final.',
        examples: [
            {
                title: 'Confirmar un pedido',
                layout: 'stack',
                html: `<fs-slide-button id="slide" completed-text="¡Pedido confirmado!" reset-after="2500"></fs-slide-button>
<fs-slide-button color-scheme="success" text="Desliza para pagar"></fs-slide-button>
<fs-slide-button variant="dark" text="Variante dark" height="48"></fs-slide-button>`,
                js: `document.getElementById('slide').addEventListener('complete', (e) => {
  e.detail.waitUntil(new Promise((ok) => setTimeout(ok, 900)));
});`,
            },
        ],
    },
];

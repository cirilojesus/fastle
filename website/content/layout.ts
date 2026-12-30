import type { ComponentDoc } from './types';

const slide = (bg: string, text: string, extra = '') =>
    `<div style="height:160px;border-radius:var(--fs-radius);display:grid;place-items:center;font-size:28px;font-weight:700;color:#fff;background:var(--fs-${bg}-100)"${extra}>${text}</div>`;

export const LAYOUT: ComponentDoc[] = [
    {
        slug: 'card',
        name: 'Card',
        category: 'Disposición y movimiento',
        tags: ['fs-card'],
        summary: 'Caja para agrupar contenido, con cabecera y pie.',
        description: 'Una caja para agrupar contenido. La cabecera y el pie son opcionales.',
        examples: [
            {
                title: 'Tarjetas',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:20px;align-items:start">
  <fs-card>
    <div slot="header"><fs-badge>Popular</fs-badge></div>
    <p style="color:var(--fs-text-muted)">Plan Pro</p>
    <div style="font-size:32px;font-weight:700;margin:4px 0 8px">9 €<small style="font-size:14px;color:var(--fs-text-muted)"> /mes</small></div>
    <p style="color:var(--fs-text-muted)">Todo lo del plan gratis, sin límites.</p>
    <fs-button slot="footer" block icon-right="arrow-right">Elegir</fs-button>
  </fs-card>
  <fs-card variant="outline">Tarjeta outline, sin cabecera ni pie.</fs-card>
  <fs-card variant="filled">
    Tarjeta filled.
    <fs-button slot="footer" variant="ghost">Cancelar</fs-button>
    <fs-button slot="footer">Aceptar</fs-button>
  </fs-card>
  <fs-card variant="elevated" size="sm">Elevated y pequeña (size="sm").</fs-card>
</div>`,
            },
        ],
    },
    {
        slug: 'collapse',
        name: 'Collapse',
        category: 'Disposición y movimiento',
        tags: ['fs-collapse'],
        summary: 'Contenido que se abre y se cierra.',
        description: 'Un título que enseña u oculta su contenido. Con `lazy`, el contenido se crea la primera vez que se abre.',
        examples: [
            {
                title: 'Desplegables',
                layout: 'stack',
                html: `<fs-collapse label="Detalles del envío" open>Llega en 24-48 h laborables. Envío gratis desde 50 €.</fs-collapse>
<fs-collapse label="Variante filled" variant="filled">Contenido de la variante filled.</fs-collapse>
<fs-collapse label="Desactivado" disabled>No se abre.</fs-collapse>`,
            },
        ],
    },
    {
        slug: 'accordion',
        name: 'Accordion',
        category: 'Disposición y movimiento',
        tags: ['fs-accordion', 'fs-accordion-item'],
        summary: 'Lista de paneles que se abren y se cierran.',
        description: 'Varios paneles seguidos. Al abrir uno se cierra el anterior; con `allow-multiple` pueden estar varios abiertos.',
        examples: [
            {
                title: 'Preguntas frecuentes',
                layout: 'stack',
                html: `<fs-accordion id="faq" default-index="0">
  <fs-accordion-item label="¿Hacéis envíos internacionales?">Sí, a toda Europa y América.</fs-accordion-item>
  <fs-accordion-item label="¿Puedo devolver un pedido?">Tienes 30 días para devolverlo sin coste.</fs-accordion-item>
  <fs-accordion-item label="¿Cómo pago?">Tarjeta, transferencia o Bizum.</fs-accordion-item>
</fs-accordion>
<pre id="out">index: 0</pre>`,
                js: `document.getElementById('faq').addEventListener('fs-change', (e) => {
  document.getElementById('out').textContent = 'index: ' + JSON.stringify(e.detail.index);
});`,
            },
        ],
    },
    {
        slug: 'carousel',
        name: 'Carousel',
        category: 'Disposición y movimiento',
        tags: ['fs-carousel'],
        summary: 'Diapositivas que se deslizan, con flechas y puntos.',
        description: 'Cada hijo es una diapositiva. Se pasa con el dedo, las flechas, los puntos o pestañas, o solo con `autoplay`.',
        examples: [
            {
                title: 'Con bucle',
                description: '`index-change` avisa al cambiar de diapositiva.',
                layout: 'stack',
                html: `<fs-carousel id="destacados" loop label="Destacados">
  ${slide('primary', '1')}
  ${slide('secondary', '2')}
  ${slide('success', '3')}
</fs-carousel>
<pre id="out">Diapositiva 1 de 3</pre>`,
                js: `document.getElementById('destacados').addEventListener('index-change', (e) => {
  document.getElementById('out').textContent = 'Diapositiva ' + (e.detail.index + 1) + ' de 3';
});`,
            },
            {
                title: 'Con pestañas',
                description: 'Cada diapositiva con `data-tab="…"`.',
                layout: 'stack',
                html: `<fs-carousel color-scheme="secondary">
  ${slide('info', 'Novedades', ' data-tab="Novedades"')}
  ${slide('secondary', 'Ofertas', ' data-tab="Ofertas"')}
  ${slide('success', 'Top', ' data-tab="Más vendidos"')}
</fs-carousel>`,
            },
            {
                title: 'Varias por vista',
                layout: 'stack',
                html: `<fs-carousel items-per-view="2.3" gap="12" effect="scale">
  ${slide('primary', 'A')}
  ${slide('secondary', 'B')}
  ${slide('success', 'C')}
  ${slide('info', 'D')}
  ${slide('warning', 'E')}
</fs-carousel>`,
            },
        ],
    },
    {
        slug: 'breadcrumbs',
        name: 'Breadcrumbs',
        category: 'Disposición y movimiento',
        tags: ['fs-breadcrumbs', 'fs-breadcrumb-item'],
        summary: 'Ruta de navegación: Inicio › Productos › Zapatillas.',
        description: 'Enseña en qué parte de la web estás. El último elemento es la página actual. Con `max-items`, los del medio se esconden en «…».',
        examples: [
            {
                title: 'Variantes',
                layout: 'stack',
                html: `<fs-breadcrumbs>
  <fs-breadcrumb-item href="#" icon="home">Inicio</fs-breadcrumb-item>
  <fs-breadcrumb-item href="#">Productos</fs-breadcrumb-item>
  <fs-breadcrumb-item>Zapatillas</fs-breadcrumb-item>
</fs-breadcrumbs>
<fs-breadcrumbs variant="arrows" color-scheme="secondary">
  <fs-breadcrumb-item href="#">Carrito</fs-breadcrumb-item>
  <fs-breadcrumb-item href="#">Envío</fs-breadcrumb-item>
  <fs-breadcrumb-item href="#">Pago</fs-breadcrumb-item>
  <fs-breadcrumb-item>Confirmar</fs-breadcrumb-item>
</fs-breadcrumbs>`,
            },
            {
                title: 'Desde datos, con desplegable y max-items',
                layout: 'stack',
                html: `<fs-breadcrumbs variant="underline" separator="slash" id="opciones"></fs-breadcrumbs>
<fs-breadcrumbs variant="chips" max-items="3" id="larga"></fs-breadcrumbs>`,
                js: `document.getElementById('opciones').items = [
  { label: 'Proyectos', href: '#' },
  { label: 'Fastle', options: [{ label: 'Tienda', href: '#' }, { label: 'Fastle', selected: true }, { label: 'youricons', href: '#' }] },
  { label: 'Componentes' },
];
document.getElementById('larga').items = ['Inicio', 'Tienda', 'Hombre', 'Calzado', 'Running', 'Pegasus 41']
  .map((label, i) => ({ label, href: '#', colorScheme: i === 5 ? 'success' : undefined }));`,
            },
        ],
        types: ['BreadcrumbItem', 'BreadcrumbOption', 'BreadcrumbsVariant'],
    },
    {
        slug: 'read-more',
        name: 'ReadMore',
        category: 'Disposición y movimiento',
        tags: ['fs-read-more'],
        summary: 'Texto recortado con «Leer más».',
        description: 'Recorta un texto largo por líneas o por altura. Si cabe entero, el enlace no sale.',
        examples: [
            {
                title: 'Tres formas',
                layout: 'stack',
                html: `<fs-read-more number-of-lines="2">Unas zapatillas ligeras para correr todos los días, en asfalto o en caminos de tierra. La suela agarra bien con lluvia y la malla deja pasar el aire, así que el pie no se calienta en los trayectos largos. Vienen con dos plantillas, una blanda y otra más firme, y se pueden lavar a máquina en un programa corto con agua fría.</fs-read-more>
<fs-read-more number-of-lines="2" trigger-placement="inline">Llegó en dos días y la talla es la de siempre. Las uso para ir a trabajar y para correr los fines de semana, y después de tres meses la suela sigue como nueva. Lo único que cambiaría son los cordones, que se sueltan si no haces doble nudo. Por lo demás, muy contenta: ya he pedido otro par en azul para mi hermano.</fs-read-more>
<fs-read-more max-height="60" fade trigger-placement="overlay">
  <p style="margin:0 0 8px">Se envía en 24 horas desde nuestro almacén, con seguimiento.</p>
  <p style="margin:0 0 8px">Si no te quedan bien, tienes 30 días para devolverlas gratis.</p>
  <p style="margin:0">Tercer párrafo, que solo se ve al desplegar.</p>
</fs-read-more>`,
            },
        ],
    },
    {
        slug: 'stagger',
        name: 'Stagger',
        category: 'Disposición y movimiento',
        tags: ['fs-stagger'],
        summary: 'Los elementos aparecen uno detrás de otro.',
        description: 'Anima la entrada de sus hijos, uno detrás de otro. Con `in-view` empieza cuando se ven en la pantalla.',
        examples: [
            {
                title: 'Mostrar, ocultar y repetir',
                layout: 'stack',
                html: `<div style="display:flex;gap:8px">
  <fs-button size="sm" variant="outline" id="alternar">Mostrar / ocultar</fs-button>
  <fs-button size="sm" variant="ghost" id="repetir">Repetir</fs-button>
</div>
<fs-stagger id="cascada" order="center" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
  <fs-card size="sm">Uno</fs-card>
  <fs-card size="sm">Dos</fs-card>
  <fs-card size="sm">Tres</fs-card>
  <fs-card size="sm">Cuatro</fs-card>
</fs-stagger>`,
                js: `const cascada = document.getElementById('cascada');
document.getElementById('alternar').onclick = () => cascada.toggle();
document.getElementById('repetir').onclick = () => cascada.replay();`,
            },
            {
                title: 'Otros presets',
                layout: 'stack',
                html: `<fs-stagger preset="fadeLeft" stagger-delay="60" style="display:grid;gap:8px">
  <fs-alert variant="subtle" color-scheme="info">Primero</fs-alert>
  <fs-alert variant="subtle" color-scheme="success">Segundo</fs-alert>
  <fs-alert variant="subtle" color-scheme="warning">Tercero</fs-alert>
</fs-stagger>`,
            },
        ],
        functions: ['STAGGER_PRESETS'],
        types: ['StaggerPreset', 'StaggerOrder', 'StaggerAnimatedStyles', 'StaggerAnimValues'],
    },
    {
        slug: 'tabs',
        name: 'Tabs',
        category: 'Disposición y movimiento',
        tags: ['fs-tabs', 'fs-tab'],
        summary: 'Pestañas, arriba o a un lado.',
        description: 'Cada <fs-tab> es una pestaña con su contenido. Al cambiar de una a otra no se pierde lo que se haya escrito.',
        examples: [
            {
                title: 'Pestañas',
                layout: 'stack',
                html: `<fs-tabs label="Cuenta">
  <fs-tab label="Perfil" icon="user">Tu nombre, tu foto y tu correo.</fs-tab>
  <fs-tab label="Seguridad" icon="lock">Contraseña y verificación en dos pasos.</fs-tab>
  <fs-tab label="Facturas" icon="file">Tus últimas doce facturas.</fs-tab>
  <fs-tab label="Equipo" disabled>Solo en el plan Pro.</fs-tab>
</fs-tabs>`,
            },
            {
                title: 'Otros aspectos',
                layout: 'stack',
                html: `<fs-tabs variant="pill">
  <fs-tab label="Día">Ventas de hoy.</fs-tab>
  <fs-tab label="Semana">Ventas de la semana.</fs-tab>
  <fs-tab label="Mes">Ventas del mes.</fs-tab>
</fs-tabs>
<fs-tabs variant="box" full value="anual">
  <fs-tab label="Mensual" value="mensual">9 € al mes.</fs-tab>
  <fs-tab label="Anual" value="anual">90 € al año.</fs-tab>
</fs-tabs>
<fs-tabs side color-scheme="success">
  <fs-tab label="General">Idioma y zona horaria.</fs-tab>
  <fs-tab label="Avisos">Qué te mandamos por correo.</fs-tab>
</fs-tabs>`,
            },
            {
                title: 'Desde código',
                description: '`tab-change` se puede cancelar, por ejemplo si hay cambios sin guardar.',
                layout: 'stack',
                html: `<fs-tabs id="pasos">
  <fs-tab label="Datos" value="datos">Escribe tus datos.</fs-tab>
  <fs-tab label="Pago" value="pago">Elige cómo pagar.</fs-tab>
</fs-tabs>
<fs-button id="siguiente" size="sm">Ir al pago</fs-button>`,
                js: `const pasos = document.getElementById('pasos');
document.getElementById('siguiente').addEventListener('click', () => (pasos.value = 'pago'));
pasos.addEventListener('tab-change', (e) => console.log(e.detail.value));`,
            },
        ],
    },
];

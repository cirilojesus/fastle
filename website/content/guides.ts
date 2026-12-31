import { MESSAGES } from '../../src/utils/form-rules';
import { lang, t } from '../i18n';
import { frameworkTabs } from '../templates/tabs';
/// <reference types="vite/client" />
import variablesCss from '../../src/utils/variables.css?raw';
import { BREAKPOINTS } from '../../src/utils/breakpoints';
import { exampleBlock } from '../templates/example';
import { baseFunctions, eventDoc, functionDoc, publicFunctions, sentence, tagLink, typeDoc, type Api } from '../templates/api';
import { code, codeBlock, h2, list, p, rich, table } from '../templates/html';
import { installTabs } from './install';
import { GUIDE_EXAMPLES } from './index';

export type Guide = {
    slug: string;
    title: string;
    group: 'Empezar' | 'Estilos' | 'Guías' | 'Referencia';
    /** La entradilla, el buscador y la metadescripción */
    summary: string;
    body: (api: Api) => string;
};

const example = (id: keyof typeof GUIDE_EXAMPLES, api: Api) => exampleBlock(GUIDE_EXAMPLES[id], id, api, false);

const COLORS = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'light', 'muted', 'silver', 'gray', 'dark', 'black', 'white'];
const MORE_COLORS = ['blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'green', 'teal', 'cyan', 'brown'];
const palette = (list: string[]) => `<div class="swatches">${list.map((c) => `<div><div class="swatch-row">${['50', '100', '200'].map((n) => swatch(`var(--fs-${c}-${n})`)).join('')}</div><code>${c}</code></div>`).join('')}</div>`;
const swatch = (value: string) => `<span class="swatch" style="background:${value}"></span>`;

/** Los valores salen del CSS de la librería, así la guía no se queda atrás */
const VALUES = Object.fromEntries([...variablesCss.matchAll(/^ {4}--fs-([\w-]+): (.+);$/gm)].map(([, name, value]) => [name, value]));
const names = (text: string) => text.split(' ').map((c) => `<code>${c}</code>`).join(' ');
const classes = (rows: [names: string, text: string][]) => table(['Clase', 'Qué hace'], rows.map(([a, b]) => [names(a), rich(b)]));
const variables = (rows: string[][], colors = false) => table(['Variable', 'Valor', 'Para qué'], rows.map(([name, text]) => {
    const [, light, dark] = VALUES[name].match(/^light-dark\((#\w+), (#\w+)\)$/) ?? [];
    const value = !light || light === dark ? `<code style="white-space:normal">${light ?? VALUES[name]}</code>` : `<code>${light}</code> ${t('claro')}<br><code>${dark}</code> ${t('oscuro')}`;
    return [`${colors ? `${swatch(`var(--fs-${name})`)} ` : ''}<code>--fs-${name}</code>`, value, rich(text)];
}));

const COLOR_USE: Record<string, string> = {
    primary: 'El principal: botones, foco, lo elegido', secondary: 'El segundo color', success: 'Todo bien', danger: 'Errores y borrar', warning: 'Avisos', info: 'Información',
    light: 'Gris de fondo: raíles, huecos', muted: 'Gris claro', silver: 'Gris medio: bordes de casillas', gray: 'Gris oscuro', dark: 'Casi negro; casi blanco en modo oscuro',
    black: 'Negro, igual en los dos modos', white: 'Blanco, igual en los dos modos',
};

const COMPONENT_VARIABLES: [name: string, variable: string, text: string][] = [
    ['alert', 'alert-time', 'Cuánto se ve el aviso'],
    ['carousel-track', 'per', 'Cuántas se ven a la vez: `2.3`'], ['carousel-track', 'gap', 'Separación entre ellas'],
    ['chart-box', 'height', 'Alto del gráfico'], ['chart-donut', 'size', 'Ancho del anillo'], ['chart-donut', 'hole', 'Tamaño del hueco'],
    ['chart-donut', 'v', 'Valor, de 0 a 1'], ['chart-donut', 'c', 'Color'],
    ['hold', 'hold', 'Cuánto hay que mantenerlo pulsado'],
    ['list-grid', 'min', 'Ancho mínimo de cada elemento'], ['list-scroll', 'height', 'Alto antes de poder bajar'],
    ['progress', 'p', 'Lo que está lleno, de 0 a 1'],
    ['read-more', 'lines', 'Líneas que se ven'], ['read-more-tall', 'height', 'Alto que se ve'],
    ['rich-text-field', 'min-h', 'Alto mínimo del editor'],
    ['slide', 'h', 'Alto del botón'],
    ['spinner-cover', 'time', 'Cuánto se ve'],
    ['stagger-in', 'step', 'Espera entre un elemento y el siguiente'],
    ['toast', 'toast-time', 'Cuánto se ve el mensaje'],
];

/** Colores de una zona. Sin definir usan el general: [variable, lo que usa, para qué] */
const PIECES: [name: string, uses: string, text: string][] = [
    ['focus', 'El color del componente', 'El anillo de foco. Su grosor es `--fs-focus-width`, 3px'], ['placeholder', '--fs-text-subtle', 'Texto de ejemplo de los campos'],
    ['field-bg', '--fs-surface', 'Fondo de campos, casillas y opciones'], ['field-border', '--fs-border', 'Su borde'],
    ['card-bg', '--fs-surface', 'Fondo de tarjetas y desplegables'], ['card-border', '--fs-border', 'Su borde'],
    ['modal-bg', '--fs-surface', 'Fondo de las ventanas'], ['overlay', 'Negro al 50 %', 'Lo que oscurece la página detrás de un modal o de un spinner'],
    ['popup-bg', '--fs-surface', 'Fondo de menús, listas y calendarios'], ['popup-border', '--fs-border', 'Su borde'],
    ['hover', '--fs-surface-50', 'La opción o el día por el que pasa el ratón'],
    ['tooltip-bg', '--fs-text', 'Fondo de los tooltips'], ['tooltip-text', '--fs-background', 'Su texto'],
    ['table-bg', '--fs-surface', 'Fondo de las tablas'], ['table-border', '--fs-border', 'Sus líneas'], ['table-head', '--fs-surface-50', 'Cabecera y pie'], ['table-stripe', '--fs-surface-50', 'Filas alternas'],
    ['track-bg', 'Un gris', 'El raíl de interruptores, barras y sliders'],
];

const RULES: Record<string, string> = {
    required: 'Obligatorio', email: 'Correo válido', number: 'Un número', integer: 'Un número entero', positive: 'Mayor que 0',
    min: 'Valor mínimo: `min:18`', max: 'Valor máximo: `max:99`', minLength: 'Largo mínimo: `minLength:8`', maxLength: 'Largo máximo: `maxLength:80`',
    phone: 'Teléfono', url: 'URL', alpha: 'Solo letras', alphanumeric: 'Solo letras y números', sameAs: 'Igual que otro campo: `sameAs:password`',
    minItems: 'Mínimo de elegidos: `minItems:2`', maxItems: 'Máximo de elegidos: `maxItems:3`',
    fileTypes: 'Tipos de archivo: `fileTypes:png,jpg,image/*`', maxFileSize: 'Tamaño máximo: `maxFileSize:5MB`', pattern: 'Expresión regular: `pattern:^[A-Z]{3}$`',
};

/** Los textos de los componentes, sacados de su código: en inglés (la clave) y en español */
const SOURCES = import.meta.glob<string>(['../../src/*.ts', '../../src/utils/*.ts', '!../../src/i18n.ts'], { query: '?raw', import: 'default', eager: true });
const PAIR = String.raw`'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'`;
const PAIRS = [
    // tr('Cerrar', 'Close'), say(el, 'title', 'Cerrar', 'Close'), label(q('.zoom'), 'Acercar', 'Zoom in')
    String.raw`\btr_?\(${PAIR}`, String.raw`\bsay\([^\n]+?,\s*'[\w-]+',\s*${PAIR}`, String.raw`\blabel\((?:this\.\w+|q\('[^']+'\)),\s*${PAIR}`,
    // Listas: crop: ['Recortar', 'Crop'], ['addRow', 'Añadir fila', 'Add row'], [this.hue, 'Tono', 'Hue']
    String.raw`\b\w+: \[(?='[A-ZÁÉÍÓÚ])${PAIR}\]`, String.raw`\[(?:'\w+'|this\.\w+),\s*(?='[A-ZÁÉÍÓÚ])${PAIR}\]`,
].map((pattern) => new RegExp(pattern, 'g'));
const COMPONENT_TEXTS = [...new Map(Object.values(SOURCES).flatMap((source) => PAIRS.flatMap((pattern) => [...source.matchAll(pattern)]))
    .map(([, es, en]) => [en, es]))].filter(([en]) => en).sort(([a], [b]) => a.localeCompare(b));
/** Todos en un objeto para copiar y traducir */
const textsToCopy = () => `initTranslate({
  fr: {
    fastle: {
${COMPONENT_TEXTS.map(([en, es]) => `      ${/^[A-Za-z]+$/.test(en) ? en : `'${en}'`}: '${lang() === 'es' ? es : en}',`).join('\n')}

      // ${t('Los avisos de los formularios van por el nombre de su regla')}
${Object.entries(MESSAGES[lang()]).map(([rule, text]) => `      ${rule}: '${text}',`).join('\n')}
    },
  },
});`;

const FUNCTION_GROUPS: [title: string, modules: string[]][] = [
    ['Modales y avisos', ['modal', 'alert', 'toast', 'spinner']],
    ['Tema', ['theme']],
    ['Visores y editores', ['image-viewer', 'image-editor', 'pdf-viewer', 'utils/rich-text-editor-sanitize', 'rich-text-editor']],
    ['Idiomas', ['i18n']],
    ['Datos', ['filter', 'table', 'async-list']],
    ['Colores, fechas y fotos', ['utils/color', 'utils/extras', 'avatar']],
    ['Validación', ['form', 'utils/form-rules']],
    ['Iconos', ['utils/icons']],
    ['Puntos de corte', ['utils/breakpoints']],
];

export const GUIDES: Guide[] = [
    {
        slug: '', title: 'Introducción', group: 'Empezar',
        summary: 'Qué es Fastle y cómo se usa.',
        body: (api) => [
            p('Fastle trae etiquetas HTML nuevas, como <fs-button> o <fs-table>. La importas una vez y funcionan en cualquier página, con framework o sin él.'),
            example('guia-inicio', api),
            h2('Etiqueta o clase'),
            p('Se escriben de dos formas y se ven igual:'),
            code('html', '<fs-button variant="danger">Borrar</fs-button>\n\n<button class="btn btn-danger">Borrar</button>'),
            p('Con la etiqueta tienes el componente completo. Con la clase, solo su aspecto, sin JavaScript.'),
            h2('Igual en todos'),
            list([
                '`variant`, `size` y `color-scheme` cambian el aspecto, el tamaño y el color.',
                'El texto va entre las etiquetas. Las listas de datos, en una propiedad de JavaScript.',
                'Lo que se abre, se abre con el atributo `open`.',
            ]),
            `<p>${t('Sigue con la <a href="/docs/instalacion/">instalación</a> o mira la <a href="/galeria/">galería</a>.')}</p>`,
        ].join(''),
    },
    {
        slug: 'instalacion', title: 'Instalación', group: 'Empezar',
        summary: 'Elige cómo lo vas a usar.',
        body: () => [
            installTabs(),
            h2('Solo lo que uses'),
            p('Importa uno a uno y tu web solo carga esos:'),
            code('js', "import 'fastle-ui/variables.css';\nimport 'fastle-ui/button';\nimport 'fastle-ui/input';\n\n// Las funciones se importan del archivo de su componente\nimport { showAlert } from 'fastle-ui/alert';", 'main.js'),
            p('O usa `fastle-ui/auto`, que descarga cada componente cuando aparece en la página:'),
            code('js', "import 'fastle-ui/variables.css';\nimport 'fastle-ui/auto';", 'main.js'),
            h2('Iconos'),
            p('Escribe el nombre de cualquier icono de youricons, sin importarlo. Cada uno se descarga al usarlo y pesa medio KB.'),
            code('html', '<fs-button icon="rocket">Publicar</fs-button>\n<fs-icon name="heart" size="32"></fs-icon>'),
            h2('Que no parpadee al cargar'),
            p('Pon esto en el <head>. La página espera a los componentes y sale entera, ya con el modo claro u oscuro que eligió cada persona:'),
            code('html', `<head>
  <script>
    try { document.documentElement.dataset.theme = localStorage.getItem('fs-theme') || 'system' } catch {}
  </script>
  <link rel="stylesheet" href="variables.css">
  <script type="module" blocking="render" src="/main.js"></script>
</head>`),
            h2('Si ya tienes tu CSS'),
            p('Tus estilos siempre ganan a los de Fastle, y Fastle no cambia tu página. Si quieres su letra y su fondo, pon `class="fs-body"` en el <body>.'),
            p('Si tienes un reinicio como `* { padding: 0 }`, mételo en una capa para que no quite el relleno a los componentes:'),
            code('css', '@layer reset {\n    * { margin: 0; padding: 0; box-sizing: border-box; }\n}'),
        ].join(''),
    },
    {
        slug: 'tema', title: 'Tema y modo oscuro', group: 'Estilos',
        summary: 'Cambia los colores y el modo claro u oscuro.',
        body: (api) => [
            h2('Modo oscuro'),
            p('`setTheme` acepta `light`, `dark` o `system`, que sigue al del dispositivo. Lo elegido se recuerda.'),
            example('guia-tema-modo', api),
            p('Para un interruptor no hace falta JavaScript:'),
            code('html', '<fs-switch data-theme-switch>Modo oscuro</fs-switch>'),
            h2('Cambiar los colores'),
            p('Cambia un color y sus tonos se calculan solos. `setColors({})` vuelve a los originales.'),
            example('guia-tema-colores', api),
            p('O en tu CSS, sin JavaScript:'),
            code('css', ':root {\n    --fs-primary-100: #0EA5E9;\n    --fs-radius: 12px;\n    --fs-font: "Inter", sans-serif;\n\n    /* light-dark(claro, oscuro) para los que cambian con el modo */\n    --fs-background: light-dark(#FFFFFF, #000000);\n}'),
            h2('Los colores'),
            p('Su nombre vale en `color-scheme` y en las clases: `color-scheme="teal"`, `btn-teal`. Cada uno tiene tres tonos: `-50` suave, `-100` normal y `-200` oscuro.'),
            palette(COLORS),
            palette(MORE_COLORS),
            h2('Un color tuyo'),
            p('Con un nombre nuevo tienes un `color-scheme` nuevo:'),
            code('js', "import { setColors } from 'fastle-ui';\n\nsetColors({ marca: '#F97316' });\n\n// <fs-button color-scheme=\"marca\">\n// <div class=\"bg-marca-50 color-marca border-marca-2\">"),
            p('Si el color es claro, el texto de encima se pone oscuro solo. Para elegirlo tú: `setColors({ \'marca-on\': \'#000\' })`.'),
            `<p>${t('En <a href="/docs/variables/">Variables CSS</a> están los fondos, el redondeo, las sombras y la letra.')}</p>`,
        ].join(''),
    },
    {
        slug: 'variables', title: 'Variables CSS', group: 'Estilos',
        summary: 'Cambia el aspecto de toda la web, o de una parte, desde tu CSS.',
        body: (api) => [
            h2('Cambiarlas'),
            p('En toda la web, después de importar Fastle:'),
            code('css', ':root {\n    --fs-primary-100: #0EA5E9;\n    --fs-radius: 12px;\n    --fs-font: "Inter", sans-serif;\n\n    /* light-dark(claro, oscuro) para las que cambian con el modo */\n    --fs-background: light-dark(#FFFFFF, #000000);\n}'),
            p('En una sola parte, ponlas en su etiqueta:'),
            example('guia-variables', api),
            p('Si cambias un color solo en una parte, cambia también sus tonos `-50` y `-200`.'),
            p('También puedes usarlas en tu CSS:'),
            code('css', '.mi-caja {\n    padding: 16px;\n    background: var(--fs-surface);\n    border: 1px solid var(--fs-border);\n    border-radius: var(--fs-radius);\n}'),
            h2('Colores'),
            p('Cambia el `-100` en `:root` y los tonos `-50` (suave) y `-200` (oscuro) se calculan solos.'),
            variables(COLORS.map((c) => [`${c}-100`, COLOR_USE[c]]), true),
            `<p>${t('Hay once colores más en <a href="/docs/tema/#los-colores">Tema</a>.')}</p>`,
            p('El texto encima de un color es blanco. Para cambiarlo en uno solo, usa su `-on`: `--fs-primary-on: #000`.'),
            h2('Fondos, texto y bordes'),
            variables([
                ['background', 'Fondo de la página'], ['surface', 'Tarjetas, campos y ventanas'], ['surface-50', 'Zonas suaves dentro de una tarjeta, cabeceras de tabla'],
                ['text', 'Texto'], ['text-muted', 'Texto secundario'], ['text-subtle', 'Ayudas y textos de ejemplo'], ['border', 'Bordes y líneas'],
                ['contrast', 'Texto encima de un color'],
            ], true),
            h2('Colores de cada zona'),
            p('Para cambiar solo los campos, las tarjetas o los menús, sin tocar el resto.'),
            table(['Variable', 'Si no la pones', 'Para qué'], PIECES.map(([name, uses, text]) => [`<code>--fs-${name}</code>`, uses.startsWith('--') ? `<code>${uses}</code>` : t(uses), rich(text)])),
            code('css', ':root {\n    --fs-field-bg: #F1F5F9;\n    --fs-field-border: transparent;\n    --fs-overlay: rgb(15 23 42 / .7);\n    --fs-focus: #0EA5E955;\n}'),
            h2('Forma, letra y movimiento'),
            variables([
                ['font', 'La fuente'], ['radius', 'Redondeo de botones, campos y tarjetas'], ['radius-full', 'Redondeo de etiquetas y píldoras'],
                ['shadow', 'Sombra de lo que flota: menús, modales'], ['shadow-1', 'Sombra pequeña: tarjetas'], ['shadow-2', 'Sombra mediana'], ['shadow-3', 'Sombra grande'], ['shadow-4', 'Más grande'], ['shadow-5', 'Más grande todavía'], ['shadow-6', 'La mayor'],
                ['space', 'Un paso de las clases de espacio: `p-3` son tres'], ['radius-step', 'Un paso de las clases de redondeo: `rounded-3` son tres'],
                ['duration', 'Cambios rápidos: color, foco'], ['speed', 'Lo que se abre y se cierra'],
            ]),
            h2('De un componente'),
            p('Solo para las clases. Van en el `style` de su etiqueta: `<div class="progress" style="--p: .4">`.'),
            table(['Clase', 'Variable', 'Qué cambia'], COMPONENT_VARIABLES.map(([name, variable, text]) => [`<code>${name}</code>`, `<code>--${variable}</code>`, rich(text)])),
        ].join(''),
    },
    {
        slug: 'clases', title: 'Clases CSS', group: 'Estilos',
        summary: 'Clases para colocar, espaciar y dar estilo a cualquier etiqueta.',
        body: (api) => [
            p('Vienen con la librería, o en `fastle.css` si no quieres JavaScript. Las de cada componente están en su página, en la pestaña CSS.'),
            example('guia-utilidades', api),
            p('En una etiqueta como <fs-button> cambian lo de fuera: margen, posición y ancho. Lo de dentro se cambia con `_box`, `_text` o `_icon`.'),
            p('En las tablas, `N` es un número del 0 al 6 (en las de espacio, también 8, 10, 12 y 16) y `COLOR`, el nombre de un color.'),
            h2('Espacio'),
            p('Cada paso son 4 px. Cámbialo con `--fs-space`.'),
            table(['Tamaño', 'Relleno', 'Margen', 'Entre elementos', ''], [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map((n) => [`${n * 4} px`, ...['p', 'm', 'gap'].map((c) => `<code>${c}-${n}</code>`), `<span class="size-bar" style="width:${n * 6}px"></span>`])),
            classes([
                ['p-N px-N py-N', 'Relleno: por todos los lados, izquierda y derecha, arriba y abajo'], ['pt-N pr-N pb-N pl-N', 'Relleno de un lado: arriba, derecha, abajo, izquierda'],
                ['m-N mx-N my-N', 'Margen, igual'], ['mt-N mr-N mb-N ml-N', 'Margen de un lado'], ['m-auto mx-auto ml-auto', 'Margen automático: centrar o empujar. Con cualquier lado'],
                ['gap-N gap-x-N gap-y-N', 'Entre los hijos de un `flex` o un `grid`'],
            ]),
            h2('Color'),
            p('COLOR es cualquiera de los 24 colores de Fastle, como `primary` o `teal`, o uno tuyo. Están todos en Tema.'),
            classes([
                ['color-COLOR color-COLOR-50 color-COLOR-200', 'Color del texto: normal, suave y oscuro'],
                ['bg-COLOR bg-COLOR-50 bg-COLOR-200', 'Color del fondo'],
                ['text-bg-COLOR', 'Fondo y, encima, un texto que se lee'],
                ['bg-surface bg-surface-50 bg-background', 'Los fondos del tema. También `bg-transparent`'],
                ['color-text color-muted color-text-subtle color-contrast', 'Los textos del tema. `color-muted` es el texto secundario; el gris claro es `color-muted-100`'],
            ]),
            h2('Bordes, redondeo y sombra'),
            table(['Paso', 'Redondeo', '', 'Sombra', ''], [0, 1, 2, 3, 4, 5, 6].map((n) => [`${n}`, `<code>rounded-${n}</code>`, `<span class="block w-fit px-6 py-3 bg-primary-50 rounded-${n}">${n * 4} px</span>`, `<code>shadow-${n}</code>`, `<span class="block w-fit px-6 py-3 bg-surface rounded shadow-${n}">${t('Hola')}</span>`])),
            classes([
                ['border-COLOR-N', 'Grosor y color a la vez: `border-primary-1`, `border-secondary-6`'],
                ['border border-N', 'Borde gris de 1 px, o de N px'], ['border-top-N border-right-N border-bottom-N border-left-N border-x-N border-y-N', 'Solo en esos lados. Con 0 se quita'],
                ['border-COLOR border-COLOR-50 border-COLOR-200', 'Solo el color: `border-top-2 border-danger`'], ['border-dashed border-dotted border-transparent', 'De rayas, de puntos o invisible'],
                ['rounded rounded-full', 'El de `--fs-radius`, 8 px, o redondo del todo'], ['rounded-top-N rounded-right-N rounded-bottom-N rounded-left-N', 'Solo las esquinas de ese lado'],
                ['rounded-x-N rounded-y-N', 'Radio horizontal y vertical. Con uno solo es como `rounded-N`; con los dos, la esquina queda ovalada'],
                ['shadow', 'La sombra de lo que flota'],
            ]),
            h2('Texto'),
            table(['Clase', 'Tamaño', ''], ([['xs', 12], ['sm', 14], ['md', 16], ['lg', 20], ['xl', 28], ['xxl', 40]] as const).map(([c, px]) => [`<code>text-${c}</code>`, `${px} px`, `<span class="text-${c}">${t('Hola')}</span>`])),
            classes([
                ['fs-12 fs-18 fs-32', 'El tamaño en píxeles: 10 a 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56 y 64'], ['fw-100 fw-500 fw-900', 'El grosor, de 100 en 100. `bold` es `fw-700`'],
                ['h1 h2 h3 h4 h5 h6 overline', 'Aspecto de título, en cualquier etiqueta'],
                ['text-left text-center text-right text-justify', 'Alineación'], ['lh-1 lh-sm lh-md lh-lg', 'Alto de línea: 1, 1.25, 1.5 y 2'],
                ['italic underline line-through no-underline', 'Estilo'], ['uppercase lowercase capitalize', 'Mayúsculas y minúsculas'],
                ['truncate lines-1 lines-6', 'Corta con «…»: en una línea, o en las que digas, del 1 al 6'], ['nowrap break-words pre-line font-mono', 'Sin saltos, partir palabras largas, respetar los saltos y letra de código'],
            ]),
            h2('Colocar'),
            classes([
                ['block inline inline-block flex inline-flex grid hidden', 'Cómo se muestra'], ['container', 'Centra la página: 1100 px como máximo y 16 px a los lados'],
                ['flex-row flex-col flex-row-reverse flex-col-reverse', 'Con `flex`: en fila o en columna'], ['flex-wrap flex-nowrap', 'Con `flex`: bajar o no a otra línea'],
                ['flex-1 flex-auto flex-none grow shrink-0', 'Un hijo de `flex`: ocupar lo que sobra, su tamaño o no encoger'],
                ['items-start items-center items-end items-stretch items-baseline', 'Alinea en vertical (en una columna, en horizontal)'],
                ['justify-start justify-center justify-end justify-between justify-around justify-evenly', 'Reparte en horizontal'], ['self-start self-center self-end self-stretch', 'Alinea un solo hijo'],
                ['order-first order-last', 'El primero o el último'], ['cols-1 cols-6 cols-12', 'Con `grid`: columnas iguales, del 1 al 6 y 12'], ['cols-auto', 'Con `grid`: las columnas que quepan. Su ancho mínimo es `--min`, 240px'],
                ['span-2 span-12 span-full', 'Cuántas columnas ocupa un hijo'], ['place-center', 'Con `grid`: centrado del todo'],
            ]),
            h2('Medidas y posición'),
            classes([
                ['w-25 w-50 w-75 w-100 w-auto w-fit w-screen', 'Ancho. `w-full` es `w-100`'], ['h-25 h-50 h-75 h-100 h-auto h-fit h-screen', 'Alto'],
                ['max-w-xs max-w-sm max-w-md max-w-lg max-w-xl', 'Ancho máximo: 320, 420, 640, 800 y 1100 px'], ['min-w-0 min-w-full min-h-full min-h-screen max-w-full max-h-full', 'Otros límites'],
                ['relative absolute fixed sticky static', 'Posición'], ['top-N right-N bottom-N left-N inset-N', 'Distancia a cada lado, o a todos'], ['z-N', 'Quién queda encima'],
                ['ratio-1 ratio-4-3 ratio-16-9', 'Proporción'], ['object-cover object-contain', 'Cómo llena su hueco una imagen'],
            ]),
            h2('Otras'),
            classes([
                ['opacity-0 opacity-25 opacity-50 opacity-75 opacity-100', 'Opacidad'], ['overflow-hidden overflow-auto overflow-x-auto overflow-y-auto', 'Lo que no cabe'],
                ['visible invisible sr-only', 'Ocultar guardando el sitio, o dejarlo solo para lectores de pantalla'], ['pointer-none cursor-pointer cursor-not-allowed select-none', 'Ratón y selección'],
                ['flip-rtl', 'Da la vuelta a un icono, como una flecha, si se escribe de derecha a izquierda'], ['align-top align-middle align-bottom list-none', 'Alinear con el texto y listas sin puntos'],
                ['animate-fade animate-up animate-pulse animate-spin transition', 'Aparece, aparece subiendo, parpadea, gira, y cambia con suavidad'],
            ]),
            h2('Media queries'),
            p('Con un corte delante, la clase solo vale desde ese ancho: `md-flex`, `lg-p-6`. Escribe primero el móvil y luego lo que cambia:'),
            code('html', '<!-- 1 columna en el móvil, 2 en tableta y 4 en escritorio -->\n<div class="grid cols-1 md-cols-2 lg-cols-4 gap-4">…</div>\n\n<!-- Solo se ve en pantallas anchas -->\n<nav class="hidden lg-block">…</nav>'),
            table(['Delante', 'Desde', 'Pantalla'], [['sm-', 'sm', 'Móvil grande'], ['md-', 'md', 'Tableta'], ['lg-', 'lg', 'Escritorio'], ['xl-', 'xl', 'Pantalla grande']].map(([a, b, c]) => [`<code>${a}</code>`, `${BREAKPOINTS[b as keyof typeof BREAKPOINTS]} px`, t(c)])),
            p('Lo tienen las de espacio, mostrar, `flex` y `grid`, ancho y alto, `text-*` y posición. En JavaScript están `isBreakpoint` y `onBreakpointChange`, y en tu CSS, `@media`:'),
            table(['Corte', 'Desde', '@media'], Object.entries(BREAKPOINTS).map(([name, px]) => [`<code>${name}</code>`, `${px} px`, px ? `<code>(min-width: ${px}px)</code>` : t('Sin media query')])),
            h2('Tamaños de los componentes'),
            p('Sin nada es el mediano; `-sm`, `-lg` y `-xl` lo cambian: `btn-sm`, `field-lg`. En el componente es `size="sm"`.'),
            table(['Tamaño', 'Clase', 'Alto del campo', 'Alto del botón', 'Letra', ''], ([
                ['Pequeño', '-sm', 32, 29, 12], ['Mediano', '', 40, 40, 14], ['Grande', '-lg', 48, 50, 16], ['Enorme', '-xl', 56, 61, 18],
            ] as const).map(([name, size, field, button, font]) => [t(name), size ? `<code>${size}</code>` : '—', `${field} px`, `${button} px`, `${font} px`, `<span class="btn${size && ` btn${size}`}">${t('Botón')}</span>`])),
            p('Las etiquetas, las barras de progreso y las tablas solo tienen `-sm` y `-lg`. Las tarjetas, `-sm`.'),
            h2('fastle.js'),
            p('Las clases funcionan solas. Con este script, que es opcional, hacen lo mismo que los componentes:'),
            code('html', '<link rel="stylesheet" href="fastle.css">\n<script src="fastle.js" defer></script>'),
            p('Copia también la carpeta `fastle` a su lado: tiene los gráficos, el calendario y los editores, que solo se descargan si los usas.'),
            p('Esto es lo que añade:'),
            table(['Clase', 'Qué añade'], ([
                ['modal menu-panel tip', 'Foco, flechas del teclado, submenús al pasar el ratón y lado contrario si no cabe'],
                ['alert toast spinner-cover', 'Se cierran al pulsarlos y se pueden volver a abrir al momento'],
                ['hold slide', 'Sus eventos, el recorrido y la vuelta al principio'],
                ['carousel accordion read-more stagger-in', 'Flechas, puntos y pestañas; esconder el enlace si el texto cabe; esperar a verse'],
                ['field options-panel slider', 'Ver la contraseña, borrar, buscar en la lista, sugerencias y valores de la barra'],
                ['table filter-chips list', 'Ordenar, elegir, páginas, filtros y cargar más al llegar al final'],
                ['rich-text-source image-editor image-viewer', 'El editor de texto, el de fotos y el visor del componente'],
                ['upload tree', 'Lista de archivos con miniaturas y límites; flechas del teclado y casillas en cascada'],
                ['field-control', 'El calendario del componente en los campos de fecha y el selector en los de color. Con `data-native` se queda el del navegador'],
            ]).map(([a, b]) => [names(a), rich(b)])),
            p('Los eventos se llaman igual que en los componentes, y las funciones están en `fastle`:'),
            code('js', `document.getElementById('borrar').addEventListener('complete', () => fastle.showToast('Borrado'));

fastle.showAlert('Guardado', 'success');
fastle.loading(boton, fetch('/pedidos'));              // un botón cargando
fastle.withSpinner(fetch('/pedidos'), 'Guardando…');   // toda la página
fastle.setErrors(form, { correo: 'Ya está en uso' });  // errores del servidor
fastle.load('clientes', { fetch: pedir, render: fila }); // lista por páginas
fastle.setTheme('dark');`),
            p('Las demás están en la página Funciones.'),
        ].join(''),
    },
    {
        slug: 'idiomas', title: 'Idiomas', group: 'Guías',
        summary: 'Traduce tu página y los componentes, y cambia de idioma al momento.',
        body: (api) => [
            p('Cargas tus textos, los pones con `t(\'clave\')` y `setLang(\'en\')` lo cambia todo. El idioma elegido se recuerda.'),
            example('guia-idiomas', api),
            h2('1. Carga tus textos'),
            p('Una sola vez, en un archivo que importes al empezar:'),
            code('js', `import { initTranslate } from 'fastle-ui/i18n';

initTranslate({
  es: { home: { title: 'Bienvenido', hola: 'Hola, {{nombre}}' } },
  en: { home: { title: 'Welcome', hola: 'Hello, {{nombre}}' } },
});`, 'textos.js'),
            h2('2. Úsalos'),
            p('`t`, `setLang` y `getLang` son las mismas en todas partes:'),
            frameworkTabs([
                { id: 'html', label: 'HTML', content: p('Con `data-t` el texto se pone y se cambia solo. `data-t-placeholder` es para ese atributo; vale cualquiera:') + code('html', `<h1 data-t="home.title"></h1>
<input data-t-placeholder="home.title">`, 'index.html') + p('Desde JavaScript, `onLangChange` avisa cuando cambia el idioma:') + code('js', `import { onLangChange, setLang, t } from 'fastle-ui/i18n';

const pinta = () => (document.querySelector('p').textContent = t('home.hola', { nombre: 'Ana' }));
pinta();
onLangChange(pinta);

document.querySelector('button').onclick = () => setLang('en');`, 'main.js') },
                { id: 'css', label: 'CSS', content: p('Igual que en HTML, con las funciones de `fastle.js`:') + code('html', `<h1 data-t="home.title"></h1>
<button class="btn" onclick="fastle.setLang('en')">English</button>`, 'index.html') },
                { id: 'react', label: 'React', content: code('jsx', `import { Button, useTranslate } from 'fastle-ui/react';

export default function Home() {
  const { t, getLang, setLang } = useTranslate();
  return (
    <>
      <h1>{t('home.title')}</h1>
      <p>{t('home.hola', { nombre: 'Ana' })}</p>
      <Button disabled={getLang() === 'en'} onClick={() => setLang('en')}>English</Button>
    </>
  );
}`, 'Home.jsx') + p('`useTranslate` hace que el componente se actualice al cambiar de idioma.') },
                { id: 'vue', label: 'Vue', content: code('vue', `<script setup>
import { Button, getLang, setLang, t } from 'fastle-ui/vue';
</script>

<template>
  <h1>{{ t('home.title') }}</h1>
  <p>{{ t('home.hola', { nombre: 'Ana' }) }}</p>
  <Button :disabled="getLang() === 'en'" @click="setLang('en')">English</Button>
</template>`, 'Home.vue') },
                { id: 'angular', label: 'Angular', content: code('angular-ts', `import { Component } from '@angular/core';
import { Button, getLang, setLang, t } from 'fastle-ui/angular';

@Component({
  selector: 'app-home',
  imports: [Button],
  template: \`
    <h1>{{ t('home.title') }}</h1>
    <p>{{ t('home.hola', { nombre: 'Ana' }) }}</p>
    <fs-button [disabled]="getLang() === 'en'" (click)="setLang('en')">English</fs-button>
  \`,
})
export class Home {
  // Las plantillas de Angular solo ven lo que hay en la clase
  protected readonly t = t;
  protected readonly getLang = getLang;
  protected readonly setLang = setLang;
}`, 'home.ts') },
                { id: 'svelte', label: 'Svelte', content: code('svelte', `<script>
  import { Button, getLang, setLang, t } from 'fastle-ui/svelte';
</script>

<h1>{t('home.title')}</h1>
<p>{t('home.hola', { nombre: 'Ana' })}</p>
<Button disabled={getLang() === 'en'} onclick={() => setLang('en')}>English</Button>`, 'Home.svelte') },
            ]),
            list([
                'Si un texto falta en el idioma elegido, sale en el primero que cargaste.',
                'Con servidor (Next, Nuxt, SvelteKit) la página llega en el primer idioma y cambia al elegido al cargar.',
            ]),
            h2('De dónde se importan'),
            p('Son las mismas funciones en todas partes. Puedes mezclarlas.'),
            table(['Desde', 'Qué trae', 'Cuándo'], [
                ["<code>'fastle-ui/i18n'</code>", rich('`initTranslate`, `t`, `getLang`, `setLang`, `setLanguages` y `onLangChange`'), t('En cualquier archivo. No carga componentes')],
                ["<code>'fastle-ui'</code>", t('Lo mismo'), t('Si ya importas la librería entera')],
                ["<code>'fastle-ui/vue'</code> <code>'fastle-ui/svelte'</code> <code>'fastle-ui/angular'</code>", rich('Lo mismo, menos `onLangChange`'), t('Junto a los componentes')],
                ["<code>'fastle-ui/react'</code>", rich('`useTranslate`, `initTranslate`, `setLang` y `setLanguages`'), rich('En React, `t` y `getLang` salen de `useTranslate()`')],
            ]),
            p('En React, usa `t` de `fastle-ui/i18n` solo fuera del JSX, por ejemplo en un `onClick`. Dentro del JSX no se actualizaría:'),
            code('jsx', `import { t } from 'fastle-ui/i18n';
import { showToast } from 'fastle-ui/toast';

const guardar = () => showToast(t('home.title')); // bien: se lee al pulsar`),
            h2('Árabe y hebreo'),
            p('Se escriben de derecha a izquierda. Con `setLang(\'ar\')` la página se da la vuelta sola: los componentes, los iconos y las clases, como `ml-2`.'),
            p('Para darle la vuelta solo a una parte:'),
            code('html', '<div dir="rtl">…</div>'),
            h2('Traducir los componentes'),
            p('Sus textos, como «Cerrar» o «Buscar», ya vienen en español e inglés. Para otro idioma, ponlos dentro de `fastle`:'),
            code('js', `initTranslate({
  fr: {
    home: { title: 'Bienvenue' },
    fastle: { Close: 'Fermer', Search: 'Rechercher' },
  },
});`),
            p('Aquí están todos para copiar. Cambia solo el texto de la derecha, sin tocar lo que va entre `{{ }}`:'),
            `<details class="collapse"><summary class="collapse-title">${t('Ver los {{n}} textos', { n: COMPONENT_TEXTS.length + Object.keys(MESSAGES.es).length })}</summary><div class="collapse-content">${codeBlock('js', textsToCopy(), lang() === 'es' ? 'textos.js' : 'texts.js')}</div></details>`,
        ].join(''),
    },
    {
        slug: 'formularios', title: 'Formularios', group: 'Guías',
        summary: 'Cómo enviar los campos y validarlos.',
        body: (api) => [
            p('Los campos funcionan dentro de un <form> normal. Prueba a enviarlo vacío.'),
            example('guia-formulario', api),
            h2('Los campos'),
            `<p class="chips">${Object.values(api.components).filter((c) => c.formAssociated && c.tag !== 'fs-button').map((c) => tagLink(c.tag)).join(' ')}</p>`,
            p('Todos tienen `value`, `name`, `disabled`, `validity`, `checkValidity()` y `reportValidity()`, como un <input>.'),
            h2('Validar con reglas'),
            p('Envuelve el formulario en <fs-form> y pon las reglas en `rules`, separadas por `|`. Vale también para los campos nativos.'),
            code('html', `<fs-form id="alta">
  <form>
    <fs-input label="Correo" name="email" rules="required|email"></fs-input>
    <fs-input label="Contraseña" name="password" type="password" rules="required|minLength:8"></fs-input>
    <fs-input label="Repítela" name="password2" type="password" rules="required|sameAs:password"></fs-input>
    <fs-button type="submit">Crear cuenta</fs-button>
  </form>
</fs-form>`),
            code('js', `alta.addEventListener('fs-submit', async (e) => {
  const res = await api.crear(e.detail.values);
  if (res.errores) alta.setErrors(res.errores); // { email: 'Ese correo ya existe' }
});`),
            `<p>${t('Hay ejemplos funcionando en la <a href="/docs/componentes/form/">página de Form</a>.')}</p>`,
            h2('Las reglas'),
            table(['Regla', 'Qué pide'], Object.entries(RULES).map(([name, what]) => [`<code>${name}</code>`, rich(what)])),
        ].join(''),
    },
    {
        slug: 'eventos', title: 'Eventos', group: 'Guías',
        summary: 'Qué avisa cada componente y cuándo.',
        body: (api) => [
            p('Los de siempre (`click`, `input`, `change`) y los propios de cada componente. Los datos van en `detail`.'),
            code('js', `document.querySelector('fs-menu').addEventListener('select', (e) => {
  console.log(e.detail.value);
});

// Muchos se pueden cancelar: el modal se queda abierto
modal.addEventListener('close-request', (e) => {
  if (hayCambios) e.preventDefault();
});`),
            h2('Todos los eventos'),
            table(['Evento', 'Componente', 'Cuándo se lanza'], Object.values(api.components).flatMap((c) =>
                c.events.filter((e) => !e.from).map((e) => [`<code>${e.name}</code>`, tagLink(c.tag), sentence(e.doc || eventDoc(e.name))]))),
        ].join(''),
    },
    {
        slug: 'funciones', title: 'Funciones', group: 'Referencia',
        summary: 'Lo que puedes llamar desde JavaScript.',
        body: (api) => [
            p('Impórtalas de `fastle-ui`, o úsalas en el HTML con `fastle.` delante:'),
            code('html', `<button class="btn" onclick="fastle.setLang('en')">English</button>
<button class="btn" onclick="fastle.toggleTheme()">Tema</button>`),
            p('Con `fastle.js` están todas menos las del PDF y las de filtros.'),
        ].join('') + FUNCTION_GROUPS.map(([title, modules]) => {
            const items = publicFunctions(api).filter((f) => modules.includes(f.module));
            return h2(title) + items.map((f) => functionDoc(f, api)).join('');
        }).join(''),
    },
    {
        slug: 'crear', title: 'Crear un componente', group: 'Referencia',
        summary: 'Haz el tuyo con la misma base.',
        body: (api) => [
            p('Un componente es un archivo con sus estilos dentro:'),
            code('ts', `import { FastleElement, define } from 'fastle-ui/utils/base';
import { schemeCss } from 'fastle-ui/utils/scheme';
import { createComponentSheet } from 'fastle-ui/utils/styles';

// Sirve dentro del componente y también en la página: <div class="note note-danger">
const noteSheet = createComponentSheet(\`
    :host { display: block; }
    .note { padding: 12px 16px; border-left: 4px solid var(--c-100); background: var(--fs-surface); }
    .note-lg { padding: 20px 24px; }
    \${schemeCss('note')}
\`);

// <fs-note variant="danger" size="lg" _title="color: red" heading="Ojo">Texto</fs-note>
export class FsNote extends FastleElement {
    static observedAttributes = ['heading', 'variant', 'size'];
    static sheets = [noteSheet];
    static root = 'note';                            // la clase del elemento principal
    static variants = { variant: '', size: '' };     // atributos que se convierten en clases
    static parts = ['title'];                        // partes que se cambian con _title

    protected render() {
        this.shadowRoot!.innerHTML = '<div class="note"><b part="title"></b><slot></slot></div>';
    }

    protected update() {
        this.shadowRoot!.querySelector('b')!.textContent = this.getAttribute('heading');
    }
}

define('fs-note', FsNote);`, 'note.ts'),
            h2('render y update'),
            p('`render` crea lo de dentro, una sola vez. `update` se ejecuta cada vez que cambia un atributo.'),
            h2('Funciones'),
            ...baseFunctions(api).map((f) => functionDoc(f, api)),
        ].join(''),
    },
    {
        slug: 'tipos', title: 'Tipos', group: 'Referencia',
        summary: 'Para TypeScript. Se importan de `fastle-ui`.',
        body: (api) => Object.values(api.types).filter((t) => t.alias !== 'class' || t.members.length)
            .sort((a, b) => a.name.localeCompare(b.name)).map((t) => typeDoc(t, api)).join(''),
    },
];

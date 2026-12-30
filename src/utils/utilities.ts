import { SCHEMES } from './scheme';
import { BREAKPOINTS } from './breakpoints';
import { colorCss, LEVELS, SINGLE } from './color-classes';
import { addToPage, boxes, createSheet } from './styles';

// Las clases de utilidad (m-2, fw-500, border-primary-1, md-flex…). Se escriben con listas para que todas sigan
// la misma regla: si existe p-3, existen m-3, gap-3 y md-p-3.

type Rules = [name: string, css: string][];

/** Pasos de espacio: cada número son 4 px (--fs-space) */
const STEPS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16];
const space = (n: number) => (n ? `calc(var(--fs-space) * ${n})` : '0');
const round = (n: number) => (n ? `calc(var(--fs-radius-step) * ${n})` : '0');

const each = <T>(items: readonly T[], rule: (item: T) => Rules[number]): Rules => items.map(rule);
const all = (list: Record<string, string>): Rules => Object.entries(list);

const SIDES: Record<string, string[]> = {
    // Izquierda y derecha, tal como se lee: en árabe o hebreo se cambian de lado solas
    '': [''], x: ['-inline'], y: ['-block'], t: ['-top'], r: ['-inline-end'], b: ['-bottom'], l: ['-inline-start'],
};
const spacing = (letter: string, property: string): Rules => Object.entries(SIDES).flatMap(([side, names]) =>
    [...each(STEPS, (n): Rules[number] => [`${letter}${side}-${n}`, names.map((name) => `${property}${name}:${space(n)}`).join(';')]),
        ...(letter === 'm' ? [[`m${side}-auto`, `margin${names[0]}:auto`] as Rules[number]] : [])]);

/** Lo que también existe por pantalla: md-flex, lg-cols-4, sm-p-2… */
const responsive: Rules = [
    // Mostrar
    ...all({
        hidden: 'display:none', block: 'display:block', inline: 'display:inline', 'inline-block': 'display:inline-block',
        flex: 'display:flex', 'inline-flex': 'display:inline-flex', grid: 'display:grid',
    }),
    // Flex y grid
    ...all({
        'flex-row': 'flex-direction:row', 'flex-col': 'flex-direction:column',
        'flex-row-reverse': 'flex-direction:row-reverse', 'flex-col-reverse': 'flex-direction:column-reverse',
        'flex-wrap': 'flex-wrap:wrap', 'flex-nowrap': 'flex-wrap:nowrap',
        'flex-1': 'flex:1 1 0;min-width:0', 'flex-auto': 'flex:1 1 auto', 'flex-none': 'flex:none',
        'items-start': 'align-items:flex-start', 'items-center': 'align-items:center', 'items-end': 'align-items:flex-end',
        'items-stretch': 'align-items:stretch', 'items-baseline': 'align-items:baseline',
        'justify-start': 'justify-content:flex-start', 'justify-center': 'justify-content:center', 'justify-end': 'justify-content:flex-end',
        'justify-between': 'justify-content:space-between', 'justify-around': 'justify-content:space-around', 'justify-evenly': 'justify-content:space-evenly',
        'self-start': 'align-self:flex-start', 'self-center': 'align-self:center', 'self-end': 'align-self:flex-end', 'self-stretch': 'align-self:stretch',
        'order-first': 'order:-1', 'order-last': 'order:99',
        // Tantas columnas como quepan, con --min de ancho mínimo
        'cols-auto': 'grid-template-columns:repeat(auto-fit,minmax(min(var(--min,240px),100%),1fr))', 'span-full': 'grid-column:1 / -1',
    }),
    ...each([1, 2, 3, 4, 5, 6, 12], (n) => [`cols-${n}`, `grid-template-columns:${n === 1 ? '' : `repeat(${n},`}minmax(0,1fr)${n === 1 ? '' : ')'}`]),
    ...each([1, 2, 3, 4, 5, 6, 8, 9, 10, 12], (n) => [`span-${n}`, `grid-column:span ${n}`]),
    ...each(STEPS, (n) => [`gap-${n}`, `gap:${space(n)}`]),
    ...each(STEPS, (n) => [`gap-x-${n}`, `column-gap:${space(n)}`]),
    ...each(STEPS, (n) => [`gap-y-${n}`, `row-gap:${space(n)}`]),
    // Espacio
    ...spacing('m', 'margin'),
    ...spacing('p', 'padding'),
    // Medidas
    ...['w', 'h'].flatMap((letter): Rules => {
        const property = letter === 'w' ? 'width' : 'height';
        return [...each([25, 50, 75, 100], (n): Rules[number] => [`${letter}-${n}`, `${property}:${n}%`]),
            [`${letter}-full`, `${property}:100%`], [`${letter}-auto`, `${property}:auto`], [`${letter}-fit`, `${property}:fit-content`],
            [`${letter}-screen`, `${property}:100d${letter === 'w' ? 'vw' : 'vh'}`]];
    }),
    // Texto
    ...all({
        'text-xs': 'font-size:12px', 'text-sm': 'font-size:14px', 'text-md': 'font-size:16px', 'text-lg': 'font-size:20px', 'text-xl': 'font-size:28px', 'text-xxl': 'font-size:40px',
        'text-left': 'text-align:start', 'text-center': 'text-align:center', 'text-right': 'text-align:end', 'text-justify': 'text-align:justify',
    }),
    // Posición
    ...all({ static: 'position:static', relative: 'position:relative', absolute: 'position:absolute', fixed: 'position:fixed', sticky: 'position:sticky' }),
];

const fixed: Rules = [
    // Medidas
    ...all({
        'max-w-xs': 'max-width:320px', 'max-w-sm': 'max-width:420px', 'max-w-md': 'max-width:640px', 'max-w-lg': 'max-width:800px', 'max-w-xl': 'max-width:1100px',
        'max-w-full': 'max-width:100%', 'max-w-none': 'max-width:none', 'max-h-full': 'max-height:100%', 'max-h-screen': 'max-height:100dvh',
        'min-w-0': 'min-width:0', 'min-w-full': 'min-width:100%', 'min-h-0': 'min-height:0', 'min-h-full': 'min-height:100%', 'min-h-screen': 'min-height:100dvh',
        grow: 'flex-grow:1', 'grow-0': 'flex-grow:0', shrink: 'flex-shrink:1', 'shrink-0': 'flex-shrink:0', 'place-center': 'place-items:center',
        'ratio-1': 'aspect-ratio:1', 'ratio-4-3': 'aspect-ratio:4 / 3', 'ratio-16-9': 'aspect-ratio:16 / 9',
        'object-cover': 'object-fit:cover', 'object-contain': 'object-fit:contain',
    }),
    // Posición
    ...Object.entries({ top: 'top', right: 'inset-inline-end', bottom: 'bottom', left: 'inset-inline-start', inset: 'inset' })
        .flatMap(([side, property]) => each(LEVELS, (n): Rules[number] => [`${side}-${n}`, `${property}:${space(n)}`])),
    ...each(LEVELS, (n) => [`z-${n}`, `z-index:${n}`]),
    // Texto
    ...each([100, 200, 300, 400, 500, 600, 700, 800, 900], (n) => [`fw-${n}`, `font-weight:${n}`]),
    ...each([10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64], (n) => [`fs-${n}`, `font-size:${n}px`]),
    ...all({
        bold: 'font-weight:700', italic: 'font-style:italic', 'not-italic': 'font-style:normal',
        underline: 'text-decoration:underline', 'line-through': 'text-decoration:line-through', 'no-underline': 'text-decoration:none',
        uppercase: 'text-transform:uppercase', lowercase: 'text-transform:lowercase', capitalize: 'text-transform:capitalize',
        'lh-1': 'line-height:1', 'lh-sm': 'line-height:1.25', 'lh-md': 'line-height:1.5', 'lh-lg': 'line-height:2',
        'font-mono': 'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
        nowrap: 'white-space:nowrap', 'pre-line': 'white-space:pre-line', 'break-words': 'overflow-wrap:anywhere',
        truncate: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap',
        'align-top': 'vertical-align:top', 'align-middle': 'vertical-align:middle', 'align-bottom': 'vertical-align:bottom',
    }),
    ...each([1, 2, 3, 4, 5, 6], (n) => [`lines-${n}`, `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${n};overflow:hidden`]),
    // Redondeo
    ['rounded', 'border-radius:var(--fs-radius)'],
    ...each(LEVELS, (n) => [`rounded-${n}`, `border-radius:${round(n)}`]),
    ['rounded-full', 'border-radius:var(--fs-radius-full)'],
    // Radio horizontal y vertical. Con uno solo, las esquinas son redondas; con los dos, ovaladas
    ...['x', 'y'].flatMap((axis) => each(LEVELS, (n): Rules[number] => [`rounded-${axis}-${n}`,
        `--fs-rounded-${axis}:${n ? round(n) : '0px'};border-radius:var(--fs-rounded-x,var(--fs-rounded-y)) / var(--fs-rounded-y,var(--fs-rounded-x))`])),
    ...Object.entries({ top: ['start-start', 'start-end'], bottom: ['end-start', 'end-end'], left: ['start-start', 'end-start'], right: ['start-end', 'end-end'] })
        .flatMap(([side, corners]) => each(LEVELS, (n): Rules[number] => [`rounded-${side}-${n}`, corners.map((corner) => `border-${corner}-radius:${round(n)}`).join(';')])),
    // Sombras
    ['shadow', 'box-shadow:var(--fs-shadow)'],
    ...each(LEVELS, (n) => [`shadow-${n}`, `box-shadow:${n ? `var(--fs-shadow-${n})` : 'none'}`]),
    // Lo demás
    ...each([0, 25, 50, 75, 100], (n) => [`opacity-${n}`, `opacity:${n / 100}`]),
    ...['auto', 'hidden', 'visible', 'scroll'].map((v): Rules[number] => [`overflow-${v}`, `overflow:${v}`]),
    ...all({
        'overflow-x-auto': 'overflow-x:auto', 'overflow-y-auto': 'overflow-y:auto', 'overflow-x-hidden': 'overflow-x:hidden', 'overflow-y-hidden': 'overflow-y:hidden',
        visible: 'visibility:visible', invisible: 'visibility:hidden',
        'pointer-none': 'pointer-events:none', 'pointer-auto': 'pointer-events:auto', 'cursor-pointer': 'cursor:pointer', 'cursor-default': 'cursor:default',
        'cursor-not-allowed': 'cursor:not-allowed', 'cursor-grab': 'cursor:grab',
        'select-none': 'user-select:none', 'select-all': 'user-select:all', 'select-text': 'user-select:text',
        'list-none': 'list-style:none;margin:0;padding:0',
        // Solo para lectores de pantalla
        'sr-only': 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0',
    }),
];

// Un ancho o un alto con relleno (w-100 p-3) no se sale de su sitio
const css = (rules: Rules, prefix = '') => rules.map(([name, body]) =>
    `.${prefix}${name}{${body}${/^(max-|min-)?[wh]-/.test(name) ? ';box-sizing:border-box' : ''}}`).join('\n');

const BORDER_SIDES: Record<string, string> = { top: 'top', right: 'inline-end', bottom: 'bottom', left: 'inline-start', x: 'inline', y: 'block' };
const SIDE_BORDERS = Object.entries(BORDER_SIDES).map(([name, side]) => `.border-${name}{border-${side}:1px solid var(--fs-border)}\n`
    + LEVELS.map((n) => `.border-${name}-${n}{border-${side}:${n ? `${n}px solid var(--fs-border)` : '0'}}`).join('\n')).join('\n');
const BORDER_STYLES = ['solid', 'dashed', 'dotted'].map((style) => `.border-${style}{border-style:${style}}`).join('\n') + '\n.border-transparent{border-color:transparent}';

/** Lo que no es de una sola propiedad: la página, los títulos y las animaciones */
const BASE = `
    /* Toda la página con el estilo de Fastle, solo si lo pides: <body class="fs-body"> */
    .fs-body { margin: 0; font-family: var(--fs-font); line-height: 1.5; color: var(--fs-text); background-color: var(--fs-background); }
    .fs-body, .fs-body *, .fs-body *::before, .fs-body *::after { box-sizing: border-box; }

    .container { width: 100%; max-width: 1100px; margin-inline: auto; padding-inline: 16px; }

    /* Títulos */
    .h1 { font-size: 30px; line-height: 38px; font-weight: 700; }
    .h2 { font-size: 26px; line-height: 33px; font-weight: 700; }
    .h3 { font-size: 22px; line-height: 29px; font-weight: 600; }
    .h4 { font-size: 20px; line-height: 26px; font-weight: 600; }
    .h5 { font-size: 18px; line-height: 24px; font-weight: 600; }
    .h6 { font-size: 16px; line-height: 22px; font-weight: 600; }
    .overline { font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--fs-text-subtle); }

    /* Animaciones */
    .animate-fade { animation: fs-fade 500ms ease-out both; }
    .animate-up { animation: fs-up 500ms ease-out both; }
    .animate-pulse { animation: fs-pulse 1.6s ease-in-out infinite; }
    .animate-spin { animation: fs-turn 1s linear infinite; }
    .transition { transition: all var(--fs-duration) ease; }

    @keyframes fs-fade { from { opacity: 0; } }
    @keyframes fs-up { from { opacity: 0; transform: translateY(16px); } }
    @keyframes fs-pulse { 50% { opacity: 0.5; } }
    @keyframes fs-turn { to { rotate: 360deg; } }
`;

/** Todas, en orden: lo que va después gana */
const utilitiesCss = () => `
@layer fs.base, fs.components, fs.utilities;
/* El radio de rounded-x y rounded-y no pasa a los hijos */
@property --fs-rounded-x { syntax: "*"; inherits: false; }
@property --fs-rounded-y { syntax: "*"; inherits: false; }
@layer fs.utilities {
${BASE}
${boxes(BASE)}
${css(fixed)}
.border{border:1px solid var(--fs-border)}
${LEVELS.map((n) => `.border-${n}{border:${n ? `${n}px solid var(--fs-border)` : '0'}}`).join('\n')}
${colorCss(SCHEMES, SINGLE, SIDE_BORDERS, BORDER_STYLES)}
/* color-muted es el texto secundario; el gris claro es color-muted-100 */
.color-muted{color:var(--fs-text-muted)}
.bg-transparent{background-color:transparent}
.color-inherit{color:inherit}
/* Iconos que apuntan a un lado: se giran de derecha a izquierda */
.flip-rtl:dir(rtl){scale:-1 1}
.color-1{color:var(--fs-primary-100)}
.color-2{color:var(--fs-secondary-100)}
.bg-1{background-color:var(--fs-primary-100)}
.bg-2{background-color:var(--fs-secondary-100)}
${css(responsive)}
${(['sm', 'md', 'lg', 'xl'] as const).map((name) => `@media (min-width: ${BREAKPOINTS[name]}px) {\n${css(responsive, `${name}-`)}\n}`).join('\n')}
}
`;

addToPage(createSheet(typeof document === 'undefined' ? '' : utilitiesCss()));

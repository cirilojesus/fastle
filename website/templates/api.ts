import { pageOfTag } from '../content';
import { t, tCode } from '../i18n';
import { esc, rich, richText, slugify, table } from './html';

export type Named = { names: string[]; doc: string; from?: string };
export type ApiComponent = {
    tag: string; className: string; module: string; doc: string; examples: string[]; notes: string[];
    attrs: Named[]; slots: Named[]; cssparts: Named[];
    /** Las partes que se cambian con _nombre="…" */
    parts: string[];
    events: { name: string; doc: string; from?: string }[];
    props: { name: string; type: string; doc: string; readonly: boolean; from?: string }[];
    methods: { name: string; signatures: string[]; doc: string; examples: string[]; from?: string }[];
    extends: string | null; formAssociated: boolean;
};
export type ApiType = {
    name: string; module: string; alias: string; doc: string; extends: string[]; typeParams: string[];
    members: { name: string; type: string; optional: boolean; doc: string }[];
};
export type ApiFunction = { name: string; module: string; kind: 'function' | 'const' | 'class'; signatures: string[]; doc: string; examples: string[] };
export type Api = {
    components: Record<string, ApiComponent>;
    functions: Record<string, ApiFunction>;
    types: Record<string, ApiType>;
};

const name = (text: string) => `<code>${esc(text)}</code>`;

/** Lo que significa lo mismo en todos los componentes, para no repetirlo en cada uno */
const COMMON: Record<string, string> = {
    label: 'La etiqueta', placeholder: 'Texto de ejemplo cuando está vacío', value: 'El valor', name: 'El nombre con el que se envía en el formulario',
    helper: 'Texto de ayuda, debajo', error: 'Mensaje de error, debajo. Mientras lo tenga, el campo no es válido', required: 'Obligatorio', disabled: 'Desactivado',
    readonly: 'Se ve, pero no se puede cambiar', checked: 'Marcado', selected: 'Elegida al empezar', open: 'Abierto', loading: 'Cargando: no se puede pulsar',
    block: 'Ocupa todo el ancho', 'color-scheme': 'El color: primary, success, danger… o uno tuyo',
    isDisabled: '¿Está desactivado?', validity: 'Qué falla, como en un <input>', validationMessage: 'El mensaje de error',
    completed: '¿Se ha completado?', maxIndex: 'La última posición', numPages: 'Cuántas páginas tiene', fields: 'Los campos del filtro', end: 'El final, en date-range',
};
const EVENTS: Record<string, string> = { change: 'Al cambiar el valor', open: 'Al abrirse', close: 'Al cerrarse' };
export const eventDoc = (event: string) => EVENTS[event] ?? '';
const METHODS: Record<string, string> = {
    next: 'Pasa a la siguiente', prev: 'Vuelve a la anterior', zoomIn: 'Acerca', zoomOut: 'Aleja', resetZoom: 'Vuelve al tamaño normal', focus: 'Pone el foco', blur: 'Quita el foco',
    click: 'Lo pulsa', select: 'Selecciona el texto', toggle: 'Enseña u oculta', hide: 'Lo cierra', isOpen: '¿Está abierto?', isVisible: '¿Se ve?', isCompleted: '¿Se ha completado?',
    isDisabled: '¿Está desactivado?', enable: 'Activa los campos', getValues: 'Todos los valores', getValue: 'El valor de un campo', getErrors: 'Los errores que hay ahora',
    deleteSelected: 'Borra lo seleccionado', nextPage: 'Página siguiente', prevPage: 'Página anterior', searchNext: 'Resultado siguiente', searchPrev: 'Resultado anterior', clearSearch: 'Quita la búsqueda',
    getHTML: 'El contenido en HTML', getText: 'El contenido sin formato', checkValidity: '¿Es válido?', reportValidity: '¿Es válido? Si no, enseña el error',
};
/** Las frases empiezan en mayúscula; los valores (sm, solid, "false"…) se quedan como son */
const VALUE = /^(?!abierto|activo|desactivado|rango|progreso|redondeo|suelto|rejilla)(?:[\w-]+(?:,| \(|:| ·| o | \/| por defecto|$)|detail\b|sm\b|id\b)/;
export const sentence = (text: string) => richText(VALUE.test(text) ? t(text) : t(text).replace(/^[a-záéíóú]/, (letter) => letter.toUpperCase()));
/** Un valor simple: con el atributo ya está explicado */
const SIMPLE = /^(?:string|number|boolean|'[^']*'|null|undefined| \| )+$/;
const dashed = (text: string) => text.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const has = (list: Record<string, string>, key: string) => Object.hasOwn(list, key);
/** Lo que tienen todos los campos está en la guía de formularios */
const INHERITED = ['FastleElement', 'FormControl', 'ListField', 'ToggleElement'];

/** Los atributos sin explicación propia: los comunes, uno a uno; los demás son los del <input> */
function attrRows(attrs: Named[]) {
    return attrs.flatMap(({ names, doc }) => {
        if (doc) return [[names.map(name).join(' '), sentence(doc)]];
        const native = names.filter((n) => !has(COMMON, n));
        return [
            ...names.filter((n) => has(COMMON, n)).map((n) => [name(n), t(COMMON[n])]),
            ...(native.length ? [[native.map(name).join(' '), rich('Igual que en un <input>')]] : []),
        ];
    });
}

/** Los tipos de la librería que salen en un texto enlazan a su página */
const typeText = (text: string, api: Api) => `<code class="type">${esc(tCode(text)).replace(/\b[A-Z]\w+/g, (word) =>
    (api.types[word] ? `<a href="/docs/tipos/#${word}">${word}</a>` : word))}</code>`;

export function componentApi(c: ApiComponent, api: Api, showDoc: boolean) {
    const block = (title: string, hint: string, content: string) => `<h4 id="${c.tag}-${slugify(t(title))}">${t(title)}${hint ? ` <small>${t(hint)}</small>` : ''}</h4>${content}`;
    const own = ({ from }: { from?: string }) => !from || !INHERITED.includes(from);
    const attributes = new Set(c.attrs.flatMap((a) => a.names));
    // Las que son iguales que su atributo ya están explicadas arriba: solo se nombran
    const same = c.props.filter((x) => !x.readonly && attributes.has(dashed(x.name)) && (!x.doc || SIMPLE.test(x.type)));
    const props = c.props.filter((x) => own(x) && !same.includes(x));
    const methods = c.methods.filter((m) => own(m) && !['refreshTexts', 'focusIn'].includes(m.name));
    const parts = c.parts.filter((part) => part !== 'box' && part !== 'icon');
    return `<section class="api" id="${c.tag}">
        <h3><code>&lt;${c.tag}&gt;</code></h3>
        ${showDoc && c.doc ? `<p>${rich(c.doc)}</p>` : ''}
        ${c.notes.map((note) => `<p>${rich(note)}</p>`).join('')}
        ${block('Atributos', '', table(['Atributo', 'Qué hace'], [
            ...attrRows(c.attrs),
            ...(showDoc ? [] : [[['box', ...parts].map((part) => name(`_${part}`)).join(' '), rich('Estilos para cada parte de dentro: `_box="padding: 20; color: red"`')]]),
            ...(!showDoc && c.parts.includes('icon') ? [[name('_icon'), rich('Los iconos de dentro: `_icon="color: red, size: 24, variant: solid"`')]] : []),
        ]))}
        ${same.length ? `<p>${t('También son propiedades en JavaScript:')} ${same.map((x) => name(x.name)).join(' ')}</p>` : ''}
        ${c.events.length ? block('Eventos', '', table(['Evento', 'Cuándo se lanza'], c.events.map((e) => [name(e.name), sentence(e.doc || EVENTS[e.name] || '')]))) : ''}
        ${c.slots.length ? block('Slots', '', table(['Slot', 'Qué va'], c.slots.map((s) => [s.names[0] ? s.names.map((n) => name(n)).join(' ') : t('Sin nombre'), sentence(s.doc)]))) : ''}
        ${props.length ? block('Propiedades', 'desde JavaScript', table(['Propiedad', 'Tipo', 'Qué es'],
            props.map((x) => [name(x.name) + (x.readonly ? `<small>${t('solo lectura')}</small>` : ''), typeText(x.type, api), sentence(x.doc || COMMON[x.name] || '')]))) : ''}
        ${methods.length ? block('Métodos', '', table(['Método', 'Qué hace'],
            methods.map((m) => [m.signatures.map((s) => typeText(s, api)).join('<br>'), sentence(m.doc || METHODS[m.name] || '')]))) : ''}
    </section>`;
}

/** Las usa la propia librería: están exportadas, pero nadie las necesita para usar los componentes */
const INTERNAL = ['RULE_NAMES', 'refreshIcons', 'iconSvg', 'iconHtml', 'loadIcon', 'watchBreakpoints', 'translate', 'tr', 'STAGGER_PRESETS', 'compareValues', 'createModal', 'ruleMessage'];
/** Los módulos para hacer componentes nuevos, que tienen su guía */
const BASE = ['utils/base', 'utils/styles', 'utils/scheme', 'utils/floating'];
export const publicFunctions = (api: Api) => Object.values(api.functions).filter((f) => !INTERNAL.includes(f.name) && !BASE.includes(f.module));
export const baseFunctions = (api: Api) => Object.values(api.functions).filter((f) => BASE.includes(f.module) && f.name !== 'css');

export const functionDoc = (f: ApiFunction, api: Api) => `<section class="api" id="${f.name}">
    <h3><code>${esc(f.name)}</code></h3>
    <p>${f.signatures.map((s) => typeText(s, api)).join('<br>')}</p>
    ${f.doc ? `<p>${rich(f.doc)}</p>` : ''}
    ${f.examples.map((e) => `<pre class="mini"><code>${esc(tCode(e))}</code></pre>`).join('')}
</section>`;

export const typeDoc = (type: ApiType, api: Api) => `<section class="api" id="${type.name}">
    <h3><code>${esc(type.name)}${type.typeParams.length ? `&lt;${type.typeParams.join(', ')}&gt;` : ''}</code></h3>
    ${type.doc ? `<p>${rich(type.doc)}</p>` : ''}
    ${type.extends.length ? `<p>${t('Incluye')} ${type.extends.map((e) => typeText(e, api)).join(', ')}</p>` : ''}
    ${type.alias && type.alias !== 'class' ? `<p>${typeText(type.alias, api)}</p>` : ''}
    ${type.members.length ? table(['Campo', 'Tipo', 'Qué es'], type.members.map((m) => [name(m.name) + (m.optional ? '' : `<small>${t('obligatorio')}</small>`), typeText(m.type, api), rich(m.doc)])) : ''}
</section>`;

export const tagLink = (tag: string) => `<a href="${pageOfTag(tag) ?? '#'}"><code>&lt;${tag}&gt;</code></a>`;

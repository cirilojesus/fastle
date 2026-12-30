// Permite dar estilo a las partes internas de un componente desde sus atributos:
//   <fs-button _text="color: '#ee3', fontsize: 33">
// "_text" busca dentro del componente los elementos con part="text".
// Si la parte es un icono, o tiene alguno dentro, también cambia cómo se dibuja:
//   <fs-button icon="heart" _icon="color: red, size: 24, variant: solid">
import { ICON_OPTIONS, styleIcons, type IconStyle } from './icons';

// partAttributes('box', 'text')  ->  ['_box', '_text'], para observedAttributes
export function partAttributes(...parts: string[]) {
    return parts.map((part) => `_${part}`);
}

// Devuelve true si el atributo era de una parte (empieza por "_")
export function applyPartStyle(host: HTMLElement, attribute: string) {
    if (!attribute.startsWith('_')) return false;

    const { styles, icon } = parseStyles(host.getAttribute(attribute) ?? '');
    const part = attribute.slice(1);
    let elements = [...host.shadowRoot!.querySelectorAll<HTMLElement>(`[part~="${part}"]`)];
    // _box es el elemento principal, se llame como se llame su part
    if (part === 'box' && !elements.length) elements = [host.shadowRoot!.firstElementChild as HTMLElement].filter(Boolean);

    for (const element of elements) {
        const applied = appliedStyles.get(element) ?? {};
        // Solo se quita lo que puso este atributo: el componente también usa estilos en línea
        for (const name of applied[part] ?? []) element.style.removeProperty(name);
        for (const [name, value] of styles) element.style.setProperty(name, value);
        appliedStyles.set(element, { ...applied, [part]: styles.map(([name]) => name) });
        styleIcons(element, part, icon);
    }
    return true;
}

const appliedStyles = new WeakMap<Element, Record<string, string[]>>();

function parseStyles(text: string) {
    const styles: [name: string, value: string][] = [];
    const icon: IconStyle = {};

    for (const piece of splitStyles(text)) {
        const colon = piece.indexOf(':');
        const rawName = piece.slice(0, colon).trim();
        if (ICON_OPTIONS.includes(rawName)) {
            const value = unquote(piece.slice(colon + 1).trim());
            Object.assign(icon, { [rawName]: value && !isNaN(+value) ? +value : value });
            continue;
        }
        const name = propertyName(rawName);
        const value = name && propertyValue(name, piece.slice(colon + 1).trim());

        if (name && value) styles.push([name, value]);
        else console.warn(`fastle: estilo no válido "${piece.trim()}"`);
    }
    return { styles, icon };
}

const unquote = (text: string) => text.replace(/^(['"])(.*)\1$/, '$2').trim();

// Separa por "," o ";", salvo dentro de comillas o paréntesis: rgb(0, 0, 0)
function splitStyles(text: string) {
    const pieces: string[] = [];
    let current = '';
    let quote = '';
    let depth = 0;

    for (const char of text.trim().replace(/^\{|\}$/g, '')) {
        if (quote) {
            if (char === quote) quote = '';
        } else if (char === '"' || char === "'") {
            quote = char;
        } else if (char === '(') {
            depth++;
        } else if (char === ')') {
            depth--;
        } else if ((char === ',' || char === ';') && depth === 0) {
            pieces.push(current);
            current = '';
            continue;
        }
        current += char;
    }
    pieces.push(current);
    return pieces.filter((piece) => piece.trim());
}

let knownNames: Map<string, string> | undefined;

// Acepta font-size, fontSize y fontsize
function propertyName(name: string) {
    if (name.startsWith('--')) return name;

    if (!knownNames) {
        knownNames = new Map();
        for (const key in document.documentElement.style) {
            const dashed = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
            knownNames.set(simplify(key), dashed);
        }
    }
    return knownNames.get(simplify(name));
}

function simplify(name: string) {
    return name.replaceAll('-', '').toLowerCase();
}

// Quita las comillas y añade px a los números que lo necesitan (33 -> 33px, pero opacity: 0.5)
function propertyValue(name: string, raw: string) {
    const value = unquote(raw);
    if (!value || name.startsWith('--')) return value;
    return [value, `${value}px`].find((option) => CSS.supports(name, option));
}

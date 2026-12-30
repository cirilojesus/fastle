// Lo que comparten los componentes de React, Vue, Angular y Svelte: pasar propiedades y eventos al elemento <fs-…>

/** Lo que entiende cada componente. Lo escribe scripts/generate.mjs a partir de src */
export type Meta = {
    /** Atributos, con guiones */
    attrs: string[];
    /** Propiedades que se pueden cambiar */
    props: string[];
    events: string[];
    /** Atributos que se apagan con "false" (los demás, quitándolos) */
    off: string[];
};
export type Values = Record<string, unknown>;

const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** onActiveChange u onactive-change → 'active-change', si el componente lanza ese evento */
function eventOf(meta: Meta, key: string) {
    if (!/^on[a-zA-Z]/.test(key)) return undefined;
    const name = key.slice(2).replaceAll('-', '').toLowerCase();
    return meta.events.find((event) => event.replaceAll('-', '') === name);
}

/** Separa lo que es del componente (own) de lo normal de cualquier elemento: class, style, id, aria-… (rest) */
export function split(meta: Meta, all: Values) {
    const own: Values = {};
    const rest: Values = {};
    for (const [key, value] of Object.entries(all)) {
        const mine = key.startsWith('_') || eventOf(meta, key) || meta.props.includes(camel(key)) || meta.attrs.includes(kebab(key));
        if (mine) own[key.startsWith('_') || key.startsWith('on') ? key : camel(key)] = value;
        else rest[key] = value;
    }
    return { own, rest };
}

const applied = new WeakMap<Element, Values>();
const handlers = new WeakMap<Element, Record<string, unknown>>();

/** Pasa al elemento lo que ha cambiado desde la última vez */
export function applyProps(element: HTMLElement, meta: Meta, next: Values) {
    const before = applied.get(element);
    applied.set(element, { ...next });

    for (const key of new Set([...Object.keys(before ?? {}), ...Object.keys(next)])) {
        const value = next[key];
        if (before && Object.is(before[key], value)) continue;
        const event = eventOf(meta, key);
        if (event) listen(element, event, value);
        else set(element, meta, key, value, !before);
    }
}

function set(element: HTMLElement, meta: Meta, key: string, value: unknown, first: boolean) {
    const name = key.startsWith('_') ? key : kebab(key);
    const isProp = meta.props.includes(key);
    const isAttr = key.startsWith('_') || meta.attrs.includes(name);
    const isText = typeof value === 'string' || typeof value === 'number' || value === true;

    // Al empezar, como atributo: es el valor al que vuelve un campo cuando se limpia el formulario
    if (isAttr && isText && (first || !isProp)) element.setAttribute(name, value === true ? '' : String(value));
    else if (first && value === undefined) return;
    else if (isProp && !(isAttr && value === undefined)) (element as unknown as Values)[key] = value;
    else if (value === false && meta.off.includes(name)) element.setAttribute(name, 'false');
    else element.removeAttribute(name);
}

function listen(element: HTMLElement, event: string, handler: unknown) {
    let own = handlers.get(element);
    if (!own) handlers.set(element, own = {});
    if (!(event in own)) {
        element.addEventListener(event, (e) => {
            for (const fn of [own[event]].flat()) if (typeof fn === 'function') fn(e);
        });
    }
    own[event] = handler;
}

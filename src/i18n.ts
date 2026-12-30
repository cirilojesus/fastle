// Los textos: los de Fastle (es y en, y los que añadas) y, si quieres, los de tu página:
//   initTranslate({ es: { hola: 'Hola, {{nombre}}' }, fr: { hola: 'Bonjour, {{nombre}}', fastle: { Close: 'Fermer' } } });
//   setLang('fr');  t('hola', { nombre: 'Ana' });

/** Los textos de un idioma. Pueden ir anidados (t('perfil.titulo')); dentro de `fastle` van los de los componentes */
export type Texts = { [key: string]: string | Texts };
export type Languages = Record<string, Texts>;
type Params = Record<string, string | number>;

const STORAGE_KEY = 'fs-lang';
const inBrowser = typeof document !== 'undefined';
const languages: Languages = { es: {}, en: {} };
const RTL = /^(ar|he|iw|fa|ur|ps|sd|ug|yi|dv|ckb)\b/i;

/** El primer idioma que cargas: el que sale en el servidor y el que se usa si falta un texto */
let firstLang = '';
/** Sube con cada cambio de idioma o de textos: así los frameworks saben que hay que volver a pintar */
let version = 0;
export const langVersion = (): number => version;
export const defaultLang = (): string => firstLang || 'es';

/** Lo que hace cada framework cuando se lee un texto: apuntar que esa parte de la página depende del idioma.
    Devuelve true si aún se está uniendo al HTML del servidor, y entonces sale el mismo texto que escribió él */
type Reader = () => boolean | void;
const readers = new Set<Reader>();
export const onRead = (reader: Reader): void => { readers.add(reader); };
const reading = (): boolean => { let fromServer = false; for (const read of readers) if (read()) fromServer = true; return fromServer; };

const pageLang = () => (!inBrowser && firstLang) || (inBrowser && document.documentElement.lang) || (typeof navigator !== 'undefined' && navigator.language) || 'en';
/** El idioma de la página: el de setLang, el de <html lang="…"> o el del navegador */
export const getLang = (): string => { reading(); return pageLang(); };
/** Los textos cargados para el idioma actual: fr-CA usa fr si no tiene los suyos */
const texts = (): Texts | undefined => languages[pageLang()] ?? languages[pageLang().split('-')[0]];

export const isSpanish = (): boolean => /^es\b/i.test(pageLang());
/** ¿Se escribe de derecha a izquierda? Mira la dirección real del elemento (dir="rtl" en él o en cualquiera de fuera) */
export const isRtl = (element?: Element | null): boolean => inBrowser && getComputedStyle(element ?? document.documentElement).direction === 'rtl';

/** La tecla, con las flechas a los lados cambiadas si se escribe de derecha a izquierda: ArrowRight es siempre "hacia delante" */
export const arrowKey = (event: KeyboardEvent, element: Element): string =>
    /^Arrow(Left|Right)$/.test(event.key) && isRtl(element) ? (event.key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft') : event.key;

const fill = (text: string, params?: Params) => (params ? text.replace(/{{(\w+)}}/g, (all, key) => String(params[key] ?? all)) : text);

/** El texto propio que hayas puesto para uno de Fastle: { fr: { fastle: { Close: 'Fermer' } } } */
export function customText(key: string): string | undefined {
    const own = texts()?.fastle;
    const text = typeof own === 'object' ? own[key] : undefined;
    return typeof text === 'string' ? text : undefined;
}

/** Un texto de un componente: tr('Cerrar', 'Close'). El inglés es también la clave con la que se traduce a otros idiomas */
export const tr = (es: string, en: string, params?: Params): string => fill(customText(en) ?? (isSpanish() ? es : en), params);

type Said = [attribute: string, es: string, en: string, params?: Params];
const said = new WeakMap<Element, Said[]>();
/** Pone un texto de los que solo se escriben al crear el elemento. Si cambia el idioma, se pone otra vez */
export function say(element: Element, ...text: Said): void {
    said.set(element, [...(said.get(element) ?? []).filter(([attribute]) => attribute !== text[0]), text]);
    const [attribute, es, en, params] = text;
    element.setAttribute(attribute, tr(es, en, params));
}

const find = (from: Texts | undefined, key: string) => {
    const value = key.split('.').reduce<Texts | string | undefined>((at, name) => (typeof at === 'object' ? at[name] : undefined), from);
    return typeof value === 'string' ? value : undefined;
};
function write(value: string | undefined, key: string, params?: Params, option?: Record<string, boolean>): string {
    if (value === undefined) return key;
    const [normal, ...others] = value.split(' | ');
    const chosen = others.find((text) => option?.[text.split(':')[0]]);
    return fill(chosen ? chosen.slice(chosen.indexOf(':') + 1).trim() : normal, params);
}

/**
 * Tu texto en el idioma actual. En Vue, Angular y Svelte se actualiza solo; en React, sácala de useTranslate(). Si falta, sale en el primer idioma que cargaste, y si tampoco está, la propia clave. Con variantes separadas por " | ":
 * t('mensajes', { n }, { uno: n === 1 }) con 'Tienes {{n}} mensajes | uno: Tienes un mensaje'
 */
export function t(key: string, params?: Params, option?: Record<string, boolean>): string {
    if (reading()) return tDefault(key, params, option);
    return write(find(texts(), key) ?? find(languages[firstLang], key), key, params, option);
}
/** Como t, siempre en el primer idioma: lo que ha escrito el servidor */
export const tDefault: typeof t = (key, params, option) => write(find(languages[firstLang], key), key, params, option);

/** Avisa cada vez que cambian el idioma o los textos. Devuelve la función que deja de avisar */
export function onLangChange(listener: () => void): () => void {
    if (!inBrowser) return () => {};
    document.addEventListener('fs-lang-change', listener);
    return () => document.removeEventListener('fs-lang-change', listener);
}

/** Añade o cambia textos sin tocar el idioma elegido. Se mezclan con los que ya hay */
export function setLanguages(more: Languages): void {
    const mix = (to: Texts, from: Texts) => {
        for (const [key, value] of Object.entries(from)) {
            if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
            const before = to[key];
            if (typeof value === 'object' && typeof before === 'object') mix(before, value); else to[key] = value;
        }
    };
    mix(languages, more);
    firstLang ||= Object.keys(more)[0] ?? '';
    notify();
}

/** Cambia el idioma de la página y lo recuerda. Los componentes y los data-t se actualizan solos */
export function setLang(lang: string): void {
    if (!inBrowser || !(languages[lang] ?? languages[lang.split('-')[0]])) return;
    const { documentElement: html } = document;
    html.lang = lang;
    if (RTL.test(lang)) html.dir = 'rtl'; else if (html.dir) html.dir = 'ltr';
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* sin almacenamiento: dura hasta recargar */ }
    notify();
}

/** Carga tus textos al empezar y recupera el idioma elegido en la visita anterior */
export function initTranslate(list: Languages): void {
    setLanguages(list);
    if (!inBrowser) return;
    let saved: string | null = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* sin almacenamiento */ }
    if (saved) setLang(saved);
    const start = () => {
        translate();
        // Lo que se añada después también se traduce
        new MutationObserver((changes) => {
            for (const { addedNodes } of changes) for (const node of addedNodes) if (node instanceof Element) translate(node);
        }).observe(document.body, { childList: true, subtree: true });
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
}

/** <h1 data-t="perfil.titulo"></h1> pone el texto; data-t-placeholder="buscar", ese atributo */
export function translate(root: ParentNode = document): void {
    const all = [...root.querySelectorAll('*')];
    if (root instanceof Element) all.unshift(root);
    for (const element of all) {
        for (const { name, value } of Array.from(element.attributes)) {
            if (name === 'data-t') { if (element.textContent !== t(value)) element.textContent = t(value); }
            else if (name.startsWith('data-t-')) element.setAttribute(name.slice(7), t(value));
        }
    }
}

/** Todos los elementos de la página, también dentro de los componentes */
function* deepElements(root: ParentNode): Generator<Element> {
    for (const element of Array.from(root.querySelectorAll('*'))) {
        yield element;
        if (element.shadowRoot) yield* deepElements(element.shadowRoot);
    }
}

let last = '';
function notify() {
    version++;
    if (!inBrowser) return;
    last = pageLang() + document.documentElement.dir;
    translate();
    for (const element of deepElements(document)) {
        for (const text of said.get(element) ?? []) say(element, ...text);
        (element as { refreshTexts?: () => void }).refreshTexts?.();
    }
    document.dispatchEvent(new CustomEvent('fs-lang-change', { detail: { lang: getLang() } }));
}

// También vale cambiar a mano <html lang="en" dir="rtl">
if (inBrowser && typeof MutationObserver !== 'undefined') {
    last = pageLang() + document.documentElement.dir;
    new MutationObserver(() => { if (pageLang() + document.documentElement.dir !== last) notify(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
}

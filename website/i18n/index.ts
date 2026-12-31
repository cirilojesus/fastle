// Los dos idiomas de la web. El inglés es el principal y va en la raíz; el español, en /es/.
// La web se escribe en español (content/, templates/ y los comentarios de ../src) y aquí se busca su versión en inglés:
// los textos en texts.ts, por la frase entera, y las palabras del código de los ejemplos en code.ts.
// Si falta un texto, `npm run web:build` se para y dice cuál.
import { CODE } from './code';
import { SAME, TEXTS } from './texts';

export type Lang = 'en' | 'es';
export const LANGS: Lang[] = ['en', 'es'];
export const LANG_NAMES: Record<Lang, string> = { en: 'English', es: 'Español' };

let current: Lang = 'en';
export const lang = () => current;
/** Dibuja algo en un idioma: todo lo que se traduce dentro sale en él */
export function inLang<T>(language: Lang, draw: () => T): T {
    const before = current;
    current = language;
    try { return draw(); } finally { current = before; }
}

/** Los textos sin traducir que se han pedido */
export const missing = new Set<string>();
const same = new Set(SAME);

/** Un texto en el idioma de la página. Lo que cambia va entre llaves: t('{{n}} componentes', { n }) */
export function t(es: string, params: Record<string, string | number> = {}): string {
    let text = es;
    if (current === 'en' && /\p{L}/u.test(es) && !same.has(es)) {
        if (Object.hasOwn(TEXTS, es)) text = TEXTS[es];
        else missing.add(es);
    }
    return text.replace(/{{(\w+)}}/g, (all, key) => String(params[key] ?? all));
}

// Primero las frases largas: «Crear cuenta» antes que «cuenta». Solo palabras enteras, si empiezan o acaban en letra
const LETTER = '[\\p{L}\\p{N}_]';
const PHRASES = new RegExp(Object.keys(CODE).sort((a, b) => b.length - a.length).map((text) => {
    const [start, end] = [/^[\p{L}\p{N}_]/u, /[\p{L}\p{N}_]$/u].map((edge) => edge.test(text));
    return `${start ? `(?<!${LETTER})` : ''}${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${end ? `(?!${LETTER})` : ''}`;
}).join('|'), 'gu');
/** 1.234,50 € → €1,234.50. Los del slider no: su script pone la unidad detrás */
const euros = (code: string) => code.replace(/(?<!slider-tip">|<span>|[\d.,])(\d{1,3}(?:\.\d{3})*)(?:,(\d\d))? €/g, (_, whole: string, cents?: string) => `€${whole.replaceAll('.', ',')}${cents ? `.${cents}` : ''}`);
/** Código en el idioma de la página: cambia textos, variables e ids, igual en todo el ejemplo */
export const tCode = (source: string): string => (current === 'es' ? source : euros(source.replace(PHRASES, (text) => CODE[text])));

/* ---------- Direcciones ---------- */

/** Las partes de una dirección que cambian. En el código siempre se escriben en español y sin /es: /docs/componentes/ */
const PATHS: Record<string, string> = {
    componentes: 'components', galeria: 'gallery', instalacion: 'installation', tema: 'theme', clases: 'classes', idiomas: 'languages',
    formularios: 'forms', eventos: 'events', funciones: 'functions', crear: 'create', tipos: 'types', privacidad: 'privacy',
};
/** '/docs/tema/' → '/docs/theme/' en inglés y '/es/docs/tema/' en español */
export const url = (path: string, language = current): string =>
    (language === 'es' ? `/es${path}` : path.split('/').map((part) => PATHS[part] ?? part).join('/'));
/** Cambia los enlaces a páginas de la web de un HTML ya hecho */
export const localLinks = (html: string, pages: Set<string>): string =>
    html.replace(/(<a\b[^>]*? href=")(\/[^"#]*)/g, (all, before, path) => (pages.has(path) ? before + url(path) : all));

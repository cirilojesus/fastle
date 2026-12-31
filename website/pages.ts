// Todas las páginas de la web. Las pide build/plugin.ts, tanto al desarrollar como al compilar.
import { COMPONENTS, EXAMPLES } from './content';
import { GUIDES } from './content/guides';
import { inLang, LANGS, localLinks, t, url } from './i18n';
import { adminPage } from './templates/admin';
import type { Api } from './templates/api';
import { publicFunctions } from './templates/api';
import { componentPage } from './templates/component';
import { localExample } from './templates/example';
import { home } from './templates/home';
import { esc, rich, slugify } from './templates/html';
import { alternates, document, SITE, type Page } from './templates/layout';
import { componentIndex, gallery } from './templates/lists';
import { privacyPage } from './templates/privacy';

type Route = Omit<Page, 'body'> & { body: (api: Api) => string };

const head = (title: string, summary: string) => `<header class="head"><h1>${esc(t(title))}</h1><p class="lead">${rich(summary)}</p></header>`;

/** En español y sin /es: las direcciones de cada idioma salen de url() */
const routes = (): Route[] => [
    {
        path: '/', title: t('Fastle, componentes web para cualquier framework'),
        description: t('Librería de componentes web para React, Vue, Angular, Svelte o HTML: formularios, fechas, modales, tablas, gráficos y editores. También solo con clases CSS.'),
        body: home,
    },
    { path: '/galeria/', title: t('Galería'), description: t('Todos los componentes de Fastle funcionando en una página: botones, formularios, fechas, tablas, gráficos, visores y editores.'), body: gallery },
    ...GUIDES.map((guide): Route => ({
        path: `/docs/${guide.slug ? `${guide.slug}/` : ''}`, title: t(guide.slug ? guide.title : 'Documentación'), docs: true,
        description: `${t(guide.summary).replaceAll('`', '')} ${t('Guía de Fastle, la librería de componentes web para React, Vue, Angular, Svelte y HTML.')}`,
        body: (api) => head(guide.title, guide.summary) + guide.body(api),
    })),
    {
        path: '/docs/componentes/', title: t('Componentes para React, Vue, Angular y Svelte'), description: t('Botones, formularios, ventanas, tablas, gráficos, editores y más: los {{n}} componentes de Fastle por categoría, con ejemplos.', { n: COMPONENTS.length }), docs: true,
        body: () => head('Componentes', 'Elige uno para ver ejemplos, su código y sus opciones.') + componentIndex(),
    },
    ...COMPONENTS.map((component): Route => ({
        path: `/docs/componentes/${component.slug}/`, title: t('{{name}} para React, Vue, Angular y Svelte', { name: component.name }), docs: true,
        description: `${t(component.summary).replaceAll('`', '')} ${t('Componente {{tag}} con ejemplos y código para React, Vue, Angular, Svelte, HTML y solo con CSS.', { tag: component.tags[0] })}`,
        body: (api) => componentPage(component, api),
    })),
    { path: '/privacidad/', title: t('Privacidad'), description: t('Qué guarda esta web cuando envías un comentario.'), body: privacyPage },
    { path: '/admin/', title: t('Comentarios'), description: t('Panel de comentarios.'), hidden: true, body: adminPage },
    {
        path: '/404.html', title: t('No está esta página'), description: t('Esta página no existe.'),
        body: () => `<div class="wide">${head('No está esta página', 'Búscala arriba o mira los componentes.')}<p><a class="btn" href="/docs/componentes/">${t('Ver los componentes')}</a></p></div>`,
    },
];

const canonical = routes().map(({ path }) => path);
const known = new Set(canonical);
/** Cada dirección, con su idioma y su página. La de error es una sola para toda la web */
const addresses = new Map(LANGS.flatMap((id) => canonical.filter((path) => id === 'en' || path !== '/404.html').map((path) => [url(path, id), { id, path }] as const)));
export const paths = [...addresses.keys()];

export function render(address: string, api: Api) {
    const found = addresses.get(address);
    return found && inLang(found.id, () => {
        const route = routes().find(({ path }) => path === found.path)!;
        return localLinks(document({ ...route, body: route.body(api) }), known);
    });
}

/** El JavaScript de cada ejemplo en cada idioma: en/button-0, es/button-0 */
export const scripts = Object.fromEntries(LANGS.flatMap((id) => inLang(id, () => Object.entries(EXAMPLES).flatMap(([key, example]) => {
    const { js, css } = localExample(example);
    return [[`${id}/${key}`, js], [`${id}/${key}--css`, css?.js]];
}))).filter(([, js]) => js)) as Record<string, string>;

/** Los archivos del buscador: uno por idioma */
export const searchFiles = (api: Api): Record<string, () => object[]> => Object.fromEntries(LANGS.map((id) => [url('/search.json', id), () => inLang(id, () => searchIndex(api))]));
export { missing } from './i18n';

/** Lo que encuentra el buscador: título, tipo, dirección y palabras */
function searchIndex(api: Api) {
    const page = (slug: string) => url(`/docs/componentes/${slug}/`);
    return [
        ...GUIDES.map((g) => ({ t: t(g.title), k: t('Guía'), u: url(`/docs/${g.slug ? `${g.slug}/` : ''}`), d: t(g.summary), top: true })),
        ...COMPONENTS.map((c) => ({ t: c.name, k: t('Componente'), u: page(c.slug), top: true, d: `${t(c.summary)} ${c.tags.map((tag) => `<${tag}>`).join(' ')}` })),
        ...COMPONENTS.flatMap((c) => c.examples.map((e, i) => ({ t: `${c.name}: ${t(e.title)}`, k: t('Ejemplo'), u: `${page(c.slug)}#${c.slug}-${i}`, d: t(e.description ?? '') }))),
        ...COMPONENTS.flatMap((c) => c.tags.flatMap((tag) => (api.components[tag]?.attrs ?? []).flatMap((a) => a.names.map((name) => ({ t: name, k: t('Atributo de <{{tag}}>', { tag }), u: `${page(c.slug)}#${tag}-${slugify(t('Atributos'))}`, d: t(a.doc).slice(0, 120) }))))),
        ...publicFunctions(api).map((f) => ({ t: f.name, k: t('Función'), u: `${url('/docs/funciones/')}#${f.name}`, d: t(f.doc).slice(0, 120) })),
    ];
}

export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${LANGS.flatMap((id) => routes().filter(({ path, hidden }) => path !== '/404.html' && !hidden)
    .map(({ path }) => `<url><loc>${SITE}${url(path, id)}</loc>${alternates(path, 'xhtml:link')}</url>`)).join('')}</urlset>`;

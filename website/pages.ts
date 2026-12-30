// Todas las páginas de la web. Las pide build/plugin.ts, tanto al desarrollar como al compilar.
import { COMPONENTS, EXAMPLES } from './content';
import { GUIDES } from './content/guides';
import { adminPage } from './templates/admin';
import type { Api } from './templates/api';
import { publicFunctions } from './templates/api';
import { componentPage } from './templates/component';
import { home } from './templates/home';
import { rich } from './templates/html';
import { document, SITE, type Page } from './templates/layout';
import { componentIndex, gallery } from './templates/lists';
import { privacyPage } from './templates/privacy';

type Route = Omit<Page, 'body'> & { body: (api: Api) => string };

const head = (title: string, summary: string) => `<header class="head"><h1>${title}</h1><p class="lead">${rich(summary)}</p></header>`;

const routes: Route[] = [
    {
        path: '/', title: 'Fastle, componentes web para cualquier framework',
        description: 'Librería de componentes web para React, Vue, Angular, Svelte o HTML: formularios, fechas, modales, tablas, gráficos y editores. También solo con clases CSS.',
        body: home,
    },
    { path: '/galeria/', title: 'Galería', description: 'Todos los componentes de Fastle funcionando en una página: botones, formularios, fechas, tablas, gráficos, visores y editores.', body: gallery },
    ...GUIDES.map((guide): Route => ({
        path: `/docs/${guide.slug ? `${guide.slug}/` : ''}`, title: guide.slug ? guide.title : 'Documentación', docs: true,
        description: `${guide.summary.replaceAll('`', '')} Guía de Fastle, la librería de componentes web para React, Vue, Angular, Svelte y HTML.`,
        body: (api) => head(guide.title, guide.summary) + guide.body(api),
    })),
    {
        path: '/docs/componentes/', title: 'Componentes para React, Vue, Angular y Svelte', description: `Botones, formularios, ventanas, tablas, gráficos, editores y más: los ${COMPONENTS.length} componentes de Fastle por categoría, con ejemplos.`, docs: true,
        body: () => head('Componentes', 'Elige uno para ver ejemplos, su código y sus opciones.') + componentIndex(),
    },
    ...COMPONENTS.map((component): Route => ({
        path: `/docs/componentes/${component.slug}/`, title: `${component.name} para React, Vue, Angular y Svelte`, docs: true,
        description: `${component.summary.replaceAll('`', '')} Componente ${component.tags[0]} con ejemplos y código para React, Vue, Angular, Svelte, HTML y solo con CSS.`,
        body: (api) => componentPage(component, api),
    })),
    { path: '/privacidad/', title: 'Privacidad', description: 'Qué guarda esta web cuando envías un comentario.', body: privacyPage },
    { path: '/admin/', title: 'Comentarios', description: 'Panel de comentarios.', hidden: true, body: adminPage },
    {
        path: '/404.html', title: 'No está esta página', description: 'Esta página no existe.',
        body: () => `<div class="wide">${head('No está esta página', 'Búscala arriba o mira los componentes.')}<p><a class="btn" href="/docs/componentes/">Ver los componentes</a></p></div>`,
    },
];

export const paths = routes.map(({ path }) => path);

export function render(path: string, api: Api) {
    const route = routes.find((r) => r.path === path);
    return route && document({ ...route, body: route.body(api) });
}

/** El JavaScript de cada ejemplo, por id */
export const scripts = Object.fromEntries(Object.entries(EXAMPLES).flatMap(([id, { js, css }]) => [[id, js], [`${id}--css`, css?.js]]).filter(([, js]) => js)) as Record<string, string>;

/** Lo que encuentra el buscador: título, tipo, dirección y palabras */
export function searchIndex(api: Api) {
    return [
        ...GUIDES.map((g) => ({ t: g.title, k: 'Guía', u: `/docs/${g.slug ? `${g.slug}/` : ''}`, d: g.summary })),
        ...COMPONENTS.map((c) => ({ t: c.name, k: 'Componente', u: `/docs/componentes/${c.slug}/`, d: `${c.summary} ${c.tags.map((t) => `<${t}>`).join(' ')}` })),
        ...COMPONENTS.flatMap((c) => c.examples.map((e, i) => ({ t: `${c.name}: ${e.title}`, k: 'Ejemplo', u: `/docs/componentes/${c.slug}/#${c.slug}-${i}`, d: e.description ?? '' }))),
        ...COMPONENTS.flatMap((c) => c.tags.flatMap((tag) => (api.components[tag]?.attrs ?? []).flatMap((a) => a.names.map((name) => ({ t: name, k: `Atributo de <${tag}>`, u: `/docs/componentes/${c.slug}/#${tag}-atributos`, d: a.doc.slice(0, 120) }))))),
        ...publicFunctions(api).map((f) => ({ t: f.name, k: 'Función', u: `/docs/funciones/#${f.name}`, d: f.doc.slice(0, 120) })),
    ];
}

export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.filter(({ path, hidden }) => path !== '/404.html' && !hidden).map(({ path }) => `<url><loc>${SITE}${path}</loc></url>`).join('')}</urlset>`;

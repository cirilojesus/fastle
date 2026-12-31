import fs from 'node:fs';
import path from 'node:path';
import { byCategory } from '../content';
import { GUIDES } from '../content/guides';
import { lang, LANG_NAMES, LANGS, t, url } from '../i18n';
import { esc } from './html';

export const SITE = 'https://fastle-ui.web.app';

export type Page = {
    /** '/docs/tema/' */
    path: string;
    title: string;
    description: string;
    body: string;
    /** Con el menú de la documentación y el índice de la página */
    docs?: boolean;
    /** Sin enlaces ni buscadores: solo se llega escribiendo la dirección */
    hidden?: boolean;
};

const svg = (name: string) => fs.readFileSync(path.join(process.cwd(), 'website/public/brand', `${name}.svg`), 'utf8')
    // La tinta del logo sigue al color del texto
    .replaceAll('#131313', 'currentColor').replace(/<title>.*?<\/title>/, '');
const logo = svg('logo');

/** El botón flotante de los comentarios */
const comments = () => `<button class="fab" type="button" data-comments aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg><span>${t('Comentarios')}</span></button>`;

const guideHref = (slug: string) => `/docs/${slug ? `${slug}/` : ''}`;

function nav(current: string) {
    const link = (href: string, text: string) => `<li><a href="${href}"${href === current ? ' aria-current="page"' : ''}>${esc(text)}</a></li>`;
    const group = (title: string, links: string[]) => `<h2>${t(title)}</h2><ul>${links.join('')}</ul>`;
    return ['Empezar', 'Estilos', 'Guías', 'Referencia'].map((name) => group(name, GUIDES.filter((g) => g.group === name).map((g) => link(guideHref(g.slug), t(g.title))))).join('')
        + byCategory().map((category) => group(category.id, category.items.map((c) => link(`/docs/componentes/${c.slug}/`, c.name)))).join('');
}

/** El índice de la derecha sale de los h2 de la página */
function toc(body: string) {
    const items = [...body.matchAll(/<h2 id="([^"]+)"><a[^>]*>(.*?)<\/a><\/h2>/g)];
    return items.length > 1 ? `<nav class="toc" aria-label="${t('En esta página')}"><b>${t('En esta página')}</b>${items.map(([, id, text]) => `<a href="#${id}">${text}</a>`).join('')}</nav>` : '';
}

/** El enlace a esta misma página en el otro idioma */
const languages = (page: Page) => LANGS.filter((id) => id !== lang()).map((id) =>
    `<a class="top-button top-lang" hreflang="${id}" lang="${id}" aria-label="${LANG_NAMES[id]}" title="${LANG_NAMES[id]}" href="${url(page.path === '/404.html' ? '/' : page.path, id)}">${id.toUpperCase()}</a>`).join('');

const top = (page: Page) => {
    const link = (href: string, text: string, active: boolean) => `<a href="${href}"${active ? ' aria-current="page"' : ''}>${text}</a>`;
    const inComponents = page.path.startsWith('/docs/componentes/');
    return `<header class="top">
        <button class="top-button top-menu" type="button" data-menu aria-label="${t('Menú')}"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h10M4 17h13"/></svg></button>
        <a class="top-logo" href="/" aria-label="${t('Fastle, inicio')}">${logo}</a>
        <nav class="top-nav" aria-label="${t('Principal')}">
            ${link('/docs/', t('Documentación'), !!page.docs && !inComponents)}
            ${link('/docs/componentes/', t('Componentes'), inComponents)}
            ${link('/galeria/', t('Galería'), page.path === '/galeria/')}
        </nav>
        <button class="top-search" type="button" data-search><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><span>${t('Buscar')}</span><kbd>⌘K</kbd></button>
        ${languages(page)}
        <button class="top-button" type="button" data-toggle-theme aria-label="${t('Cambiar entre claro y oscuro')}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button>
    </header>`;
};

/** Lo que Google lee para saber de qué va la web. Solo en la portada */
const about = () => `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
        { '@type': 'WebSite', name: 'Fastle', url: SITE + url('/'), inLanguage: lang() },
        {
            '@type': 'SoftwareSourceCode', name: 'Fastle', url: SITE + url('/'), programmingLanguage: 'TypeScript', license: 'https://opensource.org/license/mit',
            description: t('Componentes web para React, Vue, Angular, Svelte y HTML.'), sameAs: ['https://www.npmjs.com/package/fastle-ui'],
        },
    ],
})}</script>`;

/** La misma página en cada idioma, para los buscadores */
export const alternates = (path: string, tag = 'link') => [...LANGS.map((id) => [id, id] as const), ['x-default', 'en'] as const]
    .map(([code, id]) => `<${tag} rel="alternate" hreflang="${code}" href="${SITE}${url(path, id)}"/>`).join('');

// Los otros proyectos del autor; ellos también enlazan aquí
const FAMILY = [
    { name: 'easynat', icon: 'easynat.png', url: 'https://easynat.web.app/', text: 'Componentes de React Native para iOS, Android y web.' },
    { name: 'youricons', icon: 'youricons.svg', url: 'https://youricons-3af51.web.app/', text: '2.515 iconos gratis en 11 estilos, para web y apps.' },
];

export function document(page: Page) {
    const title = page.path === '/' ? page.title : `${page.title} · Fastle`;
    const content = page.docs
        ? `<div class="docs"><aside class="side"><nav id="menu" aria-label="${t('Documentación')}">${nav(page.path)}</nav></aside><main class="article">${page.body}</main>${toc(page.body)}</div>`
        : `<main>${page.body}</main><div hidden><nav id="menu" aria-label="${t('Documentación')}">${nav(page.path)}</nav></div>`;
    return `<!DOCTYPE html>
<html lang="${lang()}" data-lang="${lang()}" data-fw="html">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(page.description)}">
    ${page.hidden ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="${SITE}${url(page.path)}">${page.path === '/404.html' ? '' : alternates(page.path)}`}
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(page.description)}">
    <meta property="og:image" content="${SITE}/brand/png/og.png">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="${lang() === 'es' ? 'es_ES' : 'en_US'}">
    <meta property="og:locale:alternate" content="${lang() === 'es' ? 'en_US' : 'es_ES'}">
    <meta name="twitter:card" content="summary_large_image">
    ${page.path === '/' ? about() : ''}
    <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/brand/png/apple-touch-icon.png">
    <script>try { document.documentElement.dataset.theme = localStorage.getItem('fs-theme') || 'system'; document.documentElement.dataset.fw = localStorage.getItem('web-fw') || 'html' } catch {}</script>
    <link rel="stylesheet" href="/client/site.css">
    <script type="module" blocking="render" src="/client/main.ts"></script>${page.body.includes('data-example') ? '\n    <script type="module" blocking="render" src="/client/live.ts"></script>' : ''}
</head>
<body>
    <a class="skip" href="#contenido">${t('Saltar al contenido')}</a>
    ${top(page)}
    <div id="contenido">${content}</div>
    <footer class="foot">
        <nav class="family" aria-label="${t('Más del mismo autor')}">
            <p>${t('Más del mismo autor')}</p>
            ${FAMILY.map((f) => `<a href="${f.url}${lang() === 'es' ? 'es/' : ''}"><img src="/family/${f.icon}" alt="" width="36" height="36"><span><b>${f.name}</b>${t(f.text)}</span></a>`).join('')}
        </nav>
        <span>${t('Fastle, componentes web. Licencia MIT.')} <a href="/privacidad/">${t('Privacidad')}</a></span>
    </footer>
    ${page.hidden ? '' : comments()}
</body>
</html>`;
}

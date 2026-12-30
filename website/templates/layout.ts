import fs from 'node:fs';
import path from 'node:path';
import { byCategory } from '../content';
import { GUIDES } from '../content/guides';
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
const comments = `<button class="fab" type="button" data-comments aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg><span>Comentarios</span></button>`;

const guideHref = (slug: string) => `/docs/${slug ? `${slug}/` : ''}`;

function nav(current: string) {
    const link = (href: string, text: string) => `<li><a href="${href}"${href === current ? ' aria-current="page"' : ''}>${esc(text)}</a></li>`;
    const group = (title: string, links: string[]) => `<h2>${title}</h2><ul>${links.join('')}</ul>`;
    return ['Empezar', 'Estilos', 'Guías', 'Referencia'].map((name) => group(name, GUIDES.filter((g) => g.group === name).map((g) => link(guideHref(g.slug), g.title)))).join('')
        + byCategory().map((category) => group(category.id, category.items.map((c) => link(`/docs/componentes/${c.slug}/`, c.name)))).join('');
}

/** El índice de la derecha sale de los h2 de la página */
function toc(body: string) {
    const items = [...body.matchAll(/<h2 id="([^"]+)"><a[^>]*>(.*?)<\/a><\/h2>/g)];
    return items.length > 1 ? `<nav class="toc" aria-label="En esta página"><b>En esta página</b>${items.map(([, id, text]) => `<a href="#${id}">${text}</a>`).join('')}</nav>` : '';
}

const top = (page: Page) => {
    const link = (href: string, text: string, active: boolean) => `<a href="${href}"${active ? ' aria-current="page"' : ''}>${text}</a>`;
    const inComponents = page.path.startsWith('/docs/componentes/');
    return `<header class="top">
        <button class="top-button top-menu" type="button" data-menu aria-label="Menú"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h10M4 17h13"/></svg></button>
        <a class="top-logo" href="/" aria-label="Fastle, inicio">${logo}</a>
        <nav class="top-nav" aria-label="Principal">
            ${link('/docs/', 'Documentación', !!page.docs && !inComponents)}
            ${link('/docs/componentes/', 'Componentes', inComponents)}
            ${link('/galeria/', 'Galería', page.path === '/galeria/')}
        </nav>
        <button class="top-search" type="button" data-search><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><span>Buscar</span><kbd>⌘K</kbd></button>
        <button class="top-button" type="button" data-toggle-theme aria-label="Cambiar entre claro y oscuro"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button>
    </header>`;
};

/** Lo que Google lee para saber de qué va la web. Solo en la portada */
const about = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
        { '@type': 'WebSite', name: 'Fastle', url: `${SITE}/`, inLanguage: 'es' },
        {
            '@type': 'SoftwareSourceCode', name: 'Fastle', url: `${SITE}/`, programmingLanguage: 'TypeScript', license: 'https://opensource.org/license/mit',
            description: 'Componentes web para React, Vue, Angular, Svelte y HTML.', sameAs: ['https://www.npmjs.com/package/fastle-ui'],
        },
    ],
})}</script>`;

export function document(page: Page) {
    const title = page.path === '/' ? page.title : `${page.title} · Fastle`;
    const content = page.docs
        ? `<div class="docs"><aside class="side"><nav id="menu" aria-label="Documentación">${nav(page.path)}</nav></aside><main class="article">${page.body}</main>${toc(page.body)}</div>`
        : `<main>${page.body}</main><div hidden><nav id="menu" aria-label="Documentación">${nav(page.path)}</nav></div>`;
    return `<!DOCTYPE html>
<html lang="es" data-fw="html">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(page.description)}">
    ${page.hidden ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="${SITE}${page.path}">`}
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(page.description)}">
    <meta property="og:image" content="${SITE}/brand/png/og.png">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_ES">
    <meta name="twitter:card" content="summary_large_image">
    ${page.path === '/' ? about : ''}
    <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/brand/png/apple-touch-icon.png">
    <script>try { document.documentElement.dataset.theme = localStorage.getItem('fs-theme') || 'system'; document.documentElement.dataset.fw = localStorage.getItem('web-fw') || 'html' } catch {}</script>
    <link rel="stylesheet" href="/client/site.css">
    <script type="module" blocking="render" src="/client/main.ts"></script>${page.body.includes('data-example') ? '\n    <script type="module" blocking="render" src="/client/live.ts"></script>' : ''}
</head>
<body>
    <a class="skip" href="#contenido">Saltar al contenido</a>
    ${top(page)}
    <div id="contenido">${content}</div>
    <footer class="foot">
        <span>Fastle, componentes web. Licencia MIT. <a href="/privacidad/">Privacidad</a></span>
        <span>Iconos de <a href="https://www.npmjs.com/package/youricons">youricons</a>. Para React Native, <a href="https://easynat.web.app">easynat</a>.</span>
    </footer>
    ${page.hidden ? '' : comments}
</body>
</html>`;
}

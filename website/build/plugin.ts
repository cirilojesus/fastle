// Convierte pages.ts en páginas HTML: en desarrollo las dibuja al pedirlas y al compilar las escribe todas.
import path from 'node:path';
import { runnerImport, type Plugin } from 'vite';
import type { Api } from '../templates/api';
import { readApi } from './api.ts';

type Pages = typeof import('../pages');

const EXAMPLES = 'virtual:examples';
const EXAMPLE = 'virtual:example/';

export function site(src: string): Plugin {
    let root = '';
    let pages: Pages;
    let api: Api;
    const getApi = () => (api ??= readApi(src));
    const file = (url: string) => (url.endsWith('/') ? `${url}index.html` : url);
    const urlOf = (id: string) => {
        const url = `/${path.relative(root, id).split(path.sep).join('/')}`.replace(/index\.html$/, '');
        return id.endsWith('.html') && pages?.paths.includes(url) ? url : undefined;
    };

    return {
        name: 'fastle-site',

        async config(config, { command }) {
            root = path.resolve(config.root ?? '.');
            pages = (await runnerImport<Pages>(path.join(root, 'pages.ts'), { root, configFile: false })).module;
            if (command === 'build') {
                return { build: { rollupOptions: { input: Object.fromEntries(pages.paths.map((url) => [file(url).slice(1, -5), path.join(root, file(url))])) } } };
            }
        },

        resolveId(id) {
            if (id === EXAMPLES || id.startsWith(EXAMPLE)) return `\0${id}`;
            if (urlOf(id)) return id;
        },

        load(id) {
            const url = urlOf(id);
            if (url) return pages.render(url, getApi());
            // Cada ejemplo con JavaScript es un módulo de verdad: sus import los resuelve Vite, como en tu proyecto
            if (id === `\0${EXAMPLES}`) {
                return `export default {${Object.keys(pages.scripts).map((key) => `${JSON.stringify(key)}: () => import('${EXAMPLE}${key}')`).join(',\n')}}`;
            }
            if (id.startsWith(`\0${EXAMPLE}`)) {
                const js = pages.scripts[id.slice(EXAMPLE.length + 1)];
                const imports = js.match(/^import .*;$/gm) ?? [];
                return `${imports.join('\n')}\nexport default async (document) => {\n${js.replace(/^import .*;$/gm, '')}\n};`;
            }
        },

        generateBundle() {
            const emit = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source });
            for (const [url, entries] of Object.entries(pages.searchFiles(getApi()))) emit(url.slice(1), JSON.stringify(entries()));
            // Que nunca se publique una página a medio traducir
            if (pages.missing.size) this.error(`Falta traducir en website/i18n/texts.ts:\n${[...pages.missing].map((text) => JSON.stringify(text)).join('\n')}`);
            emit('sitemap.xml', pages.sitemap());
            emit('robots.txt', 'User-agent: *\nAllow: /\nSitemap: https://fastle-ui.web.app/sitemap.xml\n');
        },

        configureServer(server) {
            const inside = (dir: string, changed: string) => changed.startsWith(dir + path.sep);
            server.watcher.add(src);
            server.watcher.on('change', async (changed) => {
                if (inside(src, changed)) api = undefined as unknown as Api;
                else if (!inside(path.join(root, 'content'), changed) && !inside(path.join(root, 'templates'), changed) && !inside(path.join(root, 'i18n'), changed) && changed !== path.join(root, 'pages.ts')) return;
                pages = (await runnerImport<Pages>(path.join(root, 'pages.ts'), { root, configFile: false })).module;
                server.moduleGraph.invalidateAll();
                server.ws.send({ type: 'full-reload' });
            });
            server.middlewares.use(async (req, res, next) => {
                try {
                    const url = new URL(req.url ?? '/', 'http://x').pathname;
                    const search = pages.searchFiles(getApi())[url];
                    if (search) {
                        res.setHeader('content-type', 'application/json');
                        return res.end(JSON.stringify(search()));
                    }
                    if (!pages.paths.includes(url)) return next();
                    res.setHeader('content-type', 'text/html; charset=utf-8');
                    res.end(await server.transformIndexHtml(url, pages.render(url, getApi())!));
                } catch (error) {
                    next(error);
                }
            });
        },

        // La página espera a los componentes antes de pintarse: si no, se verían un instante sin estilo
        transformIndexHtml: {
            order: 'post',
            handler(html) {
                return html.replace(/<script type="module" crossorigin/g, '<script type="module" blocking="render" crossorigin');
            },
        },
    };
}

// Los ejemplos en vivo: carga toda la librería y ejecuta el JavaScript de cada uno
import 'fastle-ui';
import examples from 'virtual:examples';
import { say } from './lang';

/** Un `document` que busca solo dentro del ejemplo: dos ejemplos de la misma página pueden repetir un id */
const scoped = (root: HTMLElement) => new Proxy(document, {
    get(target, key) {
        if (key === 'getElementById') return (id: string) => root.querySelector(`#${CSS.escape(id)}`);
        if (key === 'querySelector' || key === 'querySelectorAll' || key === 'addEventListener' || key === 'removeEventListener') return root[key].bind(root);
        const value = Reflect.get(target, key, target);
        return typeof value === 'function' ? value.bind(target) : value;
    },
});

const load = (root: HTMLElement) => examples[root.dataset.example!]();

async function run(root: HTMLElement, loading = load(root)) {
    try {
        await (await loading).default(scoped(root));
    } catch (error) {
        console.error(`Ejemplo ${root.dataset.example}:`, error);
        root.insertAdjacentHTML('beforeend', `<div class="alert alert-danger alert-subtle"><div class="alert-text">${say('Este ejemplo no se ha podido cargar. Recarga la página para probar otra vez.', 'This example could not be loaded. Reload the page to try again.')}</div></div>`);
    }
}

// Al elegir la pestaña CSS: la fuente de iconos, fastle.js (su código) y el JavaScript de sus ejemplos
const { dataset } = document.documentElement;
const watcher = new MutationObserver(classes);
async function classes() {
    if (dataset.fw !== 'css') return;
    watcher.disconnect();
    await Promise.all([import('fastle-ui/icons.css'), import('../../src/classes/index')]);
    for (const root of document.querySelectorAll<HTMLElement>('.live-css[data-js]')) run(root);
}
watcher.observe(document.documentElement, { attributeFilter: ['data-fw'] });
classes();

const roots = [...document.querySelectorAll<HTMLElement>('[data-example][data-js]:not(.live-css)')];

async function pdf() {
    const [pdfjs, worker, { registerPdfJs }] = await Promise.all([
        import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url'), import('fastle-ui/pdf-viewer'),
    ]);
    registerPdfJs(pdfjs, worker.default);
}

if (document.querySelector('fs-pdf-viewer, [data-example*="/pdf-viewer"]')) {
    // El visor de PDF pesa: la página se pinta sin esperarlo
    pdf().finally(() => roots.forEach((root) => run(root)));
} else {
    // La página se pinta cuando los ejemplos ya tienen sus datos (blocking="render" en layout.ts)
    const loading = roots.map((root) => load(root));
    await Promise.allSettled(loading);
    roots.forEach((root, i) => run(root, loading[i]));
}
document.documentElement.toggleAttribute('data-live', true);

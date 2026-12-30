// import 'fastle-ui/auto': carga cada componente la primera vez que su etiqueta aparece en la página. Así se descarga solo lo que se usa
import './utils/utilities';

/** Cada etiqueta (sin fs-) y su archivo */
const HOME: Record<string, () => Promise<unknown>> = {
    'accordion': () => import('./accordion'),
    'accordion-item': () => import('./accordion'),
    'alert': () => import('./alert'),
    'async-list': () => import('./async-list'),
    'avatar': () => import('./avatar'),
    'avatar-group': () => import('./avatar'),
    'badge': () => import('./badge'),
    'breadcrumb-item': () => import('./breadcrumbs'),
    'breadcrumbs': () => import('./breadcrumbs'),
    'button': () => import('./button'),
    'card': () => import('./card'),
    'carousel': () => import('./carousel'),
    'chart': () => import('./chart'),
    'checkbox': () => import('./checkbox'),
    'collapse': () => import('./collapse'),
    'color-picker': () => import('./color-picker'),
    'date-picker': () => import('./date-picker'),
    'file-upload': () => import('./file-upload'),
    'filter': () => import('./filter'),
    'filter-chips': () => import('./filter'),
    'form': () => import('./form'),
    'hold-button': () => import('./hold-button'),
    'icon': () => import('./icon'),
    'image-editor': () => import('./image-editor'),
    'image-viewer': () => import('./image-viewer'),
    'input': () => import('./input'),
    'label': () => import('./label'),
    'menu': () => import('./menu'),
    'menu-divider': () => import('./menu'),
    'menu-group': () => import('./menu'),
    'menu-item': () => import('./menu'),
    'modal': () => import('./modal'),
    'pdf-viewer': () => import('./pdf-viewer'),
    'progress': () => import('./progress'),
    'radio': () => import('./radio'),
    'radio-group': () => import('./radio'),
    'read-more': () => import('./read-more'),
    'rich-text-editor': () => import('./rich-text-editor'),
    'search-input': () => import('./search-input'),
    'select': () => import('./select'),
    'skeleton': () => import('./skeleton'),
    'slide-button': () => import('./slide-button'),
    'slider': () => import('./slider'),
    'spinner': () => import('./spinner'),
    'stagger': () => import('./stagger'),
    'switch': () => import('./switch'),
    'table': () => import('./table'),
    'tab': () => import('./tabs'),
    'tabs': () => import('./tabs'),
    'toast': () => import('./toast'),
    'tooltip': () => import('./tooltip'),
    'tree': () => import('./tree'),
    'tree-item': () => import('./tree'),
};

function look(root: Element | Document) {
    const all = root instanceof Element ? [root, ...root.querySelectorAll('*')] : root.querySelectorAll('*');
    for (const { localName } of all) {
        const name = localName.startsWith('fs-') ? localName.slice(3) : '', load = HOME[name];
        if (!load) continue;
        delete HOME[name];
        // Sin conexión no se queda sin cargar: se prueba otra vez cuando vuelva a aparecer
        load().catch((error) => { HOME[name] = load; console.error('fastle-ui/auto:', error); });
    }
}

if (typeof document !== 'undefined') {
    look(document);
    new MutationObserver((changes) => { for (const { addedNodes } of changes) for (const node of addedNodes) if (node instanceof Element) look(node); })
        .observe(document.documentElement, { childList: true, subtree: true });
}

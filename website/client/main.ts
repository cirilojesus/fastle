// Lo que lleva cada página: los componentes que usa la propia web. El resto llega con los ejemplos (live.ts)
import 'fastle-ui/button';
import 'fastle-ui/badge';
import 'fastle-ui/card';
import 'fastle-ui/alert';
import 'fastle-ui/switch';
import 'fastle-ui/modal';
import type { FsModal } from 'fastle-ui/modal';
import { toggleTheme } from 'fastle-ui/theme';
import { say } from './lang';

document.addEventListener('click', async (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>('[data-copy], [data-toggle-theme], [data-search], [data-menu], [data-choose], [data-comments]');
    if (!button) return;
    if ('copy' in button.dataset) copy(button);
    else if ('toggleTheme' in button.dataset) toggleTheme();
    else if ('choose' in button.dataset) choose(button);
    else if ('search' in button.dataset) openSearch();
    else if ('comments' in button.dataset) (await import('./comments')).openComments();
    else openMenu();
});

document.addEventListener('keydown', (event) => {
    const typing = event.composedPath()[0] instanceof HTMLElement && (event.composedPath()[0] as HTMLElement).matches('input, textarea, select, [contenteditable]');
    if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        openSearch();
    }
});

const openSearch = async () => (await import('./search')).openSearch();

async function copy(button: HTMLElement) {
    try {
        await navigator.clipboard.writeText(button.closest('.code')!.querySelector('pre')!.innerText);
        button.textContent = say('Copiado', 'Copied');
    } catch {
        button.textContent = say('No se pudo copiar', 'Could not copy');
    }
    setTimeout(() => { button.textContent = say('Copiar', 'Copy'); }, 1500);
}

/** El framework elegido vale para todos los ejemplos y se recuerda. Las pestañas se enseñan con CSS (html[data-fw]) */
function choose(button: HTMLElement) {
    const before = button.getBoundingClientRect().top;
    document.documentElement.dataset.fw = button.dataset.choose;
    localStorage.setItem('web-fw', button.dataset.choose!);
    markChosen();
    // Los ejemplos de arriba cambian de alto: que el pulsado no se mueva de sitio
    window.scrollBy({ top: button.getBoundingClientRect().top - before, behavior: 'instant' });
}
function markChosen() {
    for (const tab of document.querySelectorAll<HTMLElement>('[data-choose]')) tab.setAttribute('aria-pressed', String(tab.dataset.choose === document.documentElement.dataset.fw));
}
markChosen();
// Enlaces que llevan a una página con una pestaña ya elegida
for (const link of document.querySelectorAll<HTMLElement>('[data-choose-link]')) link.addEventListener('click', () => localStorage.setItem('web-fw', link.dataset.chooseLink!));

/** En pantallas pequeñas, el menú sale en un panel lateral */
let menu: FsModal | undefined;
function openMenu() {
    if (!menu) {
        menu = document.createElement('fs-modal') as FsModal;
        menu.setAttribute('placement', 'left');
        menu.setAttribute('heading', 'Fastle');
        const nav = document.getElementById('menu')!.cloneNode(true) as HTMLElement;
        nav.removeAttribute('id');
        nav.className = 'side-nav';
        menu.append(nav);
        document.body.append(menu);
    }
    menu.show();
}

// El menú lateral empieza en la página actual
const side = document.querySelector<HTMLElement>('.side');
const current = side?.querySelector<HTMLElement>('[aria-current]');
if (side && current) side.scrollTop = current.offsetTop - side.clientHeight / 2;

// El índice marca la sección que se está leyendo
const links = new Map([...document.querySelectorAll<HTMLAnchorElement>('.toc a')].map((link) => [link.hash.slice(1), link]));
if (links.size) {
    const observer = new IntersectionObserver((entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (!visible) return;
        for (const [id, link] of links) link.toggleAttribute('data-active', id === visible.target.id);
    }, { rootMargin: '-80px 0px -70% 0px' });
    for (const id of links.keys()) observer.observe(document.getElementById(id)!);
}

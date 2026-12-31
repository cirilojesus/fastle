import 'fastle-ui/input';
import type { FsInput } from 'fastle-ui/input';
import type { FsModal } from 'fastle-ui/modal';
import { home, say } from './lang';

type Entry = { t: string; k: string; u: string; d: string; /** Guías y componentes: salen antes */ top?: boolean };

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

let modal: FsModal | undefined;
let entries: (Entry & { title: string; all: string })[] = [];

export async function openSearch() {
    if (!modal) {
        document.body.insertAdjacentHTML('beforeend', `<fs-modal id="search" placement="top" heading="${say('Buscar', 'Search')}" animation-type="fade" duration="120">
            <fs-input class="search-input" placeholder="${say('Un componente, un atributo, una función…', 'A component, an attribute, a function…')}" aria-label="${say('Buscar', 'Search')}" autofocus></fs-input>
            <ul class="search-results"></ul>
        </fs-modal>`);
        modal = document.getElementById('search') as FsModal;
        const input = modal.querySelector<FsInput>('fs-input')!;
        input.addEventListener('input', () => show(input.value));
        modal.addEventListener('keydown', move);
        const response = await fetch(`${home()}search.json`);
        entries = ((await response.json()) as Entry[]).map((entry) => ({ ...entry, title: plain(entry.t), all: plain(`${entry.t} ${entry.k} ${entry.d}`) }));
        show('');
    }
    modal.show();
    modal.querySelector<FsInput>('fs-input')!.focus();
}

function show(query: string) {
    const words = plain(query).split(/\s+/).filter(Boolean);
    const score = (entry: (typeof entries)[number]) => {
        if (!words.every((word) => entry.all.includes(word))) return 0;
        const text = words.join(' ');
        return (entry.title === text ? 8 : entry.title.startsWith(text) ? 4 : entry.title.includes(text) ? 2 : 1) + (entry.top ? 1.5 : 0);
    };
    const found = words.length
        ? entries.map((entry) => ({ entry, points: score(entry) })).filter(({ points }) => points).sort((a, b) => b.points - a.points).slice(0, 12).map(({ entry }) => entry)
        : entries.filter((entry) => entry.u.startsWith(`${home()}docs/`) && entry.top && !/\/docs\/component/.test(entry.u));
    const list = modal!.querySelector('.search-results')!;
    list.replaceChildren(...found.map((entry) => {
        const item = document.createElement('li');
        const link = Object.assign(document.createElement('a'), { href: entry.u });
        link.append(Object.assign(document.createElement('b'), { textContent: entry.t }), Object.assign(document.createElement('span'), { textContent: entry.k }));
        link.addEventListener('click', () => modal!.close());
        item.append(link);
        return item;
    }));
    if (!found.length) list.innerHTML = `<li class="search-empty">${say('No hay nada con ese nombre. Prueba con otra palabra.', 'Nothing with that name. Try another word.')}</li>`;
}

/** Flechas para moverse por los resultados; Enter en el campo abre el primero */
function move(event: KeyboardEvent) {
    const links = [...modal!.querySelectorAll<HTMLAnchorElement>('.search-results a')];
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === 'Enter' && index < 0 && links[0]) links[0].click();
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const next = index + (event.key === 'ArrowDown' ? 1 : -1);
    if (next < 0) modal!.querySelector<FsInput>('fs-input')!.focus();
    else links[Math.min(next, links.length - 1)]?.focus();
}

// Tablas (ordenar, elegir, páginas), filtros y listas que se cargan por partes
import { tr } from '../i18n';
import { compareValues } from '../utils/helpers';
import { changed, each, emit, icon, plain } from './core';

/** Las filas que un filtro deja fuera */
const out = new WeakSet<Element>();
/** Una fila es un <tr>, o un <tbody> entero si se despliega (table-detail) */
const rowsOf = (table: HTMLTableElement): HTMLElement[] =>
    (table.querySelector('.table-detail') ? [...table.tBodies] : [...table.tBodies].flatMap((body) => [...body.rows]));
const pages = new WeakMap<HTMLTableElement, (page?: number) => void>();
const paint = (table: HTMLTableElement, page?: number) => {
    const turn = pages.get(table);
    if (turn) turn(page); else for (const row of rowsOf(table)) row.hidden = out.has(row);
};

/* ---------- Tabla ---------- */
// <th aria-sort="none" data-sort="fecha">: ordena por el data-fecha de cada fila o, sin él, por el texto de la celda
each('table.table:has(.table-sort)', (element) => {
    const table = element as HTMLTableElement;
    table.tHead?.addEventListener('click', (event) => {
        const th = (event.target as Element).closest('.table-sort')?.closest('th');
        if (!th) return;
        const up = th.ariaSort !== 'ascending';
        for (const other of table.tHead!.querySelectorAll<HTMLElement>('[aria-sort]')) {
            other.ariaSort = other !== th ? 'none' : up ? 'ascending' : 'descending';
            const arrow = other.querySelector('.yi');
            if (arrow) arrow.className = `yi yi-${other !== th ? 'chevrons-up-down' : up ? 'arrow-up' : 'arrow-down'}`;
        }
        const key = th.dataset.sort;
        const value = (row: HTMLElement) => {
            const text = key ? row.dataset[key] : row.querySelectorAll<HTMLElement>('td')[th.cellIndex]?.textContent?.trim();
            return text && !isNaN(+text) ? +text : text;
        };
        const rows = rowsOf(table);
        // Cada hueco se queda donde está: así un <tfoot> o una fila fija no se mueven
        const marks = rows.map((row) => row.parentNode!.insertBefore(document.createComment(''), row));
        const sorted = [...rows].sort((a, b) => compareValues(value(a), value(b)) * (up ? 1 : -1));
        marks.forEach((mark, i) => mark.replaceWith(sorted[i]));
        paint(table, 0);
        emit(table, 'sort-change', { key: key ?? null, direction: up ? 'asc' : 'desc' });
    });
});
// Una casilla en la cabecera elige todas las filas. Lanza selection-change
each('table.table:has(tbody input[type="checkbox"]:not(.table-open))', (element) => {
    const table = element as HTMLTableElement;
    const all = table.querySelector<HTMLInputElement>('thead input[type="checkbox"]');
    const boxes = () => rowsOf(table).filter((row) => !out.has(row)).flatMap((row) => row.querySelector<HTMLInputElement>('input[type="checkbox"]:not(.table-open)') ?? []);
    table.addEventListener('change', ({ target }) => {
        if ((target as Element).matches('.table-open')) return;
        if (target === all) for (const box of boxes()) box.checked = all!.checked;
        const chosen = boxes().filter((box) => box.checked);
        if (all) { all.checked = chosen.length > 0 && chosen.length === boxes().length; all.indeterminate = chosen.length > 0 && !all.checked; }
        const rows = chosen.map((box) => box.closest<HTMLElement>('[data-id]') ?? box.closest('tr')!);
        emit(table, 'selection-change', { keys: rows.map((row) => row.dataset.id ?? ''), rows });
    });
});
// <table data-page-size="6">: los botones de las páginas se crean solos
each('table.table[data-page-size]', (element) => {
    const table = element as HTMLTableElement;
    const size = +table.dataset.pageSize! || 10;
    let page = 0;
    const bar = Object.assign(document.createElement('div'), { className: 'table-pages', innerHTML: `<span role="status"></span>${
        [[tr('Primera', 'First'), 'chevron-first'], [tr('Anterior', 'Previous'), 'chevron-left'], [tr('Siguiente', 'Next'), 'chevron-right'], [tr('Última', 'Last'), 'chevron-last']]
            .map(([label, name]) => `<button type="button" class="btn btn-ghost" aria-label="${label}">${icon(`${name} flip-rtl`)}</button>`).join('')}` });
    (table.closest('.table-wrap') ?? table).append(bar);
    const [text, first, previous, next, last] = bar.children as unknown as [HTMLElement, ...HTMLButtonElement[]];
    const turn = (to = page) => {
        const rows = rowsOf(table).filter((row) => { row.hidden = true; return !out.has(row); });
        const end = Math.max(0, Math.ceil(rows.length / size) - 1);
        page = Math.min(Math.max(0, to), end);
        const shown = rows.slice(page * size, (page + 1) * size);
        for (const row of shown) row.hidden = false;
        text.textContent = rows.length ? `${page * size + 1}–${page * size + shown.length} de ${rows.length}` : '0';
        first.disabled = previous.disabled = page === 0;
        next.disabled = last.disabled = page === end;
    };
    first.onclick = () => turn(0);
    previous.onclick = () => turn(page - 1);
    next.onclick = () => turn(page + 1);
    last.onclick = () => turn(Infinity);
    pages.set(table, turn);
    turn();
});

/* ---------- Filtros ---------- */
/**
 * <form data-filter="id de la tabla o la lista">: cada campo busca en el data-… de la fila con su mismo name.
 * data-in="cliente,ciudad" busca en otros; data-from y data-to="fecha", desde y hasta. filter-chips con data-chips="id del form"
 */
each('form[data-filter]', (element) => {
    const form = element as HTMLFormElement;
    const target = document.getElementById(form.dataset.filter!);
    if (!target) return;
    type Input = HTMLInputElement | HTMLSelectElement;
    const active = () => ([...form.elements] as Input[]).filter((e) => e.name && e.value && !(/checkbox|radio/.test(e.type) && !(e as HTMLInputElement).checked));
    const rows = () => (target instanceof HTMLTableElement ? rowsOf(target) : [...target.querySelectorAll<HTMLElement>('.list-item')]);
    const test = (row: HTMLElement, inputs: Input[]) => {
        const { from, to } = inputs[0].dataset;
        if (from || to) return inputs.some((input) => (from ? row.dataset[from]! >= input.value : row.dataset[to!]! <= input.value));
        const names = (inputs[0].dataset.in ?? inputs[0].name).split(',').map((name) => name.trim());
        const text = names.map((name) => row.dataset[name] ?? '').join(' ');
        const free = /^(text|search)$/.test(inputs[0].type);
        return inputs.some((input) => (free ? plain(text).includes(plain(input.value)) : text === input.value));
    };
    const label = (input: Input) => input.dataset.label ?? (input.closest('.field')?.querySelector('.field-label')?.textContent || input.ariaLabel || input.name);
    const words = (input: Input) => {
        if (input instanceof HTMLSelectElement) return input.selectedOptions[0].text;
        if (input.type === 'date') return new Date(`${input.value}T00:00`).toLocaleDateString(document.documentElement.lang || undefined);
        return input.closest('.options-opt')?.querySelector('.options-lbl')?.textContent ?? input.value;
    };
    const clear = (input: Input) => { if (/checkbox|radio/.test(input.type)) (input as HTMLInputElement).checked = false; else input.value = ''; };
    const run = () => {
        const groups = [...new Set(active().map((input) => input.name))].map((name) => active().filter((input) => input.name === name));
        let count = 0;
        for (const row of rows()) {
            const fits = groups.every((inputs) => test(row, inputs));
            if (fits) { out.delete(row); count++; } else out.add(row);
            if (!(target instanceof HTMLTableElement)) row.hidden = !fits;
        }
        if (target instanceof HTMLTableElement) paint(target, 0);
        for (const none of target.querySelectorAll<HTMLElement>('[data-empty]')) none.hidden = count > 0;
        for (const box of document.querySelectorAll<HTMLElement>(`[data-chips="${CSS.escape(form.id)}"]`)) {
            box.replaceChildren(...active().map((input) => {
                const chip = Object.assign(document.createElement('span'), { className: 'filter-chip', textContent: `${label(input)}: ${words(input)}` });
                const button = Object.assign(document.createElement('button'), { type: 'button', ariaLabel: tr('Quitar {{name}}', 'Remove {{name}}', { name: words(input) }), innerHTML: icon('x') });
                button.onclick = () => { clear(input); changed(input); };
                chip.append(button);
                return chip;
            }));
        }
        emit(form, 'filter', { count, values: Object.fromEntries(groups.map((inputs) => [inputs[0].name, inputs.length > 1 ? inputs.map((i) => i.value) : inputs[0].value])) });
    };
    form.addEventListener('input', run);
    form.addEventListener('change', run);
    form.addEventListener('submit', (event) => event.preventDefault());
    // Limpiar quita todos los filtros, también los que venían puestos
    form.addEventListener('reset', (event) => {
        event.preventDefault();
        for (const input of active()) { clear(input); changed(input); }
    });
    run();
});

/* ---------- Listas por partes ---------- */
export type LoadOptions<T = any> = {
    /** Pide una página: devuelve los elementos, o { data, total } */
    fetch: (page: { page: number; pageSize: number; offset: number; params: Record<string, unknown> }) => Promise<T[] | { data: T[]; total?: number }>;
    /** El HTML de un elemento (un li.list-item o un tr) */
    render: (item: T) => string | Element;
    pageSize?: number;
    params?: Record<string, unknown>;
    /** Lo que sale al llegar al final */
    endText?: string;
};
/** Para meter un texto en el HTML de render sin que se lea como etiquetas */
export const escape = (text: unknown) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Carga una lista (list-scroll) o una tabla (table-scroll) por páginas al llegar al final. Si ya tiene elementos, sigue desde ahí
 * @example const lista = fastle.load('clientes', { fetch: pedir, render: (c) => `<li class="list-item">${fastle.escape(c.nombre)}</li>` })
 */
export function load<T>(target: string | HTMLElement, options: LoadOptions<T>) {
    const box = typeof target === 'string' ? document.getElementById(target)! : target;
    const list = box.querySelector<HTMLElement>('.list, tbody')!;
    const isTable = list.localName === 'tbody';
    const size = options.pageSize ?? 12;
    let status = box.querySelector<HTMLElement>('.list-status:not(.list-empty)');
    if (!status) box.append(status = Object.assign(document.createElement('div'), { className: 'list-status', role: 'status' }));
    const empty = box.querySelector<HTMLElement>('.list-empty');
    let params = options.params ?? {}, turn = 0, busy = false, end = false;
    const say = (html: string) => { status.innerHTML = html; status.hidden = !html; };
    const bones = () => Array.from({ length: Math.min(4, size) }, () => {
        const bone = document.createElement(isTable ? 'tr' : 'li');
        bone.className = isTable ? '' : 'list-item';
        bone.dataset.bone = '';
        bone.innerHTML = isTable ? '<td colspan="99"><div class="skeleton-block"></div></td>' : '<div class="skeleton-block"></div><br><div class="skeleton-block"></div>';
        return bone;
    });
    const next = async (fresh = false) => {
        if (!fresh && (busy || end)) return;
        const mine = ++turn;
        busy = true;
        if (empty) empty.hidden = true;
        if (fresh) { list.replaceChildren(...bones()); say(''); } else say('<span class="spinner spinner-sm"></span>');
        const offset = fresh ? 0 : list.children.length;
        try {
            const result = await options.fetch({ page: Math.floor(offset / size) + 1, pageSize: size, offset, params });
            if (mine !== turn) return; // ya se ha pedido otra cosa
            const { data, total } = Array.isArray(result) ? { data: result, total: undefined } : result;
            if (fresh) list.replaceChildren();
            for (const item of data) {
                const html = options.render(item);
                if (typeof html === 'string') list.insertAdjacentHTML('beforeend', html); else list.append(html);
            }
            const count = list.children.length;
            end = total !== undefined ? count >= total : data.length < size;
            say('');
            if (end && count && options.endText) { status.hidden = false; status.textContent = options.endText; }
            if (empty) empty.hidden = count > 0;
        } catch {
            if (mine !== turn) return;
            if (fresh) list.replaceChildren();
            say(`${tr('No se pudo cargar', 'Could not load')} <button type="button" class="btn btn-ghost btn-sm">${icon('refresh')} ${tr('Reintentar', 'Retry')}</button>`);
            status.querySelector('button')!.onclick = () => { busy = false; next(fresh); };
            return; // busy sigue puesto: solo se reintenta con el botón
        }
        busy = false;
        // Si lo cargado no llena la caja, sigue
        if (!end && box.clientHeight && box.scrollHeight <= box.clientHeight + 1) next();
    };
    const scroll = () => { if (box.scrollTop + box.clientHeight > box.scrollHeight - 60) next(); };
    box.addEventListener('scroll', scroll, { passive: true });
    if (!list.children.length) next(true); else say('');
    return {
        /** Empieza de nuevo, con otros params si se pasan */
        refresh(more?: Record<string, unknown>) { params = { ...params, ...more }; end = false; return next(true); },
        next,
    };
}

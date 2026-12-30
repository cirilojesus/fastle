// Lo que se abre: avisos, modales, menús y tooltips. Abrir y cerrar lo hace el navegador con popover
import { isRtl, arrowKey } from '../i18n';
import { position } from '../utils/floating';
import { each, emit, move, on, plain } from './core';

const anchors = typeof CSS !== 'undefined' && CSS.supports('position-area: bottom');
const isOpen = (popover: Element) => popover.matches(':popover-open');
/** El botón que abre un popover */
const opener = (popover: Element) => [...document.querySelectorAll<HTMLElement>(`[popovertarget="${CSS.escape(popover.id)}"]`)].find((button) => !popover.contains(button));

if (typeof document !== 'undefined') {
    // Un aviso que ha terminado de irse queda cerrado: así se puede volver a abrir
    document.addEventListener('animationend', ({ target, animationName }) => {
        if (!(target instanceof HTMLElement) || !target.matches('.alert[popover], .toast-auto[popover], .spinner-cover[popover]') || !isOpen(target)) return;
        if (/-(in|out|cover)$/.test(animationName) && getComputedStyle(target).opacity === '0') target.hidePopover();
    });
    on('click', '.alert[popover]', (alert) => alert.hidePopover());

    // toggle no sube por la página: se escucha al bajar
    document.addEventListener('toggle', (event) => {
        const { target } = event;
        if (!(target instanceof HTMLElement) || !target.popover) return;
        const open = isOpen(target);
        if (target.matches('.modal')) modal(target, open);
        const button = opener(target);
        if (!open || !button) return;
        // Sin anclas de CSS se coloca aquí
        if (!anchors && target.matches('.menu-panel, .options-panel')) {
            position(button.closest('.field-control') ?? button, target, {
                placement: target.matches('.menu-side') ? (isRtl(target) ? 'left-start' : 'right-start') : target.matches('.menu-up') ? 'top-start' : 'bottom-start', matchWidth: target.matches('.options-panel'),
            });
        }
        if (target.matches('.menu-panel') && !button.matches('.menu-more')) (target.querySelector<HTMLElement>('.menu-row:not(:disabled)'))?.focus({ preventScroll: true });
    }, true);
}

// La salida animada donde el navegador no puede hacerla solo con CSS (Firefox y Safari)
if (typeof document !== 'undefined' && !CSS.supports('overlay: auto')) {
    const timers = new WeakMap<Element, number>();
    document.addEventListener('beforetoggle', (event) => {
        const { target } = event;
        if (!(target instanceof HTMLElement) || !target.matches('.modal[popover], .menu-panel[popover], .spinner-cover[popover]')) return;
        const end = () => { target.classList.remove('popover-leaving'); target.style.display = ''; };
        clearTimeout(timers.get(target));
        end();
        const style = getComputedStyle(target);
        if ((event as ToggleEvent).newState !== 'closed' || style.opacity === '0') return;
        const ms = Math.max(...style.transitionDuration.split(',').map(parseFloat)) * 1000;
        target.style.display = style.display;
        target.classList.add('popover-leaving');
        timers.set(target, window.setTimeout(end, ms));
    }, true);
}

/* ---------- Modal ---------- */
const results = new WeakMap<Element, string>();
function modal(element: HTMLElement, open: boolean) {
    if (open) {
        results.delete(element);
        const panel = element.querySelector<HTMLElement>('.modal-panel');
        if (panel && !element.contains(document.activeElement)) {
            panel.tabIndex = -1;
            (element.querySelector<HTMLElement>('[autofocus]') ?? panel).focus({ preventScroll: true });
        }
        emit(element, 'open');
    } else emit(element, 'close', { result: results.get(element) });
}
// Lo que vale el botón que lo cierra llega al evento close
on('click', '.modal [popovertarget][value]', (button) => {
    const box = button.closest('.modal')!;
    if ((button as HTMLButtonElement).popoverTargetElement === box) results.set(box, (button as HTMLButtonElement).value);
}, true);
// El foco no sale del modal. Safari se salta los botones con el tabulador, así que también se mira a dónde llega
if (typeof document !== 'undefined') {
    document.addEventListener('focusin', ({ target }) => {
        const top = [...document.querySelectorAll<HTMLElement>('.modal[popover]:popover-open')].at(-1);
        if (top && !top.contains(target as Node) && !(target as Element).closest('dialog, [popover]')) top.querySelector<HTMLElement>('.modal-panel')?.focus({ preventScroll: true });
    });
}
on('keydown', '.modal[popover]', (element, event) => {
    if (event.key !== 'Tab') return;
    const list = [...element.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex], [contenteditable]')]
        .filter((e) => e.tabIndex >= 0 && !e.matches(':disabled') && e.checkVisibility());
    const edge = event.shiftKey ? list[0] : list.at(-1);
    if (document.activeElement !== edge && !(event.shiftKey && document.activeElement?.matches('.modal-panel'))) return;
    event.preventDefault();
    (event.shiftKey ? list.at(-1) : list[0])?.focus();
});

/* ---------- Menú ---------- */
const rows = (panel: Element) => [...panel.querySelectorAll<HTMLElement>(':scope > .menu-row:not(:disabled), :scope > .menu-group > .menu-row:not(:disabled)')];
const submenu = (row: Element) => (row.matches('.menu-more') ? (row as HTMLButtonElement).popoverTargetElement as HTMLElement | null : null);
let typed = '';
let typing = 0;

each('.menu-panel[popover]', (panel) => {
    panel.role ??= 'menu';
    for (const row of rows(panel)) {
        row.role ??= 'menuitem';
        if (submenu(row)) row.ariaHasPopup = 'menu';
    }
});
on('click', '.menu-row', (row) => {
    if (submenu(row)) return;
    let panel = row.closest<HTMLElement>('.menu-panel[popover]');
    if (!panel) return;
    // Al elegir se cierran también los menús de los que cuelga
    for (let up: HTMLElement | null | undefined = panel; up; up = up.parentElement?.closest<HTMLElement>('.menu-panel[popover]')) panel = up;
    const label = [...row.childNodes].filter((n) => n.nodeName !== 'KBD').map((n) => n.textContent).join('').trim();
    if (!emit(panel, 'select', { value: (row as HTMLButtonElement).value || undefined, label })) return;
    // Después del popovertarget de la propia fila, si lo tiene
    setTimeout(() => { if (isOpen(panel)) panel.hidePopover(); });
});
// Con el ratón, el submenú se abre al pasar y se cierra al ir a otra fila
on('pointerover', '.menu-row', (row, event) => {
    if ((event as PointerEvent).pointerType !== 'mouse') return;
    const own = submenu(row);
    for (const other of row.parentElement!.querySelectorAll<HTMLElement>(':scope > .menu-side:popover-open')) if (other !== own) other.hidePopover();
    if (own && !isOpen(own)) own.showPopover({ source: row } as ShowPopoverOptions);
});
on('keydown', '.menu-panel[popover]', (panel, event) => {
    const list = rows(panel);
    const current = (event.target as Element).closest<HTMLElement>('.menu-row') ?? undefined;
    let next = move(list, current, event.key);
    const own = current && submenu(current);
    if (arrowKey(event, panel) === 'ArrowRight' && own) {
        own.showPopover({ source: current } as ShowPopoverOptions);
        next = rows(own)[0];
    } else if (arrowKey(event, panel) === 'ArrowLeft' && panel.matches('.menu-side')) {
        next = opener(panel);
        panel.hidePopover();
    } else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        // Una letra va a la fila que empieza por ella
        clearTimeout(typing);
        typing = window.setTimeout(() => { typed = ''; }, 500);
        typed += plain(event.key);
        next = list.find((row) => plain(row.textContent).startsWith(typed));
    }
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    next.focus();
});

/* ---------- Tooltip ---------- */
const flips: Record<string, string> = { 'tip-top': 'tip-bottom', 'tip-bottom': 'tip-top', 'tip-left': 'tip-right', 'tip-right': 'tip-left' };
/** Si no cabe en su lado, al contrario. Y siempre dentro de la pantalla */
function fit(tip: HTMLElement) {
    const bubble = tip.querySelector<HTMLElement>('.tooltip');
    if (!bubble) return;
    bubble.style.removeProperty('--shift');
    if (tip.dataset.side !== undefined) { tip.classList.remove(...Object.values(flips)); if (tip.dataset.side) tip.classList.add(tip.dataset.side); }
    const side = ['tip-bottom', 'tip-left', 'tip-right'].find((name) => tip.classList.contains(name)) ?? '';
    tip.dataset.side = side;
    const { width, height } = bubble.getBoundingClientRect(), at = tip.getBoundingClientRect();
    const room: Record<string, number> = { 'tip-top': at.top - height, 'tip-bottom': innerHeight - at.bottom - height, 'tip-left': at.left - width, 'tip-right': innerWidth - at.right - width };
    const now = side || 'tip-top';
    if (room[now] < 8 && room[flips[now]] > room[now]) { tip.classList.remove(now); if (flips[now] !== 'tip-top') tip.classList.add(flips[now]); }
    const box = bubble.getBoundingClientRect();
    const out = box.left < 8 ? 8 - box.left : Math.min(0, innerWidth - 8 - box.right);
    if (out && !tip.matches('.tip-left, .tip-right')) bubble.style.setProperty('--shift', `${out}px`);
}
each('.tip', (tip) => {
    for (const type of ['pointerenter', 'focusin'] as const) tip.addEventListener(type, () => { tip.classList.remove('tip-off'); requestAnimationFrame(() => fit(tip)); });
});
if (typeof document !== 'undefined') {
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') for (const tip of document.querySelectorAll('.tip:is(:hover, :focus-within)')) tip.classList.add('tip-off');
    });
}

/* ---------- Acordeón ---------- */
each('.accordion', (box) => {
    const panels = () => [...box.querySelectorAll<HTMLDetailsElement>(':scope > details')];
    box.addEventListener('keydown', (event) => {
        const titles = panels().filter((p) => !p.inert).map((p) => p.querySelector('summary')!);
        if (!titles.includes(event.target as HTMLElement)) return;
        const next = move(titles, event.target as HTMLElement, event.key);
        if (next) { event.preventDefault(); next.focus(); }
    });
    // Al abrir uno se cierra otro: son dos avisos y se manda uno
    let last = '', timer = 0;
    const open = () => panels().flatMap((p, i) => (p.open ? [i] : []));
    last = String(open());
    box.addEventListener('toggle', () => {
        clearTimeout(timer);
        timer = window.setTimeout(() => {
            const list = open();
            if (String(list) === last) return;
            last = String(list);
            emit(box, 'fs-change', { index: panels().some((p) => p.name) ? list[0] ?? null : list });
        });
    }, true);
});

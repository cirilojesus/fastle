// Los campos: ver la contraseña, borrar, listas con buscador, sugerencias, barras deslizantes y errores del servidor
import { tr } from '../i18n';
import { changed, each, emit, emitAndWait, icon, move, on, plain } from './core';

/* ---------- Botones de dentro del campo ---------- */
on('click', '.field-eye', (button) => {
    const input = button.closest('.field-control')?.querySelector('input');
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.ariaPressed = String(show);
    button.innerHTML = icon(show ? 'eye-off' : 'eye');
});
on('click', 'button.field-clear', (button) => {
    const field = button.closest<HTMLElement>('.field')!;
    const chosen = field.querySelectorAll<HTMLInputElement>('.options-panel :checked');
    if (chosen.length) {
        for (const option of chosen) option.checked = false;
        changed(chosen[0]);
        return;
    }
    const input = button.closest('.field-control')?.querySelector<HTMLInputElement>('input, textarea, select');
    if (!input) return;
    input.value = '';
    changed(input);
    input.focus();
});

// La raya de checkbox-mixed pasa a ser el estado indeterminado de verdad
each('.checkbox-mixed', (label) => {
    label.querySelector('input')!.indeterminate = true;
    label.classList.remove('checkbox-mixed');
});

/* ---------- Validación ---------- */
/** Quita el error que puso setErrors */
function clearError(field: Element) {
    field.querySelector(':scope > .field-msg[data-server]')?.remove();
    const note = field.querySelector<HTMLElement>(':scope > .field-msg');
    if (note) note.hidden = false;
    field.classList.remove('field-error');
}
/** Enseña los errores que devuelve el servidor: { nombre: 'Ese usuario ya existe' }. Cada uno se va al corregir su campo */
export function setErrors(form: HTMLFormElement, errors: Record<string, string>) {
    let first: HTMLElement | undefined;
    for (const [name, text] of Object.entries(errors)) {
        const item = form.elements.namedItem(name);
        const input = (item instanceof RadioNodeList ? item[0] : item) as HTMLElement | null;
        const field = input?.closest('.field');
        if (!input || !field) continue;
        clearError(field);
        const note = field.querySelector<HTMLElement>(':scope > .field-msg');
        if (note) note.hidden = true;
        field.classList.add('field-error');
        field.append(Object.assign(document.createElement('div'), { className: 'field-msg', role: 'alert', textContent: text }));
        (field.lastElementChild as HTMLElement).dataset.server = '';
        input.addEventListener('input', () => clearError(field), { once: true });
        first ??= input;
    }
    first?.focus();
}
// <input type="password" data-match="password">: tiene que ser igual que el campo con ese name
on('input', 'form', (form) => {
    for (const input of form.querySelectorAll<HTMLInputElement>('input[data-match]')) {
        const other = (form as HTMLFormElement).elements.namedItem(input.dataset.match!) as HTMLInputElement | null;
        input.setCustomValidity(!other || input.value === other.value ? '' : input.closest('.field')?.querySelector('.form-error')?.textContent || tr('Los valores no coinciden', 'Values do not match'));
    }
});

/* ---------- Listas ---------- */
const visible = (list: Element) => [...list.querySelectorAll<HTMLElement>('.options-opt:not([hidden])')].filter((o) => !o.matches(':disabled, :has(:disabled)'));
/** Deja solo las opciones que contienen el texto */
function filterOptions(list: Element, text: string, skip: (option: HTMLElement) => boolean = () => false) {
    for (const option of list.querySelectorAll<HTMLElement>('.options-opt')) option.hidden = skip(option) || !plain(option.textContent).includes(plain(text));
    for (const group of list.querySelectorAll<HTMLElement>('[role="group"]')) group.hidden = !group.querySelector('.options-opt:not([hidden])');
    const empty = list.querySelector<HTMLElement>('.options-empty');
    if (empty) empty.hidden = !!list.querySelector('.options-opt:not([hidden])');
}

// <div class="field" data-max="3"> con un select-trigger y un options-panel de casillas o de radios
each('.field:has(.select-trigger)', (field) => {
    const text = field.querySelector<HTMLElement>('.field-value');
    const panel = field.querySelector<HTMLElement>('.options-panel');
    if (!text || !panel) return;
    const search = panel.querySelector<HTMLInputElement>('.select-search input');
    const max = +(field.dataset.max ?? Infinity);
    const options = () => [...panel.querySelectorAll<HTMLInputElement>('.options-opt > input')];
    const single = () => options()[0]?.type === 'radio';
    const label = (input: Element) => { const option = input.closest('.options-opt')!; return (option.querySelector('.options-lbl') ?? option).textContent.trim(); };
    const placeholder = text.dataset.placeholder ?? (text.matches('.field-ph') ? text.textContent : '') ?? '';
    const locked = new Set<HTMLInputElement>();

    const paint = () => {
        const chosen = options().filter((o) => o.checked);
        text.textContent = chosen.map(label).join(', ') || placeholder || '\u00a0';
        text.classList.toggle('field-ph', !chosen.length);
        // Al llegar al máximo, las demás no se pueden marcar
        for (const option of options()) {
            if (chosen.length >= max && !single() && !option.checked && !option.disabled) { option.disabled = true; locked.add(option); }
            else if (chosen.length < max && locked.delete(option)) option.disabled = false;
        }
    };
    field.addEventListener('change', paint);
    options()[0]?.form?.addEventListener('reset', () => setTimeout(paint));
    paint();

    panel.addEventListener('click', (event) => { if (event.detail && single() && (event.target as Element).closest('.options-opt')) panel.hidePopover(); });
    panel.addEventListener('keydown', (event) => {
        const target = event.target as HTMLElement;
        const current = target.closest<HTMLElement>('.options-opt') ?? undefined;
        const next = move(visible(panel), current, target === search && /Home|End/.test(event.key) ? '' : event.key);
        if (next) next.querySelector('input')?.focus();
        else if (event.key === 'Enter') {
            const option = current ?? (search && search.value ? visible(panel)[0] : undefined);
            option?.querySelector('input')?.click();
            if (single()) panel.hidePopover();
        } else return;
        event.preventDefault();
    });
    search?.addEventListener('input', () => filterOptions(panel, search.value));
    panel.addEventListener('toggle', () => {
        const open = panel.matches(':popover-open');
        if (open && search) { search.value = ''; filterOptions(panel, ''); search.focus(); }
        else if (open) (panel.querySelector<HTMLElement>(':checked') ?? visible(panel)[0]?.querySelector('input'))?.focus({ preventScroll: true });
        emit(field, open ? 'open' : 'close');
    });
});

export type SearchOption = string | { label: string; value?: string | number };
/**
 * <div class="field" data-search>: un campo con sugerencias (un options-panel de botones). Al elegir lanza choose.
 * Con search-tags se eligen varios, hasta data-max. Con data-search="remote" pide las opciones con el evento search:
 * campo.addEventListener('search', (e) => e.detail.waitUntil(pedir(e.detail.text)))
 */
each('.field[data-search]', (field) => {
    const input = field.querySelector<HTMLInputElement>('.field-control input');
    const panel = field.querySelector<HTMLElement>('.options-panel');
    if (!input || !panel) return;
    const remote = field.dataset.search === 'remote';
    const tags = field.querySelector<HTMLElement>('.search-tags');
    const max = +(field.dataset.max ?? Infinity);
    const list = panel.querySelector<HTMLElement>('.options-list') ?? panel;
    const valueOf = (option: HTMLElement) => (option as HTMLButtonElement).value || option.textContent.trim();
    const chosen = () => [...tags?.children ?? []].map((tag) => (tag as HTMLElement).dataset.value ?? tag.textContent!.trim());
    let active: HTMLElement | undefined;
    let last = '', timer = 0, turn = 0;

    input.role = 'combobox';
    input.autocomplete = 'off';
    const open = (show: boolean) => {
        const now = panel.matches(':popover-open');
        if (show && !now) panel.showPopover({ source: input } as ShowPopoverOptions); else if (!show && now) panel.hidePopover();
        input.ariaExpanded = String(show);
    };
    const mark = (option?: HTMLElement) => {
        active?.classList.remove('options-active');
        active = option;
        option?.classList.add('options-active');
        option?.scrollIntoView({ block: 'nearest' });
    };
    const refresh = () => {
        if (chosen().length >= max) return open(false);
        if (remote) return ask();
        // Con algo ya elegido se enseñan todas al volver a entrar
        filterOptions(panel, input.value === last ? '' : input.value, (option) => chosen().includes(valueOf(option)));
        mark(visible(panel)[0]);
        open(true);
    };
    const ask = () => {
        clearTimeout(timer);
        const text = input.value.trim(), mine = ++turn;
        if (!text || text === last) return open(false);
        list.innerHTML = '<div class="options-loading"><span class="spinner spinner-sm"></span></div>';
        open(true);
        timer = window.setTimeout(async () => {
            const found = await emitAndWait(field, 'search', { text }).catch(() => []) as SearchOption[] | undefined;
            if (mine !== turn) return;
            const options = (found ?? []).map((item) => {
                const { label, value = label } = typeof item === 'string' ? { label: item } : item;
                return Object.assign(document.createElement('button'), { type: 'button', className: 'options-opt', textContent: label, value: String(value) });
            });
            list.replaceChildren(...options.length ? options : [Object.assign(document.createElement('div'), { className: 'options-empty', textContent: tr('Sin resultados', 'No results') })]);
            mark(options[0]);
        }, +(field.dataset.debounce ?? 300));
    };
    const tell = () => emit(field, 'choose', tags ? { value: chosen() } : { value: active ? valueOf(active) : '', label: input.value });
    const choose = (option: HTMLElement) => {
        const label = option.textContent.trim(), value = valueOf(option);
        active = option;
        if (tags) {
            const tag = Object.assign(document.createElement('span'), { className: 'search-tag', textContent: `${label} ` });
            tag.dataset.value = value;
            tag.append(Object.assign(document.createElement('button'), { type: 'button', ariaLabel: tr('Quitar {{name}}', 'Remove {{name}}', { name: label }), innerHTML: icon('x') }));
            if (field.dataset.name) tag.append(Object.assign(document.createElement('input'), { type: 'hidden', name: field.dataset.name, value }));
            tags.append(tag);
            input.value = '';
        } else {
            input.value = last = label;
            // Sin volver a buscar lo que se acaba de elegir
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        open(false);
        tell();
    };
    input.addEventListener('focus', () => { if (!remote) refresh(); });
    input.addEventListener('click', () => { if (!remote && !panel.matches(':popover-open')) refresh(); });
    input.addEventListener('input', () => {
        if (!input.value) { last = ''; if (!tags) { active = undefined; tell(); } }
        refresh();
    });
    input.addEventListener('blur', () => open(false));
    input.addEventListener('keydown', (event) => {
        const shown = panel.matches(':popover-open');
        if (event.key === 'Backspace' && !input.value && tags?.lastElementChild) { tags.lastElementChild.remove(); tell(); return; }
        if (!shown && event.key === 'ArrowDown' && !remote) { refresh(); event.preventDefault(); return; }
        if (!shown) return;
        const next = /Home|End/.test(event.key) ? undefined : move(visible(panel), active, event.key);
        if (next) mark(next);
        else if (event.key === 'Enter' && active && !active.hidden) choose(active);
        else if (event.key === 'Escape') open(false);
        else return;
        event.preventDefault();
    });
    // Con pointerdown el campo perdería el foco antes de elegir
    panel.addEventListener('mousedown', (event) => event.preventDefault());
    panel.addEventListener('click', (event) => { const option = (event.target as Element).closest<HTMLElement>('.options-opt'); if (option) choose(option); });
    tags?.addEventListener('click', (event) => {
        const button = (event.target as Element).closest('button');
        if (!button) return;
        button.closest('.search-tag')!.remove();
        tell();
    });
});

/* ---------- Barras deslizantes ---------- */
const unit = (element: HTMLElement) => element.closest<HTMLElement>('[data-unit]')?.dataset.unit ?? '';
const part = (input: HTMLInputElement) => (+input.value - +(input.min || 0)) / (+(input.max || 100) - +(input.min || 0));
const outputs = (element: Element) => (element.id ? document.querySelectorAll<HTMLOutputElement>(`output[for="${CSS.escape(element.id)}"]`) : []);
const onReset = (input: HTMLInputElement, paint: () => void) => input.form?.addEventListener('reset', () => setTimeout(paint));

// El valor va a los <output for="id"> y a las marcas (slider-ticks). data-unit es lo que lleva detrás
each('input.slider', (element) => {
    const input = element as HTMLInputElement;
    const paint = () => {
        for (const output of outputs(input)) output.value = input.value + unit(input);
        input.closest<HTMLElement>('.slider-ticks')?.style.setProperty('--p', String(part(input)));
    };
    input.addEventListener('input', paint);
    onReset(input, paint);
    paint();
});
// <div class="slider-range" data-gap="100">: dos tiradores que no se cruzan
each('.slider-range', (range) => {
    const [from, to] = range.querySelectorAll('input');
    if (!to) return;
    const gap = +(range.dataset.gap ?? 0);
    const paint = () => {
        range.style.setProperty('--from', String(part(from)));
        range.style.setProperty('--to', String(part(to)));
        const texts = [from, to].map((input) => input.value + unit(range));
        range.querySelectorAll('output').forEach((output, i) => { output.value = texts[i]; });
        for (const output of outputs(range)) output.value = texts.join(' – ');
        // Con los dos al final, el que se puede mover tiene que quedar encima
        from.style.zIndex = part(from) > 0.5 ? '2' : '';
    };
    range.addEventListener('input', ({ target }) => {
        if (target === from) from.value = String(Math.min(+from.value, +to.value - gap));
        else to.value = String(Math.max(+to.value, +from.value + gap));
        paint();
    }, true);
    onReset(from, paint);
    paint();
});

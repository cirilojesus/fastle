// Lo que no se puede hacer solo con clases (calendario, editores, visor y gráficos): se dibuja con el componente.
// El campo o la imagen del HTML se quedan debajo con su valor, así que el formulario los envía como siempre
import { changed, each, on } from './core';
import { load, type Part } from './parts';

type Component = HTMLElement & Record<string, any>;
const VARIANTS = ['filled', 'underlined'];
const SIZES = ['sm', 'lg'];

/** Como each, pero antes descarga la parte que lo dibuja: una página sin gráficos no carga los gráficos */
const eachWith = (part: Part, selector: string, setup: (element: HTMLElement) => void) =>
    each(selector, (element) => { load(part).then(() => element.isConnected && setup(element), (error) => console.error('fastle:', error)); });

/** Crea el componente y le pasa los data-… como atributos: data-first-day-of-week="1" */
function create(tag: string, from: HTMLElement, attributes: Record<string, string | null | undefined> = {}): Component {
    const component = document.createElement(tag) as Component;
    const known = (customElements.get(tag) as unknown as { observedAttributes: string[] }).observedAttributes;
    for (const [key, value] of Object.entries(from.dataset)) {
        const name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        if (known.includes(name)) component.setAttribute(name, value!);
    }
    for (const [name, value] of Object.entries(attributes)) if (value != null) component.setAttribute(name, value);
    return component;
}

/** Cambia un campo por su componente. Lo elegido se copia en input, que es quien está en el formulario */
function replace(field: HTMLElement, inputs: (HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement)[], tag: string, attributes: Record<string, string | null | undefined>, write: (component: Component) => void) {
    const [input] = inputs;
    const message = field.querySelector<HTMLElement>(':scope > .field-msg')?.textContent;
    const scheme = [...field.classList].map((name) => name.slice(6)).find((name) => /^(secondary|success|warning|info|danger)$/.test(name));
    const wrong = field.matches('.field-error');
    const label = [...field.querySelector('.field-label')?.childNodes ?? []].filter((node) => !(node instanceof Element && node.matches('.field-req'))).map((node) => node.textContent).join('').trim();
    const component = create(tag, input, {
        label: label || null, 'aria-label': label ? null : input.ariaLabel,
        variant: VARIANTS.find((name) => field.matches(`.field-${name}`)), size: SIZES.find((name) => field.matches(`.field-${name}`)),
        'color-scheme': scheme, float: field.matches('.field-float') ? '' : null,
        required: input.required ? '' : null, disabled: input.disabled ? '' : null,
        [wrong ? 'error' : 'helper']: message, ...attributes,
    });
    component.style.cssText = field.style.cssText;
    field.after(component);
    field.hidden = true;
    field.style.display = 'none';
    component.addEventListener('invalid', (event) => event.preventDefault());
    // El aviso del navegador no se vería: el campo está escondido
    const invalid = field.querySelector('.form-error')?.textContent;
    for (const each of inputs) {
        each.addEventListener('invalid', (event) => {
            event.preventDefault();
            component.setAttribute('error', invalid || each.validationMessage);
            const form = each.form;
            if (form?.querySelector(':invalid:not(fieldset)') === each) component.focus();
        });
    }
    const send = () => {
        const before = inputs.map((each) => each.value).join('|');
        write(component);
        if (inputs.map((each) => each.value).join('|') === before) return;
        if (!wrong || input.checkValidity()) component.removeAttribute('error');
        inputs.forEach(changed);
    };
    return { component, send };
}

/* ---------- Fechas ---------- */
const TYPES: Record<string, string> = { date: 'calendar', 'datetime-local': 'datetime', time: 'time', month: 'month-year' };
// <input type="date"> (o time, datetime-local, month), date-range con dos, y data-date="year | month | weekday". Con data-native no se toca
const DATES = ':is(input:is([type="date"], [type="time"], [type="datetime-local"], [type="month"]), [data-date]):not([data-native])';
eachWith('date', `.field:has(> .field-control > ${DATES})`, (field) => {
    const inputs = [...field.querySelectorAll<HTMLInputElement>(`:scope > .field-control > ${DATES}`)];
    const [input, end] = inputs;
    const type = end ? 'date-range' : input.dataset.date ?? TYPES[input.type];
    const read = () => (end ? (input.value || end.value ? `${input.value}/${end.value}` : '') : input.value);
    const { component, send } = replace(field, inputs, 'fs-date-picker', { type, value: read(), min: input.min || null, max: (end ?? input).max || null }, (picker) => {
        const [from, to = ''] = String(picker.value ?? '').split('/');
        input.value = from;
        if (end) end.value = to;
    });
    component.addEventListener('change', (event) => { event.stopPropagation(); send(); });
    // Limpiar un filtro o el formulario cambia el campo: se vuelve a leer
    const back = () => { if (String(component.value ?? '') !== read()) component.value = read(); };
    for (const each of inputs) each.addEventListener('change', back);
    input.form?.addEventListener('reset', () => setTimeout(() => { back(); component.removeAttribute('error'); }));
});

/* ---------- Color ---------- */
// <input type="color" data-swatches="#4f46e5 #ec4899">. Con data-native no se toca
eachWith('color', '.field:has(> .field-control > input[type="color"]:not([data-native]))', (field) => {
    const input = field.querySelector<HTMLInputElement>('input[type="color"]')!;
    const { component, send } = replace(field, [input], 'fs-color-picker', { value: input.value }, (picker) => { input.value = picker.value; });
    for (const type of ['input', 'change']) component.addEventListener(type, (event) => { event.stopPropagation(); send(); });
    input.addEventListener('change', () => { if (component.value !== input.value) component.value = input.value; });
    input.form?.addEventListener('reset', () => setTimeout(() => { component.value = input.value; }));
});

/* ---------- Texto con formato ---------- */
// <textarea class="rich-text-source" data-toolbar="bold,italic" data-mentions='["ana"]'>
eachWith('text', '.field:has(textarea.rich-text-source)', (field) => {
    const input = field.querySelector<HTMLTextAreaElement>('textarea.rich-text-source')!;
    const { component, send } = replace(field, [input], 'fs-rich-text-editor', { value: input.value, placeholder: input.placeholder || null }, (editor) => { input.value = editor.value; });
    if (input.dataset.mentions) component.mentions = { data: JSON.parse(input.dataset.mentions) };
    for (const type of ['input', 'change']) component.addEventListener(type, (event) => { event.stopPropagation(); send(); });
    // El HTML sale ya limpio
    send();
    input.form?.addEventListener('reset', () => setTimeout(() => { component.value = input.value; }));
});

/* ---------- Imágenes ---------- */
const photos = (box: Element) => [...box.querySelectorAll<HTMLImageElement>(':scope > figure img')].map((img) => ({
    uri: img.getAttribute('src')!, title: img.closest('figure')!.querySelector('figcaption')?.textContent ?? img.alt,
}));
eachWith('viewer', '.image-viewer:has(> figure)', (box) => {
    const viewer = create('fs-image-viewer', box);
    viewer.images = photos(box);
    box.classList.add('image-viewer-on');
    box.append(viewer);
});
// <button data-viewer="id">: las fotos de ese visor a pantalla completa
on('click', '[data-viewer]', (button) => {
    const box = document.getElementById(button.dataset.viewer!);
    if (box) void load('viewer').then(({ openImageViewer }) => openImageViewer(photos(box), { index: box.querySelector<Component>('fs-image-viewer')?.index ?? 0 }));
});
eachWith('editor', '.image-editor[data-src]', (box) => {
    const editor = create('fs-image-editor', box, { src: box.dataset.src });
    if (box.dataset.stickers) editor.stickers = box.dataset.stickers.split(',').map((url) => url.trim());
    box.replaceChildren(editor);
});

/* ---------- Gráficos ---------- */
// <div data-chart='{"type":"line","labels":["Ene","Feb"],"series":[…]}'>
eachWith('chart', '[data-chart]', (box) => {
    const chart = document.createElement('fs-chart') as Component;
    for (const [key, value] of Object.entries(JSON.parse(box.dataset.chart!))) {
        if (typeof value === 'object') chart[key] = value;
        else if (value !== false) chart.setAttribute(key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`), value === true ? '' : String(value));
    }
    if (box.ariaLabel) chart.ariaLabel = box.ariaLabel;
    box.replaceChildren(chart);
});

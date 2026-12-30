// hold, slide y los botones que cargan
import { each, emit, emitAndWait, wait } from './core';

/** Un botón cargando mientras dura la promesa. Después, si tiene un btn-done dentro, lo enseña un momento */
export async function run<T>(button: HTMLButtonElement, task: Promise<T> | (() => Promise<T>)): Promise<T> {
    button.classList.add('btn-loading');
    button.disabled = true;
    button.ariaBusy = 'true';
    try {
        const result = await (typeof task === 'function' ? task() : task);
        if (button.querySelector('.btn-done')) {
            button.classList.add('btn-flash', 'btn-did');
            wait(50).then(() => button.classList.remove('btn-did'));
        }
        return result;
    } finally {
        button.classList.remove('btn-loading');
        button.disabled = false;
        button.ariaBusy = null;
    }
}

// <button class="btn hold">: lanza hold-start, hold-cancel y complete
each('.hold', (element) => {
    const button = element as HTMLButtonElement;
    const fill = button.querySelector('.hold-fill') ?? button.appendChild(Object.assign(document.createElement('span'), { className: 'hold-fill' }));
    const complete = async () => {
        if (button.matches('.hold-done')) return;
        button.classList.add('hold-done');
        try {
            await emitAndWait(button, 'complete', {}, () => { button.classList.add('btn-loading'); button.disabled = true; });
            if (!button.matches('.hold-keep')) await wait(350);
        } catch { button.classList.remove('hold-keep'); }
        button.classList.remove('btn-loading');
        button.disabled = false;
        if (!button.matches('.hold-keep')) button.classList.remove('hold-done');
    };
    // El CSS lo llena mientras está pulsado: al terminar, está lleno
    fill.addEventListener('transitionend', () => { if (button.matches(':active')) complete(); });
    fill.addEventListener('transitionrun', () => { if (button.matches(':active')) emit(button, 'hold-start'); });
    fill.addEventListener('transitioncancel', () => { if (!button.matches(':active, .hold-done')) emit(button, 'hold-cancel'); });
    // Un lector de pantalla no puede mantenerlo: activarlo lo completa
    button.addEventListener('click', (event) => { if (!event.detail && !button.matches(':active') && !held) complete(); });
    let held = false;
    button.addEventListener('keydown', () => { held = true; });
    button.addEventListener('keyup', () => setTimeout(() => { held = false; }));
});

// <div class="slide" data-done="¡Listo!" data-reset="2500">: lanza complete al llegar al final
each('.slide', (box) => {
    const label = box.querySelector<HTMLElement>('.slide-label')!;
    const input = box.querySelector<HTMLInputElement>('input')!;
    const text = label.textContent;
    let frame = 0;
    const put = (value: number) => { input.value = String(value); box.style.setProperty('--p', String(value / 100)); };
    /** Lo lleva hasta un valor. Al volver se pasa un poco, como un muelle */
    const go = (to: number, ms: number) => {
        cancelAnimationFrame(frame);
        const from = +input.value, begin = performance.now();
        const step = (now: number) => {
            const t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (now - begin) / ms);
            put(from + (to - from) * (1 - (1 - t) ** 3));
            if (t < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
    };
    const back = () => { box.classList.remove('slide-done'); label.textContent = text; go(0, 450); };

    input.addEventListener('pointerdown', () => cancelAnimationFrame(frame));
    input.addEventListener('input', () => put(+input.value));
    input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); put(100); input.dispatchEvent(new Event('change')); }
    });
    input.addEventListener('change', async () => {
        // Con las flechas se avanza a pasos: solo vuelve si se suelta con el ratón o el dedo
        if (+input.value < +(box.dataset.threshold ?? 0.85) * 100) { if (!input.matches(':focus-visible')) back(); return; }
        go(100, 120);
        try {
            await emitAndWait(box, 'complete', {}, () => box.insertAdjacentHTML('beforeend', '<span class="spinner spinner-sm"></span>'));
        } catch { return back(); } finally { box.querySelector(':scope > .spinner')?.remove(); }
        box.classList.add('slide-done');
        label.textContent = box.dataset.done ?? text;
        if (box.dataset.reset) { await wait(+box.dataset.reset); back(); }
    });
});

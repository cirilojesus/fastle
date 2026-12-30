// Carrusel, leer más y entrada en cascada. El movimiento es CSS: aquí van los botones y lo que hay que medir
import { tr, arrowKey } from '../i18n';
import { each, emit, icon } from './core';

/* <div class="carousel" data-loop data-autoplay="4000">. Lanza index-change */
each('.carousel', (box) => {
    const track = box.querySelector<HTMLElement>('.carousel-track');
    if (!track) return;
    const slides = () => [...track.children] as HTMLElement[];
    const step = () => { const [a, b] = slides(); return b ? b.offsetLeft - a.offsetLeft || 1 : track.clientWidth || 1; };
    const last = () => Math.max(0, Math.round((track.scrollWidth - track.clientWidth) / Math.abs(step())));
    const at = () => Math.min(last(), Math.round(track.scrollLeft / step()));
    const loop = 'loop' in box.dataset;
    const go = (index: number) => track.scrollTo({ left: (loop ? (index + last() + 1) % (last() + 1) : index) * step(), behavior: 'smooth' });

    // Las flechas y los puntos se crean si no están
    const viewport = track.parentElement!;
    const arrow = (side: 'prev' | 'next') => box.querySelector<HTMLElement>(`.carousel-${side}`)
        ?? viewport.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: `carousel-arrow carousel-${side}`, ariaLabel: side === 'prev' ? tr('Anterior', 'Previous') : tr('Siguiente', 'Next'), innerHTML: icon(side === 'prev' ? 'chevron-left' : 'chevron-right') }));
    const previous = arrow('prev'), next = arrow('next');
    const dots = box.querySelector<HTMLElement>('.carousel-dots');
    const tabs = [...box.querySelectorAll<HTMLElement>('.carousel-tab')];
    let current = -1;

    const paint = () => {
        const index = at(), end = last();
        if (dots && dots.children.length !== end + 1) {
            dots.innerHTML = Array.from({ length: end + 1 }, (_, i) => `<button type="button" class="carousel-dot" aria-label="${tr('Ir a la diapositiva {{n}}', 'Go to slide {{n}}', { n: i + 1 })}"><span></span></button>`).join('');
            current = -1;
        }
        previous.hidden = !loop && index <= 0;
        next.hidden = !loop && index >= end;
        if (index === current) return;
        for (const [i, dot] of [...dots?.children ?? []].entries()) dot.ariaCurrent = String(i === index);
        for (const [i, tab] of tabs.entries()) { tab.ariaSelected = String(i === index); tab.tabIndex = i === index ? 0 : -1; }
        if (current >= 0) emit(box, 'index-change', { index });
        current = index;
    };
    box.addEventListener('click', ({ target }) => {
        const button = (target as Element).closest<HTMLElement>('.carousel-arrow, .carousel-dot, .carousel-tab');
        if (!button) return;
        if (button === previous) go(at() - 1);
        else if (button === next) go(at() + 1);
        else go([...button.parentElement!.children].indexOf(button));
    });
    box.addEventListener('keydown', (event) => {
        const key = arrowKey(event, box);
        if (event.target !== track && !tabs.includes(event.target as HTMLElement)) return;
        const index = key === 'ArrowRight' ? at() + 1 : key === 'ArrowLeft' ? at() - 1 : key === 'Home' ? 0 : key === 'End' ? last() : null;
        if (index === null) return;
        event.preventDefault();
        go(index);
        if (event.target !== track) tabs[(index + tabs.length) % tabs.length]?.focus({ preventScroll: true });
    });
    // El efecto de las de los lados, donde el CSS aún no puede
    const effect = track.matches('.carousel-scale, .carousel-fade') && !CSS.supports('animation-timeline: view()');
    const shade = () => {
        const width = track.clientWidth;
        for (const slide of slides()) {
            const left = slide.offsetLeft - track.scrollLeft;
            const out = Math.min(1, Math.max(0, -left, left + slide.offsetWidth - width) / slide.offsetWidth);
            slide.style.opacity = String(1 - out * (track.matches('.carousel-fade') ? 0.65 : 0.3));
            if (track.matches('.carousel-scale')) slide.style.transform = `scale(${1 - 0.12 * out})`;
        }
    };
    track.addEventListener('scroll', () => { paint(); if (effect) shade(); }, { passive: true });
    new ResizeObserver(() => { paint(); if (effect) shade(); }).observe(track);
    new MutationObserver(paint).observe(track, { childList: true });
    box.classList.add('carousel-on');

    if (box.dataset.autoplay !== undefined) {
        const timer = setInterval(() => {
            if (!box.isConnected) return clearInterval(timer);
            if (!box.matches(':hover, :focus-within') && !document.hidden) go(!loop && at() >= last() ? 0 : at() + 1);
        }, +box.dataset.autoplay || 4000);
    }
});

/* Leer más: el enlace solo sale si el texto no cabe */
each('.read-more', (box) => {
    const text = box.querySelector<HTMLElement>('.read-more-text');
    const input = box.querySelector<HTMLInputElement>('.read-more-toggle input');
    if (!text || !input) return;
    const measure = () => {
        if (!box.clientWidth) return;
        const style = getComputedStyle(box);
        const probe = box.appendChild(Object.assign(document.createElement('i'), { hidden: false }));
        probe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:var(--cut)';
        const cut = probe.getBoundingClientRect().height;
        probe.remove();
        // scrollHeight con line-clamp cuenta también lo que no se ve
        box.classList.toggle('read-more-fits', text.scrollHeight <= Math.ceil(cut) + 1 && style.display !== 'none');
    };
    let width = -1;
    new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; measure(); } }).observe(box);
    input.addEventListener('change', () => { input.ariaExpanded = String(input.checked); emit(box, 'toggle', { expanded: input.checked }); });
});

/* <div class="stagger-in" data-in-view>: espera a que se vea en pantalla */
each('.stagger-in[data-in-view]', (box) => {
    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return box.classList.add('stagger-out');
        observer.disconnect();
        box.classList.remove('stagger-out');
    }, { threshold: 0.1 });
    observer.observe(box);
});

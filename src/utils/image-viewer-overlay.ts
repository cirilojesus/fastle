/**
 * Pantalla completa para los visores y el editor (openImageViewer, openPDFViewer, openImageEditor).
 * Usa un <dialog> modal: va en la capa superior (no lo tapa ningún z-index), la página de detrás queda inerte
 * y Esc lo cierra. Al cerrar devuelve el foco a donde estaba. Entra y sale en 200 ms:
 * 'slide-up' (por defecto, el del PDF y el editor) o 'fade' (el del visor de imágenes); sin animación con
 * prefers-reduced-motion.
 */

export type OverlayAnimation = 'slide-up' | 'fade' | 'none';

const DURATION = 200;
/** Entrada (open = true) o salida del diálogo. null si no hay animaciones o se piden sin movimiento */
function animateOverlay(el: HTMLElement, type: OverlayAnimation, open: boolean): Animation | null {
    if (type === 'none' || typeof el.animate !== 'function') return null;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const frames: Keyframe[] = type === 'fade'
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }];
    if (!open) frames.reverse();
    try { return el.animate(frames, { duration: DURATION, easing: open ? 'ease-out' : 'ease-in', fill: 'forwards' }); } catch { return null; }
}


export interface OverlayHandle<T> {
    /** El componente abierto (p. ej. el <fs-image-viewer>) */
    element: HTMLElement;
    /** Cierra (con un resultado opcional, el de `result`) */
    close: (result?: T | null) => void;
    /** Se resuelve al cerrar: con el resultado o null */
    result: Promise<T | null>;
}

/** Abre `el` a pantalla completa. `escape`: false si el propio componente gestiona Esc (p. ej. para salir de un modo) */
export function openOverlay<T>(el: HTMLElement, opts: { label?: string; background?: string; escape?: boolean; animation?: OverlayAnimation } = {}): OverlayHandle<T> {
    const previous = document.activeElement as HTMLElement | null;
    const animation = opts.animation ?? 'slide-up';
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-label', opts.label ?? '');
    dialog.className = 'fs-overlay';
    dialog.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;'
        + `overflow:hidden;background:${opts.background ?? '#000'};color:#fff`;
    el.style.width = '100%';
    el.style.height = '100%';
    dialog.append(el);
    document.body.append(dialog);

    let done = false;
    let resolve!: (v: T | null) => void;
    const result = new Promise<T | null>(r => { resolve = r; });
    const close = (value: T | null = null) => {
        if (done) return;
        done = true;
        const finish = () => {
            if (typeof dialog.close === 'function' && dialog.open) dialog.close();
            dialog.remove();
            previous?.focus?.();
            resolve(value);
        };
        // Sale con el fundido (sin poder tocarlo mientras); se resuelve al quitarlo
        dialog.style.pointerEvents = 'none';
        const anim = dialog.isConnected && dialog.open ? animateOverlay(dialog, animation, false) : null;
        if (!anim) return finish();
        anim.finished.then(finish, finish);
    };
    // Esc: el <dialog> lanza "cancel". Si el componente quiere usar Esc (salir del recorte...), lo cancela él
    dialog.addEventListener('cancel', (e) => {
        e.preventDefault();
        if (opts.escape !== false) close(null);
    });
    // Chrome cierra el diálogo a la fuerza si se cancela Esc muchas veces: también limpiamos entonces
    dialog.addEventListener('close', () => close(null));
    if (typeof dialog.showModal === 'function') {
        try { dialog.showModal(); } catch { dialog.setAttribute('open', ''); }
    } else dialog.setAttribute('open', '');
    animateOverlay(dialog, animation, true);
    // El foco, dentro del componente
    requestAnimationFrame(() => (el as any).focus?.());
    return { element: el, close, result };
}

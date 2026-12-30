import { BaseElement, define } from './utils/base';
import { applyPartStyle } from './utils/parts';
import { baseSheet, createComponentSheet } from './utils/styles';

const toastSheet = createComponentSheet(`
    /* Móvil: ocupa el ancho. Desde 768px: esquina inferior derecha */
    :host {
        position: fixed;
        inset: auto 16px 16px;
        z-index: 1000;
        display: grid;
        gap: 8px;
        pointer-events: none;
    }

    .toast-list { display: grid; gap: 8px; }

    /* <div class="toast toast-success">Guardado</div> */
    .toast {
        padding: 12px 16px;
        color: var(--fs-surface);
        background-color: var(--fs-text);
        border-inline-start: 4px solid var(--toast-color, var(--fs-secondary-100));
        border-radius: 8px;
        box-shadow: var(--fs-shadow);
        animation: fs-toast-in var(--fs-speed) ease-out;
    }

    .toast-success { --toast-color: var(--fs-success-100); }
    .toast-warning { --toast-color: var(--fs-warning-100); }
    .toast-danger { --toast-color: var(--fs-danger-100); }

    :host([position^="top"]) { inset: 16px 16px auto; --toast-from: -24px; }

    .toast-leaving { animation: fs-toast-out var(--fs-speed) ease-in forwards; }

    @keyframes fs-toast-in { from { opacity: 0; transform: translateY(var(--toast-from, 24px)); } }
    @keyframes fs-toast-out { to { opacity: 0; transform: translateY(var(--toast-from, 24px)); } }

    @media (min-width: 768px) {
        :host, :host([position^="top"]) { left: auto; width: 320px; }
        :host([position$="left"]) { left: 16px; right: auto; }
    }

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <button popovertarget="aviso">…  <div popover="manual" class="toast toast-auto" id="aviso">: sale, espera y se va */
    .toast[popover] { position: fixed; inset: auto 16px 16px; margin: 0; border-width: 0 0 0 4px; }
    .toast[popover]:not(:popover-open) { display: none; }
    .toast[popover] { pointer-events: none; }
    .toast-auto[popover]:popover-open { animation: fs-toast-in var(--fs-speed) ease-out, fs-toast-out var(--fs-speed) ease-in var(--toast-time, 3s) forwards; }
    @media (min-width: 768px) { .toast[popover] { left: auto; width: 320px; } }
    .toast-top[popover] { top: 16px; bottom: auto; --toast-from: -24px; }
}
`);

export interface ToastOptions {
    variant?: 'success' | 'warning' | 'danger';
    duration?: number;
}

/**
 * <fs-toast>: avisos breves que se van solos. Pon uno en la página, o llama a showToast() y se crea.
 * @attr position - bottom-right (por defecto), bottom-left, top-right, top-left
 * @attr duration - milisegundos que se ve cada aviso (3000)
 */
export class FsToast extends BaseElement {
    static parts = ['box'];

    constructor() {
        super();

        const shadow = this.attachShadow({ mode: 'open' });
        shadow.adoptedStyleSheets = [baseSheet, toastSheet];
        shadow.innerHTML = `<div class="toast-list" role="status"></div>`;
    }

    /** Enseña un aviso */
    show(message: string, options: ToastOptions = {}) {
        const duration = options.duration ?? (Number(this.getAttribute('duration')) || 3000);

        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.setAttribute('part', 'box');
        if (options.variant) toast.classList.add(`toast-${options.variant}`);
        toast.textContent = message;
        this.shadowRoot!.querySelector('[role="status"]')!.append(toast);
        applyPartStyle(this, '_box');

        setTimeout(() => {
            toast.classList.add('toast-leaving');
            toast.addEventListener('animationend', () => toast.remove(), { once: true });
        }, duration);
    }

    attributeChangedCallback(attribute: string) {
        applyPartStyle(this, attribute);
    }
}

define('fs-toast', FsToast);

/** Usa el <fs-toast> de la página; si no hay, lo crea */
export function showToast(message: string, options?: ToastOptions) {
    let toast = document.querySelector<FsToast>('fs-toast');
    if (!toast) {
        toast = document.createElement('fs-toast') as FsToast;
        document.body.append(toast);
    }
    toast.show(message, options);
}

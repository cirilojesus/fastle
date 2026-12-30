// Lo común de fastle.js: encontrar en la página lo que lleva cada clase, también lo que se añade después
import { normalize } from '../utils/helpers';

type Setup = (element: HTMLElement) => void;

const kinds: [selector: string, setup: Setup][] = [];
const done = new WeakMap<Element, Set<Setup>>();

/** Prepara cada elemento con este selector, una sola vez */
export function each(selector: string, setup: Setup) { kinds.push([selector, setup]); }

/** Prepara lo que haya dentro de root (y él mismo) */
export function scan(root: ParentNode) {
    for (const [selector, setup] of kinds) {
        const found = [...root.querySelectorAll<HTMLElement>(selector)];
        if (root instanceof HTMLElement && root.matches(selector)) found.unshift(root);
        for (const element of found) {
            const setups = done.get(element) ?? new Set();
            if (setups.has(setup)) continue;
            done.set(element, setups.add(setup));
            try { setup(element); } catch (error) { console.error('fastle:', error, element); }
        }
    }
}

export function start() {
    const run = () => {
        scan(document);
        new MutationObserver((changes) => {
            for (const { addedNodes } of changes) for (const node of addedNodes) if (node instanceof HTMLElement && node.isConnected) scan(node);
        }).observe(document.body, { childList: true, subtree: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
}

/** Escucha en toda la página un evento que ocurre dentro de selector */
export function on<K extends keyof DocumentEventMap>(type: K, selector: string, listener: (element: HTMLElement, event: DocumentEventMap[K]) => void, capture = false) {
    document.addEventListener(type, (event) => {
        const element = event.target instanceof Element && event.target.closest<HTMLElement>(selector);
        if (element) listener(element, event);
    }, capture);
}

/** Lanza un evento desde element. Devuelve false si alguien lo cancela */
export const emit = (element: Element, type: string, detail?: unknown) => element.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: true, detail }));

/** Como emit, pero espera a la promesa que le pasen a detail.waitUntil() */
export async function emitAndWait(element: Element, type: string, detail: object, waiting?: () => void) {
    let promise: Promise<unknown> | undefined;
    emit(element, type, { ...detail, waitUntil: (p: Promise<unknown>) => { promise = p; } });
    if (promise) { waiting?.(); return promise; }
}

/** El HTML de un icono de la fuente (fastle-ui/icons.css) */
export const icon = (name: string) => `<i class="yi yi-${name}" aria-hidden="true"></i>`;
/** Para comparar textos sin acentos ni mayúsculas */
export const plain = (text: string) => normalize(text).trim();
export const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** El texto "fila siguiente" con las flechas: devuelve el elemento al que hay que ir, o undefined si la tecla no mueve */
export function move<T>(list: T[], current: T | undefined, key: string): T | undefined {
    const at = list.indexOf(current as T);
    if (key === 'ArrowDown') return list[(at + 1) % list.length];
    if (key === 'ArrowUp') return list.at(at < 0 ? -1 : at - 1);
    if (key === 'Home') return list[0];
    if (key === 'End') return list.at(-1);
}

/** Avisa a quien escucha el campo de que su valor ha cambiado por código */
export function changed(input: Element) {
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
}

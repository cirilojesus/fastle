// DOM simulado (happy-dom) para probar los componentes en Node sin navegador.
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
window.document.documentElement.lang = 'es';
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'ShadowRoot', 'Node', 'Event', 'CustomEvent',
  'KeyboardEvent', 'FormData', 'HTMLFormElement', 'HTMLInputElement', 'navigator', 'matchMedia', 'localStorage']) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
}

// Lo que usan los componentes y happy-dom no pone en el entorno global de Node
for (const key of ['requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'MouseEvent', 'PointerEvent', 'FocusEvent',
  'InputEvent', 'HTMLDialogElement', 'ResizeObserver', 'MutationObserver', 'HTMLSelectElement', 'HTMLOptionElement', 'HTMLDetailsElement', 'Element', 'DocumentFragment', 'Text', 'HTMLTemplateElement']) {
  if (key in globalThis || !(key in window)) continue;
  const v = window[key];
  // Las funciones (requestAnimationFrame…) necesitan su window; las clases van tal cual
  const value = typeof v === 'function' && !/^[A-Z]/.test(key) ? v.bind(window) : v;
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

// En los navegadores, la promesa finished de una animación cancelada se rechaza ya «atendida» (no salta unhandledrejection);
// happy-dom no la marca así: la marcamos al cancelar
const Anim = window.Animation ?? window.document.createElement('div').animate([], {}).constructor;
const cancel = Anim.prototype.cancel;
Anim.prototype.cancel = function () { this.finished?.catch(() => {}); return cancel.call(this); };

await import('../dist/core/index.js');

/** Monta HTML en el body y devuelve el primer elemento */
export function mount(html) {
  document.body.innerHTML = html;
  return document.body.firstElementChild;
}
export const $ = (el, sel) => el.shadowRoot.querySelector(sel);

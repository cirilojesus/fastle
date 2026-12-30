import { PIECES, SCHEMES } from './utils/scheme';
import { setOwnColors } from './utils/color-classes';

export type ThemeMode = 'light' | 'dark' | 'system';
/** Los del tema o uno tuyo */
export type ColorScheme = 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' |
    'white' | 'light' | 'muted' | 'silver' | 'gray' | 'dark' | 'black' |
    'blue' | 'indigo' | 'purple' | 'pink' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'cyan' | 'brown' | (string & {});

const STORAGE_KEY = 'fs-theme';
// En un servidor (Next.js, Nuxt…) no hay página: importar este archivo no hace nada
const inBrowser = typeof document !== 'undefined';
const root = inBrowser ? document.documentElement : {} as HTMLElement;
const systemDark = inBrowser ? matchMedia('(prefers-color-scheme: dark)') : {} as MediaQueryList;

/** El modo elegido: light, dark o system */
export function getTheme(): ThemeMode {
    const mode = root.dataset.theme;
    return mode === 'light' || mode === 'dark' ? mode : 'system';
}

/** ¿Se está viendo en oscuro? Con system, según el sistema */
export function isDark() {
    const mode = getTheme();
    if (mode !== 'system') return mode === 'dark';
    // Una página que no usa los dos modos (sin fs-body ni color-scheme) se ve clara aunque el sistema esté en oscuro
    const scheme = inBrowser ? getComputedStyle(root).colorScheme : '';
    return scheme.includes('dark') && (systemDark.matches || !scheme.includes('light'));
}

/** Cambia el modo (light, dark o system) y lo recuerda */
export function setTheme(mode: ThemeMode) {
    root.dataset.theme = mode;
    try {
        localStorage.setItem(STORAGE_KEY, mode);
    } catch {
        // Sin almacenamiento disponible: el tema solo dura hasta recargar
    }
    notify();
}

/** Pasa de claro a oscuro, o al revés */
export function toggleTheme() {
    setTheme(isDark() ? 'light' : 'dark');
}

let changed: string[] = [];
const own = new Set<string>();

/**
 * Cambia los colores del tema y calcula sus tonos: setColors({ primary: '#0F766E' }). Un nombre nuevo crea un color nuevo.
 * setColors({}) vuelve a los originales
 */
export function setColors(colors: Record<string, string | undefined>) {
    if (!Object.keys(colors).length) {
        for (const name of changed) root.style.removeProperty(name);
        changed = [];
        own.clear();
    }
    for (const [key, value] of Object.entries(colors)) {
        const name = key.replace(/\./g, '-');
        // surface, text, border… son una sola variable; primary, danger… son primary-100
        const isSingle = /-(\d+|on)$/.test(name) || SINGLE.has(name);
        const names: Record<string, string> = isSingle ? { [`--fs-${name}`]: value ?? '' } : { [`--fs-${name}-100`]: value ?? '' };
        if (!isSingle && value) {
            names[`--fs-${name}-50`] = `color-mix(in srgb, ${value} 40%, transparent)`;
            names[`--fs-${name}-200`] = `color-mix(in srgb, ${value} 86%, black)`;
            // Encima de un color claro, texto oscuro
            if (isLight(value)) names[`--fs-${name}-on`] = 'var(--fs-black-100)';
        }
        if (!isSingle && !SCHEMES.includes(name)) { if (value) own.add(name); else own.delete(name); }
        for (const [variable, v] of Object.entries(names)) {
            if (v) root.style.setProperty(variable, v); else root.style.removeProperty(variable);
            changed.push(variable);
        }
    }
    setOwnColors([...own]);
}

/** ¿Es un color claro? Solo mira los escritos en hexadecimal */
function isLight(color: string) {
    const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color.trim())?.[1];
    if (!hex) return false;
    const [r, g, b] = (hex.length === 3 ? [...hex].map((c) => c + c) : hex.match(/../g)!).map((c) => (parseInt(c, 16) / 255) ** 2.2);
    return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.5;
}

// Las variables que no tienen tonos. Las que no son del tema son de una pieza: --fs-field-bg, --fs-card-border…
const SINGLE = new Set(['surface', 'background', 'text', 'text-muted', 'text-subtle', 'border', 'contrast', ...PIECES]);

// document.addEventListener('fs-theme-change', (e) => e.detail.dark)
function notify() {
    document.dispatchEvent(new CustomEvent('fs-theme-change', {
        detail: { mode: getTheme(), dark: isDark() },
    }));
}

// <fs-switch data-theme-switch> queda conectado al modo oscuro sin escribir JavaScript
function syncSwitches() {
    for (const element of document.querySelectorAll('[data-theme-switch]')) {
        // Una casilla normal (la de las clases) no mira el atributo una vez tocada
        if (element instanceof HTMLInputElement) element.checked = isDark(); else element.toggleAttribute('checked', isDark());
    }
}

if (inBrowser) {
    // Recupera el tema guardado en la visita anterior
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
    } catch {
        // Sin almacenamiento disponible: se usa el del sistema
    }

    systemDark.addEventListener('change', () => {
        if (getTheme() === 'system') notify();
    });

    document.addEventListener('change', (event) => {
        if (event.target instanceof Element && event.target.matches('[data-theme-switch]')) toggleTheme();
    });
    document.addEventListener('fs-theme-change', syncSwitches);
    syncSwitches();
}

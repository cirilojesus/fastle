// Colores: leerlos, escribirlos y las ayudas (withAlpha y readableColor)

export type Rgba = { r: number; g: number; b: number; a: number };
export type Hsva = { h: number; s: number; v: number; a: number };
export type ColorFormat = 'hex' | 'rgb' | 'hsl';

const limit = (n: number, max: number) => Math.min(max, Math.max(0, n));
const part = (text: string, max: number) => (text.endsWith('%') ? parseFloat(text) / 100 * max : parseFloat(text));

/** Lee #rgb, #rrggbb, #rrggbbaa, rgb(…), rgba(…), hsl(…) y hsla(…). null si no lo entiende */
export function parseColor(text: string | null | undefined): Rgba | null {
    const value = (text ?? '').trim().toLowerCase();
    let hex = /^#?([0-9a-f]{3,8})$/.exec(value)?.[1];
    if (hex) {
        if (hex.length === 3 || hex.length === 4) hex = [...hex].map((x) => x + x).join('');
        if (hex.length !== 6 && hex.length !== 8) return null;
        const [r, g, b, a = 255] = hex.match(/../g)!.map((x) => parseInt(x, 16));
        return { r, g, b, a: a / 255 };
    }
    const [, kind, inside] = /^(rgb|hsl)a?\(([^)]+)\)$/.exec(value) ?? [];
    const n = inside?.split(/[\s,/]+/).filter(Boolean);
    if (!n || n.length < 3) return null;
    const a = n[3] === undefined ? 1 : limit(part(n[3], 1), 1);
    const out = kind === 'rgb' ? { r: limit(part(n[0], 255), 255), g: limit(part(n[1], 255), 255), b: limit(part(n[2], 255), 255), a }
        : hslToRgb(parseFloat(n[0]), limit(parseFloat(n[1]), 100) / 100, limit(parseFloat(n[2]), 100) / 100, a);
    return Object.values(out).some(Number.isNaN) ? null : out;
}

function hslToRgb(h: number, s: number, l: number, a: number): Rgba {
    const f = (n: number) => { const k = (n + h / 30) % 12; return (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; };
    h = ((h % 360) + 360) % 360;
    return { r: f(0), g: f(8), b: f(4), a };
}

export function rgbToHsv({ r, g, b, a }: Rgba): Hsva {
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max / 255, a };
}
export function hsvToRgb({ h, s, v, a }: Hsva): Rgba {
    const f = (n: number) => { const k = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; };
    return { r: f(5), g: f(3), b: f(1), a };
}

/** Escribe un color: #4f46e5, rgb(79, 70, 229) o hsl(243, 75%, 59%). La transparencia solo sale si la hay */
export function formatColor(color: Rgba, format: ColorFormat = 'hex'): string {
    const [r, g, b] = [color.r, color.g, color.b].map(Math.round), a = Math.round(color.a * 100) / 100;
    if (format === 'rgb') return a < 1 ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`;
    if (format === 'hsl') {
        const { h, s, v } = rgbToHsv(color), l = v * (1 - s / 2), sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
        const text = `${Math.round(h) % 360}, ${Math.round(sl * 100)}%, ${Math.round(l * 100)}%`;
        return a < 1 ? `hsla(${text}, ${a})` : `hsl(${text})`;
    }
    const hex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${hex(r)}${hex(g)}${hex(b)}${a < 1 ? hex(Math.round(color.a * 255)) : ''}`;
}

/**
 * El mismo color con otra transparencia (0-1). Si no lo entiende, lo devuelve tal cual
 * @example withAlpha('#4F46E5', 0.12) // '#4f46e51f'
 */
export function withAlpha(color: string, alpha: number): string {
    const rgb = parseColor(color);
    return rgb ? formatColor({ ...rgb, a: limit(alpha, 1) }) : color;
}

/**
 * Negro o blanco: el que mejor se lee encima de ese color
 * @example readableColor('#facc15') // '#111111'
 */
export function readableColor(color: string, dark = '#111111', light = '#ffffff'): string {
    const rgb = parseColor(color);
    return rgb && (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255 > 0.6 ? dark : light;
}

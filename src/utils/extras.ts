// Funciones sueltas
import { getLang, tr } from '../i18n';

const MINUTE = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
/**
 * Tiempo relativo corto en el idioma de la página: "ahora", "hace 5 min", "hace 3 h", "hace 2 d". Desde 30 días, la fecha.
 * @example ago(mensaje.createdAt) // "hace 5 min"
 */
export function ago(time: number | Date | string, now: number | Date = Date.now()): string {
    const at = new Date(time).getTime(), diff = +now - at;
    if (!Number.isFinite(diff)) return '';
    if (diff < MINUTE) return tr('ahora', 'now');
    if (diff < HOUR) return tr('hace {{n}} min', '{{n}} min ago', { n: Math.floor(diff / MINUTE) });
    if (diff < DAY) return tr('hace {{n}} h', '{{n}} h ago', { n: Math.floor(diff / HOUR) });
    if (diff < 30 * DAY) return tr('hace {{n}} d', '{{n}} d ago', { n: Math.floor(diff / DAY) });
    return new Date(at).toLocaleDateString(getLang());
}

export interface WatermarkOptions {
    /** El texto. Varias líneas con una lista o con saltos de línea */
    text: string | string[];
    /** Añade la fecha y la hora */
    date?: boolean;
    /** Una esquina, el centro o repetida en diagonal (tile). Por defecto bottom-right */
    position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center' | 'tile';
    /** En px de la imagen. Por defecto, el 3,5 % del lado menor */
    fontSize?: number;
    color?: string;
    /** Fondo detrás del texto; null, sin fondo */
    background?: string | null;
    bold?: boolean;
    margin?: number;
    /** Giro de tile en grados (-30 por defecto) */
    angle?: number;
    /** Reduce la imagen a este lado mayor */
    maxSize?: number;
    format?: 'jpeg' | 'png' | 'webp';
    /** De 0 a 1 (0.9 por defecto) */
    quality?: number;
}

/**
 * Graba un texto en una imagen y devuelve la nueva como archivo. Acepta un File o una dirección (de otra web, solo si lo permite con CORS).
 * @example const foto = await watermarkImage(input.files[0], { text: 'CONFIDENCIAL', position: 'tile' });
 */
export async function watermarkImage(source: Blob | string, options: WatermarkOptions): Promise<Blob> {
    const { text, date, position = 'bottom-right', color = '#000000b3', background = '#dddddd77', bold, angle = -30, maxSize, format = 'jpeg', quality = 0.9 } = options;
    const lines = (Array.isArray(text) ? text : String(text ?? '').split('\n')).filter(Boolean);
    if (date) lines.push(new Date().toLocaleString(getLang()));
    let blob = source;
    if (typeof blob === 'string') {
        const answer = await fetch(blob);
        if (!answer.ok) throw new Error(`watermarkImage: ${answer.status}`);
        blob = await answer.blob();
    }
    // Una <img> y no createImageBitmap: también lee SVG
    const url = URL.createObjectURL(blob), img = new Image();
    img.src = url;
    try { await img.decode(); } catch { URL.revokeObjectURL(url); throw new Error('watermarkImage: ' + tr('no se pudo leer la imagen', 'could not read the image')); }
    const k = maxSize ? Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight)) : 1;
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);

    let size = options.fontSize ?? Math.max(10, Math.round(Math.min(w, h) * 0.035));
    const measure = () => { ctx.font = `${bold ? 'bold ' : ''}${size}px sans-serif`; return Math.max(0, ...lines.map((line) => ctx.measureText(line).width)); };
    let wide = measure();
    if (position !== 'tile' && wide > w * 0.9) { size = Math.max(8, Math.floor(size * w * 0.9 / wide)); wide = measure(); }
    const line = Math.round(size * 1.25), margin = options.margin ?? Math.round(size / 2);
    ctx.textBaseline = 'top';
    if (position === 'tile') {
        ctx.translate(w / 2, h / 2);
        ctx.rotate(angle * Math.PI / 180);
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        const far = Math.hypot(w, h) / 2, stepX = wide + size * 3, stepY = line * lines.length + size * 3;
        for (let y = -far, row = 0; y < far; y += stepY, row++)
            for (let x = -far - (row % 2) * stepX / 2; x < far + stepX; x += stepX) lines.forEach((each, i) => ctx.fillText(each, x, y + i * line));
    } else {
        const bw = wide + margin * 2, bh = line * lines.length + margin * 2 - (line - size);
        const side = position === 'center' ? 'center' : position.endsWith('left') ? 'left' : 'right';
        const x = side === 'center' ? (w - bw) / 2 : side === 'left' ? 0 : w - bw, y = position === 'center' ? (h - bh) / 2 : position.startsWith('top') ? 0 : h - bh;
        if (background) { ctx.fillStyle = background; ctx.fillRect(x, y, bw, bh); }
        ctx.fillStyle = color;
        ctx.textAlign = side;
        lines.forEach((each, i) => ctx.fillText(each, side === 'center' ? x + bw / 2 : side === 'left' ? x + margin : x + bw - margin, y + margin + i * line));
    }
    return new Promise((ok, bad) => canvas.toBlob((out) => (out ? ok(out) : bad(new Error('watermarkImage'))), `image/${format}`, quality));
}

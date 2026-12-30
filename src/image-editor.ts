import { say } from './i18n';
import { FastleElement, css, define, tr, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { svgIcon } from './utils/image-editor-icons';
import { ImageEditorEngine, readable, type EngineState, type EngineTool } from './utils/image-editor-engine';
import { openOverlay } from './utils/image-viewer-overlay';
import './spinner';
import { esc } from './utils/helpers';

export { ImageEditorEngine, adjustPixels, flood, grow } from './utils/image-editor-engine';


/* ---------------- Tipos ---------------- */

export type ImageEditorTool =
    | 'move' | 'pencil' | 'highlighter'
    | 'line' | 'arrow' | 'doubleArrow' | 'square' | 'rounded' | 'circle' | 'triangle' | 'star' | 'bubble'
    | 'text' | 'sticker' | 'fill' | 'pixelate' | 'blur' | 'eraser';
/** Fondo de un texto: sin fondo, con borde (se lee sobre cualquier foto), caja del color o caja oscura */
export type ImageEditorTextBg = 'none' | 'outline' | 'solid' | 'soft';
export type ImageEditorFill = 'none' | 'solid' | 'soft';
export type ImageEditorDash = 'solid' | 'dashed' | 'dotted';
/** Bote de relleno: dentro de lo dibujado (las líneas hacen de borde) o la zona de la foto de un color parecido */
export type ImageEditorFillMode = 'drawing' | 'image';
/** Una fuente para los textos: `css` es la del lienzo (con alternativas) */
export type ImageEditorFont = { id: string; label: string; css: string; weight?: number };
/** Un sticker: una imagen (url o data URI), con miniatura opcional para el selector */
export type ImageEditorSticker = string | { uri: string; thumbnail?: string; label?: string };
export type ImageEditorAdjustKey = 'exposure' | 'brightness' | 'contrast' | 'saturation' | 'vibrance' | 'warmth' | 'tint' | 'highlights' | 'shadows' | 'vignette';
/** Ajustes de -100 a 100 (0 = sin cambio); mono y sepia de 0 a 100 */
export type ImageEditorAdjust = Partial<Record<ImageEditorAdjustKey | 'mono' | 'sepia', number>>;
export type ImageEditorFilter = { id: string; label: string; adjust: ImageEditorAdjust };
export type ImageEditorTextOptions = { color?: string; bg?: ImageEditorTextBg; font?: string; align?: 'left' | 'center' | 'right'; size?: number };

export type ImageEditorResult = {
    /** data:image/...;base64,... */
    dataUri: string;
    /** Solo el base64 (sin el "data:...;base64,") */
    base64: string;
    mimeType: 'image/png' | 'image/jpeg';
    width: number;
    height: number;
    /** La imagen como Blob (para subirla con FormData o guardarla) */
    blob: Blob;
};

export interface ImageEditorOptions {
    tools?: ImageEditorTool[];
    rotate?: boolean;
    crop?: boolean;
    adjust?: boolean | ImageEditorAdjustKey[];
    filters?: ImageEditorFilter[];
    eyedropper?: boolean;
    snapGuides?: boolean;
    maxZoom?: number;
    colors?: string[];
    lineWidths?: number[];
    fonts?: ImageEditorFont[];
    stickers?: ImageEditorSticker[];
    defaultTool?: ImageEditorTool;
    defaultColor?: string;
    defaultLineWidth?: number;
    format?: 'png' | 'jpeg';
    quality?: number;
    maxSize?: number;
    backgroundColor?: string;
}

/** Todas las herramientas del editor, en el orden de la barra */
export const IMAGE_EDITOR_TOOLS: ImageEditorTool[] = [
    'move', 'pencil', 'highlighter', 'line', 'arrow', 'doubleArrow', 'square', 'rounded', 'circle', 'triangle', 'star', 'bubble',
    'text', 'sticker', 'fill', 'pixelate', 'blur', 'eraser',
];
/** Las fuentes de los textos por defecto: del sistema, sin descargar nada */
export const IMAGE_EDITOR_FONTS: ImageEditorFont[] = [
    { id: 'sans', label: 'Clásica', css: 'system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif', weight: 700 },
    { id: 'serif', label: 'Serif', css: 'Georgia, "Times New Roman", serif', weight: 700 },
    { id: 'condensed', label: 'Titular', css: '"Futura-CondensedExtraBold", Impact, "Arial Narrow", sans-serif', weight: 800 },
    { id: 'mono', label: 'Máquina', css: '"Courier New", Courier, monospace', weight: 700 },
    { id: 'hand', label: 'A mano', css: '"Marker Felt", "Chalkboard SE", "Comic Sans MS", cursive', weight: 400 },
    { id: 'script', label: 'Cursiva', css: '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive', weight: 700 },
];
/** Los ajustes de la foto que se muestran por defecto */
export const IMAGE_EDITOR_ADJUSTMENTS: ImageEditorAdjustKey[] = ['exposure', 'brightness', 'contrast', 'saturation', 'vibrance', 'warmth', 'tint', 'highlights', 'shadows', 'vignette'];
/** Los filtros por defecto: cada uno es una combinación de ajustes */
export const IMAGE_EDITOR_FILTERS: ImageEditorFilter[] = [
    { id: 'original', label: 'Original', adjust: {} },
    { id: 'mono', label: 'B/N', adjust: { mono: 100, contrast: 12 } },
    { id: 'sepia', label: 'Sepia', adjust: { sepia: 100, contrast: 5 } },
    { id: 'vivid', label: 'Vívido', adjust: { saturation: 30, vibrance: 25, contrast: 15 } },
    { id: 'warm', label: 'Cálido', adjust: { warmth: 35, saturation: 10 } },
    { id: 'cool', label: 'Frío', adjust: { warmth: -35, tint: 5 } },
    { id: 'vintage', label: 'Vintage', adjust: { sepia: 35, contrast: -10, vignette: 40, highlights: -15 } },
    { id: 'fade', label: 'Suave', adjust: { contrast: -25, shadows: 25, saturation: -20 } },
    { id: 'drama', label: 'Drama', adjust: { contrast: 35, shadows: -20, highlights: -20, vignette: 30 } },
];
const COLORS = ['#ffffff', '#111827', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'];
const LINE_WIDTHS = [3, 6, 10, 16, 24];
const SHAPE_TOOLS: ImageEditorTool[] = ['line', 'arrow', 'doubleArrow', 'square', 'rounded', 'circle', 'triangle', 'star', 'bubble'];
const PRIVACY_TOOLS: ImageEditorTool[] = ['pixelate', 'blur'];
const CLOSED_TOOLS: ImageEditorTool[] = ['square', 'rounded', 'circle', 'triangle', 'star', 'bubble'];
const TEXT_PX = 30;
const STICKER_PX = 120;
const BG_ORDER: ImageEditorTextBg[] = ['none', 'outline', 'solid', 'soft'];
const ALIGN_ORDER: ('center' | 'left' | 'right')[] = ['center', 'left', 'right'];

const NAMES: Record<string, [string, string]> = {
    move: ['Mover', 'Move'], pencil: ['Lápiz', 'Pencil'], highlighter: ['Marcador', 'Highlighter'], line: ['Línea', 'Line'], arrow: ['Flecha', 'Arrow'],
    doubleArrow: ['Flecha doble', 'Double arrow'], square: ['Rectángulo', 'Rectangle'], rounded: ['Rectángulo redondeado', 'Rounded rectangle'],
    circle: ['Elipse', 'Ellipse'], triangle: ['Triángulo', 'Triangle'], star: ['Estrella', 'Star'], bubble: ['Bocadillo', 'Speech bubble'],
    text: ['Texto', 'Text'], sticker: ['Stickers', 'Stickers'], fill: ['Bote de relleno', 'Fill'], pixelate: ['Pixelar', 'Pixelate'], blur: ['Desenfocar', 'Blur'],
    eraser: ['Goma', 'Eraser'], crop: ['Recortar', 'Crop'], adjust: ['Ajustes y filtros', 'Adjust and filters'], rotate: ['Girar', 'Rotate'],
    picker: ['Cuentagotas', 'Eyedropper'], shapes: ['Formas', 'Shapes'], privacy: ['Ocultar zonas', 'Hide areas'],
    exposure: ['Exposición', 'Exposure'], brightness: ['Brillo', 'Brightness'], contrast: ['Contraste', 'Contrast'], saturation: ['Saturación', 'Saturation'],
    vibrance: ['Intensidad', 'Vibrance'], warmth: ['Calidez', 'Warmth'], tint: ['Tono', 'Tint'], highlights: ['Luces', 'Highlights'], shadows: ['Sombras', 'Shadows'],
    vignette: ['Viñeta', 'Vignette'],
};
const name = (k: string) => { const v = NAMES[k]; return v ? tr(v[0], v[1]) : k; };
const sameAdjust = (a: ImageEditorAdjust, b: ImageEditorAdjust) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof ImageEditorAdjust>;
    return [...keys].every(k => (a[k] ?? 0) === (b[k] ?? 0));
};
const stickerOf = (s: ImageEditorSticker) => (typeof s === 'object' ? s : { uri: s });

type EditorTool = ImageEditorTool | 'crop' | 'adjust' | 'picker';
type TextValues = { text: string; color: string; bg: ImageEditorTextBg; font: string; align: 'left' | 'center' | 'right' };
type Composer = { mode: 'new'; x?: number; y?: number; v: TextValues } | { mode: 'edit'; index: number; v: TextValues };

const imageEditorSheet = createComponentSheet(css`
:host{display:block;position:relative;height:560px;background:var(--bg,#111);color:#fff;overflow:hidden;border-radius:inherit;user-select:none;-webkit-user-select:none}
.image-editor{position:absolute;inset:0;display:flex;flex-direction:column}
.image-editor-bar{display:flex;align-items:center;padding:4px 6px;background:#1b1b1b;flex:none}
.image-editor-topbar{justify-content:space-between}
.image-editor-stage{direction:ltr;position:relative;flex:1;min-height:0;overflow:hidden;touch-action:none;outline:none}
.image-editor-stage:focus-visible{box-shadow:inset 0 0 0 3px color-mix(in srgb,var(--fs-primary-100) 60%,transparent)}
.image-editor-stage canvas{position:absolute;left:0;top:0}
.image-editor-draw{cursor:crosshair}
.image-editor-tool-move .image-editor-draw,.image-editor-tool-text .image-editor-draw{cursor:default}
.image-editor-tool-none .image-editor-draw{cursor:grab}
.image-editor-crop{position:absolute;display:none;border:2px dashed #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.55);pointer-events:none}
.image-editor-status{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font-size:14px}
.image-editor-hint{position:absolute;top:12px;left:50%;transform:translateX(-50%);font-size:13px;padding:4px 10px;border-radius:10px;background:rgba(0,0,0,.55);pointer-events:none;white-space:nowrap}
.image-editor-toolbar{flex-direction:column;align-items:stretch;gap:4px;padding:6px}
.image-editor-row{display:flex;align-items:center;justify-content:center;gap:2px;flex-wrap:wrap;min-height:40px}
.image-editor-scroll-row{flex-wrap:nowrap;overflow-x:auto;justify-content:safe center;scrollbar-width:none;max-width:100%}
:where(:host) button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;
  transition:background-color var(--fs-duration),opacity var(--fs-duration),box-shadow var(--fs-duration)}
:where(:host) button:focus-visible{box-shadow:0 0 0 3px color-mix(in srgb,var(--fs-primary-100) 70%,transparent)}
.image-editor-tb{width:38px;height:38px;border-radius:50%;color:#fff}
.image-editor-tb:hover{background:rgba(255,255,255,.1)}
.image-editor-tb[aria-pressed="true"],.image-editor-tb.image-editor-on{background:rgba(255,255,255,.18)}
.image-editor-tb:disabled{opacity:.35;cursor:default;background:none}
.image-editor-tb.image-editor-ok{color:#22c55e}
.image-editor-tb.image-editor-danger{color:#f87171}
.image-editor-tb.image-editor-more{position:relative}
.image-editor-tb.image-editor-more::after{content:'';position:absolute;right:6px;bottom:7px;border:3px solid transparent;border-right-color:currentColor;border-bottom-color:currentColor;opacity:.7}
.image-editor-dotmark{position:relative}
.image-editor-dotmark::before{content:'';position:absolute;bottom:3px;left:50%;margin-left:-2px;width:4px;height:4px;border-radius:2px;background:#3b82f6}
.image-editor-sep{width:1px;height:22px;background:#444;margin:0 4px;flex:none}
.image-editor-swatch{width:24px;height:24px;border-radius:50%;border:2px solid #fff}
.image-editor-wline{width:22px;border-radius:7px;background:#fff}
.image-editor-chip{padding:0 12px;height:28px;border-radius:14px;font-size:13px;background:rgba(255,255,255,.12);color:#fff}
.image-editor-chip[aria-pressed="true"]{background:#fff;color:#111}
.image-editor-adj{display:flex;align-items:center;gap:10px;padding:0 10px}
.image-editor-adj .image-editor-lbl{font-size:12px;color:#ccc;width:110px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.image-editor-adj input{flex:1;accent-color:#fff}
.image-editor-menu{position:absolute;z-index:10;padding:8px;background:var(--fs-surface);color:var(--fs-text);border:1px solid var(--fs-border);border-radius:var(--fs-radius);
  box-shadow:var(--fs-shadow);max-width:min(360px,calc(100% - 16px))}
.image-editor-menu[hidden]{display:none}
.image-editor-menu .image-editor-grid{display:grid;grid-template-columns:repeat(5,30px);gap:8px}
.image-editor-menu .image-editor-tools{display:grid;grid-template-columns:repeat(5,38px);gap:4px}
.image-editor-menu .image-editor-tb{color:var(--fs-text)}
.image-editor-menu .image-editor-tb:hover{background:var(--fs-surface-50)}
.image-editor-menu .image-editor-tb[aria-pressed="true"]{background:color-mix(in srgb,var(--fs-primary-100) 16%,transparent);color:var(--fs-primary-100)}
.image-editor-menu .image-editor-sw{width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}
.image-editor-menu .image-editor-sw[aria-pressed="true"]{box-shadow:0 0 0 3px var(--fs-primary-100)}
.image-editor-menu .image-editor-item{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border-radius:calc(var(--fs-radius) - 2px);font-size:14px;color:var(--fs-text)}
.image-editor-menu .image-editor-item:hover,.image-editor-menu .image-editor-item[aria-pressed="true"]{background:var(--fs-surface-50)}
.image-editor-menu .image-editor-wopt{padding:10px 12px;border-radius:6px;width:100%}
.image-editor-menu .image-editor-wopt:hover{background:var(--fs-surface-50)}
.image-editor-menu .image-editor-wopt span{display:block;width:70px;background:var(--fs-text);border-radius:6px}
.image-editor-menu .image-editor-wopt[aria-pressed="true"] span{background:var(--fs-primary-100)}
.image-editor-menu .image-editor-opts{display:flex;gap:8px}
.image-editor-menu .image-editor-opt{width:44px;height:36px;border-radius:8px}
.image-editor-menu .image-editor-opt:hover,.image-editor-menu .image-editor-opt[aria-pressed="true"]{background:var(--fs-surface-50)}
.image-editor-menu .image-editor-stickers{display:grid;grid-template-columns:repeat(4,64px);max-height:260px;overflow:auto}
.image-editor-menu .image-editor-stk{width:64px;height:64px;padding:6px}
.image-editor-menu .image-editor-stk img{width:100%;height:100%;object-fit:contain}
.image-editor-composer{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;background:rgba(0,0,0,.78)}
.image-editor-composer .image-editor-bar{background:transparent;justify-content:space-between}
.image-editor-composer .image-editor-chips{display:flex;gap:8px;padding:8px 12px;overflow-x:auto;scrollbar-width:none}
.image-editor-composer .image-editor-colors{display:flex;gap:10px;padding:0 12px 8px;overflow-x:auto;scrollbar-width:none}
.image-editor-composer .image-editor-colors button{width:28px;height:28px;border-radius:50%;border:1.5px solid #fff}
.image-editor-composer .image-editor-colors button[aria-pressed="true"]{border:3px solid #3b82f6}
.image-editor-composer .image-editor-write{display:flex;padding:24px 16px}
.image-editor-composer textarea{all:unset;box-sizing:border-box;min-width:40px;max-width:100%;padding:4px 10px;border-radius:10px;font-size:${TEXT_PX}px;line-height:1.25;
  white-space:pre-wrap;field-sizing:content;min-height:1.6em;user-select:text;-webkit-user-select:text}
.image-editor-composer textarea::placeholder{color:rgba(255,255,255,.55)}
:where(:host) [hidden]{display:none!important}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <span class="photo photo-bw photo-square"><img></span>: retoques sin tocar el archivo */
    .photo { display: block; overflow: hidden; border-radius: var(--fs-radius); --light: 1; --contrast-by: 1; --color: 1; }
    .photo img { display: block; width: 100%; height: 100%; object-fit: cover; transform: scale(var(--flip, 1), 1) rotate(var(--turn, 0deg)) scale(var(--zoom, 1)); filter: brightness(var(--light)) contrast(var(--contrast-by)) saturate(var(--color)) var(--effect, opacity(1)); }
    .photo-bw { --effect: grayscale(1); }
    .photo-sepia { --effect: sepia(.8); }
    .photo-warm { --effect: sepia(.3) hue-rotate(-12deg) saturate(1.3); }
    .photo-cold { --effect: hue-rotate(14deg) saturate(.9); }
    .photo-vivid { --effect: saturate(1.6) contrast(1.08); }
    .photo-blur { --effect: blur(6px); }
    .photo-flip { --flip: -1; }
    .photo-turn { --turn: 180deg; }
    .photo-square { aspect-ratio: 1; } .photo-wide { aspect-ratio: 16 / 9; } .photo-round { aspect-ratio: 1; border-radius: 50%; }
    /* El editor: <div class="image-editor" data-src="foto.jpg"><img src="foto.jpg" alt=""></div>. Lo dibuja fastle.js; sin él se ve la foto */
    .image-editor { position: relative; inset: auto; height: var(--height, 520px); overflow: hidden; border-radius: var(--fs-radius); background: #111; color: #fff; }
    .image-editor > :is(img, fs-image-editor) { display: block; width: 100%; height: 100%; object-fit: contain; }
}
`);

/**
 * Editor de imágenes: dibujar (lápiz, marcador,
 * líneas, flechas, formas con relleno y trazo discontinuo), textos, stickers, bote de relleno, pixelar o desenfocar
 * zonas, goma, cuentagotas, ajustes (exposición, brillo, contraste…) y filtros, seleccionar y mover / escalar / girar
 * lo dibujado, zoom, girar y recortar, deshacer y rehacer. Se exporta a la resolución original (data URI y Blob).
 * Para abrirlo a pantalla completa: const r = await openImageEditor(url).
 * @attr src - la imagen (url, data URI o blob:). Las de otro dominio necesitan CORS para poder exportarse
 * @attr tools - herramientas separadas por comas (por defecto todas; las formas y las de privacidad van agrupadas)
 * @attr rotate, crop, eyedropper - con ="false" se quitan
 * @attr adjust - "false" quita los ajustes; o la lista separada por comas ("brightness,contrast")
 * @attr snap-guides - imán y guías al centro de la foto al mover
 * @attr max-zoom - zoom máximo. Por defecto 8
 * @attr default-tool, default-color, default-line-width - por defecto pencil, #ef4444 y 6
 * @attr format - jpeg (por defecto) o png; quality - calidad del jpeg (0-1, 0.9); max-size - lado mayor máximo al exportar
 * @attr cancelable - muestra el botón de cancelar (lanza "cancel"); openImageEditor lo pone solo
 * @attr background-color - fondo del editor. Por defecto casi negro
 * @csspart base, stage, topbar, toolbar, button, menu
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires save - detail: ImageEditorResult, al pulsar guardar (✓)
 * @fires cancel - al pulsar cancelar (×)
 * @fires load - detail: { width, height } cuando la imagen está lista
 * @fires error - detail: { message } si la imagen no se puede abrir
 * @fires state-change - detail: { canUndo, canRedo, selected, adjust, zoom… }
 * @example <fs-image-editor src="foto.jpg" style="height:560px"></fs-image-editor>
 */
export class FsImageEditor extends FastleElement {
    static upgradeProps = ['source', 'tools', 'filters', 'colors', 'lineWidths', 'fonts', 'stickers'];
    static observedAttributes = ['src', 'tools', 'rotate', 'crop', 'adjust', 'eyedropper', 'snap-guides', 'max-zoom', 'default-tool', 'default-color',
        'default-line-width', 'format', 'quality', 'max-size', 'cancelable', 'background-color'];
    static sheets = [imageEditorSheet];
    static parts = ['base', 'button', 'menu', 'stage', 'toolbar', 'topbar', 'icon'];

    private engine!: ImageEditorEngine;
    private _source: string | null = null;
    private _tools: ImageEditorTool[] | null = null;
    private _filters: ImageEditorFilter[] = IMAGE_EDITOR_FILTERS;
    /** Filtros (combinaciones de ajustes). [] para quitarlos */
    get filters(): ImageEditorFilter[] { return this._filters; }
    set filters(v: ImageEditorFilter[]) { this._filters = v; if (this.engine) this.paint(); }
    private _colors: string[] = COLORS;
    /** Colores del menú de color */
    get colors(): string[] { return this._colors; }
    set colors(v: string[]) { this._colors = v; if (this.engine) this.paint(); }
    private _lineWidths: number[] = LINE_WIDTHS;
    /** Grosores (en px de pantalla) */
    get lineWidths(): number[] { return this._lineWidths; }
    set lineWidths(v: number[]) { this._lineWidths = v; if (this.engine) this.paint(); }
    private _fonts: ImageEditorFont[] = IMAGE_EDITOR_FONTS;
    /** Fuentes de los textos */
    get fonts(): ImageEditorFont[] { return this._fonts; }
    set fonts(v: ImageEditorFont[]) { this._fonts = v; if (this.engine) this.paint(); }
    private _stickers: ImageEditorSticker[] = [];

    private tool: EditorTool = 'pencil';
    private prevTool: EditorTool = 'pencil';
    private color = '#ef4444';
    private lineWidth = 6;
    private shapeStyle = { fill: 'none' as ImageEditorFill, dash: 'solid' as ImageEditorDash, fillMode: 'drawing' as ImageEditorFillMode };
    private es: EngineState = { canUndo: false, canRedo: false, hasSelection: false, changed: false, zoom: 1, selected: null, adjust: {} };
    private adjustState: ImageEditorAdjust = {};
    private adjustKey: ImageEditorAdjustKey = 'brightness';
    private adjusting = false;
    private status: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
    private saving = false;
    private composer: Composer | null = null;
    private lastText: Omit<TextValues, 'text'> = { color: '#ffffff', bg: 'solid', font: 'sans', align: 'center' };
    private lastShape: ImageEditorTool = 'arrow';
    private lastPrivacy: ImageEditorTool = 'pixelate';
    private loadedSrc = '';
    private started = false;
    private menuKey = '';
    // DOM
    private stage!: HTMLDivElement;
    private top!: HTMLDivElement;
    private bottom!: HTMLDivElement;
    private statusEl!: HTMLDivElement;
    private hintEl!: HTMLDivElement;
    private menu!: HTMLDivElement;
    private composerEl!: HTMLDivElement;

    protected render() {
        const root = this.shadowRoot!;
        const base = document.createElement('div');
        base.className = 'image-editor';
        base.setAttribute('part', 'base');
        base.innerHTML = `<div class="image-editor-bar image-editor-topbar" part="topbar"></div>`
            + `<div class="image-editor-stage" part="stage" tabindex="0" role="application"><canvas class="basec"></canvas><canvas class="image-editor-draw"></canvas><div class="image-editor-crop"></div>`
            + `<div class="image-editor-status"></div><div class="image-editor-hint" hidden></div></div>`
            + `<div class="image-editor-bar image-editor-toolbar" part="toolbar" role="toolbar"></div>`
            + `<div class="image-editor-menu" part="menu" hidden></div><div class="image-editor-composer" hidden></div>`;
        root.append(base);
        this.stage = base.querySelector('.image-editor-stage')!;
        this.top = base.querySelector('.image-editor-topbar')!;
        this.bottom = base.querySelector('.image-editor-toolbar')!;
        this.statusEl = base.querySelector('.image-editor-status')!;
        this.hintEl = base.querySelector('.image-editor-hint')!;
        this.menu = base.querySelector('.image-editor-menu')!;
        this.composerEl = base.querySelector('.image-editor-composer')!;
        say(this.stage, 'aria-label', 'Imagen en edición', 'Image being edited');
        say(this.bottom, 'aria-label', 'Herramientas', 'Tools');

        this.engine = new ImageEditorEngine(this.stage, base.querySelector('.basec')!, base.querySelector('.image-editor-draw')!, base.querySelector('.image-editor-crop')!, {}, {
            state: (s) => this.onEngineState(s),
            pick: (c) => { this.color = c; this.engine.setColor(c); this.setTool(this.prevTool); },
            newText: (x, y) => this.openComposer({ mode: 'new', x, y, v: { ...this.lastText, text: '' } }),
            editText: (index, op) => this.openComposer({
                mode: 'edit', index,
                v: { text: op.text ?? '', color: op.color ?? '#ffffff', bg: (op.bg as ImageEditorTextBg) ?? 'none', font: op.font ?? this.fonts[0]?.id, align: (op.align as TextValues['align']) ?? 'center' },
            }),
        });

        base.addEventListener('click', (e) => this.onClick(e));
        base.addEventListener('input', (e) => this.onInput(e));
        base.addEventListener('change', (e) => this.onChange(e));
        this.addEventListener('keydown', (e) => this.onKey(e));
        this.menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closeMenu(true); } });
        // Clic fuera del menú: se cierra
        base.addEventListener('pointerdown', (e) => {
            if (this.menu.hidden) return;
            const path = e.composedPath();
            if (!path.includes(this.menu) && !path.some(n => (n as HTMLElement).dataset?.menu === this.menuKey)) this.closeMenu(false);
        }, true);
        if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.engine.layout()).observe(this.stage);
    }

    /** El foco va a la foto (así funcionan los atajos de teclado) */
    focus(options?: FocusOptions) { this.ensureRendered(); this.stage.focus(options); }

    protected update() {
        this.style.setProperty('--bg', this.getAttribute('background-color') ?? '#111');
        const e = this.engine;
        e.cfg.maxZoom = Number(this.getAttribute('max-zoom')) || 8;
        e.cfg.snap = this.hasAttribute('snap-guides');
        if (!this.started) {
            this.started = true;
            const tools = this.tools;
            const def = (this.getAttribute('default-tool') as ImageEditorTool | null) ?? (tools.includes('pencil') ? 'pencil' : tools[0] ?? 'pencil');
            this.color = this.getAttribute('default-color') ?? '#ef4444';
            this.lineWidth = Number(this.getAttribute('default-line-width')) || 6;
            this.lastText = { ...this.lastText, font: this.fonts[0]?.id ?? 'sans' };
            this.lastShape = SHAPE_TOOLS.includes(def) ? def : tools.includes('arrow') ? 'arrow' : tools.find(t => SHAPE_TOOLS.includes(t)) ?? 'arrow';
            this.lastPrivacy = tools.find(t => PRIVACY_TOOLS.includes(t)) ?? 'pixelate';
            this.adjustKey = this.adjustKeys[0] ?? 'brightness';
            e.style.color = this.color;
            e.style.width = this.lineWidth;
            this.tool = def;
            this.prevTool = def;
            e.setTool(def);
        }
        const src = this.source ?? '';
        if (src !== this.loadedSrc) { this.loadedSrc = src; this.load(src); }
        this.paint();
    }

    /* ---------- Propiedades ---------- */

    /** La imagen (url, data URI o blob:) */
    get source(): string | null { return this._source ?? this.getAttribute('src'); }
    set source(v: string | null) { this._source = v; if (this.engine) this.update(); }
    /** Herramientas (en orden). Sin stickers no sale el botón de stickers */
    get tools(): ImageEditorTool[] {
        const list = this._tools ?? (this.getAttribute('tools')?.split(',').map(s => s.trim()).filter(Boolean) as ImageEditorTool[] | undefined) ?? IMAGE_EDITOR_TOOLS;
        return this._stickers.length ? list : list.filter(t => t !== 'sticker');
    }
    set tools(v: ImageEditorTool[] | string | null) {
        if (typeof v === 'string') { this._tools = null; setAttr(this, 'tools', v); } else this._tools = v ?? null;
        if (this.engine) this.paint();
    }
    /** Stickers (imágenes) del selector */
    get stickers() { return this._stickers; }
    set stickers(v: ImageEditorSticker[]) { this._stickers = v ?? []; if (this.engine) this.paint(); }
    private get adjustKeys(): ImageEditorAdjustKey[] {
        const a = this.getAttribute('adjust');
        if (a === 'false') return [];
        if (!a || a === 'true' || a === '') return IMAGE_EDITOR_ADJUSTMENTS;
        return a.split(',').map(s => s.trim()) as ImageEditorAdjustKey[];
    }
    private on(attr: string) { return this.getAttribute(attr) !== 'false'; }
    /** El estado del motor (deshacer, selección…) */
    get editorState() { return { ...this.es, tool: this.tool }; }

    /* ---------- Cargar y exportar ---------- */

    private async load(src: string) {
        if (!src) { this.status = 'idle'; this.paint(); return; }
        this.status = 'loading';
        this.paint();
        try {
            const size = await this.engine.load(src);
            if (src !== this.loadedSrc) return;
            this.status = 'ready';
            this.adjustState = {};
            this.paint();
            this.emit('load', size);
        } catch (err: any) {
            if (src !== this.loadedSrc) return;
            this.status = 'error';
            this.paint();
            this.emit('error', { message: String(err?.message ?? err) });
        }
    }

    /** Exporta la imagen editada (a la resolución original, o con su lado mayor a max-size) */
    async save(): Promise<ImageEditorResult> {
        if (!this.engine?.img) throw new Error(tr('No hay imagen', 'No image'));
        const format = this.getAttribute('format') === 'png' ? 'png' : 'jpeg';
        const quality = Number(this.getAttribute('quality')) || 0.9;
        const maxSize = Number(this.getAttribute('max-size')) || undefined;
        const canvas = this.engine.exportCanvas({ format, maxSize });
        const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
        // toDataURL falla con una imagen de otro dominio sin CORS (lienzo "contaminado")
        const dataUri = canvas.toDataURL(mimeType, quality);
        const blob = await new Promise<Blob>((resolve, reject) => {
            if (typeof canvas.toBlob !== 'function') { resolve(dataUriToBlob(dataUri)); return; }
            canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob'))), mimeType, quality);
        });
        return { dataUri, base64: dataUri.split(',')[1] ?? '', mimeType, width: canvas.width, height: canvas.height, blob };
    }

    /* ---------- API ---------- */

    /** Deshace el último cambio */
    undo() { this.engine.undo(); }
    /** Rehace lo deshecho */
    redo() { this.engine.redo(); }
    /** Borra todo lo dibujado (el giro, el recorte y los ajustes se quedan) */
    clear() { this.engine.clear(); }
    /** Gira la imagen 90° a la derecha (o a la izquierda con "left") */
    rotateImage(direction: 'left' | 'right' = 'right') { this.engine.rotate(direction === 'left' ? -1 : 1); }
    /** Elige la herramienta activa (pencil, crop, adjust…) */
    setTool(t: EditorTool) {
        if ((t === 'picker' || t === 'adjust') && this.tool !== 'picker' && this.tool !== 'adjust') this.prevTool = this.tool;
        this.tool = t;
        if (SHAPE_TOOLS.includes(t as ImageEditorTool)) this.lastShape = t as ImageEditorTool;
        if (PRIVACY_TOOLS.includes(t as ImageEditorTool)) this.lastPrivacy = t as ImageEditorTool;
        // Los ajustes no son una herramienta de la foto: mientras, los toques no dibujan
        this.engine.setTool((t === 'adjust' ? 'none' : t) as EngineTool);
        this.closeMenu(false);
        this.paint();
    }
    /** Añade un texto en el centro (seleccionado, para moverlo) */
    addText(text: string, options: ImageEditorTextOptions = {}) { this.addTextAt(text, options); this.setTool('move'); }
    /** Añade un sticker (una imagen) en el centro */
    async addSticker(sticker: ImageEditorSticker) {
        const uri = stickerOf(sticker).uri;
        if (!uri) return;
        try { await this.engine.addSticker({ id: uri, src: uri, px: STICKER_PX }); this.setTool('move'); } catch { /* no se pudo cargar */ }
    }
    /** Cambia los ajustes de la foto (con deshacer) */
    setAdjust(a: ImageEditorAdjust) {
        this.adjustState = { ...a };
        this.engine.adjustBegin(); this.engine.setAdjust(this.adjustState as Record<string, number>); this.engine.adjustEnd();
    }
    deleteSelected() { this.engine.deleteSelected(); }
    resetZoom() { this.engine.resetZoom(); }

    private fontById(id?: string) { return this.fonts.find(f => f.id === id) ?? this.fonts[0]; }
    private textPayload(v: Omit<TextValues, 'text'> & { text: string }) {
        const f = this.fontById(v.font);
        return { text: v.text, color: v.color, bg: v.bg, align: v.align, font: f?.css ?? 'sans-serif', fontId: f?.id, weight: f?.weight ?? 700 };
    }
    private addTextAt(text: string, o: ImageEditorTextOptions & { x?: number; y?: number } = {}) {
        const v = { ...this.lastText, ...o, text } as TextValues;
        this.engine.addText({ ...this.textPayload(v), px: o.size ?? TEXT_PX, x: o.x, y: o.y });
    }

    private onEngineState(s: EngineState) {
        this.es = s;
        // Mientras se arrastra un control manda el control (si no, el valor saltaría hacia atrás)
        if (!this.adjusting) this.adjustState = s.adjust as ImageEditorAdjust;
        this.emit('state-change', { ...s, tool: this.tool });
        this.paint();
    }

    /* ---------- Pintar las barras ---------- */

    private tb(act: string, icon: string, label: string, opts: { pressed?: boolean; disabled?: boolean; cls?: string; menu?: boolean; html?: string } = {}) {
        const pressed = opts.pressed === undefined ? '' : ` aria-pressed="${opts.pressed}"`;
        const menu = opts.menu ? ` data-menu="${act}" aria-haspopup="true" aria-expanded="${this.menuKey === act}"` : '';
        return `<button type="button" class="image-editor-tb ${opts.cls ?? ''}" part="button" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}"${pressed}${menu}${opts.disabled ? ' disabled' : ''}>`
            + `${opts.html ?? svgIcon(icon, 21)}</button>`;
    }

    private paint() {
        if (!this.top) return;
        // Conservar el foco del teclado entre repintados
        const focused = (this.shadowRoot!.activeElement as HTMLElement | null)?.dataset?.act;
        const s = this.es, ready = this.status === 'ready';
        this.top.innerHTML = (this.hasAttribute('cancelable') ? this.tb('cancel', 'x', tr('Cancelar', 'Cancel')) : '<span style="width:38px"></span>')
            + `<div class="image-editor-row">${this.tb('undo', 'undo', tr('Deshacer (Ctrl+Z)', 'Undo (Ctrl+Z)'), { disabled: !s.canUndo })}`
            + this.tb('redo', 'redo', tr('Rehacer (Ctrl+Shift+Z)', 'Redo (Ctrl+Shift+Z)'), { disabled: !s.canRedo })
            + (s.zoom > 1.01 ? this.tb('resetZoom', 'zoom-out', tr('Quitar el zoom (0)', 'Reset zoom (0)')) : '') + '</div>'
            + (this.saving ? '<span style="width:38px;display:inline-flex;justify-content:center"><fs-spinner size="sm" color-scheme="white"></fs-spinner></span>'
                : this.tb('save', 'check', tr('Guardar', 'Save'), { cls: 'image-editor-ok', disabled: !ready }));
        this.bottom.innerHTML = this.bottomHtml();
        this.stage.className = `image-editor-stage image-editor-tool-${this.tool === 'adjust' ? 'none' : this.tool}`;
        this.statusEl.innerHTML = this.status === 'loading' ? '<fs-spinner color-scheme="white"></fs-spinner>'
            : this.status === 'error' ? esc(tr('No se pudo abrir la imagen', 'Could not open the image')) : '';
        const hint = this.tool === 'crop' && !s.hasSelection ? tr('Arrastra sobre la foto para elegir la zona', 'Drag over the photo to choose the area')
            : this.tool === 'picker' ? tr('Toca la foto para tomar un color', 'Tap the photo to pick a color')
                : this.tool === 'fill' ? tr('Toca una zona para rellenarla', 'Tap an area to fill it') : '';
        this.hintEl.textContent = hint;
        this.hintEl.hidden = !hint || !ready;
        if (focused) this.shadowRoot!.querySelector<HTMLElement>(`[data-act="${focused}"]`)?.focus();
    }

    private bottomHtml(): string {
        const s = this.es, tool = this.tool, sel = s.selected;
        if (tool === 'adjust') {
            // Ajustes: filtros, el control del ajuste elegido y la lista de ajustes
            const keys = this.adjustKeys;
            const filters = this.filters.length ? `<div class="image-editor-row image-editor-scroll-row" style="gap:6px">${this.filters.map(f => `<button type="button" class="image-editor-chip" data-act="filter:${esc(f.id)}" aria-pressed="${sameAdjust(this.adjustState, f.adjust)}">${esc(f.label)}</button>`).join('')}</div>` : '';
            const v = this.adjustState[this.adjustKey] ?? 0;
            const slider = keys.length ? `<div class="image-editor-adj"><span class="image-editor-lbl">${esc(name(this.adjustKey))} ${v}</span>`
                + `<input type="range" min="-100" max="100" step="1" value="${v}" data-act="slider" aria-label="${esc(name(this.adjustKey))}"></div>` : '';
            const list = `<div class="image-editor-row"><div class="image-editor-row image-editor-scroll-row" style="flex:1;min-width:0">${keys.map(k => `<button type="button" class="image-editor-chip${this.adjustState[k] ? ' image-editor-dotmark' : ''}" data-act="akey:${k}" aria-pressed="${this.adjustKey === k}">${esc(name(k))}</button>`).join('')}</div>`
                + `<span class="image-editor-sep"></span>${this.tb('resetAdjust', 'reset', tr('Restablecer', 'Reset'), { disabled: sameAdjust(this.adjustState, {}) })}`
                + `${this.tb('closeAdjust', 'check', tr('Listo', 'Done'), { cls: 'image-editor-ok' })}</div>`;
            return filters + slider + list;
        }
        if (tool === 'crop' && s.hasSelection) {
            // Mismo alto que las dos filas: así la imagen no salta al empezar a recortar
            return `<div class="image-editor-row" style="height:84px;gap:16px">${this.tb('cancelCrop', 'x', tr('Cancelar', 'Cancel'))}${this.tb('applyCrop', 'check', tr('Aplicar (Enter)', 'Apply (Enter)'), { cls: 'image-editor-ok' })}</div>`;
        }
        // Fila 1: herramientas, con las formas y las de privacidad agrupadas en un botón con menú
        const tools = this.tools, seen = new Set<string>();
        let row1 = '';
        for (const t of tools) {
            if (SHAPE_TOOLS.includes(t)) {
                if (seen.has('shapes')) continue;
                seen.add('shapes');
                const active = SHAPE_TOOLS.includes(tool as ImageEditorTool);
                row1 += this.tb('shapes', active ? tool : this.lastShape, name('shapes'), { cls: `image-editor-more${active ? ' image-editor-on' : ''}`, menu: true });
            } else if (PRIVACY_TOOLS.includes(t)) {
                if (seen.has('privacy')) continue;
                seen.add('privacy');
                const active = PRIVACY_TOOLS.includes(tool as ImageEditorTool);
                row1 += this.tb('privacy', active ? tool : this.lastPrivacy, name('privacy'), { cls: `image-editor-more${active ? ' image-editor-on' : ''}`, menu: true });
            } else if (t === 'sticker') {
                row1 += this.tb('stickers', 'sticker', name('sticker'), { cls: 'image-editor-more', menu: true });
            } else {
                row1 += this.tb(`tool:${t}`, t, name(t), { pressed: tool === t });
            }
        }
        const isShape = SHAPE_TOOLS.includes(tool as ImageEditorTool);
        const drawsLines = isShape || tool === 'pencil' || tool === 'highlighter' || tool === 'eraser';
        const showColor = sel ? sel.color != null : !['eraser', 'pixelate', 'blur', 'crop', 'picker'].includes(tool);
        const showWidth = sel ? sel.hasWidth : drawsLines;
        const showStyle = sel ? sel.dashable : isShape || tool === 'pencil' || tool === 'fill';
        const shown = sel?.color ?? this.color;
        let row2 = '';
        if (showColor) row2 += this.tb('color', '', tr('Color', 'Color'), { menu: true, html: `<span class="image-editor-swatch" style="background:${esc(shown)}"></span>` });
        if (showWidth) row2 += this.tb('width', '', tr('Grosor', 'Width'), { menu: true, html: `<span class="image-editor-wline" style="height:${Math.min(14, Math.max(2, this.lineWidth / 1.6))}px"></span>` });
        if (showStyle) row2 += this.tb('style', 'style', tr('Estilo', 'Style'), { menu: true });
        if (showColor || showWidth || showStyle) row2 += '<span class="image-editor-sep"></span>';
        if (sel) {
            if (sel.type === 'text') row2 += this.tb('editText', 'edit', tr('Editar el texto', 'Edit text'));
            row2 += this.tb('duplicate', 'copy', tr('Duplicar', 'Duplicate'));
            row2 += this.tb('delete', 'trash', tr('Borrar (Supr)', 'Delete (Del)'), { cls: 'image-editor-danger' });
        } else {
            if (this.adjustKeys.length || this.filters.length) row2 += this.tb('tool:adjust', 'adjust', name('adjust'), { cls: sameAdjust(this.adjustState, {}) ? '' : 'image-editor-on' });
            if (this.on('rotate')) row2 += this.tb('rotate', 'rotate-right', name('rotate'));
            if (this.on('crop')) row2 += this.tb('tool:crop', 'crop', name('crop'), { pressed: tool === 'crop' });
        }
        return `<div class="image-editor-row image-editor-scroll-row">${row1}</div><div class="image-editor-row">${row2}</div>`;
    }

    /* ---------- Menús ---------- */

    private openMenu(key: string, anchor: HTMLElement) {
        if (this.menuKey === key && !this.menu.hidden) { this.closeMenu(true); return; }
        this.menuKey = key;
        const html = this.menuHtml(key);
        if (!html) return;
        this.menu.innerHTML = html;
        this.menu.hidden = false;
        this.menu.setAttribute('role', 'menu');
        this.menu.setAttribute('aria-label', anchor.getAttribute('aria-label') ?? '');
        anchor.setAttribute('aria-expanded', 'true');
        // Encima del botón, sin salirse por los lados
        const r = this.getBoundingClientRect(), b = anchor.getBoundingClientRect();
        const w = this.menu.offsetWidth;
        this.menu.style.left = `${Math.max(8, Math.min(b.left - r.left + b.width / 2 - w / 2, r.width - w - 8))}px`;
        this.menu.style.bottom = `${r.bottom - b.top + 6}px`;
        this.menu.style.top = '';
        this.menu.querySelector<HTMLElement>('button')?.focus();
    }

    private closeMenu(refocus: boolean) {
        if (!this.menu || this.menu.hidden) { this.menuKey = ''; return; }
        const key = this.menuKey;
        this.menu.hidden = true;
        this.menuKey = '';
        const anchor = this.shadowRoot!.querySelector<HTMLElement>(`[data-menu="${key}"]`);
        anchor?.setAttribute('aria-expanded', 'false');
        if (refocus) anchor?.focus();
    }

    private menuHtml(key: string): string {
        const tool = this.tool, sel = this.es.selected;
        const shown = sel?.color ?? this.color;
        if (key === 'shapes') {
            const list = this.tools.filter(t => SHAPE_TOOLS.includes(t));
            return `<div class="image-editor-tools">${list.map(t => this.tb(`tool:${t}`, t, name(t), { pressed: tool === t })).join('')}</div>`;
        }
        if (key === 'privacy') {
            return this.tools.filter(t => PRIVACY_TOOLS.includes(t)).map(t => `<button type="button" class="image-editor-item" data-act="tool:${t}" aria-pressed="${tool === t}">${svgIcon(t, 20)}${esc(name(t))}</button>`).join('');
        }
        if (key === 'stickers') {
            return `<div class="image-editor-stickers">${this._stickers.map((s, i) => {
                const o = stickerOf(s);
                return `<button type="button" class="image-editor-stk" data-act="sticker:${i}" aria-label="${esc(o.label ?? `sticker ${i + 1}`)}"><img alt="" src="${esc(o.thumbnail ?? o.uri)}"></button>`;
            }).join('')}</div>`;
        }
        if (key === 'color') {
            const sw = this.colors.map(c => `<button type="button" class="image-editor-sw" style="background:${esc(c)}" data-act="setColor:${esc(c)}" aria-label="${esc(c)}" aria-pressed="${c === shown}"></button>`).join('');
            const picker = this.on('eyedropper') ? `<button type="button" class="image-editor-item" data-act="tool:picker" style="margin-top:6px">${svgIcon('picker', 18)}${esc(tr('Tomar un color de la foto', 'Pick a color from the photo'))}</button>` : '';
            return `<div class="image-editor-grid">${sw}</div>${picker}`;
        }
        if (key === 'width') {
            return this.lineWidths.map(w => `<button type="button" class="image-editor-wopt" data-act="setWidth:${w}" aria-label="${w} px" aria-pressed="${w === this.lineWidth}"><span style="height:${w}px"></span></button>`).join('');
        }
        if (key === 'style') {
            if (tool === 'fill' && !sel) {
                // Bote: dentro de lo dibujado, o la zona de la foto del mismo color
                return (['drawing', 'image'] as ImageEditorFillMode[]).map(m => `<button type="button" class="image-editor-item" data-act="fillMode:${m}" aria-pressed="${this.shapeStyle.fillMode === m}">`
                    + `${esc(m === 'drawing' ? tr('Rellenar dentro de lo dibujado', 'Fill inside the drawing') : tr('Rellenar la zona del mismo color', 'Fill the area of the same color'))}</button>`).join('');
            }
            const fill = sel ? (sel.fill ?? 'none') : this.shapeStyle.fill, dash = sel ? (sel.dash ?? 'solid') : this.shapeStyle.dash;
            const closed = sel ? sel.closed : CLOSED_TOOLS.includes(tool as ImageEditorTool);
            const border = shown.toLowerCase() === '#ffffff' ? '#9ca3af' : shown;
            const fills = closed ? `<div class="image-editor-opts">${(['none', 'solid', 'soft'] as ImageEditorFill[]).map(f => `<button type="button" class="image-editor-opt" data-act="fill:${f}" aria-pressed="${fill === f}" aria-label="${esc(f === 'none' ? tr('Sin relleno', 'No fill') : f === 'solid' ? tr('Relleno', 'Solid fill') : tr('Relleno suave', 'Soft fill'))}">`
                + `<span style="width:26px;height:20px;border-radius:4px;border:2px solid ${esc(border)};background:${f === 'none' ? 'transparent' : f === 'solid' ? esc(shown) : esc(shown) + '59'}"></span></button>`).join('')}</div>` : '';
            const dashes = `<div class="image-editor-opts">${(['solid', 'dashed', 'dotted'] as ImageEditorDash[]).map(d => `<button type="button" class="image-editor-opt" data-act="dash:${d}" aria-pressed="${dash === d}" aria-label="${esc(d === 'solid' ? tr('Continuo', 'Solid') : d === 'dashed' ? tr('Discontinuo', 'Dashed') : tr('Punteado', 'Dotted'))}">`
                + `<span style="width:30px;border-top:3px ${d} currentColor"></span></button>`).join('')}</div>`;
            return `<div style="display:flex;flex-direction:column;gap:10px">${fills}${dashes}</div>`;
        }
        return '';
    }

    /* ---------- Escribir un texto ---------- */

    private openComposer(c: Composer) {
        this.composer = c;
        this.closeMenu(false);
        this.paintComposer();
        this.composerEl.hidden = false;
        requestAnimationFrame(() => this.composerEl.querySelector('textarea')?.focus());
    }

    private paintComposer() {
        const c = this.composer;
        if (!c) return;
        const v = c.v, font = this.fontById(v.font);
        const textColor = v.bg === 'solid' ? readable(v.color) : v.color;
        const bg = v.bg === 'solid' ? v.color : v.bg === 'soft' ? 'rgba(0,0,0,0.55)' : 'transparent';
        const shadow = v.bg === 'outline' ? `text-shadow:0 0 4px ${readable(v.color)},0 0 2px ${readable(v.color)};` : '';
        const bgLabel = { none: tr('Sin fondo', 'No background'), outline: tr('Con borde', 'Outline'), solid: tr('Caja de color', 'Color box'), soft: tr('Caja oscura', 'Dark box') }[v.bg];
        const alignIcon = v.align === 'left' ? 'alignLeft' : v.align === 'right' ? 'alignRight' : 'alignCenter';
        const area = this.composerEl.querySelector('textarea');
        const value = area ? area.value : v.text;
        this.composerEl.innerHTML = `<div class="image-editor-bar">${this.tb('cmp:cancel', 'x', tr('Cancelar', 'Cancel'))}`
            + `<div class="image-editor-row">${this.tb('cmp:align', alignIcon, tr('Alineación', 'Alignment'))}${this.tb('cmp:bg', 'text', bgLabel, { pressed: v.bg !== 'none' })}</div>`
            + `${this.tb('cmp:done', 'check', tr('Listo', 'Done'), { cls: 'image-editor-ok' })}</div>`
            + `<div class="image-editor-chips">${this.fonts.map(f => `<button type="button" class="image-editor-chip" data-act="cmp:font:${esc(f.id)}" aria-pressed="${f.id === font?.id}" style="font-family:${esc(f.css)};font-weight:${f.weight ?? 700}">${esc(f.label)}</button>`).join('')}</div>`
            + `<div class="image-editor-colors">${this.colors.map(col => `<button type="button" data-act="cmp:color:${esc(col)}" aria-label="${esc(col)}" aria-pressed="${col === v.color}" style="background:${esc(col)}"></button>`).join('')}</div>`
            + `<div class="image-editor-write" style="justify-content:${v.align === 'left' ? 'flex-start' : v.align === 'right' ? 'flex-end' : 'center'}">`
            + `<textarea rows="1" aria-label="${esc(tr('Texto', 'Text'))}" placeholder="${esc(tr('Escribe algo…', 'Type something…'))}" style="color:${esc(textColor)};background:${bg};text-align:${v.align};`
            + `font-family:${esc(font?.css ?? 'sans-serif')};font-weight:${font?.weight ?? 700};${shadow}"></textarea></div>`;
        const ta = this.composerEl.querySelector('textarea')!;
        ta.value = value;
        ta.addEventListener('input', () => { if (this.composer) this.composer.v.text = ta.value; });
        ta.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.composerDone(); }
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.composerCancel(); }
        });
    }

    private composerDone() {
        const c = this.composer;
        this.composer = null;
        this.composerEl.hidden = true;
        if (!c) return;
        const { text, ...rest } = c.v;
        this.lastText = rest;
        if (c.mode === 'edit') this.engine.updateText(c.index, text.trim() ? this.textPayload(c.v) : null);
        else if (text.trim()) this.addTextAt(text, { ...rest, x: c.x, y: c.y });
        this.stage.focus();
    }
    private composerCancel() {
        if (this.composer?.mode === 'edit') this.engine.endEdit();
        this.composer = null;
        this.composerEl.hidden = true;
        this.stage.focus();
    }

    /* ---------- Eventos ---------- */

    private async onClick(e: Event) {
        const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
        if (!btn || (btn as HTMLButtonElement).disabled) return;
        const act = btn.dataset.act!;
        const [cmd, arg, arg2] = act.split(':');
        const eng = this.engine;
        if (btn.dataset.menu) { this.openMenu(act, btn); return; }
        switch (cmd) {
            case 'cancel': this.emit('cancel'); return;
            case 'save': {
                if (this.saving) return;
                this.saving = true; this.paint();
                try { const r = await this.save(); this.emit('save', r); }
                catch (err: any) { this.emit('error', { message: String(err?.message ?? err) }); }
                finally { this.saving = false; this.paint(); }
                return;
            }
            case 'undo': eng.undo(); return;
            case 'redo': eng.redo(); return;
            case 'resetZoom': eng.resetZoom(); return;
            case 'tool':
                if (arg === 'text') { this.setTool('text'); this.openComposer({ mode: 'new', v: { ...this.lastText, text: '' } }); return; }
                if (arg === 'crop' && this.tool === 'crop') { this.setTool(this.initialTool()); return; }
                this.setTool(arg as EditorTool);
                return;
            case 'rotate': eng.rotate(1); return;
            case 'applyCrop': eng.applyCrop(); this.setTool(this.initialTool()); return;
            case 'cancelCrop': eng.cancelCrop(); return;
            case 'editText': eng.editSelected(); return;
            case 'duplicate': eng.duplicate(); return;
            case 'delete': eng.deleteSelected(); return;
            case 'filter': { const f = this.filters.find(x => x.id === arg); if (f) this.setAdjust({ ...f.adjust }); return; }
            case 'akey': this.adjustKey = arg as ImageEditorAdjustKey; this.paint(); return;
            case 'resetAdjust': this.setAdjust({}); return;
            case 'closeAdjust': this.setTool(this.prevTool); return;
            case 'setColor': this.color = arg; eng.setColor(arg); this.closeMenu(true); this.paint(); return;
            case 'setWidth': this.lineWidth = Number(arg); eng.setWidth(Number(arg)); this.closeMenu(true); this.paint(); return;
            case 'fill': this.shapeStyle.fill = arg as ImageEditorFill; eng.setStyle({ fill: arg }); this.closeMenu(true); return;
            case 'dash': this.shapeStyle.dash = arg as ImageEditorDash; eng.setStyle({ dash: arg }); this.closeMenu(true); return;
            case 'fillMode': this.shapeStyle.fillMode = arg as ImageEditorFillMode; eng.setStyle({ fillMode: arg }); this.closeMenu(true); return;
            case 'sticker': this.closeMenu(false); await this.addSticker(this._stickers[Number(arg)]); return;
            case 'cmp': {
                const c = this.composer;
                if (!c) return;
                if (arg === 'cancel') return this.composerCancel();
                if (arg === 'done') return this.composerDone();
                if (arg === 'align') c.v.align = ALIGN_ORDER[(ALIGN_ORDER.indexOf(c.v.align) + 1) % 3];
                if (arg === 'bg') c.v.bg = BG_ORDER[(BG_ORDER.indexOf(c.v.bg) + 1) % 4];
                if (arg === 'font') c.v.font = arg2;
                if (arg === 'color') c.v.color = act.slice('cmp:color:'.length);
                this.paintComposer();
                this.composerEl.querySelector<HTMLElement>(`[data-act="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(act) : act}"]`)?.focus();
                return;
            }
        }
    }

    private initialTool(): EditorTool {
        const tools = this.tools;
        return (this.getAttribute('default-tool') as ImageEditorTool | null) ?? (tools.includes('pencil') ? 'pencil' : tools[0] ?? 'pencil');
    }

    /** El control deslizante de un ajuste: mientras se arrastra, un solo paso de deshacer */
    private onInput(e: Event) {
        const el = e.target as HTMLInputElement;
        if (el.dataset?.act !== 'slider') return;
        if (!this.adjusting) { this.adjusting = true; this.engine.adjustBegin(); }
        const v = Math.round(Number(el.value));
        this.adjustState = { ...this.adjustState, [this.adjustKey]: v };
        this.engine.setAdjust(this.adjustState as Record<string, number>);
        const lbl = el.parentElement?.querySelector('.image-editor-lbl');
        if (lbl) lbl.textContent = `${name(this.adjustKey)} ${v}`;
    }
    private onChange(e: Event) {
        const el = e.target as HTMLInputElement;
        if (el.dataset?.act !== 'slider') return;
        this.adjusting = false;
        this.engine.adjustEnd();
    }

    private onKey(e: KeyboardEvent) {
        if (this.composer) return;
        const target = e.composedPath()[0] as HTMLElement;
        if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
        const eng = this.engine, ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
        const done = () => { e.preventDefault(); e.stopPropagation(); };
        if (ctrl && k === 'z') { done(); if (e.shiftKey) eng.redo(); else eng.undo(); return; }
        if (ctrl && k === 'y') { done(); eng.redo(); return; }
        if (ctrl && k === 'd' && this.es.selected) { done(); eng.duplicate(); return; }
        if (ctrl || e.altKey) return;
        if (e.key === 'Escape') {
            if (!this.menu.hidden) { done(); this.closeMenu(true); return; }
            if (this.tool === 'adjust' || this.tool === 'picker') { done(); this.setTool(this.prevTool); return; }
            if (this.tool === 'crop') { done(); eng.cancelCrop(); this.setTool(this.initialTool()); return; }
            if (this.es.selected) { done(); eng.select(-1); return; }
            if (this.hasAttribute('cancelable')) { done(); this.emit('cancel'); }
            return;
        }
        if (e.key === 'Enter' && this.tool === 'crop' && this.es.hasSelection) { done(); eng.applyCrop(); this.setTool(this.initialTool()); return; }
        // Lo siguiente solo con el foco en la foto (no en un botón)
        if (!target?.classList?.contains('image-editor-stage')) return;
        if ((e.key === 'Delete' || e.key === 'Backspace') && this.es.selected) { done(); eng.deleteSelected(); return; }
        const step = e.shiftKey ? 0.05 : 0.01;
        const arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        if (arrows[e.key] && this.es.selected) { done(); eng.nudgeSelected(...arrows[e.key]); return; }
        if (e.key === '+' || e.key === '=') { done(); eng.zoomBy(1.25); return; }
        if (e.key === '-') { done(); eng.zoomBy(1 / 1.25); return; }
        if (e.key === '0') { done(); eng.resetZoom(); return; }
        // Atajos de herramientas
        const keys: Record<string, EditorTool> = { v: 'move', p: 'pencil', h: 'highlighter', t: 'text', e: 'eraser', c: 'crop', a: 'arrow' };
        const t = keys[k];
        if (t && (t === 'crop' ? this.on('crop') : this.tools.includes(t as ImageEditorTool))) {
            done();
            if (t === 'text') { this.setTool('text'); this.openComposer({ mode: 'new', v: { ...this.lastText, text: '' } }); } else this.setTool(t);
        } else if (k === 'r' && this.on('rotate')) { done(); eng.rotate(e.shiftKey ? -1 : 1); }
    }
}

define('fs-image-editor', FsImageEditor);

function dataUriToBlob(dataUri: string): Blob {
    const [head, b64] = dataUri.split(',');
    const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream';
    const bin = atob(b64 ?? ''), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: mime });
}

/**
 * Abre el editor a pantalla completa. Se resuelve con la imagen editada al guardar, o null si se cancela
 * @example const r = await openImageEditor(foto, { format: 'png' }); if (r) subir(r.blob);
 */
export function openImageEditor(source: string, options: ImageEditorOptions = {}): Promise<ImageEditorResult | null> {
    const el = document.createElement('fs-image-editor') as FsImageEditor;
    el.setAttribute('cancelable', '');
    const set = (attr: string, v: unknown) => { if (v != null) el.setAttribute(attr, String(v)); };
    if (options.tools) el.tools = options.tools;
    if (options.rotate === false) el.setAttribute('rotate', 'false');
    if (options.crop === false) el.setAttribute('crop', 'false');
    if (options.adjust === false) el.setAttribute('adjust', 'false');
    else if (Array.isArray(options.adjust)) el.setAttribute('adjust', options.adjust.join(','));
    if (options.eyedropper === false) el.setAttribute('eyedropper', 'false');
    if (options.snapGuides) el.setAttribute('snap-guides', '');
    set('max-zoom', options.maxZoom);
    set('default-tool', options.defaultTool);
    set('default-color', options.defaultColor);
    set('default-line-width', options.defaultLineWidth);
    set('format', options.format);
    set('quality', options.quality);
    set('max-size', options.maxSize);
    set('background-color', options.backgroundColor);
    if (options.filters) el.filters = options.filters;
    if (options.colors) el.colors = options.colors;
    if (options.lineWidths) el.lineWidths = options.lineWidths;
    if (options.fonts) el.fonts = options.fonts;
    if (options.stickers) el.stickers = options.stickers;
    el.source = source;
    // El editor gestiona Esc (primero sale del recorte, de los ajustes o de la selección)
    const handle = openOverlay<ImageEditorResult>(el, { label: tr('Editor de imágenes', 'Image editor'), background: options.backgroundColor ?? '#111', escape: false });
    el.addEventListener('save', (e) => handle.close((e as CustomEvent<ImageEditorResult>).detail));
    el.addEventListener('cancel', () => handle.close(null));
    return handle.result;
}

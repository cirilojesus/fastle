/**
 * El motor del editor de imágenes.
 * Todo se guarda como elementos (no como píxeles): deshacer no copia el lienzo, girar y recortar no lo estropean y se
 * exporta a la resolución de la imagen original. Coordenadas de los elementos de 0 a 1 sobre la imagen (girada y
 * recortada); grosores y tamaños divididos por sqrt(ancho·alto), para que se vean igual en pantalla y al exportar.
 * Cada elemento puede llevar dx/dy (movido, de 0 a 1), s (escala) y rot (radianes). La vista (zoom vz y
 * desplazamiento vx/vy) solo cambia cómo se ve: los toques se pasan a coordenadas de la imagen.
 * Los gestos llegan con Pointer Events (ratón, dedo o lápiz); dos dedos = zoom de la vista o escalar / girar lo
 * seleccionado. Sin canvas (pruebas en Node) usa un contexto vacío: la lógica (estado, deshacer) sigue funcionando.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

export type EngineTool = 'move' | 'pencil' | 'highlighter' | 'line' | 'arrow' | 'doubleArrow' | 'square' | 'rounded' | 'circle'
    | 'triangle' | 'star' | 'bubble' | 'text' | 'sticker' | 'fill' | 'pixelate' | 'blur' | 'eraser' | 'crop' | 'picker' | 'none';

export type EngineState = {
    canUndo: boolean; canRedo: boolean; hasSelection: boolean; changed: boolean; zoom: number;
    selected: { type: string; color?: string; fill?: string; dash?: string; text?: string; hasWidth: boolean; closed: boolean; dashable: boolean } | null;
    adjust: Record<string, number>;
};

export interface EngineCallbacks {
    state?: (s: EngineState) => void;
    pick?: (color: string) => void;
    newText?: (x: number, y: number) => void;
    editText?: (index: number, op: { text: string; color: string; bg: string; font?: string; align: string }) => void;
}

type Pt = { x: number; y: number };
type Doc = { rot: number; crop: { x: number; y: number; w: number; h: number }; adjust: Record<string, number>; ops: any[] };

const FREE: Record<string, 1> = { pencil: 1, highlighter: 1, eraser: 1 }, LINEAR: Record<string, 1> = { line: 1, arrow: 1, doubleArrow: 1 };
const AREA: Record<string, 1> = { pixelate: 1, blur: 1 }, CLOSED: Record<string, 1> = { square: 1, rounded: 1, circle: 1, triangle: 1, star: 1, bubble: 1 };
const BOXED: Record<string, 1> = { text: 1, sticker: 1 };
const LINE_H = 1.25, HANDLE = 13, FILL_RES = 900;

/** Un contexto 2D que no hace nada (sin canvas): así el motor se puede probar sin navegador */
function noopContext(): any {
    const fn: any = () => proxy;
    const proxy: any = new Proxy(fn, {
        get(_t, k) {
            if (k === 'measureText') return (s: string) => ({ width: String(s).length * 10 });
            if (k === 'getImageData' || k === 'createImageData') return (...a: number[]) => {
                const w = Math.max(1, Math.round(a.length >= 4 ? a[2] : a[0] || 1)), h = Math.max(1, Math.round(a.length >= 4 ? a[3] : a[1] || 1));
                return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
            };
            return fn;
        },
        set: () => true,
        apply: () => proxy,
    });
    return proxy;
}
const ctx2d = (c: HTMLCanvasElement): any => {
    try { return c.getContext('2d') ?? noopContext(); } catch { return noopContext(); }
};

/* ----- Funciones puras (se prueban sin canvas) ----- */

const clone = <T>(s: T): T => JSON.parse(JSON.stringify(s));
const U = (W: number, H: number) => Math.sqrt(W * H);
function hexNum(hex: string) { let h = String(hex).replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; return parseInt(h.slice(0, 6), 16); }
function rgbOf(hex: string): [number, number, number] { const n = hexNum(hex); return isNaN(n) ? [0, 0, 0] : [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgba(hex: string, a: number) { const n = hexNum(hex); return isNaN(n) ? hex : `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
/** Texto legible encima de un color: casi negro o blanco */
export function readable(hex: string) { const c = rgbOf(hex); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 > 0.6 ? '#111111' : '#ffffff'; }
function toHex(r: number, g: number, b: number) { return '#' + [r, g, b].map(v => { const s = Math.round(v).toString(16); return s.length < 2 ? '0' + s : s; }).join(''); }
function neutral(a: Record<string, number>) { for (const k in a) if (a[k] && k !== 'vignette') return false; return true; }

/** Ajustes de la foto, por píxel (exposición, brillo, contraste, saturación, intensidad, calidez, tono, luces, sombras, b/n, sepia) */
export function adjustPixels(d: Uint8ClampedArray | number[], a: Record<string, number>) {
    const ex = Math.pow(2, (a.exposure || 0) / 100 * 1.2), br = (a.brightness || 0) * 0.6, C = (a.contrast || 0) * 1.28, cf = 259 * (C + 255) / (255 * (259 - C));
    const sat = 1 + (a.saturation || 0) / 100, vib = (a.vibrance || 0) / 100, wm = (a.warmth || 0) / 100, tn = (a.tint || 0) / 100;
    const hl = (a.highlights || 0) / 100, sh = (a.shadows || 0) / 100, mono = (a.mono || 0) / 100, sep = (a.sepia || 0) / 100;
    for (let i = 0; i < d.length; i += 4) {
        let r = d[i] * ex + br + 30 * wm + 12 * tn, g = d[i + 1] * ex + br - 24 * tn, b = d[i + 2] * ex + br - 30 * wm + 12 * tn;
        if (hl || sh) {
            // Luces: pesa más en lo claro; sombras: en lo oscuro
            const L = Math.max(0, Math.min(1, (0.299 * r + 0.587 * g + 0.114 * b) / 255)), k = hl * 90 * L * L + sh * 90 * (1 - L) * (1 - L);
            r += k; g += k; b += k;
        }
        if (C) { r = (r - 128) * cf + 128; g = (g - 128) * cf + 128; b = (b - 128) * cf + 128; }
        if (sat !== 1 || vib) {
            const gray = 0.299 * r + 0.587 * g + 0.114 * b;
            let s = sat;
            // Intensidad: satura más lo poco saturado (pieles y cielos no se pasan)
            if (vib) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), cs = mx > 0 ? (mx - mn) / Math.max(mx, 1) : 0; s *= 1 + vib * (1 - Math.min(1, cs)); }
            r = gray + (r - gray) * s; g = gray + (g - gray) * s; b = gray + (b - gray) * s;
        }
        if (mono) { const y = 0.299 * r + 0.587 * g + 0.114 * b; r += (y - r) * mono; g += (y - g) * mono; b += (y - b) * mono; }
        if (sep) {
            const tr = 0.393 * r + 0.769 * g + 0.189 * b, tg = 0.349 * r + 0.686 * g + 0.168 * b, tb = 0.272 * r + 0.534 * g + 0.131 * b;
            r += (tr - r) * sep; g += (tg - g) * sep; b += (tb - b) * sep;
        }
        // Como un Uint8ClampedArray (también con arrays normales)
        d[i] = Math.max(0, Math.min(255, Math.round(r))); d[i + 1] = Math.max(0, Math.min(255, Math.round(g))); d[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
}

/** Relleno por inundación (por líneas: rápido y sin recursión). wall[i] = 1 donde no se puede pasar */
export function flood(wall: Uint8Array, w: number, h: number, sx: number, sy: number): Uint8Array | null {
    if (sx < 0 || sy < 0 || sx >= w || sy >= h || wall[sy * w + sx]) return null;
    const out = new Uint8Array(w * h), stack = [sx, sy];
    while (stack.length) {
        const y = stack.pop()!;
        let x = stack.pop()!, i = y * w + x;
        if (out[i]) continue;
        while (x > 0 && !wall[i - 1] && !out[i - 1]) { x--; i--; }
        let up = false, dn = false;
        for (; x < w && !wall[i] && !out[i]; x++, i++) {
            out[i] = 1;
            if (y > 0) { const u = i - w; if (!wall[u] && !out[u]) { if (!up) { stack.push(x, y - 1); up = true; } } else up = false; }
            if (y < h - 1) { const dd = i + w; if (!wall[dd] && !out[dd]) { if (!dn) { stack.push(x, y + 1); dn = true; } } else dn = false; }
        }
    }
    return out;
}

/** Crece una máscara 1 px por vuelta (only: solo hacia donde only[i] es 1) */
export function grow(mask: Uint8Array, w: number, h: number, times: number, only?: Uint8Array | null): Uint8Array {
    for (let t = 0; t < times; t++) {
        const next = new Uint8Array(mask);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (mask[i] || (only && !only[i])) continue;
            if ((x > 0 && mask[i - 1]) || (x < w - 1 && mask[i + 1]) || (y > 0 && mask[i - w]) || (y < h - 1 && mask[i + w])) next[i] = 1;
        }
        mask = next;
    }
    return mask;
}

function segDist(p: Pt, a: Pt, b: Pt) {
    const ux = b.x - a.x, uy = b.y - a.y, l = ux * ux + uy * uy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * ux + (p.y - a.y) * uy) / l)) : 0;
    return Math.hypot(p.x - a.x - ux * t, p.y - a.y - uy * t);
}

/* ----- El motor ----- */

export class ImageEditorEngine {
    cfg: { tool: EngineTool; color: string; width: number; padding: number; snap: boolean; maxZoom: number };
    cb: EngineCallbacks;
    // Lienzos y contextos
    private base: HTMLCanvasElement; private draw: HTMLCanvasElement; private cropEl: HTMLElement; private box: HTMLElement;
    private bctx: any; private dctx: any; private mctx: any; private tmp: HTMLCanvasElement; private src: HTMLCanvasElement; private sctx: any;
    // Imagen y vista
    img: any = null; private work: any = null; private workKey = '';
    private dpr = 1; dw = 1; dh = 1; ox = 0; oy = 0; vz = 1; vx = 0; vy = 0;
    // Documento, deshacer / rehacer
    st: Doc = { rot: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, adjust: {}, ops: [] };
    undoStack: Doc[] = []; redoStack: Doc[] = [];
    tool: EngineTool; style: { color: string; width: number; fill: string; dash: string; fillMode: string };
    private cur: any = null; sel: { a: Pt; b: Pt } | null = null; selected = -1; editing = -1;
    private gesture: any = null; private guides: { v: boolean; h: boolean } | null = null; private adjPre: Doc | null = null; private adjFrame = false;
    private stickers: Record<string, HTMLImageElement> = {}; private fillCache: Record<string, any> = {}; private fillKeys: string[] = [];
    private pointers = new Map<number, { clientX: number; clientY: number }>();
    private cleanup: (() => void)[] = [];

    constructor(box: HTMLElement, base: HTMLCanvasElement, draw: HTMLCanvasElement, cropEl: HTMLElement,
        cfg: Partial<ImageEditorEngine['cfg']> = {}, cb: EngineCallbacks = {}) {
        this.box = box; this.base = base; this.draw = draw; this.cropEl = cropEl;
        this.cfg = { tool: 'pencil', color: '#ef4444', width: 6, padding: 12, snap: false, maxZoom: 8, ...cfg };
        this.cb = cb;
        this.tool = this.cfg.tool;
        this.style = { color: this.cfg.color, width: this.cfg.width, fill: 'none', dash: 'solid', fillMode: 'drawing' };
        this.bctx = ctx2d(base); this.dctx = ctx2d(draw);
        this.mctx = ctx2d(document.createElement('canvas'));
        this.tmp = document.createElement('canvas');
        this.src = document.createElement('canvas'); this.sctx = ctx2d(this.src);
        this.dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
        const on = (el: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
            el.addEventListener(type, fn, opts);
            this.cleanup.push(() => el.removeEventListener(type, fn, opts));
        };
        on(draw, 'pointerdown', e => this.pointerDown(e));
        on(draw, 'pointermove', e => this.pointerMove(e));
        on(draw, 'pointerup', e => this.pointerUp(e));
        on(draw, 'pointercancel', e => this.pointerCancel(e));
        on(draw, 'wheel', e => this.wheel(e), { passive: false });
        on(draw, 'contextmenu', e => e.preventDefault());
    }

    destroy() { this.cleanup.forEach(f => f()); this.cleanup = []; }

    /** Tamaño de la zona del editor */
    private get W() { return this.box.clientWidth || 600; }
    private get H() { return this.box.clientHeight || 400; }

    private info(op: any) {
        if (!op) return null;
        return {
            type: op.type, color: op.color, fill: op.fill, dash: op.dash, text: op.type === 'text' ? op.text : undefined,
            hasWidth: op.width != null && op.type !== 'eraser', closed: !!CLOSED[op.type], dashable: !!(LINEAR[op.type] || CLOSED[op.type] || op.type === 'pencil'),
        };
    }
    /** El estado para la barra (deshacer, selección, ajustes, zoom) */
    state(): EngineState {
        return {
            canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0, hasSelection: !!this.sel, changed: this.undoStack.length > 0,
            selected: this.selected >= 0 ? this.info(this.st.ops[this.selected]) : null, adjust: { ...this.st.adjust }, zoom: this.vz,
        };
    }
    private emit() { this.cb.state?.(this.state()); }
    private change(fn: () => void) { this.undoStack.push(clone(this.st)); this.redoStack = []; fn(); }

    private rotSize() { const w = this.img.naturalWidth || this.img.width, h = this.img.naturalHeight || this.img.height; return this.st.rot % 2 ? { w: h, h: w } : { w, h }; }
    private cropPx() { const r = this.rotSize(), c = this.st.crop; return { x: c.x * r.w, y: c.y * r.h, w: c.w * r.w, h: c.h * r.h }; }
    private natW() { return this.img.naturalWidth || this.img.width; }
    private natH() { return this.img.naturalHeight || this.img.height; }

    /* ----- Ajustes y viñeta ----- */

    private vignette(ctx: any, W: number, H: number) {
        const v = this.st.adjust.vignette || 0;
        if (!v) return;
        const R = Math.sqrt(W * W + H * H) / 2, g = ctx.createRadialGradient(W / 2, H / 2, R * 0.35, W / 2, H / 2, R), c = v > 0 ? '0,0,0' : '255,255,255';
        g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${Math.abs(v) / 100 * 0.75})`);
        ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    /** La foto con los ajustes, a resolución de trabajo (lado mayor 2000): rápida de rehacer al mover un control */
    private ensureWork() {
        const key = JSON.stringify(this.st.adjust);
        if (key === this.workKey && this.work) return false;
        this.workKey = key;
        if (neutral(this.st.adjust)) { this.work = this.img; return true; }
        const k = Math.min(1, 2000 / Math.max(this.natW(), this.natH())), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(this.natW() * k)); c.height = Math.max(1, Math.round(this.natH() * k));
        const x = ctx2d(c);
        try {
            x.drawImage(this.img, 0, 0, c.width, c.height);
            const data = x.getImageData(0, 0, c.width, c.height); adjustPixels(data.data, this.st.adjust); x.putImageData(data, 0, 0);
        } catch { /* imagen de otro dominio sin CORS: sin ajustes en pantalla */ }
        this.work = c;
        return true;
    }

    /* ----- Imagen ----- */

    /** La imagen girada y recortada, ocupando W x H (source: la original o la de trabajo, con el tamaño que tenga) */
    private drawImageTo(ctx: any, W: number, H: number, source?: any) {
        const r = this.rotSize(), c = this.cropPx();
        ctx.save(); ctx.scale(W / c.w, H / c.h); ctx.translate(-c.x, -c.y);
        if (this.st.rot === 1) { ctx.translate(r.w, 0); ctx.rotate(Math.PI / 2); }
        else if (this.st.rot === 2) { ctx.translate(r.w, r.h); ctx.rotate(Math.PI); }
        else if (this.st.rot === 3) { ctx.translate(0, r.h); ctx.rotate(-Math.PI / 2); }
        try { ctx.drawImage(source || this.img, 0, 0, this.natW(), this.natH()); } catch { /* sin imagen dibujable */ }
        ctx.restore();
    }

    /* ----- Geometría de los elementos ----- */

    private roundRectPath(ctx: any, x: number, y: number, w: number, h: number, r: number) {
        r = Math.max(0, Math.min(r, w / 2, h / 2));
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    private textFont(op: any, px: number) { return `${op.weight || 700} ${px}px ${op.font}`; }
    private textLayout(op: any, W: number, H: number) {
        const px = op.size * U(W, H);
        this.mctx.font = this.textFont(op, px);
        const lines = String(op.text).split('\n'), widths = lines.map(l => this.mctx.measureText(l).width as number);
        const w = Math.max(...widths, px * 0.5), lh = px * LINE_H;
        return { px, lines, widths, w, h: lines.length * lh, lh, pad: op.bg === 'solid' || op.bg === 'soft' ? px * 0.35 : px * 0.12 };
    }
    private lineX(op: any, L: any, i: number, cx: number) { const w = L.widths[i]; return op.align === 'left' ? cx - L.w / 2 : op.align === 'right' ? cx + L.w / 2 - w : cx - w / 2; }
    /** Caja del elemento sin mover / escalar / girar, en px de W x H */
    bbox(op: any, W: number, H: number) {
        if (op.type === 'text') {
            const L = this.textLayout(op, W, H);
            return { x: op.x * W - L.w / 2 - L.pad, y: op.y * H - L.h / 2, w: L.w + L.pad * 2, h: L.h };
        }
        if (op.type === 'sticker') { const sw = op.size * U(W, H), sh = sw * op.aspect; return { x: op.x * W - sw / 2, y: op.y * H - sh / 2, w: sw, h: sh }; }
        if (op.type === 'fill') return { x: op.x * W, y: op.y * H, w: 0, h: 0 };
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const p of op.points || [op.a, op.b]) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
        const pad = AREA[op.type] ? 0 : op.width * U(W, H) / 2;
        return { x: x0 * W - pad, y: y0 * H - pad, w: (x1 - x0) * W + pad * 2, h: (y1 - y0) * H + pad * 2 };
    }
    private center(b: { x: number; y: number; w: number; h: number }) { return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
    private hasTf(op: any) { return op.dx || op.dy || (op.s && op.s !== 1) || op.rot; }
    private applyTf(ctx: any, op: any, W: number, H: number) {
        if (!this.hasTf(op)) return;
        const c = this.center(this.bbox(op, W, H));
        ctx.translate(c.x + (op.dx || 0) * W, c.y + (op.dy || 0) * H);
        if (op.rot) ctx.rotate(op.rot);
        if (op.s && op.s !== 1) ctx.scale(op.s, op.s);
        ctx.translate(-c.x, -c.y);
    }
    /** De la imagen (sin zoom) al sistema del elemento (deshaciendo su movimiento, escala y giro) y al revés */
    private toLocal(op: any, p: Pt) {
        const c = this.center(this.bbox(op, this.dw, this.dh)), x = p.x - c.x - (op.dx || 0) * this.dw, y = p.y - c.y - (op.dy || 0) * this.dh, r = -(op.rot || 0), s = op.s || 1;
        return { x: (x * Math.cos(r) - y * Math.sin(r)) / s + c.x, y: (x * Math.sin(r) + y * Math.cos(r)) / s + c.y };
    }
    private toScreen(op: any, q: Pt) {
        const c = this.center(this.bbox(op, this.dw, this.dh)), s = op.s || 1, r = op.rot || 0, x = (q.x - c.x) * s, y = (q.y - c.y) * s;
        return { x: x * Math.cos(r) - y * Math.sin(r) + c.x + (op.dx || 0) * this.dw, y: x * Math.sin(r) + y * Math.cos(r) + c.y + (op.dy || 0) * this.dh };
    }
    private sp(p: Pt) { return { x: p.x * this.dw, y: p.y * this.dh }; }

    /* ----- Dibujar los elementos ----- */

    /** Trazo a mano suavizado: curvas por los puntos medios */
    private freePath(ctx: any, pts: Pt[], W: number, H: number) {
        ctx.moveTo(pts[0].x * W, pts[0].y * H);
        if (pts.length < 3) { const l = pts[pts.length - 1]; ctx.lineTo(l.x * W + (pts.length === 1 ? 0.01 : 0), l.y * H); return; }
        for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i].x * W, pts[i].y * H, (pts[i].x + pts[i + 1].x) / 2 * W, (pts[i].y + pts[i + 1].y) / 2 * H);
        const e = pts[pts.length - 1]; ctx.lineTo(e.x * W, e.y * H);
    }
    private head(ctx: any, ax: number, ay: number, bx: number, by: number, hl: number) {
        const ang = Math.atan2(by - ay, bx - ax);
        ctx.moveTo(bx - hl * Math.cos(ang - 0.5), by - hl * Math.sin(ang - 0.5)); ctx.lineTo(bx, by);
        ctx.lineTo(bx - hl * Math.cos(ang + 0.5), by - hl * Math.sin(ang + 0.5));
    }
    private shapePath(ctx: any, op: any, W: number, H: number) {
        const ax = op.a.x * W, ay = op.a.y * H, bx = op.b.x * W, by = op.b.y * H, t = op.type;
        const x = Math.min(ax, bx), y = Math.min(ay, by), w = Math.abs(bx - ax), h = Math.abs(by - ay);
        if (LINEAR[t]) { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
        else if (t === 'square') ctx.rect(x, y, w, h);
        else if (t === 'rounded') this.roundRectPath(ctx, x, y, w, h, Math.min(w, h) * 0.2);
        else if (t === 'circle') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        else if (t === 'triangle') { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); }
        else if (t === 'star') {
            for (let i = 0; i < 10; i++) {
                const a = -Math.PI / 2 + i * Math.PI / 5, f = i % 2 ? 0.45 : 1, px = x + w / 2 + Math.cos(a) * w / 2 * f, py = y + h / 2 + Math.sin(a) * h / 2 * f;
                if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
            }
            ctx.closePath();
        } else if (t === 'bubble') {
            // Bocadillo: caja redondeada con el pico abajo a la izquierda
            const bh = h * 0.78, bb = y + bh, r = Math.max(0, Math.min(w / 2, bh / 2, Math.min(w, bh) * 0.25));
            ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, bb, r); ctx.arcTo(x + w, bb, x, bb, r);
            ctx.lineTo(x + w * 0.42, bb); ctx.lineTo(x + w * 0.18, y + h); ctx.lineTo(x + w * 0.26, bb);
            ctx.arcTo(x, bb, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
        }
    }
    private drawShape(ctx: any, op: any, W: number, H: number) {
        const lw = op.width * U(W, H), t = op.type;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = lw;
        if (t === 'eraser') { ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = '#000'; }
        else ctx.strokeStyle = op.color;
        // Marcador fluorescente: translúcido y de punta plana
        if (t === 'highlighter') { ctx.globalAlpha = 0.42; ctx.lineCap = 'square'; }
        if (op.dash === 'dashed') ctx.setLineDash([lw * 3, lw * 2.2]);
        else if (op.dash === 'dotted') ctx.setLineDash([0.001, lw * 2]);
        ctx.beginPath();
        if (op.points) this.freePath(ctx, op.points, W, H); else this.shapePath(ctx, op, W, H);
        if (CLOSED[t] && op.fill && op.fill !== 'none') { ctx.fillStyle = op.fill === 'soft' ? rgba(op.color, 0.35) : op.color; ctx.fill(); }
        ctx.stroke();
        if (t === 'arrow' || t === 'doubleArrow') {
            const hl = lw * 3 + U(W, H) * 0.015, ax = op.a.x * W, ay = op.a.y * H, bx = op.b.x * W, by = op.b.y * H;
            ctx.setLineDash([]); ctx.beginPath(); this.head(ctx, ax, ay, bx, by, hl);
            if (t === 'doubleArrow') this.head(ctx, bx, by, ax, ay, hl);
            ctx.stroke();
        }
    }
    private drawText(ctx: any, op: any, W: number, H: number) {
        const L = this.textLayout(op, W, H), cx = op.x * W, top = op.y * H - L.h / 2;
        let fill = op.color, box: string | null = null;
        ctx.font = this.textFont(op, L.px); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
        if (op.bg === 'solid') { box = op.color; fill = readable(op.color); }
        else if (op.bg === 'soft') box = 'rgba(0,0,0,0.55)';
        if (box) {
            // Las cajas detrás de todas las líneas
            ctx.fillStyle = box;
            L.lines.forEach((ln: string, i: number) => {
                if (!ln) return;
                ctx.beginPath(); this.roundRectPath(ctx, this.lineX(op, L, i, cx) - L.pad, top + i * L.lh, L.widths[i] + L.pad * 2, L.lh, L.px * 0.28); ctx.fill();
            });
        }
        L.lines.forEach((ln: string, i: number) => {
            const x = this.lineX(op, L, i, cx), y = top + i * L.lh + L.lh / 2;
            if (op.bg === 'outline') { ctx.strokeStyle = readable(op.color); ctx.lineWidth = L.px * 0.16; ctx.strokeText(ln, x, y); }
            ctx.fillStyle = fill; ctx.fillText(ln, x, y);
        });
    }
    private drawSticker(ctx: any, op: any, W: number, H: number) {
        const im = this.stickers[op.id];
        if (!im) return;
        const b = this.bbox(op, W, H);
        try { ctx.drawImage(im, b.x, b.y, b.w, b.h); } catch { /* sin imagen */ }
    }
    /** Zona pixelada o desenfocada: sale de la foto (no de lo dibujado) */
    private areaRect(op: any, W: number, H: number) {
        const b = this.bbox(op, W, H), s = op.s || 1, cx = b.x + b.w / 2 + (op.dx || 0) * W, cy = b.y + b.h / 2 + (op.dy || 0) * H;
        const x0 = Math.max(0, cx - b.w * s / 2), y0 = Math.max(0, cy - b.h * s / 2), x1 = Math.min(W, cx + b.w * s / 2), y1 = Math.min(H, cy + b.h * s / 2);
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    private drawArea(ctx: any, op: any, W: number, H: number, source: any) {
        const r = this.areaRect(op, W, H);
        if (r.w < 1 || r.h < 1 || !source) return;
        const cell = Math.max(2, op.block * U(W, H) * (op.type === 'blur' ? 1.6 : 1));
        const cw = Math.max(1, Math.round(r.w / cell)), ch = Math.max(1, Math.round(r.h / cell)), kx = source.width / W, ky = source.height / H;
        this.tmp.width = cw; this.tmp.height = ch;
        const t = ctx2d(this.tmp);
        t.imageSmoothingEnabled = true;
        try { t.drawImage(source, r.x * kx, r.y * ky, r.w * kx, r.h * ky, 0, 0, cw, ch); } catch { return; }
        ctx.save(); ctx.imageSmoothingEnabled = op.type === 'blur';
        ctx.drawImage(this.tmp, 0, 0, cw, ch, r.x, r.y, r.w, r.h);
        ctx.restore();
    }

    /** La máscara de un relleno (bote), a resolución fija: sale igual en pantalla y al exportar */
    private fillMask(op: any, index: number) {
        const key = JSON.stringify([this.st.rot, this.st.crop, op, this.st.ops.slice(0, index)]);
        if (this.fillCache[key] !== undefined) return this.fillCache[key];
        const c = this.cropPx(), k = FILL_RES / Math.max(c.w, c.h), w = Math.max(1, Math.round(c.w * k)), h = Math.max(1, Math.round(c.h * k));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const x = ctx2d(cv);
        for (let j = 0; j < index; j++) { const o = this.st.ops[j]; if (o.type !== 'fill' && !AREA[o.type]) this.drawOp(x, o, w, h, null, j); }
        let result: any = null;
        try {
            const dd = x.getImageData(0, 0, w, h).data, n = w * h, lines = new Uint8Array(n);
            for (let i = 0; i < n; i++) lines[i] = dd[i * 4 + 3] >= 100 ? 1 : 0;
            const wall = grow(lines, w, h, 1);
            const sx = Math.floor(op.x * w), sy = Math.floor(op.y * h);
            if (op.mode === 'image' && sx >= 0 && sy >= 0 && sx < w && sy < h) {
                x.clearRect(0, 0, w, h); this.drawImageTo(x, w, h, this.img);
                const id = x.getImageData(0, 0, w, h).data, si = (sy * w + sx) * 4, tol = (op.tol || 40) * (op.tol || 40) * 3;
                for (let i = 0; i < n; i++) {
                    const dr = id[i * 4] - id[si], dg = id[i * 4 + 1] - id[si + 1], db = id[i * 4 + 2] - id[si + 2];
                    if (dr * dr + dg * dg + db * db > tol) wall[i] = 1;
                }
            }
            let out = flood(wall, w, h, sx, sy);
            if (out) {
                // Que llegue por debajo del borde suavizado de las líneas
                out = grow(out, w, h, 2, op.mode === 'image' ? null : wall);
                const rgb = rgbOf(op.color), im = x.createImageData(w, h), p = im.data;
                for (let i = 0; i < n; i++) if (out[i]) { p[i * 4] = rgb[0]; p[i * 4 + 1] = rgb[1]; p[i * 4 + 2] = rgb[2]; p[i * 4 + 3] = 255; }
                x.clearRect(0, 0, w, h); x.putImageData(im, 0, 0); result = cv;
            }
        } catch { result = null; }
        this.fillCache[key] = result; this.fillKeys.push(key);
        if (this.fillKeys.length > 24) delete this.fillCache[this.fillKeys.shift()!];
        return result;
    }
    private drawFill(ctx: any, op: any, W: number, H: number, index: number) {
        const m = this.fillMask(op, index);
        if (!m) return;
        ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(m, 0, 0, W, H); ctx.restore();
    }
    private drawOp(ctx: any, op: any, W: number, H: number, source: any, index: number) {
        if (AREA[op.type]) return this.drawArea(ctx, op, W, H, source);
        if (op.type === 'fill') return this.drawFill(ctx, op, W, H, index);
        ctx.save(); this.applyTf(ctx, op, W, H);
        if (op.type === 'text') this.drawText(ctx, op, W, H);
        else if (op.type === 'sticker') this.drawSticker(ctx, op, W, H);
        else this.drawShape(ctx, op, W, H);
        ctx.restore();
    }

    /* ----- Pantalla ----- */

    private viewTf(ctx: any) { ctx.setTransform(this.dpr * this.vz, 0, 0, this.dpr * this.vz, (this.ox + this.vx) * this.dpr, (this.oy + this.vy) * this.dpr); }
    /** La foto (con ajustes) a tamaño de pantalla sin zoom: de aquí sacan los píxeles las zonas pixeladas */
    private renderSource() {
        this.src.width = Math.max(1, Math.round(this.dw * this.dpr)); this.src.height = Math.max(1, Math.round(this.dh * this.dpr));
        this.sctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.drawImageTo(this.sctx, this.dw, this.dh, this.work); this.vignette(this.sctx, this.dw, this.dh);
    }
    private renderBase() {
        const b = this.bctx;
        b.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); b.clearRect(0, 0, this.W, this.H);
        this.viewTf(b);
        b.save(); b.beginPath(); b.rect(0, 0, this.dw, this.dh); b.clip();
        this.drawImageTo(b, this.dw, this.dh, this.work); this.vignette(b, this.dw, this.dh);
        b.restore();
    }
    private drawSelection() {
        const op = this.st.ops[this.selected];
        if (!op || this.selected === this.editing) return;
        const d = this.dctx, b = this.bbox(op, this.dw, this.dh), m = 6 / this.vz, u = 1 / this.vz;
        const cs = [[b.x - m, b.y - m], [b.x + b.w + m, b.y - m], [b.x + b.w + m, b.y + b.h + m], [b.x - m, b.y + b.h + m]].map(q => this.toScreen(op, { x: q[0], y: q[1] }));
        d.save();
        d.beginPath(); cs.forEach((c, i) => { if (i) d.lineTo(c.x, c.y); else d.moveTo(c.x, c.y); }); d.closePath();
        d.strokeStyle = 'rgba(0,0,0,0.45)'; d.lineWidth = 3 * u; d.stroke();
        d.setLineDash([6 * u, 4 * u]); d.strokeStyle = '#ffffff'; d.lineWidth = 1.5 * u; d.stroke(); d.setLineDash([]);
        // Tirador de escalar y girar, en la esquina de abajo a la derecha
        const h = cs[2];
        d.beginPath(); d.arc(h.x, h.y, HANDLE * u, 0, Math.PI * 2); d.fillStyle = '#ffffff'; d.fill();
        d.strokeStyle = 'rgba(0,0,0,0.3)'; d.lineWidth = u; d.stroke();
        d.beginPath(); d.arc(h.x, h.y, 6 * u, -Math.PI * 0.85, Math.PI * 0.55); d.strokeStyle = '#111111'; d.lineWidth = 1.8 * u; d.stroke();
        d.restore();
    }
    render() {
        if (!this.img) return;
        const d = this.dctx;
        d.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); d.clearRect(0, 0, this.W, this.H);
        this.viewTf(d);
        d.save(); d.beginPath(); d.rect(0, 0, this.dw, this.dh); d.clip();
        this.st.ops.forEach((op, i) => { if (i !== this.editing) this.drawOp(d, op, this.dw, this.dh, this.src, i); });
        if (this.cur) this.drawOp(d, this.cur, this.dw, this.dh, this.src, this.st.ops.length);
        d.restore();
        if (this.guides && (this.guides.v || this.guides.h)) {
            d.save(); d.strokeStyle = '#ec4899'; d.lineWidth = 1 / this.vz; d.beginPath();
            if (this.guides.v) { d.moveTo(this.dw / 2, 0); d.lineTo(this.dw / 2, this.dh); }
            if (this.guides.h) { d.moveTo(0, this.dh / 2); d.lineTo(this.dw, this.dh / 2); }
            d.stroke(); d.restore();
        }
        this.drawSelection();
    }
    /** Con zoom, la foto ocupa toda la vista que pueda (sin huecos si es más grande; centrada si cabe) */
    private clampAxis(v: number, size: number, view: number, off: number) { return size >= view ? Math.min(-off, Math.max(view - size - off, v)) : (view - size) / 2 - off; }
    private clampView() {
        this.vz = Math.max(1, Math.min(this.cfg.maxZoom || 8, this.vz));
        if (this.vz <= 1.001) { this.vz = 1; this.vx = 0; this.vy = 0; return; }
        this.vx = this.clampAxis(this.vx, this.dw * this.vz, this.W, this.ox); this.vy = this.clampAxis(this.vy, this.dh * this.vz, this.H, this.oy);
    }
    /** Encaja la imagen (girada y recortada) en la vista; los lienzos ocupan toda la vista */
    layout() {
        if (!this.img) return;
        this.dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
        const c = this.cropPx(), pad = this.cfg.padding, W = this.W, H = this.H;
        const k = Math.min((W - pad * 2) / c.w, (H - pad * 2) / c.h);
        this.dw = Math.max(1, Math.round(c.w * k)); this.dh = Math.max(1, Math.round(c.h * k));
        this.ox = Math.round((W - this.dw) / 2); this.oy = Math.round((H - this.dh) / 2);
        for (const cv of [this.base, this.draw]) { cv.width = Math.round(W * this.dpr); cv.height = Math.round(H * this.dpr); cv.style.width = `${W}px`; cv.style.height = `${H}px`; }
        this.ensureWork(); this.clampView(); this.renderSource(); this.renderBase(); this.render(); this.showSel();
    }
    /** La foto cambió (ajustes): se rehace lo que sale de ella */
    private refreshImage() { if (this.ensureWork()) { this.renderSource(); this.renderBase(); this.render(); } }

    /* ----- Recorte ----- */

    private selRect() {
        if (!this.sel) return null;
        const { a, b } = this.sel;
        return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
    }
    private showSel() {
        const r = this.selRect(), el = this.cropEl;
        if (!r) { el.style.display = 'none'; return; }
        el.style.display = 'block';
        el.style.left = `${this.ox + this.vx + r.x * this.dw * this.vz}px`; el.style.top = `${this.oy + this.vy + r.y * this.dh * this.vz}px`;
        el.style.width = `${r.w * this.dw * this.vz}px`; el.style.height = `${r.h * this.dh * this.vz}px`;
    }
    /** Marca la zona de recorte (de 0 a 1 sobre la imagen actual) sin arrastrar: para el teclado o para pruebas */
    setCropRect(r: { x: number; y: number; w: number; h: number } | null) {
        this.sel = r ? { a: { x: r.x, y: r.y }, b: { x: r.x + r.w, y: r.y + r.h } } : null;
        this.showSel(); this.emit();
    }
    applyCrop() {
        const r = this.selRect(); if (!r || r.w < 0.02 || r.h < 0.02) return;
        const remap = (p: Pt) => ({ x: (p.x - r.x) / r.w, y: (p.y - r.y) / r.h });
        this.change(() => {
            const k = Math.sqrt(r.w * r.h);
            for (const op of this.st.ops) {
                if (op.points) op.points = op.points.map(remap);
                if (op.a) { op.a = remap(op.a); op.b = remap(op.b); }
                if (op.x != null) { const q = remap({ x: op.x, y: op.y }); op.x = q.x; op.y = q.y; }
                if (op.size != null) op.size /= k;
                if (op.width != null) op.width /= k;
                if (op.block != null) op.block /= k;
                if (op.dx) op.dx /= r.w;
                if (op.dy) op.dy /= r.h;
            }
            const c = this.st.crop;
            this.st.crop = { x: c.x + r.x * c.w, y: c.y + r.y * c.h, w: r.w * c.w, h: r.h * c.h };
        });
        this.sel = null; this.selected = -1; this.vz = 1; this.layout(); this.emit();
    }
    cancelCrop() { this.sel = null; this.showSel(); this.emit(); }

    /* ----- Girar la foto (90º; dir 1 = derecha) ----- */

    rotate(dir: number) {
        if (!this.img) return;
        const rotP = (p: Pt) => ({ x: 1 - p.y, y: p.x });
        this.change(() => {
            const times = dir < 0 ? 3 : 1;
            for (let t = 0; t < times; t++) {
                for (const op of this.st.ops) {
                    if (op.points) op.points = op.points.map(rotP);
                    if (op.a) { op.a = rotP(op.a); op.b = rotP(op.b); }
                    if (op.x != null) { const q = rotP({ x: op.x, y: op.y }); op.x = q.x; op.y = q.y; }
                    // Textos y stickers no son puntos: hay que girar también su contenido
                    if (BOXED[op.type]) op.rot = (op.rot || 0) + Math.PI / 2;
                    if (op.dx || op.dy) { const dx = op.dx || 0; op.dx = -(op.dy || 0); op.dy = dx; }
                }
                const c = this.st.crop;
                this.st.crop = { x: 1 - (c.y + c.h), y: c.x, w: c.h, h: c.w };
                this.st.rot = (this.st.rot + 1) % 4;
            }
        });
        this.sel = null; this.selected = -1; this.vz = 1; this.layout(); this.emit();
    }

    /* ----- Seleccionar y transformar ----- */

    private hitTest(p: Pt, onlyText: boolean) {
        for (let i = this.st.ops.length - 1; i >= 0; i--) {
            const op = this.st.ops[i];
            if (op.type === 'eraser' || op.type === 'fill' || (onlyText && op.type !== 'text')) continue;
            const q = this.toLocal(op, p), b = this.bbox(op, this.dw, this.dh), tol = 10 / this.vz / (op.s || 1);
            if (q.x < b.x - tol || q.x > b.x + b.w + tol || q.y < b.y - tol || q.y > b.y + b.h + tol) continue;
            // Los trazos y las líneas solo si se toca cerca del trazo (no todo su rectángulo)
            if (op.points || LINEAR[op.type]) {
                const pts = op.points || [op.a, op.b], lim = op.width * U(this.dw, this.dh) / 2 + tol;
                let near = false;
                for (let j = 0; j < pts.length && !near; j++) near = segDist(q, this.sp(pts[j]), this.sp(pts[Math.min(j + 1, pts.length - 1)])) <= lim;
                if (!near) continue;
            }
            return i;
        }
        return -1;
    }
    private handlePos(op: any) { const b = this.bbox(op, this.dw, this.dh), m = 6 / this.vz; return this.toScreen(op, { x: b.x + b.w + m, y: b.y + b.h + m }); }
    private opCenter(op: any) { const c = this.center(this.bbox(op, this.dw, this.dh)); return { x: c.x + (op.dx || 0) * this.dw, y: c.y + (op.dy || 0) * this.dh }; }
    private startGesture(type: string, p: Pt, pre?: Doc | null) {
        const op = this.st.ops[this.selected];
        this.gesture = { type, p0: p, t0: Date.now(), moved: false, pre: pre || clone(this.st), dx: op.dx || 0, dy: op.dy || 0, s: op.s || 1, rot: op.rot || 0 };
        if (type === 'handle') { this.gesture.c = this.opCenter(op); this.gesture.v0 = { x: p.x - this.gesture.c.x, y: p.y - this.gesture.c.y }; }
    }
    private setScaleRot(op: any, s: number, rot: number) { op.s = Math.max(0.1, Math.min(20, s)); if (!AREA[op.type]) op.rot = rot; }
    /** Mover (con imán al centro de la foto y su guía, si se pidió) */
    private moveOp(op: any, dx: number, dy: number) {
        const c = this.center(this.bbox(op, this.dw, this.dh)), lim = 7 / this.vz;
        this.guides = { v: false, h: false };
        if (this.cfg.snap && Math.abs(c.x + dx * this.dw - this.dw / 2) < lim) { dx = (this.dw / 2 - c.x) / this.dw; this.guides.v = true; }
        if (this.cfg.snap && Math.abs(c.y + dy * this.dh - this.dh / 2) < lim) { dy = (this.dh / 2 - c.y) / this.dh; this.guides.h = true; }
        op.dx = dx; op.dy = dy;
    }
    /** Mueve lo seleccionado (en fracción de la imagen): para las flechas del teclado */
    nudgeSelected(dx: number, dy: number) {
        const op = this.st.ops[this.selected];
        if (!op) return;
        this.change(() => { op.dx = (op.dx || 0) + dx; op.dy = (op.dy || 0) + dy; });
        this.render(); this.emit();
    }
    private commit(g: any) { if (g && g.moved && g.pre) { this.undoStack.push(g.pre); this.redoStack = []; } }
    private selecting() { return this.tool === 'move' || this.tool === 'text'; }

    /** Cuentagotas: el color de la foto (con lo dibujado encima), promedio de 5x5 */
    private pickAt(t: { clientX: number; clientY: number }) {
        const x = Math.round(t.clientX * this.dpr) - 2, y = Math.round(t.clientY * this.dpr) - 2;
        try {
            const a = this.bctx.getImageData(x, y, 5, 5).data, b = this.dctx.getImageData(x, y, 5, 5).data;
            let r = 0, g = 0, bl = 0, n = 0;
            for (let i = 0; i < a.length; i += 4) {
                const al = b[i + 3] / 255;
                r += b[i] * al + a[i] * (1 - al); g += b[i + 1] * al + a[i + 1] * (1 - al); bl += b[i + 2] * al + a[i + 2] * (1 - al); n++;
            }
            this.cb.pick?.(toHex(r / n, g / n, bl / n));
        } catch { /* imagen de otro dominio: no se pueden leer sus píxeles */ }
    }

    /* ----- Toques (Pointer Events) ----- */

    private local(e: { clientX: number; clientY: number }) {
        const r = this.box.getBoundingClientRect();
        return { clientX: e.clientX - r.left, clientY: e.clientY - r.top };
    }
    private touches() { return [...this.pointers.values()]; }
    private rel(t: { clientX: number; clientY: number }) { return { x: (t.clientX - this.ox - this.vx) / this.vz, y: (t.clientY - this.oy - this.vy) / this.vz }; }
    private norm(p: Pt) { return { x: Math.min(1, Math.max(0, p.x / this.dw)), y: Math.min(1, Math.max(0, p.y / this.dh)) }; }
    private pinchInfo(ts: { clientX: number; clientY: number }[], screen?: boolean) {
        const t0 = ts[0], t1 = ts[1];
        const A = screen ? { x: t0.clientX, y: t0.clientY } : this.rel(t0), B = screen ? { x: t1.clientX, y: t1.clientY } : this.rel(t1);
        return { d: Math.max(1, Math.hypot(B.x - A.x, B.y - A.y)), a: Math.atan2(B.y - A.y, B.x - A.x), m: { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 } };
    }

    private pointerDown(e: PointerEvent) {
        if (!this.img || (e.pointerType === 'mouse' && e.button !== 0)) return;
        e.preventDefault();
        try { this.draw.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
        this.pointers.set(e.pointerId, this.local(e));
        this.onStart(this.touches());
    }
    private pointerMove(e: PointerEvent) {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.set(e.pointerId, this.local(e));
        this.onMove(this.touches());
    }
    private pointerUp(e: PointerEvent) {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.delete(e.pointerId);
        this.onEnd(this.touches());
    }
    private pointerCancel(e: PointerEvent) {
        this.pointers.delete(e.pointerId);
        this.cur = null;
        if (this.gesture) { this.commit(this.gesture); this.gesture = null; this.guides = null; }
        this.render(); this.emit();
    }
    /** Rueda: zoom de la vista hacia el puntero (como el pellizco) */
    private wheel(e: WheelEvent) {
        if (!this.img) return;
        e.preventDefault();
        const t = this.local(e), z0 = this.vz, z = Math.max(1, Math.min(this.cfg.maxZoom || 8, z0 * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025))));
        const cx = (t.clientX - this.ox - this.vx) / z0, cy = (t.clientY - this.oy - this.vy) / z0;
        this.vz = z; this.vx = t.clientX - this.ox - cx * z; this.vy = t.clientY - this.oy - cy * z; this.clampView();
        this.renderBase(); this.render(); this.showSel(); this.emit();
    }
    /** Zoom de la vista desde el centro (botones o teclado) */
    zoomBy(k: number) {
        if (!this.img) return;
        const z0 = this.vz, z = Math.max(1, Math.min(this.cfg.maxZoom || 8, z0 * k)), mx = this.W / 2, my = this.H / 2;
        const cx = (mx - this.ox - this.vx) / z0, cy = (my - this.oy - this.vy) / z0;
        this.vz = z; this.vx = mx - this.ox - cx * z; this.vy = my - this.oy - cy * z; this.clampView();
        this.renderBase(); this.render(); this.showSel(); this.emit();
    }

    private onStart(ts: { clientX: number; clientY: number }[]) {
        if (ts.length === 2) {
            this.cur = null;
            if (this.tool === 'crop') { this.sel = null; this.showSel(); }
            if (this.selected >= 0 && this.selecting()) {
                // Dos dedos sobre lo seleccionado: escalar, girar y mover a la vez
                const pre = this.gesture && this.gesture.pre ? this.gesture.pre : null, pi = this.pinchInfo(ts);
                this.startGesture('pinch', pi.m, pre);
                this.gesture.d0 = pi.d; this.gesture.a0 = pi.a; this.gesture.m0 = pi.m;
            } else {
                // Dos dedos sin selección: zoom de la vista (y moverla)
                const ps = this.pinchInfo(ts, true);
                this.gesture = { type: 'view', d0: ps.d, m0: ps.m, z0: this.vz, vx0: this.vx, vy0: this.vy };
            }
            this.render(); return;
        }
        if (ts.length !== 1) return;
        const p = this.rel(ts[0]), tool = this.tool;
        if (tool === 'picker') { this.pickAt(ts[0]); return; }
        if (tool === 'crop') { const n = this.norm(p); this.sel = { a: n, b: n }; this.showSel(); return; }
        if (tool === 'fill') { this.gesture = { type: 'fillTap', p0: p, t0: Date.now() }; return; }
        if (this.selecting()) {
            const op = this.st.ops[this.selected];
            if (op) { const hp = this.handlePos(op); if (Math.hypot(p.x - hp.x, p.y - hp.y) <= (HANDLE + 8) / this.vz) { this.startGesture('handle', p); return; } }
            const hit = this.hitTest(p, tool === 'text'), was = hit >= 0 && hit === this.selected;
            if (hit >= 0) { this.selected = hit; this.startGesture('drag', p); this.gesture.was = was; }
            else { this.selected = -1; this.gesture = { type: 'tap', p0: p, t0: Date.now(), s0: { x: ts[0].clientX, y: ts[0].clientY }, vx0: this.vx, vy0: this.vy }; }
            this.emit(); this.render(); return;
        }
        if (!FREE[tool] && !LINEAR[tool] && !CLOSED[tool] && !AREA[tool]) {
            // Sin herramienta de dibujo (p. ej. con los ajustes abiertos): con zoom, arrastrar mueve la vista
            if (this.vz > 1) this.gesture = { type: 'pan', s0: { x: ts[0].clientX, y: ts[0].clientY }, vx0: this.vx, vy0: this.vy };
            return;
        }
        const np = this.norm(p), w = (tool === 'highlighter' ? this.style.width * 2.5 : this.style.width) / this.vz / U(this.dw, this.dh);
        if (AREA[tool]) this.cur = { type: tool, a: np, b: np, block: 14 / this.vz / U(this.dw, this.dh) };
        else if (FREE[tool]) this.cur = { type: tool, color: this.style.color, width: w, dash: tool === 'pencil' ? this.style.dash : 'solid', points: [np] };
        else this.cur = { type: tool, color: this.style.color, width: w, fill: CLOSED[tool] ? this.style.fill : 'none', dash: this.style.dash, a: np, b: np };
        this.render();
    }

    private onMove(ts: { clientX: number; clientY: number }[]) {
        if (!this.img || !ts.length) return;
        const g = this.gesture;
        if (g && g.type === 'view') {
            if (ts.length < 2) return;
            // El punto de la foto que había entre los dedos se queda entre los dedos
            const ps = this.pinchInfo(ts, true), z = Math.max(1, Math.min(this.cfg.maxZoom || 8, g.z0 * ps.d / g.d0));
            const cx = (g.m0.x - this.ox - g.vx0) / g.z0, cy = (g.m0.y - this.oy - g.vy0) / g.z0;
            this.vz = z; this.vx = ps.m.x - this.ox - cx * z; this.vy = ps.m.y - this.oy - cy * z; this.clampView();
            this.renderBase(); this.render(); this.showSel(); return;
        }
        if (g && g.type === 'pan') {
            this.vx = g.vx0 + ts[0].clientX - g.s0.x; this.vy = g.vy0 + ts[0].clientY - g.s0.y; this.clampView();
            this.renderBase(); this.render(); this.showSel(); return;
        }
        const p = this.rel(ts[0]);
        if (this.tool === 'crop') { if (this.sel) { this.sel.b = this.norm(p); this.showSel(); } return; }
        if (g) {
            if (g.type === 'tap' || g.type === 'fillTap') {
                // Con zoom, arrastrar en un hueco (herramienta mover) mueve la vista
                if (g.type === 'tap' && this.tool === 'move' && this.vz > 1) {
                    this.vx = g.vx0 + ts[0].clientX - g.s0.x; this.vy = g.vy0 + ts[0].clientY - g.s0.y; this.clampView();
                    this.renderBase(); this.render(); return;
                }
                if (Math.abs(p.x - g.p0.x) + Math.abs(p.y - g.p0.y) > 10 / this.vz) this.gesture = null;
                return;
            }
            const op = this.st.ops[this.selected];
            if (!op) return;
            if (g.type === 'pinch' && ts.length >= 2) {
                const pi = this.pinchInfo(ts);
                this.setScaleRot(op, g.s * pi.d / g.d0, g.rot + pi.a - g.a0);
                this.moveOp(op, g.dx + (pi.m.x - g.m0.x) / this.dw, g.dy + (pi.m.y - g.m0.y) / this.dh);
                g.moved = true;
            } else if (g.type === 'drag' && ts.length === 1) {
                if (!g.moved && Math.abs(p.x - g.p0.x) + Math.abs(p.y - g.p0.y) < 6 / this.vz) return;
                g.moved = true;
                this.moveOp(op, g.dx + (p.x - g.p0.x) / this.dw, g.dy + (p.y - g.p0.y) / this.dh);
            } else if (g.type === 'handle') {
                const v = { x: p.x - g.c.x, y: p.y - g.c.y }, l0 = Math.max(1, Math.hypot(g.v0.x, g.v0.y));
                this.setScaleRot(op, g.s * Math.hypot(v.x, v.y) / l0, g.rot + Math.atan2(v.y, v.x) - Math.atan2(g.v0.y, g.v0.x));
                g.moved = true;
            }
            this.render(); return;
        }
        if (!this.cur) return;
        const np = this.norm(p);
        if (this.cur.points) {
            const last = this.cur.points[this.cur.points.length - 1];
            if ((Math.abs(last.x - np.x) * this.dw + Math.abs(last.y - np.y) * this.dh) * this.vz < 1.5) return; // puntos casi iguales: fuera
            this.cur.points.push(np);
        } else this.cur.b = np;
        this.render();
    }

    /** Ramer-Douglas-Peucker: quita los puntos que no cambian la forma del trazo */
    private simplify(pts: Pt[], tol: number) {
        if (pts.length < 3) return pts;
        const keep: boolean[] = []; keep[0] = keep[pts.length - 1] = true;
        const stack: [number, number][] = [[0, pts.length - 1]];
        while (stack.length) {
            const [a, b] = stack.pop()!;
            let best = 0, idx = -1;
            for (let i = a + 1; i < b; i++) { const d = segDist(this.sp(pts[i]), this.sp(pts[a]), this.sp(pts[b])); if (d > best) { best = d; idx = i; } }
            if (best > tol) { keep[idx] = true; stack.push([a, idx], [idx, b]); }
        }
        return pts.filter((_, i) => keep[i]);
    }

    private onEnd(ts: { clientX: number; clientY: number }[]) {
        if (!this.img) return;
        const g = this.gesture;
        if (g && g.type === 'view') { if (ts.length < 2) { this.gesture = null; this.emit(); } return; }
        if (g && g.type === 'pan') { this.gesture = null; this.emit(); return; }
        if (this.tool === 'crop') { const r = this.selRect(); if (r && (r.w < 0.02 || r.h < 0.02)) this.sel = null; this.showSel(); this.emit(); return; }
        if (g) {
            if (g.type === 'pinch' && ts.length === 1) { this.commit(g); this.gesture = null; this.guides = null; this.render(); this.emit(); return; }
            if (ts.length) return;
            const op = this.st.ops[this.selected];
            this.gesture = null; this.guides = null;
            if (g.type === 'fillTap') {
                // Bote: un toque dentro de la foto rellena esa zona
                if (g.p0.x >= 0 && g.p0.y >= 0 && g.p0.x <= this.dw && g.p0.y <= this.dh) {
                    const q = this.norm(g.p0);
                    this.change(() => { this.st.ops.push({ type: 'fill', x: q.x, y: q.y, color: this.style.color, mode: this.style.fillMode }); });
                }
            } else if (g.type === 'tap') {
                // Texto: un toque en un hueco escribe uno nuevo ahí
                if (this.tool === 'text' && Date.now() - g.t0 < 400) { const q = this.norm(g.p0); this.cb.newText?.(q.x, q.y); }
            } else if (g.type === 'drag' && !g.moved && op && op.type === 'text' && (g.was || this.tool === 'text')) {
                // Un toque en un texto (ya seleccionado, o con la herramienta de texto): editarlo
                this.editSelected();
            }
            this.commit(g); this.render(); this.emit(); return;
        }
        if (!this.cur || ts.length) return;
        const item = this.cur; this.cur = null;
        if (item.points) item.points = this.simplify(item.points, 0.75 / this.vz);
        const lim = (AREA[item.type] ? 8 : 3) / this.vz;
        const small = item.a && Math.abs(item.a.x - item.b.x) * this.dw < lim && Math.abs(item.a.y - item.b.y) * this.dh < lim;
        if (!small) this.change(() => { this.st.ops.push(item); });
        this.render(); this.emit();
    }

    /** Añade un elemento ya hecho (con deshacer). Para dibujar desde código o en pruebas */
    addOp(op: any) { this.change(() => { this.st.ops.push(clone(op)); }); this.render(); this.emit(); }

    /* ----- Lo que usa el componente ----- */

    /** Carga una imagen (url, data URI, blob: o un <img> / <canvas> ya cargado) */
    load(source: string | HTMLImageElement | HTMLCanvasElement | { naturalWidth: number; naturalHeight: number }): Promise<{ width: number; height: number }> {
        const start = (img: any) => {
            this.img = img; this.work = null; this.workKey = '';
            this.st = { rot: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, adjust: {}, ops: [] }; this.undoStack = []; this.redoStack = [];
            this.sel = null; this.selected = -1; this.editing = -1; this.vz = 1; this.vx = 0; this.vy = 0; this.fillCache = {}; this.fillKeys = [];
            this.layout(); this.emit();
            return { width: this.natW(), height: this.natH() };
        };
        if (typeof source !== 'string') return Promise.resolve(start(source));
        return new Promise((resolve, reject) => {
            const tryLoad = (cors: boolean) => {
                const next = new Image();
                // Con CORS: así se puede exportar una imagen de otro dominio (si el servidor lo permite)
                if (cors && /^https?:/i.test(source) && !source.startsWith(location.origin)) next.crossOrigin = 'anonymous';
                next.onload = () => resolve(start(next));
                next.onerror = () => (cors && next.crossOrigin ? tryLoad(false) : reject(new Error('No se pudo abrir la imagen')));
                next.src = source;
            };
            tryLoad(true);
        });
    }
    setTool(t: EngineTool) {
        this.tool = t;
        if (t !== 'crop') { this.sel = null; this.showSel(); }
        if (!this.selecting()) this.selected = -1;
        this.render(); this.emit();
    }
    /** Con algo seleccionado, el color / grosor / estilo se aplica a eso (además de quedar para lo siguiente) */
    private toSelected(fn: (op: any) => void) {
        const op = this.st.ops[this.selected];
        if (!op || !this.selecting()) return;
        this.change(() => fn(op)); this.render(); this.emit();
    }
    setColor(c: string) { this.style.color = c; this.toSelected(op => { if (op.color != null) op.color = c; }); }
    setWidth(w: number) {
        this.style.width = w;
        this.toSelected(op => { if (op.width != null && op.type !== 'eraser') op.width = (op.type === 'highlighter' ? w * 2.5 : w) / U(this.dw, this.dh) / (op.s || 1); });
    }
    setStyle(o: { fill?: string; dash?: string; fillMode?: string }) {
        if (o.fill) this.style.fill = o.fill;
        if (o.dash) this.style.dash = o.dash;
        if (o.fillMode) this.style.fillMode = o.fillMode;
        this.toSelected(op => { if (o.fill && CLOSED[op.type]) op.fill = o.fill; if (o.dash && op.dash != null && op.type !== 'highlighter') op.dash = o.dash; });
    }
    /** Dónde poner lo nuevo si no se dice: el centro de lo que se ve (con zoom, no el de la foto) */
    private viewCenter() {
        return { x: Math.min(1, Math.max(0, (this.W / 2 - this.ox - this.vx) / this.vz / this.dw)), y: Math.min(1, Math.max(0, (this.H / 2 - this.oy - this.vy) / this.vz / this.dh)) };
    }
    addText(o: { text: string; color?: string; bg?: string; font: string; fontId?: string; weight?: number; align?: string; px?: number; x?: number; y?: number }) {
        if (!this.img || !o || !o.text) return;
        const c = this.viewCenter();
        const op = {
            type: 'text', text: o.text, color: o.color || this.style.color, bg: o.bg || 'none', font: o.font, fontId: o.fontId, weight: o.weight || 700, align: o.align || 'center',
            size: (o.px || 30) / this.vz / U(this.dw, this.dh), x: o.x == null ? c.x : o.x, y: o.y == null ? c.y : o.y, dx: 0, dy: 0, s: 1, rot: 0,
        };
        this.change(() => { this.st.ops.push(op); });
        this.selected = this.st.ops.length - 1; this.render(); this.emit();
    }
    /** Stickers: la imagen se guarda aparte (en el estado solo va su id: deshacer no copia imágenes) */
    addSticker(o: { id: string; src: string; px?: number }): Promise<void> {
        if (!this.img || !o || !o.src) return Promise.resolve();
        const add = (im: HTMLImageElement) => {
            const c = this.viewCenter(), w = (o.px || 120) / this.vz;
            const op = { type: 'sticker', id: o.id, aspect: im.naturalHeight / Math.max(1, im.naturalWidth), size: w / U(this.dw, this.dh), x: c.x, y: c.y, dx: 0, dy: 0, s: 1, rot: 0 };
            this.change(() => { this.st.ops.push(op); });
            this.selected = this.st.ops.length - 1; this.render(); this.emit();
        };
        if (this.stickers[o.id]) { add(this.stickers[o.id]); return Promise.resolve(); }
        return new Promise((resolve, reject) => {
            const im = new Image();
            if (/^https?:/i.test(o.src)) im.crossOrigin = 'anonymous';
            im.onload = () => { this.stickers[o.id] = im; add(im); resolve(); };
            im.onerror = () => reject(new Error('sticker'));
            im.src = o.src;
        });
    }
    updateText(i: number, o: any) {
        const op = this.st.ops[i]; this.editing = -1;
        if (op) {
            if (!o || !o.text) { this.change(() => { this.st.ops.splice(i, 1); }); this.selected = -1; }
            else this.change(() => { for (const k of ['text', 'color', 'bg', 'font', 'fontId', 'weight', 'align']) if (o[k] != null) op[k] = o[k]; });
        }
        this.render(); this.emit();
    }
    editSelected() {
        const op = this.st.ops[this.selected];
        if (!op || op.type !== 'text') return;
        this.editing = this.selected; this.render();
        this.cb.editText?.(this.selected, { text: op.text, color: op.color, bg: op.bg, font: op.fontId, align: op.align });
    }
    endEdit() { this.editing = -1; this.render(); this.emit(); }
    select(i: number) { this.selected = this.st.ops[i] ? i : -1; this.render(); this.emit(); }
    deleteSelected() { if (this.selected < 0) return; const i = this.selected; this.change(() => { this.st.ops.splice(i, 1); }); this.selected = -1; this.render(); this.emit(); }
    duplicate() {
        const op = this.st.ops[this.selected]; if (!op) return;
        const copy = clone(op); copy.dx = (op.dx || 0) + 0.04; copy.dy = (op.dy || 0) + 0.04;
        this.change(() => { this.st.ops.push(copy); }); this.selected = this.st.ops.length - 1; this.render(); this.emit();
    }
    /** Ajustes: setAdjust cambia el estado al momento y rehace la foto en el siguiente fotograma; begin / end agrupan un arrastre en un paso de deshacer */
    adjustBegin() { if (!this.adjPre) this.adjPre = clone(this.st); }
    setAdjust(a: Record<string, number>) {
        this.st.adjust = { ...(a || {}) };
        if (this.adjFrame) return;
        this.adjFrame = true;
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (f: () => void) => setTimeout(f, 16);
        raf(() => { this.adjFrame = false; this.refreshImage(); });
    }
    adjustEnd() {
        if (this.adjPre && JSON.stringify(this.adjPre.adjust) !== JSON.stringify(this.st.adjust)) { this.undoStack.push(this.adjPre); this.redoStack = []; }
        this.adjPre = null; if (this.img) this.refreshImage(); this.emit();
    }
    resetZoom() { this.vz = 1; this.clampView(); this.renderBase(); this.render(); this.showSel(); this.emit(); }
    undo() { if (!this.undoStack.length) return; this.redoStack.push(clone(this.st)); this.st = this.undoStack.pop()!; this.sel = null; this.selected = -1; this.editing = -1; this.layout(); this.emit(); }
    redo() { if (!this.redoStack.length) return; this.undoStack.push(clone(this.st)); this.st = this.redoStack.pop()!; this.sel = null; this.selected = -1; this.editing = -1; this.layout(); this.emit(); }
    clear() { if (!this.st.ops.length) return; this.change(() => { this.st.ops = []; }); this.selected = -1; this.render(); this.emit(); }

    /** Exporta a la resolución de la imagen (o con su lado mayor a maxSize), con los ajustes aplicados a esa resolución */
    exportCanvas(o: { format?: 'png' | 'jpeg'; maxSize?: number } = {}): HTMLCanvasElement {
        const c = this.cropPx(), k = o.maxSize ? Math.min(1, o.maxSize / Math.max(c.w, c.h)) : 1;
        const W = Math.max(1, Math.round(c.w * k)), H = Math.max(1, Math.round(c.h * k));
        const out = document.createElement('canvas'); out.width = W; out.height = H;
        const octx = ctx2d(out);
        if (o.format === 'jpeg') { octx.fillStyle = '#fff'; octx.fillRect(0, 0, W, H); }
        this.drawImageTo(octx, W, H, this.img);
        if (!neutral(this.st.adjust)) { const data = octx.getImageData(0, 0, W, H); adjustPixels(data.data, this.st.adjust); octx.putImageData(data, 0, 0); }
        this.vignette(octx, W, H);
        // Los elementos en su propia capa: la goma solo borra lo dibujado, no la foto
        const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
        const lctx = ctx2d(layer);
        this.st.ops.forEach((op, i) => this.drawOp(lctx, op, W, H, out, i));
        octx.drawImage(layer, 0, 0);
        return out;
    }
}

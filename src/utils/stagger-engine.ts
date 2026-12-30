import { reducedMotion } from './helpers';
// El motor de fs-stagger, compartido con la versión de clases (fastle-ui/classes: .stagger). Web Animations: no toca
// los estilos de los hijos. `attr(nombre)` lee la opción (en fs-stagger, su atributo; en .stagger, data-fs-*)

/** Lo que se puede animar en cada hijo */
export type StaggerAnimatedStyles = {
    opacity?: number;
    translateX?: number;
    translateY?: number;
    scale?: number;
    rotate?: string | number;
    rotateX?: string | number;
    rotateY?: string | number;
    rotateZ?: string | number;
    skewX?: string | number;
    skewY?: string | number;
    backgroundColor?: string;
    borderColor?: string;
    borderWidth?: number;
    borderRadius?: number;
    width?: number;
    height?: number;
    color?: string;
    letterSpacing?: number;
};

export type StaggerAnimValues = StaggerAnimatedStyles & {
    /** Retraso de esta fase (entrar con `to`, salir con `from` / `exit`) */
    delay?: number;
    duration?: number;
    /** Curva CSS: "ease-out", "cubic-bezier(.4,0,.2,1)"… */
    easing?: string;
};

export type StaggerPreset = 'fade' | 'fadeUp' | 'fadeDown' | 'fadeLeft' | 'fadeRight' | 'scale' | 'zoom' | 'flip' | 'none';
export type StaggerOrder = 'forward' | 'reverse' | 'center';

const VISIBLE: StaggerAnimValues = { opacity: 1, translateX: 0, translateY: 0, scale: 1 };
/** Las animaciones de `preset`: cómo están ocultos (from) y visibles (to). from / to se aplican encima */
export const STAGGER_PRESETS: Record<StaggerPreset, { from: StaggerAnimValues; to: StaggerAnimValues }> = {
    none: { from: {}, to: {} },
    fade: { from: { opacity: 0 }, to: { opacity: 1 } },
    fadeUp: { from: { opacity: 0, translateY: 20, scale: 0.95 }, to: VISIBLE },
    fadeDown: { from: { opacity: 0, translateY: -20 }, to: VISIBLE },
    fadeLeft: { from: { opacity: 0, translateX: 30 }, to: VISIBLE },
    fadeRight: { from: { opacity: 0, translateX: -30 }, to: VISIBLE },
    scale: { from: { opacity: 0, scale: 0.6 }, to: VISIBLE },
    zoom: { from: { opacity: 0, scale: 1.3 }, to: VISIBLE },
    flip: { from: { opacity: 0, rotateX: 90 }, to: { opacity: 1, rotateX: 0 } },
};

const DEFAULT_DURATION = 400;
const DEFAULT_EASING = 'cubic-bezier(.4,0,.2,1)';
const TRANSFORMS = ['translateX', 'translateY', 'scale', 'rotate', 'rotateX', 'rotateY', 'rotateZ', 'skewX', 'skewY'] as const;
const PLAIN = ['opacity', 'backgroundColor', 'borderColor', 'borderWidth', 'borderRadius', 'width', 'height', 'color', 'letterSpacing'] as const;
const PX = new Set(['borderWidth', 'borderRadius', 'width', 'height', 'letterSpacing']);
const deg = (v: string | number | undefined) => `${parseFloat(String(v ?? 0)) || 0}deg`;

/** "fade-up" o "fadeUp" → "fadeUp" */
const presetName = (v: string | null): StaggerPreset => {
    const name = (v ?? 'fadeUp').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()) as StaggerPreset;
    return name in STAGGER_PRESETS ? name : 'fadeUp';
};

/** Un estado (from / to / exit) → fotograma de Web Animations, con las mismas propiedades en los tres */
function keyframe(v: StaggerAnimValues, keys: Set<string>): Keyframe {
    const k: Keyframe = {};
    const has = (name: string) => keys.has(name);
    if (TRANSFORMS.some(has)) {
        const parts: string[] = [];
        if (has('translateX') || has('translateY')) parts.push(`translate(${v.translateX ?? 0}px, ${v.translateY ?? 0}px)`);
        if (has('scale')) parts.push(`scale(${v.scale ?? 1})`);
        for (const r of ['rotate', 'rotateX', 'rotateY', 'rotateZ', 'skewX', 'skewY'] as const) if (has(r)) parts.push(`${r}(${deg(v[r])})`);
        k.transform = (has('rotateX') || has('rotateY') ? 'perspective(600px) ' : '') + parts.join(' ');
    }
    for (const p of PLAIN) {
        if (!has(p)) continue;
        const val = v[p];
        if (val == null) continue;
        k[p] = PX.has(p) ? `${val}px` : String(val);
    }
    return k;
}


export interface StaggerHost {
    /** El elemento cuyos hijos se animan */
    el: HTMLElement;
    /** Lee una opción: preset, visible, animate-on-init, in-view, stagger-delay, order, delay, duration, easing */
    attr(name: string): string | null;
    /** Lanza show-end / hide-end */
    emit(type: 'show-end' | 'hide-end'): void;
    from(): StaggerAnimValues;
    to(): StaggerAnimValues;
    exit(): StaggerAnimValues | undefined;
}

export class StaggerController {
    shown = true;
    private initialized = false;
    private run = 0;
    private animations = new WeakMap<Element, Animation>();
    private mo?: MutationObserver;
    private io?: IntersectionObserver;
    private known = new WeakSet<Element>();

    constructor(private h: StaggerHost) {}

    get items(): HTMLElement[] { return Array.from(this.h.el.children) as HTMLElement[]; }

    /** Al conectarse: estado inicial, entrada (o espera a verse) y vigilar los hijos nuevos */
    connect() {
        if (!this.initialized) {
            this.initialized = true;
            const visible = this.h.attr('visible') !== 'false';
            const animate = this.h.attr('animate-on-init') !== 'false';
            this.shown = visible;
            const items = this.items;
            items.forEach(el => this.known.add(el));
            if (!visible || animate) items.forEach(el => this.set(el, 'from'));
            if (visible && animate) {
                if (this.h.attr('in-view') !== null && typeof IntersectionObserver !== 'undefined') {
                    this.io = new IntersectionObserver((entries) => {
                        if (!entries.some(e => e.isIntersecting)) return;
                        this.io?.disconnect();
                        this.io = undefined;
                        if (this.shown) this.cascade(1);
                    }, { threshold: 0.1 });
                    this.io.observe(this.h.el);
                } else this.cascade(1);
            }
        }
        // Los hijos que se añaden después, estando visible, entran animados ellos solos
        if (!this.mo && typeof MutationObserver !== 'undefined') {
            this.mo = new MutationObserver(() => {
                const fresh = this.items.filter(el => !this.known.has(el));
                fresh.forEach(el => this.known.add(el));
                if (!fresh.length) return;
                if (this.shown) fresh.forEach(el => { this.set(el, 'from'); this.play(el, 'to', 0, -1).catch(() => { /* interrumpida */ }); });
                else fresh.forEach(el => this.set(el, 'from'));
            });
            this.mo.observe(this.h.el, { childList: true });
        }
    }

    disconnect() {
        this.mo?.disconnect();
        this.mo = undefined;
        this.io?.disconnect();
        this.io = undefined;
    }

    /** El atributo visible cambió */
    sync() {
        if (!this.initialized) return;
        const visible = this.h.attr('visible') !== 'false';
        if (visible !== this.shown) this.cascade(visible ? 1 : 0);
    }

    private values() {
        const base = STAGGER_PRESETS[presetName(this.h.attr('preset'))];
        const from = { ...base.from, ...this.h.from() };
        const to = { ...base.to, ...this.h.to() };
        const exit = this.h.exit();
        const keys = new Set<string>();
        for (const o of [from, to, exit ?? {}]) for (const k of Object.keys(o)) if (k !== 'delay' && k !== 'duration' && k !== 'easing') keys.add(k);
        return { from, to, exit, keys };
    }

    private num(name: string, fallback: number) {
        const v = this.h.attr(name);
        return v === null || v === '' || isNaN(Number(v)) ? fallback : Number(v);
    }

    /** Posición en la cola: en orden, al revés o desde el centro */
    private rank(i: number, n: number) {
        const order = this.h.attr('order') as StaggerOrder | null;
        return order === 'reverse' ? n - 1 - i : order === 'center' ? Math.round(Math.abs(i - (n - 1) / 2)) : i;
    }

    /** Pone un hijo en un estado sin animar */
    set(el: HTMLElement, phase: 'from' | 'to') {
        const { from, to, keys } = this.values();
        const frame = keyframe(phase === 'from' ? from : to, keys);
        this.animations.get(el)?.cancel();
        this.interactive(el, phase === 'to');
        if (typeof el.animate !== 'function') return;
        // Un solo fotograma con fill: forwards = se queda en ese estado
        this.animations.set(el, el.animate([frame], { duration: 0, fill: 'forwards' }));
    }

    /** Oculto: sin clics ni foco */
    private interactive(el: HTMLElement, on: boolean) {
        if (on) { if (el.dataset.fsStaggerInert !== undefined) { el.removeAttribute('inert'); delete el.dataset.fsStaggerInert; } }
        else if (!el.hasAttribute('inert')) { el.setAttribute('inert', ''); el.dataset.fsStaggerInert = ''; }
    }

    /** Anima un hijo hacia to (entrar) o exit / from (salir). Devuelve cuándo termina */
    play(el: HTMLElement, phase: 'to' | 'exit', wait: number, runId: number): Promise<void> {
        const { from, to, exit, keys } = this.values();
        const target = phase === 'to' ? to : (exit ?? from);
        const end = keyframe(target, keys);
        this.interactive(el, phase === 'to');
        const reduce = reducedMotion();
        const duration = reduce ? 0 : (target.duration ?? this.num('duration', DEFAULT_DURATION));
        const delay = reduce ? 0 : (target.delay ?? 0) + this.num('delay', 0) + wait;
        const easing = target.easing ?? this.h.attr('easing') ?? DEFAULT_EASING;
        if (typeof el.animate !== 'function') return Promise.resolve();

        // Desde donde esté ahora (a medio camino, si se interrumpió). Si viene de la salida, primero vuelve a "oculto"
        const cs = getComputedStyle(el);
        let start: Keyframe = {};
        if (phase === 'to' && exit && el.dataset.fsStaggerOut !== undefined) start = keyframe(from, keys);
        else for (const p of Object.keys(end)) start[p] = cs.getPropertyValue(p.replace(/[A-Z]/g, m => `-${m.toLowerCase()}`)) || (end[p] as string);
        if (phase === 'exit' && exit) el.dataset.fsStaggerOut = ''; else delete el.dataset.fsStaggerOut;

        const previous = this.animations.get(el);
        const anim = el.animate([start, end], { duration, delay, easing, fill: 'both' });
        this.animations.set(el, anim);
        previous?.cancel();
        return anim.finished.then(() => { if (runId !== this.run && runId !== -1) throw new Error('interrumpida'); }, () => { throw new Error('cancelada'); });
    }

    /** Entrada (1) o salida (0) de todos, en cascada */
    cascade(v: 0 | 1) {
        this.shown = v === 1;
        const id = ++this.run;
        const items = this.items;
        const n = items.length;
        const gap = this.num('stagger-delay', 80);
        const ranks = items.map((_, i) => this.rank(i, n));
        const maxRank = n ? Math.max(...ranks) : 0;
        const all = items.map((el, i) => this.play(el, v === 1 ? 'to' : 'exit', (v === 1 ? ranks[i] : maxRank - ranks[i]) * gap, id));
        Promise.all(all).then(() => { if (id === this.run) this.h.emit(v === 1 ? 'show-end' : 'hide-end'); }, () => { /* interrumpida */ });
    }

    /** Vuelve a empezar la entrada desde el principio */
    replay() {
        this.items.forEach(el => { delete el.dataset.fsStaggerOut; this.set(el, 'from'); });
        this.cascade(1);
    }
}

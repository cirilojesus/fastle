import { say, isRtl } from './i18n';
import { FastleElement, css, define, focusRing, tr, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { svgIcon } from './utils/image-editor-icons';
import { openOverlay, type OverlayHandle } from './utils/image-viewer-overlay';
import { clamp } from './utils/helpers';

/** Una imagen: su url (https, data:, blob:) o con título (pie de foto) y miniatura. */
export type ImageViewerItem = string | { uri: string; title?: string; thumbnail?: string; alt?: string };

export type ImageViewerIndicator = 'dots' | 'thumbnails' | 'counter' | 'none';

export interface ImageViewerOptions {
    /** La imagen con la que empieza (desde 0) */
    index?: number;
    maxZoom?: number;
    doubleTapZoom?: number;
    indicator?: ImageViewerIndicator;
    showArrows?: boolean;
    backgroundColor?: string;
}

const uriOf = (item: ImageViewerItem) => (typeof item === 'string' ? item : item.uri);
const titleOf = (item: ImageViewerItem) => (typeof item === 'string' ? undefined : item.title);
const altOf = (item: ImageViewerItem) => (typeof item === 'string' ? '' : item.alt ?? item.title ?? '');
const thumbOf = (item: ImageViewerItem) => (typeof item === 'string' ? item : item.thumbnail ?? item.uri);

type Slide = { el: HTMLDivElement; img: HTMLImageElement };
type Point = { x: number; y: number };

const imageViewerSheet = createComponentSheet(css`
:host{display:block;position:relative;height:360px;background:var(--bg,#000);color:#fff;overflow:hidden;outline:none;
  border-radius:inherit;user-select:none;-webkit-user-select:none;touch-action:none}
:host(:focus-visible){${focusRing.replace('var(--c-100)', 'var(--fs-primary-100)')}}
.image-viewer{position:absolute;inset:0}
.image-viewer-track{position:absolute;inset:0;display:flex;will-change:transform}
.image-viewer-track.image-viewer-anim{transition:transform .28s cubic-bezier(.2,.7,.2,1)}
.image-viewer-slide{flex:0 0 100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden}
.image-viewer-slide img{max-width:100%;max-height:100%;object-fit:contain;transform-origin:center center;will-change:transform;-webkit-user-drag:none;pointer-events:none}
.image-viewer-slide img.image-viewer-anim{transition:transform .22s ease-out}
.image-viewer-zoomed .image-viewer-slide{cursor:grab}
.image-viewer-zoomed.image-viewer-dragging .image-viewer-slide{cursor:grabbing}
.image-viewer-chrome{transition:opacity .2s}
.image-viewer-hide .image-viewer-chrome{opacity:0;pointer-events:none}
:where(:host) button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:#fff;
  -webkit-tap-highlight-color:transparent;transition:background-color var(--fs-duration),opacity var(--fs-duration),box-shadow var(--fs-duration)}
:where(:host) button:focus-visible{box-shadow:0 0 0 3px color-mix(in srgb,var(--fs-primary-100) 60%,transparent)}
.image-viewer-top{position:absolute;top:0;inset-inline-start:0;inset-inline-end:0;min-height:52px;display:flex;align-items:center;justify-content:center;padding:0 56px;pointer-events:none}
.image-viewer-counter{font-weight:600;font-size:14px;text-shadow:0 1px 3px #0009}
.image-viewer-close{position:absolute;inset-inline-end:8px;top:8px;width:38px;height:38px;border-radius:50%;background:rgba(0,0,0,.45);pointer-events:auto}
.image-viewer-close:hover,.image-viewer-arrow:hover{background:rgba(0,0,0,.65)}
.image-viewer-arrow{position:absolute;top:50%;margin-top:-22px;width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,.35)}
.image-viewer-arrow:dir(rtl) svg{scale:-1 1}
.image-viewer-prev{inset-inline-start:8px}.image-viewer-next{inset-inline-end:8px}
.image-viewer-bottom{position:absolute;inset-inline-start:0;inset-inline-end:0;bottom:0;display:flex;flex-direction:column;gap:8px;padding:8px 0 10px;pointer-events:none;
  background:linear-gradient(transparent,rgba(0,0,0,.35))}
.image-viewer-bottom>*{pointer-events:auto}
.image-viewer-caption{text-align:center;padding:0 16px;font-size:14px;text-shadow:0 1px 3px #0009}
.image-viewer-caption:empty{display:none}
.image-viewer-dots{display:flex;justify-content:center;gap:6px}
.image-viewer-dot{width:7px;height:7px;border-radius:4px;background:rgba(255,255,255,.45);transition:width .2s,background-color .2s}
.image-viewer-dot[aria-current="true"]{width:18px;background:#fff}
.image-viewer-thumbs{display:flex;gap:6px;padding:0 12px;overflow-x:auto;justify-content:safe center;scrollbar-width:none}
.image-viewer-thumb{flex:none;width:52px;height:52px;border-radius:8px;overflow:hidden;border:2px solid transparent;opacity:.6}
.image-viewer-thumb[aria-current="true"]{border-color:#fff;opacity:1}
.image-viewer-thumb img{width:100%;height:100%;object-fit:cover;pointer-events:none}
:where(:host) [hidden]{display:none!important}
.image-viewer-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
::slotted(*){display:none}
/* las <img> de origen nunca se pintan (::slotted pierde frente al CSS de la página: se oculta el slot entero) */
slot.image-viewer-src{display:none}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <button class="photo-thumb" popovertarget="foto"><img></button> <figure class="photo-full" popover id="foto"><img><figcaption></figure> */
    .photo-thumb { display: block; padding: 0; border: 0; border-radius: var(--fs-radius); background: none; overflow: hidden; cursor: zoom-in; }
    .photo-thumb img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; transition: transform var(--fs-speed); }
    .photo-thumb:hover img { transform: scale(1.04); }
    .photo-thumb:focus-visible { outline: 3px solid var(--fs-primary-100); outline-offset: 2px; }
    .photo-full { max-width: 100vw; max-height: 100dvh; margin: auto; padding: 0; border: 0; background: none; color: #fff; text-align: center; }
    .photo-full::backdrop { background: rgb(0 0 0 / .88); }
    .photo-full:popover-open { animation: fs-photo-in 200ms ease-out; }
    .photo-full img { display: block; max-width: 94vw; max-height: 84dvh; object-fit: contain; border-radius: var(--fs-radius); }
    .photo-full figcaption { padding: 10px; font-size: 14px; }
    /* El visor: <div class="image-viewer"><figure><img src="1.jpg" alt="Playa"><figcaption>Playa</figcaption></figure>…</div>
       Así solo, se desliza. Con fastle.js es el visor completo: flechas, miniaturas, zoom y teclado */
    .image-viewer { position: relative; inset: auto; height: var(--height, 340px); overflow: hidden; border-radius: var(--fs-radius); background: #000; color: #fff; }
    .image-viewer-on > figure { display: none; }
    .image-viewer > fs-image-viewer { height: 100%; }
    .image-viewer:not(.image-viewer-on) { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; }
    .image-viewer:not(.image-viewer-on) > figure { position: relative; flex: 0 0 100%; height: 100%; margin: 0; scroll-snap-align: start; scroll-snap-stop: always; }
    .image-viewer:not(.image-viewer-on) img { width: 100%; height: 100%; object-fit: contain; }
    .image-viewer:not(.image-viewer-on) figcaption { position: absolute; inset: auto 0 0; padding: 16px 16px 12px; font-size: 14px; text-align: center; background: linear-gradient(transparent, rgb(0 0 0 / .5)); }
}
@keyframes fs-photo-in { from { opacity: 0; transform: scale(.96); } }
`);

/**
 * Visor de imágenes (una o una galería) con zoom: rueda del ratón, pellizco con dos
 * dedos, doble clic o doble toque para acercar o alejar, arrastrar con zoom, deslizar para cambiar de imagen,
 * flechas, teclado y pie de foto. Para abrirlo a pantalla completa: openImageViewer(imagenes, { index }).
 * Las imágenes van en la propiedad `images` o como <img> dentro (su alt o title es el pie de foto).
 * @attr initial-index - la imagen con la que empieza (desde 0). Por defecto 0
 * @attr max-zoom - zoom máximo. Por defecto 5
 * @attr double-tap-zoom - zoom del doble clic / doble toque. Por defecto 2.5
 * @attr indicator - dots, thumbnails, counter o none. Por defecto dots (counter con más de 10)
 * @attr show-arrows - flechas a los lados; show-arrows="false" las quita
 * @attr closable - muestra el botón de cerrar (lanza "close"); openImageViewer lo pone solo
 * @attr background-color - fondo. Por defecto negro
 * @slot - <img> con las imágenes (si no se usa la propiedad images)
 * @slot footer - contenido propio abajo (compartir, borrar…)
 * @csspart base, track, image, caption, indicator, arrow, close
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires index-change - detail: { index } al cambiar de imagen
 * @fires zoom-change - detail: { zoom }
 * @fires tap - detail: { index }. Un clic o toque en la imagen; si no se cancela, muestra u oculta los controles
 * @fires close - al pulsar cerrar (o Esc con closable)
 * @example <fs-image-viewer style="height:360px"><img src="1.jpg" alt="Playa"><img src="2.jpg"></fs-image-viewer>
 */
export class FsImageViewer extends FastleElement {
    static upgradeProps = ['images'];
    static observedAttributes = ['initial-index', 'max-zoom', 'double-tap-zoom', 'indicator', 'show-arrows', 'closable', 'background-color'];
    static sheets = [imageViewerSheet];
    static parts = ['arrow', 'base', 'caption', 'close', 'image', 'indicator', 'track', 'icon'];

    private _images: ImageViewerItem[] | null = null;
    private fromChildren: ImageViewerItem[] = [];
    private _index = 0;
    private started = false;
    private slides: Slide[] = [];
    private Z = { s: 1, x: 0, y: 0 };
    private chrome = true;
    private base!: HTMLDivElement;
    private track!: HTMLDivElement;
    private counter!: HTMLSpanElement;
    private closeBtn!: HTMLButtonElement;
    private prevBtn!: HTMLButtonElement;
    private nextBtn!: HTMLButtonElement;
    private caption!: HTMLDivElement;
    private dots!: HTMLDivElement;
    private thumbs!: HTMLDivElement;
    private live!: HTMLDivElement;
    // Gestos
    private pointers = new Map<number, Point>();
    private gesture: any = null;
    private lastTap = 0;
    private tapTimer: ReturnType<typeof setTimeout> | undefined;

    protected render() {
        const root = this.shadowRoot!;
        const base = document.createElement('div');
        base.className = 'image-viewer';
        base.setAttribute('part', 'base');
        base.innerHTML = `<div class="image-viewer-track" part="track"></div>`
            + `<div class="image-viewer-top image-viewer-chrome"><span class="image-viewer-counter" part="indicator"></span>`
            + `<button class="image-viewer-close" part="close" type="button">${svgIcon('x', 22)}</button></div>`
            + `<button class="image-viewer-arrow image-viewer-prev image-viewer-chrome" part="arrow" type="button">${svgIcon('chevron-left', 26)}</button>`
            + `<button class="image-viewer-arrow image-viewer-next image-viewer-chrome" part="arrow" type="button">${svgIcon('chevron-right', 26)}</button>`
            + `<div class="image-viewer-bottom image-viewer-chrome"><div class="image-viewer-caption" part="caption"></div><div class="image-viewer-dots" part="indicator"></div>`
            + `<div class="image-viewer-thumbs" part="indicator"></div><slot name="footer"></slot></div>`
            + `<div class="image-viewer-sr" aria-live="polite"></div><slot class="image-viewer-src"></slot>`;
        root.append(base);
        this.base = base;
        this.track = base.querySelector('.image-viewer-track')!;
        this.counter = base.querySelector('.image-viewer-counter')!;
        this.closeBtn = base.querySelector('.image-viewer-close')!;
        this.prevBtn = base.querySelector('.image-viewer-prev')!;
        this.nextBtn = base.querySelector('.image-viewer-next')!;
        this.caption = base.querySelector('.image-viewer-caption')!;
        this.dots = base.querySelector('.image-viewer-dots')!;
        this.thumbs = base.querySelector('.image-viewer-thumbs')!;
        this.live = base.querySelector('.image-viewer-sr')!;
        say(this.closeBtn, 'aria-label', 'Cerrar', 'Close');
        say(this.prevBtn, 'aria-label', 'Imagen anterior', 'Previous image');
        say(this.nextBtn, 'aria-label', 'Imagen siguiente', 'Next image');
        // Se puede enfocar (para el teclado). En render y no en el constructor: createElement no admite atributos
        if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
        this.setAttribute('role', 'region');
        say(this, 'aria-roledescription', 'visor de imágenes', 'image viewer');

        this.closeBtn.addEventListener('click', () => this.emit('close'));
        this.prevBtn.addEventListener('click', () => this.prev());
        this.nextBtn.addEventListener('click', () => this.next());
        const select = (e: Event) => {
            const i = (e.target as HTMLElement).closest<HTMLElement>('[data-i]')?.dataset.i;
            if (i != null) this.goTo(Number(i));
        };
        this.dots.addEventListener('click', select);
        this.thumbs.addEventListener('click', select);

        // Las <img> de dentro: se leen al cambiar
        const src = base.querySelector<HTMLSlotElement>('slot.image-viewer-src')!;
        src.addEventListener('slotchange', () => {
            this.fromChildren = src.assignedElements().filter((el): el is HTMLImageElement => el.tagName === 'IMG').map(img => ({
                uri: img.getAttribute('src') ?? '', title: img.getAttribute('title') ?? img.getAttribute('alt') ?? undefined,
                alt: img.getAttribute('alt') ?? '', thumbnail: img.dataset.thumbnail,
            }));
            if (!this._images) this.build();
        });

        this.track.addEventListener('pointerdown', e => this.onDown(e));
        this.track.addEventListener('pointermove', e => this.onMove(e));
        this.track.addEventListener('pointerup', e => this.onUp(e));
        this.track.addEventListener('pointercancel', e => this.onUp(e, true));
        this.track.addEventListener('wheel', e => this.onWheel(e), { passive: false });
        this.addEventListener('keydown', e => this.onKey(e));
        if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { this.resetOn(this._index); this.position(false); }).observe(this);
        this.build();
    }

    protected update() {
        this.style.setProperty('--bg', this.getAttribute('background-color') ?? '#000');
        this.applyInitial();
        this.refresh();
    }

    /* ---------- Datos ---------- */

    /** Las imágenes (urls o { uri, title, thumbnail }). Sin ellas, se usan las <img> de dentro */
    get images(): ImageViewerItem[] { return this._images ?? this.fromChildren; }
    set images(v: ImageViewerItem[]) {
        this._images = Array.isArray(v) ? v : null;
        if (this.shadowRoot?.firstElementChild) this.build();
    }
    /** La imagen que se ve (desde 0) */
    get index() { return this._index; }
    set index(i: number) { this.goTo(i, false); }
    /** El zoom de la imagen actual (1 = ajustada) */
    get zoom() { return this.Z.s; }
    /** Zoom máximo (atributo max-zoom, por defecto 5) */
    get maxZoom(): number { return Number(this.getAttribute('max-zoom')) || 5; }
    set maxZoom(v: number | string | null) { setAttr(this, 'max-zoom', v); }
    /** Zoom al hacer doble toque (atributo double-tap-zoom, por defecto 2.5) */
    get doubleTapZoom(): number { return Number(this.getAttribute('double-tap-zoom')) || 2.5; }
    set doubleTapZoom(v: number | string | null) { setAttr(this, 'double-tap-zoom', v); }

    private clampIndex(i: number) { return clamp(Math.round(i) || 0, 0, Math.max(0, this.images.length - 1)); }

    /** initial-index, la primera vez que hay imágenes (pueden llegar después del atributo) */
    private applyInitial() {
        if (this.started || !this.images.length || !this.track) return;
        this.started = true;
        this._index = this.clampIndex(Number(this.getAttribute('initial-index')) || 0);
        this.position(false);
        this.refresh();
    }

    private build() {
        if (!this.track) return;
        const list = this.images;
        if (!this.started && list.length) { this.started = true; this._index = this.clampIndex(Number(this.getAttribute('initial-index')) || 0); }
        this._index = this.clampIndex(this._index);
        this.track.replaceChildren();
        this.slides = list.map((item, i) => {
            const el = document.createElement('div');
            el.className = 'image-viewer-slide';
            el.setAttribute('role', 'group');
            say(el, 'aria-roledescription', 'imagen', 'image');
            el.setAttribute('aria-label', `${i + 1} / ${list.length}`);
            const img = document.createElement('img');
            img.draggable = false;
            img.alt = altOf(item);
            img.decoding = 'async';
            img.setAttribute('part', 'image');
            el.append(img);
            this.track.append(el);
            return { el, img };
        });
        this.dots.replaceChildren(...list.map((_, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'image-viewer-dot';
            b.dataset.i = String(i);
            say(b, 'aria-label', 'Imagen {{n}}', 'Image {{n}}', { n: i + 1 });
            return b;
        }));
        this.thumbs.replaceChildren(...list.map((item, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'image-viewer-thumb';
            b.dataset.i = String(i);
            say(b, 'aria-label', 'Imagen {{n}}', 'Image {{n}}', { n: i + 1 });
            const img = document.createElement('img');
            img.loading = 'lazy';
            img.alt = '';
            img.src = thumbOf(item);
            b.append(img);
            return b;
        }));
        this.Z = { s: 1, x: 0, y: 0 };
        this.position(false);
        this.refresh();
    }

    /** Pone src solo en la visible y sus vecinas (las demás se cargan al acercarse) */
    private loadNear() {
        const list = this.images;
        for (const i of [this._index, this._index + 1, this._index - 1]) {
            const s = this.slides[i];
            if (s && !s.img.getAttribute('src') && list[i]) s.img.src = uriOf(list[i]);
        }
    }

    private refresh() {
        if (!this.track) return;
        const list = this.images, n = list.length, i = this._index, many = n > 1;
        const indicator = (this.getAttribute('indicator') as ImageViewerIndicator | null) ?? (n > 10 ? 'counter' : 'dots');
        const arrows = this.getAttribute('show-arrows') !== 'false';
        const zoomed = this.Z.s > 1.01;
        this.counter.hidden = !(many && indicator === 'counter');
        this.counter.textContent = `${i + 1} / ${n}`;
        this.dots.hidden = !(many && indicator === 'dots');
        this.thumbs.hidden = !(many && indicator === 'thumbnails');
        for (const box of [this.dots, this.thumbs]) {
            for (const b of Array.from(box.children)) b.setAttribute('aria-current', String((b as HTMLElement).dataset.i === String(i)));
        }
        this.prevBtn.hidden = !(many && arrows && !zoomed && i > 0);
        this.nextBtn.hidden = !(many && arrows && !zoomed && i < n - 1);
        this.closeBtn.hidden = !this.hasAttribute('closable');
        this.caption.textContent = list[i] ? titleOf(list[i]) ?? '' : '';
        this.base.classList.toggle('image-viewer-hide', !this.chrome);
        this.base.classList.toggle('image-viewer-zoomed', zoomed);
        this.slides.forEach((s, k) => s.el.setAttribute('aria-hidden', String(k !== i)));
        this.loadNear();
    }

    /* ---------- Navegación ---------- */

    /** Va a una imagen (desde 0) */
    goTo(i: number, animate = true) {
        const next = this.clampIndex(i);
        if (this.Z.s > 1.01) this.resetZoom(false);
        const changed = next !== this._index;
        this._index = next;
        this.position(animate);
        this.refresh();
        if (changed) {
            this.live.textContent = tr('Imagen {{n}} de {{total}}', 'Image {{n}} of {{total}}', { n: next + 1, total: this.images.length });
            this.emit('index-change', { index: next });
            const thumb = this.thumbs.children[next] as HTMLElement | undefined;
            if (!this.thumbs.hidden) thumb?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        }
    }
    next() { this.goTo(this._index + 1); }
    prev() { this.goTo(this._index - 1); }

    /** -1 de derecha a izquierda: la siguiente está a la izquierda */
    private get way() { return isRtl(this) ? -1 : 1; }

    /** Coloca la tira de imágenes (dx: lo que se arrastra ahora mismo, en px) */
    private position(animate: boolean, dx = 0) {
        if (!this.track) return;
        this.track.classList.toggle('image-viewer-anim', animate);
        this.track.style.transform = `translateX(calc(${-this._index * 100 * this.way}% + ${dx}px))`;
    }

    /* ---------- Zoom ---------- */

    private get W() { return this.clientWidth || 1; }
    private get H() { return this.clientHeight || 1; }

    /** Que la imagen no se salga de la vista al moverla con zoom */
    private clampPan() {
        const img = this.slides[this._index]?.img;
        if (!img) return;
        const mx = Math.max(0, (img.clientWidth * this.Z.s - this.W) / 2), my = Math.max(0, (img.clientHeight * this.Z.s - this.H) / 2);
        this.Z.x = clamp(this.Z.x, -mx, mx);
        this.Z.y = clamp(this.Z.y, -my, my);
    }

    private apply(animate: boolean) {
        const img = this.slides[this._index]?.img;
        if (img) {
            img.classList.toggle('image-viewer-anim', animate);
            img.style.transform = `translate(${this.Z.x}px,${this.Z.y}px) scale(${this.Z.s})`;
        }
        this.base.classList.toggle('image-viewer-zoomed', this.Z.s > 1.01);
    }

    /** Punto de la pantalla relativo al centro del visor */
    private rel(x: number, y: number): Point {
        const r = this.getBoundingClientRect();
        return { x: x - r.left - this.W / 2, y: y - r.top - this.H / 2 };
    }

    /**
     * Cambia el zoom (1 = ajustada), manteniendo quieto el punto `at` (relativo al centro; por defecto el centro)
     */
    setZoom(s: number, at: Point = { x: 0, y: 0 }, animate = true) {
        const prev = this.Z, next = clamp(s, 1, this.maxZoom);
        const k = next / prev.s;
        this.Z = { s: next, x: at.x - (at.x - prev.x) * k, y: at.y - (at.y - prev.y) * k };
        if (next <= 1.001) this.Z = { s: 1, x: 0, y: 0 };
        this.clampPan();
        this.apply(animate);
        if (Math.abs(prev.s - this.Z.s) > 0.001) {
            this.emit('zoom-change', { zoom: this.Z.s });
            this.refresh();
        }
    }
    zoomIn() { this.setZoom(this.Z.s * 1.5); }
    zoomOut() { this.setZoom(this.Z.s / 1.5); }
    resetZoom(animate = true) { this.setZoom(1, undefined, animate); }

    private resetOn(i: number) {
        const img = this.slides[i]?.img;
        if (img) { img.classList.remove('image-viewer-anim'); img.style.transform = 'none'; }
        this.Z = { s: 1, x: 0, y: 0 };
        this.base?.classList.remove('image-viewer-zoomed');
    }

    /* ---------- Gestos (ratón, dedo y lápiz con Pointer Events) ---------- */

    private onDown(e: PointerEvent) {
        if (e.button > 0) return;
        try { this.track.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pts = [...this.pointers.values()];
        if (pts.length === 2) {
            const [a, b] = pts;
            this.gesture = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: this.Z.s, x0: this.Z.x, y0: this.Z.y, m0: this.rel((a.x + b.x) / 2, (a.y + b.y) / 2) };
            this.base.classList.remove('image-viewer-dragging');
        } else if (pts.length === 1) {
            this.gesture = { type: this.Z.s > 1.01 ? 'pan' : 'swipe', x: e.clientX, y: e.clientY, x0: this.Z.x, y0: this.Z.y, t: Date.now(), moved: false };
            this.base.classList.add('image-viewer-dragging');
        }
    }

    private onMove(e: PointerEvent) {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const g = this.gesture;
        if (!g) return;
        if (g.type === 'pinch' && this.pointers.size >= 2) {
            const [a, b] = [...this.pointers.values()];
            const s = clamp(g.s0 * Math.hypot(a.x - b.x, a.y - b.y) / g.d0, 1, this.maxZoom);
            const m = this.rel((a.x + b.x) / 2, (a.y + b.y) / 2);
            // El punto que había bajo los dedos se queda bajo los dedos
            this.Z = { s, x: m.x - (g.m0.x - g.x0) * (s / g.s0), y: m.y - (g.m0.y - g.y0) * (s / g.s0) };
            this.clampPan();
            this.apply(false);
            return;
        }
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (Math.abs(dx) + Math.abs(dy) > 8) g.moved = true;
        if (g.type === 'pan') {
            this.Z.x = g.x0 + dx;
            this.Z.y = g.y0 + dy;
            this.clampPan();
            this.apply(false);
        } else if (g.type === 'swipe' && g.moved) {
            // En los extremos cuesta más (no hay más imágenes)
            const to = dx * this.way;
            const edge = (this._index === 0 && to > 0) || (this._index === this.images.length - 1 && to < 0);
            this.position(false, edge ? dx / 3 : dx);
        }
    }

    private onUp(e: PointerEvent, cancelled = false) {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.delete(e.pointerId);
        const g = this.gesture;
        this.base.classList.remove('image-viewer-dragging');
        if (!g) return;
        if (g.type === 'pinch') {
            if (this.pointers.size < 2) {
                this.gesture = null;
                if (this.Z.s < 1.05) this.resetZoom(true);
                else { this.emit('zoom-change', { zoom: this.Z.s }); this.refresh(); }
                // Queda un dedo: sigue moviendo
                const rest = [...this.pointers.values()][0];
                if (rest && this.Z.s > 1.01) this.gesture = { type: 'pan', x: rest.x, y: rest.y, x0: this.Z.x, y0: this.Z.y, t: Date.now(), moved: true };
            }
            return;
        }
        this.gesture = null;
        if (cancelled) { this.position(true); return; }
        const dx = (e.clientX - g.x) * this.way, dt = Math.max(1, Date.now() - g.t);
        if (g.type === 'swipe' && g.moved) {
            const fast = Math.abs(dx) / dt > 0.5 && Math.abs(dx) > 20;
            if ((dx < -this.W * 0.2 || (fast && dx < 0)) && this._index < this.images.length - 1) this.goTo(this._index + 1);
            else if ((dx > this.W * 0.2 || (fast && dx > 0)) && this._index > 0) this.goTo(this._index - 1);
            else this.position(true);
            return;
        }
        if (!g.moved && dt < 300) this.onTap(e.clientX, e.clientY);
    }

    /** Toque: uno muestra u oculta los controles; dos seguidos acercan ahí (o alejan) */
    private onTap(x: number, y: number) {
        const now = Date.now();
        if (now - this.lastTap < 300) {
            this.lastTap = 0;
            clearTimeout(this.tapTimer);
            if (this.Z.s > 1.01) this.resetZoom(true);
            else this.setZoom(this.doubleTapZoom, this.rel(x, y), true);
            return;
        }
        this.lastTap = now;
        this.tapTimer = setTimeout(() => {
            if (this.lastTap !== now) return;
            if (this.emit('tap', { index: this._index })) { this.chrome = !this.chrome; this.refresh(); }
        }, 300);
    }

    private onWheel(e: WheelEvent) {
        // Rueda: zoom hacia el puntero (con trackpad, pellizcar llega como ctrl + rueda)
        if (!this.images.length) return;
        e.preventDefault();
        const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025));
        this.setZoom(this.Z.s * k, this.rel(e.clientX, e.clientY), false);
    }

    /** Las flechas del teclado van hacia donde apuntan */
    private turn(by: number) { this.goTo(this._index + by * this.way); }

    private onKey(e: KeyboardEvent) {
        if (e.altKey || e.metaKey || e.ctrlKey) return;
        const map: Record<string, () => void> = {
            ArrowLeft: () => (this.Z.s > 1.01 ? this.pan(60, 0) : this.turn(-1)),
            ArrowRight: () => (this.Z.s > 1.01 ? this.pan(-60, 0) : this.turn(1)),
            ArrowUp: () => this.Z.s > 1.01 && this.pan(0, 60),
            ArrowDown: () => this.Z.s > 1.01 && this.pan(0, -60),
            Home: () => this.goTo(0),
            End: () => this.goTo(this.images.length - 1),
            '+': () => this.zoomIn(), '=': () => this.zoomIn(), '-': () => this.zoomOut(), '0': () => this.resetZoom(),
            Escape: () => { if (this.Z.s > 1.01) this.resetZoom(); else if (this.hasAttribute('closable')) this.emit('close'); },
        };
        const fn = map[e.key];
        if (!fn) return;
        e.preventDefault();
        fn();
    }

    private pan(dx: number, dy: number) {
        this.Z.x += dx;
        this.Z.y += dy;
        this.clampPan();
        this.apply(true);
    }
}

define('fs-image-viewer', FsImageViewer);

/**
 * Abre el visor a pantalla completa (con botón de cerrar; Esc también cierra). Devuelve el control para cerrarlo
 * @example openImageViewer(['1.jpg', { uri: '2.jpg', title: 'Recibo' }], { index: 1 })
 */
export function openImageViewer(images: ImageViewerItem[], options: ImageViewerOptions = {}): OverlayHandle<null> {
    const el = document.createElement('fs-image-viewer') as FsImageViewer;
    el.setAttribute('closable', '');
    if (options.index != null) el.setAttribute('initial-index', String(options.index));
    if (options.maxZoom != null) el.setAttribute('max-zoom', String(options.maxZoom));
    if (options.doubleTapZoom != null) el.setAttribute('double-tap-zoom', String(options.doubleTapZoom));
    if (options.indicator) el.setAttribute('indicator', options.indicator);
    if (options.showArrows === false) el.setAttribute('show-arrows', 'false');
    if (options.backgroundColor) el.setAttribute('background-color', options.backgroundColor);
    el.images = images;
    // El visor gestiona Esc (con zoom, primero lo quita)
    const handle = openOverlay<null>(el, { label: tr('Visor de imágenes', 'Image viewer'), background: options.backgroundColor ?? '#000', escape: false, animation: 'fade' });
    el.addEventListener('close', () => handle.close(null));
    return handle;
}

import { isRtl, arrowKey } from './i18n';
import { FastleElement, applyScheme, css, define, uid, toBool } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg, setIcon } from './utils/icons';
import { autoUpdate, type Placement as FloatingPlacement, setPopover } from './utils/floating';
import { reducedMotion } from './utils/helpers';

/** bottom / top: debajo o encima del trigger · right / left: a su lado */
export type MenuPlacement = 'bottom' | 'top' | 'right' | 'left';
/** left: alinea el borde izquierdo con el trigger (crece a la derecha) · right: alinea el derecho */
export type MenuDir = 'left' | 'right';

/** Un item de `menu.data` */
export interface MenuItemData {
    label: string;
    value?: string | number;
    /** Icono de youricons */
    icon?: string;
    disabled?: boolean;
    colorScheme?: string;
    /** false: elegirlo no cierra el menú */
    closeOnSelect?: boolean;
    /** Texto a la derecha (un atajo de teclado, p. ej. "⌘C") */
    shortcut?: string;
    /** Se llama al elegirlo */
    onPress?: (e: Event) => void;
    /** Submenú */
    children?: MenuEntry[];
}
/** Una entrada de `menu.data`: item, separador o grupo con título */
export type MenuEntry = MenuItemData | { divider: true } | { group: string; items: MenuEntry[] };

/** Lo que recibe `renderItem` */
export interface MenuRenderItemInfo<T> { item: T; index: number; close: () => void }

const CHEVRON = () => iconSvg('chevron-right', 16);

/** Estilos de la caja flotante (menú y submenú) */
const panelCss = css`
.menu-panel{display:none;flex-direction:column;min-width:180px;max-width:min(320px,calc(100vw - 16px));max-height:calc(100vh - 16px);
  overflow:auto;padding:8px 0;margin:0;outline:none;border:1px solid var(--fs-popup-border,var(--fs-border));border-radius:var(--fs-radius);
  background:var(--fs-popup-bg,var(--fs-surface));color:var(--fs-text);box-shadow:var(--fs-shadow-3,0 4px 6px #00000033);font-family:var(--fs-font);
  opacity:0;transform:translateY(-6px);transition:opacity var(--dur-out,120ms) ease,transform var(--dur-out,120ms) ease}
.menu-panel.menu-open{display:flex}
.menu-panel.menu-in{opacity:1;transform:none;transition-duration:var(--dur-in,150ms)}
.menu-panel[data-placement^="top"]{transform:translateY(6px)}
.menu-panel[data-placement^="right"]{transform:translateX(-6px)}
.menu-panel[data-placement^="left"]{transform:translateX(6px)}
.menu-panel.menu-in[data-placement]{transform:none}
@media (prefers-reduced-motion: reduce){.menu-panel{transition:none}}
`;

/* ---------------- helpers del árbol de items ---------------- */

/** Añade HTML al shadow root sin borrar lo que ya tiene (los estilos, si el navegador no admite adoptedStyleSheets) */
function html(root: ShadowRoot, markup: string) {
    const t = document.createElement('template');
    t.innerHTML = markup;
    root.append(t.content);
}

/** `node` está dentro de `host` (subiendo también por los shadow roots) */
function within(node: Node | null, host: Node): boolean {
    for (let n: Node | null = node; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) if (n === host) return true;
    return false;
}

const isItem = (n: Element | null): n is FsMenuItem => !!n && n.tagName === 'FS-MENU-ITEM';

/** Items de un nivel: los hijos directos del menú (o los slot="submenu" de un item), también dentro de grupos */
function itemsOf(container: Element): FsMenuItem[] {
    const sub = isItem(container);
    const out: FsMenuItem[] = [];
    for (const c of Array.from(container.children)) {
        if (sub && c.getAttribute('slot') !== 'submenu') continue;
        if (!sub && c.hasAttribute('slot')) continue;
        if (isItem(c)) out.push(c);
        else if (c.tagName === 'FS-MENU-GROUP') out.push(...Array.from(c.children).filter(isItem));
    }
    return out;
}

/** El nivel al que pertenece un item: el <fs-menu> o el item padre (submenú) */
function levelOf(item: Element): Element | null {
    let p = item.parentElement;
    if (p?.tagName === 'FS-MENU-GROUP') p = p.parentElement;
    return p;
}

const menuSheet = createComponentSheet(css`
:host{display:inline-block;vertical-align:middle}
.menu-trigger{display:inline-flex;width:100%}
${panelCss}
.menu-empty{display:none;padding:8px 10px;font-size:13px;color:var(--fs-text-subtle)}
.menu-panel.menu-is-empty .menu-empty{display:block}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <button class="btn" popovertarget="opciones">…</button> <div class="menu-panel" popover id="opciones">: se cierra al pulsar fuera o con Esc */
    .menu-panel[popover] { transition: opacity 120ms ease, transform 120ms ease, display 120ms allow-discrete, overlay 120ms allow-discrete; }
    .menu-panel[popover]:popover-open { display: flex; opacity: 1; transform: none; transition-duration: 150ms; }
    @starting-style { .menu-panel[popover]:popover-open { opacity: 0; transform: translateY(-6px); } }
    @supports (position-area: bottom) {
        .menu-panel[popover] { inset: auto; margin: 6px 0; position-area: bottom span-right; position-try-fallbacks: flip-block, flip-inline; }
    }
    .menu-up[popover] { position-area: top span-right; }
    .menu-up[popover]:not(:popover-open) { transform: translateY(6px); }
    @starting-style { .menu-up[popover]:popover-open { transform: translateY(6px); } }
    .menu-panel .menu-label { flex: none; padding: 8px 10px 4px; font-size: 12px; color: var(--fs-text-subtle); }
    /* Submenú: <details class="menu-sub"><summary class="menu-row">Compartir</summary>…</details> */
    .menu-panel:dir(rtl) { --turn: 135deg; }
    @supports (position-area: bottom) {
        .menu-panel[popover]:dir(rtl) { position-area: bottom span-left; }
        .menu-up[popover]:dir(rtl) { position-area: top span-left; }
        .menu-panel .menu-side[popover]:dir(rtl) { position-area: left span-bottom; }
    }
    .menu-sub > summary { list-style: none; cursor: pointer; }
    .menu-sub > summary::-webkit-details-marker { display: none; }
    .menu-sub > summary::after { content: ""; width: 6px; height: 6px; margin-inline: auto 3px; border: solid var(--fs-text-subtle); border-width: 0 2px 2px 0; transform: rotate(var(--turn, -45deg)); transition: transform var(--fs-duration); }
    .menu-sub[open] > summary::after { transform: rotate(45deg); }
    .menu-sub > :not(summary) { padding-inline-start: 28px; }
    .menu-row > kbd { margin-inline-start: auto; font: inherit; font-size: 12px; color: var(--fs-text-subtle); }
    .menu-row > .yi { font-size: 16px; }
    /* Submenú al lado: otro menu-panel dentro, con menu-side, y menu-more en el botón que lo abre */
    .menu-side[popover] { position-area: right span-bottom; margin: 0 4px; position-try-fallbacks: flip-inline, flip-block; }
    .menu-side[popover]:not(:popover-open) { transform: translateX(-6px); }
    @starting-style { .menu-side[popover]:popover-open { transform: translateX(-6px); } }
    .menu-more::after { content: ""; flex: none; width: 6px; height: 6px; margin-inline: auto 3px; border: solid var(--fs-text-subtle); border-width: 0 2px 2px 0; transform: rotate(var(--turn, -45deg)); }
}
`);

/**
 * Menú desplegable anclado a un botón. Con placement, menuDir, backdrop,
 * useTriggerWidth, closeOnSelect… Items con iconos, separadores, grupos con título, items desactivados y submenús.
 * Teclado: ↑ ↓ Inicio Fin para moverse, → abre un submenú, ← / Esc lo cierran, Enter / Espacio eligen,
 * una letra salta al item que empieza por ella, Tab cierra.
 * @attr open - abierto (refleja el estado; ponerlo o quitarlo lo abre o lo cierra)
 * @attr placement - bottom (por defecto), top, right, left
 * @attr menu-dir - left (por defecto, alineado a la izquierda del trigger) o right
 * @attr backdrop - "static": tocar fuera no lo cierra · "false": igual (sin fondo)
 * @attr use-trigger-width - al menos el ancho del trigger
 * @attr close-on-select - "false": elegir un item no cierra el menú (cada item puede cambiarlo)
 * @attr label - nombre accesible del menú (aria-label)
 * @attr duration - duración de la animación en ms (por defecto 150 al abrir y 120 al cerrar)
 * @slot trigger - el botón que lo abre (un <fs-button>, un <button>…)
 * @slot - <fs-menu-item>, <fs-menu-divider>, <fs-menu-group>
 * @slot empty - lo que se muestra si no hay items (sin él, un menú vacío no se abre)
 * @csspart trigger, menu
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires select - al elegir un item; detail: { value, label, item }. Cancelable: preventDefault() no cierra el menú
 * @fires open - al abrirse
 * @fires close - al cerrarse (por cualquier vía)
 * @example <fs-menu><fs-button slot="trigger">Opciones</fs-button><fs-menu-item icon="edit">Editar</fs-menu-item></fs-menu>
 */
export class FsMenu<T = unknown> extends FastleElement {
    static upgradeProps = ['data', 'renderItem'];
    static observedAttributes = ['open', 'placement', 'menu-dir', 'use-trigger-width', 'label', 'duration'];
    static sheets = [menuSheet];
    static parts = ['icon', 'item', 'label', 'menu', 'submenu', 'title', 'trigger'];
    private trigger!: HTMLSpanElement;
    private triggerSlot!: HTMLSlotElement;
    private panel!: HTMLDivElement;
    private emptySlot!: HTMLSlotElement;
    private _open = false;
    private stop?: () => void;
    private timer = 0;
    private syncing = false;
    private _data?: (MenuEntry | T)[];
    private _renderItem?: (info: MenuRenderItemInfo<T>) => Node | null;
    private typed = '';
    private typedTimer = 0;
    private hoverTimer = 0;

    protected render() {
        const id = uid('fs-menu');
        const root = this.shadowRoot!;
        html(root, `<span class="menu-trigger" part="trigger"><slot name="trigger"></slot></span>`
            + `<div class="menu-panel" part="menu" role="menu" id="${id}" popover="manual" tabindex="-1">`
            + `<slot></slot><div class="menu-empty"><slot name="empty"></slot></div></div>`);
        this.trigger = root.querySelector('.menu-trigger')!;
        this.triggerSlot = root.querySelector('slot[name="trigger"]')!;
        this.panel = root.querySelector('.menu-panel')!;
        this.emptySlot = root.querySelector('slot[name="empty"]')!;

        this.triggerSlot.addEventListener('slotchange', () => this.syncTrigger());
        // Los eventos se escuchan en el propio <fs-menu> y se mira de dónde vienen (trigger o items)
        const fromTrigger = (e: Event) => { const t = this.triggerEl(); return !!t && e.composedPath().includes(t); };
        // Clic en el trigger: abre / cierra. Con teclado (Enter / Espacio, detail 0) enfoca el primer item
        this.addEventListener('click', (e) => {
            if (fromTrigger(e)) {
                if (this.triggerEl()?.hasAttribute('disabled')) return;
                if (this._open) this.close();
                else this.show((e as MouseEvent).detail === 0 ? 'first' : null);
            } else if (this._open) this.onItemClick(e);
        });
        this.addEventListener('keydown', (e) => {
            if (fromTrigger(e)) this.onTriggerKey(e);
            else if (this._open) this.onKey(e);
        });
        this.addEventListener('pointerover', (e) => { if (this._open && !fromTrigger(e)) this.onHover(e); });
        this.addEventListener('focusout', (e) => {
            // El foco sale del menú (Tab, clic en otro sitio): se cierra
            const to = (e as FocusEvent).relatedTarget as Node | null;
            if (this._open && to && !within(to, this)) this.close();
        });
    }

    private onTriggerKey(e: KeyboardEvent) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!this._open) this.show(e.key === 'ArrowDown' ? 'first' : 'last');
            else this.focusIn(this, e.key === 'ArrowDown' ? 'first' : 'last');
        } else if (e.key === 'Escape' && this._open) {
            e.preventDefault();
            e.stopPropagation();
            this.close();
        }
    }

    connectedCallback() {
        super.connectedCallback();
        this.syncTrigger();
    }

    disconnectedCallback() {
        if (this._open) this.close(false, true);
    }

    /** Duración de cierre (la del atributo duration o 120 ms) */
    private get closeMs() { const n = Number(this.getAttribute('duration')); return this.hasAttribute('duration') && n >= 0 ? n : 120; }

    protected update() {
        const n = Number(this.getAttribute('duration'));
        if (this.hasAttribute('duration') && n >= 0) { this.style.setProperty('--dur-in', `${n}ms`); this.style.setProperty('--dur-out', `${n}ms`); }
        else { this.style.removeProperty('--dur-in'); this.style.removeProperty('--dur-out'); }
        this.panel.setAttribute('aria-label', this.getAttribute('label') ?? this.triggerEl()?.textContent?.trim() ?? '');
        if (this.syncing || !this.isConnected) return;
        const want = this.hasAttribute('open');
        if (want && !this._open) this.show();
        else if (!want && this._open) this.close();
        else if (this._open) this.place();
    }

    private triggerEl(): HTMLElement | null {
        return (this.triggerSlot?.assignedElements()[0] as HTMLElement) ?? null;
    }

    /** aria del trigger (aria-haspopup, aria-expanded, aria-controls) */
    private syncTrigger() {
        const t = this.triggerEl();
        if (!t) return;
        t.setAttribute('aria-haspopup', 'menu');
        t.setAttribute('aria-expanded', String(this._open));
    }

    /* ---------- data / renderItem ---------- */

    /** Items desde datos: [{ label, value, icon, disabled, children }, { divider: true }, { group, items }] */
    get data() { return this._data; }
    set data(v: (MenuEntry | T)[] | undefined) { this._data = v; this.buildFromData(); }
    /** Pinta cada item de `data` a tu manera; recibe { item, index, close } */
    get renderItem() { return this._renderItem; }
    set renderItem(fn: ((info: MenuRenderItemInfo<T>) => Node | null) | undefined) { this._renderItem = fn; this.buildFromData(); }

    private buildFromData() {
        this.querySelectorAll(':scope > [data-fs-gen]').forEach((n) => n.remove());
        if (!this._data) return;
        const close = () => this.close();
        this._data.forEach((entry, index) => {
            let node: Node | null;
            if (this._renderItem) node = this._renderItem({ item: entry as T, index, close });
            else node = buildEntry(entry as MenuEntry, false);
            if (node && node.nodeType === 1) (node as Element).setAttribute('data-fs-gen', '');
            if (node) this.append(node);
        });
    }

    /* ---------- abrir / cerrar ---------- */

    /** ¿Está abierto? */
    isOpen() { return this._open; }
    /** Lo abre si está cerrado y al revés */
    toggle() { this._open ? this.close() : this.show(); }


    /** Abierto o cerrado, igual que el atributo open: `el.open = true` lo abre (y vale `open={true}` en React, `:open` en Vue…) */
    get open(): boolean { return this._open; }
    set open(v: boolean) { this.toggleAttribute('open', toBool(v)); }
    /** Abre el menú; `focus` enfoca el primer o el último item (al abrir con teclado) */
    show(focus: 'first' | 'last' | null = null): void {
        this.ensureRendered();
        if (this._open) return;
        const empty = itemsOf(this).length === 0;
        if (empty && this.emptySlot.assignedNodes().length === 0) return;
        this._open = true;
        clearTimeout(this.timer);
        this.reflect(true);
        this.panel.classList.toggle('menu-is-empty', empty);
        this.panel.classList.add('menu-open');
        setPopover(this.panel, true);
        this.place();
        document.addEventListener('pointerdown', this.onOutside, true);
        requestAnimationFrame(() => { if (this._open) this.panel.classList.add('menu-in'); });
        if (focus) this.focusIn(this, focus);
        else this.panel.focus({ preventScroll: true });
        this.dispatchEvent(new CustomEvent('open'));
    }

    /** Cierra el menú (y sus submenús). `returnFocus` devuelve el foco al trigger */
    close(returnFocus = false, silent = false): void {
        if (!this._open) return;
        this._open = false;
        this.reflect(false);
        document.removeEventListener('pointerdown', this.onOutside, true);
        clearTimeout(this.hoverTimer);
        this.querySelectorAll<FsMenuItem>('fs-menu-item[aria-expanded="true"]').forEach((i) => i.closeSub());
        this.stop?.();
        this.stop = undefined;
        this.panel.classList.remove('menu-in');
        const hide = () => { setPopover(this.panel, false); this.panel.classList.remove('menu-open'); };
        if (reducedMotion() || silent) hide(); else this.timer = window.setTimeout(hide, this.closeMs);
        if (returnFocus) this.triggerEl()?.focus();
        if (!silent) this.dispatchEvent(new CustomEvent('close'));
    }

    /** Cierra este menú y los menús <fs-menu> que lo contienen (al elegir en un menú anidado) */
    closeAll() {
        this.close();
        let p: Element | null = this.parentElement ?? (this.getRootNode() as ShadowRoot).host ?? null;
        while (p) {
            if (p instanceof FsMenu) p.close();
            p = p.parentElement ?? ((p.getRootNode() as ShadowRoot).host ?? null);
        }
    }

    private place() {
        this.stop?.();
        const side = (this.getAttribute('placement') ?? 'bottom') as MenuPlacement;
        const dir = this.getAttribute('menu-dir') === 'right' ? 'end' : 'start';
        const placement: FloatingPlacement = side === 'left' || side === 'right' ? `${side}-start` : `${side}-${dir}`;
        this.panel.style.minWidth = '';
        this.stop = autoUpdate(this.trigger, this.panel, { placement, offset: 4, matchWidth: this.hasAttribute('use-trigger-width') });
    }

    private reflect(on: boolean) {
        this.syncing = true;
        this.toggleAttribute('open', on);
        this.syncing = false;
        this.syncTrigger();
    }

    private onOutside = (e: Event) => {
        const backdrop = this.getAttribute('backdrop');
        if (backdrop === 'static' || backdrop === 'false') return;
        if (!e.composedPath().includes(this)) this.close();
    };

    /* ---------- items ---------- */

    private itemFrom(e: Event): FsMenuItem | null {
        for (const n of e.composedPath()) {
            if (n === this) return null;
            if (isItem(n as Element)) return n as FsMenuItem;
        }
        return null;
    }

    /** Enfoca un item de un nivel (el menú o un submenú) */
    focusIn(level: Element, which: 'first' | 'last' | FsMenuItem) {
        const list = itemsOf(level).filter((i) => !i.disabled);
        const item = which === 'first' ? list[0] : which === 'last' ? list.at(-1) : which;
        item?.focus();
    }

    private onItemClick(e: Event) {
        const item = this.itemFrom(e);
        if (!item || item.disabled) return;
        // Un item con submenú lo abre
        if (item.hasSubmenu) { item.openSub((e as MouseEvent).detail === 0); return; }
        item.onPress?.(e);
        const ok = this.dispatchEvent(new CustomEvent('select', {
            bubbles: true, composed: true, cancelable: true,
            detail: { value: item.value, label: item.label, item },
        }));
        const closeOnSelect = (item.getAttribute('close-on-select') ?? this.getAttribute('close-on-select')) !== 'false';
        if (ok && closeOnSelect) { this.closeAll(); this.triggerEl()?.focus(); }
    }

    private onHover(e: Event) {
        const item = this.itemFrom(e);
        if (!item) return;
        if (document.activeElement !== item && !item.disabled) item.focus({ preventScroll: true } as FocusOptions);
        this.closeSiblings(item);
        clearTimeout(this.hoverTimer);
        if (item.hasSubmenu && !item.disabled) this.hoverTimer = window.setTimeout(() => item.openSub(false), 150);
    }

    /** Cierra los submenús abiertos que no son de la rama del item */
    private closeSiblings(item: FsMenuItem) {
        this.querySelectorAll<FsMenuItem>('fs-menu-item[aria-expanded="true"]').forEach((open) => {
            if (open !== item && !open.contains(item)) open.closeSub();
        });
    }

    private onKey(e: KeyboardEvent) {
        const item = this.itemFrom(e);
        const level = item ? levelOf(item) : this;
        if (!level) return;
        const list = itemsOf(level).filter((i) => !i.disabled);
        const idx = item ? list.indexOf(item) : -1;
        const move = (i: number) => { const next = list[(i + list.length) % list.length]; if (next) { this.closeSiblings(next); next.focus(); } };
        const inSub = isItem(level);
        switch (arrowKey(e, this)) {
            case 'ArrowDown': move(idx + 1); break;
            case 'ArrowUp': move(idx < 0 ? list.length - 1 : idx - 1); break;
            case 'Home': move(0); break;
            case 'End': move(list.length - 1); break;
            case 'ArrowRight':
                if (item?.hasSubmenu && !item.disabled) item.openSub(true); else return;
                break;
            case 'ArrowLeft':
                if (inSub) { (level as FsMenuItem).closeSub(); (level as FsMenuItem).focus(); } else return;
                break;
            case 'Escape':
                if (inSub) { (level as FsMenuItem).closeSub(); (level as FsMenuItem).focus(); }
                else this.close(true);
                // Que no cierre también el modal en el que está
                e.stopPropagation();
                break;
            case 'Enter': case ' ':
                if (item) item.click(); else return;
                break;
            case 'Tab':
                this.close();
                return;
            default:
                // Búsqueda por letra
                if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                    clearTimeout(this.typedTimer);
                    this.typed += e.key.toLowerCase();
                    this.typedTimer = window.setTimeout(() => (this.typed = ''), 500);
                    const start = this.typed.length === 1 ? idx + 1 : idx;
                    const order = [...list.slice(Math.max(start, 0)), ...list.slice(0, Math.max(start, 0))];
                    const hit = order.find((i) => i.label.toLowerCase().startsWith(this.typed));
                    if (hit) { this.closeSiblings(hit); hit.focus(); }
                    break;
                }
                return;
        }
        e.preventDefault();
    }
}

/** Crea los elementos de una entrada de `data` */
function buildEntry(entry: MenuEntry, sub: boolean): Element {
    let el: Element;
    if ('divider' in entry) el = document.createElement('fs-menu-divider');
    else if ('group' in entry) {
        el = document.createElement('fs-menu-group');
        el.setAttribute('label', entry.group);
        for (const e of entry.items) el.append(buildEntry(e, false));
    } else {
        const it = document.createElement('fs-menu-item') as FsMenuItem;
        it.append(entry.label);
        if (entry.value != null) it.setAttribute('value', String(entry.value));
        if (entry.icon) it.setAttribute('icon', entry.icon);
        if (entry.disabled) it.setAttribute('disabled', '');
        if (entry.colorScheme) it.setAttribute('color-scheme', entry.colorScheme);
        if (entry.closeOnSelect === false) it.setAttribute('close-on-select', 'false');
        if (entry.shortcut) {
            const k = document.createElement('kbd');
            k.slot = 'end';
            k.textContent = entry.shortcut;
            it.append(k);
        }
        if (entry.onPress) it.onPress = entry.onPress;
        for (const c of entry.children ?? []) it.append(buildEntry(c, true));
        el = it;
    }
    if (sub) el.setAttribute('slot', 'submenu');
    return el;
}

const menuItemSheet = createComponentSheet(css`
:host{display:block;outline:none}
/* Como un botón ghost a todo el ancho: 10 px de relleno, texto de 14 px, sin redondeo */
.menu-row{display:flex;align-items:center;gap:6px;padding:10px;font-size:14px;line-height:1.3;
  color:var(--fg);cursor:pointer;user-select:none;outline:none;white-space:nowrap;
  transition:background-color var(--fs-duration),box-shadow var(--fs-duration)}
.menu-row{--fg:var(--fs-text)}
:host([color-scheme]) .menu-row{--fg:var(--c-100)}
.menu-row:hover,.menu-row:focus,:host([aria-expanded="true"]) .menu-row{background:var(--fs-hover,var(--fs-surface-50))}
/* Pulsado: el tono suave del color (el _pressed del Button ghost) */
.menu-row:active{background:var(--c-50)}
:host([color-scheme]) .menu-row:hover,:host([color-scheme]) .menu-row:focus{background:color-mix(in srgb,var(--c-100) 12%,transparent)}
.menu-row:focus-visible{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--c-100) 35%,transparent)}
:host([disabled]) .menu-row{opacity:.45;cursor:not-allowed;background:none}
.menu-icon{display:inline-flex;color:var(--fg)}
.menu-icon:empty{display:none}
.menu-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
::slotted([slot="end"]){margin-inline-start:12px;font:inherit;font-size:12px;color:var(--fs-text-subtle)}
.menu-chev{display:none;color:var(--fs-text-muted);margin-inline-end:-4px}
:host([aria-haspopup]) .menu-chev{display:inline-flex}
${panelCss}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    .menu-row { box-sizing: border-box; width: 100%; border: 0; background: none; font-family: inherit; text-align: start; text-decoration: none; --c-50: var(--fs-surface-50); --c-100: var(--fs-primary-100); }
    .menu-row:is(:hover, :focus-visible) { background: var(--fs-hover,var(--fs-surface-50)); }
    .menu-row:disabled { opacity: .45; cursor: not-allowed; background: none; }
    .menu-danger { --fg: var(--fs-danger-100); }
    .menu-divider { height: 1px; margin: 4px 0; border: 0; background: var(--fs-popup-border,var(--fs-border)); flex: none; }
}
`);

/**
 * Item de un <fs-menu>. Para un submenú, pon dentro otros items con slot="submenu".
 * @attr value - valor que llega en el evento select (si no hay, el texto)
 * @attr icon - icono de youricons
 * @attr disabled - atenuado y sin respuesta
 * @attr color-scheme - color del texto y el icono (p. ej. danger para "Borrar")
 * @attr close-on-select - "false": elegirlo no cierra el menú
 * @slot - el texto
 * @slot start, end - contenido a los lados (un avatar, un atajo de teclado…)
 * @slot submenu - items del submenú (<fs-menu-item slot="submenu">, <fs-menu-divider slot="submenu">…)
 * @csspart item, label, submenu
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @example <fs-menu-item icon="share">Compartir<fs-menu-item slot="submenu">Por correo</fs-menu-item></fs-menu-item>
 */
export class FsMenuItem extends FastleElement {
    static delegatesFocus = true;
    static upgradeProps = ['disabled', 'onPress'];
    static observedAttributes = ['value', 'icon', 'disabled', 'color-scheme'];
    static sheets = [menuItemSheet];
    static parts = ['icon', 'item', 'label', 'menu', 'submenu', 'title', 'trigger'];
    private _onPress: ((e: Event) => void) | undefined;
    /** Se llama al elegirlo */
    get onPress(): ((e: Event) => void) | undefined { return this._onPress; }
    set onPress(v: ((e: Event) => void) | undefined) { this._onPress = v; }
    private row!: HTMLDivElement;
    private iconEl!: HTMLSpanElement;
    private sub!: HTMLDivElement;
    private subSlot!: HTMLSlotElement;
    private stop?: () => void;
    private timer = 0;

    protected render() {
        const root = this.shadowRoot!;
        const id = uid('fs-sub');
        html(root, `<div class="menu-row" part="item" role="menuitem" tabindex="-1"><slot name="start"></slot><span class="menu-icon"></span>`
            + `<span class="menu-label" part="label"><slot></slot></span><slot name="end"></slot><span class="menu-chev">${CHEVRON()}</span></div>`
            + `<div class="menu-panel" part="submenu" role="menu" id="${id}" popover="manual"><slot name="submenu"></slot></div>`);
        this.row = root.querySelector('.menu-row')!;
        this.iconEl = root.querySelector('.menu-icon')!;
        this.sub = root.querySelector('.menu-panel')!;
        this.subSlot = root.querySelector('slot[name="submenu"]')!;
        this.subSlot.addEventListener('slotchange', () => this.syncSub());
    }

    connectedCallback() {
        this.setAttribute('role', 'none');
        super.connectedCallback();
        this.syncSub();
    }

    protected update() {
        const disabled = this.disabled;
        this.row.setAttribute('aria-disabled', String(disabled));
        applyScheme(this.row, this.getAttribute('color-scheme'));
        const icon = this.getAttribute('icon');
        if (!icon) this.iconEl.replaceChildren();
        else setIcon(this.iconEl, icon, 16);
    }

    private syncSub() {
        const has = this.hasSubmenu;
        if (has) {
            this.setAttribute('aria-haspopup', 'menu');
            if (!this.hasAttribute('aria-expanded')) this.setAttribute('aria-expanded', 'false');
            this.row.setAttribute('aria-haspopup', 'menu');
            this.row.setAttribute('aria-controls', this.sub.id);
            this.row.setAttribute('aria-expanded', this.getAttribute('aria-expanded') ?? 'false');
        } else {
            for (const a of ['aria-haspopup', 'aria-expanded']) { this.removeAttribute(a); this.row.removeAttribute(a); }
            this.row.removeAttribute('aria-controls');
        }
    }

    /** Tiene submenú (hijos con slot="submenu") */
    get hasSubmenu(): boolean {
        return Array.from(this.children).some((c) => c.getAttribute('slot') === 'submenu' && (isItem(c) || c.tagName === 'FS-MENU-GROUP'));
    }
    get label(): string {
        return Array.from(this.childNodes).filter((n) => n.nodeType === 3 || (n as Element).slot === '').map((n) => n.textContent).join('').trim();
    }
    get value(): string { return this.getAttribute('value') ?? this.label; }
    set value(v: string) { this.setAttribute('value', v); }
    get disabled() { return this.flag('disabled'); }
    set disabled(v: boolean) { this.setFlag('disabled', v); }

    focus(opts?: FocusOptions) { this.ensureRendered(); this.row.focus(opts); }
    click() { this.ensureRendered(); this.row.click(); }

    /** Abre el submenú (a la derecha; si no cabe, a la izquierda) */
    openSub(focusFirst = false) {
        this.ensureRendered();
        if (!this.hasSubmenu) return;
        if (this.getAttribute('aria-expanded') !== 'true') {
            clearTimeout(this.timer);
            this.setAttribute('aria-expanded', 'true');
            this.row.setAttribute('aria-expanded', 'true');
            this.sub.classList.add('menu-open');
            setPopover(this.sub, true);
            this.stop = autoUpdate(this.row, this.sub, { placement: isRtl(this) ? 'left-start' : 'right-start', offset: 6 });
            requestAnimationFrame(() => this.sub.classList.add('menu-in'));
        }
        if (focusFirst) {
            const first = itemsOf(this).find((i) => !i.disabled);
            first?.focus();
        }
    }

    /** Cierra el submenú (y los que haya dentro) */
    closeSub() {
        if (this.getAttribute('aria-expanded') !== 'true') return;
        this.querySelectorAll<FsMenuItem>('fs-menu-item[aria-expanded="true"]').forEach((i) => i.closeSub());
        this.setAttribute('aria-expanded', 'false');
        this.row.setAttribute('aria-expanded', 'false');
        this.stop?.();
        this.stop = undefined;
        this.sub.classList.remove('menu-in');
        setPopover(this.sub, false);
        this.sub.classList.remove('menu-open');
    }

    disconnectedCallback() { this.closeSub(); }
}

const menuDividerSheet = createComponentSheet(css`:host{display:block;height:1px;margin:4px 0;background:var(--fs-light-200)}`);

/**
 * Separador entre items de un <fs-menu>.
 * @example <fs-menu-divider></fs-menu-divider>
 */
export class FsMenuDivider extends FastleElement {
    static sheets = [menuDividerSheet];
    static parts = ['icon', 'item', 'label', 'menu', 'submenu', 'title', 'trigger'];
    protected render() { }
    connectedCallback() { this.setAttribute('role', 'separator'); super.connectedCallback(); }
}

const menuGroupSheet = createComponentSheet(css`
:host{display:flex;flex-direction:column}
.menu-t{padding:8px 10px 4px;font-size:12px;color:var(--fs-silver-100);user-select:none}
.menu-t:empty{display:none}
`);

/**
 * Grupo de items con un título.
 * @attr label - el título
 * @slot - los items del grupo
 * @csspart title
 * @example <fs-menu-group label="Cuenta"><fs-menu-item>Perfil</fs-menu-item></fs-menu-group>
 */
export class FsMenuGroup extends FastleElement {
    static observedAttributes = ['label'];
    static sheets = [menuGroupSheet];
    static parts = ['icon', 'item', 'label', 'menu', 'submenu', 'title', 'trigger'];
    private t!: HTMLDivElement;
    protected render() {
        html(this.shadowRoot!, `<div class="menu-t" part="title" aria-hidden="true"></div><slot></slot>`);
        this.t = this.shadowRoot!.querySelector('.menu-t')!;
    }
    connectedCallback() { this.setAttribute('role', 'group'); super.connectedCallback(); }
    protected update() {
        const label = this.getAttribute('label') ?? '';
        this.t.textContent = label;
        if (label) this.setAttribute('aria-label', label); else this.removeAttribute('aria-label');
    }
}

define('fs-menu', FsMenu);
define('fs-menu-item', FsMenuItem);
define('fs-menu-divider', FsMenuDivider);
define('fs-menu-group', FsMenuGroup);

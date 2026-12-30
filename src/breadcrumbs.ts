import { schemeCss } from './utils/scheme';
import { FastleElement, applyScheme, css, define, focusRing, tr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { iconSvg, iconNode } from './utils/icons';
import { autoUpdate, hidePopover, showPopover, supportsPopover } from './utils/floating';

/** Una opción del desplegable de un elemento */
export type BreadcrumbOption = {
    label: string | number;
    href?: string;
    onPress?: () => void;
    /** Icono de youricons */
    icon?: string;
    /** Marcada (p. ej. la opción en la que estás) */
    selected?: boolean;
    disabled?: boolean;
};

export type BreadcrumbItem = {
    label: string | number;
    /** Enlace. Sin href ni onPress no se puede pulsar. El último es la página actual y no navega */
    href?: string;
    onPress?: () => void;
    /** Icono de youricons delante del texto (p. ej. "home") */
    icon?: string;
    /** Desplegable al pulsarlo (otras carpetas o proyectos del mismo nivel). Lleva un chevron */
    options?: BreadcrumbOption[];
    /** Color de este elemento en variant="chips" / "arrows" */
    colorScheme?: string;
    disabled?: boolean;
};

export type BreadcrumbsVariant = 'text' | 'underline' | 'chips' | 'arrows';

const CHEVRON_RIGHT = () => iconSvg('chevron-right', 14, { weight: 2.2 });
const CHEVRON_DOWN = () => iconSvg('chevron-down', 13, { weight: 2.2 });
const MORE = () => iconSvg('more-horizontal', 16);

const breadcrumbItemSheet = createComponentSheet(css`:host{display:none!important}`);

/**
 * Un elemento de <fs-breadcrumbs>. Solo da los datos: lo pinta fs-breadcrumbs.
 * @attr href - enlace (sin él, es texto)
 * @attr icon - icono de youricons delante del texto
 * @attr color-scheme - su color en las variantes chips / arrows
 * @attr disabled
 * @slot - el texto
 */
export class FsBreadcrumbItem extends FastleElement {
    static observedAttributes = ['href', 'icon', 'color-scheme', 'disabled'];
    static sheets = [breadcrumbItemSheet];
    static parts = ['item', 'list', 'menu', 'nav', 'option', 'separator', 'icon'];
    protected render() { }
    protected update() { (this.parentElement as FsBreadcrumbs | null)?.refresh?.(); }
}

const breadcrumbsSheet = createComponentSheet(css`
:host{display:block;font-size:13px;color:var(--fs-text)}
.breadcrumb-frame{display:flex;align-items:center;gap:8px}
:where(:host) ol{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;align-items:center;row-gap:4px;min-width:0;flex:1 1 auto}
:host([scrollable]) ol,:host([variant="arrows"]) ol{flex-wrap:nowrap}
:host([scrollable]) ol{overflow-x:auto;scrollbar-width:none}
:host([scrollable]) ol::-webkit-scrollbar{display:none}
:where(:host) li{display:inline-flex;align-items:center;min-width:0;flex:none}
:host([variant="arrows"]) li{flex:0 1 auto}
.breadcrumb-sep{display:inline-flex;align-items:center;color:var(--fs-text-subtle);margin:0 2px;font-size:13px}
:host([variant="chips"]) .breadcrumb-sep{margin:0 4px}
.breadcrumb-item{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;min-width:0;padding:2px 4px;border-radius:4px;
  color:var(--fs-text-muted);white-space:nowrap;line-height:1.4;transition:box-shadow var(--fs-duration),background-color var(--fs-duration),opacity var(--fs-duration)}
.breadcrumb-label{overflow:hidden;text-overflow:ellipsis}
a.breadcrumb-item,button.breadcrumb-item{cursor:pointer;color:var(--c-100)}
a.breadcrumb-item:hover,button.breadcrumb-item:hover{text-decoration:underline}
/* Pulsado: más transparente */
a.breadcrumb-item:active,button.breadcrumb-item:active{opacity:.6}
:host([variant="underline"]) a.breadcrumb-item,:host([variant="underline"]) button.breadcrumb-item{text-decoration:underline}
.breadcrumb-item:focus-visible{${focusRing}}
.breadcrumb-current{color:var(--fs-text);font-weight:600}
.breadcrumb-item[aria-disabled="true"]{opacity:.5;pointer-events:none}
.breadcrumb-item fs-glyph{flex:none}
/* chips */
:host([variant="chips"]) .breadcrumb-item{background:var(--c-50);color:var(--c-fg);border-radius:6px;padding:4px 8px;font-weight:600}
:host([variant="chips"]) a.breadcrumb-item:hover,:host([variant="chips"]) button.breadcrumb-item:hover{text-decoration:none}
:host([variant="chips"]) .breadcrumb-current{font-weight:700}
/* arrows: tramos con punta (y muesca, salvo el primero) */
:host([variant="arrows"]) .breadcrumb-sep{display:none}
:host([variant="arrows"]) .breadcrumb-item{background:var(--c-100);color:var(--c-on);border-radius:0;padding-block:8px;padding-inline:22px 20px;font-weight:500;
  clip-path:polygon(0 0,calc(100% - 12px) 0,100% 50%,calc(100% - 12px) 100%,0 100%,12px 50%)}
:host([variant="arrows"]) li:not(:first-child){margin-inline-start:-9px}
:host([variant="arrows"]) li:first-child .breadcrumb-item{padding-inline-start:12px;
  clip-path:polygon(0 0,calc(100% - 12px) 0,100% 50%,calc(100% - 12px) 100%,0 100%)}
:host([variant="arrows"]) .breadcrumb-item:dir(rtl){clip-path:polygon(100% 0,12px 0,0 50%,12px 100%,100% 100%,calc(100% - 12px) 50%)}
:host([variant="arrows"]) li:first-child .breadcrumb-item:dir(rtl){clip-path:polygon(100% 0,12px 0,0 50%,12px 100%,100% 100%)}
:host([variant="arrows"]) .breadcrumb-current{background:var(--c-200);font-weight:700}
:host([variant="arrows"]) a.breadcrumb-item:hover,:host([variant="arrows"]) button.breadcrumb-item:hover{text-decoration:none;background:var(--c-200)}
:host([variant="arrows"]) .breadcrumb-item:focus-visible{box-shadow:none;outline:2px solid var(--c-on);outline-offset:-5px}
/* menú de "…" y de options */
/* Los mismos que fs-menu: 8 px arriba y abajo, opciones de 10 px sin redondeo */
.breadcrumb-menu{margin:0;padding:8px 0;min-width:160px;max-width:280px;border:1px solid var(--fs-popup-border,var(--fs-border));border-radius:var(--fs-radius);
  background:var(--fs-popup-bg,var(--fs-surface));color:var(--fs-text);box-shadow:var(--fs-shadow-3,0 4px 6px #00000033);font-size:14px;font-family:var(--fs-font)}
.breadcrumb-menu:not(:popover-open){display:none}
.breadcrumb-menu:popover-open{animation:fs-bc-in 150ms ease}
@keyframes fs-bc-in{from{opacity:0;transform:translateY(-6px)}}
@media (prefers-reduced-motion: reduce){.breadcrumb-menu:popover-open{animation:none}}
.breadcrumb-option{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;padding:10px;
  cursor:pointer;color:var(--fs-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.breadcrumb-option:hover,.breadcrumb-option:focus-visible{background:var(--fs-hover,var(--fs-surface-50))}
.breadcrumb-option:active{background:var(--c-50)}
.breadcrumb-option[aria-checked="true"]{color:var(--c-100);font-weight:600}
.breadcrumb-option[aria-disabled="true"]{opacity:.5;pointer-events:none}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <nav class="breadcrumbs"><a href="/">Inicio</a><a href="/zapatos">Zapatos</a><span aria-current="page">Botas</span></nav> */
    .breadcrumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: 13px; }
    .breadcrumbs > * { display: inline-flex; align-items: center; padding: 2px 4px; border-radius: 4px; color: var(--c-100); text-decoration: none; }
    .breadcrumbs > a:hover { text-decoration: underline; }
    .breadcrumbs > a:focus-visible { outline: 2px solid var(--c-100); }
    .breadcrumbs > [aria-current] { color: var(--fs-text); font-weight: 600; }
    .breadcrumbs > * { position: relative; }
    .breadcrumbs > :not(:last-child) { margin-inline-end: 14px; }
    .breadcrumbs > :not(:last-child)::after { content: ""; position: absolute; inset-inline-start: calc(100% + 4px); width: 5px; height: 5px; border: solid var(--fs-text-subtle); border-width: 1.5px 1.5px 0 0; rotate: 45deg; }
    .breadcrumbs > :not(:last-child):dir(rtl)::after { rotate: -135deg; }
    .breadcrumbs-slash > :not(:last-child):dir(rtl)::after { rotate: none; }
    .breadcrumbs-chips > * { padding: 4px 8px; border-radius: 6px; background: var(--c-50); font-weight: 600; }
    ${schemeCss('breadcrumbs')}
    .breadcrumbs-slash > :not(:last-child) { margin-inline-end: 6px; }
    .breadcrumbs-slash > :not(:last-child)::after { content: "/"; inset-inline-start: calc(100% + 3px); width: auto; height: auto; border: 0; rotate: none; font-weight: 400; color: var(--fs-text-subtle); }
    .breadcrumbs-underline > :is(a, button) { text-decoration: underline; }
    .breadcrumbs > button { border: 0; font: inherit; cursor: pointer; }
    :where(.breadcrumbs > button) { background: none; }
    .breadcrumbs-chips > button { font-weight: 600; }
    .breadcrumbs-arrows { flex-wrap: nowrap; gap: 0; }
    .breadcrumbs-arrows > * { min-width: 0; margin: 0; margin-inline-start: -9px; padding-block: 8px; padding-inline: 22px 20px; border-radius: 0; background: var(--c-100); color: var(--c-on); font-weight: 500;
        clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%, 12px 50%); }
    .breadcrumbs-arrows > :not(:last-child) { margin-inline-end: 0; }
    .breadcrumbs-arrows > :first-child { margin-inline-start: 0; padding-inline-start: 12px; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%); }
    .breadcrumbs-arrows > :dir(rtl) { clip-path: polygon(100% 0,12px 0,0 50%,12px 100%,100% 100%,calc(100% - 12px) 50%); }
    .breadcrumbs-arrows > :first-child:dir(rtl) { clip-path: polygon(100% 0,12px 0,0 50%,12px 100%,100% 100%); }
    .breadcrumbs-arrows > a:hover { background: var(--c-200); text-decoration: none; }
    .breadcrumbs-arrows > [aria-current] { background: var(--c-200); color: var(--c-on); font-weight: 700; }
    .breadcrumbs-arrows > :not(:last-child)::after { content: none; }
    .breadcrumbs-current { --c-50: var(--fs-success-50); --c-100: var(--fs-success-100); }
    .breadcrumbs-chips > .breadcrumbs-current { color: color-mix(in srgb, var(--fs-success-100) 72%, var(--fs-text)); }
    .breadcrumbs > button > .yi { display: inline-block; }
    .breadcrumbs > button > .yi:not(:only-child) { margin-inline-start: 4px; }
    .breadcrumbs-chips > :not(:last-child) { margin-inline-end: 18px; }
    .breadcrumbs-chips > :not(:last-child)::after { inset-inline-start: calc(100% + 7px); }
}
`);

/**
 * Ruta de navegación: "Inicio › Productos › Zapatillas". El último es la página actual (resaltado, sin enlace).
 * Los elementos, con hijos <fs-breadcrumb-item> o con la propiedad items (que además admite options: un desplegable).
 * @attr variant - text (por defecto), underline, chips (cada uno en una etiqueta de color), arrows (flechas encadenadas)
 * @attr color-scheme - color de los enlaces, chips y flechas (primary por defecto)
 * @attr separator - chevron (por defecto), slash o cualquier texto ("›", "·")
 * @attr max-items - máximo visibles: el primero, "…" (con un menú con los que faltan) y los últimos
 * @attr scrollable - una sola línea con scroll horizontal, mostrando el final
 * @attr label - nombre de la navegación ("Ruta de navegación")
 * @slot start, end - delante y detrás de la ruta (p. ej. botones atrás / adelante)
 * @csspart nav, list, item, current, separator, menu, option
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires select - al pulsar un elemento u opción. detail: { index, item, option? }. preventDefault() evita que el enlace navegue
 * @example
 * <fs-breadcrumbs>
 *   <fs-breadcrumb-item href="/" icon="home">Inicio</fs-breadcrumb-item>
 *   <fs-breadcrumb-item href="/productos">Productos</fs-breadcrumb-item>
 *   <fs-breadcrumb-item>Zapatillas</fs-breadcrumb-item>
 * </fs-breadcrumbs>
 */
export class FsBreadcrumbs extends FastleElement {
    static upgradeProps = ['items'];
    static observedAttributes = ['variant', 'color-scheme', 'separator', 'max-items', 'scrollable', 'label'];
    static sheets = [breadcrumbsSheet];
    static parts = ['item', 'list', 'menu', 'nav', 'option', 'separator', 'icon'];
    private nav!: HTMLElement;
    private list!: HTMLOListElement;
    private menu!: HTMLDivElement;
    private _items: BreadcrumbItem[] | null = null;
    private mo?: MutationObserver;
    private stopMenu?: () => void;
    private menuAnchor?: HTMLElement;
    private onDoc = (e: Event) => { if (!e.composedPath().includes(this.menu) && !e.composedPath().includes(this.menuAnchor!)) this.closeMenu(); };

    protected render() {
        const nav = document.createElement('nav');
        nav.setAttribute('part', 'nav');
        nav.innerHTML = '<div class="breadcrumb-frame"><slot name="start"></slot><ol part="list"></ol><slot name="end"></slot></div>'
            + '<div class="breadcrumb-menu" part="menu" role="menu" popover="auto"></div>';
        this.shadowRoot!.append(nav);
        this.nav = nav;
        this.list = nav.querySelector('ol')!;
        this.menu = nav.querySelector('.breadcrumb-menu')!;
        this.menu.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'closed') this.cleanupMenu(); });
        this.menu.addEventListener('keydown', (e) => {
            const opts = Array.from(this.menu.querySelectorAll<HTMLElement>('.breadcrumb-option:not([aria-disabled="true"])'));
            const i = opts.indexOf(this.shadowRoot!.activeElement as HTMLElement);
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length]?.focus();
            } else if (e.key === 'Escape') { e.preventDefault(); this.closeMenu(); this.menuAnchor?.focus(); }
            else if (e.key === 'Tab') this.closeMenu();
        });
    }

    connectedCallback() {
        super.connectedCallback();
        if (!this.mo && typeof MutationObserver !== 'undefined') {
            // Los hijos son los datos: si cambian, se vuelve a pintar
            this.mo = new MutationObserver(() => this.refresh());
            this.mo.observe(this, { childList: true, subtree: true, characterData: true });
        }
    }
    disconnectedCallback() { this.mo?.disconnect(); this.mo = undefined; this.closeMenu(); }

    /** Vuelve a pintar (lo llaman los fs-breadcrumb-item al cambiar) */
    refresh() {
        if (!this.list || this.queued) return;
        // Se junta todo lo que cambie a la vez (y el texto del item, que llega después de conectarse)
        this.queued = true;
        queueMicrotask(() => { this.queued = false; this.update(); });
    }
    private queued = false;

    /** Los elementos: los de la propiedad items o, si no hay, los hijos fs-breadcrumb-item */
    private data(): BreadcrumbItem[] {
        if (this._items) return this._items;
        return Array.from(this.children).filter(c => c.localName === 'fs-breadcrumb-item').map(c => ({
            label: (c.textContent ?? '').trim(),
            href: c.getAttribute('href') ?? undefined,
            icon: c.getAttribute('icon') ?? undefined,
            colorScheme: c.getAttribute('color-scheme') ?? undefined,
            disabled: c.hasAttribute('disabled'),
        }));
    }

    protected update() {
        const items = this.data();
        const scheme = this.getAttribute('color-scheme');
        applyScheme(this.nav, scheme);
        this.nav.setAttribute('aria-label', this.getAttribute('label') ?? tr('Ruta de navegación', 'Breadcrumb'));
        const last = items.length - 1;
        const max = Number(this.getAttribute('max-items'));
        const collapse = max >= 2 && items.length > max;
        const tail = collapse ? items.length - (max - 1) : 1;
        type Entry = { item: BreadcrumbItem; index: number } | { hidden: { item: BreadcrumbItem; index: number }[] };
        const entries: Entry[] = collapse
            ? [{ item: items[0], index: 0 }, { hidden: items.slice(1, tail).map((item, i) => ({ item, index: i + 1 })) },
                ...items.slice(tail).map((item, i) => ({ item, index: tail + i }))]
            : items.map((item, index) => ({ item, index }));

        this.list.replaceChildren(...entries.map((entry, i) => {
            const li = document.createElement('li');
            if (i > 0) li.append(this.separatorEl());
            if ('hidden' in entry) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'breadcrumb-item';
                b.setAttribute('part', 'item');
                b.setAttribute('aria-label', tr('Mostrar ruta completa', 'Show full path'));
                b.setAttribute('aria-haspopup', 'menu');
                b.setAttribute('aria-expanded', 'false');
                b.innerHTML = this.getAttribute('variant') === 'arrows' ? '<span class="breadcrumb-label">…</span>' : MORE();
                const hidden = entry.hidden;
                const opts: BreadcrumbOption[] = hidden.map(({ item }) => ({ label: item.label, href: item.href, icon: item.icon, disabled: item.disabled }));
                b.addEventListener('click', () => this.openMenu(b, opts, (o) => {
                    const h = hidden[opts.indexOf(o)];
                    if (!this.emit('select', { index: h.index, item: h.item })) return false;
                    h.item.onPress?.();
                    return true;
                }));
                applyScheme(li, scheme);
                li.append(b);
                return li;
            }
            const { item, index } = entry;
            applyScheme(li, item.colorScheme ?? scheme);
            li.append(this.itemEl(item, index, index === last));
            return li;
        }));
        if (this.flag('scrollable')) requestAnimationFrame(() => { this.list.scrollLeft = this.list.scrollWidth; });
    }

    private separatorEl() {
        const s = document.createElement('span');
        s.className = 'breadcrumb-sep';
        s.setAttribute('part', 'separator');
        s.setAttribute('aria-hidden', 'true');
        const sep = this.getAttribute('separator') ?? 'chevron';
        if (sep === 'chevron') s.innerHTML = CHEVRON_RIGHT();
        else s.textContent = sep === 'slash' ? '/' : sep;
        return s;
    }

    private itemEl(item: BreadcrumbItem, index: number, current: boolean): HTMLElement {
        const hasOptions = !!item.options?.length;
        const pressable = !current && (!!item.href || !!item.onPress);
        let el: HTMLElement;
        if (hasOptions || (pressable && !item.href)) {
            const b = document.createElement('button');
            b.type = 'button';
            el = b;
        } else if (pressable) {
            const a = document.createElement('a');
            a.href = item.href!;
            el = a;
        } else el = document.createElement('span');
        el.className = current ? 'breadcrumb-item breadcrumb-current' : 'breadcrumb-item';
        el.setAttribute('part', current ? 'item current' : 'item');
        if (current) el.setAttribute('aria-current', 'page');
        if (item.disabled) { el.setAttribute('aria-disabled', 'true'); el.tabIndex = -1; }
        if (item.icon) el.append(iconNode(item.icon, 14));
        const label = document.createElement('span');
        label.className = 'breadcrumb-label';
        label.textContent = String(item.label);
        el.append(label);
        if (hasOptions) {
            const chev = document.createElement('span');
            chev.style.display = 'inline-flex';
            chev.innerHTML = CHEVRON_DOWN();
            el.append(chev);
            el.setAttribute('aria-haspopup', 'menu');
            el.setAttribute('aria-expanded', 'false');
            el.addEventListener('click', () => this.openMenu(el, item.options!, (o) => {
                if (!this.emit('select', { index, item, option: o })) return false;
                o.onPress?.();
                return true;
            }));
        } else if (pressable) {
            el.addEventListener('click', (e) => {
                if (!this.emit('select', { index, item })) { e.preventDefault(); return; }
                item.onPress?.();
            });
        }
        return el;
    }

    /**
     * Abre el menú (del "…" o de las options) debajo de su botón.
     * choose(opción, evento) decide qué pasa al elegir; devuelve false si se canceló (el enlace no navega)
     */
    private openMenu(anchor: HTMLElement, options: BreadcrumbOption[], choose: (o: BreadcrumbOption) => boolean) {
        if (this.menuAnchor === anchor && this.isMenuOpen()) { this.closeMenu(); return; }
        this.closeMenu();
        this.menuAnchor = anchor;
        this.menu.replaceChildren(...options.map((o) => {
            const el = document.createElement(o.href ? 'a' : 'button');
            if (o.href) el.setAttribute('href', o.href); else el.setAttribute('type', 'button');
            el.className = 'breadcrumb-option';
            el.setAttribute('part', 'option');
            el.setAttribute('role', o.selected != null ? 'menuitemradio' : 'menuitem');
            if (o.selected != null) el.setAttribute('aria-checked', String(!!o.selected));
            if (o.disabled) el.setAttribute('aria-disabled', 'true');
            el.tabIndex = -1;
            if (o.icon) el.append(iconNode(o.icon, 16));
            el.append(String(o.label));
            el.addEventListener('click', (e) => {
                if (o.disabled) { e.preventDefault(); return; }
                this.closeMenu();
                if (!choose(o)) e.preventDefault();
            });
            return el;
        }));
        anchor.setAttribute('aria-expanded', 'true');
        if (supportsPopover()) this.menu.setAttribute('popover', 'auto'); else this.menu.removeAttribute('popover');
        showPopover(this.menu);
        if (typeof window !== 'undefined') this.stopMenu = autoUpdate(anchor, this.menu, { placement: 'bottom-start', offset: 6 });
        if (!supportsPopover()) document.addEventListener('pointerdown', this.onDoc, true);
        (this.menu.querySelector('.breadcrumb-option:not([aria-disabled="true"])') as HTMLElement | null)?.focus();
    }

    private isMenuOpen() {
        return supportsPopover() ? this.menu.matches(':popover-open') : this.menu.style.display === 'block';
    }

    private closeMenu() {
        if (!this.menu) return;
        hidePopover(this.menu);
        this.cleanupMenu();
    }

    private cleanupMenu() {
        this.stopMenu?.();
        this.stopMenu = undefined;
        this.menuAnchor?.setAttribute('aria-expanded', 'false');
        if (typeof document !== 'undefined') document.removeEventListener('pointerdown', this.onDoc, true);
    }

    /** Los elementos como datos (en lugar de hijos): [{ label, href, onPress, icon, options, colorScheme, disabled }] */
    get items(): BreadcrumbItem[] { return this.data(); }
    set items(v: BreadcrumbItem[] | null) { this._items = v; if (this.list) this.update(); }
}

define('fs-breadcrumb-item', FsBreadcrumbItem);
define('fs-breadcrumbs', FsBreadcrumbs);

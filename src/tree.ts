import { arrowKey, tr } from './i18n';
import { FastleElement, applyScheme, css, define, focusRing, parseJson, setAttr } from './utils/base';
import { iconHtml, iconSvg } from './utils/icons';
import { schemeCss } from './utils/scheme';
import { createComponentSheet } from './utils/styles';
import { normalize } from './utils/helpers';

/** Un elemento del árbol: con la propiedad `items` o con hijos <fs-tree-item> */
export interface TreeItem {
    label: string;
    /** Por defecto, el label */
    value?: string | number;
    icon?: string;
    children?: TreeItem[];
    /** Empieza abierto */
    open?: boolean;
    disabled?: boolean;
    /** Tiene hijos que aún no están: al abrirlo se piden con loadChildren */
    lazy?: boolean;
}

type Node = { item: TreeItem; id: string; level: number; parent: Node | null; children: Node[]; at: number; of: number };

const treeSheet = createComponentSheet(css`
:host{display:block}
.tree{--fs:14px;--row:32px;margin:0;padding:0;list-style:none;font-size:var(--fs);color:var(--fs-text)}
.tree-sm{--fs:12px;--row:26px}
.tree-lg{--fs:16px;--row:40px}
${schemeCss('tree')}
.tree-row{display:flex;align-items:center;gap:6px;min-height:var(--row);padding-inline:calc(var(--level,0) * 18px + 4px) 8px;border-radius:calc(var(--fs-radius) - 2px);cursor:pointer;outline:none;
  user-select:none;transition:background-color var(--fs-duration)}
.tree-row:hover{background:var(--fs-hover,var(--fs-surface-50))}
.tree-row:focus-visible{${focusRing}}
.tree-row[aria-selected="true"]:not([aria-checked]){background:color-mix(in srgb,var(--c-100) 12%,transparent);color:var(--c-100);font-weight:600}
.tree-row[aria-disabled="true"]{opacity:.45;cursor:not-allowed}
.tree-arrow{flex:none;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;color:var(--fs-text-muted);transition:rotate var(--fs-duration)}
.tree-row[aria-expanded="true"] > .tree-arrow{rotate:90deg}
.tree-row[aria-expanded="true"] > .tree-arrow:dir(rtl){rotate:-90deg}
.tree-icon{flex:none;display:inline-flex;color:var(--fs-text-muted)}
.tree-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tree-check{flex:none;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:1px solid var(--fs-silver-100);border-radius:4px;background:var(--fs-surface);color:transparent}
.tree-row[aria-checked="true"] > .tree-check,.tree-row[aria-checked="mixed"] > .tree-check{border-color:var(--c-100);background:var(--c-100);color:var(--c-on)}
.tree-row[aria-checked="mixed"] > .tree-check svg{display:none}
.tree-row[aria-checked="mixed"] > .tree-check::before{content:"";width:10px;height:2px;border-radius:1px;background:currentColor}
/* lines: una línea por nivel */
.tree-lines .tree-row{background-image:repeating-linear-gradient(var(--way,90deg),transparent 0 12px,var(--fs-border) 12px 13px,transparent 13px 18px);background-size:calc(var(--level,0) * 18px) 100%;
  background-repeat:no-repeat;background-position:0 0;border-radius:0}
.tree-lines .tree-row:dir(rtl){--way:-90deg;background-position:100% 0}
.tree-empty{padding:12px;color:var(--fs-text-subtle);text-align:center}
@keyframes fs-tree-wait{50%{opacity:.35}}
.tree-row[aria-busy="true"] > .tree-arrow{animation:fs-tree-wait 1s infinite}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <ul class="tree"><li><details open><summary>src</summary><ul><li><a href="#">index.ts</a></li></ul></details></li></ul> */
    .tree ul { margin: 0; padding: 0; padding-inline-start: 18px; list-style: none; }
    .tree li > :is(summary, a, button, label, span), .tree summary { box-sizing: border-box; display: flex; align-items: center; gap: 6px; width: 100%; min-height: var(--row); padding: 0 8px; padding-inline-start: 28px;
        border: 0; border-radius: calc(var(--fs-radius) - 2px); background: none; color: inherit; font: inherit; text-align: start; text-decoration: none; cursor: pointer; list-style: none; }
    .tree summary { padding-inline-start: 4px; }
    .tree summary::-webkit-details-marker { display: none; }
    .tree summary::before { content: ""; flex: none; width: 6px; height: 6px; margin: 0 6px; border: solid var(--fs-text-muted); border-width: 2px 2px 0 0; rotate: 45deg; transition: rotate var(--fs-duration); }
    .tree summary:dir(rtl)::before { rotate: -135deg; }
    .tree details[open] > summary::before { rotate: 135deg; }
    .tree :is(summary, li > a, li > button, li > label):hover { background: var(--fs-hover, var(--fs-surface-50)); }
    .tree :is(summary, a, button):focus-visible, .tree label:has(:focus-visible) { outline: 2px solid var(--c-100); outline-offset: -2px; }
    .tree li > [aria-current]:not([aria-current="false"]) { background: color-mix(in srgb, var(--c-100) 12%, transparent); color: var(--c-100); font-weight: 600; }
    .tree .yi { color: var(--fs-text-muted); font-size: 16px; }
    .tree input[type="checkbox"] { margin: 0; accent-color: var(--c-100); width: 16px; height: 16px; }
    .tree-lines ul { margin-inline-start: 12px; padding-inline-start: 5px; border-inline-start: 1px solid var(--fs-border); }
}
`);

const itemSheet = createComponentSheet(css`:host{display:none!important}`);

/**
 * Un elemento de <fs-tree>, escrito como hijo. Dentro pueden ir otros fs-tree-item.
 * @attr label - el texto (por defecto, el que tenga dentro)
 * @attr value - su valor (por defecto, el label)
 * @attr icon - icono de youricons
 * @attr open, disabled
 * @attr lazy - sus hijos se piden al abrirlo (loadChildren)
 * @example <fs-tree-item label="src" icon="folder" open><fs-tree-item label="index.ts"></fs-tree-item></fs-tree-item>
 */
export class FsTreeItem extends FastleElement {
    static observedAttributes = ['label', 'value', 'icon', 'open', 'disabled', 'lazy'];
    static sheets = [itemSheet];
    protected render() { }
}

const readItems = (root: Element): TreeItem[] => Array.from(root.children).filter((el) => el.localName === 'fs-tree-item').map((el) => {
    const own = [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent).join('').trim();
    return {
        label: el.getAttribute('label') ?? own, value: el.getAttribute('value') ?? undefined, icon: el.getAttribute('icon') ?? undefined,
        open: el.hasAttribute('open'), disabled: el.hasAttribute('disabled'), lazy: el.hasAttribute('lazy'), children: readItems(el),
    };
});

/**
 * Árbol de carpetas, categorías o permisos. Los datos van en `items` o con hijos fs-tree-item. Solo se pinta lo que está abierto.
 * Teclado: flechas arriba y abajo, derecha abre, izquierda cierra, Inicio, Fin, y al escribir va a lo que empieza así.
 * @attr selectable - single (por defecto): se elige uno. multiple: casillas; marcar una carpeta marca lo de dentro
 * @attr value - lo elegido (con multiple, separado por comas)
 * @attr lines - una línea por cada nivel
 * @attr size - sm, md (por defecto), lg
 * @attr color-scheme - primary (por defecto), success…
 * @attr label - nombre para lectores de pantalla
 * @slot - los fs-tree-item
 * @csspart base, row, label, icon, arrow, check
 * @fires change - al elegir. detail: { value, item } (con multiple, value es la lista de los elementos sin hijos marcados)
 * @fires node-toggle - al abrir o cerrar (cancelable). detail: { value, open, item }
 * @example
 * <fs-tree>
 *   <fs-tree-item label="src" open>
 *     <fs-tree-item label="index.ts"></fs-tree-item>
 *   </fs-tree-item>
 * </fs-tree>
 */
export class FsTree extends FastleElement {
    static upgradeProps = ['items', 'value', 'loadChildren'];
    static observedAttributes = ['selectable', 'value', 'lines', 'size', 'color-scheme', 'label'];
    static sheets = [treeSheet];
    static parts = ['base', 'row', 'label', 'icon', 'arrow', 'check'];
    static root = 'tree';
    static variants = { size: '', lines: true };
    private el!: HTMLDivElement;
    private _items: TreeItem[] | null = null;
    private roots: Node[] = [];
    private opened = new Set<string>();
    /** Los que ya se han visto: open solo cuenta la primera vez */
    private seen = new Set<string>();
    private busy = new Set<string>();
    private chosen: Set<string> | null = null;
    private focused = '';
    private typed = '';
    private timer: ReturnType<typeof setTimeout> | undefined;
    private observer: MutationObserver | null = null;

    /** Pide los hijos de un elemento con lazy la primera vez que se abre */
    loadChildren: ((item: TreeItem) => Promise<TreeItem[]>) | null = null;

    protected render() {
        this.el = document.createElement('div');
        this.el.className = 'tree';
        this.el.setAttribute('part', 'base');
        this.el.setAttribute('role', 'tree');
        this.shadowRoot!.append(this.el);
        this.el.addEventListener('click', (e) => {
            const node = this.nodeFrom(e);
            if (!node) return;
            this.focused = node.id;
            if (this.isBranch(node) && ((e.target as Element).closest('.tree-arrow') || !this.multiple)) this.toggle(node);
            if (!(e.target as Element).closest('.tree-arrow')) this.pick(node);
            this.paint();
        });
        this.el.addEventListener('keydown', (e) => this.onKey(e));
    }

    connectedCallback() {
        super.connectedCallback();
        this.observer ??= new MutationObserver((changes) => { if (changes.some(({ target, type }) => target !== this || type === 'childList')) this.read(); });
        this.observer.observe(this, { childList: true, subtree: true, attributes: true, characterData: true });
        queueMicrotask(() => { if (this.isConnected) this.read(); });
    }
    disconnectedCallback() { this.observer?.disconnect(); clearTimeout(this.timer); }

    /** Los elementos: [{ label, value, icon, children }] */
    get items(): TreeItem[] { return this._items ?? readItems(this); }
    set items(v: TreeItem[]) { this._items = v ? parseJson<TreeItem[]>(v, []) : null; this.ensureRendered(); this.read(); }

    private get multiple() { return this.getAttribute('selectable') === 'multiple'; }
    /** Lo elegido: un texto, o una lista con selectable="multiple" */
    get value(): string | string[] {
        const list = [...this.selection()];
        return this.multiple ? list : list[0] ?? '';
    }
    set value(v: string | string[] | null) {
        this.chosen = new Set((Array.isArray(v) ? v : v == null || v === '' ? [] : this.multiple ? String(v).split(',') : [v]).map((x) => String(x).trim()));
        if (this.el) this.read();
    }
    private selection(): Set<string> {
        if (this.chosen) return this.chosen;
        const text = this.getAttribute('value') ?? '';
        return new Set((this.multiple ? text.split(',') : [text]).map((x) => x.trim()).filter(Boolean));
    }

    private valueOf(node: Node) { return String(node.item.value ?? node.item.label); }
    private isBranch(node: Node) { return node.children.length > 0 || !!node.item.lazy; }
    private isOpen(node: Node) { return this.opened.has(node.id) && node.children.length > 0; }
    private *all(list = this.roots): Generator<Node> { for (const node of list) { yield node; yield* this.all(node.children); } }
    private leaves(node: Node): Node[] { return node.children.length ? node.children.flatMap((child) => this.leaves(child)) : [node]; }

    /** Los datos han cambiado: se conserva lo que estaba abierto */
    private read() {
        const build = (list: TreeItem[], parent: Node | null): Node[] => list.map((item, at) => {
            const node: Node = { item, id: `${parent ? `${parent.id}/` : ''}${item.value ?? item.label}`, level: parent ? parent.level + 1 : 0, parent, children: [], at: at + 1, of: list.length };
            if (!this.seen.has(node.id)) { this.seen.add(node.id); if (item.open) this.opened.add(node.id); }
            node.children = build(item.children ?? [], node);
            return node;
        });
        this.roots = build(this.items, null);
        // Marcar una carpeta es marcar lo que tiene dentro
        if (this.multiple) {
            const chosen = this.selection();
            for (const node of this.all()) if (node.children.length && chosen.has(this.valueOf(node))) {
                chosen.delete(this.valueOf(node));
                for (const leaf of this.leaves(node)) chosen.add(this.valueOf(leaf));
                this.chosen = chosen;
            }
        }
        this.paint();
    }

    protected update() {
        applyScheme(this.el, this.getAttribute('color-scheme'), null);
        setAttr(this.el, 'aria-label', this.getAttribute('label') ?? tr('Árbol', 'Tree'));
        this.el.setAttribute('aria-multiselectable', String(this.multiple));
        this.read();
    }
    attributeChangedCallback(name: string) {
        if (name === 'value') this.chosen = null;
        super.attributeChangedCallback(name);
    }

    private visible(): Node[] {
        const out: Node[] = [];
        const go = (list: Node[]) => { for (const node of list) { out.push(node); if (this.isOpen(node)) go(node.children); } };
        go(this.roots);
        return out;
    }

    private stateOf(node: Node, chosen: Set<string>): 'true' | 'false' | 'mixed' {
        const leaves = this.leaves(node), on = leaves.filter((leaf) => chosen.has(this.valueOf(leaf))).length;
        return on === 0 ? 'false' : on === leaves.length ? 'true' : 'mixed';
    }

    private paint() {
        const list = this.visible(), chosen = this.selection(), rows = new Map(Array.from(this.el.querySelectorAll<HTMLElement>('.tree-row')).map((row) => [row.dataset.id!, row]));
        const hadFocus = this.shadowRoot!.activeElement !== null;
        if (!list.some((node) => node.id === this.focused)) this.focused = (list.find((node) => chosen.has(this.valueOf(node))) ?? list[0])?.id ?? '';
        const next = list.map((node) => {
            const { item, id } = node;
            const row = rows.get(id) ?? document.createElement('div');
            row.className = 'tree-row';
            row.dataset.id = id;
            row.setAttribute('part', 'row');
            row.setAttribute('role', 'treeitem');
            row.style.setProperty('--level', String(node.level));
            setAttr(row, 'aria-level', node.level + 1);
            setAttr(row, 'aria-posinset', node.at);
            setAttr(row, 'aria-setsize', node.of);
            setAttr(row, 'aria-expanded', this.isBranch(node) ? this.isOpen(node) : null);
            setAttr(row, 'aria-disabled', item.disabled ? true : null);
            setAttr(row, 'aria-busy', this.busy.has(id) ? true : null);
            setAttr(row, 'aria-checked', this.multiple ? this.stateOf(node, chosen) : null);
            setAttr(row, 'aria-selected', this.multiple ? null : chosen.has(this.valueOf(node)));
            row.tabIndex = id === this.focused ? 0 : -1;
            const look = JSON.stringify([item.label, item.icon, this.isBranch(node), this.multiple]);
            if (row.dataset.look !== look) {
                row.dataset.look = look;
                row.innerHTML = `<span class="tree-arrow" part="arrow">${this.isBranch(node) ? iconSvg('chevron-right', 14) : ''}</span>`
                    + (this.multiple ? `<span class="tree-check" part="check">${iconSvg('check', 13, { weight: 3.5 })}</span>` : '')
                    + (item.icon ? `<span class="tree-icon">${iconHtml(item.icon, 16)}</span>` : '') + '<span class="tree-label" part="label"></span>';
                row.lastElementChild!.textContent = item.label;
            }
            return row;
        });
        // Solo se mueve lo que cambia de sitio: así el foco no se pierde
        for (const row of rows.values()) if (!next.includes(row)) row.remove();
        this.el.querySelector('.tree-empty')?.remove();
        next.forEach((row, i) => { if (this.el.children[i] !== row) this.el.insertBefore(row, this.el.children[i] ?? null); });
        if (!next.length) this.el.innerHTML = `<div class="tree-empty">${tr('Sin datos', 'No data')}</div>`;
        if (hadFocus) this.focusRow();
    }

    private focusRow() { this.el.querySelector<HTMLElement>('.tree-row[tabindex="0"]')?.focus(); }
    private nodeFrom(e: Event) {
        const id = (e.target as Element).closest<HTMLElement>('.tree-row')?.dataset.id;
        return id === undefined ? undefined : this.visible().find((node) => node.id === id);
    }

    private pick(node: Node) {
        if (node.item.disabled) return;
        const chosen = new Set(this.selection());
        if (this.multiple) {
            const leaves = this.leaves(node).filter((leaf) => leaf === node || !leaf.item.disabled), on = !leaves.every((leaf) => chosen.has(this.valueOf(leaf)));
            for (const leaf of leaves) if (on) chosen.add(this.valueOf(leaf)); else chosen.delete(this.valueOf(leaf));
        } else {
            if (chosen.has(this.valueOf(node))) return;
            chosen.clear();
            chosen.add(this.valueOf(node));
        }
        this.chosen = chosen;
        this.emit('change', { value: this.value, item: node.item });
    }

    private toggle(node: Node, open = !this.isOpen(node)) {
        if (node.item.disabled || !this.isBranch(node) || open === this.isOpen(node) || this.busy.has(node.id)) return;
        if (!this.emit('node-toggle', { value: this.valueOf(node), open, item: node.item })) return;
        if (!open) this.opened.delete(node.id);
        else if (node.item.lazy && !node.children.length) { void this.fetch(node); return; }
        else this.opened.add(node.id);
        this.paint();
    }

    private async fetch(node: Node) {
        if (!this.loadChildren) return;
        this.busy.add(node.id);
        this.paint();
        try {
            // Con hijos escritos en el HTML, se pasa a trabajar con los datos
            this._items ??= this.roots.map(({ item }) => item);
            node.item.children = await this.loadChildren(node.item);
            node.item.lazy = false;
            this.opened.add(node.id);
        } catch (error) { console.error('fs-tree:', error); }
        this.busy.delete(node.id);
        this.read();
    }

    private onKey(e: KeyboardEvent) {
        this.focused = this.nodeFrom(e)?.id ?? this.focused;
        const list = this.visible(), at = list.findIndex((node) => node.id === this.focused), node = list[at];
        if (!node || e.ctrlKey || e.metaKey || e.altKey) return;
        const go = (to?: Node) => { if (to) { this.focused = to.id; this.paint(); this.focusRow(); } };
        const key = arrowKey(e, this);
        if (key === 'ArrowDown') go(list[at + 1]);
        else if (key === 'ArrowUp') go(list[at - 1]);
        else if (key === 'Home') go(list[0]);
        else if (key === 'End') go(list[list.length - 1]);
        else if (key === 'ArrowRight') { if (this.isOpen(node)) go(node.children[0]); else this.toggle(node); }
        else if (key === 'ArrowLeft') { if (this.isOpen(node)) this.toggle(node); else if (node.parent) go(node.parent); }
        else if (key === 'Enter' || key === ' ') { this.pick(node); if (key === 'Enter') this.toggle(node); this.paint(); }
        else if (key.length === 1) {
            clearTimeout(this.timer);
            this.timer = setTimeout(() => { this.typed = ''; }, 500);
            this.typed += normalize(key);
            const from = this.typed.length > 1 ? at : at + 1;
            go([...list.slice(from), ...list.slice(0, from)].find(({ item }) => normalize(item.label).startsWith(this.typed)));
        } else return;
        e.preventDefault();
    }

    /** Abre todo (lo que ya esté cargado) */
    expandAll() { for (const node of this.all()) if (node.children.length) this.opened.add(node.id); this.paint(); }
    /** Cierra todo */
    collapseAll() { this.opened.clear(); this.paint(); }
}

define('fs-tree-item', FsTreeItem);
define('fs-tree', FsTree);

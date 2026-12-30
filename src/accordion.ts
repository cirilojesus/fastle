import { FastleElement, css, define } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { FsCollapse } from './collapse';

/**
 * Un panel de <fs-accordion>. Es un fs-collapse (mismos atributos, slots y eventos): label, slot="trigger", icon…
 * @example <fs-accordion-item label="¿Hacéis envíos?">Sí, a toda España.</fs-accordion-item>
 */
export class FsAccordionItem extends FsCollapse {
    connectedCallback() {
        super.connectedCallback();
        // El acordeón aplica default-index y lo que heredan los items en cuanto están
        const parent = this.parentElement;
        if (parent instanceof FsAccordion) parent.refresh();
    }
}

const toList = (v: string | number | number[] | null | undefined): number[] => {
    if (v == null || v === '') return [];
    if (Array.isArray(v)) return v.filter(n => n >= 0);
    if (typeof v === 'number') return v < 0 ? [] : [v];
    return v.split(/[\s,]+/).map(Number).filter(n => Number.isInteger(n) && n >= 0);
};

const INHERITED = ['variant', 'size', 'color-scheme'];

const accordionSheet = createComponentSheet(css`
:host{display:block}
.accordion{display:flex;flex-direction:column;gap:8px}
`);

/**
 * Lista de paneles que se abren y se cierran (fs-accordion-item):
 * por defecto abrir uno cierra el anterior; con allow-multiple pueden estar varios abiertos.
 * Teclado: flechas arriba / abajo, Inicio y Fin para moverse entre los botones.
 * @attr allow-multiple - permite varios abiertos a la vez
 * @attr default-index - índice (o índices separados por comas) abiertos al empezar: "0" o "0,2"
 * @attr variant, size, color-scheme - se pasan a los items que no tengan el suyo
 * @slot - los fs-accordion-item
 * @csspart base
 * @fires fs-change - al abrir o cerrar un item. detail: { index } (número, -1 si ninguno; lista con
 *   allow-multiple). preventDefault() lo impide. Con prefijo: el change nativo de los campos de dentro también llega aquí
 * @example
 * <fs-accordion default-index="0">
 *   <fs-accordion-item label="Envíos">…</fs-accordion-item>
 *   <fs-accordion-item label="Devoluciones">…</fs-accordion-item>
 * </fs-accordion>
 */
export class FsAccordion extends FastleElement {
    static upgradeProps = ['index'];
    static observedAttributes = ['allow-multiple', 'variant', 'size', 'color-scheme'];
    static sheets = [accordionSheet];
    static parts = ['base'];
    private initialized = false;
    private pending: number[] = [];

    protected render() {
        const a = document.createElement('div');
        a.className = 'accordion';
        a.setAttribute('part', 'base');
        a.innerHTML = '<slot></slot>';
        this.shadowRoot!.append(a);
        a.querySelector('slot')!.addEventListener('slotchange', () => this.update());

        // Los items avisan (toggle) antes de abrirse o cerrarse: el acordeón decide
        this.addEventListener('toggle', (e) => {
            const item = e.target as FsAccordionItem;
            if (!(item instanceof FsAccordionItem) || item.parentElement !== this) return;
            const items = this.items;
            const i = items.indexOf(item);
            const open = (e as unknown as CustomEvent).detail?.open as boolean;
            const current = this.openList();
            const next = open
                ? (this.multiple ? [...current.filter(x => x !== i), i] : [i])
                : current.filter(x => x !== i);
            if (!this.emit('fs-change', { index: this.multiple ? next : (next[0] ?? -1) })) { e.preventDefault(); return; }
            // Al abrir uno (sin allow-multiple), se cierran los demás
            if (open && !this.multiple) items.forEach((it, j) => { if (j !== i) it.open = false; });
        });

        this.addEventListener('keydown', (e) => {
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
            const items = this.items.filter(it => !it.disabled);
            const i = items.indexOf(e.target as FsAccordionItem);
            if (i < 0 || !items.length) return;
            e.preventDefault();
            const n = items.length;
            const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
            items[j].focus();
        });
    }

    protected update() {
        const items = this.items;
        for (const it of items) {
            for (const name of INHERITED) {
                const own = it.hasAttribute(name) && it.dataset[`fsAcc${name.replace('-', '')}`] === undefined;
                if (own) continue;
                const v = this.getAttribute(name);
                const key = `fsAcc${name.replace('-', '')}`;
                if (v === null) { if (it.dataset[key] !== undefined) { it.removeAttribute(name); delete it.dataset[key]; } }
                else { it.setAttribute(name, v); it.dataset[key] = ''; }
            }
        }
        // default-index: cada item se abre en cuanto existe (el HTML puede llegar poco a poco)
        if (!this.initialized) {
            this.initialized = true;
            const start = toList(this.getAttribute('default-index'));
            this.pending = this.multiple ? start : start.slice(0, 1);
        }
        if (this.pending.length) {
            this.pending = this.pending.filter(i => {
                if (!items[i]) return true;
                items[i].open = true;
                return false;
            });
        }
    }

    /** Vuelve a mirar los items (lo llaman al conectarse) */
    refresh() { if (this.shadowRoot?.firstChild) this.update(); }

    private get multiple() { return this.flag('allow-multiple'); }
    /** Los items (hijos directos) */
    get items(): FsAccordionItem[] {
        return Array.from(this.children).filter((c): c is FsAccordionItem => c instanceof FsAccordionItem);
    }
    private openList() { return this.items.map((it, i) => (it.open ? i : -1)).filter(i => i >= 0); }
    private setOpen(list: number[]) { this.items.forEach((it, i) => { it.open = list.includes(i); }); }

    /** Índice abierto (-1 si ninguno) o, con allow-multiple, la lista de abiertos. Asignarlo los abre sin lanzar eventos */
    get index(): number | number[] {
        const list = this.openList();
        return this.multiple ? list : (list[0] ?? -1);
    }
    set index(v: number | number[]) {
        const list = toList(v);
        this.initialized = true;
        this.pending = [];
        this.setOpen(this.multiple ? list : list.slice(0, 1));
    }
}

define('fs-accordion-item', FsAccordionItem);
define('fs-accordion', FsAccordion);

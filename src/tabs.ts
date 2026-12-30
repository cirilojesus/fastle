import { arrowKey } from './i18n';
import { FastleElement, applyScheme, css, define, setAttr } from './utils/base';
import { setIcon } from './utils/icons';
import { schemeCss } from './utils/scheme';
import { createComponentSheet } from './utils/styles';

const tabsSheet = createComponentSheet(css`
:host{display:block;min-width:0}
.tabs{--fs:14px;--py:10px;--px:14px}
.tabs-sm{--fs:12px;--py:7px;--px:10px}
.tabs-lg{--fs:16px;--py:13px;--px:18px}
${schemeCss('tabs')}
.tabs-list{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;box-shadow:inset 0 -1px var(--fs-border)}
.tabs-list::-webkit-scrollbar{display:none}
.tabs-tab{appearance:none;margin:0;border:0;background:none;flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:var(--py) var(--px);
  font:600 var(--fs)/1.3 var(--fs-font);color:var(--fs-text-muted);white-space:nowrap;cursor:pointer;outline:none;border-radius:var(--fs-radius) var(--fs-radius) 0 0;
  transition:color var(--fs-duration),background-color var(--fs-duration),box-shadow var(--fs-duration)}
.tabs-tab:hover{color:var(--fs-text)}
.tabs-tab:is([aria-selected="true"],:has(> input:checked)){color:var(--c-100);box-shadow:inset 0 -2px var(--c-100)}
.tabs-tab:is(:focus-visible,:has(> input:focus-visible)){outline:2px solid var(--c-100);outline-offset:-2px;border-radius:var(--fs-radius)}
.tabs-tab:is([aria-disabled="true"],:has(> input:disabled)){opacity:.45;cursor:not-allowed}
.tabs-tab .yi{font-size:16px}
.tabs-icon{display:inline-flex}
.tabs-icon:empty{display:none}
/* pill: la elegida, rellena. box: todas en una caja gris y la elegida blanca */
.tabs-pill .tabs-list,.tabs-box .tabs-list{box-shadow:none}
:is(.tabs-pill,.tabs-box) .tabs-tab{border-radius:var(--fs-radius)}
.tabs-pill .tabs-tab:hover{background:var(--fs-hover,var(--fs-surface-50))}
.tabs-pill .tabs-tab:is([aria-selected="true"],:has(> input:checked)){background:var(--c-100);color:var(--c-on);box-shadow:none}
.tabs-box .tabs-list{width:fit-content;max-width:100%;padding:4px;border-radius:calc(var(--fs-radius) + 4px);background:var(--fs-surface-50)}
.tabs-box .tabs-tab{--shrink:4px;padding-block:calc(var(--py) - var(--shrink))}
.tabs-box .tabs-tab:is([aria-selected="true"],:has(> input:checked)){background:var(--fs-surface);color:var(--fs-text);box-shadow:var(--fs-shadow-1,0 1px 2px #0000001f)}
/* Repartidas a todo el ancho */
.tabs-full .tabs-list{width:auto}
.tabs-full .tabs-tab{flex:1}
/* side: las pestañas a un lado */
.tabs-side{display:flex;gap:16px;align-items:flex-start}
.tabs-side > .tabs-list{flex:none;flex-direction:column;box-shadow:inset -1px 0 var(--fs-border)}
.tabs-side > .tabs-list:dir(rtl){box-shadow:inset 1px 0 var(--fs-border)}
.tabs-side.tabs-box > .tabs-list,.tabs-side.tabs-pill > .tabs-list{box-shadow:none}
.tabs-side > .tabs-list .tabs-tab{justify-content:flex-start}
.tabs-side:not(.tabs-pill,.tabs-box) > .tabs-list .tabs-tab{border-radius:0;border-inline-end:2px solid transparent;box-shadow:none}
.tabs-side:not(.tabs-pill,.tabs-box) > .tabs-list .tabs-tab:is([aria-selected="true"],:has(> input:checked)){border-color:var(--c-100)}
.tabs-body{min-width:0;flex:1}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <div class="tabs">
         <div class="tabs-list"><label class="tabs-tab"><input type="radio" name="t" checked>Uno</label>…</div>
         <div class="tabs-panel">…</div>…
       </div>  La pestaña 1 enseña el panel 1. Son radios: las flechas del teclado ya funcionan */
    .tabs-tab > input { position: absolute; opacity: 0; pointer-events: none; }
    .tabs-tab { position: relative; }
    .tabs-panel { display: none; padding-top: 14px; min-width: 0; }
    ${Array.from({ length: 10 }, (_, i) => `.tabs:has(> .tabs-list > .tabs-tab:nth-child(${i + 1}) > input:checked) > .tabs-panel:nth-child(${i + 2})`).join(', ')} { display: block; }
    .tabs-side > .tabs-panel { flex: 1; padding-top: 0; }
}
`);

const tabSheet = createComponentSheet(css`
:host(fs-tab){display:block;padding-top:14px;outline:none}
:host(fs-tab:not([active])){display:none!important}
:host(fs-tab[side]){padding-top:0}
`);

/**
 * Una pestaña de <fs-tabs>: su label sale arriba y lo de dentro es su panel.
 * @attr label - el texto de la pestaña
 * @attr value - para elegirla por su nombre (por defecto, su posición: 0, 1…)
 * @attr icon - icono de youricons delante del texto
 * @attr disabled - no se puede elegir
 * @slot - el contenido del panel
 * @example <fs-tab label="Perfil" icon="user">…</fs-tab>
 */
export class FsTab extends FastleElement {
    static observedAttributes = ['label', 'value', 'icon', 'disabled'];
    static sheets = [tabSheet];
    protected render() { this.shadowRoot!.append(document.createElement('slot')); }
    protected update() { (this.parentElement as FsTabs | null)?.refresh?.(); }
    connectedCallback() { super.connectedCallback(); this.setAttribute('role', 'tabpanel'); }
}

/**
 * Pestañas: cada <fs-tab> es una pestaña con su panel. Solo se ve el de la elegida; los demás siguen en la página, con lo que lleven escrito.
 * Teclado: flechas, Inicio y Fin.
 * @attr value - la pestaña elegida: el value de su fs-tab o su posición (la primera por defecto)
 * @attr variant - line (por defecto), pill, box
 * @attr side - las pestañas a un lado, una debajo de otra
 * @attr full - repartidas a todo el ancho
 * @attr size - sm, md (por defecto), lg
 * @attr color-scheme - primary (por defecto), success, danger…
 * @attr label - nombre del grupo para lectores de pantalla
 * @slot - los fs-tab
 * @csspart base, list, tab, icon
 * @fires tab-change - al elegir otra (cancelable). detail: { value, index }
 * @example
 * <fs-tabs>
 *   <fs-tab label="Perfil">…</fs-tab>
 *   <fs-tab label="Seguridad">…</fs-tab>
 * </fs-tabs>
 */
export class FsTabs extends FastleElement {
    static upgradeProps = ['value'];
    static observedAttributes = ['value', 'variant', 'side', 'full', 'size', 'color-scheme', 'label'];
    static sheets = [tabsSheet];
    static parts = ['base', 'list', 'tab', 'icon'];
    static root = 'tabs';
    static variants = { variant: '', size: '', side: true, full: true };
    private base!: HTMLDivElement;
    private list!: HTMLDivElement;

    protected render() {
        const base = document.createElement('div');
        base.className = 'tabs';
        base.setAttribute('part', 'base');
        base.innerHTML = '<div class="tabs-list" part="list" role="tablist"></div><div class="tabs-body"><slot></slot></div>';
        this.shadowRoot!.append(base);
        this.base = base;
        this.list = base.querySelector('.tabs-list')!;
        base.querySelector('slot')!.addEventListener('slotchange', () => this.update());
        this.list.addEventListener('click', (e) => {
            const button = (e.target as Element).closest<HTMLElement>('.tabs-tab');
            if (button) this.choose(this.buttons.indexOf(button));
        });
        this.list.addEventListener('keydown', (e) => {
            const key = arrowKey(e, this), usable = this.tabs.map((tab, i) => (tab.hasAttribute('disabled') ? -1 : i)).filter((i) => i >= 0);
            const at = usable.indexOf(this.buttons.indexOf(e.target as HTMLElement)), n = usable.length;
            const next = key === 'ArrowRight' || key === 'ArrowDown' ? (at + 1) % n : key === 'ArrowLeft' || key === 'ArrowUp' ? (at - 1 + n) % n
                : key === 'Home' ? 0 : key === 'End' ? n - 1 : -1;
            if (next < 0 || !n) return;
            e.preventDefault();
            this.choose(usable[next]);
            this.buttons[usable[next]]?.focus();
        });
    }

    /** Los fs-tab */
    get tabs(): FsTab[] { return Array.from(this.children).filter((el): el is FsTab => el.localName === 'fs-tab'); }
    private get buttons() { return Array.from(this.list.children) as HTMLElement[]; }
    private nameOf(tab: Element, i: number) { return tab.getAttribute('value') ?? String(i); }

    /** La posición de la elegida (-1 si no hay ninguna) */
    get index(): number {
        const tabs = this.tabs, value = this.getAttribute('value');
        const at = value === null ? -1 : tabs.findIndex((tab, i) => this.nameOf(tab, i) === value);
        return at >= 0 ? at : tabs.findIndex((tab) => !tab.hasAttribute('disabled'));
    }
    /** La pestaña elegida */
    get value(): string { const i = this.index; return i < 0 ? '' : this.nameOf(this.tabs[i], i); }
    set value(v: string | number) { setAttr(this, 'value', v); }

    private choose(index: number) {
        const tab = this.tabs[index];
        if (!tab || tab.hasAttribute('disabled') || index === this.index) return;
        const value = this.nameOf(tab, index);
        if (this.emit('tab-change', { value, index })) this.value = value;
    }

    /** Vuelve a leer los fs-tab (lo llaman ellos al cambiar) */
    refresh() { if (this.list) this.update(); }

    protected update() {
        applyScheme(this.base, this.getAttribute('color-scheme'), null);
        setAttr(this.list, 'aria-label', this.getAttribute('label'));
        this.list.setAttribute('aria-orientation', this.flag('side') ? 'vertical' : 'horizontal');
        const tabs = this.tabs, current = this.index, buttons = this.buttons;
        tabs.forEach((tab, i) => {
            let button = buttons[i];
            if (!button) {
                button = document.createElement('button');
                button.className = 'tabs-tab';
                button.setAttribute('type', 'button');
                button.setAttribute('part', 'tab');
                button.setAttribute('role', 'tab');
                button.innerHTML = '<span class="tabs-icon"></span><span></span>';
                this.list.append(button);
            }
            const label = tab.getAttribute('label') ?? '', on = i === current;
            setIcon(button.firstElementChild as HTMLElement, tab.getAttribute('icon'), 16);
            button.lastElementChild!.textContent = label;
            button.setAttribute('aria-selected', String(on));
            button.setAttribute('aria-disabled', String(tab.hasAttribute('disabled')));
            button.tabIndex = on ? 0 : -1;
            // Panel y pestaña están en árboles distintos: se unen por su nombre
            tab.setAttribute('aria-label', label);
            tab.toggleAttribute('active', on);
            tab.toggleAttribute('side', this.flag('side'));
        });
        for (const extra of buttons.slice(tabs.length)) extra.remove();
        const active = this.buttons[current];
        if (active && this.list.scrollWidth > this.list.clientWidth) {
            const a = active.getBoundingClientRect(), l = this.list.getBoundingClientRect();
            if (a.left < l.left) this.list.scrollLeft -= l.left - a.left + 24; else if (a.right > l.right) this.list.scrollLeft += a.right - l.right + 24;
        }
    }
}

define('fs-tabs', FsTabs);
define('fs-tab', FsTab);

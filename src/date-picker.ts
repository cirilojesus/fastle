import { arrowKey } from './i18n';
import { fieldSheet, setLabel } from './utils/form-field';
import { iconSvg, setIcon } from './utils/icons';
import { applyScheme, css, define, focusRing, commonText, tr, toBool, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { autoUpdate, hidePopover, position, showPopover, supportsPopover } from './utils/floating';
import './button';
import {
    DAY_MS, HOUR_MS, MIN_MS, DATE_PICKER_TYPES, addDays, addMonths, blocker, boundsMs, datePlaceholder, dayFields, firstDayOf,
    formatDate, dateFormatter, keyOf, monthMatrix, overlaps, pageLocale, parseDateValue, parseRangeValue, pickRange,
    rangeToString, sameDay, startOfDay, toDetails, toValueString, typeFormat,
} from './utils/date-utils';
import type { DateDetails, DateFields, DatePickerKind, DateRange, DateUnit, DisabledDates } from './utils/date-utils';
import { esc, pad } from './utils/helpers';
import { FormControl, showInvalid } from './utils/form-control';

export type { DateDetails, DatePickerKind, DateRange, DisabledDates } from './utils/date-utils';

/** Iconos de youricons por nombre */
const svg = (name: string, size = 18) => iconSvg(name, size);
const ICON_CALENDAR = 'calendar';
const ICON_CLOCK = 'clock';
const CHEV_L = 'chevron-left';
const CHEV_R = 'chevron-right';
const CHEV_D = 'chevron-down';
const MINUS = 'minus';
const PLUS = 'plus';

const cap = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

type View = 'days' | 'months' | 'years';

let uidCounter = 0;

const datePickerSheet = createComponentSheet(css`
.date-trigger{all:unset;box-sizing:border-box;flex:1;min-width:0;align-self:stretch;min-height:calc(var(--h) - 2px);display:flex;align-items:center;gap:8px;cursor:pointer;font:inherit;font-size:var(--fs);color:inherit}
.date-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.date-empty .date-text{color:var(--fs-placeholder,var(--fs-text-subtle))}
:host([float]) .field:not(.field-raised) .date-text{color:transparent}
.field-icon svg{width:var(--is);height:var(--is)}
:host([disabled]) .date-trigger,:host([readonly]) .date-trigger{cursor:default}

/* el calendario flotante */
.date-pop{margin:0;padding:0;inset:auto;border:1px solid var(--fs-popup-border,var(--fs-border));border-radius:calc(var(--fs-radius) * 1.5);
  background:var(--fs-popup-bg,var(--fs-surface));color:var(--fs-text);box-shadow:var(--fs-shadow);font-family:var(--fs-font);font-size:14px;
  max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto}
.date-pop:not([popover]){position:fixed;z-index:1000}
@media (prefers-reduced-motion:no-preference){.date-pop:popover-open{animation:fs-dp-in var(--fs-duration) ease-out}}
@keyframes fs-dp-in{from{opacity:0;transform:translateY(-4px) scale(.98)}}
.date-body{display:flex;flex-wrap:wrap;gap:4px 12px;padding:12px 12px 4px}
/* datetime: la hora va debajo del calendario (en columna, para que el ancho sea solo el del calendario) */
.date-body.date-col{flex-direction:column;flex-wrap:nowrap}
.date-cal{width:280px}
.date-head{display:flex;align-items:center;gap:2px;margin-bottom:8px}
.date-title{flex:1;display:flex;justify-content:center;gap:2px}
.date-b{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;cursor:pointer;
  border-radius:var(--fs-radius);color:var(--fs-text);font:inherit;font-size:14px;
  transition:background-color var(--fs-duration),color var(--fs-duration),box-shadow var(--fs-duration)}
.date-b:hover{background:var(--fs-hover,var(--fs-surface-50))}
.date-b:focus-visible{${focusRing}}
.date-b[aria-disabled="true"]{color:var(--fs-text-subtle);opacity:.55;cursor:not-allowed;background:none}
.date-nav{width:32px;height:32px;color:var(--fs-text-muted)}
.date-ttl{height:32px;padding:0 8px;font-weight:600}
.date-ttl svg{color:var(--fs-text-muted)}
:where(:host) table{border-collapse:collapse;width:100%;table-layout:fixed}
:where(:host) th{font-size:12px;font-weight:600;color:var(--fs-text-subtle);padding:4px 0 6px;text-align:center}
:where(:host) td{padding:1px 0;text-align:center}
.date-day{width:36px;height:36px;border-radius:var(--fs-radius-full)}
td.date-rng{background:color-mix(in srgb,var(--c-100) 14%,transparent)}
td.date-rs{border-radius:var(--fs-radius-full) 0 0 var(--fs-radius-full)}
td.date-re{border-radius:0 var(--fs-radius-full) var(--fs-radius-full) 0}
td.date-rs.date-re{border-radius:var(--fs-radius-full)}
td.date-pv{background:color-mix(in srgb,var(--c-100) 8%,transparent)}
.date-day.date-today{box-shadow:inset 0 0 0 1px var(--c-100);color:var(--c-fg);font-weight:600}
.date-day.date-sel,.date-opt.date-sel{background:var(--c-100);color:var(--c-on);font-weight:600}
.date-day.date-sel:hover,.date-opt.date-sel:hover{background:var(--c-200)}
.date-day.date-sel:focus-visible,.date-opt.date-sel:focus-visible{${focusRing}}
.date-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:4px 0 8px}
.date-cell{height:44px}
.date-cell.date-cur{box-shadow:inset 0 0 0 1px var(--c-100);color:var(--c-fg);font-weight:600}
.date-cell.date-sel{background:var(--c-100);color:var(--c-on);font-weight:600}
.date-list{position:relative;display:flex;flex-direction:column;overflow-y:auto;overscroll-behavior:contain;
  scrollbar-width:none;padding:0 8px}
.date-list::-webkit-scrollbar{display:none}
.date-opt{min-height:42px;flex:none;border-radius:0;font-variant-numeric:tabular-nums}
/* type="time": dos listas que se reparten el ancho */
.date-time{display:flex;width:240px;padding-top:4px}
.date-time .date-list{flex:1;height:300px}
/* datetime: hora y minutos con − / + y el número abre la lista */
.date-steps{width:280px;box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:8px 0 4px;border-top:1px solid var(--fs-border);margin-top:4px}
.date-step{position:relative;flex:1;display:flex;align-items:center;border:1px solid var(--fs-border);border-radius:8px}
.date-step .date-pm{width:36px;height:36px;border-radius:var(--fs-radius-full);color:var(--c-100)}
.date-step .date-pm:hover{background:var(--c-50)}
.date-step .date-val{flex:1;height:32px;font-weight:500;font-variant-numeric:tabular-nums}
.date-step .date-menu{position:absolute;left:0;right:0;bottom:calc(100% + 4px);z-index:2;display:flex;flex-direction:column;overflow:hidden;padding:4px 0;
  background:var(--fs-surface);border:1px solid var(--fs-border);border-radius:8px;box-shadow:var(--fs-shadow)}
.date-step .date-menu .date-list{max-height:232px}
.date-colon{font-weight:600;color:var(--fs-text-muted)}
.date-wk{width:220px}
.date-wk .date-list{height:auto}
.date-wk .date-opt{justify-content:flex-start;padding:0 12px}
.date-foot{display:flex;gap:8px;justify-content:flex-end;padding:8px 12px 12px}
.date-foot .date-clear-all{margin-inline-end:auto}
:where(:host) [hidden]{display:none!important}
.date-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    .field-control input:is([type="date"], [type="time"], [type="datetime-local"], [type="month"], [type="week"]) { min-height: calc(var(--h) - 2px); cursor: pointer; }
    .field-control input::-webkit-calendar-picker-indicator { cursor: pointer; opacity: .6; }
    .field-control input::-webkit-calendar-picker-indicator { width: var(--is); height: var(--is); padding: 0; opacity: 1; background: var(--fs-text-muted); -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='5' width='18' height='16' rx='2'/%3E%3Cpath d='M3 10h18M8 3v4M16 3v4'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='5' width='18' height='16' rx='2'/%3E%3Cpath d='M3 10h18M8 3v4M16 3v4'/%3E%3C/svg%3E") center / contain no-repeat; }
    .field-control input[type="time"]::-webkit-calendar-picker-indicator { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M12 7v5l3 2'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M12 7v5l3 2'/%3E%3C/svg%3E"); }
    .field-control input:is([type="date"], [type="datetime-local"], [type="time"], [type="month"]):required:invalid { color: var(--fs-placeholder,var(--fs-text-subtle)); }
    /* Un rango: dos fechas en la misma caja, <div class="field-control date-range"> */
    .date-range { gap: 4px; }
    .date-range > input { width: 0; }
}
`);

/**
 * Selector de fecha: un día, un rango, fecha y hora, solo hora, mes y año, mes, año o día de la semana.
 * El campo es igual que fs-input (etiqueta, ayuda, error, variantes y tamaños) y abre un calendario flotante con
 * Cancelar / Aceptar (y Limpiar con `clearable`). Funciona dentro de un <form> como un <input> nativo.
 *
 * Valor (el que envía el formulario, los formatos de los <input> nativos):
 * calendar "AAAA-MM-DD" · datetime "AAAA-MM-DDTHH:mm" · time "HH:mm" · month-year "AAAA-MM" · year "AAAA" ·
 * month "MM" (01-12) · weekday "0"-"6" (0 domingo) · date-range "AAAA-MM-DD/AAAA-MM-DD" (intervalo ISO 8601, una sola entrada).
 *
 * @attr min-value, max-value - lo mismo que min y max
 * @attr float - la etiqueta hace de placeholder y sube al borde al abrir o con valor
 * @attr type - calendar (por defecto), date-range, datetime, time, month-year, month, year, weekday
 * @attr value - valor inicial: "2026-03-15", "2026-03-15T10:30" (datetime), "10:30" (time), "2026-03" (month-year), "2026", "03" (month), "0" a "6" (weekday, 0 domingo), "2026-03-01/2026-03-15" (date-range) o "today"
 * @attr min, max - límites; cada tipo se limita en su unidad
 * @attr label, placeholder, helper, error, name
 * @attr variant - outline (por defecto), filled, underlined
 * @attr size - sm, md (por defecto), lg
 * @attr color-scheme - color del foco y del día elegido (primary por defecto)
 * @attr required, disabled, readonly
 * @attr clearable - muestra el botón Limpiar
 * @attr un-select - pulsar el día elegido lo quita
 * @attr locale - idioma del calendario y del texto (por defecto el de la página)
 * @attr first-day-of-week - 0 domingo, 1 lunes… (por defecto según el idioma; en español, lunes)
 * @attr separate - separador entre día, mes y año ("-", "." o "/")
 * @attr disabled-dates - JSON con fechas o patrones: '["2026-12-25", {"weekday": 0}]' (o la propiedad disabledDates)
 * @attr icon - icono de youricons en lugar del calendario; "none" lo quita
 * @slot end - contenido dentro de la caja, a la derecha
 * @csspart label, control, trigger, message, popover, calendar, footer
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires change - al aceptar o limpiar. detail: DateDetails ({ year, month, day, hour, minute, weekday, timestamp, iso, format }),
 *   { start, end } en date-range, o null
 * @fires open, close
 * @example <fs-date-picker label="Fecha de entrega" name="entrega" min="today" required></fs-date-picker>
 * @example <fs-date-picker type="date-range" label="Vacaciones" name="vacaciones" clearable></fs-date-picker>
 */
export class FsDatePicker extends FormControl {
    static delegatesFocus = true;
    static upgradeProps = ['value', 'disabled', 'disabledDates', 'config', 'minValue', 'maxValue'];
    static observedAttributes = ['type', 'value', 'min', 'max', 'min-value', 'max-value', 'label', 'placeholder', 'helper', 'error', 'name',
        'variant', 'size', 'color-scheme', 'required', 'disabled', 'readonly', 'clearable', 'un-select', 'locale', 'first-day-of-week',
        'separate', 'disabled-dates', 'icon'];
    static sheets = [fieldSheet, datePickerSheet];
    static parts = ['calendar', 'control', 'footer', 'label', 'message', 'popover', 'trigger', 'icon'];
    static root = 'field';
    static variants = { variant: '', size: '', error: true, float: true };

    /* ---- DOM ---- */
    private field!: HTMLDivElement;
    private labelEl!: HTMLLabelElement;
    private control!: HTMLDivElement;
    private trigger!: HTMLButtonElement;
    private textEl!: HTMLSpanElement;
    private iconEl!: HTMLSpanElement;
    private msg!: HTMLDivElement;
    private pop!: HTMLDivElement;
    private bodyEl!: HTMLDivElement;
    private live!: HTMLDivElement;
    private btnClear!: HTMLElement;
    private btnDone!: HTMLElement;

    /* ---- Estado ---- */
    /** Valor confirmado: una fecha o un rango */
    private sel: Date | null = null;
    private range: DateRange = { start: null, end: null };
    /** Lo elegido en el calendario abierto (se confirma con Aceptar) */
    private draft: Date | null = null;
    private draftRange: DateRange = { start: null, end: null };
    /** Mes / año que se ve y día con el foco del teclado */
    private viewDate = new Date();
    private focusDate = new Date();
    private view: View = 'days';
    /** Hora que se ve en datetime antes de elegir día */
    private viewTime = { h: 0, m: 0 };
    /** datetime: lista abierta de horas ('h') o minutos ('m') */
    private timeMenu: 'h' | 'm' | null = null;
    private hoverDay: Date | null = null;
    private isOpen = false;
    private stopAuto: (() => void) | null = null;
    /** Ya se eligió algo: el atributo value deja de mandar (como en un <input>) */
    private dirty = false;
    private lastType: string | null = null;
    private _disabledDates: DisabledDates | null = null;
    private _config: Intl.DateTimeFormatOptions = {};
    private _minValue: unknown = undefined;
    private _maxValue: unknown = undefined;

    protected render() {
        const id = `fs-dp-${++uidCounter}`;
        const root = this.shadowRoot!;
        const field = document.createElement('div');
        field.className = 'field';
        field.innerHTML = `<label class="field-label" part="label" id="${id}-l" for="${id}"></label>`
            + `<div class="field-control" part="control"><button type="button" class="date-trigger" part="trigger" id="${id}" aria-haspopup="dialog" aria-expanded="false"`
            + ` aria-controls="${id}-p" aria-describedby="${id}-msg"><span class="date-text" id="${id}-t"></span><span class="field-icon"></span></button><slot name="end"></slot></div>`
            + `<div class="field-msg" part="message" id="${id}-msg"></div>`;
        const pop = document.createElement('div');
        pop.className = 'date-pop';
        pop.id = `${id}-p`;
        pop.setAttribute('part', 'popover');
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-modal', 'false');
        if (supportsPopover()) pop.setAttribute('popover', 'manual'); else pop.style.display = 'none';
        pop.innerHTML = `<div class="date-body"></div><div class="date-sr" aria-live="polite"></div>`
            + `<div class="date-foot" part="footer"><fs-button class="date-clear-all" size="sm" variant="ghost" hidden></fs-button>`
            + `<fs-button class="cancel" size="sm" variant="outline"></fs-button><fs-button class="done" size="sm"></fs-button></div>`;
        root.append(field, pop);

        this.field = field;
        this.labelEl = field.querySelector('label')!;
        this.control = field.querySelector('.field-control')!;
        this.trigger = field.querySelector('.date-trigger')!;
        this.textEl = field.querySelector('.date-text')!;
        this.iconEl = field.querySelector('.field-icon')!;
        this.msg = field.querySelector('.field-msg')!;
        this.pop = pop;
        this.bodyEl = pop.querySelector('.date-body')!;
        this.live = pop.querySelector('.date-sr')!;
        this.btnClear = pop.querySelector('.date-clear-all')!;
        this.btnDone = pop.querySelector('.done')!;

        this.trigger.addEventListener('click', () => (this.isOpen ? this.close() : this.show()));
        this.trigger.addEventListener('keydown', (e) => {
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && (e.altKey || !this.isOpen)) { e.preventDefault(); this.show(); }
            else if (e.key === 'Escape' && this.isOpen) { e.preventDefault(); this.close(); }
        });
        // El foco se va a otra parte de la página (Tab): se cierra
        pop.addEventListener('focusout', (e) => {
            const to = e.relatedTarget as Node | null;
            if (this.isOpen && to && !this.shadowRoot!.contains(to) && to !== this) this.close();
        });
        this.btnClear.addEventListener('click', () => this.clear());
        pop.querySelector('.cancel')!.addEventListener('click', () => this.close(true));
        this.btnDone.addEventListener('click', () => this.commit());
        this.bodyEl.addEventListener('click', (e) => this.onBodyClick(e));
        this.bodyEl.addEventListener('pointerover', (e) => this.onHover(e));
        pop.addEventListener('keydown', (e) => this.onKey(e));
        // Clic fuera: se cierra como un popover "auto" (lo hacemos a mano para que no lo cierre el clic en el propio campo)
        this.outside = (e: Event) => {
            if (!this.isOpen) return;
            const path = e.composedPath();
            if (!path.includes(this.pop) && !path.includes(this)) this.close();
        };
        showInvalid(this, () => this.field, () => this.msg);
    }
    private outside: (e: Event) => void = () => { };

    disconnectedCallback() {
        if (this.isOpen) this.close();
    }

    protected update() {
        const type = this.type;
        const valueAttr = this.getAttribute('value');
        // El atributo value manda hasta que se elige algo; si cambia el tipo, se vuelve a leer
        if (this.dirty && this.lastType !== null && type !== this.lastType) this.dirty = false;
        if (!this.dirty) this.setFromAny(valueAttr);
        this.lastType = type;

        const dd = this.getAttribute('disabled-dates');
        if (dd && !this._disabledDates) {
            try { this.parsedDisabled = JSON.parse(dd); } catch { this.parsedDisabled = null; }
        } else if (!dd) this.parsedDisabled = null;

        const label = this.getAttribute('label') ?? '';
        setLabel(this.labelEl, label, this.flag('required'));
        const error = this.getAttribute('error');
        if (error !== null || !this.field.classList.contains('field-invalid')) this.msg.textContent = error ?? this.getAttribute('helper') ?? '';
        this.trigger.setAttribute('aria-invalid', String(error !== null));
        this.trigger.disabled = this.isDisabled;
        if (this.hasAttribute('required')) this.trigger.setAttribute('aria-required', 'true'); else this.trigger.removeAttribute('aria-required');

        applyScheme(this.field, this.getAttribute('color-scheme'));
        applyScheme(this.pop, this.getAttribute('color-scheme'));
        // Los botones del pie, del mismo color
        const scheme = this.getAttribute('color-scheme');
        this.pop.querySelectorAll('.date-foot fs-button').forEach(b => (scheme ? b.setAttribute('color-scheme', scheme) : b.removeAttribute('color-scheme')));
        this.setIcon();
        this.btnClear.hidden = !this.hasAttribute('clearable');
        this.btnClear.textContent = tr('Limpiar', 'Clear');
        this.pop.querySelector('.cancel')!.textContent = tr('Cancelar', 'Cancel');
        this.btnDone.textContent = tr('Aceptar', 'Done');
        this.pop.setAttribute('aria-label', label || tr('Elegir fecha', 'Choose date'));
        if ((this.isDisabled || this.hasAttribute('readonly')) && this.isOpen) this.close();
        this.paintField();
        this.sync();
        if (this.isOpen) this.renderBody();
    }
    private parsedDisabled: DisabledDates | null = null;

    private setIcon() {
        const icon = this.getAttribute('icon');
        if (icon === 'none' || icon === 'false') { this.iconEl.replaceChildren(); return; }
        const size = this.getAttribute('size') === 'lg' ? 20 : this.getAttribute('size') === 'sm' ? 16 : 18;
        if (icon) { setIcon(this.iconEl, icon, size); return; }
        this.iconEl.innerHTML = svg(this.type === 'time' ? ICON_CLOCK : ICON_CALENDAR, size);
    }

    /* ================= Lectura de opciones ================= */

    get type(): DatePickerKind {
        const t = this.getAttribute('type') as DatePickerKind;
        return DATE_PICKER_TYPES.includes(t) ? t : 'calendar';
    }
    set type(v: DatePickerKind) { this.setAttribute('type', v); }
    private get isRange() { return this.type === 'date-range'; }
    private get fullPicker() { const t = this.type; return t === 'calendar' || t === 'date-range' || t === 'datetime'; }
    private get keepsTime() { return this.type === 'datetime' || this.type === 'time'; }
    /** Idioma de los nombres de meses y días (atributo locale; por defecto, el de la página) */
    get locale(): string { return this.getAttribute('locale') || pageLocale(); }
    set locale(v: string | null) { setAttr(this, 'locale', v || null); }
    private get firstDay() {
        const a = this.getAttribute('first-day-of-week');
        return a !== null && /^[0-6]$/.test(a) ? +a : firstDayOf(this.locale);
    }
    private get fmtCfg() {
        const sep = this.getAttribute('separate');
        return { locale: this.locale, config: typeFormat(this.isRange ? 'calendar' : this.type, this._config), separate: sep || undefined };
    }
    private get minDate(): Date | null {
        return parseDateValue(this._minValue !== undefined ? this._minValue : (this.getAttribute('min') ?? this.getAttribute('min-value')), this.type);
    }
    private get maxDate(): Date | null {
        return parseDateValue(this._maxValue !== undefined ? this._maxValue : (this.getAttribute('max') ?? this.getAttribute('max-value')), this.type);
    }
    private get bounds() {
        const min = this.minDate, max = this.maxDate, type = this.type;
        const { lo, hi } = boundsMs(type, min, max);
        return { lo, hi, minK: min ? keyOf(type, min) : undefined, maxK: max ? keyOf(type, max) : undefined };
    }
    private get isBlocked(): (f: DateFields, unit: DateUnit) => boolean {
        return blocker(this._disabledDates ?? this.parsedDisabled);
    }

    /* ================= Qué se puede elegir ================= */

    private dayAllowed(y: number, m: number, d: number) {
        const { lo, hi } = this.bounds;
        const ts = startOfDay(y, m, d);
        return overlaps(ts, ts + DAY_MS - 1, lo, hi) && !this.isBlocked(dayFields(y, m, d), 'day');
    }
    private monthAllowed(y: number, m: number) {
        const { lo, hi, minK, maxK } = this.bounds;
        const type = this.type;
        if (this.fullPicker) return overlaps(startOfDay(y, m, 1), startOfDay(y, m + 1, 1) - 1, lo, hi) && !this.isBlocked({ year: y, month: m }, 'month');
        if (type === 'month-year') return overlaps(y * 12 + m, y * 12 + m, minK, maxK) && !this.isBlocked({ year: y, month: m }, 'month');
        return overlaps(m, m, minK, maxK) && !this.isBlocked({ month: m }, 'month');
    }
    private yearAllowed(y: number) {
        const { lo, hi, minK, maxK } = this.bounds;
        const type = this.type;
        if (this.isBlocked({ year: y }, 'year')) return false;
        if (this.fullPicker) return overlaps(startOfDay(y, 0, 1), startOfDay(y + 1, 0, 1) - 1, lo, hi);
        if (type === 'month-year') return overlaps(y * 12, y * 12 + 11, minK, maxK);
        return overlaps(y, y, minK, maxK);
    }
    /** Día base para las horas de datetime: el elegido o el que se ve */
    private baseDay(): Date {
        const d = this.draft ?? this.focusDate;
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    private hourAllowed(h: number) {
        if (this.type === 'datetime') {
            const b = this.baseDay(), ts = b.getTime(), { lo, hi } = this.bounds;
            return overlaps(ts + h * HOUR_MS, ts + (h + 1) * HOUR_MS - 1, lo, hi)
                && !this.isBlocked({ ...dayFields(b.getFullYear(), b.getMonth(), b.getDate()), hour: h }, 'hour');
        }
        const { minK, maxK } = this.bounds;
        return overlaps(h * 60, h * 60 + 59, minK, maxK) && !this.isBlocked({ hour: h }, 'hour');
    }
    private minuteAllowed(h: number, m: number) {
        if (this.type === 'datetime') {
            const b = this.baseDay(), ts = b.getTime(), { lo, hi } = this.bounds;
            const at = ts + h * HOUR_MS + m * MIN_MS;
            return overlaps(at, at + MIN_MS - 1, lo, hi)
                && !this.isBlocked({ ...dayFields(b.getFullYear(), b.getMonth(), b.getDate()), hour: h, minute: m }, 'minute');
        }
        const { minK, maxK } = this.bounds;
        return overlaps(h * 60 + m, h * 60 + m, minK, maxK) && !this.isBlocked({ hour: h, minute: m }, 'minute');
    }
    private weekdayAllowed(w: number) {
        const { minK, maxK } = this.bounds;
        return overlaps(w, w, minK, maxK) && !this.isBlocked({ weekday: w }, 'weekday');
    }
    /** La hora permitida más cercana (primero hacia delante) y, dentro de ella, el minuto */
    private fitTime(h: number, m: number): [number, number] {
        const find = (from: number, dir: 1 | -1, max: number, ok: (v: number) => boolean) => {
            for (let v = from; v >= 0 && v <= max; v += dir) if (ok(v)) return v;
            return null;
        };
        const okH = (v: number) => this.hourAllowed(v);
        const hh = okH(h) ? h : find(h, 1, 23, okH) ?? find(h, -1, 23, okH) ?? h;
        const okM = (v: number) => this.minuteAllowed(hh, v);
        const mm = okM(m) ? m : find(m, 1, 59, okM) ?? find(m, -1, 59, okM) ?? m;
        return [hh, mm];
    }

    /** ¿Por qué no vale esta fecha? (para la validación del formulario) */
    private problem(d: Date): 'under' | 'over' | 'blocked' | null {
        const type = this.type;
        if (this.fullPicker) {
            const { lo, hi } = this.bounds;
            const from = type === 'datetime' ? d.getTime() : startOfDay(d.getFullYear(), d.getMonth(), d.getDate());
            const to = type === 'datetime' ? from : from + DAY_MS - 1;
            if (lo != null && to < lo) return 'under';
            if (hi != null && from > hi) return 'over';
            if (this.isBlocked(dayFields(d.getFullYear(), d.getMonth(), d.getDate()), 'day')) return 'blocked';
            if (type === 'datetime' && (!this.hourAllowed(d.getHours()) || !this.minuteAllowed(d.getHours(), d.getMinutes()))) return 'blocked';
            return null;
        }
        const { minK, maxK } = this.bounds;
        const k = keyOf(type, d);
        if (minK != null && k < minK) return 'under';
        if (maxK != null && k > maxK) return 'over';
        const blocked = type === 'time' ? !this.minuteAllowed(d.getHours(), d.getMinutes()) || this.isBlocked({ hour: d.getHours() }, 'hour')
            : type === 'year' ? this.isBlocked({ year: d.getFullYear() }, 'year')
                : type === 'month' ? this.isBlocked({ month: d.getMonth() }, 'month')
                    : type === 'month-year' ? this.isBlocked({ year: d.getFullYear(), month: d.getMonth() }, 'month')
                        : this.isBlocked({ weekday: d.getDay() }, 'weekday');
        return blocked ? 'blocked' : null;
    }

    /* ================= Valor ================= */

    private setFromAny(v: unknown) {
        const type = this.type;
        if (type === 'date-range') {
            this.range = parseRangeValue(v);
            this.sel = null;
        } else {
            const d = parseDateValue(v, type);
            if (d && !this.keepsTime) d.setHours(0, 0, 0, 0);
            this.sel = d;
            this.range = { start: null, end: null };
        }
    }

    /** El valor como texto (el que va al formulario). Los formatos están en el atributo value */
    get value(): string {
        return this.isRange ? rangeToString(this.range) : toValueString(this.type, this.sel);
    }
    set value(v: unknown) {
        this.ensureRendered();
        this.dirty = true;
        this.setFromAny(v);
        this.paintField();
        this.sync();
    }
    /** La fecha elegida (el inicio en date-range) como Date */
    get valueAsDate(): Date | null {
        const d = this.isRange ? this.range.start : this.sel;
        return d ? new Date(d.getTime()) : null;
    }
    set valueAsDate(d: Date | null) { this.value = d; }
    /** Inicio y fin de date-range */
    get start(): Date | null { return this.range.start ? new Date(this.range.start.getTime()) : null; }
    get end(): Date | null { return this.range.end ? new Date(this.range.end.getTime()) : null; }
    /** Lo mismo que trae el evento change */
    get details(): DateDetails | { start: DateDetails | null; end: DateDetails | null } | null {
        const cfg = this.fmtCfg;
        if (this.isRange) {
            if (!this.range.start) return null;
            return { start: toDetails(this.range.start, cfg), end: this.range.end ? toDetails(this.range.end, cfg) : null };
        }
        return this.sel ? toDetails(this.sel, cfg) : null;
    }
    /** El texto que se ve en el campo ("15/03/2026", "01/03/2026 - 15/03/2026"…) */
    get displayValue(): string {
        const cfg = this.fmtCfg;
        if (this.isRange) {
            const { start, end } = this.range;
            return start ? `${formatDate(start, cfg)}${end ? ' - ' + formatDate(end, cfg) : ''}` : '';
        }
        return this.sel ? formatDate(this.sel, cfg) : '';
    }

    /** Fechas que no se pueden elegir: lista de fechas o patrones ({ weekday: 0 }, { month: 11, day: 24 }, { hour: 13 }) o función (date, unit) => true */
    get disabledDates(): DisabledDates | null { return this._disabledDates; }
    set disabledDates(v: DisabledDates | null) { this._disabledDates = v; this.refresh(); }
    /** Opciones de Intl.DateTimeFormat para el texto del campo: { month: 'long' }… */
    get config(): Intl.DateTimeFormatOptions { return this._config; }
    set config(v: Intl.DateTimeFormatOptions) { this._config = v ?? {}; this.refresh(); }
    /** Límites como Date, timestamp, objeto { year, month, day, hour, minute } o texto */
    get minValue(): unknown { return this._minValue ?? this.getAttribute('min') ?? this.getAttribute('min-value'); }
    set minValue(v: unknown) { this._minValue = v ?? undefined; this.refresh(); }
    get maxValue(): unknown { return this._maxValue ?? this.getAttribute('max') ?? this.getAttribute('max-value'); }
    set maxValue(v: unknown) { this._maxValue = v ?? undefined; this.refresh(); }
    get min() { return this.getAttribute('min') ?? ''; }
    set min(v: string) { this.setAttribute('min', v); }
    get max() { return this.getAttribute('max') ?? ''; }
    set max(v: string) { this.setAttribute('max', v); }
    get required() { return this.flag('required'); }
    set required(v: boolean) { this.setFlag('required', v); }
    /** ¿Está abierto el calendario? */
    get expanded() { return this.isOpen; }

    private refresh() {
        if (!this.shadowRoot || !this.field) return;
        this.paintField();
        this.sync();
        if (this.isOpen) this.renderBody();
    }

    private paintField() {
        const text = this.displayValue;
        this.field.classList.toggle('date-empty', !text);
        this.field.classList.toggle('field-raised', !!text || this.isOpen);
        this.textEl.textContent = text || (this.getAttribute('placeholder') ?? datePlaceholder(this.type, this.locale));
    }

    /** Valor y validez para el formulario */
    private sync() {
        if (!this.internals) return;
        const value = this.value;
        this.internals.setFormValue(value || null, value);
        const error = this.getAttribute('error');
        const anchor = this.trigger;
        if (error !== null) { this.internals.setValidity({ customError: true }, error || ' ', anchor); return; }
        const empty = this.isRange ? !this.range.start || !this.range.end : !this.sel;
        if (this.hasAttribute('required') && empty) { this.internals.setValidity({ valueMissing: true }, commonText('required'), anchor); return; }
        const dates = this.isRange ? [this.range.start, this.range.end] : [this.sel];
        const cfg = this.fmtCfg;
        for (const d of dates) {
            if (!d) continue;
            const p = this.problem(d);
            if (p === 'under') {
                const m = formatDate(this.minDate!, cfg);
                this.internals.setValidity({ rangeUnderflow: true }, tr('Debe ser {{m}} o posterior', 'Must be {{m}} or later', { m }), anchor);
                return;
            }
            if (p === 'over') {
                const m = formatDate(this.maxDate!, cfg);
                this.internals.setValidity({ rangeOverflow: true }, tr('Debe ser {{m}} o anterior', 'Must be {{m}} or earlier', { m }), anchor);
                return;
            }
            if (p === 'blocked') {
                this.internals.setValidity({ badInput: true }, tr('Esa fecha no está disponible', 'That date is not available'), anchor);
                return;
            }
        }
        this.internals.setValidity({});
    }


    formResetCallback() {
        this.dirty = false;
        this.setFromAny(this.getAttribute('value'));
        this.field.classList.remove('field-invalid');
        if (!this.hasAttribute('error')) this.msg.textContent = this.getAttribute('helper') ?? '';
        this.paintField();
        this.sync();
    }
    formStateRestoreCallback(state: string | null) { if (typeof state === 'string') this.value = state; }

    /* ================= Abrir, cerrar, confirmar ================= */

    /** Abierto o cerrado, igual que el atributo open: `el.open = true` lo abre (y vale `open={true}` en React, `:open` en Vue…) */
    get open(): boolean { return this.isOpen; }
    set open(v: boolean) { if (toBool(v) !== this.isOpen) { if (toBool(v)) this.show(); else this.close(); } }
    /** Abre el calendario */
    show() {
        this.ensureRendered();
        if (this.isOpen || this.isDisabled || this.hasAttribute('readonly') || !this.isConnected) return;
        this.draft = this.sel ? new Date(this.sel.getTime()) : null;
        this.draftRange = { ...this.range };
        const now = new Date();
        if (!this.keepsTime) now.setHours(0, 0, 0, 0);
        let start = (this.isRange ? this.range.start : this.sel) ?? now;
        // Sin valor y con hoy fuera de los límites: se abre en el límite más cercano
        if (!(this.isRange ? this.range.start : this.sel)) {
            const { lo, hi } = this.bounds;
            if (this.fullPicker && lo != null && start.getTime() < lo) start = new Date(lo);
            else if (this.fullPicker && hi != null && start.getTime() > hi) start = new Date(hi);
            const min = this.minDate, max = this.maxDate;
            if (!this.fullPicker && min && keyOf(this.type, start) < keyOf(this.type, min)) start = min;
            else if (!this.fullPicker && max && keyOf(this.type, start) > keyOf(this.type, max)) start = max;
        }
        this.viewDate = new Date(start.getFullYear(), start.getMonth(), 1);
        this.focusDate = new Date(start.getFullYear(), start.getMonth(), start.getDate());
        this.viewTime = { h: this.sel?.getHours() ?? 0, m: this.sel?.getMinutes() ?? 0 };
        this.view = this.type === 'year' ? 'years' : this.type === 'month-year' || this.type === 'month' ? 'months' : 'days';
        this.hoverDay = null;
        this.isOpen = true;
        this.field.classList.add('field-open', 'field-raised');
        this.trigger.setAttribute('aria-expanded', 'true');
        this.renderBody();
        try { showPopover(this.pop); } catch { this.pop.style.display = 'block'; }
        try {
            this.stopAuto = typeof requestAnimationFrame === 'function'
                ? autoUpdate(this.control, this.pop, { placement: 'bottom-start', offset: 6 })
                : (position(this.control, this.pop, { placement: 'bottom-start', offset: 6 }), null);
        } catch { this.stopAuto = null; }
        document.addEventListener('pointerdown', this.outside, true);
        this.focusActive();
        this.scrollLists(true);
        this.emit('open');
    }

    /** Cierra el calendario (sin confirmar lo elegido). focus: devuelve el foco al campo */
    close(focus = false) {
        if (!this.isOpen) return;
        this.isOpen = false;
        this.stopAuto?.();
        this.stopAuto = null;
        document.removeEventListener('pointerdown', this.outside, true);
        try { hidePopover(this.pop); } catch { this.pop.style.display = 'none'; }
        this.field.classList.remove('field-open');
        this.field.classList.toggle('field-raised', !this.field.classList.contains('date-empty'));
        this.trigger.setAttribute('aria-expanded', 'false');
        if (focus) this.trigger.focus();
        this.emit('close');
    }

    /** Confirma lo elegido (Aceptar) */
    commit() {
        if (this.isRange && this.draftRange.start && !this.draftRange.end) return;
        if (this.isRange) this.range = { ...this.draftRange };
        else this.sel = this.draft ? new Date(this.draft.getTime()) : null;
        this.finish();
    }

    /** Limpia el valor (Limpiar) */
    clear() {
        this.sel = null;
        this.range = { start: null, end: null };
        this.draft = null;
        this.draftRange = { start: null, end: null };
        this.finish();
    }

    private finish() {
        this.dirty = true;
        this.paintField();
        this.sync();
        if (this.field.classList.contains('field-invalid') && this.checkValidity()) {
            this.field.classList.remove('field-invalid');
            if (!this.hasAttribute('error')) this.msg.textContent = this.getAttribute('helper') ?? '';
        }
        this.close(true);
        this.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: this.details }));
    }

    /* ================= Elegir ================= */

    private pickDay(d: Date) {
        const y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
        if (!this.dayAllowed(y, m, day)) return false;
        this.focusDate = new Date(y, m, day);
        if (this.isRange) {
            this.draftRange = pickRange(this.draftRange, new Date(y, m, day));
            this.hoverDay = null;
        } else if (this.type === 'datetime') {
            const { lo, hi } = this.bounds;
            let date = new Date(y, m, day, this.viewTime.h, this.viewTime.m);
            if (lo != null && date.getTime() < lo) date = new Date(lo);
            if (hi != null && date.getTime() > hi) date = new Date(hi);
            this.draft = new Date(y, m, day);
            const [h, mm] = this.fitTime(date.getHours(), date.getMinutes());
            this.draft = new Date(y, m, day, h, mm);
            this.viewTime = { h, m: mm };
        } else if (this.hasAttribute('un-select') && sameDay(this.draft, d)) {
            this.draft = null;
        } else {
            this.draft = new Date(y, m, day);
        }
        if (y !== this.viewDate.getFullYear() || m !== this.viewDate.getMonth()) this.viewDate = new Date(y, m, 1);
        this.announce();
        return true;
    }

    private setTime(h: number, m: number) {
        if (this.type === 'time') {
            this.draft = new Date(2000, 0, 1, h, m);
        } else {
            [h, m] = this.fitTime(h, m);
            if (this.draft) this.draft = new Date(this.draft.getFullYear(), this.draft.getMonth(), this.draft.getDate(), h, m);
        }
        this.viewTime = { h, m };
    }

    private announce() {
        const cfg = this.fmtCfg;
        const r = this.draftRange;
        this.live.textContent = this.isRange
            ? (!r.start ? '' : r.end ? `${formatDate(r.start, cfg)} – ${formatDate(r.end, cfg)}` : tr('{{date}}, elige la fecha final', '{{date}}, choose the end date', { date: formatDate(r.start, cfg) }))
            : this.draft ? formatDate(this.draft, cfg) : '';
    }

    /* ================= Pintar el calendario ================= */

    private fmt(o: Intl.DateTimeFormatOptions, d: Date) { return dateFormatter(this.locale, o).format(d); }

    private btn(key: string, cls: string, label: string, opts: { disabled?: boolean; aria?: string; tab?: boolean; attrs?: string } = {}) {
        return `<button type="button" class="date-b ${cls}" data-key="${key}" tabindex="${opts.tab === false ? -1 : 0}"`
            + `${opts.disabled ? ' aria-disabled="true"' : ''}${opts.aria ? ` aria-label="${esc(opts.aria)}"` : ''} ${opts.attrs ?? ''}>${label}</button>`;
    }

    private renderBody() {
        // Guarda el scroll de las listas para no saltar al repintar
        const scrolls = new Map<string, number>();
        this.bodyEl.querySelectorAll<HTMLElement>('.date-list').forEach(l => scrolls.set(l.dataset.col!, l.scrollTop));
        const type = this.type;
        let html = '';
        if (this.fullPicker) {
            html += `<div class="date-cal" part="calendar">${this.view === 'days' ? this.daysHtml() : this.view === 'months' ? this.monthsHtml(true) : this.yearsHtml(true)}</div>`;
            if (type === 'datetime') html += this.timeHtml();
        } else if (type === 'month-year') {
            html += `<div class="date-cal" part="calendar">${this.view === 'years' ? this.yearsHtml(true) : this.monthsHtml(false)}</div>`;
        } else if (type === 'month') {
            html += `<div class="date-cal" part="calendar">${this.monthsHtml(false)}</div>`;
        } else if (type === 'year') {
            html += `<div class="date-cal" part="calendar">${this.yearsHtml(false)}</div>`;
        } else if (type === 'time') {
            html += this.timeHtml();
        } else {
            html += this.weekdayHtml();
        }
        this.bodyEl.classList.toggle('date-col', type === 'datetime');
        this.bodyEl.innerHTML = html;
        this.bodyEl.querySelectorAll<HTMLElement>('.date-list').forEach(l => { l.scrollTop = scrolls.get(l.dataset.col!) ?? 0; });
        // Aceptar: no con un rango a medias
        const half = this.isRange && !!this.draftRange.start && !this.draftRange.end;
        this.btnDone.toggleAttribute('disabled', half);
        this.btnClear.toggleAttribute('disabled', !this.value && !(this.isRange ? this.draftRange.start : this.draft));
    }

    private headHtml(title: string, prev: { key: string; label: string; disabled: boolean }, next: { key: string; label: string; disabled: boolean }) {
        return `<div class="date-head">${this.btn(prev.key, 'date-nav', svg(CHEV_L), { aria: prev.label, disabled: prev.disabled })}`
            + `<div class="date-title">${title}</div>${this.btn(next.key, 'date-nav', svg(CHEV_R), { aria: next.label, disabled: next.disabled })}</div>`;
    }

    private daysHtml() {
        const y = this.viewDate.getFullYear(), m = this.viewDate.getMonth();
        const prev = new Date(y, m - 1, 1), next = new Date(y, m + 1, 1);
        const monthName = cap(this.fmt({ month: 'long' }, this.viewDate));
        const yearName = this.fmt({ year: 'numeric' }, this.viewDate);
        const title = this.btn('act:months', 'date-ttl', `${esc(monthName)}${svg(CHEV_D, 14)}`, { aria: tr('Elegir mes, {{monthName}}', 'Choose month, {{monthName}}', { monthName }) })
            + this.btn('act:years', 'date-ttl', `${esc(yearName)}${svg(CHEV_D, 14)}`, { aria: tr('Elegir año, {{yearName}}', 'Choose year, {{yearName}}', { yearName }) });
        let html = this.headHtml(title,
            { key: 'act:prev', label: tr('Mes anterior', 'Previous month'), disabled: !this.monthAllowed(prev.getFullYear(), prev.getMonth()) },
            { key: 'act:next', label: tr('Mes siguiente', 'Next month'), disabled: !this.monthAllowed(next.getFullYear(), next.getMonth()) });

        const fd = this.firstDay;
        html += `<table role="grid" aria-label="${esc(`${monthName} ${yearName}`)}"><thead><tr>`;
        for (let i = 0; i < 7; i++) {
            const d = new Date(2023, 0, 1 + ((fd + i) % 7));
            html += `<th scope="col" abbr="${esc(cap(this.fmt({ weekday: 'long' }, d)))}"><span aria-hidden="true">${esc(cap(this.fmt({ weekday: 'short' }, d)).replace(/\.$/, '').slice(0, 2))}</span></th>`;
        }
        html += '</tr></thead><tbody>';

        const today = new Date();
        const range = this.draftRange;
        const rs = range.start?.getTime(), re = range.end?.getTime();
        // Vista previa del rango al pasar el ratón con solo el inicio elegido
        const pvA = range.start && !range.end && this.hoverDay ? Math.min(rs!, this.hoverDay.getTime()) : null;
        const pvB = range.start && !range.end && this.hoverDay ? Math.max(rs!, this.hoverDay.getTime()) : null;
        const focusTs = this.focusDate.getTime();
        const focusInMonth = this.focusDate.getFullYear() === y && this.focusDate.getMonth() === m;
        const longFmt: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
        for (const row of monthMatrix(y, m, fd)) {
            html += '<tr>';
            for (const day of row) {
                if (day == null) { html += '<td role="gridcell"></td>'; continue; }
                const date = new Date(y, m, day);
                const ts = date.getTime();
                const selected = this.isRange ? ts === rs || ts === re : sameDay(this.draft, date);
                const inRange = this.isRange && rs != null && re != null && ts >= rs && ts <= re;
                const inPreview = pvA != null && ts >= pvA && ts <= pvB!;
                const tdCls = [inRange && 'date-rng', inRange && ts === rs && 'date-rs', inRange && ts === re && 'date-re',
                    !inRange && inPreview && 'date-pv', !inRange && inPreview && ts === pvA && 'date-rs', !inRange && inPreview && ts === pvB && 'date-re'].filter(Boolean).join(' ');
                const allowed = this.dayAllowed(y, m, day);
                const cls = ['date-day', selected && 'date-sel', sameDay(date, today) && 'date-today'].filter(Boolean).join(' ');
                const tab = focusInMonth ? ts === focusTs : day === 1;
                html += `<td role="gridcell" aria-selected="${selected}"${tdCls ? ` class="${tdCls}"` : ''}>`
                    + this.btn(`d:${dayKey(date)}`, cls, String(day), {
                        tab, disabled: !allowed, aria: cap(this.fmt(longFmt, date)),
                        attrs: `data-day="${dayKey(date)}"${sameDay(date, today) ? ' aria-current="date"' : ''}`,
                    }) + '</td>';
            }
            html += '</tr>';
        }
        return html + '</tbody></table>';
    }

    /** Meses: para navegar (nav = calendario) o para elegir (month-year, month) */
    private monthsHtml(nav: boolean) {
        const type = this.type;
        const y = this.viewDate.getFullYear();
        let html = '';
        if (type !== 'month') {
            const yearName = this.fmt({ year: 'numeric' }, this.viewDate);
            const title = this.btn('act:years', 'date-ttl', `${esc(yearName)}${svg(CHEV_D, 14)}`, { aria: tr('Elegir año, {{yearName}}', 'Choose year, {{yearName}}', { yearName }) });
            html += this.headHtml(title,
                { key: 'act:prev-year', label: tr('Año anterior', 'Previous year'), disabled: !this.yearAllowed(y - 1) },
                { key: 'act:next-year', label: tr('Año siguiente', 'Next year'), disabled: !this.yearAllowed(y + 1) });
        }
        const sel = nav ? null : this.draft;
        const focusM = sel && (type === 'month' || sel.getFullYear() === y) ? sel.getMonth() : this.focusDate.getMonth();
        const now = new Date();
        html += `<div class="date-grid3" role="listbox" aria-label="${esc(tr('Meses', 'Months'))}">`;
        for (let m = 0; m < 12; m++) {
            const d = new Date(y, m, 1);
            const selected = nav ? this.viewDate.getMonth() === m : !!sel && sel.getMonth() === m && (type === 'month' || sel.getFullYear() === y);
            const current = now.getMonth() === m && (type === 'month' || now.getFullYear() === y);
            const name = cap(this.fmt({ month: type === 'month' ? 'long' : 'short' }, d)).replace(/\.$/, '');
            html += this.btn(`m:${m}`, `date-cell${selected ? ' date-sel' : ''}${current && !selected ? ' date-cur' : ''}`, esc(name), {
                tab: m === focusM, disabled: !this.monthAllowed(y, m), aria: cap(this.fmt({ month: 'long' }, d)) + (type === 'month' ? '' : ` ${y}`),
                attrs: `role="option" aria-selected="${selected}" data-month="${m}"`,
            });
        }
        return html + '</div>';
    }

    /** Años de 12 en 12 */
    private yearsHtml(nav: boolean) {
        const y = this.viewDate.getFullYear();
        const from = Math.floor(y / 12) * 12;
        const label = `${from} – ${from + 11}`;
        let html = this.headHtml(`<span class="date-ttl date-b" style="cursor:default" aria-live="polite">${label}</span>`,
            { key: 'act:prev-years', label: tr('Años anteriores', 'Previous years'), disabled: !this.yearAllowed(from - 1) },
            { key: 'act:next-years', label: tr('Años siguientes', 'Next years'), disabled: !this.yearAllowed(from + 12) });
        const selY = nav ? y : this.draft?.getFullYear();
        const now = new Date().getFullYear();
        html += `<div class="date-grid3" role="listbox" aria-label="${esc(tr('Años', 'Years'))}">`;
        for (let yy = from; yy < from + 12; yy++) {
            const selected = selY === yy;
            html += this.btn(`y:${yy}`, `date-cell${selected ? ' date-sel' : ''}${yy === now && !selected ? ' date-cur' : ''}`, String(yy), {
                tab: yy === y, disabled: !this.yearAllowed(yy), attrs: `role="option" aria-selected="${selected}" data-year="${yy}"`,
            });
        }
        return html + '</div>';
    }

    private timeHtml() {
        const isTime = this.type === 'time';
        const h = isTime ? this.draft?.getHours() : (this.draft ? this.draft.getHours() : this.viewTime.h);
        const m = isTime ? this.draft?.getMinutes() : (this.draft ? this.draft.getMinutes() : this.viewTime.m);
        const curH = h ?? this.viewTime.h;
        const ok = (kind: 'h' | 'm', v: number) => kind === 'h' ? this.hourAllowed(v) : this.minuteAllowed(curH, v);
        const list = (kind: 'h' | 'm', title: string) => {
            let html = `<div class="date-list" role="listbox" data-col="${kind}" aria-label="${esc(title)}">`;
            const n = kind === 'h' ? 24 : 60;
            const selV = kind === 'h' ? h : m;
            const focusV = selV ?? (kind === 'h' ? this.viewTime.h : this.viewTime.m);
            for (let v = 0; v < n; v++) {
                html += this.btn(`${kind}:${v}`, `date-opt${selV === v ? ' date-sel' : ''}`, pad(v), {
                    tab: v === focusV, disabled: !ok(kind, v), attrs: `role="option" aria-selected="${selV === v}" data-${kind}="${v}"`,
                });
            }
            return html + '</div>';
        };
        const hourT = tr('Hora', 'Hour'), minT = tr('Minutos', 'Minutes');
        if (isTime) return `<div class="date-time">${list('h', hourT)}${list('m', minT)}</div>`;

        // datetime: [−] 10 [+] : [−] 30 [+]
        const step = (kind: 'h' | 'm', title: string, v: number) => {
            const n = kind === 'h' ? 24 : 60;
            const near = (dir: 1 | -1) => { for (let x = v + dir; x >= 0 && x < n; x += dir) if (ok(kind, x)) return x; return null; };
            const prev = near(-1), next = near(1);
            const open = this.timeMenu === kind;
            return `<div class="date-step">`
                + this.btn(`t:${kind}-`, 'date-pm', svg(MINUS, 16), { aria: tr('{{title}}: menos', '{{title}}: less', { title }), disabled: prev == null, attrs: prev == null ? '' : `data-${kind}="${prev}"` })
                + this.btn(`t:${kind}`, 'date-val', pad(v), { aria: `${title}, ${pad(v)}`, attrs: `aria-haspopup="listbox" aria-expanded="${open}"` })
                + this.btn(`t:${kind}+`, 'date-pm', svg(PLUS, 16), { aria: tr('{{title}}: más', '{{title}}: more', { title }), disabled: next == null, attrs: next == null ? '' : `data-${kind}="${next}"` })
                + (open ? `<div class="date-menu">${list(kind, title)}</div>` : '')
                + `</div>`;
        };
        return `<div class="date-steps">${step('h', hourT, curH)}<span class="date-colon" aria-hidden="true">:</span>${step('m', minT, m ?? this.viewTime.m)}</div>`;
    }

    private weekdayHtml() {
        const sel = this.draft?.getDay();
        const fd = this.firstDay;
        let html = `<div class="date-wk"><div class="date-list" role="listbox" data-col="w" aria-label="${esc(tr('Día de la semana', 'Day of the week'))}">`;
        for (let i = 0; i < 7; i++) {
            const w = (fd + i) % 7;
            html += this.btn(`w:${w}`, `date-opt${sel === w ? ' date-sel' : ''}`, esc(cap(this.fmt({ weekday: 'long' }, new Date(2012, 0, 1 + w)))), {
                tab: sel != null ? sel === w : i === 0, disabled: !this.weekdayAllowed(w), attrs: `role="option" aria-selected="${sel === w}" data-w="${w}"`,
            });
        }
        return html + '</div></div>';
    }

    /** Pone el foco en el elemento activo de la vista (el día, el mes, el año o la opción elegida) */
    private focusActive(key?: string) {
        const el = (key && this.bodyEl.querySelector<HTMLElement>(`[data-key="${key}"]`))
            || this.bodyEl.querySelector<HTMLElement>('table [tabindex="0"], .date-grid3 [tabindex="0"], .date-list [tabindex="0"]');
        try { el?.focus({ preventScroll: true }); } catch { el?.focus(); }
    }

    /** Lleva a la vista la opción elegida de las listas (hora, minuto) */
    private scrollLists(center = false) {
        this.bodyEl.querySelectorAll<HTMLElement>('.date-list').forEach(list => {
            const el = list.querySelector<HTMLElement>('[tabindex="0"]');
            if (!el || !list.clientHeight) return;
            const top = el.offsetTop, bottom = top + el.offsetHeight;
            if (center) list.scrollTop = top - (list.clientHeight - el.offsetHeight) / 2;
            else if (top < list.scrollTop) list.scrollTop = top;
            else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
        });
    }

    private rerender(focusKey?: string) {
        const active = (this.shadowRoot!.activeElement as HTMLElement | null)?.dataset?.key;
        this.renderBody();
        this.focusActive(focusKey ?? active);
        this.scrollLists();
    }

    /* ================= Ratón ================= */

    private onBodyClick(e: Event) {
        const b = (e.target as HTMLElement).closest<HTMLElement>('button.date-b');
        if (!b || b.getAttribute('aria-disabled') === 'true') return;
        const key = b.dataset.key!;
        const type = this.type;
        const y = this.viewDate.getFullYear(), m = this.viewDate.getMonth();
        if (b.dataset.day) {
            this.pickDay(parseDateValue(b.dataset.day)!);
            return this.rerender(key);
        }
        if (b.dataset.month != null) {
            const mm = +b.dataset.month;
            if (this.fullPicker) {
                this.viewDate = new Date(y, mm, 1);
                this.focusDate = new Date(y, mm, Math.min(this.focusDate.getDate(), new Date(y, mm + 1, 0).getDate()));
                this.view = 'days';
                return this.rerender(`d:${dayKey(this.focusDate)}`);
            }
            this.draft = type === 'month' ? new Date(2000, mm, 1) : new Date(y, mm, 1);
            this.focusDate = new Date(y, mm, 1);
            this.announce();
            return this.rerender(key);
        }
        if (b.dataset.year != null) {
            const yy = +b.dataset.year;
            this.viewDate = new Date(yy, m, 1);
            if (type === 'year') { this.draft = new Date(yy, 0, 1); this.announce(); return this.rerender(key); }
            // Calendario y month-year: del año se pasa a sus meses (el día con el foco se mantiene)
            const fm = this.focusDate.getMonth();
            this.focusDate = new Date(yy, fm, Math.min(this.focusDate.getDate(), new Date(yy, fm + 1, 0).getDate()));
            this.view = 'months';
            if (type === 'month-year' && this.draft) {
                // month-year: si con el mes elegido queda fuera de los límites, se ajusta al límite
                let k = yy * 12 + this.draft.getMonth();
                const { minK, maxK } = this.bounds;
                k = Math.min(Math.max(k, minK ?? k), maxK ?? k);
                this.draft = new Date(Math.floor(k / 12), k % 12, 1);
                this.viewDate = new Date(this.draft.getFullYear(), 0, 1);
            }
            return this.rerender(`m:${this.focusDate.getMonth()}`);
        }
        if (key === 't:h' || key === 't:m') {
            const kind = key.slice(2) as 'h' | 'm';
            this.timeMenu = this.timeMenu === kind ? null : kind;
            this.renderBody();
            if (this.timeMenu) { this.focusActive(); this.scrollLists(true); } else this.focusActive(key);
            return;
        }
        if (b.dataset.h != null || b.dataset.m != null) {
            const fromMenu = !!b.closest('.date-menu');
            if (fromMenu) this.timeMenu = null;
            const cur = this.draft ?? new Date(2000, 0, 1, this.viewTime.h, this.viewTime.m);
            const h = b.dataset.h != null ? +b.dataset.h : cur.getHours();
            const mm = b.dataset.m != null ? +b.dataset.m : (this.type === 'time' && !this.draft ? 0 : cur.getMinutes());
            this.setTime(h, mm);
            this.announce();
            // Desde la lista de datetime: se cierra y el foco vuelve al número
            return this.rerender(fromMenu ? `t:${b.dataset.h != null ? 'h' : 'm'}` : key);
        }
        if (b.dataset.w != null) {
            this.draft = new Date(2012, 0, 1 + +b.dataset.w);
            this.announce();
            return this.rerender(key);
        }
        switch (key) {
            case 'act:prev': case 'act:next': {
                const d = addMonths(this.focusDate, key === 'act:prev' ? -1 : 1);
                this.viewDate = new Date(d.getFullYear(), d.getMonth(), 1);
                this.focusDate = d;
                return this.rerender(key);
            }
            case 'act:prev-year': case 'act:next-year':
                this.viewDate = new Date(y + (key === 'act:prev-year' ? -1 : 1), m, 1);
                this.focusDate = new Date(this.viewDate.getFullYear(), this.focusDate.getMonth(), 1);
                return this.rerender(key);
            case 'act:prev-years': case 'act:next-years':
                this.viewDate = new Date(y + (key === 'act:prev-years' ? -12 : 12), m, 1);
                return this.rerender(key);
            case 'act:months': this.view = 'months'; return this.rerender(`m:${m}`);
            case 'act:years': this.view = 'years'; return this.rerender(`y:${y}`);
        }
    }

    private onHover(e: Event) {
        if (!this.isRange || !this.draftRange.start || this.draftRange.end) return;
        const b = (e.target as HTMLElement).closest<HTMLElement>('[data-day]');
        const d = b ? parseDateValue(b.dataset.day) : null;
        if (sameDay(d, this.hoverDay) || !d) return;
        this.hoverDay = d;
        this.rerender();
    }

    /* ================= Teclado ================= */

    private onKey(e: KeyboardEvent) {
        const t = e.target as HTMLElement;
        if (e.key === 'Escape' && this.timeMenu) {
            e.preventDefault(); e.stopPropagation();
            const kind = this.timeMenu; this.timeMenu = null; this.rerender(`t:${kind}`); return;
        }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(true); return; }
        if (t.dataset?.day) return this.onDayKey(e, t);
        if (t.closest?.('.date-grid3')) return this.onGridKey(e, t, 3);
        if (t.closest?.('.date-list')) return this.onListKey(e, t);
        // En el número de la hora / minutos de datetime: ↑ ↓ suben y bajan
        const k = t.dataset?.key;
        if ((k === 't:h' || k === 't:m') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            e.preventDefault();
            const btn = this.bodyEl.querySelector<HTMLElement>(`[data-key="${k}${e.key === 'ArrowUp' ? '+' : '-'}"]`);
            if (btn && btn.getAttribute('aria-disabled') !== 'true') { btn.click(); this.focusActive(k); }
        }
    }

    private onDayKey(e: KeyboardEvent, t: HTMLElement) {
        const cur = parseDateValue(t.dataset.day)!;
        let next: Date | null = null;
        const fd = this.firstDay;
        switch (arrowKey(e, this)) {
            case 'ArrowLeft': next = addDays(cur, -1); break;
            case 'ArrowRight': next = addDays(cur, 1); break;
            case 'ArrowUp': next = addDays(cur, -7); break;
            case 'ArrowDown': next = addDays(cur, 7); break;
            case 'Home': next = addDays(cur, -((cur.getDay() - fd + 7) % 7)); break;
            case 'End': next = addDays(cur, 6 - ((cur.getDay() - fd + 7) % 7)); break;
            case 'PageUp': next = e.shiftKey ? addMonths(cur, -12) : addMonths(cur, -1); break;
            case 'PageDown': next = e.shiftKey ? addMonths(cur, 12) : addMonths(cur, 1); break;
            case 'Enter': case ' ': {
                e.preventDefault();
                if (!this.pickDay(cur)) return;
                // Enter confirma cuando ya está todo elegido (un día, o el rango completo); en datetime falta la hora
                if (e.key === 'Enter' && (this.type === 'calendar' || (this.isRange && this.draftRange.end))) return this.commit();
                return this.rerender(`d:${dayKey(cur)}`);
            }
            default: return;
        }
        e.preventDefault();
        // Sin salirse de los límites
        const { lo, hi } = this.bounds;
        if ((lo != null && next.getTime() + DAY_MS - 1 < lo) || (hi != null && next.getTime() > hi)) return;
        this.focusDate = next;
        if (next.getFullYear() !== this.viewDate.getFullYear() || next.getMonth() !== this.viewDate.getMonth()) {
            this.viewDate = new Date(next.getFullYear(), next.getMonth(), 1);
        }
        this.rerender(`d:${dayKey(next)}`);
    }

    private onGridKey(e: KeyboardEvent, t: HTMLElement, cols: number) {
        const items = [...t.closest('.date-grid3')!.querySelectorAll<HTMLElement>('button.date-b')];
        const i = items.indexOf(t);
        const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
        let n: number;
        const key = arrowKey(e, this);
        if (key in step) n = i + step[key];
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = items.length - 1;
        else if (e.key === 'Enter' && !this.fullPicker && t.getAttribute('aria-selected') === 'true') { e.preventDefault(); return this.commit(); }
        else return;
        e.preventDefault();
        if (n < 0 || n >= items.length) return;
        items.forEach(b => b.tabIndex = -1);
        items[n].tabIndex = 0;
        items[n].focus();
    }

    private onListKey(e: KeyboardEvent, t: HTMLElement) {
        const list = t.closest('.date-list')!;
        const items = [...list.querySelectorAll<HTMLElement>('button.date-b')];
        const i = items.indexOf(t);
        let n: number;
        if (e.key === 'ArrowUp') n = i - 1;
        else if (e.key === 'ArrowDown') n = i + 1;
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = items.length - 1;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            // Entre las columnas de hora y minuto
            const cols = [...this.bodyEl.querySelectorAll<HTMLElement>('.date-list')];
            const other = cols[cols.indexOf(list as HTMLElement) + (arrowKey(e, this) === 'ArrowLeft' ? -1 : 1)];
            if (!other) return;
            e.preventDefault();
            other.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
            return;
        }
        else if (e.key === 'Enter' && list.closest('.date-menu')) { e.preventDefault(); return t.click(); }
        else if (e.key === 'Enter' && t.getAttribute('aria-selected') === 'true') { e.preventDefault(); return this.commit(); }
        else return;
        e.preventDefault();
        // En la lista de datetime las flechas solo mueven el foco (Enter elige)
        if (list.closest('.date-menu')) {
            const dirM = n < i ? -1 : 1;
            while (items[n] && items[n].getAttribute('aria-disabled') === 'true') n += dirM;
            if (!items[n]) return;
            items.forEach(b => b.tabIndex = -1); items[n].tabIndex = 0; items[n].focus();
            return;
        }
        // Salta las opciones deshabilitadas
        const dir = n < i ? -1 : 1;
        while (items[n] && items[n].getAttribute('aria-disabled') === 'true') n += dir;
        if (!items[n]) return;
        items[n].click();
    }
}

define('fs-date-picker', FsDatePicker);

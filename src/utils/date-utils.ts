import { pad } from './helpers';
/**
 * Utilidades de fechas de fs-date-picker: leer y escribir el valor
 * de cada tipo, límites (min / max), fechas deshabilitadas, formato con Intl y el idioma de la página.
 * No tocan el DOM al importarse: valen en el servidor (SSR) y en las pruebas.
 */

/** Los tipos de fs-date-picker */
export type DatePickerKind = 'calendar' | 'date-range' | 'datetime' | 'time' | 'month-year' | 'month' | 'year' | 'weekday';
export const DATE_PICKER_TYPES: DatePickerKind[] = ['calendar', 'date-range', 'datetime', 'time', 'month-year', 'month', 'year', 'weekday'];

export type DateUnit = 'year' | 'month' | 'day' | 'hour' | 'minute' | 'weekday';
export type DateFields = Partial<Record<DateUnit, number>>;
/** Una fecha concreta (deshabilita ese día) o un patrón: { weekday: 0 } los domingos, { month: 11, day: 24 }… */
export type DisabledDate = Date | string | number | DateFields;
export type DisabledDates = DisabledDate[] | ((date: Date, unit: DateUnit) => boolean);

/** Una fecha por partes: year, month (0-11), day, hour, minute, weekday (0 domingo), timestamp, iso, format */
export interface DateDetails {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    weekday: number;
    timestamp: number;
    iso: string;
    format: string;
}
export type DateRange = { start: Date | null; end: Date | null };

/** Opciones de formato */
export interface DateFormatConfig {
    locale?: string;
    config?: Intl.DateTimeFormatOptions;
    /** Separador entre día, mes y año ("/", "-", "."); por defecto el del idioma */
    separate?: string | false;
}

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;
export const MIN_MS = 60_000;

export const startOfDay = (y: number, m: number, d: number) => new Date(y, m, d).getTime();
const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
export const isValidDate = (d: unknown): d is Date => d instanceof Date && !isNaN(d.getTime());

/* ---------------- Idioma ---------------- */

/** Idioma de la página (<html lang>) o del navegador; "en" en el servidor */
export function pageLocale(): string {
    return (typeof document !== 'undefined' && document.documentElement.lang)
        || (typeof navigator !== 'undefined' && navigator.language) || 'en';
}

// Idiomas cuya semana empieza en domingo (si el motor no da Intl.Locale#getWeekInfo)
const SUNDAY_FIRST = /^(en(-US|-CA)?|ja|ko|zh|he|pt-BR|hi)(-|$)/i;
/** Primer día de la semana del idioma: 0 domingo, 1 lunes. En español siempre lunes */
export function firstDayOf(locale: string): number {
    if (/^es\b/i.test(locale)) return 1;
    try {
        const L = new (Intl as any).Locale(locale);
        const info = L.getWeekInfo?.() ?? L.weekInfo;
        if (info?.firstDay) return info.firstDay % 7;
    } catch { /* motor sin Intl.Locale */ }
    return SUNDAY_FIRST.test(locale) ? 0 : 1;
}

/* ---------------- Formato (con caché: crear un Intl.DateTimeFormat es lo caro) ---------------- */

const formatters = new Map<string, Intl.DateTimeFormat>();
export function dateFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const key = locale + JSON.stringify(options);
    let f = formatters.get(key);
    if (!f) {
        try { f = new Intl.DateTimeFormat(locale, options); } catch { f = new Intl.DateTimeFormat('en', options); }
        formatters.set(key, f);
    }
    return f;
}

const DATE_PARTS = new Set(['day', 'month', 'year']);
/**
 * Formatea una fecha: por defecto día, mes y año con 2 dígitos en el idioma de la página.
 * @example formatDate(new Date(2026, 2, 15), { locale: 'es' }) // "15/03/2026"
 */
export function formatDate(date: Date, cfg: DateFormatConfig = {}): string {
    if (!isValidDate(date)) return '';
    const options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric', ...(cfg.config || {}) };
    // undefined quita la parte ({ day: undefined } en month-year)
    for (const k of Object.keys(options) as (keyof Intl.DateTimeFormatOptions)[]) if (options[k] === undefined) delete options[k];
    const f = dateFormatter(cfg.locale || pageLocale(), options);
    const sep = cfg.separate;
    if (!sep || ['long', 'short', 'narrow'].includes(options.month as string)) return f.format(date);
    const parts = f.formatToParts(date);
    return parts.map((p, i) => {
        if (p.type !== 'literal') return p.value;
        const prevDate = DATE_PARTS.has(parts[i - 1]?.type);
        const next = parts[i + 1];
        if (prevDate && next && DATE_PARTS.has(next.type)) return sep;
        if (prevDate && /^[.\s]+$/.test(p.value)) return next ? ' ' : '';
        return p.value;
    }).join('');
}

/** Formato por defecto de cada tipo */
export function typeFormat(type: DatePickerKind, config: Intl.DateTimeFormatOptions = {}): Intl.DateTimeFormatOptions {
    const time = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
    switch (type) {
        case 'month-year': return { day: undefined, ...config };
        case 'datetime': return { ...time, ...config };
        case 'year': return { day: undefined, month: undefined, ...config };
        case 'month': return { day: undefined, year: undefined, month: 'long', ...config };
        case 'time': return { day: undefined, year: undefined, month: undefined, ...time, ...config };
        case 'weekday': return { day: undefined, year: undefined, month: undefined, weekday: 'long', ...config };
        default: return { ...config };
    }
}

/** Texto de ayuda del campo vacío según el idioma: "dd/mm/aaaa" en español, "mm/dd/yyyy" en inglés de EE. UU. */
export function datePlaceholder(type: DatePickerKind, locale: string): string {
    const es = /^es\b/i.test(locale);
    const L = es ? { day: 'dd', month: 'mm', year: 'aaaa', hour: 'hh', minute: 'mm' } : { day: 'dd', month: 'mm', year: 'yyyy', hour: 'hh', minute: 'mm' };
    if (type === 'month' || type === 'weekday') return es ? '- SELECCIONE -' : '- SELECT -';
    if (type === 'time') return `${L.hour}:${L.minute}`;
    if (type === 'year') return L.year;
    const opts = typeFormat(type === 'date-range' ? 'calendar' : type);
    const clean: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric', ...opts };
    for (const k of Object.keys(clean) as (keyof Intl.DateTimeFormatOptions)[]) if (clean[k] === undefined) delete clean[k];
    let text: string;
    try {
        text = dateFormatter(locale, clean).formatToParts(new Date(2026, 10, 22, 13, 45))
            .map(p => (p.type in L ? L[p.type as keyof typeof L] : p.type === 'literal' ? p.value : '')).join('');
    } catch { text = `${L.year}-${L.month}-${L.day}`; }
    return type === 'date-range' ? `${text} – ${text}` : text;
}

/* ---------------- Valor (el que va al formulario) ---------------- */

/**
 * El valor como texto, el que envía el formulario (los formatos de los <input> nativos):
 * calendar "AAAA-MM-DD" · datetime "AAAA-MM-DDTHH:mm" · time "HH:mm" · month-year "AAAA-MM" · year "AAAA" ·
 * month "MM" (01-12) · weekday "0"-"6" (0 domingo, como Date#getDay) · date-range "AAAA-MM-DD/AAAA-MM-DD" (intervalo ISO 8601)
 */
export function toValueString(type: DatePickerKind, d: Date | null): string {
    if (!isValidDate(d)) return '';
    const date = `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    switch (type) {
        case 'datetime': return `${date}T${time}`;
        case 'time': return time;
        case 'month-year': return date.slice(0, 7);
        case 'year': return pad(d.getFullYear(), 4);
        case 'month': return pad(d.getMonth() + 1);
        case 'weekday': return String(d.getDay());
        default: return date;
    }
}
export function rangeToString(r: DateRange): string {
    if (!r.start) return '';
    return `${toValueString('calendar', r.start)}/${r.end ? toValueString('calendar', r.end) : ''}`;
}

/**
 * Lee una fecha: Date, timestamp, "today", "AAAA-MM-DD" (fecha local, no UTC), "AAAA-MM-DDTHH:mm", cualquier ISO,
 * un objeto { year, month, day, hour, minute } / { weekday } o, según el tipo, "HH:mm", "AAAA-MM", "AAAA", "MM", "0"-"6".
 * null si no es válida.
 */
export function parseDateValue(v: unknown, type: DatePickerKind = 'calendar'): Date | null {
    if (v === null || v === undefined || v === '') return null;
    if (v instanceof Date) return isValidDate(v) ? new Date(v.getTime()) : null;
    if (typeof v === 'number') {
        if (type === 'weekday' && v >= 0 && v <= 6) return new Date(2012, 0, 1 + v);
        const d = new Date(v);
        return isValidDate(d) ? d : null;
    }
    if (typeof v === 'object') {
        const o = v as DateFields;
        if (o.day == null && o.weekday != null) return new Date(2012, 0, 1 + o.weekday, o.hour ?? 0, o.minute ?? 0);
        if (['year', 'month', 'day', 'hour', 'minute'].some(k => k in o)) {
            return new Date(o.year ?? 2012, o.month ?? 0, o.day ?? 1, o.hour ?? 0, o.minute ?? 0);
        }
        return null;
    }
    const s = String(v).trim();
    if (s === 'today') { const d = new Date(); d.setSeconds(0, 0); return d; }
    let m: RegExpExecArray | null;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/.exec(s))) {
        const d = new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
        return d.getMonth() === +m[2] - 1 ? d : null;
    }
    if ((m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(s))) return +m[1] < 24 && +m[2] < 60 ? new Date(2000, 0, 1, +m[1], +m[2]) : null;
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return +m[2] >= 1 && +m[2] <= 12 ? new Date(+m[1], +m[2] - 1, 1) : null;
    if (/^\d{4}$/.test(s) && type !== 'month' && type !== 'weekday') return new Date(+s, 0, 1);
    if (/^\d{1,2}$/.test(s)) {
        if (type === 'weekday') return +s <= 6 ? new Date(2012, 0, 1 + +s) : null;
        if (type === 'month') return +s >= 1 && +s <= 12 ? new Date(2000, +s - 1, 1) : null;
    }
    if (!/\d/.test(s)) return null;
    const d = new Date(s);
    return isValidDate(d) ? d : null;
}

/** Lee un rango: "AAAA-MM-DD/AAAA-MM-DD", { start, end } o [start, end]. Si el fin es anterior, los ordena */
export function parseRangeValue(v: unknown): DateRange {
    let a: unknown = null, b: unknown = null;
    if (Array.isArray(v)) [a, b] = v;
    else if (v && typeof v === 'object' && !(v instanceof Date) && ('start' in v || 'end' in v)) ({ start: a, end: b } = v as any);
    else if (typeof v === 'string' && v.includes('/')) [a, b] = v.split('/');
    else a = v;
    let start = parseDateValue(a), end = parseDateValue(b);
    start?.setHours(0, 0, 0, 0); end?.setHours(0, 0, 0, 0);
    if (!start && end) [start, end] = [end, null];
    if (start && end && end < start) [start, end] = [end, start];
    return { start, end };
}

/** Lo que trae el evento change */
export function toDetails(d: Date, cfg: DateFormatConfig = {}): DateDetails {
    return {
        year: d.getFullYear(), month: d.getMonth(), day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(),
        weekday: d.getDay(), timestamp: d.getTime(), iso: d.toISOString(), format: formatDate(d, cfg),
    };
}

/* ---------------- Límites ---------------- */

/** Valor comparable según el tipo: cada tipo se limita en su unidad (time la hora del día, month el mes…) */
export function keyOf(type: DatePickerKind, d: Date): number {
    switch (type) {
        case 'time': return d.getHours() * 60 + d.getMinutes();
        case 'year': return d.getFullYear();
        case 'month': return d.getMonth();
        case 'month-year': return d.getFullYear() * 12 + d.getMonth();
        case 'weekday': return d.getDay();
        case 'datetime': return d.getTime();
        default: return startOfDay(d.getFullYear(), d.getMonth(), d.getDate());
    }
}

/** ¿El intervalo [from, to] toca el permitido [min, max]? */
export const overlaps = (from: number, to: number, min?: number | null, max?: number | null) =>
    (min == null || to >= min) && (max == null || from <= max);

/** Límites en ms para los tipos con calendario: sin hora, el máximo incluye todo su día */
export function boundsMs(type: DatePickerKind, min: Date | null, max: Date | null): { lo?: number; hi?: number } {
    const timed = type === 'datetime';
    return {
        lo: min ? (timed ? min.getTime() : startOfDay(min.getFullYear(), min.getMonth(), min.getDate())) : undefined,
        hi: max ? (timed ? max.getTime() : startOfDay(max.getFullYear(), max.getMonth(), max.getDate()) + DAY_MS - 1) : undefined,
    };
}

/* ---------------- Fechas deshabilitadas ---------------- */

/** Patrones: una fecha concreta es su día; un objeto, sus campos tal cual */
function toMatchers(list: DisabledDate[] = []): DateFields[] {
    return list.map(v => {
        if (v && typeof v === 'object' && !(v instanceof Date)) return v as DateFields;
        const d = parseDateValue(v);
        return d ? { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() } : {};
    }).filter(m => Object.keys(m).length > 0);
}

/** Solo cuenta un patrón si la opción tiene todos sus campos: { hour: 13 } no deshabilita días enteros */
const matchesAny = (matchers: DateFields[], fields: DateFields) =>
    matchers.some(m => (Object.keys(m) as DateUnit[]).every(k => fields[k] !== undefined && fields[k] === m[k]));

export const dayFields = (y: number, m: number, d: number): DateFields => ({ year: y, month: m, day: d, weekday: new Date(y, m, d).getDay() });

/** Devuelve la función "¿está bloqueado?" de disabledDates (lista o función) */
export function blocker(dd: DisabledDates | null | undefined): (fields: DateFields, unit: DateUnit) => boolean {
    if (!dd) return () => false;
    if (typeof dd === 'function') {
        return (f, unit) => !!dd(new Date(f.year ?? 2012, f.month ?? 0, f.day ?? 1 + (f.weekday ?? 0), f.hour ?? 0, f.minute ?? 0), unit);
    }
    const matchers = toMatchers(dd);
    return (f) => matchesAny(matchers, f);
}

/* ---------------- Calendario ---------------- */

/** Semanas del mes (filas de 7) con el día 1 en la columna de su día de la semana; null en los huecos */
export function monthMatrix(y: number, m: number, firstDay: number): (number | null)[][] {
    const offset = (new Date(y, m, 1).getDay() - firstDay + 7) % 7;
    const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth(y, m) }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
}

/** Suma meses sin saltarse ninguno (31 de enero + 1 mes = 28/29 de febrero, no 3 de marzo) */
export function addMonths(d: Date, n: number): Date {
    const r = new Date(d.getFullYear(), d.getMonth() + n, 1, d.getHours(), d.getMinutes());
    r.setDate(Math.min(d.getDate(), daysInMonth(r.getFullYear(), r.getMonth())));
    return r;
}
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
export const sameDay = (a: Date | null | undefined, b: Date | null | undefined) =>
    !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * Elegir un día en un rango: sin inicio, es el inicio; sin fin, el fin (y se ordenan);
 * con los dos, mueve el extremo más cercano (o el que queda por fuera)
 */
export function pickRange(r: DateRange, day: Date): DateRange {
    const { start, end } = r;
    if (!start) return { start: day, end: null };
    if (!end) return start > day ? { start: day, end: start } : { start, end: day };
    if (day < start) return { start: day, end };
    if (day > end) return { start, end: day };
    return Math.abs(+day - +start) <= Math.abs(+end - +day) ? { start: day, end } : { start, end: day };
}

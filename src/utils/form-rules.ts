/**
 * Reglas de validación de fs-form, con sus mensajes en español e inglés.
 * Se pueden usar solas, sin el componente: validateValue('abc', { required: true, minLength: 5 }) → "El mínimo es de 5 valores".
 * No tocan el DOM: valen en el servidor y en Node.
 */
import { customText, isSpanish } from '../i18n';

/** Un archivo: File del navegador, un objeto con name / type / size, o solo su nombre / URL */
export type FormFile = string | File | { name?: string; fileName?: string; uri?: string; mimeType?: string; type?: string; size?: number; fileSize?: number };

/** Las reglas de un campo */
export interface InputValidation {
    required?: boolean;
    email?: boolean;
    /** Número (acepta decimales con "." o ",") */
    number?: boolean;
    /** Número entero */
    integer?: boolean;
    /** Número mayor que 0 */
    positive?: boolean;
    /** Valor numérico mínimo / máximo */
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    /** Teléfono: dígitos con +, espacios, guiones o paréntesis; de 7 a 15 dígitos */
    phone?: boolean;
    /** URL (con o sin http/https) */
    url?: boolean;
    /** Solo letras (con acentos y ñ) y espacios */
    alpha?: boolean;
    /** Solo letras, números y espacios */
    alphanumeric?: boolean;
    /** Igual que otro campo del formulario (confirmar contraseña: sameAs: 'password') */
    sameAs?: string;
    /** Listas (selección múltiple, casillas con el mismo name, archivos): mínimo / máximo de elementos */
    minItems?: number;
    maxItems?: number;
    /** Tipos de archivo permitidos: extensiones ('png', '.mp4') o tipos MIME ('image/*', 'application/pdf') */
    fileTypes?: string[];
    /** Tamaño máximo de archivo en bytes (5 * 1024 * 1024) */
    maxFileSize?: number;
    /** Regla propia: recibe todos los valores del formulario; devuelve el mensaje de error o nada */
    custom?: (values: Record<string, any>) => any;
    pattern?: RegExp;
    /** Mensajes propios por regla: { required: 'Pon tu nombre', min: 'Mínimo {{min}} años' } */
    messages?: Partial<Record<RuleName, string>>;
}
export type RuleName = Exclude<keyof InputValidation, 'messages' | 'custom'>;
export const RULE_NAMES: RuleName[] = ['required', 'email', 'number', 'integer', 'positive', 'min', 'max', 'minLength', 'maxLength',
    'phone', 'url', 'alpha', 'alphanumeric', 'sameAs', 'minItems', 'maxItems', 'fileTypes', 'maxFileSize', 'pattern'];

/** Los mensajes de las reglas ({{min}}, {{max}}, {{types}}, {{size}} se sustituyen) */
export const MESSAGES: Record<'es' | 'en', Record<RuleName, string>> = {
    en: {
        required: 'Required field',
        email: 'Invalid email',
        number: 'Must be a numeric value',
        minLength: 'Minimum length is {{min}}',
        pattern: 'The value does not match the expected format.',
        maxLength: 'Maximum length is {{max}}',
        phone: 'Invalid phone number',
        url: 'Invalid URL',
        integer: 'Must be a whole number',
        positive: 'Must be greater than 0',
        min: 'Minimum value is {{min}}',
        max: 'Maximum value is {{max}}',
        sameAs: 'Values do not match',
        alpha: 'Only letters are allowed',
        alphanumeric: 'Only letters and numbers are allowed',
        minItems: 'Select at least {{min}}',
        maxItems: 'Select at most {{max}}',
        fileTypes: 'File type not allowed ({{types}})',
        maxFileSize: 'File is too large (max {{size}})',
    },
    es: {
        required: 'Campo requerido',
        email: 'Correo inválido',
        number: 'Debe ser un valor numérico',
        minLength: 'El mínimo es de {{min}} valores',
        pattern: 'El valor no coincide con el formato esperado.',
        maxLength: 'El máximo es de {{max}} caracteres',
        phone: 'Teléfono no válido',
        url: 'URL no válida',
        integer: 'Debe ser un número entero',
        positive: 'Debe ser mayor que 0',
        min: 'El valor mínimo es {{min}}',
        max: 'El valor máximo es {{max}}',
        sameAs: 'Los valores no coinciden',
        alpha: 'Solo se permiten letras',
        alphanumeric: 'Solo se permiten letras y números',
        minItems: 'Elige al menos {{min}}',
        maxItems: 'Elige como máximo {{max}}',
        fileTypes: 'Tipo de archivo no permitido ({{types}})',
        maxFileSize: 'El archivo es demasiado grande (máx. {{size}})',
    },
};

/**
 * Cambia los mensajes por defecto de toda la app
 * @example setValidationMessages({ required: 'Obligatorio' }, 'es')
 */
export function setValidationMessages(messages: Partial<Record<RuleName, string>>, lang: 'es' | 'en' = isSpanish() ? 'es' : 'en'): void {
    Object.assign(MESSAGES[lang], messages);
}

const interpolate = (text: string, params?: Record<string, string | number>) =>
    text.replace(/{{(\w+)}}/g, (_, k) => String(params?.[k] ?? ''));

/** El mensaje por defecto de una regla en el idioma de la página */
export const ruleMessage = (rule: RuleName, params?: Record<string, string | number>) =>
    interpolate(customText(rule) ?? MESSAGES[isSpanish() ? 'es' : 'en'][rule], params);

/* ---------------- Las comprobaciones ---------------- */

const emailValidator =
    /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
const urlValidator = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(:\d+)?([/?#]\S*)?$/i;
const phoneValidator = /^\+?[\d\s().-]+$/;
const LETTERS = 'a-zA-ZÀ-ÖØ-öø-ÿĀ-žñÑ';
const alphaValidator = new RegExp(`^[${LETTERS}\\s]+$`);
const alphanumericValidator = new RegExp(`^[${LETTERS}0-9\\s]+$`);

const toNumber = (v: any) => (typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.')));
/** 5242880 → "5 MB" */
export const formatBytes = (b: number) => b >= 1048576 ? `${+(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`;

/** Funciones sueltas de cada regla: true si el valor (no vacío) la cumple */
export const isEmail = (v: string) => emailValidator.test(v);
export const isNumber = (v: string) => /^[-+]?\d*([.,]?\d+)?$/.test(v);
export const isInteger = (v: string) => /^[-+]?\d+$/.test(v.trim());
export const isUrl = (v: string) => urlValidator.test(v.trim());
export const isAlpha = (v: string) => alphaValidator.test(v);
export const isAlphanumeric = (v: string) => alphanumericValidator.test(v);
export function isPhone(v: string) {
    const digits = v.replace(/\D/g, '').length;
    return phoneValidator.test(v) && digits >= 7 && digits <= 15;
}

/** Nombre, tipo MIME y tamaño de los archivos del valor (File, objetos de selectores o textos) */
const filesOf = (value: any) => (value instanceof Object && typeof value.length === 'number' && !Array.isArray(value) && typeof value !== 'string'
    ? Array.from(value as ArrayLike<FormFile>) : Array.isArray(value) ? value : [value]).map((f: any) => {
        const name: string = typeof f === 'string' ? f : (f?.name ?? f?.fileName ?? f?.uri ?? '');
        const mime: string = typeof f === 'string' ? '' : (f?.mimeType ?? (f?.type?.includes('/') ? f.type : '') ?? '');
        return {
            ext: (name.split(/[?#]/)[0].split('.').pop() || '').toLowerCase(),
            mime: (mime || '').toLowerCase(),
            size: typeof f === 'string' ? undefined : (f?.size ?? f?.fileSize) as number | undefined,
        };
    });
const typeAllowed = (file: { ext: string; mime: string }, types: string[]) => types.some(t => {
    const type = t.toLowerCase().trim().replace(/^\./, '');
    if (!type.includes('/')) return file.ext === type;
    return type.endsWith('/*') ? file.mime.startsWith(type.slice(0, -1)) : file.mime === type;
});

export const isEmptyValue = (value: any) => value === null || value === undefined || value === ''
    || (Array.isArray(value) && !value.length) || (typeof FileList !== 'undefined' && value instanceof FileList && !value.length);

/**
 * Valida un valor con unas reglas. Devuelve el mensaje del primer error o "".
 * `values`: todos los valores del formulario (para sameAs y custom).
 * @example validateValue('', { required: true })                       // "Campo requerido"
 * @example validateValue('12', { integer: true, min: 18 })               // "El valor mínimo es 18"
 * @example validateValue('b', { sameAs: 'password' }, { password: 'a' })  // "Los valores no coinciden"
 */
export function validateValue(value: any, rules?: InputValidation | null, values: Record<string, any> = {}): string {
    if (!rules) return '';
    const fail = (rule: RuleName, params?: Record<string, string | number>) => {
        const custom = rules.messages?.[rule];
        return custom ? interpolate(custom, params) : ruleMessage(rule, params);
    };
    const isEmpty = isEmptyValue(value);
    if (rules.required && (isEmpty || value === false)) return fail('required');
    if (rules.custom) {
        const error = rules.custom(values);
        if (error) return String(error);
    }
    if (rules.sameAs && value !== values[rules.sameAs]) return fail('sameAs');
    if (isEmpty) return '';
    const text = typeof value === 'string' ? value : String(value);
    const num = toNumber(value);
    const length = typeof value === 'string' || Array.isArray(value) ? value.length : text.length;
    if (rules.email && !isEmail(text)) return fail('email');
    if (rules.number && !isNumber(text)) return fail('number');
    if (rules.integer && !isInteger(text)) return fail('integer');
    if (rules.positive && !(num > 0)) return fail('positive');
    if (rules.min != null && !(num >= rules.min)) return fail('min', { min: rules.min });
    if (rules.max != null && !(num <= rules.max)) return fail('max', { max: rules.max });
    if (rules.minLength && length < rules.minLength) return fail('minLength', { min: rules.minLength });
    if (rules.maxLength && length > rules.maxLength) return fail('maxLength', { max: rules.maxLength });
    if (rules.phone && !isPhone(text)) return fail('phone');
    if (rules.url && !isUrl(text)) return fail('url');
    if (rules.alpha && !isAlpha(text)) return fail('alpha');
    if (rules.alphanumeric && !isAlphanumeric(text)) return fail('alphanumeric');
    if (rules.minItems != null && Array.isArray(value) && value.length < rules.minItems) return fail('minItems', { min: rules.minItems });
    if (rules.maxItems != null && Array.isArray(value) && value.length > rules.maxItems) return fail('maxItems', { max: rules.maxItems });
    if (rules.fileTypes?.length && filesOf(value).some(f => !typeAllowed(f, rules.fileTypes!)))
        return fail('fileTypes', { types: rules.fileTypes.join(', ') });
    if (rules.maxFileSize && filesOf(value).some(f => f.size != null && f.size > rules.maxFileSize!))
        return fail('maxFileSize', { size: formatBytes(rules.maxFileSize) });
    if (rules.pattern && !rules.pattern.test(text)) return fail('pattern');
    return '';
}

/* ---------------- Reglas escritas en HTML ---------------- */

const ALIASES: Record<string, RuleName> = {
    'min-length': 'minLength', minlength: 'minLength', 'max-length': 'maxLength', maxlength: 'maxLength',
    'same-as': 'sameAs', sameas: 'sameAs', 'min-items': 'minItems', minitems: 'minItems', 'max-items': 'maxItems', maxitems: 'maxItems',
    'file-types': 'fileTypes', filetypes: 'fileTypes', 'max-file-size': 'maxFileSize', maxfilesize: 'maxFileSize',
};
const SIZE_UNITS: Record<string, number> = { b: 1, kb: 1024, mb: 1048576, gb: 1073741824 };

/** "5MB", "500 KB", "1024" → bytes */
export function parseBytes(v: string): number {
    const m = /^\s*([\d.]+)\s*(b|kb|mb|gb)?\s*$/i.exec(v);
    return m ? Math.round(parseFloat(m[1]) * SIZE_UNITS[(m[2] || 'b').toLowerCase()]) : NaN;
}

/**
 * Lee las reglas del atributo `rules`: nombres separados por "|", con su parámetro tras ":".
 * pattern va al final (su expresión puede llevar "|"). Acepta camelCase (minLength) y guiones (min-length).
 * @example parseRules('required|email|maxLength:80')
 * @example parseRules('fileTypes:png,jpg,image/*|maxFileSize:5MB')
 * @example parseRules('required|pattern:^[A-Z]{3}\\d{3}$')
 */
export function parseRules(text: string | null | undefined): InputValidation {
    const rules: InputValidation = {};
    if (!text) return rules;
    let rest = text.trim();
    // pattern se queda con todo lo que sigue
    const p = rest.search(/(^|\|)\s*pattern\s*:/);
    if (p >= 0) {
        const raw = rest.slice(p).replace(/^\|?\s*pattern\s*:/, '');
        try { rules.pattern = new RegExp(raw.startsWith('^') ? raw : `^(?:${raw})$`); } catch { /* expresión inválida: se ignora */ }
        rest = rest.slice(0, p);
    }
    for (const token of rest.split('|')) {
        const [rawName, ...params] = token.split(':');
        const name0 = rawName.trim();
        if (!name0) continue;
        const name = (ALIASES[name0.toLowerCase()] ?? name0) as RuleName;
        const arg = params.join(':').trim();
        switch (name) {
            case 'min': case 'max': case 'minLength': case 'maxLength': case 'minItems': case 'maxItems': {
                const n = Number(arg);
                if (arg !== '' && !isNaN(n)) (rules as any)[name] = n;
                break;
            }
            case 'sameAs': if (arg) rules.sameAs = arg; break;
            case 'fileTypes': if (arg) rules.fileTypes = arg.split(',').map(s => s.trim()).filter(Boolean); break;
            case 'maxFileSize': { const n = parseBytes(arg); if (!isNaN(n)) rules.maxFileSize = n; break; }
            default:
                if ((RULE_NAMES as string[]).includes(name)) (rules as any)[name] = arg === '' ? true : arg !== 'false';
        }
    }
    return rules;
}

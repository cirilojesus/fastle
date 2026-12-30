import { say, isRtl, arrowKey } from './i18n';
import { applyScheme, css, define, focusRing, tr, uid, setAttr } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { svgIcon } from './utils/image-editor-icons';
import { safeUrl, sanitizeHtml, sanitizeToFragment } from './utils/rich-text-editor-sanitize';
import { esc } from './utils/helpers';
import { FormControl } from './utils/form-control';

export { sanitizeHtml } from './utils/rich-text-editor-sanitize';

/** Lo que tiene aplicado el texto donde está el cursor (para marcar los botones activos). */
export type RichEditorState = {
    bold?: boolean; italic?: boolean; underline?: boolean; strikeThrough?: boolean; subscript?: boolean; superscript?: boolean;
    insertUnorderedList?: boolean; insertOrderedList?: boolean; checkList?: boolean;
    justifyLeft?: boolean; justifyCenter?: boolean; justifyRight?: boolean; justifyFull?: boolean;
    /** Interlineado del párrafo (null = el normal) */
    lineHeight?: number | null;
    /** Espaciado entre letras en px (null = el normal) */
    letterSpacing?: number | null;
    quote?: boolean; code?: boolean;
    /** El cursor está dentro de una tabla */
    table?: boolean;
    /** Bloque actual: p, h1, h2, h3, blockquote, pre… */
    block?: string;
    /** Tamaño de <font size> (1-7) */
    fontSize?: string;
    /** href del enlace donde está el cursor (null si no hay) */
    link?: string | null;
    /** El texto seleccionado ahora mismo ('' si solo está el cursor) */
    selection?: string;
};

export type RichToolbarAction =
    | 'bold' | 'italic' | 'underline' | 'strike' | 'heading' | 'fontSize' | 'bulletList' | 'orderedList' | 'checkList'
    | 'alignLeft' | 'alignCenter' | 'alignRight' | 'quote' | 'code' | 'link' | 'removeFormat' | 'undo' | 'redo'
    | 'textColor' | 'highlight' | 'image' | 'table' | 'hr'
    | 'subscript' | 'superscript' | 'alignJustify' | 'lineHeight' | 'letterSpacing'
    /** Separador */
    | '|';

/** Un botón propio en la barra */
export type RichToolbarCustom = {
    key: string;
    /** Un nombre de icono de youricons ('heart'), un SVG o un elemento (p. ej. un <yi-icon>) */
    icon: string | Element;
    label?: string;
    onPress: (editor: FsRichTextEditor) => void;
    isActive?: (state: RichEditorState) => boolean;
};

export type RichMention = string | { id: string; label: string };
export type RichMentions = { data: RichMention[]; trigger?: string; max?: number };

/** Utilidades que reciben los comandos propios: (value, ed) => … */
export interface RichCommandApi {
    root: HTMLElement;
    selection: () => Selection | null;
    range: () => Range | null;
    selectedText: () => string;
    closest: (selector: string) => Element | null;
    blocks: () => HTMLElement[];
    exec: (name: string, value?: string | null) => boolean;
    command: (name: string, value?: unknown) => void;
    insertHTML: (html: string) => void;
    insertText: (text: string) => void;
    wrap: (tag: string, attrs?: Record<string, string>) => HTMLElement | null;
    /** Lanza el evento "custom-event" en el editor con { event, data } */
    emit: (event: string, data?: unknown) => void;
}
export type RichCustomCommand = (value: any, ed: RichCommandApi) => void;

/** Los botones de la barra por defecto ('|' es un separador) */
export const DEFAULT_TOOLBAR: RichToolbarAction[] = [
    'bold', 'italic', 'underline', 'strike', 'subscript', 'superscript', '|', 'heading', 'fontSize', 'textColor', 'highlight', '|',
    'bulletList', 'orderedList', 'checkList', '|', 'alignLeft', 'alignCenter', 'alignRight', 'alignJustify', 'lineHeight', 'letterSpacing', '|',
    'link', 'image', 'table', 'quote', 'hr', '|', 'undo', 'redo', 'removeFormat',
];

// Colores del contenido en hex fijo (no del tema): el HTML guardado se ve igual en cualquier sitio
const TEXT_COLORS = ['#111827', '#6B7280', '#DC2626', '#EA580C', '#CA8A04', '#16A34A', '#0891B2', '#2563EB', '#7C3AED', '#DB2777'];
const HIGHLIGHT_COLORS = ['#FEF08A', '#FED7AA', '#FECACA', '#BBF7D0', '#BAE6FD', '#DDD6FE', '#FBCFE8', '#E5E7EB'];
const LINE_HEIGHTS = [1, 1.5, 2, 2.5];
const LETTER_SPACINGS = [0.5, 1, 2, 3];
const TABLE_SIZES = [{ rows: 2, cols: 2 }, { rows: 3, cols: 3 }, { rows: 4, cols: 3 }, { rows: 4, cols: 4 }];
const FONT_SIZES: [string, string, string][] = [['2', 'Pequeño', 'Small'], ['3', 'Normal', 'Normal'], ['5', 'Grande', 'Large'], ['6', 'Enorme', 'Huge']];
const BLOCKS = 'p,div,h1,h2,h3,h4,h5,h6,li,blockquote,pre';
const ZWSP = /[​\s]/g;

const isMac = () => typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.platform || navigator.userAgent);
const mod = () => (isMac() ? '⌘' : 'Ctrl+');

/** Comando de cada botón simple y qué mirar del estado para marcarlo activo */
const SIMPLE: Partial<Record<RichToolbarAction, { cmd: string; active?: keyof RichEditorState }>> = {
    bold: { cmd: 'bold', active: 'bold' }, italic: { cmd: 'italic', active: 'italic' }, underline: { cmd: 'underline', active: 'underline' },
    strike: { cmd: 'strikeThrough', active: 'strikeThrough' }, bulletList: { cmd: 'insertUnorderedList', active: 'insertUnorderedList' },
    orderedList: { cmd: 'insertOrderedList', active: 'insertOrderedList' }, checkList: { cmd: 'checkList', active: 'checkList' },
    alignLeft: { cmd: 'justifyLeft', active: 'justifyLeft' }, alignCenter: { cmd: 'justifyCenter', active: 'justifyCenter' },
    alignRight: { cmd: 'justifyRight', active: 'justifyRight' }, quote: { cmd: 'quote', active: 'quote' }, code: { cmd: 'code', active: 'code' },
    removeFormat: { cmd: 'removeFormat' }, undo: { cmd: 'undo' }, redo: { cmd: 'redo' }, hr: { cmd: 'insertHorizontalRule' },
    subscript: { cmd: 'subscript', active: 'subscript' }, superscript: { cmd: 'superscript', active: 'superscript' },
    alignJustify: { cmd: 'justifyFull', active: 'justifyFull' },
};

/** Nombre (y atajo) de cada botón */
function labelOf(a: RichToolbarAction): string {
    const m = mod();
    const L: Record<string, [string, string]> = {
        bold: ['Negrita ({{m}}B)', 'Bold ({{m}}B)'], italic: ['Cursiva ({{m}}I)', 'Italic ({{m}}I)'], underline: ['Subrayado ({{m}}U)', 'Underline ({{m}}U)'],
        strike: ['Tachado', 'Strikethrough'], subscript: ['Subíndice', 'Subscript'], superscript: ['Superíndice', 'Superscript'],
        heading: ['Título', 'Heading'], fontSize: ['Tamaño de letra', 'Font size'], textColor: ['Color del texto', 'Text color'],
        highlight: ['Resaltar', 'Highlight'], bulletList: ['Lista ({{m}}⇧8)', 'Bulleted list ({{m}}⇧8)'],
        orderedList: ['Lista numerada ({{m}}⇧7)', 'Numbered list ({{m}}⇧7)'], checkList: ['Lista de tareas ({{m}}⇧9)', 'Checklist ({{m}}⇧9)'],
        alignLeft: ['Alinear a la izquierda', 'Align left'], alignCenter: ['Centrar', 'Align center'], alignRight: ['Alinear a la derecha', 'Align right'],
        alignJustify: ['Justificar', 'Justify'], lineHeight: ['Interlineado', 'Line height'], letterSpacing: ['Espaciado entre letras', 'Letter spacing'],
        link: ['Enlace ({{m}}K)', 'Link ({{m}}K)'], image: ['Imagen', 'Image'], table: ['Tabla', 'Table'], quote: ['Cita', 'Quote'], code: ['Código', 'Code'],
        hr: ['Línea horizontal', 'Horizontal rule'], undo: ['Deshacer ({{m}}Z)', 'Undo ({{m}}Z)'], redo: ['Rehacer ({{m}}⇧Z)', 'Redo ({{m}}⇧Z)'],
        removeFormat: ['Quitar formato', 'Clear formatting'],
    };
    const v = L[a];
    return v ? tr(v[0], v[1], { m }) : a;
}

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const richTextEditorSheet = createComponentSheet(css`
:host{display:block;min-width:0}
.rich-text-field{position:relative;display:flex;flex-direction:column;gap:6px}
.rich-text-label{font-size:13px;font-weight:600;color:var(--fs-text)}
.rich-text-label:empty{display:none}
.rich-text-req{color:var(--fs-danger-100);margin-inline-start:2px}
.rich-text-box{display:flex;flex-direction:column;border:1px solid var(--fs-field-border,var(--fs-border));border-radius:var(--fs-radius);background:var(--fs-field-bg,var(--fs-surface));color:var(--fs-text);
  transition:border-color var(--fs-duration),box-shadow var(--fs-duration)}
.rich-text-box:focus-within{border-color:var(--c-100);${focusRing}}
:host([error]) .rich-text-box,.rich-text-invalid .rich-text-box{border-color:var(--fs-danger-100)}
:host([error]) .rich-text-box:focus-within{box-shadow:0 0 0 3px var(--fs-danger-50)}
:host([disabled]) .rich-text-box,:host(:disabled) .rich-text-box{opacity:.55;cursor:not-allowed}
.rich-text-toolbar{display:flex;flex-wrap:nowrap;align-items:center;gap:2px;padding:4px;border-bottom:1px solid var(--fs-border);
  overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;contain:inline-size}
.rich-text-toolbar::-webkit-scrollbar{display:none}
.rich-text-toolbar>.rich-text-tb,.rich-text-toolbar>.rich-text-sep,.rich-text-toolbar>*{flex:none}
/* una sola fila con scroll: un degradado avisa de que hay más botones a un lado */
.rich-text-toolbar.rich-text-more-r{-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 40px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 40px),transparent)}
.rich-text-toolbar.rich-text-more-l{-webkit-mask-image:linear-gradient(to left,#000 calc(100% - 40px),transparent);mask-image:linear-gradient(to left,#000 calc(100% - 40px),transparent)}
.rich-text-toolbar.rich-text-more-l.rich-text-more-r{-webkit-mask-image:linear-gradient(to right,transparent,#000 40px,#000 calc(100% - 40px),transparent);mask-image:linear-gradient(to right,transparent,#000 40px,#000 calc(100% - 40px),transparent)}
.rich-text-bottom .rich-text-toolbar{order:2;border-bottom:0;border-top:1px solid var(--fs-border)}
.rich-text-toolbar:empty{display:none}
.rich-text-tb{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:6px;
  color:var(--fs-gray-100);cursor:pointer;transition:background-color var(--fs-duration),color var(--fs-duration),box-shadow var(--fs-duration)}
.rich-text-tb:hover{background:var(--fs-hover,var(--fs-surface-50));color:var(--fs-text)}
.rich-text-tb:focus-visible{${focusRing}}
.rich-text-tb[aria-pressed="true"],.rich-text-tb[aria-expanded="true"]{background:var(--fs-light-50);color:var(--c-100)}
.rich-text-tb:disabled{opacity:.35;cursor:default;background:none}
.rich-text-tb.rich-text-has-menu{width:auto;padding:0 2px 0 6px}
.rich-text-tb.rich-text-has-menu::after{content:'';width:0;height:0;margin-inline-start:2px;border:3px solid transparent;border-top-color:currentColor;transform:translateY(2px)}
.rich-text-sep{width:1px;height:20px;margin:0 4px;background:var(--fs-border)}
.rich-text-content{outline:none;padding:12px;min-height:var(--min-h,120px);max-height:var(--max-h,320px);overflow:auto;font-size:15px;line-height:1.45;
  word-wrap:break-word;overflow-wrap:anywhere;cursor:text}
.rich-text-content.rich-text-empty::before{content:attr(data-placeholder);color:var(--fs-placeholder,var(--fs-text-subtle));pointer-events:none;position:absolute}
.rich-text-content>:first-child{margin-top:0}
.rich-text-content p,.rich-text-content div{margin:0 0 .4em}
.rich-text-content h1{font-size:1.6em;margin:.3em 0}.rich-text-content h2{font-size:1.35em;margin:.3em 0}.rich-text-content h3{font-size:1.15em;margin:.3em 0}
.rich-text-content ul,.rich-text-content ol{padding-inline-start:1.4em;margin:0 0 .4em}
.rich-text-content ul.checklist{list-style:none;padding-inline-start:.1em}
.rich-text-content ul.checklist li{position:relative;padding-inline-start:1.7em}
.rich-text-content ul.checklist li::before{content:'';position:absolute;inset-inline-start:0;top:.2em;width:1.05em;height:1.05em;border:1.5px solid var(--fs-text-subtle);border-radius:4px;box-sizing:border-box;cursor:pointer}
.rich-text-content ul.checklist li[data-checked="true"]::before{background:var(--c-100);border-color:var(--c-100)}
.rich-text-content ul.checklist li[data-checked="true"]::after{content:'';position:absolute;inset-inline-start:.37em;top:.33em;width:.28em;height:.55em;border:solid var(--c-on);border-width:0 2px 2px 0;transform:rotate(45deg)}
.rich-text-content ul.checklist li[data-checked="true"]{color:var(--fs-text-muted);text-decoration:line-through}
.rich-text-content blockquote{border-inline-start:3px solid var(--fs-border);margin:.4em 0;padding-inline-start:.8em;color:var(--fs-text-muted);font-style:italic}
.rich-text-content pre{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em;background:var(--fs-surface-50);border-radius:6px;padding:.6em;white-space:pre-wrap;margin:.4em 0}
.rich-text-content a{color:var(--c-100)}
.rich-text-content .mention{color:var(--c-100);font-weight:600}
.rich-text-content img{max-width:100%;height:auto;border-radius:4px}
.rich-text-content table{border-collapse:collapse;width:100%;margin:.4em 0;table-layout:fixed}
.rich-text-content td,.rich-text-content th{border:1px solid var(--fs-border);padding:4px 6px;vertical-align:top;word-break:break-word}
.rich-text-content th{background:var(--fs-surface-50);text-align:start}
.rich-text-content hr{border:none;border-top:1px solid var(--fs-border);margin:.8em 0}
.rich-text-msg{font-size:12px;color:var(--fs-text-muted)}
.rich-text-msg:empty{display:none}
:host([error]) .rich-text-msg,.rich-text-invalid .rich-text-msg{color:var(--fs-danger-100)}
.rich-text-menu{position:absolute;z-index:20;min-width:160px;max-width:300px;padding:6px;background:var(--fs-popup-bg,var(--fs-surface));color:var(--fs-text);border:1px solid var(--fs-popup-border,var(--fs-border));
  border-radius:var(--fs-radius);box-shadow:var(--fs-shadow)}
.rich-text-menu[hidden]{display:none}
.rich-text-mi{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border-radius:calc(var(--fs-radius) - 2px);cursor:pointer;font-size:14px}
.rich-text-mi:hover,.rich-text-mi:focus-visible{background:var(--fs-hover,var(--fs-surface-50))}
.rich-text-mi[aria-checked="true"]{color:var(--c-100);font-weight:700}
.rich-text-mi.rich-text-danger{color:var(--fs-danger-100)}
.rich-text-swatches{display:grid;grid-template-columns:repeat(5,28px);gap:8px;padding:4px 4px 8px}
.rich-text-sw{all:unset;width:28px;height:28px;border-radius:50%;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.rich-text-sw:focus-visible{${focusRing}}
.rich-text-form{display:flex;flex-direction:column;gap:8px;padding:4px;min-width:240px}
.rich-text-form label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:var(--fs-text-muted)}
.rich-text-form input{all:unset;box-sizing:border-box;height:34px;padding:0 10px;border:1px solid var(--fs-border);border-radius:calc(var(--fs-radius) - 2px);
  background:var(--fs-surface);color:var(--fs-text);font-size:14px;font-weight:400}
.rich-text-form input:focus{border-color:var(--c-100);${focusRing}}
.rich-text-row{display:flex;gap:6px;justify-content:flex-end}
.rich-text-btn{all:unset;box-sizing:border-box;padding:6px 12px;border-radius:calc(var(--fs-radius) - 2px);font-size:13px;font-weight:600;cursor:pointer;
  border:1px solid var(--fs-border);color:var(--fs-text)}
.rich-text-btn:focus-visible{${focusRing}}
.rich-text-btn.rich-text-primary{background:var(--c-100);border-color:var(--c-100);color:var(--c-on)}
.rich-text-btn.rich-text-primary:disabled{opacity:.5;cursor:default}
.rich-text-btn.rich-text-danger{color:var(--fs-danger-100);border-color:color-mix(in srgb,var(--fs-danger-100) 40%,transparent)}
.rich-text-title{font-size:13px;font-weight:700;padding:2px 4px}
.rich-text-mentions{border:1px solid var(--fs-popup-border,var(--fs-border));border-radius:var(--fs-radius);background:var(--fs-popup-bg,var(--fs-surface));overflow:hidden;box-shadow:var(--fs-shadow)}
.rich-text-mentions[hidden]{display:none}
.rich-text-mention-item{display:block;padding:8px 12px;cursor:pointer;font-size:14px;color:var(--fs-text)}
.rich-text-mention-item+.rich-text-mention-item{border-top:1px solid var(--fs-border)}
.rich-text-mention-item[aria-selected="true"],.rich-text-mention-item:hover{background:var(--fs-hover,var(--fs-surface-50))}
:where(:host) .svg-icon,.rich-text-tb :is(fs-glyph,yi-icon){display:block!important}
/* etiqueta flotante (float): en reposo, en la primera línea del texto; con foco o texto, sobre el borde (como fs-input) */
:host([float]) .rich-text-field{padding-top:7px}
:host([float]) .rich-text-label{position:absolute;z-index:3;inset-inline-start:8px;top:var(--lt,0px);max-width:calc(100% - 24px);padding:0 4px;transform:translateY(-50%);
  pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px;font-weight:400;color:var(--fs-text-subtle);border-radius:4px;
  transition:top var(--fs-duration),color var(--fs-duration),font-size var(--fs-duration)}
:host([float]) .rich-text-field.rich-text-raised .rich-text-label{top:7px;font-size:11px;color:var(--fs-text-muted);
  background:linear-gradient(var(--float-bg,var(--fs-background)) calc(50% + 1px),var(--fs-surface) calc(50% + 1px))}
:host([float]) .rich-text-field.rich-text-raised:focus-within .rich-text-label{color:var(--c-100)}
:host([float][error]) .rich-text-field.rich-text-raised .rich-text-label,:host([float]) .rich-text-field.rich-text-invalid.rich-text-raised .rich-text-label{color:var(--fs-danger-100)}
:host([float]) .rich-text-field:not(.rich-text-raised) .rich-text-content.rich-text-empty::before{content:none}
@media (prefers-reduced-motion:reduce){:host([float]) .rich-text-label{transition:none}}

/* Solo con clases, en HTML normal: estas reglas no entran en el componente */
:where(:root) {
    /* <article class="rich-text">: el aspecto de los textos. Con contenteditable se puede escribir (Ctrl+B, Ctrl+I…) */
    .rich-text { font-size: 15px; line-height: 1.6; overflow-wrap: anywhere; }
    .rich-text > :first-child { margin-top: 0; }
    .rich-text > :last-child { margin-bottom: 0; }
    .rich-text :is(p, ul, ol, pre, table) { margin: 0 0 .8em; }
    .rich-text :is(h1, h2, h3) { margin: 1em 0 .4em; line-height: 1.25; }
    .rich-text h1 { font-size: 1.6em; } .rich-text h2 { font-size: 1.35em; } .rich-text h3 { font-size: 1.15em; }
    .rich-text :is(ul, ol) { padding-inline-start: 1.4em; }
    .rich-text a { color: var(--fs-primary-100); }
    .rich-text img { max-width: 100%; height: auto; border-radius: var(--fs-radius); }
    .rich-text blockquote { margin: 0 0 .8em; padding-block: 2px; padding-inline: 14px 0; border-inline-start: 3px solid var(--fs-primary-100); color: var(--fs-text-muted); }
    .rich-text code { padding: .1em .35em; border-radius: 4px; background: var(--fs-surface-50); font-size: .9em; }
    .rich-text table { border-collapse: collapse; } .rich-text :is(th, td) { padding: 6px 10px; border: 1px solid var(--fs-border); text-align: start; }
    .rich-text[contenteditable] { min-height: 120px; padding: 12px; border: 1px solid var(--fs-field-border,var(--fs-border)); border-radius: var(--fs-radius); background: var(--fs-field-bg,var(--fs-surface)); outline: none; }
    .rich-text[contenteditable]:focus { border-color: var(--fs-primary-100); box-shadow: 0 0 0 3px color-mix(in srgb, var(--fs-primary-100) 25%, transparent); }
    .rich-text[contenteditable]:empty::before { content: attr(data-placeholder); color: var(--fs-text-subtle); }
    /* El editor: <textarea class="rich-text-source"> dentro de field-control. Lo dibuja fastle.js; sin él se escribe el HTML */
    .field-control > .rich-text-source { min-height: 160px; padding-block: 8px; font: 13px/1.6 ui-monospace, monospace; }
}
`);

/**
 * Editor de texto enriquecido (HTML), con su barra y sus comandos. El
 * mismo HTML (listas de tareas, menciones, tablas, colores…). Funciona en un <form> como un campo más: envía el
 * HTML con su `name` y valida `required`. Todo lo que entra (pegar, soltar, value, setHTML, insertHTML) se limpia
 * con una lista de permitidos: sin scripts, sin atributos on* y sin enlaces javascript:.
 * @attr value - HTML inicial (también al limpiar el formulario)
 * @attr name, placeholder, label, required, disabled
 * @attr float - etiqueta flotante: en reposo sobre la primera línea del texto; con foco o texto, sobre el borde
 * @attr error - mensaje de error (borde rojo; el formulario no se envía)
 * @attr helper - texto de ayuda debajo
 * @attr toolbar - botones separados por comas ("bold,italic,|,link") o "false" para quitar la barra. Por defecto todos
 * @attr toolbar-position - top (por defecto) o bottom
 * @attr color-scheme - color de los botones activos, del borde con foco y de las casillas. Por defecto primary
 * @attr min-height, max-height - alto del área de texto en px: crece con el contenido y luego hace scroll (120 / 320)
 * @attr paste-plain - pegar como texto sin formato; paste-plain="false" pega el HTML (limpio). Por defecto true
 * @csspart base, label, control, toolbar, button, content, menu, mention-list, message
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires input - detail: { html, text } con cada cambio
 * @fires change - detail: { html, text } al salir del editor, si cambió
 * @fires state-change - detail: RichEditorState (negrita, lista, enlace… donde está el cursor)
 * @fires mention-search - detail: { query } lo escrito tras el @ (null al terminar)
 * @fires custom-event - detail: { event, data } lo que mandan tus comandos con ed.emit()
 * @example <fs-rich-text-editor label="Descripción" name="descripcion" required></fs-rich-text-editor>
 */
export class FsRichTextEditor extends FormControl {
    static upgradeProps = ['value', 'toolbar', 'mentions', 'commands', 'textColors', 'highlightColors', 'imagePick', 'disabled'];
    static observedAttributes = ['value', 'name', 'placeholder', 'label', 'required', 'disabled', 'error', 'helper', 'toolbar', 'toolbar-position',
        'color-scheme', 'min-height', 'max-height', 'paste-plain', 'float'];
    static sheets = [richTextEditorSheet];
    static parts = ['base', 'button', 'content', 'control', 'label', 'mention-list', 'menu', 'message', 'toolbar', 'icon'];

    private field!: HTMLDivElement;
    private bar!: HTMLDivElement;
    private content!: HTMLDivElement;
    private labelEl!: HTMLLabelElement;
    private msg!: HTMLDivElement;
    private menu!: HTMLDivElement;
    private mentionList!: HTMLDivElement;
    private _toolbar: (RichToolbarAction | RichToolbarCustom)[] | false | null = null;
    private _mentions: RichMentions | null = null;
    private _commands: Record<string, RichCustomCommand> = {};
    private _textColors: string[] = TEXT_COLORS;
    /** Colores del botón de color de texto y del de resaltado */
    get textColors(): string[] { return this._textColors; }
    set textColors(v: string[]) { this._textColors = v; if (this.bar) this.buildToolbar(); }
    private _highlightColors: string[] = HIGHLIGHT_COLORS;
    /** Colores del botón de resaltado */
    get highlightColors(): string[] { return this._highlightColors; }
    set highlightColors(v: string[]) { this._highlightColors = v; if (this.bar) this.buildToolbar(); }
    private _imagePick: (() => Promise<string | null | undefined> | string | null | undefined) | null = null;
    /** Botón de imagen: tu selector. Devuelve una URL https o un data URI (o null si se cancela). Sin él, se pide la URL */
    get imagePick(): (() => Promise<string | null | undefined> | string | null | undefined) | null { return this._imagePick; }
    set imagePick(v: (() => Promise<string | null | undefined> | string | null | undefined) | null) { this._imagePick = v; }

    private saved: Range | null = null;
    private last = '';
    private atFocus = '';
    private dirty = false;
    private lastState = '';
    private _state: RichEditorState = {};
    private menuFor: HTMLElement | null = null;
    private mention: { node: Text; offset: number; len: number } | null = null;
    private mentionQuery: string | null = null;
    private mentionIndex = 0;
    private onDocDown = (e: Event) => {
        if (!this.menu || this.menu.hidden) return;
        const path = e.composedPath();
        if (!path.includes(this.menu) && !(this.menuFor && path.includes(this.menuFor))) this.closeMenu(false);
    };
    private onSelChange = () => {
        if (!this.content) return;
        const r = this.range();
        if (!r) return;
        this.saved = r.cloneRange();
        this.updateState();
        this.checkMention();
    };

    protected render() {
        const id = uid('fs-rte');
        const root = this.shadowRoot!;
        const field = document.createElement('div');
        field.className = 'rich-text-field';
        field.setAttribute('part', 'base');
        field.innerHTML = `<label class="rich-text-label" part="label" id="${id}-l"></label>`
            + `<div class="rich-text-box" part="control"><div class="rich-text-toolbar" part="toolbar" role="toolbar" aria-controls="${id}-c"></div>`
            + `<div class="rich-text-content" part="content" id="${id}-c" role="textbox" aria-multiline="true" aria-labelledby="${id}-l" aria-describedby="${id}-m" spellcheck="true"></div></div>`
            + `<div class="rich-text-mentions" part="mention-list" role="listbox" hidden></div>`
            + `<div class="rich-text-msg" part="message" id="${id}-m"></div>`
            + `<div class="rich-text-menu" part="menu" hidden></div>`;
        root.append(field);
        this.field = field;
        this.bar = field.querySelector('.rich-text-toolbar')!;
        this.content = field.querySelector('.rich-text-content')!;
        this.labelEl = field.querySelector('label')!;
        this.msg = field.querySelector('.rich-text-msg')!;
        this.menu = field.querySelector('.rich-text-menu')!;
        this.mentionList = field.querySelector('.rich-text-mentions')!;
        say(this.bar, 'aria-label', 'Formato', 'Formatting');
        // La etiqueta enfoca el editor (no hay <input> al que apuntar)
        this.labelEl.addEventListener('click', () => this.focus());

        const c = this.content;
        c.addEventListener('input', (e) => {
            // El "input" nativo sale del shadow DOM: lo cambiamos por el nuestro (con el HTML)
            e.stopPropagation();
            const type = (e as InputEvent).inputType ?? '';
            // Lo soltado (drag & drop) no pasa por "paste": se limpia aquí
            if (type === 'insertFromDrop' || type === 'insertFromPasteAsQuotation') this.scrub();
            this.normalizeLists();
            this.change();
            this.updateState();
            this.checkMention();
        });
        c.addEventListener('paste', (e) => this.onPaste(e));
        c.addEventListener('keydown', (e) => this.onKey(e));
        c.addEventListener('focus', () => { this.atFocus = this.value; this.placeLabel(); });
        c.addEventListener('blur', () => {
            if (this.value !== this.atFocus) this.emit('change', { html: this.value, text: this.text });
            this.atFocus = this.value;
            this.placeLabel();
        });
        // Marcar una tarea: clic en la casilla (el hueco a la izquierda del <li>)
        c.addEventListener('click', (e) => {
            const li = (e.target as Element)?.closest?.('ul.checklist > li') as HTMLElement | null;
            if (!li || this.isDisabled) return;
            const r = li.getBoundingClientRect();
            const pad = parseFloat(getComputedStyle(li).paddingInlineStart) || 24;
            if ((isRtl(li) ? r.right - e.clientX : e.clientX - r.left) < pad) {
                li.setAttribute('data-checked', li.getAttribute('data-checked') === 'true' ? 'false' : 'true');
                e.preventDefault();
                this.change();
            }
        });
        this.bar.addEventListener('keydown', (e) => this.onBarKey(e));
        this.bar.addEventListener('scroll', () => this.barEdges(), { passive: true });
        // La rueda vertical también mueve la barra (no hay barra de scroll visible)
        this.bar.addEventListener('wheel', (e) => {
            if (this.bar.scrollWidth <= this.bar.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
            this.bar.scrollLeft += e.deltaY * (isRtl(this) ? -1 : 1);
            e.preventDefault();
        }, { passive: false });
        // Los botones no se quedan el foco al pulsarlos con el ratón: la selección del texto sigue ahí
        this.bar.addEventListener('mousedown', (e) => { if ((e.target as Element).closest('.rich-text-tb')) e.preventDefault(); });
        this.menu.addEventListener('keydown', (e) => this.onMenuKey(e));
        this.mentionList.addEventListener('mousedown', (e) => e.preventDefault());
        this.mentionList.addEventListener('click', (e) => {
            const i = (e.target as HTMLElement).closest<HTMLElement>('[data-i]')?.dataset.i;
            if (i != null) this.pickMention(Number(i));
        });
        // Si el formulario no se envía por este campo, mostramos el mensaje del navegador
        this.addEventListener('invalid', () => this.showInvalid(this.validationMessage));
        try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* sin soporte */ }
        this.setHTMLInternal(this.getAttribute('value') ?? '');
        this.buildToolbar();
    }

    connectedCallback() {
        super.connectedCallback();
        document.addEventListener('selectionchange', this.onSelChange);
        document.addEventListener('pointerdown', this.onDocDown, true);
    }
    disconnectedCallback() {
        document.removeEventListener('selectionchange', this.onSelChange);
        document.removeEventListener('pointerdown', this.onDocDown, true);
    }

    protected update() {
        const label = this.getAttribute('label') ?? '';
        this.labelEl.textContent = label;
        if (label && this.hasAttribute('required')) {
            const star = document.createElement('span');
            star.className = 'rich-text-req';
            star.textContent = '*';
            star.setAttribute('aria-hidden', 'true');
            this.labelEl.append(star);
        }
        if (!label) this.content.setAttribute('aria-label', this.getAttribute('placeholder') ?? tr('Editor de texto', 'Text editor'));
        else this.content.removeAttribute('aria-label');
        this.content.dataset.placeholder = this.getAttribute('placeholder') ?? '';
        const disabled = this.isDisabled;
        this.content.contentEditable = disabled ? 'false' : 'true';
        this.content.setAttribute('aria-disabled', String(disabled));
        this.content.setAttribute('aria-required', String(this.hasAttribute('required')));
        this.content.tabIndex = disabled ? -1 : 0;
        const error = this.getAttribute('error');
        this.content.setAttribute('aria-invalid', String(error !== null));
        this.msg.textContent = error ?? this.getAttribute('helper') ?? '';
        this.field.classList.toggle('rich-text-bottom', this.getAttribute('toolbar-position') === 'bottom');
        applyScheme(this.field, this.getAttribute('color-scheme'));
        const px = (v: string | null, d: number) => `${Number(v) > 0 ? Number(v) : d}px`;
        this.content.style.setProperty('--min-h', px(this.getAttribute('min-height'), 120));
        this.content.style.setProperty('--max-h', px(this.getAttribute('max-height'), 320));
        // El atributo value manda hasta que se escribe (como en un <input>)
        if (!this.dirty) {
            const v = sanitizeHtml(this.getAttribute('value') ?? '');
            if (v !== this.value) this.setHTMLInternal(v);
        }
        this.buildToolbar();
        this.sync();
        if (!this.hasAttribute('float')) this.field.classList.remove('rich-text-raised');
        this.placeLabel();
        // Al cambiar de ancho: los degradados de la barra y la etiqueta en reposo
        if (!this.ro && typeof ResizeObserver !== 'undefined') {
            this.ro = new ResizeObserver(() => { this.placeLabel(); this.barEdges(); });
            this.ro.observe(this.bar);
        }
        this.barEdges();
    }

    private ro: ResizeObserver | null = null;

    /* ---------- Valor ---------- */

    /** El HTML ('' si está vacío) */
    get value(): string {
        if (!this.content) return sanitizeHtml(this.getAttribute('value') ?? '');
        return this.isEmpty() ? '' : this.content.innerHTML;
    }
    set value(html: string) {
        this.ensureRendered();
        this.dirty = true;
        this.setHTMLInternal(html ?? '');
        this.sync();
    }
    /** El texto sin formato */
    get text(): string { return (this.content?.innerText ?? this.content?.textContent ?? '').replace(/​/g, '').trim(); }
    /** Lo que hay donde está el cursor */
    get state(): RichEditorState { return { ...this._state }; }

    /** Botones de la barra (en orden; '|' es un separador; también objetos para botones propios) o false para quitarla */
    get toolbar(): (RichToolbarAction | RichToolbarCustom)[] | false {
        if (this._toolbar !== null) return this._toolbar;
        const attr = this.getAttribute('toolbar');
        if (attr === 'false') return false;
        return attr ? attr.split(',').map(s => s.trim()).filter(Boolean) as RichToolbarAction[] : DEFAULT_TOOLBAR;
    }
    set toolbar(v: (RichToolbarAction | RichToolbarCustom)[] | false | string | null) {
        if (typeof v === 'string') { this._toolbar = null; setAttr(this, 'toolbar', v); } else this._toolbar = v ?? null;
        if (this.bar) this.buildToolbar();
    }
    /** Menciones: al escribir el trigger (@) sale una lista con las que coinciden */
    get mentions() { return this._mentions; }
    set mentions(v: RichMentions | null) { this._mentions = v; this.renderMentions(); }
    /** Comandos propios: { nombre: (valor, ed) => … }. Se usan con command('nombre', valor) */
    get commands() { return this._commands; }
    set commands(v: Record<string, RichCustomCommand>) { this._commands = v ?? {}; }

    private isEmpty(): boolean {
        const t = (this.content.textContent ?? '').replace(ZWSP, '');
        return !t && !this.content.querySelector('img,hr,li,table,.mention');
    }

    private setHTMLInternal(html: string) {
        this.content.innerHTML = sanitizeHtml(html);
        this.normalizeLists();
        this.content.classList.toggle('rich-text-empty', this.isEmpty());
        this.last = this.value;
        this.placeLabel();
    }

    /** Carga HTML (limpio) en el editor */
    setHTML(html: string) { this.value = html; }
    getHTML() { return this.value; }
    getText() { return this.text; }
    /** Vacía el editor (lanza input) */
    clear() { this.ensureRendered(); this.dirty = true; this.content.innerHTML = ''; this.change(); }

    /** Valor y validez para el formulario */
    private sync() {
        if (!this.internals || !this.content) return;
        this.internals.setFormValue(this.value);
        const error = this.getAttribute('error');
        const p = this.problem();
        if (p) this.internals.setValidity({ [p.key]: true }, p.message, this.content);
        else this.internals.setValidity({});
        if (this.internals.validity?.valid && this.field.classList.contains('rich-text-invalid')) {
            this.field.classList.remove('rich-text-invalid');
            this.msg.textContent = error ?? this.getAttribute('helper') ?? '';
        }
    }

    /** Marca el campo como inválido (el atributo error manda: ese ya se muestra) */
    private showInvalid(message: string) {
        if (this.hasAttribute('error')) return;
        this.field.classList.add('rich-text-invalid');
        this.msg.textContent = message;
    }
    /** El error que tendría ahora (también sin ElementInternals) */
    private problem(): { key: 'customError' | 'valueMissing'; message: string } | null {
        const error = this.getAttribute('error');
        if (error !== null) return { key: 'customError', message: error || ' ' };
        if (this.hasAttribute('required') && !this.value) return { key: 'valueMissing', message: tr('Este campo es obligatorio', 'This field is required') };
        return null;
    }
    get validity(): ValidityState {
        if (this.internals?.validity) return this.internals.validity;
        const p = this.problem();
        return { valid: !p, valueMissing: p?.key === 'valueMissing', customError: p?.key === 'customError' } as ValidityState;
    }
    get validationMessage() { return this.internals ? this.internals.validationMessage : this.problem()?.message ?? ''; }
    checkValidity() {
        if (this.internals) return this.internals.checkValidity();
        const p = this.problem();
        if (p) this.showInvalid(p.message);
        return !p;
    }
    reportValidity() { return this.internals ? this.internals.reportValidity() : this.checkValidity(); }
    formResetCallback() { this.dirty = false; this.setHTMLInternal(this.getAttribute('value') ?? ''); this.sync(); }

    /* ---------- Selección (dentro del shadow DOM) ---------- */

    private selection(): Selection | null {
        const root = this.shadowRoot as any;
        return (typeof root?.getSelection === 'function' ? root.getSelection() : null) ?? document.getSelection();
    }

    /** El rango de la selección si está dentro del editor */
    private range(): Range | null {
        const s = this.selection();
        if (!s) return null;
        // Safari: la selección del documento no "ve" el shadow DOM; getComposedRanges sí
        const anyS = s as any;
        if (typeof anyS.getComposedRanges === 'function' && typeof (this.shadowRoot as any).getSelection !== 'function') {
            let ranges: any[] = [];
            try { ranges = anyS.getComposedRanges({ shadowRoots: [this.shadowRoot] }); } catch { try { ranges = anyS.getComposedRanges(this.shadowRoot); } catch { /* nada */ } }
            const sr = ranges[0];
            if (sr && this.content.contains(sr.startContainer)) {
                const r = document.createRange();
                r.setStart(sr.startContainer, sr.startOffset);
                r.setEnd(sr.endContainer, sr.endOffset);
                return r;
            }
        }
        if (!s.rangeCount) return null;
        const r = s.getRangeAt(0);
        return this.content.contains(r.startContainer) && this.content.contains(r.endContainer) ? r : null;
    }

    private select(r: Range) {
        const s = this.selection();
        if (!s) return;
        s.removeAllRanges();
        s.addRange(r);
        this.saved = r.cloneRange();
    }

    /** Vuelve a poner la selección guardada (al volver de un menú) */
    private restore() {
        const had = this.shadowRoot!.activeElement === this.content && !!this.range();
        this.content.focus({ preventScroll: true });
        if (had) return;
        // Al enfocar, el navegador pone el cursor al principio: se vuelve a la selección guardada (o al final)
        if (this.saved && this.content.contains(this.saved.startContainer)) this.select(this.saved);
        else this.caretToEnd();
    }

    private caretToEnd() {
        const r = document.createRange();
        r.selectNodeContents(this.content);
        r.collapse(false);
        this.select(r);
    }

    /** El elemento más cercano (desde el cursor) que cumple el selector, dentro del editor */
    private near(selector: string): Element | null {
        const r = this.range() ?? this.saved;
        if (!r) return null;
        let n: Node | null = r.startContainer;
        if (n && n.nodeType === 3) n = n.parentNode;
        while (n && n !== this.content) {
            if ((n as Element).matches?.(selector)) return n as Element;
            n = n.parentNode;
        }
        return null;
    }

    /* ---------- Cambios y estado ---------- */

    /** Listas de tareas: cada <li> con su data-checked (al pulsar Enter el navegador copia el del anterior) */
    private normalizeLists() {
        for (const ul of Array.from(this.content.querySelectorAll('ul.checklist'))) {
            for (const li of Array.from(ul.children)) if (!li.hasAttribute('data-checked')) li.setAttribute('data-checked', 'false');
        }
        const li = this.near('ul.checklist > li');
        if (li && !(li.textContent ?? '').replace(ZWSP, '')) li.setAttribute('data-checked', 'false');
    }

    /** Etiqueta flotante: arriba (sobre el borde) con foco o texto; si no, a la altura de la primera línea */
    /** Degradados de la barra: a qué lados quedan botones por ver */
    private barEdges() {
        const b = this.bar;
        if (!b) return;
        const max = b.scrollWidth - b.clientWidth, left = isRtl(b) ? max + b.scrollLeft : b.scrollLeft;
        b.classList.toggle('rich-text-more-l', max > 1 && left > 1);
        b.classList.toggle('rich-text-more-r', max > 1 && left < max - 1);
    }

    private placeLabel() {
        if (!this.field || !this.hasAttribute('float')) return;
        const focused = this.shadowRoot!.activeElement === this.content;
        this.field.classList.toggle('rich-text-raised', focused || !this.isEmpty());
        // La primera línea: donde empieza el texto (debajo de la barra si va arriba) + su padding + media línea
        const top = this.content.offsetTop || 0;
        this.field.style.setProperty('--lt', `${top + 12 + 11}px`);
    }

    private change() {
        this.content.classList.toggle('rich-text-empty', this.isEmpty());
        this.placeLabel();
        const html = this.value;
        if (html === this.last) return;
        this.last = html;
        this.dirty = true;
        this.sync();
        this.emit('input', { html, text: this.text });
    }

    /** Lo soltado o pegado sin pasar por nosotros: se limpia todo el contenido si hace falta */
    private scrub() {
        const clean = sanitizeHtml(this.content.innerHTML);
        if (clean !== this.content.innerHTML) { this.content.innerHTML = clean; this.caretToEnd(); }
    }

    private queryState(cmd: string): boolean {
        try { return document.queryCommandState?.(cmd) ?? false; } catch { return false; }
    }

    private computeState(): RichEditorState {
        const has = (sel: string) => !!this.near(sel);
        const block = this.near(BLOCKS) as HTMLElement | null;
        const aligned = this.near('[style*="text-align"],[align]') as HTMLElement | null;
        const align = aligned ? (aligned.style.textAlign || aligned.getAttribute('align') || '') : '';
        const st: RichEditorState = {
            bold: has('b,strong') || this.queryState('bold'),
            italic: has('i,em') || this.queryState('italic'),
            underline: has('u') || this.queryState('underline'),
            strikeThrough: has('s,strike,del') || this.queryState('strikeThrough'),
            subscript: has('sub'), superscript: has('sup'),
            insertOrderedList: has('ol'),
            insertUnorderedList: has('ul') && !has('ul.checklist'),
            checkList: has('ul.checklist'),
            justifyLeft: align === 'left' || align === 'start', justifyCenter: align === 'center', justifyRight: align === 'right' || align === 'end', justifyFull: align === 'justify',
            quote: has('blockquote'), code: has('pre'), table: has('table'),
            block: block ? block.tagName.toLowerCase() : '',
        };
        // Solo el de un <font size> de verdad
        const font = this.near('font[size]');
        st.fontSize = font ? font.getAttribute('size') ?? '' : '';
        const lh = this.near('[style*="line-height"]') as HTMLElement | null;
        const ls = this.near('[style*="letter-spacing"]') as HTMLElement | null;
        st.lineHeight = lh ? parseFloat(lh.style.lineHeight) || null : null;
        st.letterSpacing = ls ? parseFloat(ls.style.letterSpacing) || null : null;
        const a = this.near('a');
        st.link = a ? a.getAttribute('href') ?? '' : null;
        const r = this.range();
        st.selection = r ? r.toString().slice(0, 200) : '';
        return st;
    }

    private updateState() {
        const st = this.computeState();
        this._state = st;
        const key = JSON.stringify(st);
        this.paintToolbarState();
        if (key === this.lastState) return;
        this.lastState = key;
        this.emit('state-change', st);
    }

    /* ---------- Comandos ---------- */

    /** Utilidades para los comandos propios */
    private api(): RichCommandApi {
        return {
            root: this.content,
            selection: () => this.selection(),
            range: () => this.range(),
            selectedText: () => this.range()?.toString() ?? '',
            closest: (s) => this.near(s),
            blocks: () => this.blocksInRange(),
            exec: (name, value) => this.exec(name, value ?? null),
            command: (name, value) => this.command(name, value),
            insertHTML: (h) => this.insertHTML(h),
            insertText: (t) => this.insertText(t),
            wrap: (tag, attrs) => this.wrap(tag, attrs),
            emit: (event, data) => { this.emit('custom-event', { event, data: data === undefined ? null : data }); },
        };
    }

    /** document.execCommand con red: si el navegador no lo hace, devuelve false */
    private exec(name: string, value: string | null = null): boolean {
        try { return typeof document.execCommand === 'function' && document.execCommand(name, false, value as any); } catch { return false; }
    }

    /**
     * Da una orden al editor: command('bold'), command('heading', 'h2'),
     * command('textColor', '#DC2626'), command('link', { url, text }), command('table', { rows: 3, cols: 3, header: true }),
     * command('tableAction', 'addRow'), command('mention', { id, label })… y los tuyos de `commands`.
     * Otros nombres van a document.execCommand ('indent', 'outdent'…)
     */
    command(name: string, value?: unknown) {
        this.ensureRendered();
        if (this.isDisabled) return;
        this.restore();
        const custom = this._commands[name];
        if (custom) {
            try { custom(value, this.api()); } catch (e) { console.warn(`[fs-rich-text-editor] command "${name}":`, e); }
        } else {
            this.builtin(name, value);
        }
        this.normalizeLists();
        const r = this.range();
        if (r) this.saved = r.cloneRange();
        this.change();
        this.updateState();
    }

    private builtin(name: string, value: unknown) {
        const v = value as any;
        switch (name) {
            case 'heading': this.exec('formatBlock', `<${/^(p|h[1-6])$/.test(String(v)) ? v : 'p'}>`); break;
            case 'quote': this.exec('formatBlock', this.near('blockquote') ? '<p>' : '<blockquote>'); break;
            case 'code': this.exec('formatBlock', this.near('pre') ? '<p>' : '<pre>'); break;
            case 'checkList': this.toggleChecklist(); break;
            case 'insertUnorderedList': {
                // En una lista de tareas: pasa a lista normal
                const cl = this.near('ul.checklist');
                if (cl) { cl.classList.remove('checklist'); for (const li of Array.from(cl.children)) li.removeAttribute('data-checked'); }
                else this.exec('insertUnorderedList');
                break;
            }
            case 'link': this.link(v); break;
            case 'image': { const src = safeUrl(String(v ?? ''), 'image'); if (src) this.insertHTML(`<img src="${esc(src)}" alt=""><br>`); break; }
            case 'table': this.insertTable(v); break;
            case 'tableAction': this.tableAction(String(v)); break;
            case 'lineHeight': this.lineHeight(v); break;
            case 'letterSpacing': this.letterSpacing(v); break;
            case 'textColor': this.applyColor(false, v); break;
            case 'highlight': this.applyColor(true, v); break;
            case 'mention': this.insertMention(v); break;
            case 'insertHTML': this.insertHTML(String(v ?? '')); break;
            case 'insertText': this.insertText(String(v ?? '')); break;
            case 'bold': case 'italic': case 'underline': case 'strikeThrough': case 'subscript': case 'superscript': {
                // Sin execCommand (navegadores sin soporte): se envuelve la selección con un Range
                if (!this.exec(name)) this.wrap({ bold: 'b', italic: 'i', underline: 'u', strikeThrough: 's', subscript: 'sub', superscript: 'sup' }[name]!);
                break;
            }
            default: this.exec(name, v == null ? null : String(v));
        }
    }

    /** Inserta HTML (limpio) donde está el cursor. Con execCommand si se puede (entra en deshacer); si no, con un Range */
    insertHTML(html: string) {
        const clean = sanitizeHtml(html);
        if (!clean) return;
        if (this.exec('insertHTML', clean)) return;
        const r = this.range() ?? this.saved;
        if (!r) { this.content.append(sanitizeToFragment(clean)); return; }
        r.deleteContents();
        const frag = sanitizeToFragment(clean);
        const lastNode = frag.lastChild;
        r.insertNode(frag);
        if (lastNode) { const nr = document.createRange(); nr.setStartAfter(lastNode); nr.collapse(true); this.select(nr); }
    }

    /** Inserta texto donde está el cursor */
    insertText(text: string) {
        if (this.exec('insertText', text)) return;
        const r = this.range() ?? this.saved;
        const node = document.createTextNode(text);
        if (!r) { this.content.append(node); return; }
        r.deleteContents();
        r.insertNode(node);
        const nr = document.createRange();
        nr.setStartAfter(node);
        nr.collapse(true);
        this.select(nr);
    }

    /** Envuelve lo seleccionado en una etiqueta: wrap('mark', { style: 'background:#ff0' }) */
    private wrap(tag: string, attrs: Record<string, string> = {}): HTMLElement | null {
        const r = this.range() ?? this.saved;
        if (!r || r.collapsed) return null;
        const el = document.createElement(tag);
        for (const [k, val] of Object.entries(attrs)) if (!/^on/i.test(k)) el.setAttribute(k, val);
        el.append(r.extractContents());
        r.insertNode(el);
        const nr = document.createRange();
        nr.selectNodeContents(el);
        this.select(nr);
        return el;
    }

    private toggleChecklist() {
        if (this.near('ul.checklist')) { this.exec('insertUnorderedList'); return; } // quitar la lista
        if (!this.near('ul')) this.exec('insertUnorderedList');
        const ul = this.near('ul');
        if (ul) { ul.classList.add('checklist'); this.normalizeLists(); }
    }

    private link(v: { url: string; text?: string } | null) {
        const a = this.near('a') as HTMLAnchorElement | null;
        if (!v || !v.url) {
            // Quitar el enlace: su texto se queda
            if (a) { a.replaceWith(...Array.from(a.childNodes)); }
            return;
        }
        const url = safeUrl(/^[a-z][a-z0-9+.-]*:|^[#/]/i.test(v.url) ? v.url : `https://${v.url}`, 'link');
        if (!url) return;
        if (a) { a.setAttribute('href', url); if (v.text) a.textContent = v.text; return; }
        const r = this.range() ?? this.saved;
        if (!r || r.collapsed || v.text) {
            this.insertHTML(`<a href="${esc(url)}">${esc(v.text || v.url)}</a>&nbsp;`);
        } else {
            if (!this.exec('createLink', url)) this.wrap('a', { href: url });
            // createLink no limpia: el href ya es seguro (safeUrl)
        }
    }

    /** Los bloques (párrafos, títulos, elementos de lista…) que toca la selección; el texto suelto se mete en un <p> */
    private blocksInRange(retry = false): HTMLElement[] {
        const r = this.range() ?? this.saved;
        if (!r) return [];
        const out: HTMLElement[] = [];
        for (const el of Array.from(this.content.querySelectorAll<HTMLElement>(BLOCKS))) {
            if (r.intersectsNode(el) && !el.querySelector(BLOCKS)) out.push(el);
        }
        if (!out.length && !retry) {
            if (!this.exec('formatBlock', '<p>')) {
                // Sin execCommand: el texto suelto del editor, a un <p>
                const p = document.createElement('p');
                while (this.content.firstChild) p.append(this.content.firstChild);
                this.content.append(p);
            }
            return this.blocksInRange(true);
        }
        return out;
    }

    private setStyle(el: HTMLElement, prop: 'lineHeight' | 'letterSpacing', value: string) {
        el.style[prop] = value;
        if (!el.getAttribute('style')) el.removeAttribute('style');
    }

    private lineHeight(v: number | null) { for (const b of this.blocksInRange()) this.setStyle(b, 'lineHeight', v ? String(v) : ''); }

    /** Espaciado entre letras: en lo seleccionado o, solo con el cursor, en su párrafo (null = el normal) */
    private letterSpacing(v: number | null) {
        const r = this.range() ?? this.saved;
        if (!r) return;
        const px = v ? `${v}px` : '';
        if (r.collapsed) { for (const b of this.blocksInRange()) this.setStyle(b, 'letterSpacing', px); return; }
        const span = document.createElement('span');
        span.append(r.extractContents());
        for (const inner of Array.from(span.querySelectorAll<HTMLElement>('[style*="letter-spacing"]'))) this.setStyle(inner, 'letterSpacing', '');
        if (px) span.style.letterSpacing = px;
        r.insertNode(span);
        const nr = document.createRange();
        nr.selectNodeContents(span);
        this.select(nr);
        if (!px) span.replaceWith(...Array.from(span.childNodes));
    }

    private insertTable(v: { rows?: number; cols?: number; header?: boolean } = {}) {
        const rows = Math.max(1, Math.min(50, Number(v?.rows) || 3)), cols = Math.max(1, Math.min(20, Number(v?.cols) || 3));
        let h = '<table data-new="1"><tbody>';
        for (let r = 0; r < rows; r++) {
            h += '<tr>';
            for (let c = 0; c < cols; c++) h += r === 0 && v?.header ? '<th><br></th>' : '<td><br></td>';
            h += '</tr>';
        }
        h += '</tbody></table><p><br></p>';
        // data-new no está en la lista de permitidos: se inserta sin limpiar (lo hemos construido nosotros)
        if (!this.exec('insertHTML', h)) {
            const r = this.range() ?? this.saved;
            const tpl = document.createElement('template');
            tpl.innerHTML = h;
            if (r) { r.deleteContents(); r.insertNode(tpl.content); } else this.content.append(tpl.content);
        }
        // El cursor, a la primera celda (no debajo de la tabla)
        const t = this.content.querySelector('table[data-new]');
        if (t) {
            t.removeAttribute('data-new');
            const cell = t.querySelector('th,td');
            if (cell) { const r = document.createRange(); r.selectNodeContents(cell); r.collapse(true); this.select(r); }
        }
    }

    /** Filas y columnas de la tabla donde está el cursor */
    private tableAction(action: string) {
        const cell = this.near('td,th') as HTMLTableCellElement | null;
        const row = this.near('tr') as HTMLTableRowElement | null;
        const table = this.near('table') as HTMLTableElement | null;
        if (!table) return;
        const index = cell && row ? Array.prototype.indexOf.call(row.children, cell) : 0;
        const rows = Array.from(table.querySelectorAll('tr'));
        const focusCell = (c: Element | null | undefined) => {
            if (!c) { this.caretToEnd(); return; }
            const r = document.createRange(); r.selectNodeContents(c); r.collapse(true); this.select(r);
        };
        if (action === 'deleteTable') { table.remove(); this.caretToEnd(); return; }
        if (action === 'addRow' && row) {
            const nr = document.createElement('tr');
            for (let i = 0; i < row.children.length; i++) { const td = document.createElement('td'); td.innerHTML = '<br>'; nr.append(td); }
            row.after(nr);
            focusCell(nr.children[index]);
        }
        if (action === 'deleteRow' && row) {
            if (rows.length <= 1) { table.remove(); this.caretToEnd(); return; }
            const next = row.nextElementSibling ?? row.previousElementSibling;
            row.remove();
            focusCell(next?.children[index] ?? next?.children[0]);
        }
        if (action === 'addColumn') {
            for (const tr of rows) {
                const ref = tr.children[index];
                const nc = document.createElement(ref?.tagName === 'TH' ? 'th' : 'td');
                nc.innerHTML = '<br>';
                if (ref) ref.after(nc); else tr.append(nc);
            }
            focusCell(row?.children[index + 1]);
        }
        if (action === 'deleteColumn') {
            if (rows[0] && rows[0].children.length <= 1) { table.remove(); this.caretToEnd(); return; }
            for (const tr of rows) tr.children[index]?.remove();
            focusCell(row?.children[Math.max(0, index - 1)]);
        }
    }

    /** Color del texto o del fondo; null lo quita (el texto vuelve al color del tema) */
    private applyColor(background: boolean, value: string | null) {
        if (!value) { this.clearColor(background); return; }
        const ok = background ? (this.exec('hiliteColor', value) || this.exec('backColor', value)) : this.exec('foreColor', value);
        if (!ok) this.wrap('span', { style: `${background ? 'background-color' : 'color'}: ${value}` });
    }

    private clearColor(background: boolean) {
        const r = this.range() ?? this.saved;
        if (!r) return;
        const prop = background ? 'background-color' : 'color';
        const nodes = this.content.querySelectorAll<HTMLElement>(background ? '[style*="background"]' : 'font[color],[style*="color"]');
        for (const n of Array.from(nodes)) {
            if (!r.intersectsNode(n)) continue;
            if (!background && n.tagName === 'FONT') n.removeAttribute('color');
            n.style.removeProperty(prop);
            if (background) n.style.removeProperty('background');
            if (!n.getAttribute('style')) n.removeAttribute('style');
            // Un <font> o <span> que se queda sin nada: se quita (su contenido se queda)
            if ((n.tagName === 'FONT' || n.tagName === 'SPAN') && !n.attributes.length) n.replaceWith(...Array.from(n.childNodes));
        }
    }

    /* ---------- Menciones ---------- */

    private get trigger() { return this._mentions?.trigger ?? '@'; }

    /** El trigger (@) y lo escrito justo antes del cursor */
    private checkMention() {
        if (!this._mentions) return;
        const r = this.range();
        let q: string | null = null;
        if (r && r.collapsed && r.startContainer.nodeType === 3 && !this.near('.mention')) {
            const node = r.startContainer as Text;
            const before = (node.textContent ?? '').slice(0, r.startOffset);
            const t = escRe(this.trigger);
            const m = new RegExp(`(?:^|[\\s\\u00a0])${t}([^\\s\\u00a0${t}]{0,40})$`).exec(before);
            if (m) { q = m[1]; this.mention = { node, offset: r.startOffset, len: m[1].length + this.trigger.length }; }
        }
        if (q === null) this.mention = null;
        if (q !== this.mentionQuery) {
            this.mentionQuery = q;
            this.mentionIndex = 0;
            this.emit('mention-search', { query: q });
            this.renderMentions();
        }
    }

    private mentionMatches(): { id: string; label: string }[] {
        if (!this._mentions || this.mentionQuery === null) return [];
        const q = this.mentionQuery.toLowerCase();
        return this._mentions.data.map(m => (typeof m === 'string' ? { id: m, label: m } : m))
            .filter(m => m.label.toLowerCase().includes(q)).slice(0, this._mentions.max ?? 5);
    }

    private renderMentions() {
        if (!this.mentionList) return;
        const list = this.mentionMatches();
        this.mentionList.hidden = !list.length;
        this.mentionIndex = Math.min(this.mentionIndex, Math.max(0, list.length - 1));
        this.mentionList.replaceChildren(...list.map((m, i) => {
            const el = document.createElement('div');
            el.className = 'rich-text-mention-item';
            el.setAttribute('role', 'option');
            el.setAttribute('aria-selected', String(i === this.mentionIndex));
            el.dataset.i = String(i);
            el.textContent = `${this.trigger}${m.label}`;
            return el;
        }));
    }

    private pickMention(i: number) {
        const m = this.mentionMatches()[i];
        if (m) this.command('mention', m);
    }

    /** Sustituye el @texto que se está escribiendo por la mención */
    private insertMention(v: { id: string; label: string }) {
        if (!this.mention || !v) return;
        const { node, offset, len } = this.mention;
        const r = document.createRange();
        r.setStart(node, Math.max(0, offset - len));
        r.setEnd(node, offset);
        this.select(r);
        this.insertHTML(`<span class="mention" contenteditable="false" data-id="${esc(v.id)}">${esc(this.trigger + v.label)}</span>&nbsp;`);
        this.mention = null;
        this.mentionQuery = null;
        this.emit('mention-search', { query: null });
        this.renderMentions();
    }

    /* ---------- Teclado y pegar ---------- */

    private onPaste(e: ClipboardEvent) {
        const data = e.clipboardData;
        if (!data) return;
        e.preventDefault();
        if (this.getAttribute('paste-plain') === 'false' && data.types.includes('text/html')) this.command('insertHTML', data.getData('text/html'));
        else this.command('insertText', data.getData('text/plain'));
    }

    private onKey(e: KeyboardEvent) {
        // Lista de menciones abierta: flechas, Enter / Tab para elegir, Esc para cerrar
        if (!this.mentionList.hidden) {
            const n = this.mentionList.children.length;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                this.mentionIndex = (this.mentionIndex + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
                this.renderMentions();
                return;
            }
            if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); this.pickMention(this.mentionIndex); return; }
            if (e.key === 'Escape') { e.preventDefault(); this.mentionQuery = null; this.renderMentions(); return; }
        }
        const ctrl = e.ctrlKey || e.metaKey;
        if (!ctrl) return;
        const k = e.key.toLowerCase();
        const run = (name: string, value?: unknown) => { e.preventDefault(); this.command(name, value); };
        if (k === 'k' && !e.shiftKey) { e.preventDefault(); this.openFor('link'); return; }
        if (k === 'b' && !e.shiftKey) return run('bold');
        if (k === 'i' && !e.shiftKey) return run('italic');
        if (k === 'u' && !e.shiftKey) return run('underline');
        if (e.shiftKey && (e.code === 'Digit8' || k === '8' || k === '*')) return run('insertUnorderedList');
        if (e.shiftKey && (e.code === 'Digit7' || k === '7' || k === '&')) return run('insertOrderedList');
        if (e.shiftKey && (e.code === 'Digit9' || k === '9' || k === '(')) return run('checkList');
        if (e.altKey && /^Digit[0-3]$/.test(e.code)) return run('heading', e.code === 'Digit0' ? 'p' : `h${e.code.slice(5)}`);
    }

    /* ---------- Barra ---------- */

    private buildToolbar() {
        if (!this.bar) return;
        const items = this.toolbar || [];
        const disabled = this.isDisabled;
        const frag = document.createDocumentFragment();
        let first = true;
        for (const item of items) {
            if (item === '|') {
                const s = document.createElement('span');
                s.className = 'rich-text-sep';
                s.setAttribute('role', 'separator');
                frag.append(s);
                continue;
            }
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'rich-text-tb';
            b.setAttribute('part', 'button');
            b.disabled = disabled;
            // Barra con tabindex itinerante: Tab entra en un botón y las flechas se mueven por ella
            b.tabIndex = first ? 0 : -1;
            first = false;
            if (typeof item === 'object') {
                b.dataset.custom = item.key;
                b.title = item.label ?? item.key;
                b.setAttribute('aria-label', item.label ?? item.key);
                if (typeof item.icon === 'string') b.innerHTML = /^[\w-]+$/.test(item.icon) ? svgIcon(item.icon, 18) : item.icon;
                else b.append(item.icon.cloneNode(true));
                b.addEventListener('click', () => { this.restore(); item.onPress(this); this.updateState(); });
                if (item.isActive) b.setAttribute('aria-pressed', 'false');
            } else {
                const a = item as RichToolbarAction;
                b.dataset.action = a;
                b.innerHTML = svgIcon(a, 18);
                b.title = labelOf(a);
                b.setAttribute('aria-label', labelOf(a));
                const simple = SIMPLE[a];
                if (simple) {
                    if (simple.active) b.setAttribute('aria-pressed', 'false');
                    b.addEventListener('click', () => this.command(simple.cmd));
                } else {
                    // Los que abren un menú o un pequeño formulario
                    b.classList.toggle('rich-text-has-menu', a !== 'link' && a !== 'image');
                    b.setAttribute('aria-haspopup', a === 'link' || a === 'image' ? 'dialog' : 'menu');
                    b.setAttribute('aria-expanded', 'false');
                    b.addEventListener('click', () => this.toggleMenu(b, a));
                }
            }
            frag.append(b);
        }
        this.bar.replaceChildren(frag);
        this.paintToolbarState();
    }

    /** Marca los botones activos con aria-pressed */
    private paintToolbarState() {
        if (!this.bar) return;
        const st = this._state;
        const custom = (this.toolbar || []).filter((i): i is RichToolbarCustom => typeof i === 'object');
        for (const b of Array.from(this.bar.querySelectorAll<HTMLButtonElement>('.rich-text-tb'))) {
            const a = b.dataset.action as RichToolbarAction | undefined;
            if (a) {
                const key = SIMPLE[a]?.active;
                if (key) b.setAttribute('aria-pressed', String(!!st[key]));
                else if (b.getAttribute('aria-haspopup') === 'menu' || a === 'link') {
                    const on = a === 'heading' ? /^h[1-6]$/.test(st.block ?? '') : a === 'fontSize' ? !!st.fontSize && st.fontSize !== '3'
                        : a === 'table' ? !!st.table : a === 'lineHeight' ? st.lineHeight != null : a === 'letterSpacing' ? st.letterSpacing != null
                            : a === 'link' ? st.link != null : false;
                    b.classList.toggle('on', on);
                    b.style.color = on ? 'var(--c-100)' : '';
                }
            } else if (b.dataset.custom) {
                const c = custom.find(x => x.key === b.dataset.custom);
                if (c?.isActive) b.setAttribute('aria-pressed', String(!!c.isActive(st)));
            }
        }
    }

    private onBarKey(e: KeyboardEvent) {
        const btns = Array.from(this.bar.querySelectorAll<HTMLButtonElement>('.rich-text-tb:not(:disabled)'));
        const i = btns.indexOf(e.target as HTMLButtonElement);
        if (i < 0) return;
        let next = -1;
        const key = arrowKey(e, this);
        if (key === 'ArrowRight') next = (i + 1) % btns.length;
        else if (key === 'ArrowLeft') next = (i - 1 + btns.length) % btns.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = btns.length - 1;
        else if (e.key === 'ArrowDown' && btns[i].getAttribute('aria-haspopup')) { e.preventDefault(); btns[i].click(); return; }
        if (next < 0) return;
        e.preventDefault();
        for (const b of btns) b.tabIndex = -1;
        btns[next].tabIndex = 0;
        btns[next].focus();
    }

    /** Abre el menú de un botón de la barra (desde el teclado, p. ej. Ctrl+K) */
    private openFor(a: RichToolbarAction) {
        const b = this.bar.querySelector<HTMLButtonElement>(`.rich-text-tb[data-action="${a}"]`);
        if (b) this.toggleMenu(b, a);
        else if (a === 'link') { const url = typeof prompt === 'function' ? prompt(tr('Dirección del enlace', 'Link URL')) : null; if (url) this.command('link', { url }); }
    }

    private toggleMenu(btn: HTMLButtonElement, a: RichToolbarAction) {
        if (this.menuFor === btn && !this.menu.hidden) { this.closeMenu(true); return; }
        if (a === 'image' && this.imagePick) {
            // Tu selector de imágenes (p. ej. un <input type=file> o un gestor de archivos)
            const saved = this.saved?.cloneRange() ?? null;
            Promise.resolve(this.imagePick()).then(src => { if (src) { if (saved) this.saved = saved; this.command('image', src); } }).catch(() => { /* cancelado */ });
            return;
        }
        this.closeMenu(false);
        this.menuFor = btn;
        btn.setAttribute('aria-expanded', 'true');
        this.fillMenu(a);
        this.menu.hidden = false;
        // Debajo del botón, sin salirse del editor por la derecha
        const fr = this.field.getBoundingClientRect(), br = btn.getBoundingClientRect();
        const below = this.getAttribute('toolbar-position') !== 'bottom';
        const left = Math.max(0, Math.min(br.left - fr.left, fr.width - this.menu.offsetWidth));
        this.menu.style.left = `${left}px`;
        if (below) { this.menu.style.top = `${br.bottom - fr.top + 4}px`; this.menu.style.bottom = ''; }
        else { this.menu.style.bottom = `${fr.bottom - br.top + 4}px`; this.menu.style.top = ''; }
        const first = this.menu.querySelector<HTMLElement>('input,.rich-text-mi,.rich-text-sw,.rich-text-btn');
        first?.focus();
    }

    private closeMenu(refocus: boolean) {
        if (!this.menu || this.menu.hidden) return;
        this.menu.hidden = true;
        this.menu.replaceChildren();
        const btn = this.menuFor;
        this.menuFor = null;
        btn?.setAttribute('aria-expanded', 'false');
        if (refocus) btn?.focus();
    }

    private onMenuKey(e: KeyboardEvent) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closeMenu(true); return; }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        if ((e.target as HTMLElement).tagName === 'INPUT') return;
        const items = Array.from(this.menu.querySelectorAll<HTMLElement>('.rich-text-mi,.rich-text-sw'));
        const i = items.indexOf(e.target as HTMLElement);
        e.preventDefault();
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    }

    /** Elegir en un menú: cierra, vuelve al texto y ejecuta */
    private pick(name: string, value?: unknown) {
        this.closeMenu(false);
        this.command(name, value);
    }

    private item(text: string, onClick: () => void, opts: { checked?: boolean; danger?: boolean; style?: string } = {}) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rich-text-mi' + (opts.danger ? ' rich-text-danger' : '');
        b.setAttribute('role', opts.checked === undefined ? 'menuitem' : 'menuitemradio');
        if (opts.checked !== undefined) b.setAttribute('aria-checked', String(opts.checked));
        if (opts.style) b.setAttribute('style', opts.style);
        b.textContent = text;
        b.addEventListener('click', onClick);
        return b;
    }

    private fillMenu(a: RichToolbarAction) {
        const m = this.menu, st = this._state;
        m.replaceChildren();
        m.setAttribute('role', a === 'link' || a === 'image' ? 'dialog' : 'menu');
        m.setAttribute('aria-label', labelOf(a));
        const normal = tr('Normal', 'Normal');
        if (a === 'heading') {
            m.append(this.item(normal, () => this.pick('heading', 'p'), { checked: !/^h[1-6]$/.test(st.block ?? '') }));
            for (const n of [1, 2, 3]) m.append(this.item(tr('Título {{n}}', 'Heading {{n}}', { n }), () => this.pick('heading', `h${n}`), { checked: st.block === `h${n}`, style: `font-weight:700;font-size:${20 - n * 2}px` }));
        } else if (a === 'fontSize') {
            for (const [size, es, en] of FONT_SIZES) m.append(this.item(tr(es, en), () => this.pick('fontSize', size), { checked: (st.fontSize || '3') === size }));
        } else if (a === 'textColor' || a === 'highlight') {
            const grid = document.createElement('div');
            grid.className = 'rich-text-swatches';
            for (const c of a === 'textColor' ? this.textColors : this.highlightColors) {
                const s = document.createElement('button');
                s.type = 'button';
                s.className = 'rich-text-sw';
                s.style.background = c;
                s.title = c;
                s.setAttribute('aria-label', c);
                s.setAttribute('role', 'menuitem');
                s.addEventListener('click', () => this.pick(a, c));
                grid.append(s);
            }
            m.append(grid, this.item(tr('Sin color', 'No color'), () => this.pick(a, null)));
        } else if (a === 'table') {
            if (st.table) {
                const acts: [string, string, string][] = [['addRow', 'Añadir fila', 'Add row'], ['addColumn', 'Añadir columna', 'Add column'],
                    ['deleteRow', 'Borrar fila', 'Delete row'], ['deleteColumn', 'Borrar columna', 'Delete column'], ['deleteTable', 'Borrar tabla', 'Delete table']];
                for (const [act, es, en] of acts) m.append(this.item(tr(es, en), () => this.pick('tableAction', act), { danger: act.startsWith('delete') }));
            } else {
                for (const z of TABLE_SIZES) m.append(this.item(tr('Tabla {{cols}} × {{rows}}', 'Table {{cols}} × {{rows}}', { cols: z.cols, rows: z.rows }), () => this.pick('table', { ...z, header: true })));
            }
        } else if (a === 'lineHeight') {
            m.append(this.item(normal, () => this.pick('lineHeight', null), { checked: st.lineHeight == null }));
            for (const v of LINE_HEIGHTS) m.append(this.item(String(v), () => this.pick('lineHeight', v), { checked: st.lineHeight === v }));
        } else if (a === 'letterSpacing') {
            m.append(this.item(normal, () => this.pick('letterSpacing', null), { checked: st.letterSpacing == null }));
            for (const v of LETTER_SPACINGS) m.append(this.item(`${v} px`, () => this.pick('letterSpacing', v), { checked: st.letterSpacing === v, style: `letter-spacing:${v}px` }));
        } else if (a === 'link') {
            this.linkForm();
        } else if (a === 'image') {
            this.imageForm();
        }
    }

    private input(label: string, type = 'text', value = ''): [HTMLLabelElement, HTMLInputElement] {
        const l = document.createElement('label');
        l.textContent = label;
        const i = document.createElement('input');
        i.type = type;
        i.value = value;
        i.autocomplete = 'off';
        i.spellcheck = false;
        l.append(i);
        return [l, i];
    }

    private btn(text: string, cls: string, onClick: () => void) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `rich-text-btn ${cls}`;
        b.textContent = text;
        b.addEventListener('click', onClick);
        return b;
    }

    /** El formulario del enlace: la URL (y el texto si no hay nada seleccionado) */
    private linkForm() {
        const current = this._state.link ?? '';
        const askText = !this._state.selection && !current;
        const form = document.createElement('form');
        form.className = 'rich-text-form';
        const title = document.createElement('div');
        title.className = 'rich-text-title';
        title.textContent = tr('Enlace', 'Link');
        const [lu, url] = this.input(tr('Dirección', 'URL'), 'url', current);
        url.placeholder = 'https://';
        form.append(title, lu);
        let text: HTMLInputElement | null = null;
        if (askText) { const [lt, t] = this.input(tr('Texto', 'Text')); text = t; form.append(lt); }
        const row = document.createElement('div');
        row.className = 'rich-text-row';
        if (current) row.append(this.btn(tr('Quitar', 'Remove'), 'rich-text-danger', () => this.pick('link', null)));
        const ok = this.btn(tr('Aceptar', 'Done'), 'rich-text-primary', () => { });
        ok.type = 'submit';
        row.append(this.btn(tr('Cancelar', 'Cancel'), '', () => this.closeMenu(true)), ok);
        form.append(row);
        const submit = () => { const u = url.value.trim(); if (u) this.pick('link', { url: u, text: text?.value.trim() ?? '' }); };
        form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
        this.menu.append(form);
    }

    /** El formulario de la imagen por URL (sin imagePick) */
    private imageForm() {
        const form = document.createElement('form');
        form.className = 'rich-text-form';
        const title = document.createElement('div');
        title.className = 'rich-text-title';
        title.textContent = tr('Insertar imagen', 'Insert image');
        const [lu, url] = this.input(tr('Dirección de la imagen', 'Image URL'), 'url');
        url.placeholder = 'https://';
        const row = document.createElement('div');
        row.className = 'rich-text-row';
        const ok = this.btn(tr('Insertar', 'Insert'), 'rich-text-primary', () => { });
        ok.type = 'submit';
        ok.disabled = true;
        url.addEventListener('input', () => { ok.disabled = !safeUrl(url.value.trim(), 'image'); });
        row.append(this.btn(tr('Cancelar', 'Cancel'), '', () => this.closeMenu(true)), ok);
        form.append(title, lu, row);
        form.addEventListener('submit', (e) => { e.preventDefault(); const u = url.value.trim(); if (safeUrl(u, 'image')) this.pick('image', u); });
        this.menu.append(form);
    }

    /* ---------- Foco ---------- */

    focus(options?: FocusOptions) {
        this.ensureRendered();
        if (this.shadowRoot!.activeElement === this.content && this.range()) return;
        this.content.focus(options);
        if (this.saved && this.content.contains(this.saved.startContainer)) this.select(this.saved); else this.caretToEnd();
    }
    blur() { this.content?.blur(); }
}

define('fs-rich-text-editor', FsRichTextEditor);

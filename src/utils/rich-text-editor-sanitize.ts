/**
 * Limpieza del HTML del editor de texto (lo que se pega, lo que se carga con value / setHTML y lo que insertan
 * los comandos). Lista de permitidos: solo etiquetas y atributos de formato. Sin <script>, sin atributos on*,
 * sin javascript: ni data: (salvo imágenes de mapa de bits) en enlaces e imágenes, sin url() en los estilos.
 * No ejecuta nada al analizar: el HTML se lee en un <template> (contenido inerte, no carga imágenes).
 */

/** Etiquetas que se quitan con todo su contenido */
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'FRAME', 'FRAMESET', 'OBJECT', 'EMBED', 'APPLET', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH',
    'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'OPTION', 'LINK', 'META', 'BASE', 'TITLE', 'HEAD', 'CANVAS', 'AUDIO', 'VIDEO',
    'SOURCE', 'TRACK', 'PORTAL', 'SLOT', 'DIALOG']);

/** Etiquetas permitidas y sus atributos propios (además de los comunes) */
const TAGS: Record<string, string[]> = {
    P: [], DIV: [], SPAN: [], BR: [], B: [], STRONG: [], I: [], EM: [], U: [], S: [], STRIKE: [], DEL: [], INS: [], SUB: [], SUP: [],
    MARK: [], SMALL: [], CODE: [], PRE: [], BLOCKQUOTE: [], H1: [], H2: [], H3: [], H4: [], H5: [], H6: [], HR: [],
    UL: [], OL: ['start', 'type'], LI: ['data-checked'], A: ['href', 'title'], IMG: ['src', 'alt', 'title', 'width', 'height'],
    TABLE: [], THEAD: [], TBODY: [], TFOOT: [], TR: [], TD: ['colspan', 'rowspan'], TH: ['colspan', 'rowspan'], CAPTION: [],
    FONT: ['color', 'size', 'face'],
};
/** Atributos que puede llevar cualquiera */
const COMMON = ['style', 'class', 'data-id', 'dir'];
/** Clases que tienen sentido en el editor (las demás se quitan) */
const CLASSES = new Set(['checklist', 'mention']);
/** Propiedades de estilo permitidas */
const STYLES = new Set(['color', 'background-color', 'text-align', 'line-height', 'letter-spacing', 'font-weight', 'font-style',
    'text-decoration', 'text-decoration-line', 'font-size', 'font-family', 'vertical-align', 'width']);

/** Una URL segura para un enlace: http(s), mailto, tel, #ancla o relativa */
export function safeUrl(url: string, kind: 'link' | 'image' = 'link'): string | null {
    // Los navegadores ignoran espacios y controles dentro del esquema ("java\nscript:"): se quitan antes de mirar
    const clean = String(url ?? '').replace(/[\u0000- \u007f- ]+/g, '').trim();
    if (!clean) return null;
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(clean)?.[1]?.toLowerCase();
    if (!scheme) return String(url).trim(); // relativa, #ancla o //dominio
    if (kind === 'image') {
        if (scheme === 'http' || scheme === 'https' || scheme === 'blob') return String(url).trim();
        if (scheme === 'data' && /^data:image\/(png|jpe?g|gif|webp|avif|bmp);/i.test(clean)) return clean;
        return null;
    }
    return ['http', 'https', 'mailto', 'tel'].includes(scheme) ? String(url).trim() : null;
}

/** Deja solo las propiedades de estilo permitidas y sin url(), expression() ni javascript: */
function sanitizeStyle(style: string): string {
    const out: string[] = [];
    for (const decl of String(style).split(';')) {
        const i = decl.indexOf(':');
        if (i < 0) continue;
        const prop = decl.slice(0, i).trim().toLowerCase();
        const value = decl.slice(i + 1).trim();
        if (!STYLES.has(prop) || !value) continue;
        if (/url\s*\(|expression\s*\(|javascript:|@import|[<>\\]/i.test(value)) continue;
        out.push(`${prop}: ${value}`);
    }
    return out.join('; ');
}

function cleanAttributes(el: Element) {
    const allowed = new Set([...COMMON, ...(TAGS[el.tagName] ?? [])]);
    for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (!allowed.has(name) || name.startsWith('on')) { el.removeAttribute(attr.name); continue; }
        if (name === 'style') {
            const s = sanitizeStyle(attr.value);
            if (s) el.setAttribute('style', s); else el.removeAttribute('style');
        } else if (name === 'class') {
            const cls = attr.value.split(/\s+/).filter(c => CLASSES.has(c));
            if (cls.length) el.setAttribute('class', cls.join(' ')); else el.removeAttribute('class');
        } else if (name === 'href') {
            const url = safeUrl(attr.value, 'link');
            if (url) el.setAttribute('href', url); else el.removeAttribute('href');
        } else if (name === 'src') {
            const url = safeUrl(attr.value, 'image');
            if (url) el.setAttribute('src', url); else el.removeAttribute('src');
        } else if (name === 'data-checked') {
            el.setAttribute('data-checked', attr.value === 'true' ? 'true' : 'false');
        } else if (/^(width|height|colspan|rowspan|start|size)$/.test(name) && !/^\d{1,4}%?$/.test(attr.value.trim())) {
            el.removeAttribute(attr.name);
        }
    }
    // Las menciones no se editan letra a letra (el único contenteditable que se deja)
    if (el.classList.contains('mention')) el.setAttribute('contenteditable', 'false');
    // Enlaces: se abren aparte y sin acceso a esta página
    if (el.tagName === 'A' && el.hasAttribute('href')) el.setAttribute('rel', 'noopener noreferrer nofollow');
}

function cleanChildren(parent: Node) {
    for (const node of Array.from(parent.childNodes)) {
        if (node.nodeType === 3) continue; // texto
        if (node.nodeType !== 1) { node.parentNode?.removeChild(node); continue; } // comentarios, instrucciones…
        const el = node as Element;
        const tag = el.tagName.toUpperCase();
        if (DROP.has(tag) || el.namespaceURI !== 'http://www.w3.org/1999/xhtml' && el.namespaceURI != null) { el.remove(); continue; }
        if (!TAGS[tag]) {
            // Etiqueta desconocida (<article>, <section>, <o:p> de Word…): se queda su contenido
            cleanChildren(el);
            const frag = document.createDocumentFragment();
            while (el.firstChild) frag.append(el.firstChild);
            el.replaceWith(frag);
            continue;
        }
        cleanAttributes(el);
        if (tag === 'IMG' && !el.getAttribute('src')) { el.remove(); continue; }
        cleanChildren(el);
    }
}

/**
 * Limpia un HTML con la lista de permitidos del editor y lo devuelve como texto.
 * @example sanitizeHtml('<p onclick="x()">Hola<script>alert(1)</script></p>') // '<p>Hola</p>'
 */
export function sanitizeHtml(html: string): string {
    if (typeof document === 'undefined') return '';
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html ?? '');
    cleanChildren(tpl.content);
    const div = document.createElement('div');
    div.append(tpl.content);
    return div.innerHTML;
}

/** Igual que sanitizeHtml pero devuelve los nodos (para insertarlos con un Range) */
export function sanitizeToFragment(html: string): DocumentFragment {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html ?? '');
    cleanChildren(tpl.content);
    return tpl.content;
}

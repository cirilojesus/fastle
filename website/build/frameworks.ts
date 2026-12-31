// Convierte un ejemplo (HTML + JavaScript con document.getElementById) en un componente de React, Vue, Angular y Svelte.
//
// El JavaScript de los ejemplos sigue unas reglas sencillas, y este archivo las traduce a lo idiomático de cada framework:
// - document.getElementById('x') → una ref (useRef, ref(), viewChild, bind:this)
// - x.textContent = valor, en un elemento que solo tiene texto → estado (useState, ref, signal, $state) pintado en la plantilla
// - x.addEventListener('evento', fn) y x.onclick = fn → el evento en la plantilla (onclick / @evento / (evento) / onevento)
// - x.prop = valor y Object.assign(x, { … }) → propiedades en la plantilla (prop={valor} / :prop / [prop])
// - las constantes y funciones → al módulo o al componente; lo demás → al montar (useEffect, onMounted, afterNextRender, onMount)
// Lo que no sigue las reglas lanza un error al compilar la web, para que nunca se enseñe un ejemplo mal traducido.
import { t } from '../i18n';
import { Parser } from 'acorn';
import { parseFragment } from 'parse5';

export type Fw = 'react' | 'vue' | 'angular' | 'svelte';
export const FRAMEWORKS: { id: Fw; label: string }[] = [
    { id: 'react', label: 'React' },
    { id: 'vue', label: 'Vue' },
    { id: 'angular', label: 'Angular' },
    { id: 'svelte', label: 'Svelte' },
];
export type FwCode = { code: string; file: string; lang: 'jsx' | 'vue' | 'angular-ts' | 'svelte' };
export type FwSource = { html: string; js?: string; frameworks?: Partial<Record<Fw, string>> };
/** Lo que se sabe de cada etiqueta (de build/api.ts): su clase y los atributos que no se pueden pasar tal cual como propiedad */
export type TagMeta = (tag: string) => { className?: string; module?: string } | undefined;

/** <fs-date-picker> es DatePicker en fastle-ui/react, fastle-ui/vue… */
export const componentOf = (tag: string) => tag.slice(3).split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join('');

/** Funciones de fastle que devuelven con qué dejar de escuchar (se limpian al desmontar) */
const SUBSCRIBE = new Set(['onBreakpointChange']);
/** Globales que no se pueden usar como nombre de una constante */
const RESERVED = new Set(['fetch', 'document', 'window', 'event', 'name', 'open', 'close', 'history', 'location', 'status', 'length', 'top', 'self', 'parent',
    // y lo que importa cada framework
    'ref', 'onMounted', 'onUnmounted', 'useRef', 'useState', 'useEffect', 'signal', 'viewChild', 'inject', 'afterNextRender', 'onMount', 'Component', 'ElementRef', 'DestroyRef', 'destroyRef', 'stop']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const REACT_ATTR: Record<string, string> = {
    class: 'className', for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength', minlength: 'minLength',
    autocomplete: 'autoComplete', colspan: 'colSpan', rowspan: 'rowSpan', contenteditable: 'contentEditable', spellcheck: 'spellCheck',
    autofocus: 'autoFocus', crossorigin: 'crossOrigin', srcset: 'srcSet', enctype: 'encType', novalidate: 'noValidate', inputmode: 'inputMode',
    // commandfor, command y closedby no: React 19 los pasa tal cual (comprobado) y sus tipos aún no los tienen
    popovertarget: 'popoverTarget', popovertargetaction: 'popoverTargetAction',
};
/** Eventos que React conoce (en elementos nativos van con su nombre de React) */
const REACT_EVENTS: Record<string, string> = { click: 'onClick', submit: 'onSubmit', reset: 'onReset', input: 'onInput', change: 'onChange', load: 'onLoad' };
/** Los eventos del DOM que React conoce (onToggle, onKeyDown…): los demás, en un elemento nativo, con addEventListener */
const REACT_DOM_EVENTS = new Set(('change input submit reset click dblclick focus blur keydown keyup keypress mousedown mouseup mousemove mouseenter mouseleave '
    + 'mouseover mouseout pointerdown pointerup pointermove pointerenter pointerleave pointercancel touchstart touchend touchmove scroll scrollend wheel toggle '
    + 'beforetoggle load error play pause ended timeupdate contextmenu drag dragstart dragend dragover dragenter dragleave drop copy cut paste select '
    + 'animationstart animationend transitionend invalid').split(' '));
const NATIVE_TYPES: Record<string, string> = {
    form: 'HTMLFormElement', img: 'HTMLImageElement', pre: 'HTMLPreElement', div: 'HTMLDivElement', button: 'HTMLButtonElement',
    input: 'HTMLInputElement', span: 'HTMLSpanElement', p: 'HTMLParagraphElement', select: 'HTMLSelectElement', textarea: 'HTMLTextAreaElement',
};

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase();
const camel = (s: string) => s.replace(/[-_ ]+([a-z0-9])/gi, (_, c: string) => c.toUpperCase()).replace(/^[A-Z]/, c => c.toLowerCase());
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const indent = (s: string, n: number) => s.split('\n').map(l => (l.trim() ? ' '.repeat(n) + l : '')).join('\n');
/** Quita la sangría común */
function dedent(s: string) {
    const lines = s.replace(/^\n+|\s+$/g, '').split('\n');
    const min = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)![0].length));
    return lines.map(l => l.slice(min)).join('\n');
}
/** Re-sangra un trozo de código que empieza a mitad de línea (las líneas siguientes traen la sangría del original) */
function reindent(code: string, base: number) {
    const lines = code.split('\n');
    if (lines.length === 1) return code;
    const rest = lines.slice(1);
    const min = Math.min(...rest.filter(l => l.trim()).map(l => l.match(/^ */)![0].length));
    return [lines[0], ...rest.map(l => (l.trim() ? ' '.repeat(base) + l.slice(Math.min(min, base)) : ''))].join('\n');
}

// ───────────────────────── JavaScript ─────────────────────────

type Node = any;
function children(n: Node): Node[] {
    const out: Node[] = [];
    for (const k in n) {
        if (k === 'type' || k === 'start' || k === 'end' || k === 'parent') continue;
        const v = n[k];
        if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && out.push(c));
        else if (v && typeof v.type === 'string') out.push(v);
    }
    return out;
}
function setParents(n: Node, parent: Node = null) {
    n.parent = parent;
    for (const c of children(n)) setParents(c, n);
}
function patternNames(p: Node, out: string[] = []) {
    if (!p) return out;
    if (p.type === 'Identifier') out.push(p.name);
    else if (p.type === 'ObjectPattern') p.properties.forEach((q: Node) => patternNames(q.type === 'RestElement' ? q.argument : q.value, out));
    else if (p.type === 'ArrayPattern') p.elements.forEach((e: Node) => patternNames(e, out));
    else if (p.type === 'RestElement') patternNames(p.argument, out);
    else if (p.type === 'AssignmentPattern') patternNames(p.left, out);
    return out;
}
function hoisted(body: Node[]) {
    const s = new Set<string>();
    for (const st of body) {
        if (st.type === 'VariableDeclaration') st.declarations.forEach((d: Node) => patternNames(d.id).forEach(x => s.add(x)));
        else if ((st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') && st.id) s.add(st.id.name);
    }
    return s;
}
/** Recorre las referencias a nombres sin declarar dentro (los de arriba del todo o globales). evalOnly: sin entrar en funciones */
function refs(node: Node, cb: (id: Node) => void, evalOnly = false) {
    const shadow = (name: string, scopes: Set<string>[]) => scopes.some(s => s.has(name));
    const pattern = (p: Node, scopes: Set<string>[]) => {
        // Valores por defecto y claves calculadas de un patrón
        if (!p) return;
        if (p.type === 'AssignmentPattern') { pattern(p.left, scopes); visit(p.right, scopes); }
        else if (p.type === 'ObjectPattern') p.properties.forEach((q: Node) => { if (q.computed) visit(q.key, scopes); pattern(q.type === 'RestElement' ? q.argument : q.value, scopes); });
        else if (p.type === 'ArrayPattern') p.elements.forEach((e: Node) => pattern(e, scopes));
    };
    const block = (body: Node[], scopes: Set<string>[]) => { const inner = [...scopes, hoisted(body)]; body.forEach(st => visit(st, inner)); };
    function visit(n: Node, scopes: Set<string>[]): void {
        if (!n) return;
        switch (n.type) {
            case 'Identifier': if (!shadow(n.name, scopes)) cb(n); return;
            case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
                if (evalOnly) return;
                const s = new Set<string>(n.params.flatMap((p: Node) => patternNames(p)));
                if (n.type === 'FunctionExpression' && n.id) s.add(n.id.name);
                const inner = [...scopes, s];
                n.params.forEach((p: Node) => pattern(p, inner));
                if (n.body.type === 'BlockStatement') block(n.body.body, inner); else visit(n.body, inner);
                return;
            }
            case 'BlockStatement': block(n.body, scopes); return;
            case 'VariableDeclaration': n.declarations.forEach((d: Node) => { pattern(d.id, scopes); visit(d.init, scopes); }); return;
            case 'ForOfStatement': case 'ForInStatement': case 'ForStatement': {
                const decl = n.type === 'ForStatement' ? n.init : n.left;
                const inner = decl?.type === 'VariableDeclaration' ? [...scopes, hoisted([decl])] : scopes;
                children(n).forEach(c => visit(c, inner));
                return;
            }
            case 'CatchClause': { const inner = [...scopes, new Set(patternNames(n.param))]; visit(n.body, inner); return; }
            case 'MemberExpression': visit(n.object, scopes); if (n.computed) visit(n.property, scopes); return;
            case 'Property': if (n.computed) visit(n.key, scopes); visit(n.value, scopes); return;
            case 'LabeledStatement': visit(n.body, scopes); return;
            case 'BreakStatement': case 'ContinueStatement': case 'ImportDeclaration': return;
            default: children(n).forEach(c => visit(c, scopes));
        }
    }
    visit(node, []);
}
const isGetById = (n: Node) =>
    n?.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.type === 'Identifier' && n.callee.object.name === 'document'
    && !n.callee.computed && n.callee.property.name === 'getElementById' && n.arguments[0]?.type === 'Literal' && typeof n.arguments[0].value === 'string';
const isFn = (n: Node) => n?.type === 'ArrowFunctionExpression' || n?.type === 'FunctionExpression';
const unparen = (n: Node): Node => (n?.type === 'ParenthesizedExpression' ? unparen(n.expression) : n);

// ───────────────────────── HTML ─────────────────────────

type El = { nodeName: string; tagName?: string; attrs?: { name: string; value: string }[]; childNodes?: El[]; value?: string; data?: string; namespaceURI?: string };
function findById(nodes: El[], id: string): El | undefined {
    for (const n of nodes) {
        if (n.attrs?.some(a => a.name === 'id' && a.value === id)) return n;
        const r = n.childNodes && findById(n.childNodes, id);
        if (r) return r;
    }
}
function allEls(nodes: El[], out: El[] = []) {
    for (const n of nodes) { if (n.tagName) out.push(n); if (n.childNodes) allEls(n.childNodes, out); }
    return out;
}
const textOf = (n: El): string => (n.nodeName === '#text' ? n.value ?? '' : (n.childNodes ?? []).map(textOf).join(''));

// ───────────────────────── El análisis ─────────────────────────

type Binding = { id: string; prop: string; value: Node; name?: string; literal?: string };
type Handler = { id: string; evt: string; fn: Node; name: string };
type Item = { names: string[]; node: Node; deps: Set<string> };

class Analysis {
    src: string;
    ast: Node;
    imports: string[] = [];
    /** De dónde viene cada import (fastle o youricons) */
    importFrom = new Map<string, string>();
    /** Llamadas de arriba del todo que no tocan elementos (setColors…): se hacen una vez, al cargar el módulo */
    globals: Node[] = [];
    aliases = new Map<string, string>(); // nombre → id
    states = new Map<string, { name: string; init: string }>(); // id → estado
    refNames = new Map<string, string>(); // id → nombre de la ref
    handlers: Handler[] = [];
    bindings: Binding[] = [];
    setup: Item[] = [];
    mount: Node[] = [];
    nodes: El[];
    tags = new Map<string, string>(); // id → etiqueta
    /** Nombres de arriba del todo (constantes y funciones) → los que dependen de refs, estado o de otros así */
    member = new Set<string>();

    constructor(html: string, js: string) {
        this.src = js;
        this.nodes = (parseFragment(html) as any).childNodes;
        for (const el of allEls(this.nodes)) {
            const id = el.attrs!.find(a => a.name === 'id')?.value;
            if (id) this.tags.set(id, el.tagName!);
            const on = el.attrs!.find(a => /^on[a-z]+$/.test(a.name));
            if (on) this.fail(`manejador en el HTML (${on.name}="…"): ponlo en el JavaScript`);
        }
        this.ast = Parser.parse(js, { ecmaVersion: 'latest', sourceType: 'module', preserveParens: true });
        setParents(this.ast);
        this.analyze();
    }

    fail(msg: string, n?: Node): never {
        throw new Error(`Ejemplo no traducible a frameworks: ${msg}${n ? ` → ${this.src.slice(n.start, n.end).slice(0, 120)}` : ''}`);
    }
    /** El id al que apunta una expresión (alias o getElementById) */
    idOf(n: Node): string | undefined {
        n = unparen(n);
        if (isGetById(n)) return n.arguments[0].value;
        if (n?.type === 'Identifier' && this.aliases.has(n.name)) return this.aliases.get(n.name);
    }

    analyze() {
        const body: Node[] = this.ast.body;
        // Comprobaciones
        const walkAll = (n: Node) => {
            if (n.type === 'ThisExpression') this.fail('usa this', n);
            if (n.type === 'MemberExpression' && n.object.type === 'Identifier' && n.object.name === 'document' && !['getElementById', 'createElement'].includes(n.property.name)) this.fail('usa document.' + n.property.name, n);
            if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object?.name === 'document' && n.callee.property.name === 'getElementById' && !isGetById(n)) this.fail('getElementById sin un id fijo', n);
            if (isGetById(n) && !this.tags.has(n.arguments[0].value)) this.fail(`no hay ningún elemento con id="${n.arguments[0].value}"`, n);
            children(n).forEach(walkAll);
        };
        walkAll(this.ast);

        for (const st of body) {
            if (st.type === 'ImportDeclaration') {
                if (!['fastle-ui', 'youricons'].includes(st.source.value)) this.fail('solo se puede importar de fastle-ui o youricons', st);
                st.specifiers.forEach((s: Node) => { this.imports.push(s.local.name); this.importFrom.set(s.local.name, st.source.value); });
            } else if (st.type === 'VariableDeclaration' && st.declarations.length === 1 && st.declarations[0].id.type === 'Identifier' && isGetById(st.declarations[0].init)) {
                this.aliases.set(st.declarations[0].id.name, st.declarations[0].init.arguments[0].value);
            }
        }

        // Los usos de cada id: si solo se le cambia el texto, es estado
        const uses = new Map<string, Node[]>();
        const addUse = (id: string, n: Node) => uses.set(id, [...(uses.get(id) ?? []), n]);
        const walkUses = (n: Node) => {
            if (isGetById(n) && !(n.parent?.type === 'VariableDeclarator' && n.parent.parent.parent === this.ast && this.aliases.has(n.parent.id.name))) addUse(n.arguments[0].value, n);
            children(n).forEach(walkUses);
        };
        walkUses(this.ast);
        refs(this.ast, id => { if (this.aliases.has(id.name)) addUse(this.aliases.get(id.name)!, id); });
        const jsNames = new Set<string>();
        const collect = (n: Node) => {
            // Los nombres de variables (no los de propiedades: tabla.columns, { label: … })
            const p = n.parent;
            const isProp = (p?.type === 'MemberExpression' && p.property === n && !p.computed) || (p?.type === 'Property' && p.key === n && !p.computed && !p.shorthand);
            if (n.type === 'Identifier' && !isProp) jsNames.add(n.name);
            children(n).forEach(collect);
        };
        collect(this.ast);
        const taken = this.taken = new Set<string>([...jsNames, ...this.imports]);
        const fresh = (base: string) => this.fresh(base);

        for (const [id, tag] of this.tags) {
            const u = uses.get(id) ?? [];
            if (!u.length) continue;
            const el = findById(this.nodes, id)!;
            const onlyText = !(el.childNodes ?? []).some(c => c.tagName);
            const setsText = u.every(n => {
                let m = n.parent;
                while (m?.type === 'ParenthesizedExpression') m = m.parent;
                return m?.type === 'MemberExpression' && !m.computed && m.property.name === 'textContent'
                    && m.parent?.type === 'AssignmentExpression' && m.parent.left === m && m.parent.operator === '=';
            });
            if (onlyText && setsText && !VOID.has(tag)) {
                const alias = [...this.aliases].find(([, v]) => v === id)?.[0];
                const name = alias ?? fresh(camel(id));
                this.states.set(id, { name, init: textOf(el).trim() });
            }
        }

        // Clasifica cada sentencia de arriba del todo
        const bound = new Set<string>();
        const lifted = new Set<string>();
        for (const st of body) {
            if (st.type === 'ImportDeclaration') continue;
            if (st.type === 'VariableDeclaration' && st.declarations.length === 1 && this.aliases.has(st.declarations[0].id.name)) continue;
            if (st.type === 'ExpressionStatement') {
                const e = unparen(st.expression);
                // setIconDefaults({ … }): una llamada a la librería que no toca elementos
                if (e.type === 'CallExpression' && e.callee.type === 'Identifier' && this.imports.includes(e.callee.name) && !SUBSCRIBE.has(e.callee.name)
                    && e.arguments.every((x: Node) => this.pure(x))) { this.globals.push(st); continue; }
                // x.addEventListener('evento', fn)
                if (e.type === 'CallExpression' && e.callee.type === 'MemberExpression' && !e.callee.computed && e.callee.property.name === 'addEventListener'
                    && e.arguments.length === 2 && e.arguments[0].type === 'Literal' && isFn(e.arguments[1])) {
                    const id = this.idOf(e.callee.object);
                    const evt = e.arguments[0].value as string;
                    if (id && !this.states.has(id) && !lifted.has(id + ' ' + evt)) { lifted.add(id + ' ' + evt); this.handlers.push({ id, evt, fn: e.arguments[1], name: '' }); continue; }
                }
                // x.onclick = fn · x.prop = valor
                if (e.type === 'AssignmentExpression' && e.operator === '=' && e.left.type === 'MemberExpression' && !e.left.computed) {
                    const id = this.idOf(e.left.object);
                    const prop = e.left.property.name as string;
                    if (id && !this.states.has(id)) {
                        if (/^on[a-z]+$/.test(prop) && isFn(e.right) && !lifted.has(id + ' ' + prop.slice(2))) {
                            lifted.add(id + ' ' + prop.slice(2));
                            this.handlers.push({ id, evt: prop.slice(2), fn: e.right, name: '' });
                            continue;
                        }
                        if (prop !== 'textContent' && prop !== 'innerHTML' && this.pure(e.right) && !bound.has(id + ' ' + prop)) {
                            bound.add(id + ' ' + prop);
                            this.bindings.push({ id, prop, value: e.right });
                            continue;
                        }
                    }
                }
                // Object.assign(x, { … })
                if (e.type === 'CallExpression' && e.callee.type === 'MemberExpression' && e.callee.object.name === 'Object' && e.callee.property.name === 'assign'
                    && e.arguments.length === 2 && this.idOf(e.arguments[0]) && e.arguments[1].type === 'ObjectExpression'
                    && e.arguments[1].properties.every((p: Node) => p.type === 'Property' && !p.computed && !p.method && this.pure(p.value))) {
                    const id = this.idOf(e.arguments[0])!;
                    for (const p of e.arguments[1].properties) {
                        const prop = p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
                        if (bound.has(id + ' ' + prop)) this.fail('la misma propiedad dos veces', p);
                        bound.add(id + ' ' + prop);
                        this.bindings.push({ id, prop, value: p.value });
                    }
                    continue;
                }
            }
            if ((st.type === 'VariableDeclaration' && st.declarations.every((d: Node) => !d.init || this.pure(d.init))) || st.type === 'FunctionDeclaration') {
                const names = st.type === 'FunctionDeclaration' ? [st.id.name] : st.declarations.flatMap((d: Node) => patternNames(d.id));
                const deps = new Set<string>();
                refs(st, id => deps.add(id.name));
                this.setup.push({ names, node: st, deps });
                continue;
            }
            this.mount.push(st);
        }
        // Un nombre que se declara al montar no lo ve nadie más
        for (const st of this.mount) if (st.type === 'VariableDeclaration' || st.type === 'FunctionDeclaration') this.fail('declaración que depende de un elemento (muévela dentro de una función)', st);

        // Qué constantes dependen (al llamarlas) de refs o estado: van dentro del componente
        const topNames = new Set(this.setup.flatMap(s => s.names));
        const touchesDom = (deps: Set<string>, node: Node) => {
            let dom = [...deps].some(d => this.aliases.has(d));
            const w = (n: Node) => { if (isGetById(n)) dom = true; children(n).forEach(w); };
            w(node);
            return dom;
        };
        let changed = true;
        for (const s of this.setup) if (touchesDom(s.deps, s.node)) s.names.forEach(n => this.member.add(n));
        while (changed) {
            changed = false;
            for (const s of this.setup) if (!s.names.some(n => this.member.has(n)) && [...s.deps].some(d => this.member.has(d) && topNames.has(d))) { s.names.forEach(n => this.member.add(n)); changed = true; }
        }

        // Nombres: refs, manejadores y valores de las propiedades
        const counts = new Map<string, number>();
        this.bindings.forEach(b => counts.set(b.prop, (counts.get(b.prop) ?? 0) + 1));
        for (const b of this.bindings) {
            const v = unparen(b.value);
            if (v.type === 'Literal' && v.regex === undefined) b.literal = v.raw;
            else if (v.type === 'Identifier' && topNames.has(v.name)) b.name = v.name;
            else {
                const base = counts.get(b.prop)! > 1 || RESERVED.has(b.prop) || taken.has(b.prop) ? camel(this.refBase(b.id)) + cap(b.prop) : b.prop;
                b.name = fresh(base);
            }
        }
        const hc = new Map<string, number>();
        this.handlers.forEach(h => hc.set(h.evt, (hc.get(h.evt) ?? 0) + 1));
        for (const h of this.handlers) h.name = fresh('on' + (hc.get(h.evt)! > 1 ? cap(camel(this.refBase(h.id))) : '') + cap(camel(h.evt)));
        for (const id of this.tags.keys()) {
            if (this.states.has(id)) continue;
            const alias = [...this.aliases].find(([, v]) => v === id)?.[0];
            this.refNames.set(id, alias ?? fresh(camel(id)));
        }
    }
    taken = new Set<string>();
    fresh(base: string) { let n = base; let i = 2; while (this.taken.has(n) || RESERVED.has(n)) n = base + i++; this.taken.add(n); return n; }
    refBase(id: string) { return [...this.aliases].find(([, v]) => v === id)?.[0] ?? id; }

    /** Se puede calcular antes de que existan los elementos (sin refs, sin estado y sin llamar a fastle) */
    pure(n: Node) {
        let ok = true;
        const w = (x: Node) => {
            if (isFn(x)) return;
            if (isGetById(x)) ok = false;
            if (x.type === 'CallExpression' && x.callee.type === 'Identifier' && this.imports.includes(x.callee.name)) ok = false;
            children(x).forEach(w);
        };
        w(n);
        refs(n, id => { if (this.aliases.has(id.name)) ok = false; }, true);
        return ok;
    }
}

// ───────────────────────── Traducción ─────────────────────────

type Target = {
    ref: (name: string) => string;
    /** Cambiar el texto de un estado; arrowBody: es el cuerpo de una flecha (sin llaves) */
    set: (state: string, value: string, arrowBody: boolean) => string;
    /** Referencia a una constante del componente (Angular: this.x) */
    member?: (name: string) => string;
};

class Emitter {
    used = new Set<string>(); // refs usadas por el código
    constructor(private a: Analysis, private t: Target) { }

    edits(): { start: number; end: number; text: () => string }[] {
        const a = this.a, out: { start: number; end: number; text: () => string }[] = [];
        const refExpr = (id: string) => { this.used.add(id); return this.t.ref(a.refNames.get(id)!); };
        const w = (n: Node) => {
            // estado.textContent = valor
            if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !n.left.computed && n.left.property.name === 'textContent') {
                const id = a.idOf(n.left.object);
                if (id && a.states.has(id)) {
                    const st = a.states.get(id)!.name;
                    const wrap = n.parent?.type === 'ParenthesizedExpression' && n.parent.parent?.type === 'ArrowFunctionExpression' && n.parent.parent.body === n.parent ? n.parent
                        : n.parent?.type === 'ArrowFunctionExpression' && n.parent.body === n ? n : null;
                    const target = wrap ?? n;
                    out.push({ start: target.start, end: target.end, text: () => this.t.set(st, this.render(n.right.start, n.right.end), !!wrap) });
                    w(n.right);
                    return;
                }
            }
            if (isGetById(n)) { const id = n.arguments[0].value; out.push({ start: n.start, end: n.end, text: () => refExpr(id) }); return; }
            children(n).forEach(w);
        };
        w(a.ast);
        refs(a.ast, id => {
            const shorthand = id.parent?.type === 'Property' && id.parent.shorthand && id.parent.value === id;
            if (a.aliases.has(id.name) && !(id.parent?.type === 'VariableDeclarator' && id.parent.id === id)) {
                const alias = a.aliases.get(id.name)!;
                out.push({ start: id.start, end: id.end, text: () => (shorthand ? `${id.name}: ` : '') + refExpr(alias) });
            } else if (this.t.member && a.member.has(id.name) && !(id.parent?.type === 'VariableDeclarator' && id.parent.id === id) && !(id.parent?.type === 'FunctionDeclaration' && id.parent.id === id)) {
                out.push({ start: id.start, end: id.end, text: () => (shorthand ? `${id.name}: ` : '') + this.t.member!(id.name) });
            }
        });
        return out;
    }
    private _edits?: ReturnType<Emitter['edits']>;
    render(start: number, end: number): string {
        this._edits ??= this.edits();
        const list = this._edits.filter(e => e.start >= start && e.end <= end).sort((x, y) => x.start - y.start || y.end - x.end);
        let s = '', cur = start;
        for (const e of list) {
            if (e.start < cur) continue;
            s += this.a.src.slice(cur, e.start) + e.text();
            cur = e.end;
        }
        return s + this.a.src.slice(cur, end);
    }
    node(n: Node) { return reindent(this.render(n.start, n.end), 0); }
    /** El cuerpo de una función como sentencias (sin llaves) */
    body(fn: Node): string {
        if (fn.body.type === 'BlockStatement') return dedent(this.render(fn.body.start + 1, fn.body.end - 1));
        let s = this.render(fn.body.start, fn.body.end);
        if (fn.body.type === 'ParenthesizedExpression' && s.startsWith('(') && s.endsWith(')') && !s.slice(1).trimStart().startsWith('{')) s = s.slice(1, -1);
        return s + ';';
    }
}
/** Una cadena de JavaScript con comillas simples */
const jsStr = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

// ───────────────────────── Plantillas ─────────────────────────

type TplOpts = {
    fw: Fw;
    a: Analysis;
    used: Set<string>;
    /** Lo que se añade a la etiqueta de un elemento con id */
    extra: (id: string, el: El) => string[];
    meta: TagMeta;
};
function htmlRefs(nodes: El[]) {
    // ids que se nombran desde el propio HTML (for, aria-*, href="#…")
    const s = new Set<string>();
    for (const el of allEls(nodes)) for (const at of el.attrs!) if (at.name !== 'id') { s.add(at.value); if (at.value.startsWith('#')) s.add(at.value.slice(1)); }
    return s;
}
function attrValue(fw: Fw, v: string) {
    const esc = v.replace(/&/g, '&amp;');
    if (fw === 'svelte' && /[{}]/.test(v)) return `{'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'}`;
    if (!esc.includes('"')) return `"${esc}"`;
    if (!esc.includes("'")) return `'${esc}'`;
    return fw === 'react' ? `{${JSON.stringify(v)}}` : `"${esc.replace(/"/g, '&quot;')}"`;
}
function styleObject(css: string) {
    const parts: string[] = [];
    let depth = 0, cur = '';
    for (const ch of css) {
        if (ch === '(') depth++; if (ch === ')') depth--;
        if (ch === ';' && !depth) { parts.push(cur); cur = ''; } else cur += ch;
    }
    parts.push(cur);
    const props = parts.map(p => p.trim()).filter(Boolean).map(p => {
        const i = p.indexOf(':');
        const k = p.slice(0, i).trim(), v = p.slice(i + 1).trim();
        const key = k.startsWith('--') ? `'${k}'` : camel(k);
        return `${key}: ${/^-?\d+(\.\d+)?$/.test(v) && v !== '0' ? v : `'${v.replace(/'/g, "\\'")}'`}`;
    });
    return `{{ ${props.join(', ')} }}`;
}
function text(fw: Fw, s: string) {
    let t = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    if (fw === 'react') t = t.replace(/[{}]/g, c => `{'${c}'}`);
    if (fw === 'svelte') t = t.replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');
    if (fw === 'angular') t = t.replace(/[{}]/g, c => `{{ '${c}' }}`).replace(/@/g, '&#64;');
    if (fw === 'vue' && t.includes('{{')) throw new Error('Texto con {{ en un ejemplo');
    return t;
}
function template(o: TplOpts) {
    const { fw, a } = o;
    const keepIds = htmlRefs(a.nodes);
    const slotOf = (n: El) => n.attrs?.find((x) => x.name === 'slot')?.value;
    const out = (nodes: El[], parent?: string): string => nodes.map((n) => {
        if (n.nodeName === '#text') return text(fw, n.value ?? '');
        if (n.nodeName === '#comment') return fw === 'react' ? `{/* ${n.data?.trim()} */}` : `<!--${n.data}-->`;
        if (!n.tagName) return '';
        const tag = n.tagName;
        const custom = tag.includes('-');
        const svg = n.namespaceURI === 'http://www.w3.org/2000/svg';
        const id = n.attrs!.find(x => x.name === 'id')?.value;
        const js = !!id && (a.states.has(id) || a.handlers.some(h => h.id === id) || a.bindings.some(b => b.id === id) || o.used.has(id));
        const attrs: string[] = [];
        // Los de fastle van como componente del framework; en Angular la etiqueta es la misma
        const fastle = tag.startsWith('fs-');
        const shown = fastle && fw !== 'angular' ? componentOf(tag) : tag;
        const inComponent = fw === 'svelte' && parent?.startsWith('fs-');
        for (const { name, value } of n.attrs!) {
            if (name === 'id' && js && !keepIds.has(id!)) continue;
            if (name === 'slot' && inComponent) continue; // va en un {#snippet}
            if (fw === 'react') {
                if (name === 'style') { attrs.push(`style=${styleObject(value)}`); continue; }
                let k = name;
                if (custom) k = name === 'class' ? 'className' : fastle && !/^(_|aria-|data-)/.test(name) ? camel(name) : name;
                else if (REACT_ATTR[name]) k = REACT_ATTR[name];
                else if (svg && name.includes('-') && !/^(data|aria)-/.test(name)) k = camel(name);
                if (!custom && (tag === 'input' || tag === 'textarea') && name === 'value') k = 'defaultValue';
                if (!custom && tag === 'input' && name === 'checked') k = 'defaultChecked';
                // popover a secas: React lo quita si es true; "auto" es lo mismo
                if (name === 'popover' && value === '') { attrs.push('popover="auto"'); continue; }
                attrs.push(value === '' && !['value', 'alt', 'placeholder'].includes(name) ? k : `${k}=${attrValue(fw, value)}`);
            } else attrs.push(value === '' ? name : `${name}=${attrValue(fw, value)}`);
        }
        if (id) attrs.push(...o.extra(id, n));
        const open = `<${shown}${attrs.length ? ' ' + attrs.join(' ') : ''}`;
        if (VOID.has(tag)) return fw === 'react' || fw === 'vue' ? `${open} />` : `${open}>`;
        const state = id ? a.states.get(id) : undefined;
        const inner = state
            ? { react: `{${state.name}}`, vue: `{{ ${state.name} }}`, angular: `{{ ${state.name}() }}`, svelte: `{${state.name}}` }[fw]
            : out(n.childNodes ?? [], tag);
        const html = !inner && (fw === 'react' || (fw !== 'angular' && fastle) || (svg && fw === 'vue')) ? `${open} />` : `${open}>${inner}</${shown}>`;
        const slot = inComponent && n.attrs!.find((x) => x.name === 'slot')?.value;
        if (!slot) return html;
        // Todos los de un mismo hueco van en el mismo {#snippet}
        const same = nodes.filter((other) => slotOf(other) === slot);
        if (same.length === 1) return `{#snippet ${camel(slot)}()}${html}{/snippet}`;
        return `${same[0] === n ? `{#snippet ${camel(slot)}()}` : ''}${html}${same.at(-1) === n ? '{/snippet}' : ''}`;
    }).join('');
    return dedent(out(a.nodes));
}

// ───────────────────────── Cada framework ─────────────────────────

/** Los import de fastle y youricons, y las llamadas que se hacen al cargar (setColors…) */
/** Los componentes que usa el ejemplo: import { Button } from 'fastle-ui/react' */
const components = (a: Analysis) => [...new Set(allEls(a.nodes).map((el) => el.tagName!).filter((tag) => tag.startsWith('fs-')).map(componentOf))].sort();
const libImports = (a: Analysis, e: Emitter, fw: Fw, meta: TagMeta) => {
    const own = components(a);
    // Los que solo se crean desde el JavaScript (document.createElement('fs-badge')) se cargan con su archivo
    const created = [...new Set(a.src.match(/\bfs-[a-z-]+(?=['">\s])/g) ?? [])].filter((tag) => meta(tag) && !own.includes(componentOf(tag)));
    const extra = [...new Set(created.map((tag) => `import 'fastle-ui/${meta(tag)!.module}';\n`))].join('');
    const wrappers = extra + (own.length ? `import { ${own.join(', ')} } from 'fastle-ui/${fw}';\n` : '');
    const from = (src: string) => a.imports.filter(n => (a.importFrom.get(n) ?? 'fastle-ui') === src);
    const line = (src: string) => (from(src).length ? `import { ${from(src).join(', ')} } from '${src}';\n` : '');
    const globals = a.globals.map(st => e.node(st)).join('\n');
    return wrappers + line('youricons') + line('fastle-ui') + (globals ? '\n' + globals + '\n' : '');
};
const literalOrName = (b: Binding) => b.literal ?? b.name!;

function react(a: Analysis, name: string, meta: TagMeta): FwCode {
    const e = new Emitter(a, { ref: n => `${n}.current`, set: (s, v) => `set${cap(s)}(${v})` });
    const hooks = new Set<string>();
    const mod: string[] = [], comp: string[] = [];
    // Constantes: las que no dependen de nada van fuera del componente (no se crean en cada render)
    for (const s of a.setup) (s.names.some(n => a.member.has(n)) ? comp : mod).push(e.node(s.node));
    const usesMember = (n: Node) => { let u = false; refs(n, id => { if (a.member.has(id.name)) u = true; }); return u; };
    for (const b of a.bindings) if (b.name && !(unparen(b.value).type === 'Identifier' && b.name === unparen(b.value).name)) (usesMember(b.value) ? comp : mod).push(`const ${b.name} = ${e.node(b.value)};`);
    const inline = new Map<Handler, string>();
    for (const h of a.handlers) {
        const src = e.node(h.fn);
        if (!src.includes('\n') && src.length <= 60) inline.set(h, src);
        else comp.push(`const ${h.name} = ${src};`);
    }
    const mount = a.mount.map(st => {
        const x = unparen(st.expression ?? {});
        if (x?.type === 'CallExpression' && SUBSCRIBE.has(x.callee?.name)) return `return ${e.node(x)};`;
        return e.node(st);
    });
    // Un evento propio en un elemento nativo (hold-complete en un <button>): React solo los pasa en los
    // elementos con guion, así que va con addEventListener en un useEffect
    const tagOf = (id: string) => (findById(a.nodes, id)?.tagName ?? '');
    const listened = a.handlers.filter(h => !tagOf(h.id).includes('-') && !REACT_EVENTS[h.evt] && !REACT_DOM_EVENTS.has(h.evt));
    for (const h of listened) e.used.add(h.id);
    const tpl = template({
        fw: 'react', a, used: e.used, meta, extra: (id, el) => {
            const out: string[] = [];
            if (e.used.has(id)) out.push(`ref={${a.refNames.get(id)}}`);
            for (const b of a.bindings.filter(b => b.id === id)) out.push(`${b.prop}={${literalOrName(b)}}`);
            for (const h of a.handlers.filter(h => h.id === id)) {
                if (listened.includes(h)) continue;
                const prop = el.tagName!.includes('-') ? 'on' + cap(camel(h.evt)) : REACT_EVENTS[h.evt] ?? 'on' + cap(h.evt);
                out.push(`${prop}={${inline.get(h) ?? h.name}}`);
            }
            return out;
        },
    });
    const lines: string[] = [];
    for (const id of a.tags.keys()) if (e.used.has(id)) { hooks.add('useRef'); lines.push(`const ${a.refNames.get(id)} = useRef(null);`); }
    for (const s of a.states.values()) { hooks.add('useState'); lines.push(`const [${s.name}, set${cap(s.name)}] = useState(${jsStr(s.init)});`); }
    lines.push(...comp);
    if (mount.length) { hooks.add('useEffect'); lines.push(`useEffect(() => {\n${indent(mount.join('\n'), 2)}\n}, []);`); }
    for (const h of listened) {
        hooks.add('useEffect');
        const fn = inline.get(h) ?? h.name;
        const body = inline.has(h) ? `const el = ${a.refNames.get(h.id)}.current;\nconst ${h.name} = ${fn};\n` : `const el = ${a.refNames.get(h.id)}.current;\n`;
        lines.push(`useEffect(() => {\n${indent(`${body}el.addEventListener('${h.evt}', ${h.name});\nreturn () => el.removeEventListener('${h.evt}', ${h.name});`, 2)}\n}, []);`);
    }
    const roots = a.nodes.filter(n => n.tagName || (n.nodeName === '#text' && n.value!.trim()));
    const jsx = roots.length > 1 ? `<>\n${indent(tpl, 2)}\n</>` : tpl;
    const code = [
        hooks.size ? `import { ${[...hooks].sort().join(', ')} } from 'react';\n` : '',
        libImports(a, e, 'react', meta),
        mod.length ? '\n' + mod.join('\n') + '\n' : '',
        `\nexport default function ${name}() {\n`,
        lines.length ? indent(lines.join('\n'), 2) + '\n\n' : '',
        `  return (\n${indent(jsx, 4)}\n  );\n}\n`,
    ].join('');
    return { code: code.trim(), file: `${name}.jsx`, lang: 'jsx' };
}

function vue(a: Analysis, name: string, meta: TagMeta): FwCode {
    const e = new Emitter(a, { ref: n => `${n}.value`, set: (s, v, arrow) => (arrow ? `(${s}.value = ${v})` : `${s}.value = ${v}`) });
    const api = new Set<string>();
    const body: string[] = [];
    for (const s of a.setup) body.push(e.node(s.node));
    for (const b of a.bindings) if (b.name && !(unparen(b.value).type === 'Identifier' && b.name === unparen(b.value).name)) body.push(`const ${b.name} = ${e.node(b.value)};`);
    for (const h of a.handlers) body.push(`const ${h.name} = ${e.node(h.fn)};`);
    let stop = false;
    const mount = a.mount.map(st => {
        const x = unparen(st.expression ?? {});
        if (x?.type === 'CallExpression' && SUBSCRIBE.has(x.callee?.name)) { stop = true; return `stop = ${e.node(x)};`; }
        return e.node(st);
    });
    const tpl = template({
        fw: 'vue', a, used: e.used, meta, extra: id => [
            ...(e.used.has(id) ? [`ref="${a.refNames.get(id)}"`] : []),
            ...a.bindings.filter(b => b.id === id).map(b => `:${b.prop}="${literalOrName(b).replace(/"/g, "'")}"`),
            ...a.handlers.filter(h => h.id === id).map(h => `@${h.evt}="${h.name}"`),
        ],
    });
    const decl: string[] = [];
    for (const id of a.tags.keys()) if (e.used.has(id)) { api.add('ref'); decl.push(`const ${a.refNames.get(id)} = ref(null);`); }
    for (const s of a.states.values()) { api.add('ref'); decl.push(`const ${s.name} = ref(${jsStr(s.init)});`); }
    if (mount.length) {
        api.add('onMounted');
        if (stop) { api.add('onUnmounted'); decl.push('let stop;'); }
        body.push(`onMounted(() => {\n${indent(mount.join('\n'), 2)}\n});`);
        if (stop) body.push('onUnmounted(() => stop());');
    }
    const script = [
        api.size ? `import { ${[...api].sort().join(', ')} } from 'vue';\n` : '',
        libImports(a, e, 'vue', meta),
        decl.length ? '\n' + decl.join('\n') + '\n' : '',
        body.length ? '\n' + body.join('\n') + '\n' : '',
    ].join('').trim();
    const code = (script ? `<script setup>\n${script}\n</script>\n\n` : '') + `<template>\n${indent(tpl, 2)}\n</template>`;
    return { code, file: `${name}.vue`, lang: 'vue' };
}

function angular(a: Analysis, name: string, meta: TagMeta): FwCode {
    // En Angular, lo que usa la plantilla tiene que ser del componente
    const fromTpl = new Set(a.bindings.map(b => b.name).filter(Boolean) as string[]);
    const member = new Set(a.member);
    let changed = true;
    for (const s of a.setup) if (s.names.some(n => fromTpl.has(n))) s.names.forEach(n => member.add(n));
    while (changed) {
        changed = false;
        for (const s of a.setup) if (!s.names.some(n => member.has(n)) && [...s.deps].some(d => member.has(d))) { s.names.forEach(n => member.add(n)); changed = true; }
    }
    a.member = member;
    const e = new Emitter(a, { ref: n => `this.${n}().nativeElement`, set: (s, v) => `this.${s}.set(${v})`, member: n => `this.${n}` });
    const used = components(a);
    const core = new Set(['Component']);
    const types = new Set<string>();
    const typeOf = (id: string) => {
        const tag = a.tags.get(id)!;
        const cls = meta(tag)?.className;
        if (cls) { types.add(cls); return cls; }
        return NATIVE_TYPES[tag] ?? 'HTMLElement';
    };
    const mod: string[] = [], fields: string[] = [], methods: string[] = [];
    const propType = (n: string) => {
        const b = a.bindings.find(b => b.name === n);
        return b ? `: ${typeOf(b.id)}['${b.prop}']` : '';
    };
    for (const s of a.setup) {
        if (!s.names.some(n => member.has(n))) { mod.push(e.node(s.node)); continue; }
        if (s.node.type === 'FunctionDeclaration') {
            const f = s.node;
            methods.push(`${f.async ? 'async ' : ''}${f.id.name}(${f.params.map((p: Node) => e.node(p)).join(', ')}) {\n${indent(e.body(f), 2)}\n}`);
        } else for (const d of s.node.declarations) {
            if (d.id.type !== 'Identifier') a.fail('desestructuración en una constante del componente', d);
            fields.push(`protected readonly ${d.id.name}${propType(d.id.name)} = ${d.init ? e.node(d.init) : 'undefined'};`);
        }
    }
    for (const b of a.bindings) if (b.name && !(unparen(b.value).type === 'Identifier' && b.name === unparen(b.value).name)) fields.push(`protected readonly ${b.name}${propType(b.name)} = ${e.node(b.value)};`);
    for (const h of a.handlers) {
        const p = h.fn.params;
        if (p.length > 1) a.fail('manejador con más de un parámetro', h.fn);
        let sig = '', pre = '';
        if (p.length) {
            const pn = e.node(p[0]);
            const custom = a.tags.get(h.id)!.includes('-') && h.evt !== 'click';
            if (custom) { sig = 'event: Event'; pre = `const ${pn} = event as CustomEvent;\n`; } else sig = `${pn}: Event`;
        }
        methods.push(`${h.fn.async ? 'async ' : ''}${h.name}(${sig}) {\n${indent(pre + e.body(h.fn), 2)}\n}`);
    }
    let destroy = false;
    const mount = a.mount.map(st => {
        const x = unparen(st.expression ?? {});
        if (x?.type === 'CallExpression' && SUBSCRIBE.has(x.callee?.name)) { destroy = true; return `this.destroyRef.onDestroy(${e.node(x)});`; }
        return e.node(st);
    });
    const tpl = template({
        fw: 'angular', a, used: e.used, meta, extra: id => [
            ...(e.used.has(id) ? [`#${a.refNames.get(id)}`] : []),
            ...a.bindings.filter(b => b.id === id).map(b => `[${b.prop}]="${literalOrName(b).replace(/"/g, "'")}"`),
            ...a.handlers.filter(h => h.id === id).map(h => `(${h.evt})="${h.name}(${h.fn.params.length ? '$event' : ''})"`),
        ],
    });
    const head: string[] = [];
    for (const id of a.tags.keys()) if (e.used.has(id)) { core.add('ElementRef'); core.add('viewChild'); head.push(`private readonly ${a.refNames.get(id)} = viewChild.required<${a.tags.get(id)!.startsWith('fs-') ? 'unknown, ' : ''}ElementRef<${typeOf(id)}>>('${a.refNames.get(id)}'${a.tags.get(id)!.startsWith('fs-') ? ', { read: ElementRef }' : ''});`); }
    for (const s of a.states.values()) { core.add('signal'); head.push(`protected readonly ${s.name} = signal(${jsStr(s.init)});`); }
    if (destroy) { core.add('DestroyRef'); core.add('inject'); head.push('private readonly destroyRef = inject(DestroyRef);'); }
    const cls: string[] = [...head, ...fields];
    if (mount.length) {
        core.add('afterNextRender');
        cls.push(`constructor() {\n  afterNextRender(() => {\n${indent(mount.join('\n'), 4)}\n  });\n}`);
    }
    cls.push(...methods);
    const selector = 'app-' + kebab(name);
    const sortCore = [...core].sort((x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' }));
    const code = [
        `import { ${sortCore.join(', ')} } from '@angular/core';\n`,
        libImports(a, e, 'angular', meta),
        types.size ? `import type { ${[...types].sort().join(', ')} } from 'fastle-ui';\n` : '',
        mod.length ? '\n' + mod.join('\n') + '\n' : '',
        `\n@Component({\n  selector: '${selector}',\n${used.length ? `  imports: [${used.join(', ')}],\n` : ''}  template: \`\n${indent(tpl.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${'), 4)}\n  \`,\n})\n`,
        cls.length ? `export class ${name} {\n${indent(cls.join('\n\n').replace(/;\n\n(protected|private) readonly/g, ';\n$1 readonly'), 2)}\n}\n` : `export class ${name} {}\n`,
    ].join('');
    return { code: code.trim(), file: `${selector.slice(4)}.ts`, lang: 'angular-ts' };
}

function svelte(a: Analysis, name: string, meta: TagMeta): FwCode {
    const e = new Emitter(a, { ref: n => n, set: (s, v, arrow) => (arrow ? `(${s} = ${v})` : `${s} = ${v}`) });
    const body: string[] = [];
    for (const s of a.setup) body.push(e.node(s.node));
    for (const b of a.bindings) if (b.name && !(unparen(b.value).type === 'Identifier' && b.name === unparen(b.value).name)) body.push(`const ${b.name} = ${e.node(b.value)};`);
    const inline = new Map<Handler, string>();
    for (const h of a.handlers) {
        const src = e.node(h.fn);
        if (!src.includes('\n') && src.length <= 60) inline.set(h, src); else body.push(`const ${h.name} = ${src};`);
    }
    const mount = a.mount.map(st => {
        const x = unparen(st.expression ?? {});
        if (x?.type === 'CallExpression' && SUBSCRIBE.has(x.callee?.name)) return `return ${e.node(x)};`;
        return e.node(st);
    });
    const tpl = template({
        fw: 'svelte', a, used: e.used, meta, extra: id => [
            ...(e.used.has(id) ? [`${a.tags.get(id)!.startsWith('fs-') ? 'bind:element' : 'bind:this'}={${a.refNames.get(id)}}`] : []),
            ...a.bindings.filter(b => b.id === id).map(b => (b.name === b.prop ? `{${b.prop}}` : `${b.prop}={${literalOrName(b)}}`)),
            ...a.handlers.filter(h => h.id === id).map(h => `on${h.evt}={${inline.get(h) ?? h.name}}`),
        ],
    });
    const decl: string[] = [];
    for (const id of a.tags.keys()) if (e.used.has(id)) decl.push(`let ${a.refNames.get(id)} = $state();`);
    for (const s of a.states.values()) decl.push(`let ${s.name} = $state(${jsStr(s.init)});`);
    if (mount.length) body.push(`onMount(() => {\n${indent(mount.join('\n'), 2)}\n});`);
    const script = [
        mount.length ? `import { onMount } from 'svelte';\n` : '',
        libImports(a, e, 'svelte', meta),
        decl.length ? '\n' + decl.join('\n') + '\n' : '',
        body.length ? '\n' + body.join('\n') + '\n' : '',
    ].join('').trim();
    const code = (script ? `<script>\n${indent(script, 2)}\n</script>\n\n` : '') + tpl;
    return { code, file: `${name}.svelte`, lang: 'svelte' };
}

/** Nombre de componente a partir del título del ejemplo */
export function componentName(title: string) {
    const n = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, ' ').trim().split(' ').map(cap).join('');
    return /^[A-Z]/.test(n) ? n : t('Ejemplo') + n;
}

/** Las cuatro versiones de un ejemplo. meta: la clase de cada etiqueta (fs-table → FsTable) y sus atributos delicados */
export function toFrameworks(ex: FwSource, name: string, meta: TagMeta): Record<Fw, FwCode> {
    const a = () => new Analysis(ex.html, ex.js ?? '');
    if (components(a()).includes(name)) name = t('Mi') + name;
    const gen: Record<Fw, () => FwCode> = {
        react: () => react(a(), name, meta),
        vue: () => vue(a(), name, meta),
        angular: () => angular(a(), name, meta),
        svelte: () => svelte(a(), name, meta),
    };
    const files: Record<Fw, (n: string) => Omit<FwCode, 'code'>> = {
        react: n => ({ file: `${n}.jsx`, lang: 'jsx' }),
        vue: n => ({ file: `${n}.vue`, lang: 'vue' }),
        angular: n => ({ file: `${kebab(n)}.ts`, lang: 'angular-ts' }),
        svelte: n => ({ file: `${n}.svelte`, lang: 'svelte' }),
    };
    const out = {} as Record<Fw, FwCode>;
    for (const { id } of FRAMEWORKS) {
        const own = ex.frameworks?.[id];
        out[id] = own ? { code: dedent(own), ...files[id](name) } : gen[id]();
    }
    return out;
}

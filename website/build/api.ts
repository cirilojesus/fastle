// Lee la API pública de la librería directamente del código (../src): lo que exporta index.ts y sus comentarios JSDoc
// (@attr, @fires, @slot, @csspart, @example). No hay nada que mantener a mano: cambias el comentario y cambia la web.
// @ts-nocheck
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import type { Api } from '../templates/api';

export function readApi(SRC: string): Api {
const files = [];
(function walk(dir) {
    for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isDirectory()) { if (f !== 'frameworks') walk(p); }
        else if (/\.ts$/.test(f)) files.push(p);
    }
})(SRC);

const program = ts.createProgram(files, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, skipLibCheck: true, noEmit: true, lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'] });
const checker = program.getTypeChecker();
const modOf = sf => /node_modules\/youricons\//.test(sf.fileName) ? 'youricons' : path.relative(SRC, sf.fileName).replace(/\.(d\.)?ts$/, '');
const flat = (node, sf) => node.getText(sf).replace(/\s+/g, ' ').trim();

/* ---------- JSDoc ---------- */

/** El último bloque /** … *\/ de un nodo, como texto limpio (sin los asteriscos) */
function rawDoc(node) {
    const docs = ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc);
    if (!docs.length) return '';
    const d = docs[docs.length - 1];
    const sf = node.getSourceFile();
    return sf.text.slice(d.pos, d.end)
        .replace(/^\/\*\*\s?/, '').replace(/\s*\*\/$/, '')
        .split('\n').map(l => l.replace(/^\s*\* ?/, '')).join('\n').trim();
}

/** Junta las líneas de un mismo párrafo (los saltos del código no son del texto); los párrafos y las listas se quedan */
const joinLines = s => s.trim().replace(/\n(?!\n|\s*[-•*] )/g, ' ').replace(/ {2,}/g, ' ');

const dedent = s => {
    const lines = s.replace(/^\n+|\s+$/g, '').split('\n');
    const ind = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
    return lines.map(l => l.slice(Number.isFinite(ind) ? ind : 0)).join('\n');
};

/** Descripción y etiquetas (@attr, @fires…) de un JSDoc */
function parseDoc(node) {
    const raw = rawDoc(node);
    const desc = [];
    const tags = [];
    for (const line of raw.split('\n')) {
        const m = line.match(/^@(\w+)\s?(.*)$/);
        if (m) tags.push({ tag: m[1], text: m[2] });
        else if (tags.length) tags[tags.length - 1].text += '\n' + line;
        else desc.push(line);
    }
    const get = name => tags.filter(t => t.tag === name).map(t => t.text);
    return {
        doc: joinLines(desc.join('\n')),
        tags,
        examples: get('example').map(dedent).filter(Boolean),
        deprecated: tags.some(t => t.tag === 'deprecated'),
        get,
    };
}

/** Separa por comas que no estén dentro de paréntesis */
const splitTop = s => {
    const out = [];
    let depth = 0, cur = '';
    for (const ch of s) {
        if (ch === '(') depth++;
        if (ch === ')') depth = Math.max(0, depth - 1);
        if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out.map(x => x.trim()).filter(Boolean);
};

/**
 * "a, b - texto" → { names: ['a', 'b'], doc }. También:
 * - varios en una línea separados por "; x - "
 * - "a, b (nota), c": la nota es la descripción de b
 * - sin " - " en la primera línea: las líneas siguientes son la descripción
 */
function parseNamed(text, { allowEmpty = false } = {}) {
    const out = [];
    const [first, ...rest] = text.split('\n');
    const hasDash = /(^|\s)-(\s|$)/.test(first);
    const one = hasDash ? joinLines(text) : first.trim();
    let trailing = hasDash ? '' : joinLines(rest.join('\n'));
    // Una frase que empieza en mayúscula tras una lista de nombres es una nota del componente, no de esos atributos
    if (/^[A-ZÁÉÍÓÚ]/.test(trailing)) { out.orphan = trailing; trailing = ''; }
    for (const part of one.split(/;\s+(?=[a-z][a-z0-9-]*(?:,\s*[a-z][a-z0-9-]*)*\s+-\s)/)) {
        const m = part.match(/^([^]*?)(?:^|\s)-(?:\s+([^]*))?$/);
        const namesText = m ? m[1] : part;
        const doc = (m ? (m[2] ?? '').trim() : '') || trailing;
        const plain = [];
        for (const tok of splitTop(namesText)) {
            const t = tok.match(/^([a-z][a-z0-9-]*)\s*\((.*)\)$/i);
            if (t) out.push({ names: [t[1]], doc: t[2] });
            else plain.push(tok);
        }
        if (!plain.length && !out.length && allowEmpty) plain.push('');
        if (plain.length) out.push({ names: plain, doc });
    }
    return out;
}

/* ---------- Qué es público (lo que exporta index.ts) ---------- */

const indexSf = program.getSourceFile(path.join(SRC, 'index.ts'));
const indexSym = checker.getSymbolAtLocation(indexSf);
const exportsOfIndex = checker.getExportsOfModule(indexSym);

// Etiqueta de cada clase: define('fs-x', Clase)
const tagOf = new Map();
for (const f of files) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/define\(\s*['"](fs-[a-z0-9-]+)['"]\s*,\s*(\w+)\s*\)/g)) tagOf.set(m[2], m[1]);
}

/* ---------- Clases ---------- */

const LIFECYCLE = new Set(['constructor', 'connectedCallback', 'disconnectedCallback', 'attributeChangedCallback', 'adoptedCallback',
    'formResetCallback', 'formDisabledCallback', 'formStateRestoreCallback', 'formAssociatedCallback', 'render', 'update']);
const hidden = m => {
    const mods = ts.getCombinedModifierFlags(m);
    if (mods & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected | ts.ModifierFlags.Static)) return true;
    const n = m.name?.getText();
    return !n || n.startsWith('#') || n.startsWith('_') || LIFECYCLE.has(n);
};
const typeStr = node => checker.typeToString(checker.getTypeAtLocation(node), undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType);
const short = s => (s.length > 400 ? s.slice(0, 400) + ' …' : s);

/** Propiedades (campos y get/set) y métodos públicos de una clase */
function classMembers(decl) {
    const sf = decl.getSourceFile();
    const props = new Map();
    const methods = [];
    for (const m of decl.members) {
        if (hidden(m)) continue;
        const name = m.name.getText(sf);
        const d = parseDoc(m);
        if (ts.isMethodDeclaration(m)) {
            if (!m.body && decl.members.some(o => o !== m && ts.isMethodDeclaration(o) && o.name.getText(sf) === name && !o.body && o.pos < m.pos)) continue;
            // Con sobrecargas, solo las firmas sin cuerpo
            const overloads = decl.members.filter(o => ts.isMethodDeclaration(o) && o.name.getText(sf) === name);
            if (m.body && overloads.length > 1) continue;
            const tp = m.typeParameters ? `<${m.typeParameters.map(p => flat(p, sf)).join(', ')}>` : '';
            const sig = `${name}${tp}(${m.parameters.map(p => flat(p, sf)).join(', ')})${m.type ? ': ' + flat(m.type, sf) : ''}`;
            const prev = methods.find(x => x.name === name);
            if (prev) { prev.signatures.push(sig); if (!prev.doc) prev.doc = d.doc; continue; }
            methods.push({ name, signatures: [sig], doc: d.doc, examples: d.examples });
            continue;
        }
        if (ts.isPropertyDeclaration(m) || ts.isGetAccessorDeclaration(m) || ts.isSetAccessorDeclaration(m)) {
            const p = props.get(name) ?? { name, type: '', doc: '', examples: [], readonly: true };
            if (ts.isSetAccessorDeclaration(m)) {
                p.readonly = false;
                if (!p.type && m.parameters[0]?.type) p.type = flat(m.parameters[0].type, sf);
            } else if (ts.isGetAccessorDeclaration(m)) {
                if (m.type) p.type = flat(m.type, sf);
            } else {
                p.readonly = !!(ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Readonly);
                if (m.type) p.type = flat(m.type, sf);
            }
            if (!p.type) p.type = short(typeStr(m.name));
            if (!p.doc && d.doc) p.doc = d.doc;
            if (!p.examples.length && d.examples.length) p.examples = d.examples;
            props.set(name, p);
        }
    }
    return { props: [...props.values()], methods };
}

/** Los atributos que observa (static observedAttributes = [...]), mirando también los spread de constantes y de otras clases */
function observedOf(decl, seen = new Set()) {
    if (!decl || seen.has(decl)) return [];
    seen.add(decl);
    const out = [];
    const prop = decl.members.find(m => m.name?.getText() === 'observedAttributes' && (ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static));
    const collect = node => {
        if (!node) return;
        if (ts.isStringLiteral(node)) { out.push(node.text); return; }
        if (ts.isSpreadElement(node)) {
            const e = node.expression;
            if (ts.isIdentifier(e)) {
                const s = checker.getSymbolAtLocation(e);
                const vd = s?.valueDeclaration;
                if (vd && ts.isVariableDeclaration(vd)) collect(vd.initializer);
            } else if (ts.isPropertyAccessExpression(e) && e.name.text === 'observedAttributes') {
                let s = checker.getSymbolAtLocation(e.expression);
                if (s && s.flags & ts.SymbolFlags.Alias) s = checker.getAliasedSymbol(s);
                const cd = s?.declarations?.find(ts.isClassDeclaration);
                out.push(...observedOf(cd, seen));
            }
            return;
        }
        ts.forEachChild(node, collect);
    };
    if (prop && ts.isPropertyDeclaration(prop)) collect(prop.initializer);
    else if (prop && ts.isGetAccessorDeclaration(prop)) collect(prop.body);
    if (!prop) out.push(...observedOf(baseClass(decl), seen));
    return [...new Set(out)];
}

function baseClass(decl) {
    const ext = decl.heritageClauses?.find(h => h.token === ts.SyntaxKind.ExtendsKeyword)?.types[0];
    if (!ext) return null;
    let s = checker.getSymbolAtLocation(ext.expression);
    if (s && s.flags & ts.SymbolFlags.Alias) s = checker.getAliasedSymbol(s);
    return s?.declarations?.find(ts.isClassDeclaration) ?? null;
}

/** Los nombres de static parts = [...], también los heredados: cada uno se cambia con _nombre="…" */
function partsOf(decl) {
    const prop = decl.members.find(m => m.name?.getText() === 'parts' && (ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static));
    const base = baseClass(decl);
    if (!prop) return base ? partsOf(base) : [];
    const own = [...prop.initializer.getText().matchAll(/'([\w-]+)'/g)].map(m => m[1]);
    return [...new Set([...(/\.\.\./.test(prop.initializer.getText()) && base ? partsOf(base) : []), ...own])];
}

function componentOf(decl, tag) {
    const sf = decl.getSourceFile();
    const d = parseDoc(decl);
    const comp = {
        tag, className: decl.name.text, module: modOf(sf), doc: d.doc, examples: d.examples,
        attrs: d.get('attr').flatMap(t => parseNamed(t)),
        notes: d.get('attr').map(t => parseNamed(t).orphan).filter(Boolean),
        events: d.get('fires').flatMap(t => parseNamed(t)).flatMap(e => e.names.map(name => ({ name, doc: e.doc }))),
        slots: d.get('slot').flatMap(t => parseNamed(t, { allowEmpty: true })),
        cssparts: d.get('csspart').flatMap(t => parseNamed(t)),
        ...classMembers(decl),
        extends: null, formAssociated: false, observed: observedOf(decl),
    };
    const isFormAssoc = c => c.members.some(m => m.name?.getText() === 'formAssociated' && (ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static) && m.initializer?.kind === ts.SyntaxKind.TrueKeyword);
    comp.formAssociated = isFormAssoc(decl);
    // Herencia: FsAccordionItem → FsCollapse, FsCheckbox → ToggleElement…
    for (let base = baseClass(decl); base && base.name?.text !== 'FastleElement'; base = baseClass(base)) {
        const from = tagOf.get(base.name.text) ?? base.name.text;
        comp.extends ??= from;
        if (isFormAssoc(base)) comp.formAssociated = true;
        const bd = parseDoc(base);
        const has = (list, names) => list.some(x => x.names.some(n => names.includes(n)));
        for (const a of bd.get('attr').flatMap(t => parseNamed(t))) if (!has(comp.attrs, a.names)) comp.attrs.push({ ...a, from });
        for (const e of bd.get('fires').flatMap(t => parseNamed(t))) for (const name of e.names) if (!comp.events.some(x => x.name === name)) comp.events.push({ name, doc: e.doc, from });
        for (const s of bd.get('slot').flatMap(t => parseNamed(t, { allowEmpty: true }))) if (!has(comp.slots, s.names)) comp.slots.push({ ...s, from });
        for (const p of bd.get('csspart').flatMap(t => parseNamed(t))) if (!has(comp.cssparts, p.names)) comp.cssparts.push({ ...p, from });
        const bm = classMembers(base);
        for (const p of bm.props) if (!comp.props.some(x => x.name === p.name)) comp.props.push({ ...p, from });
        for (const m of bm.methods) if (!comp.methods.some(x => x.name === m.name)) comp.methods.push({ ...m, from });
    }
    // form (de FastleElement) solo tiene sentido en los de formulario
    if (comp.formAssociated && !comp.props.some(p => p.name === 'form')) comp.props.push({ name: 'form', type: 'HTMLFormElement | null', doc: 'Formulario al que pertenece', examples: [], readonly: true, from: 'FastleElement' });

    comp.parts = partsOf(decl);
    return comp;
}

/* ---------- Tipos ---------- */

function typeOf(stmt) {
    const sf = stmt.getSourceFile();
    const d = parseDoc(stmt);
    const out = { name: stmt.name.text, module: modOf(sf), members: [], extends: [], alias: '', doc: d.doc, typeParams: stmt.typeParameters?.map(p => p.name.text) ?? [] };
    const member = m => {
        if (!m.name) return;
        const md = parseDoc(m);
        const type = (ts.isPropertySignature(m) && m.type) ? flat(m.type, sf)
            : ts.isMethodSignature(m) ? `(${m.parameters.map(p => flat(p, sf)).join(', ')}) => ${m.type ? flat(m.type, sf) : 'void'}` : '';
        out.members.push({ name: m.name.getText(sf).replace(/^['"]|['"]$/g, ''), type, optional: !!m.questionToken, doc: md.doc, deprecated: md.deprecated });
    };
    const collect = node => {
        if (!node) return;
        if (ts.isParenthesizedTypeNode(node)) return collect(node.type);
        if (ts.isTypeLiteralNode(node)) { node.members.forEach(member); return; }
        if (ts.isIntersectionTypeNode(node) && node.types.every(t => ts.isTypeLiteralNode(t) || ts.isTypeReferenceNode(t))) { node.types.forEach(collect); return; }
        if (ts.isTypeReferenceNode(node) && !node.typeArguments) { out.extends.push(flat(node, sf)); return; }
        out.alias = flat(node, sf);
    };
    if (ts.isTypeAliasDeclaration(stmt)) collect(stmt.type);
    else {
        out.extends = (stmt.heritageClauses ?? []).flatMap(h => h.types.map(t => flat(t, sf)));
        stmt.members.forEach(member);
    }
    return out;
}

/* ---------- Recorrido de lo exportado ---------- */

const components = {};
const functions = {};
const types = {};

for (const exp of exportsOfIndex) {
    const sym = exp.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exp) : exp;
    const name = exp.name;
    const decls = sym.declarations ?? [];
    const decl = decls[0];
    if (!decl) continue;
    const sf = decl.getSourceFile();
    const mod = modOf(sf);

    if (ts.isClassDeclaration(decl)) {
        const tag = tagOf.get(decl.name.text);
        if (tag) { components[tag] = componentOf(decl, tag); continue; }
        const d = parseDoc(decl);
        const { props, methods } = classMembers(decl);
        functions[name] = { name, module: mod, kind: 'class', signatures: [`new ${name}(${decl.members.find(ts.isConstructorDeclaration)?.parameters.map(p => flat(p, sf)).join(', ') ?? ''})`], doc: d.doc, examples: d.examples };
        types[name] = {
            name, module: mod, extends: [], alias: 'class', doc: d.doc, typeParams: decl.typeParameters?.map(p => p.name.text) ?? [],
            members: [...props.map(p => ({ name: p.name, type: p.type, optional: false, doc: p.doc, deprecated: false })),
                ...methods.map(m => ({ name: m.name, type: m.signatures.join(' | '), optional: false, doc: m.doc, deprecated: false }))],
        };
        continue;
    }

    if (ts.isFunctionDeclaration(decl)) {
        const overloads = decls.filter(x => ts.isFunctionDeclaration(x) && !x.body);
        const sigDecls = overloads.length ? overloads : decls.filter(ts.isFunctionDeclaration);
        const docDecl = sigDecls.find(x => rawDoc(x)) ?? decls.find(x => rawDoc(x));
        const d = docDecl ? parseDoc(docDecl) : { doc: '', examples: [] };
        const sigs = sigDecls.map(x => {
            const tp = x.typeParameters ? `<${x.typeParameters.map(p => flat(p, sf)).join(', ')}>` : '';
            return `${name}${tp}(${x.parameters.map(p => flat(p, sf)).join(', ')})${x.type ? ': ' + flat(x.type, sf) : ''}`;
        });
        functions[name] = { name, module: mod, kind: 'function', signatures: sigs, doc: d.doc, examples: d.examples };
        continue;
    }

    if (ts.isVariableDeclaration(decl)) {
        const stmt = decl.parent.parent;
        const d = parseDoc(stmt);
        const init = decl.initializer;
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
            const params = init.parameters.map(p => flat(p, sf)).join(', ');
            functions[name] = { name, module: mod, kind: 'function', signatures: [`${name}(${params})${init.type ? ': ' + flat(init.type, sf) : ''}`], doc: d.doc, examples: d.examples };
        } else {
            const value = init ? flat(init, sf) : '';
            const type = decl.type ? flat(decl.type, sf) : typeStr(decl.name);
            functions[name] = { name, module: mod, kind: 'const', signatures: [`${name}: ${short(type)}`], value: value.length < 4000 ? value : value.slice(0, 4000) + ' …', doc: d.doc, examples: d.examples };
        }
        continue;
    }

    if (ts.isTypeAliasDeclaration(decl) || ts.isInterfaceDeclaration(decl)) {
        types[name] = typeOf(decl);
    }
}

return { components, functions, types };
}

// Compila src a dist/core: cada .ts da su .js y sus tipos, con lo que pesa de más ya quitado:
//   - el CSS, sin comentarios ni espacios
//   - los nombres de lo private, cortos: nadie los usa desde fuera, y un empaquetador no los puede acortar
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

/** Quita los comentarios y los espacios de un trozo de CSS. Lo que va entre comillas no se toca */
export const smallCss = (css) => css.replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\/\*[^]*?\*\/|\s+/g, (all, text) => text ?? (all.startsWith('/*') ? '' : ' '))
    .replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')| *([{};,]) *|: (?=[^{}]*(?:[;}]|$))/g, (all, text, sign) => text ?? sign ?? ':')
    .replace(/;}/g, '}');

const SHEETS = ['css', 'createSheet', 'createComponentSheet'];
/** Archivos en los que todas las plantillas son CSS */
const ALL_CSS = /utils\/(utilities|styles)\.ts$/;

const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const short = (n) => (n < 52 ? `$${letters[n]}` : `$${letters[n % 52]}${letters[Math.floor(n / 52) - 1]}`);

export function compile(root, out) {
    const src = path.join(root, 'src');
    const files = fs.readdirSync(src, { recursive: true }).filter((name) => name.endsWith('.ts') && !name.startsWith('frameworks')).map((name) => path.join(src, name));
    const options = {
        target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
        strict: true, skipLibCheck: true, types: [], declaration: true, emitDeclarationOnly: true, rootDir: src, outDir: out,
    };
    const program = ts.createProgram(files, options), checker = program.getTypeChecker();
    const errors = ts.getPreEmitDiagnostics(program);
    if (errors.length) throw new Error(ts.formatDiagnostics(errors.slice(0, 10), { getCanonicalFileName: (f) => f, getCurrentDirectory: () => root, getNewLine: () => '\n' }));

    const isPrivate = (symbol) => !!symbol?.declarations?.some((d) => ts.getCombinedModifierFlags(d) & ts.ModifierFlags.Private);
    const sources = files.map((name) => program.getSourceFile(name));

    /* ---------- Qué nombres se pueden acortar ---------- */
    const uses = new Map(), keep = new Set();
    const found = new Map(sources.map((source) => [source, []]));
    for (const source of sources) {
        const visit = (node) => {
            // this['nombre'] o keyof: se llega a él por su texto
            if (ts.isStringLiteralLike(node) && (ts.isElementAccessExpression(node.parent) || ts.isLiteralTypeNode(node.parent))) keep.add(node.text);
            else if (ts.isIdentifier(node)) {
                const { parent } = node, name = node.text;
                const member = (ts.isPropertyAccessExpression(parent) && parent.name === node) || (ts.isClassElement(parent) && parent.name === node);
                if (member) {
                    const symbol = checker.getSymbolAtLocation(node);
                    // De un any no se sabe a qué se refiere: ese nombre se queda como está
                    if (!symbol) keep.add(name);
                    else if (isPrivate(symbol)) { uses.set(name, (uses.get(name) ?? 0) + 1); found.get(source).push(node); }
                } else if (ts.isBindingElement(parent) && (parent.propertyName ?? parent.name) === node && ts.isObjectBindingPattern(parent.parent)) {
                    if (isPrivate(checker.getTypeAtLocation(parent.parent).getProperty(name))) keep.add(name);
                } else if (ts.isParameter(parent) && parent.name === node && ts.getCombinedModifierFlags(parent) & ts.ModifierFlags.Private) keep.add(name);
            }
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    // Los más usados, los más cortos
    const names = new Map([...uses].filter(([name]) => !keep.has(name)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([name], i) => [name, short(i)]));

    /* ---------- Escribir ---------- */
    for (const source of sources) {
        const text = source.text, edits = [];
        const id = path.relative(src, source.fileName);
        for (const node of found.get(source)) {
            if (names.has(node.text)) edits.push([node.getStart(source), node.end, names.get(node.text)]);
        }
        const visit = (node) => {
            // private campo!: Tipo; no hace nada al ejecutarse, pero saldría como un campo vacío
            if (ts.isPropertyDeclaration(node) && node.exclamationToken && !node.initializer) edits.push([node.getStart(source), node.getStart(source), 'declare ']);
            if (ts.isTemplateLiteral(node)) {
                const { parent } = node;
                const isCss = ALL_CSS.test(source.fileName) || (ts.isTaggedTemplateExpression(parent) && parent.tag.getText(source) === 'css') || (ts.isCallExpression(parent) && SHEETS.includes(parent.expression.getText(source)));
                if (isCss) for (const part of node.kind === ts.SyntaxKind.NoSubstitutionTemplateLiteral ? [node] : [node.head, ...node.templateSpans.map((span) => span.literal)]) {
                    const from = part.getStart(source) + 1, to = part.end - (part.kind === ts.SyntaxKind.TemplateHead || part.kind === ts.SyntaxKind.TemplateMiddle ? 2 : 1);
                    edits.push([from, to, smallCss(text.slice(from, to))]);
                }
            }
            if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier?.text.startsWith('.')) edits.push([node.moduleSpecifier.end - 1, node.moduleSpecifier.end - 1, '.js']);
            if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text.startsWith('.')) edits.push([node.arguments[0].end - 1, node.arguments[0].end - 1, '.js']);
            ts.forEachChild(node, visit);
        };
        visit(source);
        let code = text;
        for (const [from, to, value] of edits.sort((a, b) => b[0] - a[0] || b[1] - a[1])) code = code.slice(0, from) + value + code.slice(to);
        const { outputText } = ts.transpileModule(code, { compilerOptions: { target: options.target, module: options.module, verbatimModuleSyntax: false }, fileName: source.fileName });
        const file = path.join(out, id.replace(/\.ts$/, '.js'));
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, outputText);
    }
    // Los tipos: sin lo private, que ya no se llama así
    program.emit(undefined, (file, text) => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text.replace(/^ +private [^\n]*;\n/gm, '').replace(/((?:from|import)\s*\(?['"])(\.[^'"]*)(['"])/g, '$1$2.js$3'));
    }, undefined, true);
    return { names: names.size, kept: [...uses.keys()].filter((name) => keep.has(name)) };
}

// npm run generate: crea, a partir de src, lo que no se escribe a mano. Todo va a dist, menos los iconos:
//   dist/core/…          la librería compilada, lo más ligera posible (scripts/compile.mjs): es lo que se importa
//   dist/fastle.css      todos los estilos en un archivo, para usar las clases sin JavaScript
//   dist/fastle.js       el script opcional de las clases (src/classes)
//   dist/fastle/…        sus partes pesadas (gráficos, calendario, editores…), que él carga si la página las usa
//   dist/frameworks/…    los componentes de React, Vue, Angular y Svelte (su base está en src/frameworks)
//   src/utils/icons-own.ts e icons-tools.ts   los iconos de los componentes
// Ejecútalo al añadir un componente o cambiar sus atributos, eventos o estilos.
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { build, runnerImport } from 'vite';
import { compileAngular } from './compile-angular.mjs';
import { compile } from './compile.mjs';

const root = path.resolve(import.meta.dirname, '..');
const load = async (file) => (await runnerImport(path.join(root, file), { root, configFile: false, logLevel: 'error' })).module;
const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };
const size = (file) => { const text = fs.readFileSync(path.join(root, file)); return `${Math.round(text.length / 1024)} KB, ${Math.round(gzipSync(text).length / 1024)} KB comprimido`; };
const HEAD = '// Generado por scripts/generate.mjs a partir de src. No lo edites a mano.\n';
const camel = (name) => name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
const pascal = (name) => camel(`-${name}`);
const isName = (name) => /^[a-zA-Z_$][\w$]*$/.test(name);

/* ---------- Iconos de los componentes ---------- */
{
    const OWN = `x check minus plus chevron-down chevron-up chevron-left chevron-right chevrons-left chevrons-right calendar clock eye eye-off search
        arrow-up arrow-down arrows-up-down info alert-circle alert-triangle check-circle x-circle more-horizontal filter filter-x refresh inbox wifi-off
        chevrons-up-down chevron-first chevron-last arrow-right upload file folder folder-open trash user image pipette`;
    const TOOLS = `zoom-in zoom-out undo redo rotate-cw rotate-ccw download file-warning maximize move-horizontal copy square-pen crop move pencil-line
        highlighter arrow-up-right arrows-left-right square circle triangle star message-square type smile paint-bucket grid-3x3 circle-dashed eraser shapes
        sliders line-weight text-bold italic underline strikethrough subscript superscript heading text-size text-color list list-ordered list-checks
        align-left align-center align-right align-justify line-height letter-spacing link table quote code remove-formatting`;
    // Los datos de youricons no se pueden importar por su nombre: aquí se leen de su carpeta y quedan copiados en src
    const data = await import(path.join(root, 'node_modules/youricons/dist/icons/index.js'));
    const file = (name, what, list) => write(`src/utils/${name}.ts`, `${HEAD}export const ${what}: Record<string, string> = {\n${list.split(/\s+/).map((icon) => {
        const drawing = data[`Yi${pascal(icon)}`];
        if (!drawing) throw new Error(`youricons no tiene el icono ${icon}`);
        return `    '${icon}': '${drawing}',`;
    }).join('\n')}\n};\n`);
    file('icons-own', 'OWN_ICONS', OWN);
    file('icons-tools', 'TOOL_ICONS', TOOLS);
}

/* ---------- Componentes ---------- */
const { readApi } = await load('website/build/api.ts');
const api = readApi(path.join(root, 'src'));

const components = Object.values(api.components).map((c) => {
    const attrs = [...new Set(c.attrs.flatMap((a) => a.names))].filter((name) => !name.startsWith('aria-'));
    const props = c.props.filter((p) => !p.readonly).map((p) => p.name);
    const events = [...new Set(c.events.map((e) => e.name))];
    const off = c.attrs.filter((a) => /"false"|\bfalse\b/.test(a.doc)).flatMap((a) => a.names);
    const doc = new Map([...c.props.map((p) => [p.name, p.doc]), ...c.attrs.flatMap((a) => a.names.map((name) => [camel(name), a.doc]))]);
    const model = c.formAssociated && c.tag !== 'fs-button' ? (['fs-checkbox', 'fs-switch'].includes(c.tag) ? 'checked' : props.includes('value') ? 'value' : '') : '';
    return {
        ...c, attrs, props, events, off, model,
        name: pascal(c.tag.slice(3)),
        file: c.tag.slice(3),
        slots: c.slots.flatMap((s) => s.names).filter(Boolean),
        keys: [...new Set([...props, ...attrs.map(camel)])].filter(isName).map((key) => ({
            key, doc: doc.get(key) ?? '',
            type: props.includes(key) ? `${c.className}['${key}'] | string` : 'string | number | boolean',
        })),
    };
});
const meta = (c) => JSON.stringify({ attrs: c.attrs, props: c.props, events: c.events, off: c.off });
const comment = (doc) => (doc ? `/** ${doc.replace(/\*\//g, '').replace(/\s+/g, ' ')} */ ` : '');
const eventDoc = (c, name) => comment(c.events.length ? (Object.values(api.components).find((x) => x.tag === c.tag).events.find((e) => e.name === name)?.doc ?? '') : '');

// Se empieza de cero, por si algún componente ya no está
fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
compile(root, path.join(root, 'dist/core'));
fs.copyFileSync(path.join(root, 'src/utils/variables.css'), path.join(root, 'dist/variables.css'));
fs.copyFileSync(path.join(root, 'src/icons.css'), path.join(root, 'dist/icons.css'));
// La base de cada framework, escrita a mano en src/frameworks
fs.cpSync(path.join(root, 'src/frameworks'), path.join(root, 'dist/frameworks'), { recursive: true });
for (const file of fs.readdirSync(path.join(root, 'dist/frameworks'), { recursive: true }).filter((name) => /\.(ts|svelte)$/.test(name))) {
    write(`dist/frameworks/${file}`, fs.readFileSync(path.join(root, 'dist/frameworks', file), 'utf8').replace(/'\.\.\/\.\.\/([\w/-]+)'/g, "'../../core/$1.js'"));
}
write('dist/frameworks/props.ts', HEAD + components.map((c) => `import type { ${c.className} } from '../core/${c.module}.js';`).join('\n') + '\n\n' + components.map((c) => `export interface ${c.name}Props {
${c.keys.map(({ key, doc, type }) => `    ${comment(doc)}${key}?: ${type};`).join('\n')}
${c.events.map((name) => `    ${eventDoc(c, name)}on${pascal(name)}?: (event: ${['input', 'change'].includes(name) ? 'any' : 'CustomEvent'}) => void;`).join('\n')}
}`).join('\n\n') + '\n');

for (const c of components) {
    write(`dist/frameworks/react/${c.file}.ts`, `'use client';
${HEAD}import '../../core/${c.module}.js';
import type { ${c.className} } from '../../core/${c.module}.js';
import type { ${c.name}Props as Own } from '../props';
import { component, type ReactProps } from './base';

export type ${c.name}Props = ReactProps<${c.className}, Own>;
${comment(c.doc)}
export const ${c.name} = /*#__PURE__*/ component<${c.className}, Own>('${c.tag}', ${meta(c)});
`);
    write(`dist/frameworks/vue/${c.file}.ts`, `${HEAD}import '../../core/${c.module}.js';
import type { ${c.name}Props as Own } from '../props';
import { component } from './base';

${comment(c.doc)}
export const ${c.name} = /*#__PURE__*/ component<Own>('${c.tag}', ${meta(c)}${c.model ? `, '${c.model}'` : ''});
`);
    write(`dist/frameworks/angular/${c.file}.ts`, `${HEAD}import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import '../../core/${c.module}.js';
import type { ${c.className} } from '../../core/${c.module}.js';
import { FastleComponent } from './base.js';

${comment(c.doc)}
@Component({ selector: '${c.tag}', template: '<ng-content />', changeDetection: ChangeDetectionStrategy.OnPush })
export class ${c.name} extends FastleComponent<${c.className}> {
    protected readonly meta = ${meta(c)};
${c.keys.filter(({ key }) => !['meta', 'element'].includes(key)).map(({ key, doc, type }) => `    ${comment(doc)}readonly ${key} = input<${type}>();`).join('\n')}
}
`);
    write(`dist/frameworks/svelte/${c.name}.svelte`, `<!-- Generado por scripts/generate.mjs a partir de src. No lo edites a mano. -->
<script lang="ts">
    import '../../core/${c.module}.js';
    import type { ${c.className} } from '../../core/${c.module}.js';
    import type { Snippet } from 'svelte';
    import type { HTMLAttributes } from 'svelte/elements';
    import type { ${c.name}Props as Own } from '../props';
    import Base from './Base.svelte';

    type Props = Own & Omit<HTMLAttributes<HTMLElement>, keyof Own> & { element?: ${c.className}; children?: Snippet; [other: string]: any };
    let { element = $bindable(), ${c.model ? `${c.model} = $bindable(), ` : ''}children, ...props }: Props = $props();
</script>

<Base tag="${c.tag}" meta={${meta(c)}} slots={${JSON.stringify(c.slots)}} bind:element${c.model ? ` model="${c.model}" bind:value={${c.model}}` : ''} {props} {children} />
`);
}
write('dist/frameworks/react/index.ts', `'use client';\n${HEAD}${components.map((c) => `export * from './${c.file}';`).join('\n')}\nexport * from './translate';\n`);
write('dist/frameworks/vue/index.ts', HEAD + components.map((c) => `export * from './${c.file}';`).join('\n') + "\nexport * from './translate';\n");
write('dist/frameworks/angular/index.ts', HEAD + components.map((c) => `export * from './${c.file}.js';`).join('\n') + "\nexport * from './translate.js';\n");
// Va compilado y con su copia de apply: los demás frameworks usan el .ts
fs.copyFileSync(path.join(root, 'dist/frameworks/apply.ts'), path.join(root, 'dist/frameworks/angular/apply.ts'));
write('dist/frameworks/angular/base.ts', fs.readFileSync(path.join(root, 'dist/frameworks/angular/base.ts'), 'utf8').replace("'../apply'", "'./apply.js'").replace("'./translate'", "'./translate.js'"));
compileAngular(path.join(root, 'dist/frameworks/angular'));
write('dist/frameworks/svelte/index.ts', HEAD + components.map((c) => `export { default as ${c.name} } from './${c.name}.svelte';`).join('\n') + "\nexport * from './translate';\n");

/* ---------- fastle.js y sus partes ---------- */
// Todo son scripts normales (sin módulos): así funcionan también abriendo el HTML con doble clic.
// Lo que comparten va en fastle.js, y las partes lo toman de window.fastleShared
const SHARED = ['utils/helpers', 'utils/base', 'utils/styles', 'utils/icons', 'utils/parts', 'utils/scheme', 'utils/variants', 'utils/floating', 'i18n', 'theme'];
const file = (name) => path.join(root, 'dist/core', `${name}.js`);
const sharedId = new Map(SHARED.map((name) => [file(name), name]));
const PARTS = { chart: 'chart', date: 'date-picker', text: 'rich-text-editor', viewer: 'image-viewer', editor: 'image-editor', color: 'color-picker', icons: 'utils/icons-render' };

const script = async (name, code, out, external, after = '') => {
    const result = await build({
        root, configFile: false, logLevel: 'error', publicDir: false,
        // La página ya tiene fastle.css: los estilos solo van dentro de los componentes que dibuja (ver utils/styles.ts)
        define: { 'globalThis.FASTLE_CSS': 'true' },
        plugins: [{
            name: 'partes', enforce: 'pre',
            resolveId: (id) => (id === 'virtual:script' ? '\0script' : id === 'virtual:first' ? '\0first' : id === 'youricons/web' ? '\0iconos' : undefined),
            // Los demás iconos, para las clases, están en icons.css
            load: (id) => (id === '\0first' ? code : id === '\0script' ? `import 'virtual:first';\n${after}` : id === '\0iconos' ? 'export default {}'
                : id === file('classes/parts') ? 'export const load = (part) => globalThis.fastleShared.load(part);' : undefined),
            transform: (text, id) => (/utils\/icons\./.test(id) ? text.replace(/import\('\.\/icons-render(?:\.js)?'\)/, "globalThis.fastleShared.load('icons')") : undefined),
        }],
        build: {
            write: false, target: 'es2022', modulePreload: false,
            rollupOptions: {
                input: 'virtual:script', external: (id) => external && sharedId.has(id),
                output: { format: 'iife', name: 'fastlePart', globals: (id) => `fastleShared[${JSON.stringify(sharedId.get(id))}]` },
            },
        },
    });
    const { output } = Array.isArray(result) ? result[0] : result;
    if (output.length !== 1) throw new Error(`${out}: han salido ${output.length} archivos`);
    write(out, `/* Generado por scripts/generate.mjs a partir de src. No lo edites a mano. */\n${output[0].code}`);
};
const from = (name) => JSON.stringify(file(name));

await Promise.all([
    script('fastle', `${SHARED.map((name, i) => `import * as m${i} from ${from(name)};`).join('\n')}
const base = document.currentScript?.src || document.baseURI, parts = {}, waiting = {};
const load = (part) => waiting[part] ??= new Promise((ok, bad) => {
    const script = document.createElement('script');
    script.src = new URL('fastle/' + part + '.js', base);
    script.onload = () => ok(parts[part]);
    script.onerror = () => { delete waiting[part]; bad(new Error('No se encuentra ' + script.src + '. La carpeta fastle va al lado de fastle.js')); };
    document.head.append(script);
});
globalThis.fastleShared = { load, parts, ${SHARED.map((name, i) => `${JSON.stringify(name)}: m${i}`).join(', ')} };`, 'dist/fastle.js', false, `import ${from('classes/index')};`),
    ...Object.entries(PARTS).map(([part, module]) => script(part, `import * as module from ${from(module)};\nglobalThis.fastleShared.parts.${part} = module;`, `dist/fastle/${part}.js`, true)),
]);

/* ---------- fastle.css ---------- */
// La librería crea sus hojas en el navegador. Aquí se le da un documento de mentira que guarda el texto de cada una
const texts = new Map();
globalThis.CSSStyleSheet = class { replaceSync(css) { texts.set(this, css); } };
const nothing = () => {};
const element = { dataset: {}, style: { setProperty: nothing, removeProperty: nothing }, toggleAttribute: nothing, setAttribute: nothing };
globalThis.document = { adoptedStyleSheets: [], documentElement: element, addEventListener: nothing, dispatchEvent: nothing, querySelectorAll: () => [], querySelector: () => null, createElement: () => element };
globalThis.matchMedia = () => ({ matches: false, addEventListener: nothing });
await load('dist/core/index.js');
const variables = fs.readFileSync(path.join(root, 'src/utils/variables.css'), 'utf8');

/** Lo que solo existe dentro de un componente: con clases no se puede usar, así que no va en el archivo */
const documented = new Set(['website/content/classes.ts', 'website/content/guides.ts', 'website/content/guide-examples.ts', ...fs.readdirSync(path.join(root, 'src/classes')).map((name) => `src/classes/${name}`)]
    .flatMap((name) => fs.readFileSync(path.join(root, name), 'utf8').match(/[a-zA-Z][\w-]*/g) ?? []));
const INNER = /^(?:image-editor-|image-viewer-|pdf-|rich-text-|date-|chart-|color-|textLayer|markedContent|endOfContent|selecting)/;
const useless = (selector) => /:host|:not\(:defined\)/.test(selector)
    || [...selector.matchAll(/\.([a-zA-Z][\w-]*)/g)].some(([, name]) => INNER.test(name) && !documented.has(name));
/** Separa "a, :is(b, c)" en sus selectores */
const split = (selectors) => {
    const list = ['']; let depth = 0;
    for (const letter of selectors) {
        if ('(['.includes(letter)) depth++; else if (')]'.includes(letter)) depth--;
        if (letter === ',' && !depth) list.push(''); else list[list.length - 1] += letter;
    }
    return list;
};
const prune = (css) => {
    let text = css.replace(/([^{};]+)\{([^{}]*)\}/g, (all, selectors, body) => {
        if (selectors.trim().startsWith('@')) return all;
        const kept = split(selectors).filter((selector) => !useless(selector));
        return kept.length && body ? `${kept.join(',')}{${body}}` : '';
    });
    for (let before = ''; before !== text;) { before = text; text = text.replace(/@(?:media|supports|container|layer)[^{};]*\{\}/g, ''); }
    return text;
};

// Los colores de cada componente (.btn-danger, .badge-danger…) son las mismas variables: van en una sola regla
const schemes = new Map();
const sheets = globalThis.document.adoptedStyleSheets.map((sheet) => {
    const text = texts.get(sheet), rule = /(?<=^|[}\n])(\.[\w-]+)(\{--c-50:[^}]*\})/g, rest = text.replace(rule, '');
    // Si el componente cambia él mismo ese color (.slide-dark), se queda en su sitio
    const own = new Set([...rest.matchAll(/([^{}]+)\{[^{}]*--c-[^{}]*\}/g)].flatMap(([, selectors]) => split(selectors).map((selector) => selector.trim())));
    return text.replace(rule, (all, selector, body) => {
        if (own.has(selector)) return all;
        schemes.set(body, [...schemes.get(body) ?? [], selector]);
        return '';
    });
});
const shared = [...schemes].map(([body, selectors]) => selectors.join(',') + body).join('\n');

const { transform } = await import('lightningcss');
const { code } = transform({
    filename: 'fastle.css', minify: true,
    code: Buffer.from([variables, ...sheets, `@layer fs.components {\n${shared}\n}`].join('\n')),
});
write('dist/fastle.css', `/* Generado por scripts/generate.mjs a partir de src. No lo edites a mano. */\n${prune(code.toString())}\n`);
console.log(`${components.length} componentes en 4 frameworks y ${['fastle.css', 'fastle.js', ...Object.keys(PARTS).map((part) => `fastle/${part}.js`)].map((name) => `${name} (${size(`dist/${name}`)})`).join(', ')}`);
process.exit(0);

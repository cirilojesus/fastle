import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import angular from 'shiki/langs/angular-ts.mjs';
import bash from 'shiki/langs/bash.mjs';
import css from 'shiki/langs/css.mjs';
import markup from 'shiki/langs/html.mjs';
import js from 'shiki/langs/javascript.mjs';
import jsx from 'shiki/langs/jsx.mjs';
import svelte from 'shiki/langs/svelte.mjs';
import tsx from 'shiki/langs/tsx.mjs';
import typescript from 'shiki/langs/typescript.mjs';
import vue from 'shiki/langs/vue.mjs';
import dark from 'shiki/themes/github-dark-default.mjs';
import light from 'shiki/themes/github-light-default.mjs';

const highlighter = await createHighlighterCore({
    langs: [angular, bash, css, jsx, markup, js, svelte, tsx, typescript, vue],
    themes: [light, dark],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
});

export const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const slugify = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Texto normal con `código` y etiquetas <fs-…> resaltadas */
export const rich = (text: string) => text.split(/(`[^`]+`)/).map((piece) =>
    piece.startsWith('`') && piece.length > 1
        ? `<code>${esc(piece.slice(1, -1))}</code>`
        : piece.split(/(<\/?[a-z][^<>\n]*>)/).map((p) => (/^<\/?[a-z]/.test(p) ? `<code>${esc(p)}</code>` : esc(p))).join(''),
).join('');

export const p = (text: string) => `<p>${rich(text)}</p>`;
export const list = (items: string[]) => `<ul>${items.map((item) => `<li>${rich(item)}</li>`).join('')}</ul>`;
export const h2 = (title: string, id = slugify(title)) => `<h2 id="${id}"><a href="#${id}">${esc(title)}</a></h2>`;

export type Lang = 'angular-ts' | 'bash' | 'css' | 'html' | 'js' | 'jsx' | 'svelte' | 'tsx' | 'ts' | 'vue';

/** Un bloque de código con su título y su botón de copiar */
export function code(lang: Lang, source: string, title = '') {
    const html = highlighter.codeToHtml(source.trim(), {
        lang,
        themes: { light: 'github-light-default', dark: 'github-dark-default' },
        defaultColor: 'light-dark()',
    });
    return `<div class="code">
        <div class="code-bar"><span>${esc(title || lang)}</span><button class="code-copy" type="button" data-copy>Copiar</button></div>
        ${html}
    </div>`;
}

export const table = (head: string[], rows: string[][]) => `<div class="doc-table-wrap"><table class="doc-table">
    <thead><tr>${head.map((cell) => `<th>${cell}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
</table></div>`;

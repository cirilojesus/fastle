import { componentName, FRAMEWORKS, toFrameworks } from '../build/frameworks';
import type { Example } from '../content/types';
import type { Api } from './api';
import { lang, t, tCode } from '../i18n';
import { codeBlock, esc, richText } from './html';
import { frameworkTabs } from './tabs';

/** El ejemplo en el idioma de la página: textos, código e ids */
export function localExample(example: Example): Example {
    const { css } = example;
    return {
        ...example,
        title: t(example.title), description: example.description && t(example.description),
        html: tCode(example.html), js: example.js && tCode(example.js),
        css: css && { html: tCode(css.html), js: css.js && tCode(css.js), note: css.note && t(css.note), script: css.script && t(css.script) },
        frameworks: example.frameworks && Object.fromEntries(Object.entries(example.frameworks).map(([id, source]) => [id, tCode(source)])),
    };
}

/** El ejemplo funcionando. client/live.ts ejecuta su JavaScript */
export const live = (example: Example, id: string) => liveTags(localExample(example), id);
const liveTags = (example: Example, id: string, more = '') =>
    `<div class="live live-${example.layout ?? 'row'}${more}" data-example="${lang()}/${id}"${example.js ? ' data-js' : ''}${example.minHeight ? ` style="min-height:${example.minHeight}px"` : ''}>${example.html}</div>`;

/** Lo mismo solo con clases. Se ve en lugar del otro cuando está elegida la pestaña CSS */
const liveClasses = ({ layout, css }: Example, id: string) => `<div class="live live-${layout ?? 'row'} live-css" data-example="${lang()}/${id}--css"${css!.js ? ' data-js' : ''}>${css!.html}</div>`;

const notes = ({ note, script }: NonNullable<Example['css']>) => (note ? `<p class="fw-note">${richText(note)}</p>` : '')
    + (script ? `<p class="fw-note"><a href="/docs/clases/#fastle-js"><b>${t('Con fastle.js')}</b></a> ${richText(script)}</p>` : '');

/** Su código: en HTML, solo con clases y, traducido por build/frameworks.ts, en cada framework */
function sources(example: Example, api: Api) {
    const translated = toFrameworks(example, componentName(example.title), (tag) => api.components[tag]);
    const panels = [
        { id: 'html', label: 'HTML', content: codeBlock('html', example.html, 'HTML') + (example.js ? codeBlock('js', example.js, 'JavaScript') : '') },
        ...(example.css ? [{ id: 'css', label: 'CSS', content: notes(example.css) + codeBlock('html', example.css.html, 'HTML') + (example.css.js ? codeBlock('js', example.css.js, 'JavaScript') : '') }] : []),
        ...FRAMEWORKS.map(({ id, label }) => ({ id, label, content: codeBlock(translated[id].lang, translated[id].code, translated[id].file) })),
    ];
    return frameworkTabs(panels);
}

/** El ejemplo con su código debajo */
export function exampleBlock(source: Example, id: string, api: Api, heading = true) {
    const example = localExample(source);
    return `<section class="example"${heading ? ` id="${id}"` : ''}>
        ${heading ? `<h3><a href="#${id}">${esc(example.title)}</a></h3>` : ''}
        ${example.description ? `<p>${richText(example.description)}</p>` : ''}
        <div class="example-box">
            ${liveTags(example, id, example.css ? ' live-tags' : '')}
            ${example.css ? liveClasses(example, id) : ''}
            ${sources(example, api)}
        </div>
    </section>`;
}

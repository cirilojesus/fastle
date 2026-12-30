import { componentName, FRAMEWORKS, toFrameworks } from '../build/frameworks';
import type { Example } from '../content/types';
import type { Api } from './api';
import { code, esc, rich } from './html';
import { frameworkTabs } from './tabs';

/** El ejemplo funcionando. client/live.ts ejecuta su JavaScript */
export const live = (example: Example, id: string, more = '') =>
    `<div class="live live-${example.layout ?? 'row'}${more}" data-example="${id}"${example.js ? ' data-js' : ''}${example.minHeight ? ` style="min-height:${example.minHeight}px"` : ''}>${example.html}</div>`;

/** Lo mismo solo con clases. Se ve en lugar del otro cuando está elegida la pestaña CSS */
const liveClasses = ({ layout, css }: Example, id: string) => `<div class="live live-${layout ?? 'row'} live-css" data-example="${id}--css"${css!.js ? ' data-js' : ''}>${css!.html}</div>`;

const notes = ({ note, script }: NonNullable<Example['css']>) => (note ? `<p class="fw-note">${rich(note)}</p>` : '')
    + (script ? `<p class="fw-note"><a href="/docs/clases/#fastle-js"><b>Con fastle.js</b></a> ${rich(script)}</p>` : '');

/** Su código: en HTML, solo con clases y, traducido por build/frameworks.ts, en cada framework */
function sources(example: Example, api: Api) {
    const translated = toFrameworks(example, componentName(example.title), (tag) => api.components[tag]);
    const panels = [
        { id: 'html', label: 'HTML', content: code('html', example.html, 'HTML') + (example.js ? code('js', example.js, 'JavaScript') : '') },
        ...(example.css ? [{ id: 'css', label: 'CSS', content: notes(example.css) + code('html', example.css.html, 'HTML') + (example.css.js ? code('js', example.css.js, 'JavaScript') : '') }] : []),
        ...FRAMEWORKS.map(({ id, label }) => ({ id, label, content: code(translated[id].lang, translated[id].code, translated[id].file) })),
    ];
    return frameworkTabs(panels);
}

/** El ejemplo con su código debajo */
export function exampleBlock(example: Example, id: string, api: Api, heading = true) {
    return `<section class="example"${heading ? ` id="${id}"` : ''}>
        ${heading ? `<h3><a href="#${id}">${esc(example.title)}</a></h3>` : ''}
        ${example.description ? `<p>${rich(example.description)}</p>` : ''}
        <div class="example-box">
            ${live(example, id, example.css ? ' live-tags' : '')}
            ${example.css ? liveClasses(example, id) : ''}
            ${sources(example, api)}
        </div>
    </section>`;
}

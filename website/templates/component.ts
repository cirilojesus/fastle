import { COMPONENTS, type ComponentDoc } from '../content';
import { componentApi, functionDoc, type Api } from './api';
import { exampleBlock } from './example';
import { componentOf } from '../build/frameworks';
import { frameworkTabs } from './tabs';
import { t } from '../i18n';
import { code, esc, h2, p, rich } from './html';

export function componentPage(c: ComponentDoc, api: Api) {
    const index = COMPONENTS.indexOf(c);
    const [prev, next] = [COMPONENTS[index - 1], COMPONENTS[index + 1]];
    const elements = c.tags.map((tag) => api.components[tag]).filter(Boolean);
    const functions = (c.functions ?? []).map((name) => api.functions[name]).filter(Boolean);
    const types = (c.types ?? []).filter((name) => api.types[name]);

    // «Teclado: …» del comentario del componente
    const keyboard = elements[0]?.doc.replace(/\s+/g, ' ').match(/Teclado: (.+?\.)(?= [A-ZÁÉÍÓÚ]|$)/)?.[1].replace(/^./, (letter) => letter.toUpperCase());

    return `<header class="head">
            <h1>${esc(c.name)}</h1>
            <p class="chips">${c.tags.map((tag) => `<a href="#${tag}"><code>&lt;${tag}&gt;</code></a>`).join(' ')}</p>
            <p class="lead">${rich(c.description)}</p>
            ${c.requires ? `<div class="alert alert-info alert-subtle"><div class="alert-text">${rich(c.requires.text)}</div></div>${code('js', c.requires.code, 'main.js')}` : ''}
        </header>
        ${h2('Ejemplos')}
        ${c.examples.map((example, i) => exampleBlock(example, `${c.slug}-${i}`, api)).join('')}
        ${(c.notes ?? []).map(p).join('')}
        ${keyboard ? h2('Teclado') + p(keyboard) : ''}
        ${h2('Importar')}
        ${frameworkTabs([
            { id: 'html', label: 'HTML', content: code('js', `import 'fastle-ui/${elements[0]?.module ?? c.slug}'; // solo este\nimport 'fastle-ui';${' '.repeat(Math.max(0, (elements[0]?.module ?? c.slug).length + 1))} // o todos`) },
            { id: 'css', label: 'CSS', content: code('js', `import 'fastle-ui/fastle.css'; // sin JavaScript${c.slug === 'icon' ? `\nimport 'fastle-ui/icons.css';` : ''}`) },
            ...['React', 'Vue', 'Angular', 'Svelte'].map((label) => ({ id: label.toLowerCase(), label, content: code('js', `import { ${c.tags.map(componentOf).join(', ')} } from 'fastle-ui/${label.toLowerCase()}';`) })),
        ])}
        ${h2('API')}
        ${elements.map((element, i) => componentApi(element, api, i > 0)).join('')}
        ${functions.length ? h2('Funciones') + functions.map((f) => functionDoc(f, api)).join('') : ''}
        ${types.length ? `${h2('Tipos')}<p class="chips">${types.map((name) => `<a href="/docs/tipos/#${name}"><code>${name}</code></a>`).join(' ')}</p>` : ''}
        <nav class="pager" aria-label="${t('Siguiente y anterior')}">
            ${prev ? `<a href="/docs/componentes/${prev.slug}/">← ${prev.name}</a>` : '<span></span>'}
            ${next ? `<a href="/docs/componentes/${next.slug}/">${next.name} →</a>` : '<span></span>'}
        </nav>`;
}


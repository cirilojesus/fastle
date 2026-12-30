import { COMPONENTS } from '../content';
import { HOME_EXAMPLES, TWO_WAYS } from '../content/home';
import { GUIDE_EXAMPLES } from '../content';
import type { Api } from './api';
import { exampleBlock, live } from './example';
import { code } from './html';
import { componentIndex } from './lists';

const demo = (id: keyof typeof HOME_EXAMPLES) => live(HOME_EXAMPLES[id], id);

export const home = (api: Api) => `
<section class="hero">
    <div class="hero-text">
        <h1>Componentes para cualquier web</h1>
        <p class="lead">${COMPONENTS.length} componentes para React, Vue, Angular, Svelte o HTML. Úsalos como etiqueta o solo con sus clases CSS.</p>
        <p class="hero-actions"><a class="btn btn-lg" href="/docs/">Empezar</a><a class="btn btn-lg btn-outline" href="/docs/componentes/">Ver los componentes</a></p>
        ${code('bash', 'npm i fastle-ui', 'Terminal')}
    </div>
    <div class="ways">
        <fieldset class="ways-tabs">
            <legend>Escribirlo como</legend>
            <label><input type="radio" name="way" value="tag" checked>Etiqueta</label>
            <label><input type="radio" name="way" value="class">Clase</label>
        </fieldset>
        <div class="ways-tag">${code('html', TWO_WAYS.tag)}<div class="ways-result">${TWO_WAYS.tag}</div></div>
        <div class="ways-class">${code('html', TWO_WAYS.class)}<div class="ways-result">${TWO_WAYS.class}</div></div>
    </div>
</section>

<section class="wide">
    <h2>Pruébalos</h2>
    <p class="lead">Ordena la tabla, elige unas fechas o envía el formulario vacío.</p>
    <div class="bento">
        <div class="bento-item bento-wide">${demo('home-pedidos')}</div>
        <div class="bento-item">${demo('home-alta')}</div>
        <div class="bento-item">${demo('home-pago')}</div>
        <div class="bento-item bento-wide">${demo('home-ventas')}</div>
    </div>
</section>

<section class="wide split">
    <div>
        <h2>Con tus colores</h2>
        <p class="lead">Cambia un color y cambia toda la web. Pruébalo aquí.</p>
        <p><a href="/docs/tema/">Tema y modo oscuro</a></p>
    </div>
    ${demo('home-colores')}
</section>

<section class="wide split">
    <div>
        <h2>En tu framework</h2>
        <p class="lead">Cada ejemplo de la documentación trae su código en React, Vue, Angular y Svelte.</p>
        <p><a href="/docs/instalacion/">Cómo instalarlo</a></p>
    </div>
    ${exampleBlock({ ...GUIDE_EXAMPLES['guia-frameworks'], description: undefined }, 'guia-frameworks', api, false)}
</section>

<section class="wide">
    <h2>Todos los componentes</h2>
    ${componentIndex()}
</section>`;

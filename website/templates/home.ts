import { COMPONENTS } from '../content';
import { HOME_EXAMPLES, TWO_WAYS } from '../content/home';
import { GUIDE_EXAMPLES } from '../content';
import { t, tCode } from '../i18n';
import type { Api } from './api';
import { exampleBlock, live } from './example';
import { code } from './html';
import { componentIndex } from './lists';

const demo = (id: keyof typeof HOME_EXAMPLES) => live(HOME_EXAMPLES[id], id);

export const home = (api: Api) => `
<section class="hero">
    <div class="hero-text">
        <h1>${t('Componentes para cualquier web')}</h1>
        <p class="lead">${t('{{n}} componentes para React, Vue, Angular, Svelte o HTML. Úsalos como etiqueta o solo con sus clases CSS.', { n: COMPONENTS.length })}</p>
        <p class="hero-actions"><a class="btn btn-lg" href="/docs/">${t('Empezar')}</a><a class="btn btn-lg btn-outline" href="/docs/componentes/">${t('Ver los componentes')}</a></p>
        ${code('bash', 'npm i fastle-ui', 'Terminal')}
    </div>
    <div class="ways">
        <fieldset class="ways-tabs">
            <legend>${t('Escribirlo como')}</legend>
            <label><input type="radio" name="way" value="tag" checked>${t('Etiqueta')}</label>
            <label><input type="radio" name="way" value="class">${t('Clase')}</label>
        </fieldset>
        <div class="ways-tag">${code('html', TWO_WAYS.tag)}<div class="ways-result">${tCode(TWO_WAYS.tag)}</div></div>
        <div class="ways-class">${code('html', TWO_WAYS.class)}<div class="ways-result">${tCode(TWO_WAYS.class)}</div></div>
    </div>
</section>

<section class="wide">
    <h2>${t('Pruébalos')}</h2>
    <p class="lead">${t('Ordena la tabla, elige unas fechas o envía el formulario vacío.')}</p>
    <div class="bento">
        <div class="bento-item bento-wide">${demo('home-pedidos')}</div>
        <div class="bento-item">${demo('home-alta')}</div>
        <div class="bento-item">${demo('home-pago')}</div>
        <div class="bento-item bento-wide">${demo('home-ventas')}</div>
    </div>
</section>

<section class="wide split">
    <div>
        <h2>${t('Con tus colores')}</h2>
        <p class="lead">${t('Cambia un color y cambia toda la web. Pruébalo aquí.')}</p>
        <p><a href="/docs/tema/">${t('Tema y modo oscuro')}</a></p>
    </div>
    ${demo('home-colores')}
</section>

<section class="wide split">
    <div>
        <h2>${t('En tu framework')}</h2>
        <p class="lead">${t('Cada ejemplo de la documentación trae su código en React, Vue, Angular y Svelte.')}</p>
        <p><a href="/docs/instalacion/">${t('Cómo instalarlo')}</a></p>
    </div>
    ${exampleBlock({ ...GUIDE_EXAMPLES['guia-frameworks'], description: undefined }, 'guia-frameworks', api, false)}
</section>

<section class="wide">
    <h2>${t('Todos los componentes')}</h2>
    ${componentIndex()}
</section>`;

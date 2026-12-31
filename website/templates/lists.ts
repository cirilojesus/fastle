import { byCategory } from '../content';
import { live } from './example';
import { t } from '../i18n';
import { esc, rich, slugify } from './html';

/** Todos los componentes por categoría, con enlaces */
export const componentIndex = () => byCategory().map((category) => `<section class="index">
    <div><h2 id="${slugify(t(category.id))}"><a href="#${slugify(t(category.id))}">${t(category.id)}</a></h2><p>${rich(category.description)}</p></div>
    <ul>${category.items.map((c) => `<li><a href="/docs/componentes/${c.slug}/"><b>${esc(c.name)}</b><span>${rich(c.summary)}</span></a></li>`).join('')}</ul>
</section>`).join('');

/** Todos los componentes funcionando */
export const gallery = () => `<div class="wide">
    <header class="head"><h1>${t('Galería')}</h1><p class="lead">${t('Todos los componentes en una página. Toca el nombre de uno para ver su código.')}</p></header>
    ${byCategory().map((category) => `<h2 id="${slugify(t(category.id))}">${t(category.id)}</h2>
        <div class="gallery">${category.items.map((c) => {
            const i = c.gallery ?? 0;
            return `<article class="gallery-item">
                <h3><a href="/docs/componentes/${c.slug}/">${esc(c.name)}</a></h3>
                ${live(c.examples[i], `${c.slug}-${i}`)}
            </article>`;
        }).join('')}</div>`).join('')}
</div>`;

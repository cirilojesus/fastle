import { t } from '../i18n';
import { TYPES } from '../client/comments-api';

const states = [['new', 'Nuevos'], ['read', 'Leídos'], ['all', 'Todos']];

/** El panel de comentarios. Lo pone en marcha client/admin.ts */
export const adminPage = () => `<div class="wide admin">
    <form id="login" class="login" hidden>
        <h1>${t('Panel de Fastle')}</h1>
        <p>${t('Entra para ver los comentarios de la web.')}</p>
        <fs-input name="email" type="email" label="${t('Correo')}" icon="mail" autocomplete="username" required></fs-input>
        <fs-input name="password" type="password" label="${t('Contraseña')}" icon="lock" autocomplete="current-password" required></fs-input>
        <fs-alert id="login-error" color-scheme="danger" variant="subtle" hidden></fs-alert>
        <fs-button type="submit" block>${t('Entrar')}</fs-button>
    </form>
    <section id="panel" hidden>
        <header class="admin-head">
            <h1>${t('Comentarios')}</h1>
            <fs-button id="reload" size="sm" variant="outline">${t('Actualizar')}</fs-button>
            <fs-button id="leave" size="sm" variant="ghost">${t('Salir')}</fs-button>
        </header>
        <form id="filters" class="admin-filters">
            <fieldset class="segments" aria-label="${t('Estado')}">${states.map(([id, text], i) => `<label><input type="radio" name="status" value="${id}"${i ? '' : ' checked'}>${t(text)} <span data-count="${id}">0</span></label>`).join('')}</fieldset>
            <fs-input name="search" placeholder="${t('Buscar en los comentarios')}" aria-label="${t('Buscar')}" icon="search"></fs-input>
            <fs-select name="type" value="all" aria-label="${t('Tipo')}">
                <fs-option value="all">${t('Todos los tipos')}</fs-option>
                ${Object.entries(TYPES).map(([id, [text]]) => `<fs-option value="${id}">${t(text)}</fs-option>`).join('')}
            </fs-select>
        </form>
        <fs-table id="table" page-size="20" empty-text="${t('No hay comentarios aquí.')}"></fs-table>
    </section>
</div>
<script type="module" src="/client/admin.ts"></script>`;

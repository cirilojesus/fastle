import { TYPES } from '../client/comments-api';

const states = [['new', 'Nuevos'], ['read', 'Leídos'], ['all', 'Todos']];

/** El panel de comentarios. Lo pone en marcha client/admin.ts */
export const adminPage = () => `<div class="wide admin">
    <form id="login" class="login" hidden>
        <h1>Panel de Fastle</h1>
        <p>Entra para ver los comentarios de la web.</p>
        <fs-input name="email" type="email" label="Correo" icon="mail" autocomplete="username" required></fs-input>
        <fs-input name="password" type="password" label="Contraseña" icon="lock" autocomplete="current-password" required></fs-input>
        <fs-alert id="login-error" color-scheme="danger" variant="subtle" hidden></fs-alert>
        <fs-button type="submit" block>Entrar</fs-button>
    </form>
    <section id="panel" hidden>
        <header class="admin-head">
            <h1>Comentarios</h1>
            <fs-button id="reload" size="sm" variant="outline">Actualizar</fs-button>
            <fs-button id="leave" size="sm" variant="ghost">Salir</fs-button>
        </header>
        <form id="filters" class="admin-filters">
            <fieldset class="segments" aria-label="Estado">${states.map(([id, text], i) => `<label><input type="radio" name="status" value="${id}"${i ? '' : ' checked'}>${text} <span data-count="${id}">0</span></label>`).join('')}</fieldset>
            <fs-input name="search" placeholder="Buscar en los comentarios" aria-label="Buscar" icon="search"></fs-input>
            <fs-select name="type" value="all" aria-label="Tipo">
                <fs-option value="all">Todos los tipos</fs-option>
                ${Object.entries(TYPES).map(([id, text]) => `<fs-option value="${id}">${text}</fs-option>`).join('')}
            </fs-select>
        </form>
        <fs-table id="table" page-size="20" empty-text="No hay comentarios aquí."></fs-table>
    </section>
</div>
<script type="module" src="/client/admin.ts"></script>`;

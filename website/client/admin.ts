// El panel de comentarios (/admin/): solo entra la cuenta de admin y solo enseña los de esta web
import 'fastle-ui/input';
import 'fastle-ui/select';
import 'fastle-ui/table';
import type { FsTable } from 'fastle-ui/table';
import { showToast } from 'fastle-ui/toast';
import { deleteComment, errorText, isSignedIn, listComments, markRead, signIn, signOut, typeName, type SavedComment } from './comments-api';
import { pageLang, say } from './lang';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const login = $<HTMLFormElement>('login');
const panel = $('panel');
const table = $<FsTable>('table');
const filters = $<HTMLFormElement>('filters');
const COLORS: Record<string, string> = { idea: 'primary', error: 'danger', duda: 'warning', otro: 'secondary' };

let comments: SavedComment[] = [];

login.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(login);
    const button = login.querySelector('fs-button')!;
    if (button.hasAttribute('loading')) return;
    button.setAttribute('loading', '');
    $('login-error').hidden = true;
    try {
        await signIn(String(data.get('email')).trim(), String(data.get('password')));
        login.reset();
        await enter();
    } catch (error) {
        showLogin(errorText(error));
    }
    button.removeAttribute('loading');
});
$('leave').addEventListener('click', () => { signOut(); comments = []; showLogin(); });
$('reload').addEventListener('click', () => void enter().catch(fail));
filters.addEventListener('submit', (event) => event.preventDefault());
// Al salir del buscador llega un change que no cambia nada: repintar ahí se comería el clic que se está dando en la tabla
for (const name of ['input', 'change']) filters.addEventListener(name, (event) => {
    if (name === 'change' && (event.target as Element).matches('fs-input')) return;
    table.page = 0;
    paint();
});

function showLogin(message = '') {
    panel.hidden = true;
    login.hidden = false;
    $('login-error').textContent = message;
    $('login-error').hidden = !message;
}
const fail = (error: unknown) => showToast(errorText(error), { variant: 'danger' });

async function enter() {
    comments = await listComments();
    login.hidden = true;
    panel.hidden = false;
    paint();
}

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function paint() {
    const data = new FormData(filters);
    const [status, type, search] = ['status', 'type', 'search'].map((name) => String(data.get(name) ?? ''));
    const found = comments.filter((c) => (type === 'all' || c.type === type) && plain(`${c.text} ${c.contact} ${c.page}`).includes(plain(search.trim())));
    const groups: Record<string, SavedComment[]> = { new: found.filter((c) => !c.read), read: found.filter((c) => c.read), all: found };
    for (const [id, { length }] of Object.entries(groups)) filters.querySelector(`[data-count="${id}"]`)!.textContent = String(length);
    table.data = groups[status];
}

/** Un elemento con texto: lo que escribe la gente nunca entra como HTML */
function element(tag: string, text: string, attributes: Record<string, string>) {
    const node = document.createElement(tag);
    node.textContent = text;
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
}

function actions(comment: SavedComment) {
    const box = element('div', '', { class: 'admin-actions' });
    const add = (icon: string, label: string, scheme: string, action: () => Promise<void>) => {
        const button = element('fs-button', '', { icon, 'aria-label': label, title: label, variant: 'ghost', 'color-scheme': scheme });
        button.addEventListener('click', async () => {
            button.setAttribute('loading', '');
            try { await action(); paint(); } catch (error) { button.removeAttribute('loading'); fail(error); }
        });
        box.append(button);
    };
    add(comment.read ? 'mail' : 'check', comment.read ? say('Marcar como nuevo', 'Mark as new') : say('Marcar como leído', 'Mark as read'), 'primary', async () => {
        await markRead(comment.id, !comment.read);
        comment.read = !comment.read;
    });
    add('trash', say('Borrar', 'Delete'), 'danger', async () => {
        if (!confirm(say('¿Borrar este comentario? No se puede deshacer.', 'Delete this comment? This cannot be undone.'))) return;
        await deleteComment(comment.id);
        comments = comments.filter((c) => c !== comment);
    });
    return box;
}

table.columns = [
    { key: 'date', title: say('Fecha', 'Date'), width: 150, sortable: true, format: (date: Date) => date.toLocaleString(pageLang(), { dateStyle: 'medium', timeStyle: 'short' }) },
    { key: 'type', title: say('Tipo', 'Type'), width: 90, sortable: true, render: (c: SavedComment) => element('fs-badge', typeName(c.type), { variant: COLORS[c.type] ?? 'secondary' }) },
    { key: 'text', title: say('Comentario', 'Comment'), flex: 3, minWidth: 260, render: (c: SavedComment) => element('span', c.text, { class: 'admin-text' }) },
    { key: 'contact', title: say('Correo', 'Email'), flex: 1, minWidth: 170, render: (c: SavedComment) => (c.contact ? element('a', c.contact, { href: `mailto:${encodeURIComponent(c.contact)}` }) : '—') },
    { key: 'page', title: say('Página', 'Page'), flex: 1, minWidth: 130 },
    { key: 'actions', title: say('Acciones', 'Actions'), width: 110, align: 'right', render: actions },
];

// Con la sesión guardada se entra directamente
try {
    if (await isSignedIn()) await enter();
    else showLogin();
} catch (error) {
    showLogin(errorText(error));
}

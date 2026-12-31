// La ventana para enviar un comentario. La abre el botón flotante
import 'fastle-ui/input';
import type { FsModal } from 'fastle-ui/modal';
import { showToast } from 'fastle-ui/toast';
import { errorText, sendComment, typeName, TYPES } from './comments-api';
import { home, say } from './lang';

let modal: FsModal | undefined;

export function openComments() {
    if (!modal) {
        document.body.insertAdjacentHTML('beforeend', `<fs-modal id="comments" heading="${say('Envía un comentario', 'Send a comment')}" size="sm">
            <form class="comments">
                <fieldset class="choices"><legend>${say('Tipo', 'Type')}</legend>${Object.keys(TYPES).map((id, i) => `<label><input type="radio" name="type" value="${id}"${i ? '' : ' checked'}>${typeName(id)}</label>`).join('')}</fieldset>
                <fs-input name="text" label="${say('Comentario', 'Comment')}" multiline rows="5" required minlength="5" maxlength="2000"></fs-input>
                <fs-input name="contact" type="email" label="${say('Correo (opcional)', 'Email (optional)')}" maxlength="120" helper="${say('Solo para responderte.', 'Only to reply to you.')}"></fs-input>
                <fs-alert color-scheme="danger" variant="subtle" hidden></fs-alert>
                <fs-button type="submit">${say('Enviar', 'Send')}</fs-button>
                <small>${say('Guardamos lo que envíes para leerlo y responderte.', 'We keep what you send so we can read it and reply.')} <a href="${home()}${say('privacidad', 'privacy')}/" target="_blank">${say('Privacidad', 'Privacy')}</a></small>
            </form>
        </fs-modal>`);
        modal = document.getElementById('comments') as FsModal;
        const form = modal.querySelector('form')!;
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            void submit(form);
        });
    }
    modal.show();
}

async function submit(form: HTMLFormElement) {
    const button = form.querySelector('fs-button')!;
    const alert = form.querySelector<HTMLElement>('fs-alert')!;
    if (button.hasAttribute('loading')) return;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    alert.hidden = true;
    button.setAttribute('loading', '');
    try {
        await sendComment({ type: value('type'), text: value('text'), contact: value('contact') });
        form.reset();
        modal!.close();
        showToast(say('Comentario enviado. ¡Gracias!', 'Comment sent. Thank you!'), { variant: 'success' });
    } catch (error) {
        // Lo escrito no se pierde: se puede volver a enviar
        alert.textContent = errorText(error);
        alert.hidden = false;
    }
    button.removeAttribute('loading');
}

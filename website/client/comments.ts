// La ventana para enviar un comentario. La abre el botón flotante
import 'fastle-ui/input';
import type { FsModal } from 'fastle-ui/modal';
import { showToast } from 'fastle-ui/toast';
import { errorText, sendComment, TYPES } from './comments-api';

let modal: FsModal | undefined;

export function openComments() {
    if (!modal) {
        document.body.insertAdjacentHTML('beforeend', `<fs-modal id="comments" heading="Envía un comentario" size="sm">
            <form class="comments">
                <fieldset class="choices"><legend>Tipo</legend>${Object.entries(TYPES).map(([id, name], i) => `<label><input type="radio" name="type" value="${id}"${i ? '' : ' checked'}>${name}</label>`).join('')}</fieldset>
                <fs-input name="text" label="Comentario" multiline rows="5" required minlength="5" maxlength="2000"></fs-input>
                <fs-input name="contact" type="email" label="Correo (opcional)" maxlength="120" helper="Solo para responderte."></fs-input>
                <fs-alert color-scheme="danger" variant="subtle" hidden></fs-alert>
                <fs-button type="submit">Enviar</fs-button>
                <small>Guardamos lo que envíes para leerlo y responderte. <a href="/privacidad/" target="_blank">Privacidad</a></small>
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
        showToast('Comentario enviado. ¡Gracias!', { variant: 'success' });
    } catch (error) {
        // Lo escrito no se pierde: se puede volver a enviar
        alert.textContent = errorText(error);
        alert.hidden = false;
    }
    button.removeAttribute('loading');
}

import { t } from '../i18n';
import { h2, list, p } from './html';

/** Qué se guarda al enviar un comentario */
export const privacyPage = () => `<div class="wide privacy">
    <header class="head"><h1>${t('Privacidad')}</h1><p class="lead">${t('Esta web solo guarda lo que nos envías en un comentario.')}</p></header>
    ${h2('Qué guardamos')}
    ${list(['El tipo de comentario y el texto que escribes.', 'Tu correo, solo si lo pones.', 'La página desde la que lo envías y la fecha.'])}
    ${h2('Para qué')}
    ${p('Para mejorar Fastle y, si dejas tu correo, para responderte. No lo usamos para publicidad ni se lo damos a nadie más.')}
    ${h2('Dónde')}
    ${p('En Firebase, un servicio de Google, con la base de datos en Estados Unidos. Solo lo lee quien administra esta web. Como cualquier servidor, Google puede registrar tu dirección IP.')}
    ${h2('En tu navegador')}
    ${p('Guardamos tus preferencias, como el tema claro u oscuro, y la hora de tu último comentario. No hay cookies de publicidad ni de seguimiento.')}
    ${h2('Cómo borrarlo')}
    ${p('Envía otro comentario con el mismo correo pidiendo que lo borremos.')}
</div>`;

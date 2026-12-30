import { createSubscriber } from 'svelte/reactivity';
import { onLangChange, onRead } from '../../i18n';

/** {t('home.title')}: se actualiza al cambiar el idioma. También vale importarla de 'fastle-ui' */
export { getLang, initTranslate, setLang, setLanguages, t } from '../../i18n';

onRead(createSubscriber((update) => onLangChange(update)));

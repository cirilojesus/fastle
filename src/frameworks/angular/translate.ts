import { signal } from '@angular/core';
import { langVersion, onLangChange, onRead } from '../../i18n';

/** Ponla en tu clase, t = t, y úsala en la plantilla: {{ t('home.title') }}. Se actualiza al cambiar el idioma, también con OnPush */
export { getLang, initTranslate, setLang, setLanguages, t } from '../../i18n';

const version = signal(langVersion());
onLangChange(() => version.set(langVersion()));
onRead(() => { version(); });

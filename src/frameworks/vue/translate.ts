import { getCurrentInstance, nextTick, ref, type Ref } from 'vue';
import { langVersion, onLangChange, onRead } from '../../i18n';

/** t('home.title') en la plantilla: se vuelve a pintar al cambiar el idioma. También vale importarla de 'fastle-ui' */
export { getLang, initTranslate, setLang, setLanguages, t } from '../../i18n';

const version = ref(langVersion());
onLangChange(() => { version.value = langVersion(); });
const joining = new WeakMap<object, Ref<number>>();

onRead(() => {
    void version.value;
    const instance = getCurrentInstance();
    // El HTML viene del servidor: primero su mismo texto y, en cuanto se une, el del idioma elegido
    if (typeof document === 'undefined' || !instance || instance.isMounted || !instance.vnode.el) return false;
    let again = joining.get(instance);
    if (!again) {
        const mark = again = ref(0);
        joining.set(instance, mark);
        void nextTick(() => { mark.value++; });
    }
    void again.value;
    return true;
});

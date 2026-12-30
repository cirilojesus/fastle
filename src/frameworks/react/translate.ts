'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { defaultLang, getLang as now, langVersion, onLangChange, setLang, t, tDefault } from '../../i18n';

export { initTranslate, setLang, setLanguages } from '../../i18n';

/** Mientras se une al HTML del servidor, el mismo texto que escribió él */
const fromServer = () => -1;

/**
 * Los textos de tu página. React solo vuelve a pintar un componente si usa un hook: por eso t sale de aquí y no de un import.
 * @example const { t, getLang, setLang } = useTranslate();  <h1>{t('home.title')}</h1>
 */
export function useTranslate() {
    const version = useSyncExternalStore(onLangChange, langVersion, fromServer);
    // t es otra función en cada idioma: así también se enteran memo, useMemo y useEffect
    return useMemo(() => {
        const text = version < 0 ? tDefault : t;
        return { t: ((...all) => text(...all)) as typeof t, getLang: () => (version < 0 ? defaultLang() : now()), setLang };
    }, [version]);
}

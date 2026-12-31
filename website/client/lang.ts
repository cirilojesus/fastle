/** El idioma de esta página. Va en data-lang porque el ejemplo de Idiomas cambia <html lang> */
export const pageLang = (): 'en' | 'es' => ((document.documentElement.dataset.lang ?? document.documentElement.lang) === 'es' ? 'es' : 'en');
/** Un texto de la propia web: say('Copiado', 'Copied') */
export const say = (es: string, en: string): string => (pageLang() === 'es' ? es : en);
/** Dónde está cada cosa en este idioma */
export const home = (): string => (pageLang() === 'es' ? '/es/' : '/');

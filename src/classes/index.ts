// fastle.js: el script opcional para usar Fastle solo con clases. Da vida a lo que el CSS no puede hacer:
//   <link rel="stylesheet" href="fastle.css">
//   <script src="fastle.js" defer></script>
// Se pone en marcha solo, también con el HTML que se añada después. scripts/generate.mjs lo compila: fastle.js y,
// en la carpeta fastle/, las partes que se cargan solas cuando hacen falta (parts.ts)
import { hideAlert, showAlert } from '../alert';
import { closeAllModals, closeModal, createModal, isModalOpen, openModal, showModal } from '../modal';
import { hideSpinner, isSpinnerVisible, showSpinner, withSpinner } from '../spinner';
import { getTheme, isDark, setColors, setTheme, toggleTheme } from '../theme';
import { getLang, initTranslate, isRtl, onLangChange, setLang, setLanguages, t, translate } from '../i18n';
import { showToast } from '../toast';
import { BREAKPOINTS, getBreakpoint, isBreakpoint, mediaQuery, onBreakpointChange } from '../utils/breakpoints';
import { formatColor, parseColor, readableColor, withAlpha } from '../utils/color';
import { ago, watermarkImage } from '../utils/extras';
import { autoUpdate, position } from '../utils/floating';
import { isAlpha, isAlphanumeric, isEmail, isInteger, isNumber, isPhone, isUrl, setValidationMessages, validateValue } from '../utils/form-rules';
import { compareValues } from '../utils/helpers';
import { getIconDefaults, iconHtml, iconSvg, loadIcon, refreshIcons, setIconDefaults } from '../utils/icons';
import { run as loading } from './buttons';
import { scan, start } from './core';
import { escape, load } from './data';
import { load as part } from './parts';
import type { openImageEditor as OpenEditor } from '../image-editor';
import type { openImageViewer as OpenViewer } from '../image-viewer';
import { setErrors } from './fields';
import './files';
import './layers';
import './motion';
import './mount';

const openImageEditor: typeof OpenEditor = (...args) => part('editor').then((module) => module.openImageEditor(...args));
/** Como el de la librería, pero element llega cuando se ha descargado el visor */
const openImageViewer = (...args: Parameters<typeof OpenViewer>) => {
    const viewer = part('viewer').then((module) => module.openImageViewer(...args));
    return { close: () => { void viewer.then((handle) => handle.close()); }, element: viewer.then((handle) => handle.element), result: viewer.then((handle) => handle.result) };
};

const api = {
    showAlert, hideAlert, showToast, showSpinner, hideSpinner, withSpinner, isSpinnerVisible,
    showModal, createModal, openModal, closeModal, closeAllModals, isModalOpen, openImageViewer, openImageEditor,
    getTheme, setTheme, toggleTheme, isDark, setColors,
    getLang, initTranslate, setLang, setLanguages, onLangChange, isRtl, t, translate,
    BREAKPOINTS, getBreakpoint, isBreakpoint, mediaQuery, onBreakpointChange,
    setIconDefaults, getIconDefaults, refreshIcons, iconSvg, iconHtml, loadIcon,
    formatColor, parseColor, readableColor, withAlpha,
    validateValue, setValidationMessages, isEmail, isNumber, isInteger, isUrl, isPhone, isAlpha, isAlphanumeric,
    position, autoUpdate, compareValues, ago, watermarkImage,
    loading, setErrors, load, escape, scan,
};

if (typeof document !== 'undefined') {
    // Con la librería entera en la página, las suyas mandan
    Object.assign(window, { fastle: { ...api, ...window.fastle } });
    start();
}

// Registra todos los componentes y exporta sus funciones. Añade aquí los nuevos.
import './utils/utilities';
export { FastleElement, applyScheme, css, define, focusRing, tr } from './utils/base';
export { createComponentSheet, createSheet } from './utils/styles';
export { schemeCss } from './utils/scheme';
export { getTheme, isDark, setColors, setTheme, toggleTheme } from './theme';
export type { ColorScheme, ThemeMode } from './theme';
export { getLang, initTranslate, isRtl, onLangChange, setLang, setLanguages, t, translate } from './i18n';
export type { Languages, Texts } from './i18n';
export { setIconDefaults, getIconDefaults, refreshIcons, iconSvg, iconHtml, loadIcon } from './utils/icons';
export type { YiRenderOptions } from './utils/icons';
export { BREAKPOINTS, mediaQuery, getBreakpoint, isBreakpoint, onBreakpointChange, watchBreakpoints } from './utils/breakpoints';
export type { Breakpoint } from './utils/breakpoints';
export { position, autoUpdate } from './utils/floating';
export type { Placement, PositionOptions } from './utils/floating';

// Básicos
export { FsButton } from './button';
export { FsSpinner, showSpinner, hideSpinner, isSpinnerVisible, withSpinner } from './spinner';
export type { SpinnerOverlayOptions, SpinnerHandle } from './spinner';
export { FsBadge } from './badge';
export { FsCard } from './card';
export { FsLabel } from './label';
export { FsIcon } from './icon';

export { FsAvatar, FsAvatarGroup, initials } from './avatar';

// Formularios
export { FsInput } from './input';
export { FsCheckbox } from './checkbox';
export { FsSwitch } from './switch';
export { FsSelect, FsOption } from './select';
export type { SelectOption } from './select';
export { FsRadio, FsRadioGroup } from './radio';
export { FsSlider } from './slider';
export type { SliderValue, SliderMark } from './slider';
export { FsSearchInput } from './search-input';
export type { SearchItem } from './search-input';
export { FsColorPicker } from './color-picker';
export { formatColor, parseColor, readableColor, withAlpha } from './utils/color';
export type { ColorFormat, Rgba } from './utils/color';
export { FsFileUpload } from './file-upload';
export type { RejectedFile } from './file-upload';
export { FsDatePicker } from './date-picker';
export type { DateDetails, DatePickerKind, DateRange, DisabledDates } from './date-picker';
export {
    FsForm, FORM_RULES, RULE_NAMES, MESSAGES, validateValue, parseRules, ruleMessage, setValidationMessages,
    isEmail, isNumber, isInteger, isUrl, isPhone, isAlpha, isAlphanumeric,
} from './form';
export type { FsSubmitDetail, FsInvalidDetail, InputValidation, RuleName, FormFile } from './form';

// Botones de confirmar
export { FsHoldButton } from './hold-button';
export type { CompleteDetail } from './hold-button';
export { FsSlideButton } from './slide-button';

// Capas
export { FsModal, showModal, createModal, openModal, closeModal, isModalOpen, closeAllModals } from './modal';
export type { CreateModalOptions, ModalAction, ModalOptions, ModalHandle, ModalContext, ModalContent, ModalAnimation } from './modal';
export { FsToast, showToast } from './toast';
export type { ToastOptions } from './toast';
export { FsAlert, showAlert, hideAlert } from './alert';
export type { AlertOptions } from './alert';
export { FsMenu, FsMenuItem, FsMenuDivider, FsMenuGroup } from './menu';
export type { MenuItemData, MenuEntry, MenuRenderItemInfo, MenuPlacement, MenuDir } from './menu';
export { FsTooltip } from './tooltip';

// Disposición y movimiento
export { FsTab, FsTabs } from './tabs';
export { FsTree, FsTreeItem } from './tree';
export type { TreeItem } from './tree';
export { ago, watermarkImage } from './utils/extras';
export type { WatermarkOptions } from './utils/extras';
export { FsCollapse } from './collapse';
export { FsAccordion, FsAccordionItem } from './accordion';
export { FsCarousel } from './carousel';
export { FsStagger, STAGGER_PRESETS } from './stagger';
export type { StaggerPreset, StaggerOrder, StaggerAnimatedStyles, StaggerAnimValues } from './stagger';
export { FsSkeleton } from './skeleton';
export type { SkeletonItem } from './skeleton';
export { FsProgress } from './progress';
export { FsBreadcrumbs, FsBreadcrumbItem } from './breadcrumbs';
export type { BreadcrumbItem, BreadcrumbOption, BreadcrumbsVariant } from './breadcrumbs';
export { FsReadMore } from './read-more';

// Datos
export { FsTable, compareValues } from './table';
export type { TableColumn, TableColumnGroup, TableSort, TableAlign, TableStyle } from './table';
export { FsFilter, FsFilterChips, filterData, cleanFilters, filterCount } from './filter';
export type { FilterField, FilterFieldType, FilterOption, FilterValues } from './filter';
export { FsAsyncList, ListStore } from './async-list';
export type { ListStatus, ListFetchArgs, ListFetchResult, ListState, ListStoreOptions, Renderable } from './async-list';
export { FsChart } from './chart';
export type {
    ChartType, ChartSelection, PieSelection, ChartReferenceLine, ChartZoomRange, ChartContent,
    ChartColor, ChartCurve, ChartDatum, ChartSeries, PieDatum,
} from './chart';

// Contenido y multimedia
export { FsImageViewer, openImageViewer } from './image-viewer';
export type { ImageViewerItem, ImageViewerIndicator, ImageViewerOptions } from './image-viewer';
export {
    FsImageEditor, openImageEditor, IMAGE_EDITOR_TOOLS, IMAGE_EDITOR_FONTS, IMAGE_EDITOR_ADJUSTMENTS, IMAGE_EDITOR_FILTERS,
} from './image-editor';
export type { ImageEditorResult, ImageEditorOptions, ImageEditorTool, ImageEditorFilter, ImageEditorAdjust } from './image-editor';
export { FsPdfViewer, openPDFViewer, registerPdfJs } from './pdf-viewer';
export type { PDFSource, PDFViewerError, PDFViewerOptions } from './pdf-viewer';
export { FsRichTextEditor, sanitizeHtml, DEFAULT_TOOLBAR } from './rich-text-editor';
export type {
    RichEditorState, RichToolbarAction, RichToolbarCustom, RichMention, RichMentions, RichCommandApi, RichCustomCommand,
} from './rich-text-editor';

// Todo lo de arriba, también desde el HTML y sin importar nada: <button onclick="fastle.setLang('en')">
import * as library from './index';
// Sin quitar lo que haya puesto fastle.js
if (typeof window !== 'undefined') window.fastle = { ...window.fastle, ...library };

import type { FsButton } from './button';
import type { FsSpinner } from './spinner';
import type { FsBadge } from './badge';
import type { FsCard } from './card';
import type { FsLabel } from './label';
import type { FsIcon } from './icon';
import type { FsInput } from './input';
import type { FsCheckbox } from './checkbox';
import type { FsSwitch } from './switch';
import type { FsSelect, FsOption } from './select';
import type { FsRadio, FsRadioGroup } from './radio';
import type { FsSlider } from './slider';
import type { FsSearchInput } from './search-input';
import type { FsDatePicker } from './date-picker';
import type { FsForm } from './form';
import type { FsHoldButton } from './hold-button';
import type { FsSlideButton } from './slide-button';
import type { FsModal } from './modal';
import type { FsAlert } from './alert';
import type { FsToast } from './toast';
import type { FsMenu, FsMenuItem, FsMenuDivider, FsMenuGroup } from './menu';
import type { FsTooltip } from './tooltip';
import type { FsAvatar, FsAvatarGroup } from './avatar';
import type { FsColorPicker } from './color-picker';
import type { FsFileUpload } from './file-upload';
import type { FsTab, FsTabs } from './tabs';
import type { FsTree, FsTreeItem } from './tree';
import type { FsCollapse } from './collapse';
import type { FsAccordion, FsAccordionItem } from './accordion';
import type { FsCarousel } from './carousel';
import type { FsStagger } from './stagger';
import type { FsSkeleton } from './skeleton';
import type { FsProgress } from './progress';
import type { FsBreadcrumbs, FsBreadcrumbItem } from './breadcrumbs';
import type { FsReadMore } from './read-more';
import type { FsTable } from './table';
import type { FsFilter, FsFilterChips } from './filter';
import type { FsAsyncList } from './async-list';
import type { FsChart } from './chart';
import type { FsImageViewer } from './image-viewer';
import type { FsImageEditor } from './image-editor';
import type { FsPdfViewer } from './pdf-viewer';
import type { FsRichTextEditor } from './rich-text-editor';

declare global {
    interface Window {
        fastle: typeof library;
    }
    interface HTMLElementTagNameMap {
        'fs-button': FsButton;
        'fs-spinner': FsSpinner;
        'fs-badge': FsBadge;
        'fs-card': FsCard;
        'fs-label': FsLabel;
        'fs-icon': FsIcon;
        'fs-input': FsInput;
        'fs-checkbox': FsCheckbox;
        'fs-switch': FsSwitch;
        'fs-select': FsSelect;
        'fs-option': FsOption;
        'fs-radio': FsRadio;
        'fs-radio-group': FsRadioGroup;
        'fs-slider': FsSlider;
        'fs-search-input': FsSearchInput;
        'fs-date-picker': FsDatePicker;
        'fs-form': FsForm;
        'fs-hold-button': FsHoldButton;
        'fs-slide-button': FsSlideButton;
        'fs-modal': FsModal;
        'fs-alert': FsAlert;
        'fs-toast': FsToast;
        'fs-menu': FsMenu;
        'fs-menu-item': FsMenuItem;
        'fs-menu-divider': FsMenuDivider;
        'fs-menu-group': FsMenuGroup;
        'fs-tooltip': FsTooltip;
        'fs-avatar': FsAvatar;
        'fs-avatar-group': FsAvatarGroup;
        'fs-color-picker': FsColorPicker;
        'fs-file-upload': FsFileUpload;
        'fs-tab': FsTab;
        'fs-tabs': FsTabs;
        'fs-tree': FsTree;
        'fs-tree-item': FsTreeItem;
        'fs-collapse': FsCollapse;
        'fs-accordion': FsAccordion;
        'fs-accordion-item': FsAccordionItem;
        'fs-carousel': FsCarousel;
        'fs-stagger': FsStagger;
        'fs-skeleton': FsSkeleton;
        'fs-progress': FsProgress;
        'fs-breadcrumbs': FsBreadcrumbs;
        'fs-breadcrumb-item': FsBreadcrumbItem;
        'fs-read-more': FsReadMore;
        'fs-table': FsTable;
        'fs-filter': FsFilter;
        'fs-filter-chips': FsFilterChips;
        'fs-async-list': FsAsyncList;
        'fs-chart': FsChart;
        'fs-image-viewer': FsImageViewer;
        'fs-image-editor': FsImageEditor;
        'fs-pdf-viewer': FsPdfViewer;
        'fs-rich-text-editor': FsRichTextEditor;
    }
}

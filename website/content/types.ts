/** Un ejemplo escrito solo con clases. note: cómo funciona con CSS; script: qué añade fastle.js; js: el código propio del ejemplo */
export type ClassVersion = string | { html: string; js?: string; note?: string; script?: string };

export type Example = {
    title: string;
    description?: string;
    /** El HTML del ejemplo: se ve funcionando y como código */
    html: string;
    /** Su JavaScript. Los import de 'fastle-ui' funcionan y `document` busca solo dentro del ejemplo */
    js?: string;
    /** row (por defecto): en fila; stack: uno debajo de otro, a todo el ancho */
    layout?: 'row' | 'stack';
    /** Alto mínimo (px), para lo que se abre hacia abajo */
    minHeight?: number;
    /** La pestaña CSS. La pone content/index.ts desde content/classes.ts */
    css?: Exclude<ClassVersion, string>;
    /** El código de un framework escrito a mano, cuando el traducido no enseña lo mejor de él */
    frameworks?: Partial<Record<'react' | 'vue' | 'angular' | 'svelte', string>>;
};

export type Category =
    | 'Botones'
    | 'Formularios'
    | 'Avisos y carga'
    | 'Capas'
    | 'Disposición y movimiento'
    | 'Datos'
    | 'Contenido y multimedia';

export const CATEGORIES: { id: Category; description: string }[] = [
    { id: 'Botones', description: 'El de siempre, y los de mantener o deslizar para confirmar.' },
    { id: 'Formularios', description: 'Campos, fechas, archivos y validación.' },
    { id: 'Avisos y carga', description: 'Mensajes, estados e indicadores de carga.' },
    { id: 'Capas', description: 'Lo que se abre encima de la página.' },
    { id: 'Disposición y movimiento', description: 'Tarjetas, pestañas, desplegables y carruseles.' },
    { id: 'Datos', description: 'Tablas, listas, filtros y gráficos.' },
    { id: 'Contenido y multimedia', description: 'Iconos, fotos, PDF y editor de texto.' },
];

export type ComponentDoc = {
    /** La etiqueta sin el prefijo: fs-date-picker → date-picker. También es el nombre de su archivo en la web */
    slug: string;
    name: string;
    category: Category;
    /** Las etiquetas que se documentan en la página (la principal primero: fs-select, fs-option) */
    tags: string[];
    /** Una línea (tarjetas, buscador y metadescripción) */
    summary: string;
    description: string;
    examples: Example[];
    /** Funciones relacionadas (openModal, showAlert…) */
    functions?: string[];
    /** Tipos que usan sus propiedades (TableColumn…) */
    types?: string[];
    /** Dependencia opcional y cómo registrarla */
    requires?: { text: string; code: string };
    notes?: string[];
    /** El ejemplo que se enseña en la galería (por defecto el primero) */
    gallery?: number;
};

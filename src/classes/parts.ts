// Las partes que más pesan de fastle.js. Cada una se descarga la primera vez que la página la usa.
// En el archivo compilado son los de la carpeta fastle/, al lado de fastle.js (ver scripts/generate.mjs)
const PARTS = {
    chart: () => import('../chart'),
    date: () => import('../date-picker'),
    text: () => import('../rich-text-editor'),
    viewer: () => import('../image-viewer'),
    editor: () => import('../image-editor'),
    color: () => import('../color-picker'),
};
export type Part = keyof typeof PARTS;

export const load = <P extends Part>(part: P) => PARTS[part]() as ReturnType<(typeof PARTS)[P]>;

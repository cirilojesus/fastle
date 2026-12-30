// Lo que comparten fs-file-upload y la versión con clases
import { say } from '../i18n';
import { formatBytes, ruleMessage, validateValue } from './form-rules';
import { iconSvg } from './icons';

/** Lo que se comprueba de cada archivo */
export interface UploadLimits { accept?: string | null; maxSize?: number; maxFiles?: number }
/** Un archivo que no se ha aceptado y por qué */
export interface RejectedFile { file: File; reason: 'type' | 'size' | 'count'; message: string }

/** Separa los que valen de los que no (al soltarlos, el navegador no mira accept) */
export function checkFiles(files: File[], had: number, { accept, maxSize, maxFiles }: UploadLimits): { good: File[]; bad: RejectedFile[] } {
    const good: File[] = [], bad: RejectedFile[] = [];
    const fileTypes = accept?.split(',').map((x) => x.trim()).filter((x) => x && x !== '*/*');
    for (const file of files) {
        const type = fileTypes?.length ? validateValue([file], { fileTypes }) : '', size = maxSize ? validateValue([file], { maxFileSize: maxSize }) : '';
        if (type) bad.push({ file, reason: 'type', message: type });
        else if (size) bad.push({ file, reason: 'size', message: size });
        else if (maxFiles && had + good.length >= maxFiles) bad.push({ file, reason: 'count', message: ruleMessage('maxItems', { max: maxFiles }) });
        else good.push(file);
    }
    return { good, bad };
}

const links = new WeakMap<File, string>();
/** La fila de un archivo: miniatura si es una imagen, nombre, tamaño y el botón de quitarlo */
export function fileRow(file: File): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'upload-item';
    li.innerHTML = `${file.type.startsWith('image/') ? '<img class="upload-thumb" alt="">' : `<span class="upload-thumb">${iconSvg('file', 18)}</span>`}`
        + `<span class="upload-info"><span class="upload-name"></span><span class="upload-size"></span></span><button type="button" class="upload-remove">${iconSvg('x', 16)}</button>`;
    const img = li.querySelector('img');
    if (img) { if (!links.has(file)) links.set(file, URL.createObjectURL(file)); img.src = links.get(file)!; }
    li.querySelector('.upload-name')!.textContent = file.name;
    li.querySelector('.upload-size')!.textContent = formatBytes(file.size);
    say(li.querySelector('button')!, 'aria-label', 'Quitar {{name}}', 'Remove {{name}}', { name: file.name });
    return li;
}
/** Suelta la memoria de su miniatura */
export function forgetFile(file: File) { const link = links.get(file); if (link) { URL.revokeObjectURL(link); links.delete(file); } }

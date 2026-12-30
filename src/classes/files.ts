// Subir archivos y árboles con clases
import { arrowKey } from '../i18n';
import { checkFiles, fileRow, forgetFile } from '../utils/files';
import { parseBytes } from '../utils/form-rules';
import { changed, each, emit, move, plain } from './core';

/* <div class="upload" data-max-size="5MB" data-max-files="5"><div class="upload-box"><input type="file" multiple>…</div></div>
   La lista se crea sola. Con multiple, cada vez que se elige se añade a lo que había */
each('.upload:has(input[type="file"])', (box) => {
    const input = box.querySelector<HTMLInputElement>('input[type="file"]')!, zone = input.closest<HTMLElement>('.upload-box')!;
    const list = box.querySelector<HTMLElement>('.upload-list') ?? zone.insertAdjacentElement('afterend', Object.assign(document.createElement('ul'), { className: 'upload-list' })) as HTMLElement;
    const note = box.querySelector<HTMLElement>('.upload-msg') ?? box.appendChild(Object.assign(document.createElement('div'), { className: 'upload-msg' }));
    note.ariaLive = 'polite';
    const help = note.textContent;
    let files: File[] = [];
    const paint = (error = '') => {
        list.replaceChildren(...files.map(fileRow));
        note.textContent = error || help;
        box.classList.toggle('upload-error', !!error);
    };
    /** Lo elegido se guarda en el propio <input>: el formulario lo envía sin hacer nada */
    const store = () => { const data = new DataTransfer(); for (const file of files) data.items.add(file); input.files = data.files; };
    let own = false;
    input.addEventListener('change', (event) => {
        if (own) return;
        const { maxSize = '', maxFiles } = box.dataset, size = parseBytes(maxSize);
        // Un clic en Cancelar vacía el <input>, pero no la lista
        const { good, bad } = checkFiles([...input.files ?? []].filter((file) => !files.includes(file)), input.multiple ? files.length : 0,
            { accept: input.accept, maxSize: size > 0 ? size : undefined, maxFiles: input.multiple ? Number(maxFiles) || undefined : undefined });
        files = input.multiple ? [...files, ...good] : good.length ? good : files;
        store();
        paint(bad.length ? `${bad[0].file.name}: ${bad[0].message}` : '');
        if (bad.length) { emit(box, 'reject', { files: bad }); if (!good.length) event.stopImmediatePropagation(); }
    }, true);
    list.addEventListener('click', ({ target }) => {
        const row = (target as Element).closest('.upload-remove')?.closest('li');
        if (!row) return;
        const [gone] = files.splice([...list.children].indexOf(row), 1);
        forgetFile(gone);
        store();
        paint();
        own = true;
        changed(input);
        own = false;
        input.focus();
    });
    for (const type of ['dragenter', 'dragover']) zone.addEventListener(type, () => zone.classList.add('upload-over'));
    for (const type of ['dragleave', 'drop']) zone.addEventListener(type, () => zone.classList.remove('upload-over'));
    input.form?.addEventListener('reset', () => { files.forEach(forgetFile); files = []; paint(); });
});

/* <ul class="tree">: flechas del teclado, y las casillas marcan lo de dentro */
each('.tree', (tree) => {
    const rows = () => [...tree.querySelectorAll<HTMLElement>('summary, li > a, li > button, li > label')].filter((row) => row.checkVisibility?.() ?? row.offsetParent);
    let typed = '', timer = 0;
    tree.addEventListener('keydown', (event) => {
        const row = (event.target as Element).closest<HTMLElement>('summary, li > a, li > button, li > label');
        if (!row || event.ctrlKey || event.metaKey || event.altKey) return;
        const key = arrowKey(event, tree), details = row.matches('summary') ? row.parentElement as HTMLDetailsElement : null, list = rows();
        let next = move(list, row, key);
        if (key === 'ArrowRight' && details) { if (details.open) next = list[list.indexOf(row) + 1]; else details.open = true; }
        else if (key === 'ArrowLeft') { if (details?.open) details.open = false; else next = row.closest('ul')?.closest('details')?.querySelector('summary') ?? undefined; }
        else if (!next) {
            if (key.length !== 1 || key === ' ') return;
            clearTimeout(timer);
            timer = window.setTimeout(() => { typed = ''; }, 500);
            typed += plain(key);
            next = list.find((each) => plain(each.textContent!).startsWith(typed));
        }
        event.preventDefault();
        (next?.querySelector<HTMLElement>(':scope > input') ?? next)?.focus();
    });
    const boxes = (root: Element) => [...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    /** Cada carpeta, según lo que tenga dentro */
    const sync = () => {
        for (const details of [...tree.querySelectorAll('details')].reverse()) {
            const own = details.querySelector<HTMLInputElement>(':scope > summary input[type="checkbox"]'), inside = boxes(details).filter((box) => box !== own);
            if (!own || !inside.length) continue;
            own.checked = inside.every((box) => box.checked);
            own.indeterminate = !own.checked && inside.some((box) => box.checked || box.indeterminate);
        }
    };
    tree.addEventListener('change', ({ target }) => {
        const box = target as HTMLInputElement, details = box.closest('summary')?.parentElement;
        if (box.type !== 'checkbox') return;
        if (details) for (const other of boxes(details)) if (!other.disabled) other.checked = box.checked;
        sync();
    }, true);
    sync();
});

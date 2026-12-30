import { tr } from './i18n';
import { applyScheme, css, define, focusRing, setAttr, uid } from './utils/base';
import { setLabel } from './utils/form-field';
import { checkFiles, fileRow, forgetFile, type RejectedFile, type UploadLimits } from './utils/files';
import { formatBytes, parseBytes } from './utils/form-rules';
import { iconSvg } from './utils/icons';
import { schemeCss } from './utils/scheme';
import { createComponentSheet } from './utils/styles';
import { FormControl } from './utils/form-control';

const uploadSheet = createComponentSheet(css`
:host{display:block}
.upload{display:flex;flex-direction:column;gap:8px;min-width:0}
${schemeCss('upload')}
.upload-label{font-size:14px;font-weight:500;line-height:1.3;color:var(--fs-text)}
.upload-label:empty,.upload-msg:empty{display:none}
.upload-label .field-req{color:var(--fs-danger-100);margin-inline-start:2px}
/* La caja: el <input type="file"> la cubre entera, así que soltar archivos encima funciona siempre */
.upload-box{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:132px;padding:16px;text-align:center;border:1.5px dashed var(--fs-field-border,var(--fs-silver-100));
  border-radius:var(--fs-radius);background:var(--fs-field-bg,var(--fs-surface));color:var(--fs-text-muted);font-size:13px;transition:border-color var(--fs-duration),background-color var(--fs-duration),box-shadow var(--fs-duration)}
.upload-box > input[type="file"]{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;font-size:0}
.upload-box > input[type="file"]::file-selector-button{cursor:pointer}
.upload-box:hover{border-color:var(--c-100)}
.upload-box:has(> input:focus-visible){border-color:var(--c-100);${focusRing}}
.upload-box.upload-over{border-color:var(--c-100);background:var(--c-50)}
.upload-box :is(svg,.yi){color:var(--c-100);font-size:28px}
.upload-box b{color:var(--fs-text);font-size:14px;font-weight:600}
.upload-box:has(> input:disabled){opacity:.55}
.upload-box > input:disabled{cursor:not-allowed}
/* small: una fila */
.upload-small .upload-box{flex-direction:row;justify-content:flex-start;min-height:44px;padding:8px 12px;text-align:start;flex-wrap:wrap}
.upload-small .upload-box :is(svg,.yi){width:20px;height:20px;font-size:20px}
.upload-error .upload-box{border-color:var(--fs-danger-100)}
.upload-msg{font-size:12px;color:var(--fs-text-muted)}
.upload-error > .upload-msg{color:var(--fs-danger-100)}
.upload-list{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}
.upload-list:empty{display:none}
.upload-item{position:relative;display:flex;align-items:center;gap:10px;padding:8px;border:1px solid var(--fs-border);border-radius:var(--fs-radius);background:var(--fs-surface);font-size:13px;color:var(--fs-text);overflow:hidden}
.upload-thumb{flex:none;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:calc(var(--fs-radius) - 2px);background:var(--fs-surface-50);color:var(--fs-text-muted);object-fit:cover}
.upload-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.upload-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.upload-size{font-size:12px;color:var(--fs-text-muted)}
.upload-item.upload-failed .upload-size{color:var(--fs-danger-100)}
.upload-remove{appearance:none;border:0;margin:0;padding:0;background:none;flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:6px;color:var(--fs-text-muted);cursor:pointer;outline:none}
.upload-remove:hover{background:var(--fs-hover,var(--fs-surface-50));color:var(--fs-text)}
.upload-remove:focus-visible{${focusRing}}
.upload-bar{position:absolute;bottom:0;inset-inline-start:0;height:3px;width:calc(var(--p,0) * 100%);background:var(--c-100);transition:width var(--fs-duration)}
`);

export type { RejectedFile };

const KINDS: Record<string, () => string> = { 'image/*': () => tr('imágenes', 'images'), 'video/*': () => tr('vídeos', 'videos'), 'audio/*': () => tr('audios', 'audio') };

type State = { progress?: number; error?: string; stop?: AbortController };

/**
 * Subir archivos: se eligen, se arrastran encima o se pegan. Enseña la lista con miniaturas y se envía con el formulario.
 * Con la propiedad upload, los sube al momento con su barra de progreso.
 * @attr label, helper, error, name, required, disabled
 * @attr accept - tipos permitidos: "image/*,.pdf" (también se miran al soltarlos)
 * @attr multiple - varios archivos
 * @attr max-files - cuántos como mucho
 * @attr max-size - tamaño máximo de cada uno: "5MB", "500KB"
 * @attr small - en una fila
 * @attr text - el texto de la caja
 * @attr color-scheme - primary (por defecto), success…
 * @slot - contenido propio para la caja
 * @csspart base, label, box, list, message
 * @csspart icon - los iconos: _icon="color: red, size: 20, weight: bold"
 * @fires change - al añadir o quitar. detail: { files }
 * @fires reject - los que no valen. detail: { files: [{ file, reason, message }] } (reason: type, size o count)
 * @fires uploaded - con upload: uno ha terminado. detail: { file, result }
 * @fires upload-error - con upload: uno ha fallado. detail: { file, error }
 * @example <fs-file-upload label="Fotos" name="fotos" accept="image/*" multiple max-files="5" max-size="5MB"></fs-file-upload>
 */
export class FsFileUpload extends FormControl {
    static delegatesFocus = true;
    static upgradeProps = ['files', 'upload', 'disabled'];
    static observedAttributes = ['label', 'helper', 'error', 'name', 'required', 'disabled', 'accept', 'multiple', 'max-files', 'max-size', 'small', 'text', 'color-scheme'];
    static sheets = [uploadSheet];
    static parts = ['base', 'label', 'box', 'list', 'message', 'icon'];
    static root = 'upload';
    static variants = { small: true, error: true };
    private base!: HTMLDivElement;
    private box!: HTMLDivElement;
    private input!: HTMLInputElement;
    private list!: HTMLUListElement;
    private msg!: HTMLDivElement;
    private _files: File[] = [];
    private states = new Map<File, State>();
    private note = '';
    private touched = false;

    /** Sube un archivo. Avisa del avance con progress(0…1); signal se activa si se quita antes de terminar */
    upload: ((file: File, options: { progress: (part: number) => void; signal: AbortSignal }) => Promise<unknown>) | null = null;

    protected render() {
        const id = uid('fs-upload');
        const base = document.createElement('div');
        base.className = 'upload';
        base.setAttribute('part', 'base');
        base.innerHTML = `<label class="upload-label" part="label" for="${id}"></label>`
            + `<div class="upload-box" part="box"><slot>${iconSvg('upload', 28)}<b></b><span class="upload-hint"></span></slot><input type="file" id="${id}" aria-describedby="${id}-msg"></div>`
            + `<ul class="upload-list" part="list"></ul><div class="upload-msg" part="message" id="${id}-msg" aria-live="polite"></div>`;
        this.shadowRoot!.append(base);
        this.base = base;
        this.box = base.querySelector('.upload-box')!;
        this.input = base.querySelector('input')!;
        this.list = base.querySelector('.upload-list')!;
        this.msg = base.querySelector('.upload-msg')!;
        this.input.addEventListener('change', (e) => { e.stopPropagation(); this.add([...this.input.files ?? []]); this.input.value = ''; });
        const over = (on: boolean) => (e: DragEvent) => {
            if (this.isDisabled || !e.dataTransfer?.types.includes('Files')) return;
            e.preventDefault();
            this.box.classList.toggle('upload-over', on);
        };
        this.box.addEventListener('dragenter', over(true));
        this.box.addEventListener('dragover', over(true));
        this.box.addEventListener('dragleave', over(false));
        this.box.addEventListener('drop', (e) => { over(false)(e); if (!this.isDisabled) this.add([...e.dataTransfer?.files ?? []]); });
        this.addEventListener('paste', (e) => { const files = [...e.clipboardData?.files ?? []]; if (files.length && !this.isDisabled) { e.preventDefault(); this.add(files); } });
        this.list.addEventListener('click', (e) => {
            const row = (e.target as Element).closest('.upload-remove')?.closest('li');
            if (row) { this.removeFile(this._files[[...this.list.children].indexOf(row)]); this.input.focus(); }
        });
        this.addEventListener('invalid', () => { this.touched = true; this.update(); });
    }

    /** Los archivos elegidos */
    get files(): File[] { return [...this._files]; }
    set files(v: File[] | FileList | null) {
        this.ensureRendered();
        const next = [...v ?? []];
        for (const file of this._files) if (!next.includes(file)) this.drop(file);
        this._files = next;
        this.update();
    }
    /** Como files (para los formularios de los frameworks) */
    get value(): File[] { return this.files; }
    set value(v: File[] | FileList | null) { this.files = v; }
    /** Hay alguno subiéndose */
    get uploading() { return [...this.states.values()].some(({ stop }) => stop); }

    private get limits(): UploadLimits {
        const size = parseBytes(this.getAttribute('max-size') ?? '');
        return { accept: this.getAttribute('accept'), maxSize: size > 0 ? size : undefined, maxFiles: this.flag('multiple') ? Number(this.getAttribute('max-files')) || undefined : undefined };
    }

    /** Añade archivos como si los eligiera el usuario */
    add(files: File[]) {
        if (!files.length) return;
        const multiple = this.flag('multiple');
        const { good, bad } = checkFiles(multiple ? files : files.slice(0, 1), multiple ? this._files.length : 0, this.limits);
        this.note = bad.length ? `${bad[0].file.name}: ${bad[0].message}${bad.length > 1 ? ` (+${bad.length - 1})` : ''}` : '';
        if (good.length) {
            if (!multiple) this._files.forEach((file) => this.drop(file));
            this._files = multiple ? [...this._files, ...good] : good;
        }
        this.update();
        if (bad.length) this.emit('reject', { files: bad });
        if (good.length) { this.emit('change', { files: this.files }); for (const file of good) void this.send(file); }
    }

    /** Quita un archivo (y para su subida) */
    removeFile(file: File) {
        if (!this._files.includes(file)) return;
        this.drop(file);
        this._files = this._files.filter((other) => other !== file);
        this.note = '';
        this.update();
        this.emit('change', { files: this.files });
    }
    private drop(file: File) { this.states.get(file)?.stop?.abort(); this.states.delete(file); forgetFile(file); }

    private async send(file: File) {
        if (!this.upload) return;
        const stop = new AbortController(), state: State = { progress: 0, stop };
        this.states.set(file, state);
        this.update();
        try {
            const result = await this.upload(file, { signal: stop.signal, progress: (part) => { state.progress = Math.min(1, Math.max(0, part)); this.paintStates(); } });
            state.progress = 1;
            state.stop = undefined;
            if (!stop.signal.aborted) this.emit('uploaded', { file, result });
        } catch (error) {
            state.stop = undefined;
            if (stop.signal.aborted) return;
            state.error = error instanceof Error && error.message ? error.message : tr('No se pudo subir', 'Upload failed');
            this.emit('upload-error', { file, error });
        }
        this.update();
    }

    protected update() {
        const { maxSize, maxFiles, accept } = this.limits, required = this.flag('required'), text = this.getAttribute('text');
        applyScheme(this.base, this.getAttribute('color-scheme'), null);
        setLabel(this.base.querySelector('label')!, this.getAttribute('label') ?? '', required);
        setAttr(this.input, 'aria-label', this.getAttribute('label') ? null : this.getAttribute('aria-label') ?? tr('Elegir archivos', 'Choose files'));
        setAttr(this.input, 'accept', accept);
        this.input.multiple = this.flag('multiple');
        this.input.disabled = this.isDisabled;
        this.base.querySelector('b')!.textContent = text ?? (this.input.multiple ? tr('Arrastra tus archivos o elígelos', 'Drag your files here or choose them') : tr('Arrastra un archivo o elígelo', 'Drag a file here or choose it'));
        this.base.querySelector('.upload-hint')!.textContent = [accept?.split(',').map((x) => KINDS[x.trim()]?.() ?? x.trim().replace(/^\.|^\w+\//, '')).join(', '),
            maxSize && tr('máx. {{size}}', 'max {{size}}', { size: formatBytes(maxSize) }), maxFiles && tr('hasta {{n}} archivos', 'up to {{n}} files', { n: maxFiles })].filter(Boolean).join(' · ');

        const rows = [...this.list.children] as (HTMLLIElement & { file?: File })[];
        const next = this._files.map((file) => rows.find((row) => row.file === file) ?? Object.assign(fileRow(file), { file }));
        this.list.replaceChildren(...next);
        for (const button of this.list.querySelectorAll('button')) button.disabled = this.isDisabled;
        this.paintStates();

        const missing = required && !this._files.length, error = this.getAttribute('error'), failed = [...this.states.values()].some((state) => state.error);
        const say = missing ? tr('Elige un archivo', 'Choose a file') : this.uploading ? tr('Espera a que termine la subida', 'Wait for the upload to finish') : failed ? tr('Algún archivo no se ha subido', 'Some files were not uploaded') : '';
        if (error !== null) this.internals?.setValidity({ customError: true }, error || ' ', this.input);
        else this.internals?.setValidity(missing ? { valueMissing: true } : say ? { customError: true } : {}, say, this.input);
        const shown = error ?? (this.note || (this.touched && say) || '');
        this.base.classList.toggle('upload-error', !!shown || error !== null);
        this.msg.textContent = shown || (this.getAttribute('helper') ?? '');
        const data = new FormData();
        for (const file of this._files) data.append(this.name, file);
        this.internals?.setFormValue(this.name && this._files.length ? data : null);
    }

    private paintStates() {
        this._files.forEach((file, i) => {
            const row = this.list.children[i] as HTMLElement | undefined, state = this.states.get(file);
            if (!row) return;
            let bar = row.querySelector<HTMLElement>('.upload-bar');
            if (state?.stop && !bar) { bar = document.createElement('span'); bar.className = 'upload-bar'; bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', file.name); row.append(bar); }
            if (!state?.stop) { bar?.remove(); bar = null; }
            bar?.style.setProperty('--p', String(state!.progress));
            bar?.setAttribute('aria-valuenow', String(Math.round((state!.progress ?? 0) * 100)));
            row.classList.toggle('upload-failed', !!state?.error);
            row.querySelector('.upload-size')!.textContent = state?.error ?? (state?.stop ? `${formatBytes(file.size)} · ${Math.round((state.progress ?? 0) * 100)}%` : formatBytes(file.size));
        });
    }

    disconnectedCallback() { for (const file of this._files) forgetFile(file); }
    formResetCallback() { this.touched = false; this.note = ''; this.files = []; }
}

define('fs-file-upload', FsFileUpload);

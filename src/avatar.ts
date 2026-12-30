import { FastleElement, applyScheme, css, define } from './utils/base';
import { iconSvg } from './utils/icons';
import { schemeCss } from './utils/scheme';
import { createComponentSheet } from './utils/styles';

const avatarSheet = createComponentSheet(css`
:host{display:inline-flex;vertical-align:middle}
:host(fs-avatar-group){display:inline-flex}
.avatar{--size:40px;position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--size);height:var(--size);border-radius:50%;
  background:color-mix(in srgb,var(--c-100) 16%,var(--fs-surface));color:var(--c-fg);font:600 calc(var(--size) * .38)/1 var(--fs-font);text-transform:uppercase;user-select:none}
.avatar-xs{--size:24px}
.avatar-sm{--size:32px}
.avatar-lg{--size:56px}
.avatar-xl{--size:80px}
.avatar-square{border-radius:calc(var(--size) * .2)}
/* La foto va encima de las iniciales: si no carga, se quedan ellas */
.avatar > img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit}
.avatar svg{width:55%;height:55%}
.avatar > .yi{font-size:calc(var(--size) * .55)}
/* Estado: un punto abajo */
.avatar:is(.avatar-online,.avatar-busy,.avatar-away,.avatar-offline)::after{content:"";position:absolute;inset-inline-end:calc(var(--size) * .02);bottom:calc(var(--size) * .02);z-index:1;
  box-sizing:border-box;width:max(9px,calc(var(--size) * .26));height:max(9px,calc(var(--size) * .26));border:2px solid var(--fs-surface);border-radius:50%;background:var(--dot)}
.avatar-online{--dot:var(--fs-success-100)}
.avatar-busy{--dot:var(--fs-danger-100)}
.avatar-away{--dot:var(--fs-warning-100)}
.avatar-offline{--dot:var(--fs-silver-100)}
${schemeCss('avatar')}
/* Varios juntos, uno encima de otro: <div class="avatar-group">…<span class="avatar avatar-more">+3</span></div> */
.avatar-group{display:inline-flex;align-items:center}
.avatar-group > .avatar{box-shadow:0 0 0 2px var(--fs-surface)}
.avatar-group > .avatar:not(:first-child){margin-inline-start:calc(var(--size) * -.28)}
.avatar-more{--c-100:var(--fs-gray-100);--c-fg:var(--fs-text-muted);text-transform:none;font-size:calc(var(--size) * .34)}
::slotted(fs-avatar:not(:first-child)){margin-inline-start:var(--over)}
.avatar-group:not(:has(slot)){--over:0}
`);

const COLORS = ['primary', 'secondary', 'success', 'info', 'purple', 'orange', 'teal', 'pink'];
/** Un color para cada nombre, siempre el mismo */
const colorOf = (name: string) => COLORS[[...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 9973, 7) % COLORS.length];
const SIZES: Record<string, number> = { xs: 24, sm: 32, md: 40, lg: 56, xl: 80 };

/** "Ana María López" → "AL" */
export function initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    return [words[0], words.length > 1 ? words[words.length - 1] : ''].map((word) => [...word ?? ''][0] ?? '').join('');
}

/**
 * Foto de una persona. Sin foto, o si no carga, salen sus iniciales con un color propio de su nombre; sin nombre, un icono.
 * @attr src - la foto
 * @attr name - el nombre: da las iniciales, el color y el texto para lectores de pantalla
 * @attr size - xs, sm, md (por defecto), lg, xl o un número de px
 * @attr shape - circle (por defecto) o square
 * @attr status - un punto de estado: online, busy, away, offline
 * @attr color-scheme - el color de las iniciales (por defecto sale del nombre)
 * @attr icon - icono cuando no hay foto ni nombre (user por defecto)
 * @csspart base, image, icon
 * @example <fs-avatar name="Ana López" src="/ana.jpg" status="online"></fs-avatar>
 */
export class FsAvatar extends FastleElement {
    static observedAttributes = ['src', 'name', 'size', 'shape', 'status', 'color-scheme', 'icon'];
    static sheets = [avatarSheet];
    static parts = ['base', 'image', 'icon'];
    static root = 'avatar';
    static variants = { size: '', shape: '', status: '' };
    private el!: HTMLSpanElement;
    private text!: HTMLSpanElement;
    private failed = '';

    protected render() {
        this.el = document.createElement('span');
        this.el.className = 'avatar';
        this.el.setAttribute('part', 'base');
        this.el.setAttribute('role', 'img');
        this.text = document.createElement('span');
        this.text.style.display = 'contents';
        this.el.append(this.text);
        this.shadowRoot!.append(this.el);
    }

    protected update() {
        const name = this.getAttribute('name') ?? '', src = this.getAttribute('src'), size = this.getAttribute('size') ?? '';
        const status = this.getAttribute('status');
        applyScheme(this.el, this.getAttribute('color-scheme') ?? (name ? colorOf(name) : 'gray'));
        this.el.style.setProperty('--size', Number(size) > 0 ? `${Number(size)}px` : '');
        this.el.setAttribute('aria-label', [name, status].filter(Boolean).join(', ') || 'Avatar');
        const letters = initials(name), icon = this.getAttribute('icon');
        if (letters && !icon) this.text.textContent = letters; else this.text.innerHTML = iconSvg(icon ?? 'user', 24);
        let img = this.el.querySelector('img');
        if (!src || src === this.failed) { img?.remove(); return; }
        if (!img) {
            img = document.createElement('img');
            img.alt = '';
            img.setAttribute('part', 'image');
            img.addEventListener('error', () => { this.failed = this.getAttribute('src') ?? ''; img!.remove(); });
            this.el.append(img);
        }
        if (img.getAttribute('src') !== src) { this.failed = ''; img.src = src; }
    }
}

/**
 * Varios fs-avatar juntos. Con max, los que sobran se cuentan en un "+3".
 * @attr max - cuántos se ven como mucho
 * @attr size - el tamaño de todos: xs, sm, md, lg, xl o px
 * @slot - los fs-avatar
 * @csspart base, more
 * @example
 * <fs-avatar-group max="3">
 *   <fs-avatar name="Ana López"></fs-avatar>
 *   <fs-avatar name="Luis Gil"></fs-avatar>
 * </fs-avatar-group>
 */
export class FsAvatarGroup extends FastleElement {
    static observedAttributes = ['max', 'size'];
    static sheets = [avatarSheet];
    static parts = ['base', 'more'];
    private el!: HTMLDivElement;
    private more!: HTMLSpanElement;

    protected render() {
        this.el = document.createElement('div');
        this.el.className = 'avatar-group';
        this.el.setAttribute('part', 'base');
        this.el.setAttribute('role', 'group');
        this.el.innerHTML = '<slot></slot><span class="avatar avatar-more" part="more" hidden></span>';
        this.shadowRoot!.append(this.el);
        this.more = this.el.querySelector('.avatar-more')!;
        this.el.querySelector('slot')!.addEventListener('slotchange', () => this.update());
    }

    protected update() {
        const list = Array.from(this.querySelectorAll<HTMLElement>(':scope > fs-avatar')), max = Number(this.getAttribute('max')) || list.length;
        const size = this.getAttribute('size') ?? 'md', px = SIZES[size] ?? (Number(size) || 40);
        this.el.style.setProperty('--over', `${px * -0.28}px`);
        this.more.style.setProperty('--size', `${px}px`);
        list.forEach((avatar, i) => {
            if (this.hasAttribute('size')) avatar.setAttribute('size', size);
            avatar.hidden = i >= max;
            avatar.style.borderRadius = avatar.getAttribute('shape') === 'square' ? `${px * 0.2}px` : '50%';
            avatar.style.boxShadow = '0 0 0 2px var(--fs-surface)';
        });
        const left = list.length - max;
        this.more.style.display = left > 0 ? '' : 'none';
        this.more.hidden = left <= 0;
        this.more.textContent = `+${left}`;
    }
}

define('fs-avatar', FsAvatar);
define('fs-avatar-group', FsAvatarGroup);

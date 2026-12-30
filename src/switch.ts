import { css, define } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { ToggleElement, toggleCss } from './utils/toggle';

const switchSheet = createComponentSheet(toggleCss('switch') + css`
/* <label class="switch switch-success">
       <input type="checkbox" role="switch">
       <span class="switch-track"><span class="switch-thumb"></span></span>
       Texto
   </label> */
.switch{--h:24px;--w:40px}
.switch-sm{--h:20px;--w:34px}
.switch-lg{--h:28px;--w:48px}
.switch-xl{--h:32px;--w:54px}
.switch-track:dir(rtl){--way:-1}
.switch-track{display:block;width:var(--w);height:var(--h);flex:none;position:relative;border-radius:var(--fs-radius-full);
  background:var(--fs-track-bg,var(--fs-silver-100));transition:background-color var(--fs-duration)}
.switch-thumb{position:absolute;top:2px;inset-inline-start:2px;width:calc(var(--h) - 4px);height:calc(var(--h) - 4px);border-radius:50%;
  background:var(--fs-white-100);box-shadow:0 1px 3px #00000033;transition:transform var(--fs-duration),width var(--fs-duration)}
.switch input:checked + .switch-track{background:var(--c-100)}
.switch input:checked + .switch-track .switch-thumb{transform:translateX(calc((var(--w) - var(--h)) * var(--way,1)))}
.switch:active input:not(:disabled) + .switch-track .switch-thumb{width:calc(var(--h) + 2px)}
.switch:active input:checked:not(:disabled) + .switch-track .switch-thumb{transform:translateX(calc((var(--w) - var(--h) - 6px) * var(--way,1)))}
@media (prefers-reduced-motion:reduce){.switch-track,.switch-thumb{transition:none}}
`);

/**
 * Interruptor de encendido / apagado. Se comporta como fs-checkbox (mismo `checked`, `name`, `value` y eventos),
 * y los lectores de pantalla lo anuncian como interruptor.
 * @attr checked, disabled, required, name, value
 * @attr color-scheme - primary (por defecto) o cualquier color del tema
 * @attr size - sm, md (por defecto), lg, xl
 * @attr label-position - start: el texto antes del interruptor
 * @slot - el texto
 * @csspart base, control, thumb, text
 * @fires change
 * @example <fs-switch name="avisos" checked>Recibir avisos</fs-switch>
 */
export class FsSwitch extends ToggleElement {
    static sheets = [switchSheet];
    static root = 'switch';
    static parts = [...ToggleElement.parts, 'track', 'thumb'];

    protected controlHtml() {
        return '<span class="switch-track" part="track control"><span class="switch-thumb" part="thumb"></span></span>';
    }

    protected render() {
        super.render();
        this.native.setAttribute('role', 'switch');
    }

    protected update() {
        super.update();
        this.native.setAttribute('aria-checked', String(this.checked));
    }
}

define('fs-switch', FsSwitch);

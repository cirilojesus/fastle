import { css, define } from './utils/base';
import { createComponentSheet } from './utils/styles';
import { ToggleElement, toggleCss } from './utils/toggle';

const checkboxSheet = createComponentSheet(toggleCss('checkbox') + css`
/* <label class="checkbox"><input type="checkbox"><span class="checkbox-box"></span> Texto</label> */
.checkbox{--s:22px}
.checkbox-sm{--s:18px}
.checkbox-lg{--s:26px}
.checkbox-xl{--s:30px}
.checkbox-box{display:grid;place-items:center;width:var(--s);height:var(--s);flex:none;border:1px solid var(--fs-field-border,var(--fs-silver-100));border-radius:4px;
  background:var(--fs-field-bg,var(--fs-surface));color:var(--c-on);transition:background-color var(--fs-duration),border-color var(--fs-duration)}
.checkbox:hover .checkbox-box{border-color:var(--c-100)}
.checkbox:active .checkbox-box{background:var(--c-50)}
/* La marca, dibujada con dos bordes */
.checkbox-box::after{content:"";width:28%;height:55%;margin-top:-12%;border:solid currentColor;border-width:0 2.5px 2.5px 0;opacity:0;
  transform:rotate(45deg) scale(.6);transition:opacity var(--fs-duration),transform var(--fs-duration)}
.checkbox input:is(:checked,:indeterminate) + .checkbox-box{background:var(--c-100);border-color:var(--c-100)}
.checkbox:active input:is(:checked,:indeterminate) + .checkbox-box{background:var(--c-200);border-color:var(--c-200)}
.checkbox input:checked + .checkbox-box::after{opacity:1;transform:rotate(45deg)}
/* Indeterminada: una raya */
.checkbox input:indeterminate + .checkbox-box::after{opacity:1;width:50%;height:0;margin:0;border-width:0 0 2.5px;transform:none}
@media (prefers-reduced-motion:reduce){.checkbox-box,.checkbox-box::after{transition:none}}
:where(:root) {
    /* checkbox-mixed: con una raya hasta que se marca (indeterminate solo se puede poner con JavaScript) */
    .checkbox-mixed input:not(:checked) + .checkbox-box { background: var(--c-100); border-color: var(--c-100); }
    .checkbox-mixed input:not(:checked) + .checkbox-box::after { opacity: 1; width: 50%; height: 0; margin: 0; border-width: 0 0 2.5px; transform: none; }
}
`);

/**
 * Casilla de verificación. Dentro de un <form> envía `value` ("on" por defecto) con su `name` si está marcada.
 * @attr checked, disabled, required, indeterminate (ni sí ni no: la raya)
 * @attr name, value
 * @attr color-scheme - primary (por defecto) o cualquier color del tema
 * @attr size - sm, md (por defecto), lg, xl
 * @slot - el texto
 * @csspart base, control, text
 * @fires change
 * @example <fs-checkbox name="terminos" required>Acepto los términos</fs-checkbox>
 */
export class FsCheckbox extends ToggleElement {
    static sheets = [checkboxSheet];
    static root = 'checkbox';

    protected controlHtml() { return '<span class="checkbox-box" part="control"></span>'; }
}

define('fs-checkbox', FsCheckbox);

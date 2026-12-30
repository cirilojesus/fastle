import { Directive, ElementRef, effect, inject, type Signal } from '@angular/core';
import { applyProps, type Meta, type Values } from '../apply';
// Para que t se actualice sola, también si se importa de 'fastle-ui'
import './translate';

/** Pasa las entradas de cada componente a su elemento <fs-…> cuando cambian */
@Directive()
export abstract class FastleComponent<Element extends HTMLElement> {
    protected abstract readonly meta: Meta;
    /** El elemento, para llamar a sus métodos: modal().element.show() */
    readonly element: Element = inject<ElementRef<Element>>(ElementRef).nativeElement;

    constructor() {
        effect(() => {
            const values: Values = {};
            for (const name of this.meta.props.concat(this.meta.attrs)) {
                const key = name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
                const value = (this as unknown as Record<string, Signal<unknown> | undefined>)[key]?.();
                if (value !== undefined) values[key] = value;
            }
            applyProps(this.element, this.meta, values);
        });
    }
}

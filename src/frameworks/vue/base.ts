import { cloneVNode, h, type FunctionalComponent, type HTMLAttributes, type Slots, type VNode } from 'vue';
import { applyProps, split, type Meta, type Values } from '../apply';
// Para que t se actualice sola, también si se importa de 'fastle-ui'
import './translate';

/** v-model, además de las propiedades del componente y las de cualquier elemento */
export type VueProps<Own> = Own & Omit<HTMLAttributes, keyof Own> & { modelValue?: unknown; 'onUpdate:modelValue'?: (value: any) => void; [part: `_${string}`]: string | undefined };

/** Un componente de Vue que dibuja <tag>. Su ref es el propio elemento: modal.value.show() */
export function component<Own>(tag: string, meta: Meta, model?: string) {
    const Component: FunctionalComponent<Values> = (_, { attrs, slots }) => {
        const { modelValue, modelModifiers, 'onUpdate:modelValue': update, ...props } = attrs as Values & { modelModifiers?: { lazy?: boolean } };
        const { own, rest } = split(meta, props);
        if (model && 'modelValue' in attrs) {
            own[model] = modelValue;
            const save = (event: Event) => {
                if (event.target === event.currentTarget) (update as ((value: unknown) => void) | undefined)?.((event.target as unknown as Values)[model]);
            };
            own.onChange = [own.onChange, save].flat();
            if (!modelModifiers?.lazy && meta.events.includes('input')) own.onInput = [own.onInput, save].flat();
        }
        const apply = (node: VNode) => applyProps(node.el as HTMLElement, meta, own);
        return h(tag, { ...rest, onVnodeMounted: apply, onVnodeUpdated: apply }, children(slots));
    };
    Component.inheritAttrs = false;
    Component.displayName = tag;
    return Component as unknown as FunctionalComponent<VueProps<Own>>;
}

/** <template #footer> va al slot="footer" del componente */
const children = (slots: Slots) => Object.entries(slots).flatMap(([name, slot]) => {
    const nodes = slot?.() ?? [];
    return name === 'default' ? nodes : nodes.map((node) => cloneVNode(node, { slot: name }));
});

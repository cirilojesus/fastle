<script lang="ts">
    import type { Snippet } from 'svelte';
    import { applyProps, split, type Meta, type Values } from '../apply';
    // Para que t se actualice sola, también si se importa de 'fastle-ui'
    import './translate';

    let { tag, meta, slots, props, children, model, element = $bindable(), value = $bindable() }: {
        tag: string; meta: Meta; slots: string[]; props: Values; children?: Snippet; model?: string; element?: any; value?: unknown;
    } = $props();

    // {#snippet footer()} va al slot="footer" del componente
    const named = $derived(slots.filter((name) => typeof props[name] === 'function'));
    const parts = $derived(split(meta, Object.fromEntries(Object.entries(props).filter(([key]) => !named.includes(key)))));

    $effect(() => {
        for (const mark of element.querySelectorAll(':scope > template[data-slot]')) {
            for (let node = mark.nextElementSibling; node && !node.matches('template[data-slot]'); node = node.nextElementSibling) node.slot = mark.dataset.slot;
        }
    });
    $effect(() => {
        applyProps(element, meta, model && value !== undefined ? { ...parts.own, [model]: value } : parts.own);
    });
    $effect(() => {
        if (!model) return;
        const save = (event: Event) => { if (event.target === element) value = element[model]; };
        element.addEventListener('input', save);
        element.addEventListener('change', save);
        return () => { element.removeEventListener('input', save); element.removeEventListener('change', save); };
    });
</script>

<svelte:element this={tag} bind:this={element} {...parts.rest}>{@render children?.()}{#each named as name (name)}<template data-slot={name}></template>{@render (props[name] as Snippet)()}{/each}</svelte:element>

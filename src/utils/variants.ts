/**
 * Atributo -> cómo se llama su clase:
 *   variant: ''      variant="solid"  ->  badge-solid
 *   padding: 'pad-'  padding="lg"     ->  card-pad-lg
 *   error: true      error="Texto"    ->  field-error (da igual el valor)
 */
export type Variants = Record<string, string | boolean>;

const applied = new WeakMap<Element, string[]>();

/** Convierte los atributos del componente en clases de su elemento principal, sin tocar las demás que tenga */
export function applyVariants(host: Element, element: Element, base: string, variants: Variants) {
    const classes: string[] = [];
    for (const [attribute, prefix] of Object.entries(variants)) {
        const value = host.getAttribute(attribute);
        if (value === null) continue;
        // Un atributo sin valor (dot, static) usa su propio nombre
        const name = prefix === true || !value.trim() ? attribute : prefix + value.trim().replace(/\s+/g, '-');
        classes.push(`${base}-${name}`);
    }
    element.classList.remove(...(applied.get(element) ?? []));
    element.classList.add(...classes);
    applied.set(element, classes);
}

import { BUTTONS } from './buttons';
import { CLASSES, GUIDE_CLASSES } from './classes';
import { DATA } from './data';
import { FORMS } from './forms';
import { GUIDE_EXAMPLES as GUIDE_SOURCES } from './guide-examples';
import { HOME_EXAMPLES } from './home';
import { LAYOUT } from './layout';
import { MEDIA } from './media';
import { FEEDBACK, OVERLAYS } from './overlays';
import { CATEGORIES, type ClassVersion, type ComponentDoc, type Example } from './types';

/** Le pone a cada ejemplo su versión solo con clases (la pestaña CSS). Todos tienen que tenerla */
function withClasses(example: Example, id: string, css?: ClassVersion): Example {
    if (!css) throw new Error(`Falta la versión con clases del ejemplo ${id} en website/content/classes.ts`);
    return { ...example, css: typeof css === 'string' ? { html: css } : css };
}

export const COMPONENTS: ComponentDoc[] = [...BUTTONS, ...FORMS, ...FEEDBACK, ...OVERLAYS, ...LAYOUT, ...DATA, ...MEDIA]
    .map((c) => ({ ...c, examples: c.examples.map((example, i) => withClasses(example, `${c.slug}-${i}`, CLASSES[c.slug]?.[i])) }));

export const GUIDE_EXAMPLES = Object.fromEntries(Object.entries<Example>(GUIDE_SOURCES)
    .map(([id, example]) => [id, withClasses(example, id, id === 'guia-utilidades' ? example.html : GUIDE_CLASSES[id])])) as Record<keyof typeof GUIDE_SOURCES, Example>;

export const byCategory = () => CATEGORIES.map((category) => ({
    ...category,
    items: COMPONENTS.filter((component) => component.category === category.id),
}));

/** La página de una etiqueta: fs-option → /docs/componentes/select/ */
export const pageOfTag = (tag: string) => {
    const component = COMPONENTS.find(({ tags }) => tags.includes(tag));
    return component && `/docs/componentes/${component.slug}/`;
};

/** Todos los ejemplos por id. De aquí salen los módulos con su JavaScript (ver build/plugin.ts) */
export const EXAMPLES: Record<string, Example> = {
    ...Object.fromEntries(COMPONENTS.flatMap(({ slug, examples }) => examples.map((example, i) => [`${slug}-${i}`, example]))),
    ...GUIDE_EXAMPLES,
    ...HOME_EXAMPLES,
};

export { CATEGORIES };
export type { ComponentDoc, Example };

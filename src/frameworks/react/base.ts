'use client';
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, type ForwardRefExoticComponent, type HTMLAttributes, type ReactNode, type RefAttributes } from 'react';
import { applyProps, split, type Meta, type Values } from '../apply';

/** Las propiedades de un componente y las de cualquier elemento (className, style, onClick…) */
export type ReactProps<Element, Own> = Own & Omit<HTMLAttributes<Element>, keyof Own> & { children?: ReactNode; slot?: string; [part: `_${string}`]: string | undefined };

const useBrowserEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/** Un componente de React que dibuja <tag>. Su ref es el propio elemento: ref.current.show() */
export function component<Element extends HTMLElement, Own>(tag: string, meta: Meta) {
    const Component = forwardRef<Element, Values>(({ children, className, ...props }, ref) => {
        const element = useRef<Element>(null);
        const { own, rest } = split(meta, props);
        useImperativeHandle(ref, () => element.current!);
        useBrowserEffect(() => applyProps(element.current!, meta, own));
        return createElement(tag, { ...rest, ...(className ? { class: className } : {}), ref: element }, children as ReactNode);
    });
    Component.displayName = tag;
    return Component as unknown as ForwardRefExoticComponent<ReactProps<Element, Own> & RefAttributes<Element>>;
}

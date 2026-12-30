/// <reference types="vite/client" />
declare module 'virtual:examples' {
    const examples: Record<string, () => Promise<{ default: (document: Document) => Promise<void> }>>;
    export default examples;
}
declare module '*.css';
declare module '*?url' {
    const url: string;
    export default url;
}

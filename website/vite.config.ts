import path from 'node:path';
import { defineConfig } from 'vite';
import { site } from './build/plugin.ts';

const src = path.resolve(import.meta.dirname, '../src');

export default defineConfig({
    root: import.meta.dirname,
    appType: 'mpa',
    plugins: [site(src)],
    // La web usa la librería de ../src: siempre enseña lo que hay en el código
    resolve: {
        alias: [
            { find: /^fastle-ui$/, replacement: `${src}/index.ts` },
            { find: /^fastle-ui\/variables\.css$/, replacement: `${src}/utils/variables.css` },
            { find: /^fastle-ui\/icons\.css$/, replacement: `${src}/icons.css` },
            { find: /^fastle-ui\/(.+)$/, replacement: `${src}/$1.ts` },
        ],
    },
    server: { port: 5181, strictPort: true, open: true, fs: { allow: [path.resolve(import.meta.dirname, '..')] } },
    preview: { port: 5181, strictPort: true },
    build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
});

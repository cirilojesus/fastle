// Compila los componentes de Angular (dist/frameworks/angular/*.ts) a .js y .d.ts, como cualquier librería de Angular.
// En .ts no servirían: ng serve no compila lo que hay en node_modules. El modo «partial» vale para Angular 19 y posteriores.
import fs from 'node:fs';
import path from 'node:path';
import { formatDiagnostics, performCompilation } from '@angular/compiler-cli';
import ts from 'typescript';

export function compileAngular(folder) {
    const files = fs.readdirSync(folder).filter((name) => name.endsWith('.ts')).map((name) => path.join(folder, name));
    const { diagnostics } = performCompilation({
        rootNames: files,
        options: {
            target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
            lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], strict: true, skipLibCheck: true, types: [],
            declaration: true, rootDir: folder, outDir: folder, compilationMode: 'partial',
        },
    });
    if (diagnostics.length) throw new Error(formatDiagnostics(diagnostics.slice(0, 10)));
    for (const file of files) fs.rmSync(file);
}

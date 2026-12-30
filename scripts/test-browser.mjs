// Pruebas en un Chrome de verdad: npm run test:browser (otra ruta: CHROME=/ruta/al/chrome npm run test:browser)
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const chrome = process.env.CHROME
    ?? { darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe' }[process.platform]
    ?? 'google-chrome';
const temp = await mkdtemp(path.join(tmpdir(), 'fastle-'));
const pages = ['form', 'clases'];

await build({
    root, configFile: false, logLevel: 'error', publicDir: false,
    build: { outDir: path.join(temp, 'web'), rollupOptions: { input: pages.map((page) => path.join(root, `tests/browser/${page}.html`)) }, target: 'esnext' },
});
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://x').pathname;
    for (const base of [path.join(temp, 'web'), root]) {
        try {
            const body = await readFile(path.join(base, url));
            response.writeHead(200, { 'content-type': types[path.extname(url)] ?? 'text/plain' }).end(body);
            return;
        } catch { /* en la otra carpeta */ }
    }
    response.writeHead(404).end();
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));

const results = await Promise.all(pages.map(async (page) => {
    const url = `http://127.0.0.1:${server.address().port}/tests/browser/${page}.html`;
    const html = await new Promise((done, fail) => execFile(chrome,
        ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${path.join(temp, page)}`, '--virtual-time-budget=5000', '--dump-dom', url],
        { maxBuffer: 1e7, timeout: 60_000 }, (error, out) => (error ? fail(error) : done(out))));
    const text = /<pre id="out">([^]*?)<\/pre>/.exec(html)?.[1];
    if (!text) return [{ name: `${page}.html no ha terminado`, ok: false, extra: '' }];
    return JSON.parse(text.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
}));
server.close();
await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

const all = results.flat();
for (const { name, ok, extra } of all) console.log(`${ok ? '✔' : '✘'} ${name}${ok ? '' : `  ${extra}`}`);
console.log(`\n${all.filter(({ ok }) => ok).length}/${all.length} en Chrome`);
process.exit(all.every(({ ok }) => ok) ? 0 : 1);

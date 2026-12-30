// Las reglas de la base de los comentarios, en un Firebase local: npm run test:rules (necesita Java 17 o posterior)
// No toca el proyecto de verdad: usa «demo-comentarios», que solo existe en el emulador
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PROJECT = 'demo-comentarios', HOST = '127.0.0.1:8385';
const rules = path.resolve(import.meta.dirname, '../website/firebase/firestore.rules');

if (!process.env.FIRESTORE_EMULATOR_HOST) {
    const temp = mkdtempSync(path.join(tmpdir(), 'fastle-rules-'));
    copyFileSync(rules, path.join(temp, 'firestore.rules'));
    writeFileSync(path.join(temp, 'firebase.json'), JSON.stringify({ firestore: { rules: 'firestore.rules' }, emulators: { firestore: { host: '127.0.0.1', port: 8385 }, ui: { enabled: false } } }));
    // La 14 es la última que funciona con Java 17
    const { status } = spawnSync('npx', ['-y', 'firebase-tools@14', 'emulators:exec', '--only', 'firestore', '--project', PROJECT, `"${process.execPath}" "${import.meta.filename}"`], { cwd: temp, stdio: 'inherit' });
    rmSync(temp, { recursive: true, force: true });
    process.exit(status ?? 1);
}

const { readFileSync } = await import('node:fs');
const NAME = `projects/${PROJECT}/databases/(default)/documents`, URL_ = `http://${HOST}/v1/${NAME}`;
const ADMIN = /uid == '(\w+)'/.exec(readFileSync(rules, 'utf8'))[1], day = Math.floor(Date.now() / 86_400_000);
// El emulador acepta sesiones sin firmar
const token = (uid) => `Bearer ${[{ alg: 'none' }, { sub: uid, user_id: uid, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, iat: 1, exp: 9e9 }].map((part) => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.')}.`;
const call = async (url, { method = 'GET', body, auth } = {}) => (await fetch(url, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json', ...(auth && { authorization: auth }) } })).status;
const now = (fieldPath) => [{ fieldPath, setToServerValue: 'REQUEST_TIME' }];
const count = (n, id = day) => ({ update: { name: `${NAME}/limits/${id}`, fields: { n: { integerValue: n } } }, updateTransforms: now('at') });
const comment = (id, more = {}) => ({
    update: { name: `${NAME}/comments/${id}`, fields: Object.fromEntries(Object.entries({ site: 'fastle', type: 'idea', text: 'Hola hola', contact: '', page: '/', ...more }).map(([key, stringValue]) => [key, { stringValue }])) },
    updateTransforms: now('createdAt'),
});
const send = (...writes) => call(`${URL_}:commit`, { method: 'POST', body: { writes } });
const setCount = (n) => call(`${URL_}/limits/${day}`, { method: 'PATCH', auth: 'Bearer owner', body: { fields: { at: { timestampValue: '2026-01-01T00:00:00Z' }, n: { integerValue: n } } } });

let failed = 0;
const check = async (name, wanted, result) => {
    const status = await result, ok = status === wanted;
    if (!ok) failed++;
    console.log(`${ok ? '✔' : '✘'} ${name}${ok ? '' : `  (${status} en vez de ${wanted})`}`);
};

await check('no se puede empezar el contador sin comentario', 403, send(count(1)));
await check('el primer comentario del día', 200, send(count(1), comment(`${day}-1`)));
await check('el segundo', 200, send(count(2), comment(`${day}-2`)));
await check('no se puede subir el contador sin comentario', 403, send(count(3)));
await check('ni apoyarse en un comentario que ya estaba', 403, send(count(2)));
await check('no se puede enviar sin contar', 403, send(comment(`${day}-3`)));
await check('ni dos contando uno', 403, send(count(3), comment(`${day}-3`), comment(`${day}-4`)));
await check('ni con otro nombre', 403, send(count(3), comment('otro')));
await check('ni saltarse números', 403, send(count(9), comment(`${day}-9`)));
await check('ni en otro día', 403, send(count(1, day + 1), comment(`${day + 1}-1`)));
await check('otra web no', 403, send(count(3), comment(`${day}-3`, { site: 'otra' })));
await check('campos de más no', 403, send(count(3), comment(`${day}-3`, { extra: 'x' })));
await check('texto demasiado largo no', 403, send(count(3), comment(`${day}-3`, { text: 'a'.repeat(2001) })));
await setCount(299);
await check('el 300 entra', 200, send(count(300), comment(`${day}-300`)));
await check('el 301 no', 403, send(count(301), comment(`${day}-301`)));

const one = `${URL_}/comments/${day}-1`, read = { method: 'PATCH', body: { fields: { read: { booleanValue: true } } } }, mark = `${one}?updateMask.fieldPaths=read`;
for (const [who, auth, status] of [['sin cuenta', undefined, 403], ['con otra cuenta', token('otro'), 403], ['el admin', token(ADMIN), 200]]) {
    await check(`leer: ${who}`, status, call(one, { auth }));
    await check(`listar: ${who}`, status, call(`${URL_}/comments`, { auth }));
    await check(`marcar: ${who}`, status, call(mark, { ...read, auth }));
}
await check('ni el admin cambia el texto', 403, call(`${one}?updateMask.fieldPaths=text`, { method: 'PATCH', auth: token(ADMIN), body: { fields: { text: { stringValue: 'Otra cosa' } } } }));
await check('borrar: sin cuenta', 403, call(one, { method: 'DELETE' }));
await check('borrar: el admin', 200, call(one, { method: 'DELETE', auth: token(ADMIN) }));
await check('cualquier otra colección está cerrada', 403, call(`${URL_}/otra/x`, { auth: token(ADMIN) }));
console.log(failed ? `\n${failed} han fallado` : '\nTodo bien');
process.exit(failed ? 1 : 0);

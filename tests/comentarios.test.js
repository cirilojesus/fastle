// Los comentarios de la web, con un Firebase de mentira. Las reglas de verdad se prueban con npm run test:rules
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import './setup.js';

globalThis.location = window.location;
const { listComments, sendComment, signIn, signOut } = await import('../website/client/comments-api.ts');
const comment = { type: 'idea', text: 'Hola hola', contact: '' };

let requests, answer;
beforeEach(() => {
  localStorage.clear(); signOut(); requests = [];
  globalThis.fetch = async (url, { method, headers, body } = {}) => {
    requests.push({ url, method, headers, body: body && JSON.parse(body) });
    const [status, data] = answer(url, requests.at(-1));
    return { ok: status < 400, status, json: async () => data };
  };
});
const counter = (n) => [200, { fields: { n: { integerValue: String(n) } } }];
const commits = () => requests.filter(({ url }) => url.endsWith(':commit'));

test('envía el comentario con el número siguiente, sin sesión', async () => {
  answer = (url) => (url.includes('/limits/') ? counter(4) : [200, {}]);
  await sendComment(comment);
  const [{ body: { writes }, headers }] = commits();
  assert.equal(headers.authorization, undefined);
  assert.equal(writes[0].update.fields.n.integerValue, 5);
  assert.match(writes[1].update.name, /\/comments\/\d+-5$/);
  assert.equal(writes[1].update.fields.site.stringValue, 'fastle');
});

test('espera 30 segundos entre dos', async () => {
  answer = (url) => (url.includes('/limits/') ? [404, {}] : [200, {}]);
  await sendComment(comment);
  await assert.rejects(sendComment(comment), /Espera \d+ segundos/);
  assert.equal(commits().length, 1);
});

test('si otro se adelanta, prueba con el número siguiente', async () => {
  let n = 0;
  answer = (url) => (url.includes('/limits/') ? counter(n++) : [commits().length < 3 ? 403 : 200, {}]);
  await sendComment(comment);
  assert.deepEqual(commits().map(({ body }) => body.writes[0].update.fields.n.integerValue), [1, 2, 3]);
});

test('con el límite del día no envía', async () => {
  answer = () => counter(300);
  await assert.rejects(sendComment(comment), /demasiados comentarios/);
  assert.equal(commits().length, 0);
});

test('panel: contraseña mala, sin permiso y solo los de esta web', async () => {
  answer = () => [400, { error: { message: 'INVALID_LOGIN_CREDENTIALS' } }];
  await assert.rejects(signIn('a@a.com', 'x'), /incorrectos/);
  await assert.rejects(listComments(), /sesión ha caducado/);
  answer = (url) => (url.includes('signIn') ? [200, { idToken: 'token', refreshToken: 'r' }] : [403, {}]);
  await signIn('a@a.com', 'x');
  await assert.rejects(listComments(), /no tiene permiso/);
  answer = () => [200, [{}]];
  assert.deepEqual(await listComments(), []);
  const { headers, body } = requests.at(-1);
  assert.equal(headers.authorization, 'Bearer token');
  assert.equal(body.structuredQuery.where.fieldFilter.value.stringValue, 'fastle');
});

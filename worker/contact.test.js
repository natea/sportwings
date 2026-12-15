// Run: bun test worker. Stand-ins for KV, email and the limiter: nothing here reaches the network.
import { beforeEach, expect, test } from 'bun:test';
import worker from './contact.js';

const SITE = 'https://sportswing.app';
let kept, sent, env;
beforeEach(() => {
  kept = []; sent = [];
  env = {
    ALLOWED_ORIGIN: SITE, CONTACT_TO: 'owner@example.com',
    MESSAGES: { put: async (k, v, o) => void kept.push({ k, v: JSON.parse(v), o }) },
    EMAIL: { send: async m => void sent.push(m) },
    LIMIT: { limit: async () => ({ success: true }) },
  };
});
const call = (body, { method = 'POST', origin = SITE, path = '/contact', headers = {} } = {}) =>
  worker.fetch(new Request('https://api.sportswing.app' + path, { method, headers: { origin, ...headers }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }), env);
const good = { sports: ['golf', 'tennis'], name: 'Sam', email: 'Sam@Example.com', message: 'For my students.' };

test('a message is kept for 90 days and emailed, with the writer as Reply-To', async () => {
  const res = await call(good);
  expect(res.status).toBe(200);
  expect(res.headers.get('access-control-allow-origin')).toBe(SITE);
  expect(kept[0].k).toStartWith('contact:20');
  expect(kept[0].o).toEqual({ expirationTtl: 7776000 });
  expect(kept[0].v).toMatchObject({ sports: ['tennis', 'golf'], name: 'Sam', email: 'Sam@Example.com', message: 'For my students.' });
  expect(sent[0]).toMatchObject({ to: 'owner@example.com', replyTo: { email: 'Sam@Example.com', name: 'Sam' }, subject: 'Sportswing: Tennis, Golf (Sam)' });
});
test('a sport alone or a message alone is enough, neither is not', async () => {
  expect((await call({ email: 'a@b.co', sports: ['baseball'] })).status).toBe(200);
  expect((await call({ email: 'a@b.co', message: 'Cricket?' })).status).toBe(200);
  expect((await call({ email: 'a@b.co', sports: ['<b>'] })).status).toBe(422);
  expect(kept).toHaveLength(2);
});
test('bad input is refused and nothing is kept', async () => {
  for (const email of ['', 'sam', 'a@b', 'a@b.co\nBcc: x@y.co', 7, null]) expect((await call({ ...good, email })).status).toBe(422);
  for (const body of ['not json', 'null', '"text"']) expect((await call(body)).status).toBe(400);
  expect((await call(good, { headers: { 'content-length': '99999' } })).status).toBe(413);
  expect(kept.length + sent.length).toBe(0);
});
test('a name cannot add lines to the subject', async () => {
  await call({ ...good, name: 'Sam\nBcc: <x@y.co>' });
  expect(sent[0].subject).not.toMatch(/[\n<>]/);
});
test('the hidden field answers ok and keeps nothing', async () => {
  expect((await call({ ...good, extra: 'http://spam' })).status).toBe(200);
  expect(kept.length + sent.length).toBe(0);
});
test('one of the two failing still counts, both failing does not', async () => {
  env.EMAIL.send = async () => { throw new Error('down'); };
  expect((await call(good)).status).toBe(200);
  env.MESSAGES.put = async () => { throw new Error('down'); };
  expect((await call(good)).status).toBe(503);
  env.EMAIL.send = async () => {};
  expect((await call(good)).status).toBe(200);
});
test('only our site, only POST, only /contact, not too often', async () => {
  expect((await call(good, { origin: 'https://evil.example' })).status).toBe(403);
  expect((await call(null, { method: 'OPTIONS' })).status).toBe(204);
  expect((await call(null, { method: 'GET' })).status).toBe(405);
  expect((await call(good, { path: '/' })).status).toBe(404);
  env.LIMIT.limit = async () => ({ success: false });
  expect((await call(good)).status).toBe(429);
  expect(kept).toHaveLength(0);
});

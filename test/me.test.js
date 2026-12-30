import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../src/index.js';
import { createVerifier } from '../src/token.js';

const PROJECT = 'yourmail-9bba6';
const ALG = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const pair = () => crypto.subtle.generateKey({ ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
const [good, other] = await Promise.all([pair(), pair()]);
const jwk = async (k, kid) => ({ ...(await crypto.subtle.exportKey('jwk', k.publicKey)), kid });
const K1 = await jwk(good, 'k1'), K2 = await jwk(other, 'k2');

const b64 = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
const sec = () => Math.floor(Date.now() / 1000);
const claims = o => ({
  aud: PROJECT, iss: 'https://securetoken.google.com/' + PROJECT, sub: 'uid-1',
  iat: sec() - 10, auth_time: sec() - 10, exp: sec() + 3600,
  email: 'an@example.com', name: 'Minh Ân', picture: 'https://example.com/a.png', ...o,
});
const sign = async (o = {}, head = {}, k = good) => {
  const body = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT', ...head }) + '.' + b64(claims(o));
  return body + '.' + Buffer.from(await crypto.subtle.sign(ALG, k.privateKey, Buffer.from(body))).toString('base64url');
};

// Database thật (SQLite) chạy đúng tệp migration, bọc theo cách gọi của D1
const makeDb = () => {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_users.sql', import.meta.url), 'utf8'));
  const DB = { prepare: sql => ({ bind: (...a) => ({ first: async () => {
    const row = db.prepare(sql).get(Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v])));
    return row ? { ...row } : null;
  } }) }) };
  return { DB, rows: () => db.prepare('SELECT * FROM users').all() };
};
const setup = (opts = {}) => {
  const s = { keys: [K1], fetches: 0, fail: false, time: null, ...opts, ...makeDb() };
  const verify = createVerifier({
    now: () => s.time ?? Date.now(),
    fetch: async () => {
      s.fetches++;
      if (s.fail) throw new Error('mất mạng');
      return Response.json({ keys: s.keys }, { headers: { 'Cache-Control': 'public, max-age=3600' } });
    },
  });
  const app = createApp(verify);
  s.me = token => app.fetch(new Request('https://x.test/api/me', { headers: token ? { Authorization: 'Bearer ' + token } : {} }), { DB: s.DB, FIREBASE_PROJECT_ID: PROJECT });
  return s;
};
const rejected = async (s, token) => {
  const r = await s.me(token);
  assert.equal(r.status, 401);
  assert.deepEqual(await r.json(), { error: 'unauthorized' });
  assert.equal(s.rows().length, 0);
};

test('token đúng: tạo người dùng và chỉ trả 4 trường', async () => {
  const s = setup(), r = await s.me(await sign());
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  const { id, ...rest } = await r.json();
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(rest, { name: 'Minh Ân', email: 'an@example.com', photo: 'https://example.com/a.png' });
});
test('đăng nhập lần hai cập nhật chứ không tạo người thứ hai', async () => {
  const s = setup();
  const a = await (await s.me(await sign())).json();
  const b = await (await s.me(await sign({ name: 'Tên mới' }))).json();
  assert.equal(a.id, b.id); assert.equal(b.name, 'Tên mới');
  assert.equal(s.rows().length, 1); assert.equal(s.fetches, 1);
});

const bad = {
  'sai aud': { aud: 'du-an-khac' },
  'sai iss': { iss: 'https://securetoken.google.com/du-an-khac' },
  'hết hạn': { exp: sec() - 1 },
  'iat ở tương lai': { iat: sec() + 600 },
  'auth_time ở tương lai': { auth_time: sec() + 600 },
  'sub rỗng': { sub: '' },
  'sub không phải chuỗi': { sub: 5 },
};
for (const [name, o] of Object.entries(bad)) test(name + ' trả 401', async () => rejected(setup(), await sign(o)));

test('payload bị sửa trả 401', async () => {
  const p = (await sign()).split('.'); p[1] = b64(claims({ sub: 'ke-gian' }));
  await rejected(setup(), p.join('.'));
});
test('ký bằng khóa khác trả 401', async () => rejected(setup(), await sign({}, {}, other)));
test('alg none và HS256 trả 401', async () => {
  await rejected(setup(), b64({ alg: 'none', kid: 'k1' }) + '.' + b64(claims()) + '.');
  await rejected(setup(), await sign({}, { alg: 'HS256' }));
});
test('thiếu header hoặc token hỏng trả 401', async () => {
  const s = setup();
  for (const t of [null, 'abc', 'a.b.c', '..', b64('null') + '.' + b64('null') + '.x']) await rejected(s, t);
  assert.equal(s.fetches, 0);
});
test('kid lạ: tải lại khóa đúng một lần rồi trả 401', async () => {
  const s = setup({ time: Date.now() });
  await s.me(await sign({ exp: sec() + 9 })); s.time += 11_000;
  const token = await sign({}, { kid: 'k2' }, other);
  assert.equal((await s.me(token)).status, 401); assert.equal(s.fetches, 2);
  assert.equal((await s.me(token)).status, 401); assert.equal(s.fetches, 2);
});
test('Google đổi khóa: kid mới được nhận sau khi tải lại', async () => {
  const s = setup({ time: Date.now() });
  await s.me(await sign()); s.time += 11_000; s.keys = [K1, K2];
  assert.equal((await s.me(await sign({}, { kid: 'k2' }, other))).status, 200);
});
test('không tải được khóa của Google trả 503', async () => {
  const s = setup({ fail: true }), r = await s.me(await sign());
  assert.equal(r.status, 503); assert.deepEqual(await r.json(), { error: 'unavailable' });
});
